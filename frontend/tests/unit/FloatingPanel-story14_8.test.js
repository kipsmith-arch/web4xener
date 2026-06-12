import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock D3
vi.mock('d3', () => ({
  scaleOrdinal: vi.fn(() => () => '#000000'),
  scaleLinear: vi.fn(() => ({
    domain: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis()
  })),
  schemeCategory10: ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf'],
  extent: vi.fn(() => [0, 1]),
  select: vi.fn(() => ({
    selectAll: vi.fn(() => ({
      remove: vi.fn()
    })),
    attr: vi.fn(() => ({
      append: vi.fn(() => ({
        attr: vi.fn(() => ({}))
      }))
    }))
  }))
}))

// Mock axios - must use factory to access scoped variables
let mockGetResolve = { data: { weights: [] } }
let mockPostResolve = { data: {} }
let mockGetReject = null
let mockPostReject = null

vi.mock('axios', () => {
  const mockGet = vi.fn(() => {
    if (mockGetReject) return Promise.reject(mockGetReject)
    return Promise.resolve(mockGetResolve)
  })
  const mockPost = vi.fn(() => {
    if (mockPostReject) return Promise.reject(mockPostReject)
    return Promise.resolve(mockPostResolve)
  })
  return {
    default: {
      get: mockGet,
      post: mockPost,
      create: vi.fn(() => ({
        get: mockGet,
        post: mockPost,
        interceptors: {
          request: { use: vi.fn() },
          response: { use: vi.fn() },
        },
      })),
    },
  }
})

// Story 16.1: 权重面板改用 @/api/results 的 getCelltypeWeight (不再裸调 apiClient)
// 细分动作改用 getRefineUmapData (不再裸调不存在的 /subcluster)
// 需 mock 该模块,返回受控响应
const { mockGetCelltypeWeight, mockGetCelltypeWeightCalls, mockGetRefineUmapData, mockGetRefineUmapDataCalls } = vi.hoisted(() => ({
  mockGetCelltypeWeight: vi.fn(),
  mockGetCelltypeWeightCalls: [],
  mockGetRefineUmapData: vi.fn(),
  mockGetRefineUmapDataCalls: [],
}))

vi.mock('@/api/results', () => ({
  getCelltypeWeight: (...args) => {
    mockGetCelltypeWeightCalls.push(args)
    return mockGetCelltypeWeight(...args)
  },
  getRefineUmapData: (...args) => {
    mockGetRefineUmapDataCalls.push(args)
    return mockGetRefineUmapData(...args)
  },
}))

// Story 16.1: 字段名由 `weight` 改为 `init_weight` (与后端响应字段对齐)
const mockWeightsData = {
  weights: [
    { celltype: 'Leaf', init_weight: 0.95 },
    { celltype: 'Root', init_weight: 0.87 },
    { celltype: 'Stem', init_weight: 0.72 }
  ]
}

const mockTaskDetail = {
  organ: 'Leaf',
  model_species: ['Oryza_sativa'],
  cluster_key: 'leiden',
  created_at: '2026-05-26T10:00:00Z'
}

const mockSubclusterData = {
  umap: {
    UMAP_1: [1.1, 2.2, 3.3],
    UMAP_2: [4.4, 5.5, 6.6]
  },
  celltypes: ['Leaf', 'Root', 'Stem']
}

async function mountFloatingPanel(props = {}) {
  const mod = await import('@/components/result/FloatingPanel.vue')
  const { mount } = await import('@vue/test-utils')
  const { default: ElementPlus } = await import('element-plus')
  const { default: i18n } = await import('@/i18n')
  return mount(mod.default, {
    props,
    global: {
      plugins: [ElementPlus, i18n],
      stubs: {
        'el-table': true,
        'el-table-column': true,
      },
    },
  })
}

