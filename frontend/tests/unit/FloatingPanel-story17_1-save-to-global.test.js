import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { ElMessage } from 'element-plus'

// Mock D3
vi.mock('d3', () => ({
  scaleOrdinal: vi.fn(() => () => '#000000'),
  scaleLinear: vi.fn(() => ({
    domain: vi.fn().mockReturnThis(),
    range: vi.fn().mockReturnThis()
  })),
  schemeCategory10: ['#1f77b4', '#ff7f0e', '#2ca02c', '#d62728', '#9467bd', '#8c564b', '#e377c2', '#7f7f7f', '#bcbd22', '#17becf'],
  extent: vi.fn(() => [0, 1]),
}))

// Mock @/api/results with saveRefineToGlobal
const mockSaveRefineToGlobal = vi.fn()
const mockGetRefineUmapData = vi.fn()

vi.mock('@/api/results', () => ({
  getCelltypeWeight: vi.fn(() => Promise.resolve({ weights: [] })),
  getRefineUmapData: (...args) => mockGetRefineUmapData(...args),
  saveRefineToGlobal: (...args) => mockSaveRefineToGlobal(...args),
}))

const mockSubclusterData = {
  umap: {
    UMAP_1: [1.1, 2.2, 3.3],
    UMAP_2: [4.4, 5.5, 6.6]
  },
  celltypes: ['Leaf', 'Root', 'Stem']
}

let wrapper = null

async function mountFloatingPanel(props = {}) {
  const mod = await import('@/components/result/FloatingPanel.vue')
  const { mount } = await import('@vue/test-utils')
  const { default: ElementPlus } = await import('element-plus')
  const { default: i18n } = await import('@/i18n')
  wrapper = mount(mod.default, {
    props: {
      taskId: 'test-task-1',
      celltypes: ['Leaf', 'Root', 'Stem'],
      selectedCluster: '0',
      ...props,
    },
    global: {
      plugins: [ElementPlus, i18n],
      stubs: {
        'el-table': true,
        'el-table-column': true,
      },
    },
  })
  return wrapper
}

/**
 * Mount FloatingPanel with subcluster data pre-configured.
 * Eliminates repeated setData({ subclusterOpen, subclusterUmapData, subclusterSaved }) in tests.
 */
async function mountWithSubcluster(props = {}, subclusterOverrides = {}) {
  const w = await mountFloatingPanel(props)
  await w.setData({
    subclusterOpen: true,
    subclusterUmapData: mockSubclusterData,
    subclusterSaved: false,
    ...subclusterOverrides,
  })
  await w.vm.$nextTick()
  return w
}

