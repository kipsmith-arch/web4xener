/**
 * Story 18.A1 — useReportStore RED PHASE 单元测试脚手架
 *
 * TDD 红相: 所有测试使用 test.skip(), 待绿相时移除 skip.
 *
 * 优先覆盖 AC5 明确要求的 8 个用例:
 *   1. setHighlight 切换行为 (celltype = null 清除高亮)
 *   2. expandCelltype toggle (同一 celltype 折叠, 不同切换)
 *   3. setHighlightPath toggle 逻辑
 *   4. selectCluster 清空 graphUpstreamCelltype
 *   5. breakAgentFocus / setAgentFocus 互斥关系
 *   6. fetchClusters 数值排序
 *   7. canGenerateSubcluster 计算逻辑
 *   8. handleRefineSaved 刷新逻辑
 *
 * 额外覆盖 P0/P1/P2 优先级用例.
 *
 * @see _bmad-output/implementation-artifacts/18-A1-Pinia-useReportStore-骨架.md
 * @see _bmad-output/test-artifacts/atdd-checklist-18-A1.md
 */

import { describe, test, expect, vi, beforeEach, it } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'

// ==================== Mocks ====================

// vi.hoisted 确保 mock 工厂在 vi.mock 执行前可用
const { mockGet, mockPost } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockPost: vi.fn(),
}))

const { mockGetGeneGraph } = vi.hoisted(() => ({
  mockGetGeneGraph: vi.fn(),
}))

// 匹配现有测试风格的 axios mock (ResultPage.test.js / LabDashboard.test.js)
vi.mock('axios', () => ({
  default: {
    get: mockGet,
    post: mockPost,
    isCancel: vi.fn(() => false),
    create: vi.fn(() => ({
      get: mockGet,
      post: mockPost,
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() },
      },
    })),
  },
}))

// mock @/api/results 中 fetchViewData 依赖的专用函数
vi.mock('@/api/results', () => ({
  getGeneGraph: mockGetGeneGraph,
  getCelltypeWeight: vi.fn(),
  saveRefineToGlobal: vi.fn(),
  refineCluster: vi.fn(),
}))

// import store (store 文件需在 Task 3 创建, 测试在 Task 5)
import { useReportStore } from '@/stores/report'

// ==================== 测试辅助 ====================

/**
 * 默认 API mock: 为 fetchTaskDetail / fetchClusters / fetchViewData 提供
 * 最小化但有效的响应, 避免未预期的 url 导致 mock 返回 undefined.
 */
function setupDefaultApiMocks() {
  mockGet.mockImplementation((url) => {
    if (url.includes('/api/tasks/') && !url.includes('/result/')) {
      return Promise.resolve({
        data: {
          task_id: 'test-001',
          label: 'Test Task',
          organ: 'leaf',
          species: ['arabidopsis_thaliana'],
          cluster_key: 'leiden',
          submitTime: '2026-06-01T00:00:00Z',
          status: 'finished',
        },
      })
    }
    if (url.includes('/result/clusters')) {
      return Promise.resolve({ data: { clusters: ['0', '1', '2'] } })
    }
    if (url.includes('/result/umap')) {
      return Promise.resolve({
        data: {
          umap: { UMAP_1: [1, 2], UMAP_2: [3, 4] },
          clusters: ['0', '0'],
          celltypes: ['Leaf', 'Root'],
        },
      })
    }
    return Promise.resolve({ data: {} })
  })

  mockGetGeneGraph.mockResolvedValue('')
  mockPost.mockResolvedValue({ data: { success: true } })
}

// ==================== Tests ====================