describe('FloatingPanel.vue - Story 14.8', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.resetModules()
    mockGetResolve = { data: { weights: [] } }
    mockPostResolve = { data: mockSubclusterData }
    mockGetReject = null
    mockPostReject = null
    // Story 16.1: 重置 @/api/results mock 状态
    mockGetCelltypeWeightCalls.length = 0
    mockGetCelltypeWeight.mockReset()
    // 默认让 getCelltypeWeight 走与 axios mock 一致的受控响应,
    // 保持 AC4 既有 "用 axios.get 触发的行为" 测试不退化
    mockGetCelltypeWeight.mockImplementation(() => {
      if (mockGetReject) return Promise.reject(mockGetReject)
      return Promise.resolve(mockGetResolve.data)
    })
    // 细分动作 getRefineUmapData mock
    mockGetRefineUmapDataCalls.length = 0
    mockGetRefineUmapData.mockReset()
    mockGetRefineUmapData.mockResolvedValue(mockSubclusterData)
  })

  describe('AC1: FloatingPanel.vue 组件结构', () => {
    it('[P0] Component renders with four panel sections', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 1,
        celltypes: ['Leaf', 'Root']
      })
      
      expect(wrapper.find('[data-testid="panel-legend"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="panel-params"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="panel-weights"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="panel-subcluster"]').exists()).toBe(true)
    })

    it('[P0] Receives taskId and selectedCelltype props', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 123,
        selectedCelltype: 'Leaf',
        celltypes: ['Leaf', 'Root']
      })
      
      expect(wrapper.props('taskId')).toBe(123)
      expect(wrapper.props('selectedCelltype')).toBe('Leaf')
    })

    it('[P0] Panel has drag handle header', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 1,
        celltypes: ['Leaf']
      })
      
      expect(wrapper.find('[data-testid="floating-panel-header"]').exists()).toBe(true)
    })

    it('[P0] Panel is collapsed/expanded via toggle button', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 1,
        celltypes: ['Leaf']
      })
      
      const toggleBtn = wrapper.find('[data-testid="floating-panel-header"] button')
      await toggleBtn.trigger('click')
      
      expect(wrapper.vm.isCollapsed).toBe(true)
    })
  })

  describe('AC2: 图例面板', () => {
    it('[P0] Legend panel shows celltype color list', async () => {
      const celltypes = ['Leaf', 'Root', 'Stem']
      const wrapper = await mountFloatingPanel({
        taskId: 1,
        celltypes
      })
      
      const legendItems = wrapper.findAll('.legend-item')
      expect(legendItems.length).toBe(celltypes.length)
    })

    it('[P0] Legend panel can be collapsed/expanded', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 1,
        celltypes: ['Leaf']
      })
      
      expect(wrapper.vm.legendOpen).toBe(true)
      
      const legendHeader = wrapper.find('[data-testid="panel-legend"] .section-header')
      await legendHeader.trigger('click')
      
      expect(wrapper.vm.legendOpen).toBe(false)
    })

    it('[P1] Clicking legend item highlights corresponding points', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 1,
        celltypes: ['Leaf', 'Root']
      })
      
      const legendItem = wrapper.find('.legend-item')
      await legendItem.trigger('click')
      
      expect(wrapper.vm.highlightedCelltype).toBe('Leaf')
      
      await legendItem.trigger('click')
      expect(wrapper.vm.highlightedCelltype).toBe(null)
    })
  })

  describe('AC3: 参数面板', () => {
    it('[P0] Parameters panel shows task details', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 1,
        taskDetail: mockTaskDetail,
        celltypes: []
      })
      
      expect(wrapper.text()).toContain('Leaf')
      expect(wrapper.text()).toContain('Oryza sativa')
      expect(wrapper.text()).toContain('leiden')
    })

    it('[P0] Parameters panel can be collapsed/expanded', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 1,
        taskDetail: mockTaskDetail,
        celltypes: []
      })
      
      expect(wrapper.vm.paramsOpen).toBe(true)
      
      const paramsHeader = wrapper.find('[data-testid="panel-params"] .section-header')
      await paramsHeader.trigger('click')
      
      expect(wrapper.vm.paramsOpen).toBe(false)
    })

    it('[P1] Parameters panel handles missing data gracefully', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 1,
        taskDetail: null,
        celltypes: []
      })
      
      expect(wrapper.text()).toContain('-')
    })
  })

  describe('AC4: 权重面板', () => {
    // Story 16.1: 改用 @/api/results.getCelltypeWeight (路径 /api/tasks/{id}/result/celltype-weight)
    it('[P0] Weights panel calls getCelltypeWeight with (taskId, selectedCluster)', async () => {
      mockGetCelltypeWeight.mockResolvedValue(mockWeightsData)

      const wrapper = await mountFloatingPanel({
        taskId: 1,
        selectedCluster: 'cluster_0',
        celltypes: ['Leaf', 'Root', 'Stem']
      })

      const weightsHeader = wrapper.find('[data-testid="panel-weights"] .section-header')
      await weightsHeader.trigger('click')

      await wrapper.vm.$nextTick()
      await new Promise(r => setTimeout(r, 0))

      // Story 16.1: 不再裸调 apiClient,改用 API 模块
      expect(mockGetCelltypeWeight).toHaveBeenCalledWith(1, 'cluster_0')
    })

    it('[P0] Weights table is sorted by init_weight descending', async () => {
      // 故意打乱顺序,验证按 init_weight 降序排
      mockGetCelltypeWeight.mockResolvedValue({
        weights: [
          { celltype: 'Stem', init_weight: 0.72 },
          { celltype: 'Leaf', init_weight: 0.95 },
          { celltype: 'Root', init_weight: 0.87 }
        ]
      })

      const wrapper = await mountFloatingPanel({
        taskId: 1,
        selectedCluster: 'cluster_0',
        celltypes: []
      })

      const weightsHeader = wrapper.find('[data-testid="panel-weights"] .section-header')
      await weightsHeader.trigger('click')

      await wrapper.vm.$nextTick()
      await new Promise(r => setTimeout(r, 0))

      expect(wrapper.vm.weightsData[0].celltype).toBe('Leaf')
      expect(wrapper.vm.weightsData[1].celltype).toBe('Root')
      expect(wrapper.vm.weightsData[2].celltype).toBe('Stem')
    })

    it('[P0] Fetches data with taskId and cluster params via getCelltypeWeight', async () => {
      mockGetCelltypeWeight.mockResolvedValue({ weights: [] })

      const wrapper = await mountFloatingPanel({
        taskId: 999,
        selectedCluster: 'cluster_42',
        celltypes: []
      })

      const weightsHeader = wrapper.find('[data-testid="panel-weights"] .section-header')
      await weightsHeader.trigger('click')

      await wrapper.vm.$nextTick()
      await new Promise(r => setTimeout(r, 0))

      expect(mockGetCelltypeWeight).toHaveBeenCalledWith(999, 'cluster_42')
    })

    it('[P1] Error state handled when API fails', async () => {
      mockGetCelltypeWeight.mockRejectedValue(new Error('API Error'))

      const wrapper = await mountFloatingPanel({
        taskId: 2,
        selectedCluster: 'cluster_0',
        celltypes: []
      })

      const weightsHeader = wrapper.find('[data-testid="panel-weights"] .section-header')
      await weightsHeader.trigger('click')

      await wrapper.vm.$nextTick()
      await new Promise(r => setTimeout(r, 0))

      expect(wrapper.vm.weightsError).toBeTruthy()
    })
  })

  describe('AC5: 细分面板', () => {
    it('[P0] Subcluster panel has two el-select components', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 1,
        celltypes: ['Leaf', 'Root'],
        weights: []
      })
      
      const selects = wrapper.findAllComponents({ name: 'ElSelect' })
      expect(selects.length).toBe(2)
    })

    it('[P0] Generate button is disabled until two celltypes selected', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 1,
        celltypes: ['Leaf', 'Root', 'Stem']
      })
      
      // Initially falsy (both null)
      expect(wrapper.vm.canGenerateSubcluster).toBeFalsy()
      
      // Set one celltype - still falsy
      wrapper.vm.subclusterCelltype1 = 'Leaf'
      expect(wrapper.vm.canGenerateSubcluster).toBeFalsy()
      
      // Set both different celltypes - should be truthy
      wrapper.vm.subclusterCelltype2 = 'Root'
      expect(wrapper.vm.canGenerateSubcluster).toBeTruthy()
    })

    it('[P0] Generate button is disabled when same celltype selected twice', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 1,
        celltypes: ['Leaf', 'Root']
      })
      
      wrapper.vm.subclusterCelltype1 = 'Leaf'
      wrapper.vm.subclusterCelltype2 = 'Leaf'
      
      expect(wrapper.vm.canGenerateSubcluster).toBe(false)
    })

    it('[P1] Subcluster API is called with correct parameters', async () => {
      const wrapper = await mountFloatingPanel({
        taskId: 123,
        selectedCluster: 'cluster_2',
        celltypes: ['Leaf', 'Root', 'Stem']
      })

      wrapper.vm.subclusterCelltype1 = 'Leaf'
      wrapper.vm.subclusterCelltype2 = 'Root'

      await wrapper.vm.generateSubcluster()

      // Story 16.1: 改用 getRefineUmapData(taskId, cluster_id, ct1, ct2)
      // 不再裸调不存在的 POST /subcluster, 且必须传当前 cluster_id
      expect(mockGetRefineUmapData).toHaveBeenCalledWith(123, 'cluster_2', 'Leaf', 'Root')
    })
  })
})