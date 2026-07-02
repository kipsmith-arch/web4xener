/**
 * Story 18.B4 — SubclusterPanel Component Tests (Red Phase)
 *
 * Red-Phase (TDD) scaffold for SubclusterPanel.vue.
 * All tests use test() to verify they are recognized by the test runner
 * but not executed until the component is implemented.
 *
 * SubclusterPanel reads from useReportStore and allows users to:
 *   - Select two cell types and generate a subcluster UMAP
 *   - Save the refinement result to global annotations
 *
 * API mocks:
 *   - getRefineUmapData from @/api/results (fetch subcluster UMAP)
 *   - saveRefineToGlobal from @/api/results (save to global)
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import { useReportStore } from '@/stores/report'
import { mountWithI18n } from './_helpers/mountWithI18n'
import SubclusterPanel from '@/components/report/SubclusterPanel.vue'

// Mock API modules at module level (hoisted by Vitest)
vi.mock('@/api/results', () => ({
  getRefineUmapData: vi.fn(),
  saveRefineToGlobal: vi.fn(),
}))

import { getRefineUmapData, saveRefineToGlobal } from '@/api/results'

// ==================== Helpers ====================

/**
 * Create a pre-configured Pinia store with subcluster-relevant state.
 * Returns { store, pinia } so mountWithI18n can use the same instance.
 */
function createStoreEnv(overrides = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useReportStore()

  const defaults = {
    taskId: 'test-task-001',
    selectedCluster: '3',
    subclusterCelltype1: null,
    subclusterCelltype2: null,
    subclusterUmapData: [],
    loading: false,
  }

  store.$patch({ ...defaults, ...overrides })
  return { store, pinia }
}

/**
 * Mount SubclusterPanel with the given pinia instance.
 */
function mountPanel(pinia) {
  return mountWithI18n(SubclusterPanel, {
    pinia,
    global: { plugins: [ElementPlus] },
  })
}

/**
 * Default mock UMAP data returned by getRefineUmapData.
 */
const MOCK_UMAP_RESULT = {
  umap: {
    UMAP_1: [0.12, 0.34, 0.56],
    UMAP_2: [0.78, 0.90, 0.11],
  },
  celltypes: ['TypeA', 'TypeB', 'TypeA'],
  cluster: '3',
}

// ==================== Tests ====================