describe('useReportStore [RED PHASE]', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  // ================================================================
  // P0: Pinia 初始化与 state 默认值
  // ================================================================
  describe('initialization & state defaults [P0]', () => {
    test('should create a store with setActivePinia(createPinia())', () => {
      const store = useReportStore()
      expect(store).toBeDefined()
      expect(store.$id).toBe('report')
    })

    test('all state fields should have correct initial values', () => {
      const store = useReportStore()

      expect(store.taskId).toBeNull()
      expect(store.taskDetail).toBeNull()
      expect(store.loading).toBe(true)
      expect(store.error).toBe(false)
      expect(store.clusters).toEqual([])
      expect(store.selectedCluster).toBeNull()
      expect(store.umapData).toEqual([])
      expect(store.celltypes).toEqual([])
      expect(store.activeHighlight).toBeNull()
      expect(store.graphUpstreamCelltype).toBeNull()
      expect(store.highlightPath).toBeNull()
      expect(store.geneGraphXml).toBe('')
      expect(store.evidenceData).toBeNull()
      expect(store.weightsData).toBeNull()
      expect(store.subclusterCelltype1).toBeNull()
      expect(store.subclusterCelltype2).toBeNull()
      expect(store.subclusterUmapData).toEqual([])
      expect(store.agentFocusTarget).toBeNull()
      expect(store.userBrokeFocus).toBe(false)
      expect(store.currentView).toBe('umap')
    })
  })

  // ================================================================
  // AC5 #1: setHighlight 切换行为
  // ================================================================
  describe('setHighlight [P0] — AC5 #1', () => {
    test('should set activeHighlight to the given celltype', () => {
      const store = useReportStore()
      store.setHighlight('Leaf')
      expect(store.activeHighlight).toBe('Leaf')
    })

    test('should set activeHighlight to null when given null (clear)', () => {
      const store = useReportStore()
      store.setHighlight('Leaf')
      store.setHighlight(null)
      expect(store.activeHighlight).toBeNull()
    })

    test('should switch activeHighlight when a different celltype is set', () => {
      const store = useReportStore()
      store.setHighlight('Leaf')
      store.setHighlight('Root')
      expect(store.activeHighlight).toBe('Root')
    })

    test('should coerce falsy values to null', () => {
      const store = useReportStore()
      store.setHighlight('')
      expect(store.activeHighlight).toBeNull()

      store.setHighlight(undefined)
      expect(store.activeHighlight).toBeNull()
    })
  })

  // ================================================================
  // AC5 #2: expandCelltype toggle
  // ================================================================
  describe('expandCelltype [P0] — AC5 #2', () => {
    test('should set graphUpstreamCelltype when expanding a new celltype', () => {
      const store = useReportStore()
      store.expandCelltype('Leaf')
      expect(store.graphUpstreamCelltype).toBe('Leaf')
    })

    test('should collapse when clicking the same celltype (toggle off)', () => {
      const store = useReportStore()
      store.expandCelltype('Leaf')
      store.expandCelltype('Leaf')
      expect(store.graphUpstreamCelltype).toBeNull()
    })

    test('should switch to a different celltype when clicked', () => {
      const store = useReportStore()
      store.expandCelltype('Leaf')
      store.expandCelltype('Root')
      expect(store.graphUpstreamCelltype).toBe('Root')
    })

    test('should be a no-op when given null (no current state change)', () => {
      const store = useReportStore()
      store.expandCelltype(null)
      expect(store.graphUpstreamCelltype).toBeNull()
    })

    test('should be a no-op when given undefined', () => {
      const store = useReportStore()
      store.expandCelltype(undefined)
      expect(store.graphUpstreamCelltype).toBeNull()
    })
  })

  // ================================================================
  // AC5 #3: setHighlightPath toggle 逻辑
  // ================================================================
  describe('setHighlightPath [P1] — AC5 #3', () => {
    const path1 = { gene: 'AT1G01010', homolo: 'homolo_AT1G01010', celltype: 'Leaf' }
    const path2 = { gene: 'AT2G02020', homolo: 'homolo_AT2G02020', celltype: 'Root' }

    test('should set highlightPath to the given path', () => {
      const store = useReportStore()
      store.setHighlightPath(path1)
      expect(store.highlightPath).toEqual(path1)
    })

    test('should toggle off when the same path is set again', () => {
      const store = useReportStore()
      store.setHighlightPath(path1)
      store.setHighlightPath(path1)
      expect(store.highlightPath).toBeNull()
    })

    test('should switch to a different path when a new path is given', () => {
      const store = useReportStore()
      store.setHighlightPath(path1)
      store.setHighlightPath(path2)
      expect(store.highlightPath).toEqual(path2)
    })

    test('should clear highlightPath when null is passed', () => {
      const store = useReportStore()
      store.setHighlightPath(path1)
      store.setHighlightPath(null)
      expect(store.highlightPath).toBeNull()
    })

    test('should compare all three fields (gene, homolo, celltype) for toggle detection', () => {
      const store = useReportStore()
      store.setHighlightPath(path1)
      // Same gene+homolo but different celltype → should set (not toggle)
      const differentCelltype = { ...path1, celltype: 'Root' }
      store.setHighlightPath(differentCelltype)
      expect(store.highlightPath).toEqual(differentCelltype)
    })
  })

  // ================================================================
  // AC5 #4: selectCluster 清空 graphUpstreamCelltype
  // ================================================================
  describe('selectCluster [P0] — AC5 #4', () => {
    beforeEach(() => {
      setupDefaultApiMocks()
    })

    test('should set selectedCluster and clear graphUpstreamCelltype', async () => {
      const store = useReportStore()
      store.$patch({
        taskId: 'test-001',
        graphUpstreamCelltype: 'Leaf',
      })

      await store.selectCluster(2)

      expect(store.selectedCluster).toBe(2)
      expect(store.graphUpstreamCelltype).toBeNull()
    })

    test('should call fetchViewData after selecting a non-null cluster', async () => {
      const store = useReportStore()
      store.$patch({ taskId: 'test-001' })

      await store.selectCluster(2)

      expect(mockGet).toHaveBeenCalledWith(
        expect.stringContaining('/result/umap')
      )
      expect(mockGetGeneGraph).toHaveBeenCalledWith('test-001', 2)
    })

    test('should not call fetchViewData when cluster is null', async () => {
      const store = useReportStore()
      store.$patch({ taskId: 'test-001' })

      await store.selectCluster(null)

      expect(store.selectedCluster).toBeNull()
      expect(store.graphUpstreamCelltype).toBeNull()
      // fetchViewData guard returns early when selectedCluster is null
      expect(mockGet).not.toHaveBeenCalled()
    })

    test('should clear graphUpstreamCelltype even when selecting null', async () => {
      const store = useReportStore()
      store.$patch({
        taskId: 'test-001',
        graphUpstreamCelltype: 'Leaf',
      })

      await store.selectCluster(null)

      expect(store.selectedCluster).toBeNull()
      expect(store.graphUpstreamCelltype).toBeNull()
    })
  })

  // ================================================================
  // AC5 #5: breakAgentFocus / setAgentFocus 互斥关系
  // ================================================================
  describe('agentFocus [P1] — AC5 #5', () => {
    test('breakAgentFocus should set userBrokeFocus to true', () => {
      const store = useReportStore()
      store.breakAgentFocus()
      expect(store.userBrokeFocus).toBe(true)
    })

    test('setAgentFocus should set agentFocusTarget and reset userBrokeFocus', () => {
      const store = useReportStore()
      store.userBrokeFocus = true

      store.setAgentFocus('cluster_1')

      expect(store.agentFocusTarget).toBe('cluster_1')
      expect(store.userBrokeFocus).toBe(false)
    })

    test('setAgentFocus(null) should set agentFocusTarget to null', () => {
      const store = useReportStore()
      store.agentFocusTarget = 'cluster_1'

      store.setAgentFocus(null)

      expect(store.agentFocusTarget).toBeNull()
      expect(store.userBrokeFocus).toBe(false)
    })

    test('breakAgentFocus should not affect agentFocusTarget', () => {
      const store = useReportStore()
      store.agentFocusTarget = 'cluster_1'

      store.breakAgentFocus()

      expect(store.agentFocusTarget).toBe('cluster_1')
      expect(store.userBrokeFocus).toBe(true)
    })
  })

  // ================================================================
  // AC5 #6: fetchClusters 数值排序
  // ================================================================
  describe('fetchClusters [P0] — AC5 #6', () => {
    beforeEach(() => {
      vi.clearAllMocks()
    })

    test('should sort numeric clusters in ascending order', async () => {
      mockGet.mockResolvedValue({ data: { clusters: ['5', '1', '3', '10'] } })

      const store = useReportStore()
      store.taskId = 'test-001'
      await store.fetchClusters()

      expect(store.clusters).toEqual(['1', '3', '5', '10'])
    })

    test('should set selectedCluster to the first cluster when none selected', async () => {
      mockGet.mockResolvedValue({ data: { clusters: ['0', '1', '2'] } })

      const store = useReportStore()
      store.taskId = 'test-001'
      await store.fetchClusters()

      expect(store.selectedCluster).toBe('0')
    })

    test('should preserve existing selectedCluster if it is still in the list', async () => {
      mockGet.mockResolvedValue({ data: { clusters: ['0', '1', '2'] } })

      const store = useReportStore()
      store.taskId = 'test-001'
      store.selectedCluster = '1'
      await store.fetchClusters()

      expect(store.selectedCluster).toBe('1')
    })

    test('should reset selectedCluster to first if previously selected is no longer in list', async () => {
      mockGet.mockResolvedValue({ data: { clusters: ['5', '10'] } })

      const store = useReportStore()
      store.taskId = 'test-001'
      store.selectedCluster = 99
      await store.fetchClusters()

      expect(store.selectedCluster).toBe('5')
    })

    test('should handle empty cluster list gracefully', async () => {
      mockGet.mockResolvedValue({ data: { clusters: [] } })

      const store = useReportStore()
      store.taskId = 'test-001'
      await store.fetchClusters()

      expect(store.clusters).toEqual([])
      expect(store.selectedCluster).toBeNull()
    })

    test('should handle error and reset clusters to empty', async () => {
      mockGet.mockRejectedValue(new Error('Network error'))

      const store = useReportStore()
      store.taskId = 'test-001'
      await store.fetchClusters()

      expect(store.clusters).toEqual([])
      expect(store.selectedCluster).toBeNull()
    })
  })

  // ================================================================
  // AC5 #7: canGenerateSubcluster 计算逻辑
  // ================================================================
  describe('canGenerateSubcluster [P1] — AC5 #7', () => {
    test('should return true when both subclusterCelltype1 and subclusterCelltype2 are set', () => {
      const store = useReportStore()
      store.subclusterCelltype1 = 'Leaf'
      store.subclusterCelltype2 = 'Root'
      expect(store.canGenerateSubcluster).toBe(true)
    })

    test('should return false when subclusterCelltype1 is null', () => {
      const store = useReportStore()
      store.subclusterCelltype1 = null
      store.subclusterCelltype2 = 'Root'
      expect(store.canGenerateSubcluster).toBe(false)
    })

    test('should return false when subclusterCelltype2 is null', () => {
      const store = useReportStore()
      store.subclusterCelltype1 = 'Leaf'
      store.subclusterCelltype2 = null
      expect(store.canGenerateSubcluster).toBe(false)
    })

    test('should return false when both are null (initial state)', () => {
      const store = useReportStore()
      expect(store.canGenerateSubcluster).toBe(false)
    })
  })

  // ================================================================
  // AC5 #8: handleRefineSaved 刷新逻辑
  // ================================================================
  describe('handleRefineSaved [P1] — AC5 #8', () => {
    beforeEach(() => {
      setupDefaultApiMocks()
    })

    test('should clear graphUpstreamCelltype', async () => {
      const store = useReportStore()
      store.$patch({
        taskId: 'test-001',
        selectedCluster: 1,
        graphUpstreamCelltype: 'Leaf',
      })

      await store.handleRefineSaved()

      expect(store.graphUpstreamCelltype).toBeNull()
    })

    test('should refresh UMAP data (call fetchViewData)', async () => {
      const store = useReportStore()
      store.$patch({
        taskId: 'test-001',
        selectedCluster: 1,
      })

      await store.handleRefineSaved()

      // fetchViewData calls umap + gene-graph
      expect(mockGet).toHaveBeenCalledWith(
        expect.stringContaining('/result/umap')
      )
      expect(mockGetGeneGraph).toHaveBeenCalledWith('test-001', 1)
    })

    test('should not throw if fetchViewData fails', async () => {
      mockGet.mockRejectedValue(new Error('API error'))

      const store = useReportStore()
      store.$patch({
        taskId: 'test-001',
        selectedCluster: 1,
      })

      // Should not propagate the error
      await expect(store.handleRefineSaved()).resolves.toBeUndefined()
    })
  })

  // ================================================================
  // P1: fetchTaskDetail
  // ================================================================
  describe('fetchTaskDetail [P1]', () => {
    beforeEach(() => {
      vi.clearAllMocks()
    })

    test('should set taskDetail on successful fetch', async () => {
      const detailData = {
        task_id: 'test-001',
        label: 'My Task',
        organ: 'leaf',
        species: ['arabidopsis_thaliana'],
        cluster_key: 'leiden',
        submitTime: '2026-06-01T00:00:00Z',
        status: 'finished',
      }
      mockGet.mockResolvedValue({ data: detailData })

      const store = useReportStore()
      store.taskId = 'test-001'
      await store.fetchTaskDetail()

      expect(store.taskDetail).toEqual(detailData)
      expect(store.error).toBe(false)
    })

    test('should set error=true on failed fetch', async () => {
      mockGet.mockRejectedValue(new Error('Network error'))

      const store = useReportStore()
      store.taskId = 'test-001'
      await store.fetchTaskDetail()

      expect(store.error).toBe(true)
    })

    test('should call the correct API endpoint', async () => {
      mockGet.mockResolvedValue({ data: {} })

      const store = useReportStore()
      store.taskId = 'task-456'
      await store.fetchTaskDetail()

      expect(mockGet).toHaveBeenCalledWith('/api/tasks/task-456')
    })
  })

  // ================================================================
  // P1: celltypeColorMap getter
  // ================================================================
  describe('celltypeColorMap [P1]', () => {
    test('should return an object with celltype keys and color string values', () => {
      const store = useReportStore()
      store.celltypes = ['Leaf', 'Root', 'Flower']

      const map = store.celltypeColorMap

      expect(Object.keys(map)).toEqual(['Leaf', 'Root', 'Flower'])
      expect(typeof map['Leaf']).toBe('string')
      expect(typeof map['Root']).toBe('string')
      expect(typeof map['Flower']).toBe('string')
    })

    test('should return consistent colors for the same celltype', () => {
      const store = useReportStore()
      store.celltypes = ['Leaf', 'Root']

      const map1 = store.celltypeColorMap
      const map2 = store.celltypeColorMap

      expect(map1['Leaf']).toBe(map2['Leaf'])
      expect(map1['Root']).toBe(map2['Root'])
    })

    test('should return an empty object when celltypes is empty', () => {
      const store = useReportStore()
      store.celltypes = []

      expect(store.celltypeColorMap).toEqual({})
    })
  })

  // ================================================================
  // P1: fetchViewData 并行请求
  // ================================================================
  describe('fetchViewData [P1]', () => {
    beforeEach(() => {
      vi.clearAllMocks()
    })

    test('should return early (no-op) when selectedCluster is null', async () => {
      const store = useReportStore()
      store.$patch({ taskId: 'test-001', selectedCluster: null })

      await store.fetchViewData()

      expect(mockGet).not.toHaveBeenCalled()
      expect(mockGetGeneGraph).not.toHaveBeenCalled()
    })

    test('should fetch UMAP data and gene graph in parallel', async () => {
      setupDefaultApiMocks()

      const store = useReportStore()
      store.$patch({ taskId: 'test-001', selectedCluster: 1 })

      await store.fetchViewData()

      expect(mockGet).toHaveBeenCalledWith(
        expect.stringContaining('/result/umap')
      )
      expect(mockGetGeneGraph).toHaveBeenCalledWith('test-001', 1)
    })

    test('should preprocess UMAP points into umapData', async () => {
      mockGet.mockImplementation((url) => {
        if (url.includes('/result/umap')) {
          return Promise.resolve({
            data: {
              umap: { UMAP_1: [0.1, 0.2, 0.3], UMAP_2: [1.1, 1.2, 1.3] },
              clusters: ['0', '1', '0'],
              celltypes: ['Leaf', 'Root', 'Leaf'],
            },
          })
        }
        return Promise.resolve({ data: {} })
      })
      mockGetGeneGraph.mockResolvedValue('')

      const store = useReportStore()
      store.$patch({ taskId: 'test-001', selectedCluster: 1 })
      await store.fetchViewData()

      expect(store.umapData).toEqual([
        { UMAP_1: 0.1, UMAP_2: 1.1, cluster: '0', celltype: 'Leaf' },
        { UMAP_1: 0.2, UMAP_2: 1.2, cluster: '1', celltype: 'Root' },
        { UMAP_1: 0.3, UMAP_2: 1.3, cluster: '0', celltype: 'Leaf' },
      ])
    })

    test('should extract unique celltypes from UMAP data', async () => {
      mockGet.mockImplementation((url) => {
        if (url.includes('/result/umap')) {
          return Promise.resolve({
            data: {
              umap: { UMAP_1: [1, 2], UMAP_2: [3, 4] },
              clusters: ['0', '0'],
              celltypes: ['Leaf', 'Root'],
            },
          })
        }
        return Promise.resolve({ data: {} })
      })
      mockGetGeneGraph.mockResolvedValue('')

      const store = useReportStore()
      store.$patch({ taskId: 'test-001', selectedCluster: 1 })
      await store.fetchViewData()

      expect(store.celltypes).toEqual(['Leaf', 'Root'])
    })

    test('should set geneGraphXml and evidenceData from gene graph XML', async () => {
      mockGet.mockResolvedValue({
        data: {
          umap: { UMAP_1: [], UMAP_2: [] },
          clusters: [],
          celltypes: [],
        },
      })
      const sampleXml = '<?xml version="1.0" encoding="utf-8"?><gexf>...</gexf>'
      mockGetGeneGraph.mockResolvedValue(sampleXml)

      const store = useReportStore()
      store.$patch({ taskId: 'test-001', selectedCluster: 1 })
      await store.fetchViewData()

      expect(store.geneGraphXml).toBe(sampleXml)
      // evidenceData should be the parsed result (not raw XML)
      expect(store.evidenceData).not.toBeNull()
    })

    test('should handle UMAP fetch failure gracefully', async () => {
      mockGet.mockRejectedValue(new Error('UMAP fetch failed'))
      mockGetGeneGraph.mockResolvedValue('')

      const store = useReportStore()
      store.$patch({ taskId: 'test-001', selectedCluster: 1 })

      // Should not throw
      await expect(store.fetchViewData()).resolves.toBeUndefined()
      // State should remain in initial/default state
      expect(store.umapData).toEqual([])
    })

    test('should handle gene graph fetch failure gracefully', async () => {
      mockGet.mockResolvedValue({
        data: {
          umap: { UMAP_1: [], UMAP_2: [] },
          clusters: [],
          celltypes: [],
        },
      })
      mockGetGeneGraph.mockRejectedValue(new Error('Graph fetch failed'))

      const store = useReportStore()
      store.$patch({ taskId: 'test-001', selectedCluster: 1 })

      await expect(store.fetchViewData()).resolves.toBeUndefined()
      expect(store.geneGraphXml).toBe('')
    })
  })

  // ================================================================
  // P2: generateSubcluster POST 请求
  // ================================================================
  describe('generateSubcluster [P2]', () => {
    beforeEach(() => {
      vi.clearAllMocks()
    })

    test('should POST to /api/tasks/:taskId/refine', async () => {
      mockPost.mockResolvedValue({ data: { success: true } })

      const store = useReportStore()
      store.taskId = 'test-001'
      store.selectedCluster = 1
      store.subclusterCelltype1 = 'Leaf'
      store.subclusterCelltype2 = 'Root'

      await store.generateSubcluster('Leaf', 'Root')

      expect(mockPost).toHaveBeenCalledWith(
        expect.stringContaining('/api/tasks/test-001/refine'),
        expect.objectContaining({
          cluster_key: 1,
          celltype1: 'Leaf',
          celltype2: 'Root',
        })
      )
    })

    test('should return early when canGenerateSubcluster is false', async () => {
      const store = useReportStore()
      store.taskId = 'test-001'
      // subclusterCelltype1 and subclusterCelltype2 are null → canGenerateSubcluster = false

      await store.generateSubcluster(null, 'Root')

      expect(mockPost).not.toHaveBeenCalled()
    })

    test('should handle error gracefully', async () => {
      mockPost.mockRejectedValue(new Error('API error'))

      const store = useReportStore()
      store.taskId = 'test-001'
      store.selectedCluster = 1

      // Should not throw
      await expect(
        store.generateSubcluster('Leaf', 'Root')
      ).resolves.toBeUndefined()
    })
  })

  // ================================================================
  // P2: saveSubcluster POST 请求
  // ================================================================
  describe('saveSubcluster [P2]', () => {
    beforeEach(() => {
      vi.clearAllMocks()
    })

    test('should POST to /api/tasks/:taskId/refine/save', async () => {
      mockPost.mockResolvedValue({ data: { success: true } })

      const store = useReportStore()
      store.taskId = 'test-001'
      store.selectedCluster = 1
      store.subclusterCelltype1 = 'Leaf'
      store.subclusterCelltype2 = 'Root'

      await store.saveSubcluster()

      expect(mockPost).toHaveBeenCalledWith(
        expect.stringContaining('/api/tasks/test-001/refine/save'),
        expect.objectContaining({
          cluster_key: 1,
        })
      )
    })

    test('should handle error gracefully', async () => {
      mockPost.mockRejectedValue(new Error('Save failed'))

      const store = useReportStore()
      store.taskId = 'test-001'
      store.selectedCluster = 1
      store.subclusterCelltype1 = 'Leaf'
      store.subclusterCelltype2 = 'Root'

      await expect(store.saveSubcluster()).resolves.toBeUndefined()
    })
  })

  // ================================================================
  // P2: weightedGraph / bestHomoloList getters
  // ================================================================
  describe('weightedGraph & bestHomoloList [P2]', () => {
    test('weightedGraph should return parsed result from geneGraphXml', () => {
      const store = useReportStore()
      store.geneGraphXml = ''

      const result = store.weightedGraph
      expect(result).toEqual({ nodes: [], links: [] })
    })

    test('bestHomoloList should return empty array when graphUpstreamCelltype is null', () => {
      const store = useReportStore()

      expect(store.bestHomoloList).toEqual([])
    })
  })

  // ================================================================
  // P2: activeCelltypes getter
  // ================================================================
  describe('activeCelltypes [P2]', () => {
    test('should return a Set of celltypes for the selected cluster', () => {
      const store = useReportStore()
      store.umapData = [
        { UMAP_1: 1, UMAP_2: 2, cluster: '0', celltype: 'Leaf' },
        { UMAP_1: 3, UMAP_2: 4, cluster: '1', celltype: 'Root' },
        { UMAP_1: 5, UMAP_2: 6, cluster: '0', celltype: 'Stem' },
      ]
      store.selectedCluster = 0

      const result = store.activeCelltypes
      expect(result.has('Leaf')).toBe(true)
      expect(result.has('Stem')).toBe(true)
      expect(result.has('Root')).toBe(false)
    })

    test('should return all celltypes when selectedCluster is null', () => {
      const store = useReportStore()
      store.celltypes = ['Leaf', 'Root', 'Stem']
      store.selectedCluster = null

      const result = store.activeCelltypes
      expect(result.has('Leaf')).toBe(true)
      expect(result.has('Root')).toBe(true)
      expect(result.has('Stem')).toBe(true)
    })
  })
})