describe('FloatingPanel.vue — Story 17.1: Save to Global (RED phase, ATDD)', () => {
  let elMsgSuccessSpy, elMsgErrorSpy

  beforeEach(() => {
    vi.clearAllMocks()
    mockGetRefineUmapData.mockResolvedValue(mockSubclusterData)
    mockSaveRefineToGlobal.mockResolvedValue({
      success: true,
      message: '细分结果已保存至全局注释',
      updated_cluster: '0',
    })
    elMsgSuccessSpy = vi.spyOn(ElMessage, 'success').mockImplementation(() => {})
    elMsgErrorSpy = vi.spyOn(ElMessage, 'error').mockImplementation(() => {})
  })

  afterEach(() => {
    vi.restoreAllMocks()
    elMsgSuccessSpy?.mockRestore()
    elMsgErrorSpy?.mockRestore()
    wrapper?.unmount()
    wrapper = null
  })

  // ==================== AC2: Save button display ====================

  describe('AC2: Save button display and behavior', () => {
    it('[P0] save button is NOT visible when subclusterUmapData is null', async () => {
      const w = await mountFloatingPanel()
      await w.setData({ subclusterOpen: true, subclusterUmapData: null })
      await w.vm.$nextTick()

      // 检查保存按钮不存在
      const allButtons = w.findAllComponents({ name: 'ElButton' })
      const saveBtn = allButtons.find(b => b.text().includes('Save to Global')
        || b.text().includes('保存到全局'))
      expect(saveBtn).toBeUndefined()
    })

    it('[P0] save button appears when subclusterUmapData exists and not saved', async () => {
      const w = await mountWithSubcluster()

      const allButtons = w.findAllComponents({ name: 'ElButton' })
      const saveBtn = allButtons.find(b => b.text().includes('Save to Global')
        || b.text().includes('保存到全局'))
      expect(saveBtn).toBeDefined()
    })

    it('[P0] save button is hidden after subclusterSaved becomes true (saved state)', async () => {
      const w = await mountWithSubcluster({}, { subclusterSaved: true })

      const allButtons = w.findAllComponents({ name: 'ElButton' })
      const saveBtn = allButtons.find(b => b.text().includes('Save to Global')
        || b.text().includes('保存到全局'))
      expect(saveBtn).toBeUndefined()
    })

    it('[P0] save button enters loading state during save API call', async () => {
      // Make the save promise never resolve during the check
      mockSaveRefineToGlobal.mockImplementation(() => new Promise(() => {}))

      const w = await mountWithSubcluster()

      // Call the save method
      w.vm.saveSubclusterToGlobal()
      await w.vm.$nextTick()

      expect(w.vm.subclusterSaveLoading).toBe(true)
    })

    it('[P1] save success: button becomes disabled, show success message', async () => {
      const w = await mountWithSubcluster()

      await w.vm.saveSubclusterToGlobal()
      await w.vm.$nextTick()

      // After successful save
      expect(w.vm.subclusterSaveLoading).toBe(false)
      expect(w.vm.subclusterSaved).toBe(true)
    })

    it('[P1] save failure: button re-enabled, error shown', async () => {
      mockSaveRefineToGlobal.mockRejectedValue(new Error('API Error'))

      const w = await mountWithSubcluster()

      await w.vm.saveSubclusterToGlobal()
      await w.vm.$nextTick()

      // After failed save, button should be re-enabled
      expect(w.vm.subclusterSaveLoading).toBe(false)
      expect(w.vm.subclusterSaved).toBe(false)
    })

    // ========== 新增测试 (Story 17.1 测试补充) ==========

    it('[P1] save success calls ElMessage.success', async () => {
      const w = await mountWithSubcluster()

      await w.vm.saveSubclusterToGlobal()
      await w.vm.$nextTick()

      expect(elMsgSuccessSpy).toHaveBeenCalled()
    })

    it('[P1] save failure calls ElMessage.error', async () => {
      mockSaveRefineToGlobal.mockRejectedValue(new Error('API Error'))

      const w = await mountWithSubcluster()

      await w.vm.saveSubclusterToGlobal()
      await w.vm.$nextTick()

      expect(elMsgErrorSpy).toHaveBeenCalled()
    })
  })

  // ==================== AC3: UMAP refresh after save ====================

  describe('AC3: Save triggers UMAP refresh', () => {
    it('[P1] save success emits refine-saved event for UMAP refresh', async () => {
      const w = await mountWithSubcluster()

      await w.vm.saveSubclusterToGlobal()
      await w.vm.$nextTick()

      const emitted = w.emitted()
      // The event could be 'refineSaved' (camelCase)
      const emitEvents = emitted['refine-saved'] || emitted['refineSaved'] || []
      expect(emitEvents.length).toBe(1)
    })

    it('[P1] save calls saveRefineToGlobal with correct params', async () => {
      const w = await mountWithSubcluster({
        taskId: 'test-task-42',
        selectedCluster: 'cluster_2',
        celltypes: ['Leaf', 'Root', 'Stem'],
      })
      await w.setData({ subclusterCelltype1: 'Leaf', subclusterCelltype2: 'Root' })

      await w.vm.saveSubclusterToGlobal()
      await w.vm.$nextTick()

      expect(mockSaveRefineToGlobal).toHaveBeenCalledWith(
        'test-task-42',
        expect.any(String),  // cluster_id
        expect.any(String),  // type_str
      )
    })

    // ========== 新增测试 (Story 17.1 测试补充) ==========

    it('[P1] type_str is constructed by sorting celltypes and joining with __', async () => {
      const w = await mountWithSubcluster({
        taskId: 't',
        selectedCluster: '0',
        celltypes: ['Leaf', 'Root', 'Stem'],
      })
      await w.setData({ subclusterCelltype1: 'Root', subclusterCelltype2: 'Leaf' })

      await w.vm.saveSubclusterToGlobal()
      await w.vm.$nextTick()

      // 即使传参顺序是 Root, Leaf, type_str 应是排序后的 Leaf__Root
      expect(mockSaveRefineToGlobal).toHaveBeenCalledWith(
        't',
        '0',
        'Leaf__Root',
      )
    })
  })

  // ==================== AC4: State management ====================

  describe('AC4: State management after save', () => {
    it('[P1] switching cluster resets subclusterSaved to false', async () => {
      const w = await mountWithSubcluster({}, { subclusterSaved: true, subclusterUmapData: null })

      // Simulate cluster change by updating selectedCluster prop
      // (Real component should watch selectedCluster and reset)
      await w.setProps({ selectedCluster: '1' })
      await w.vm.$nextTick()

      // The component should reset subclusterSaved on cluster change
      expect(w.vm.subclusterSaved).toBe(false)
    })

    // ========== 新增测试 (Story 17.1 测试补充) ==========

    it('[P1] re-generating subcluster resets subclusterSaved to false (AC4)', async () => {
      const w = await mountWithSubcluster(
        { taskId: 'test-task', selectedCluster: '0' },
        { subclusterSaved: true, subclusterCelltype1: 'Leaf', subclusterCelltype2: 'Root' },
      )

      // Generate subcluster — should reset subclusterSaved to false
      await w.vm.generateSubcluster()
      await w.vm.$nextTick()

      expect(w.vm.subclusterSaved).toBe(false)
    })

    it('[P2] calling save again while loading is blocked by re-entry guard', async () => {
      // P4: saveSubclusterToGlobal 有代码级重入守卫 subclusterSaveLoading
      // 第二次调用应被静默阻止
      let resolveSave
      let callCount = 0
      mockSaveRefineToGlobal.mockImplementation(
        () => new Promise((resolve) => { callCount++; resolveSave = resolve })
      )

      const w = await mountWithSubcluster()

      // First call starts the save
      w.vm.saveSubclusterToGlobal()
      await w.vm.$nextTick()

      // Second call is blocked by the re-entry guard
      w.vm.saveSubclusterToGlobal()
      await w.vm.$nextTick()

      // Only one call went through (P4 re-entry guard)
      expect(callCount).toBe(1)

      // Complete the save
      if (resolveSave) {
        resolveSave({
          success: true,
          message: '细分结果已保存至全局注释',
          updated_cluster: '0',
        })
      }
      await w.vm.$nextTick()

      // Final state should be correct after the single save
      expect(w.vm.subclusterSaved).toBe(true)
    })
  })
})