describe('SubclusterPanel - Story 18.B4 (Red Phase)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ================================================================
  // Test 1: [P0] Generate button disabled when no celltype selected
  // ================================================================
  describe('Generate button disabled state', () => {
    test('[P0] Generate button is disabled when neither celltype is selected', () => {
      const { pinia } = createStoreEnv()
      const wrapper = mountPanel(pinia)

      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      expect(generateBtn.exists()).toBe(true)
      expect(generateBtn.attributes('disabled')).toBeDefined()
    })

    test('[P0] Generate button is disabled when only one celltype is selected', () => {
      const { pinia } = createStoreEnv({ subclusterCelltype1: 'epidermal-cell' })
      const wrapper = mountPanel(pinia)

      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      expect(generateBtn.attributes('disabled')).toBeDefined()
    })
  })

  // ================================================================
  // Test 2: [P0] Generate button enabled when both celltypes selected
  // ================================================================
  describe('Generate button enabled state', () => {
    test('[P0] Generate button is enabled when both celltypes are selected', () => {
      const { pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
      })
      const wrapper = mountPanel(pinia)

      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      expect(generateBtn.exists()).toBe(true)
      expect(generateBtn.attributes('disabled')).toBeUndefined()
    })

    test('[P0] Generate button reflects computed canGenerateSubcluster becoming true', () => {
      const { store, pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
      })
      expect(store.canGenerateSubcluster).toBe(true)

      const wrapper = mountPanel(pinia)

      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      expect(generateBtn.attributes('disabled')).toBeUndefined()
    })
  })

  // ================================================================
  // Test 3: [P0] UMAP canvas rendered after successful generate
  // ================================================================
  describe('UMAP canvas after generate', () => {
    test('[P0] UMAP canvas element is rendered after successful generate API call', async () => {
      const { pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
      })

      getRefineUmapData.mockResolvedValue(MOCK_UMAP_RESULT)

      const wrapper = mountPanel(pinia)

      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      await generateBtn.trigger('click')
      await wrapper.vm.$nextTick()

      // Verify the API was called with correct arguments
      expect(getRefineUmapData).toHaveBeenCalledWith(
        'test-task-001',
        '3',
        'epidermal-cell',
        'leaf-mesophyll',
      )

      // Canvas should be rendered
      const canvas = wrapper.find('[data-testid="subcluster-umap-canvas"]')
      expect(canvas.exists()).toBe(true)
    })

    test('[P0] Generate button text shows localized "Generate Subcluster"', () => {
      const { pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
      })
      const wrapper = mountPanel(pinia)

      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      expect(generateBtn.text()).toBe('Generate Subcluster')
    })
  })

  // ================================================================
  // Test 4: [P0] Save button shows "Saved" after save success
  // ================================================================
  describe('Save to Global button after generate', () => {
    test('[P0] Save button shows "Saved" text after successful save', async () => {
      const { pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
      })

      getRefineUmapData.mockResolvedValue(MOCK_UMAP_RESULT)
      saveRefineToGlobal.mockResolvedValue({ success: true })

      const wrapper = mountPanel(pinia)

      // Generate first so Save button is visible
      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      await generateBtn.trigger('click')
      await wrapper.vm.$nextTick()

      // Save button should be present
      const saveBtn = wrapper.find('[data-testid="subcluster-save-btn"]')
      expect(saveBtn.exists()).toBe(true)

      await saveBtn.trigger('click')
      await wrapper.vm.$nextTick()

      // After successful save, button text should change to "Saved"
      expect(saveBtn.text()).toBe('Saved')
    })
  })

  // ================================================================
  // Test 5: [P1] Loading state on generate button
  // ================================================================
  describe('Generate button loading state', () => {
    test('[P1] Generate button shows loading spinner while generating', async () => {
      const { pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
      })

      // Never resolve — keep promise pending
      getRefineUmapData.mockReturnValue(new Promise(() => {}))

      const wrapper = mountPanel(pinia)

      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      await generateBtn.trigger('click')

      // Button should show Element Plus loading class and be disabled
      expect(generateBtn.classes()).toContain('is-loading')
      expect(generateBtn.attributes('disabled')).toBeDefined()
    })

    test('[P1] Generate button returns to normal after API completes', async () => {
      const { pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
      })

      getRefineUmapData.mockResolvedValue(MOCK_UMAP_RESULT)

      const wrapper = mountPanel(pinia)

      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      await generateBtn.trigger('click')
      await wrapper.vm.$nextTick()

      // Loading state should be gone
      expect(generateBtn.classes()).not.toContain('is-loading')
      expect(generateBtn.attributes('disabled')).toBeUndefined()
    })
  })

  // ================================================================
  // Test 6: [P1] Error message on generate failure
  // ================================================================
  describe('Generate failure', () => {
    test('[P1] Error message is displayed when generate API call fails', async () => {
      const { pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
      })

      getRefineUmapData.mockRejectedValue(new Error('API error'))

      const wrapper = mountPanel(pinia)

      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      await generateBtn.trigger('click')
      await wrapper.vm.$nextTick()

      const errorEl = wrapper.find('[data-testid="subcluster-error"]')
      expect(errorEl.exists()).toBe(true)
      expect(errorEl.text()).toContain('Generation failed')
    })

    test('[P1] No UMAP canvas is rendered when generate fails', async () => {
      const { pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
      })

      getRefineUmapData.mockRejectedValue(new Error('API error'))

      const wrapper = mountPanel(pinia)

      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      await generateBtn.trigger('click')
      await wrapper.vm.$nextTick()

      const canvas = wrapper.find('[data-testid="subcluster-umap-canvas"]')
      expect(canvas.exists()).toBe(false)
    })
  })

  // ================================================================
  // Test 7: [P1] Empty state (el-empty) shown when no celltypes selected
  // ================================================================
  describe('Empty state', () => {
    test('[P1] el-empty component is shown when neither celltype is selected', () => {
      const { pinia } = createStoreEnv()
      const wrapper = mountPanel(pinia)

      const emptyEl = wrapper.find('[data-testid="subcluster-empty"]')
      expect(emptyEl.exists()).toBe(true)
    })

    test('[P1] Empty state is hidden once celltypes are selected', () => {
      const { pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
      })
      const wrapper = mountPanel(pinia)

      const emptyEl = wrapper.find('[data-testid="subcluster-empty"]')
      expect(emptyEl.exists()).toBe(false)
    })

    test('[P1] Empty state shows localized prompt text', () => {
      const { pinia } = createStoreEnv()
      const wrapper = mountPanel(pinia)

      const emptyEl = wrapper.find('[data-testid="subcluster-empty"]')
      expect(emptyEl.text()).toContain('Select two cell types to generate subcluster')
    })
  })

  // ================================================================
  // Test 8: [P2] Save emits 'saved' event
  // ================================================================
  describe('Save emits saved event', () => {
    test('[P2] Save button emits "saved" event after successful API call', async () => {
      const { pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
      })

      getRefineUmapData.mockResolvedValue(MOCK_UMAP_RESULT)
      saveRefineToGlobal.mockResolvedValue({ success: true })

      const wrapper = mountPanel(pinia)

      // Generate first
      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      await generateBtn.trigger('click')
      await wrapper.vm.$nextTick()

      // Save
      const saveBtn = wrapper.find('[data-testid="subcluster-save-btn"]')
      await saveBtn.trigger('click')
      await wrapper.vm.$nextTick()

      // Verify API was called
      expect(saveRefineToGlobal).toHaveBeenCalledOnce()

      // Verify 'saved' event was emitted
      expect(wrapper.emitted('saved')).toBeTruthy()
      expect(wrapper.emitted('saved').length).toBe(1)
    })

    test('[P2] "saved" event is emitted only once even if save is clicked multiple times', async () => {
      const { pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
      })

      getRefineUmapData.mockResolvedValue(MOCK_UMAP_RESULT)
      saveRefineToGlobal.mockResolvedValue({ success: true })

      const wrapper = mountPanel(pinia)

      // Generate first
      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      await generateBtn.trigger('click')
      await wrapper.vm.$nextTick()

      // Click save multiple times
      const saveBtn = wrapper.find('[data-testid="subcluster-save-btn"]')
      await saveBtn.trigger('click')
      await wrapper.vm.$nextTick()
      await saveBtn.trigger('click')
      await wrapper.vm.$nextTick()

      // 'saved' should be emitted only once (button becomes "Saved" / disabled)
      expect(wrapper.emitted('saved').length).toBe(1)
    })
  })

  // ================================================================
  // Test 9: [P2] Cluster switch race — stale API response discarded
  // ================================================================
  describe('cluster switch race condition', () => {
    test('[P2] generate API response is discarded when cluster changes during flight', async () => {
      const { store, pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
        selectedCluster: '3',
      })

      // Suppress store's internal watcher that would fire on selectedCluster change
      store.fetchViewData = vi.fn()

      // Capture the resolve function so we can control timing
      let resolveGenerate
      const slowPromise = new Promise(r => { resolveGenerate = r })
      getRefineUmapData.mockReturnValue(slowPromise)

      const wrapper = mountPanel(pinia)

      // Click generate
      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      await generateBtn.trigger('click')
      await wrapper.vm.$nextTick()

      // Switch cluster while generate is in flight
      store.selectedCluster = '5'
      await wrapper.vm.$nextTick()

      // Now resolve the API
      resolveGenerate(MOCK_UMAP_RESULT)
      await wrapper.vm.$nextTick()

      // Canvas should NOT be rendered — stale data was discarded
      const canvas = wrapper.find('[data-testid="subcluster-umap-canvas"]')
      expect(canvas.exists()).toBe(false)
    })

    test('[P2] save API response is discarded when cluster changes during flight', async () => {
      const { store, pinia } = createStoreEnv({
        subclusterCelltype1: 'epidermal-cell',
        subclusterCelltype2: 'leaf-mesophyll',
        selectedCluster: '3',
      })

      // Suppress store's internal watcher that would fire on selectedCluster change
      store.fetchViewData = vi.fn()

      let resolveSave
      const slowPromise = new Promise(r => { resolveSave = r })
      getRefineUmapData.mockResolvedValue(MOCK_UMAP_RESULT)
      saveRefineToGlobal.mockReturnValue(slowPromise)

      const wrapper = mountPanel(pinia)

      // Generate first
      const generateBtn = wrapper.find('[data-testid="subcluster-generate-btn"]')
      await generateBtn.trigger('click')
      await wrapper.vm.$nextTick()

      // Click save
      const saveBtn = wrapper.find('[data-testid="subcluster-save-btn"]')
      await saveBtn.trigger('click')
      await wrapper.vm.$nextTick()

      // Switch cluster while save is in flight
      store.selectedCluster = '5'
      await wrapper.vm.$nextTick()

      // Now resolve the save
      resolveSave({ success: true })
      await wrapper.vm.$nextTick()

      // 'saved' event should NOT have been emitted
      expect(wrapper.emitted('saved')).toBeFalsy()
    })
  })
})