// ================================================================
// Story: legend-redesign — Tab-switched Celltype/Cluster legend system
// Additive block; existing AC5 coverage above is unchanged.
// ================================================================

function makeStoreWithState({ celltypes = [], clusters = [] } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useReportStore()
  store.celltypes = celltypes
  store.clusters = clusters
  return store
}

describe('ReportPage legend state (Story: legend-redesign)', () => {
  describe('legendPaletteSize', () => {
    it('returns 1 when both celltypes and clusters are empty', () => {
      const store = makeStoreWithState({ celltypes: [], clusters: [] })
      expect(store.legendPaletteSize).toBe(1)
    })

    it('returns the celltype count when it is the larger dimension', () => {
      const store = makeStoreWithState({ celltypes: ['A', 'B', 'C'], clusters: ['1'] })
      expect(store.legendPaletteSize).toBe(3)
    })

    it('returns the cluster count when it is the larger dimension', () => {
      const store = makeStoreWithState({ celltypes: ['A'], clusters: ['0', '1', '2', '3', '4'] })
      expect(store.legendPaletteSize).toBe(5)
    })
  })

  describe('legendPalette', () => {
    it('returns exactly legendPaletteSize colors', () => {
      const store = makeStoreWithState({ celltypes: ['A', 'B', 'C', 'D'], clusters: [] })
      expect(store.legendPalette).toHaveLength(4)
    })

    it('returns distinct hex/CSS colors (no duplicates for n ≤ 22)', () => {
      const store = makeStoreWithState({
        celltypes: Array.from({ length: 20 }, (_, i) => `ct_${i}`),
        clusters: [],
      })
      const set = new Set(store.legendPalette)
      expect(set.size).toBe(20)
    })
  })

  describe('celltypeColorMap / clusterColorMap', () => {
    it('celltypeColorMap maps each celltype to a palette color', () => {
      const store = makeStoreWithState({ celltypes: ['A', 'B'], clusters: [] })
      const map = store.celltypeColorMap
      expect(map.A).toBe(store.legendPalette[0])
      expect(map.B).toBe(store.legendPalette[1])
    })

    it('clusterColorMap maps each cluster to a palette color', () => {
      const store = makeStoreWithState({ celltypes: [], clusters: ['c0', 'c1'] })
      const map = store.clusterColorMap
      expect(map.c0).toBe(store.legendPalette[0])
      expect(map.c1).toBe(store.legendPalette[1])
    })
  })

  describe('setLegendMode', () => {
    it('starts in celltype mode', () => {
      const store = makeStoreWithState()
      expect(store.legendMode).toBe('celltype')
    })

    it('switching to cluster clears activeHighlight', () => {
      const store = makeStoreWithState()
      store.setHighlight('Some Celltype')
      store.setLegendMode('cluster')
      expect(store.activeHighlight).toBeNull()
    })

    it('switching to celltype clears legendClusterHighlight', () => {
      const store = makeStoreWithState()
      store.setClusterLegendHighlight('cluster_5')
      // First switch to cluster mode (so the subsequent celltype call is a
      // *real* mode change and not a no-op — see the "is a no-op" test below).
      store.setLegendMode('cluster')
      store.setLegendMode('celltype')
      expect(store.legendClusterHighlight).toBeNull()
    })

    it('ignores unknown modes', () => {
      const store = makeStoreWithState()
      store.setLegendMode('not-a-mode')
      expect(store.legendMode).toBe('celltype')
    })

    it('is a no-op when setting the same mode', () => {
      const store = makeStoreWithState()
      store.setClusterLegendHighlight('c1')
      store.setLegendMode('celltype')  // already celltype — no-op
      expect(store.legendClusterHighlight).toBe('c1')
    })
  })

  describe('setClusterLegendHighlight', () => {
    it('sets the highlight on first click', () => {
      const store = makeStoreWithState({ clusters: ['c0', 'c1'] })
      store.setClusterLegendHighlight('c0')
      expect(store.legendClusterHighlight).toBe('c0')
    })

    it('clears the highlight on second click of the same cluster', () => {
      const store = makeStoreWithState({ clusters: ['c0'] })
      store.setClusterLegendHighlight('c0')
      store.setClusterLegendHighlight('c0')
      expect(store.legendClusterHighlight).toBeNull()
    })

    it('switches directly when a different cluster is clicked', () => {
      const store = makeStoreWithState({ clusters: ['c0', 'c1', 'c2'] })
      store.setClusterLegendHighlight('c0')
      store.setClusterLegendHighlight('c1')
      expect(store.legendClusterHighlight).toBe('c1')
    })

    it('does NOT call selectCluster when clearing with null (avoids wiping the gene graph)', () => {
      const store = makeStoreWithState({ clusters: ['c0', 'c1'] })
      const spy = vi.spyOn(store, 'selectCluster')
      store.setClusterLegendHighlight('c0')
      expect(spy).toHaveBeenCalledTimes(1)
      spy.mockClear()

      // Clear via explicit null — this simulates the canvas emitting
      // update:highlightKey(null) when the user clicks blank plot area.
      store.setClusterLegendHighlight(null)
      expect(store.legendClusterHighlight).toBeNull()
      expect(spy).not.toHaveBeenCalled()
    })

    it('does NOT call selectCluster when toggling off a non-null cluster', () => {
      const store = makeStoreWithState({ clusters: ['c0'] })
      const spy = vi.spyOn(store, 'selectCluster')
      store.setClusterLegendHighlight('c0')
      expect(spy).toHaveBeenCalledTimes(1)
      spy.mockClear()

      store.setClusterLegendHighlight('c0')  // toggle off
      expect(spy).not.toHaveBeenCalled()
    })
  })
})
