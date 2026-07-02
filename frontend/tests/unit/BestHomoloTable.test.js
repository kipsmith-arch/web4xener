/**
 * Story 18.B4 — BestHomoloTable Component Tests (Red Phase)
 *
 * Tests for the BestHomoloTable component that displays best homolo matches
 * for the selected upstream celltype:
 *   - el-table with Gene + Homolo columns, data from store.bestHomoloList
 *   - Row click -> store.setHighlightPath({gene, homolo, celltype})
 *   - Active row highlight via best-homolo-row-active class
 *   - Two distinct empty states (no celltype selected vs no data for celltype)
 *   - Loading skeleton state
 *   - Guard: null/undefined row click does not throw
 *
 * 🔴 RED PHASE — All tests are skipped until the component is implemented.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import { useReportStore } from '@/stores/report'
import { mountWithI18n } from './_helpers/mountWithI18n'
import BestHomoloTable from '@/components/report/BestHomoloTable.vue'

// ==================== Sample Data ====================

const MOCK_HOMOLOS = [
  { gene: 'GAPDH', homolo: 'Gapdh', celltype: 'Neuron' },
  { gene: 'MALAT1', homolo: 'Malat1', celltype: 'Neuron' },
  { gene: 'ACTB', homolo: 'Actb', celltype: 'Neuron' },
]

// ==================== Helpers ====================

/**
 * Create a test environment with a fresh Pinia + ReportStore.
 *
 * bestHomoloList is a computed getter in the store and cannot be set via
 * $patch, so it is mocked via vi.spyOn on the getter. All other state
 * (loading, graphUpstreamCelltype, highlightPath) is patchable directly.
 */
function createEnv(overrides = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useReportStore()

  // State defaults (refs, patchable)
  const defaults = {
    loading: false,
    graphUpstreamCelltype: 'Neuron',
    highlightPath: null,
  }

  store.$patch({ ...defaults, ...overrides })

  // Mock the computed bestHomoloList getter (not patchable via $patch)
  const mockList = overrides.bestHomoloList !== undefined
    ? overrides.bestHomoloList
    : MOCK_HOMOLOS
  vi.spyOn(store, 'bestHomoloList', 'get').mockReturnValue(mockList)

  store.setHighlightPath = vi.fn()

  return { store, pinia }
}

// ==================== Tests ====================

describe('BestHomoloTable - Story 18.B4 (Red Phase)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ================================================================
  // Test 1: Data row rendering
  // ================================================================
  describe('renders homolo data', () => {
    test('[P0] renders correct number of rows matching bestHomoloList length', () => {
      const { pinia } = createEnv()
      const wrapper = mountWithI18n(BestHomoloTable, {
        pinia,
        global: { plugins: [ElementPlus] },
      })

      const rows = wrapper.findAll('.el-table__body tr')
      expect(rows).toHaveLength(3) // MOCK_HOMOLOS.length
    })
  })

  // ================================================================
  // Test 2: Row click triggers store.setHighlightPath
  // ================================================================
  describe('row click interaction', () => {
    test('[P0] row click calls store.setHighlightPath with {gene, homolo, celltype}', async () => {
      const { store, pinia } = createEnv()
      const wrapper = mountWithI18n(BestHomoloTable, {
        pinia,
        global: { plugins: [ElementPlus] },
      })

      const rows = wrapper.findAll('.el-table__body tr')
      await rows[0].trigger('click')

      expect(store.setHighlightPath).toHaveBeenCalledWith({
        gene: 'GAPDH',
        homolo: 'Gapdh',
        celltype: 'Neuron',
      })
    })

    test('[P2] clicking different rows calls setHighlightPath with different params', async () => {
      const { store, pinia } = createEnv()
      const wrapper = mountWithI18n(BestHomoloTable, {
        pinia,
        global: { plugins: [ElementPlus] },
      })

      const rows = wrapper.findAll('.el-table__body tr')

      await rows[1].trigger('click')
      expect(store.setHighlightPath).toHaveBeenCalledWith({
        gene: 'MALAT1',
        homolo: 'Malat1',
        celltype: 'Neuron',
      })

      await rows[2].trigger('click')
      expect(store.setHighlightPath).toHaveBeenCalledWith({
        gene: 'ACTB',
        homolo: 'Actb',
        celltype: 'Neuron',
      })
    })

    test('[P2] row click with null/undefined guard does not throw', async () => {
      const { store, pinia } = createEnv({
        bestHomoloList: [{ gene: null, homolo: null, celltype: null }],
      })
      const wrapper = mountWithI18n(BestHomoloTable, {
        pinia,
        global: { plugins: [ElementPlus] },
      })

      const rows = wrapper.findAll('.el-table__body tr')
      await expect(rows[0].trigger('click')).resolves.not.toThrow()
      expect(store.setHighlightPath).not.toHaveBeenCalled()
    })
  })

  // ================================================================
  // Test 3: Active row highlight class
  // ================================================================
  describe('active row highlight', () => {
    test('[P0] row matching highlightPath has best-homolo-row-active class', () => {
      const { pinia } = createEnv({
        highlightPath: { gene: 'GAPDH', homolo: 'Gapdh', celltype: 'Neuron' },
      })
      const wrapper = mountWithI18n(BestHomoloTable, {
        pinia,
        global: { plugins: [ElementPlus] },
      })

      const activeRows = wrapper.findAll('tr.best-homolo-row-active')
      expect(activeRows.length).toBeGreaterThanOrEqual(1)
      expect(activeRows).toHaveLength(1)
    })

    test('[P1] no row has active class when highlightPath is null', () => {
      const { pinia } = createEnv({ highlightPath: null })
      const wrapper = mountWithI18n(BestHomoloTable, {
        pinia,
        global: { plugins: [ElementPlus] },
      })

      const activeRows = wrapper.findAll('tr.best-homolo-row-active')
      expect(activeRows).toHaveLength(0)
    })
  })

  // ================================================================
  // Test 4: Empty and loading states
  // ================================================================
  describe('empty and loading states', () => {
    test('[P0] shows el-empty when graphUpstreamCelltype is null (emptySelect)', () => {
      const { pinia } = createEnv({
        graphUpstreamCelltype: null,
        bestHomoloList: [],
      })
      const wrapper = mountWithI18n(BestHomoloTable, {
        pinia,
        global: { plugins: [ElementPlus] },
      })

      expect(wrapper.find('.el-empty').exists()).toBe(true)
      expect(wrapper.find('.el-table').exists()).toBe(false)
    })

    test('[P1] shows el-empty when bestHomoloList is empty but celltype is set (emptyNoData)', () => {
      const { pinia } = createEnv({
        graphUpstreamCelltype: 'Neuron',
        bestHomoloList: [],
      })
      const wrapper = mountWithI18n(BestHomoloTable, {
        pinia,
        global: { plugins: [ElementPlus] },
      })

      expect(wrapper.find('.el-empty').exists()).toBe(true)
      expect(wrapper.find('.el-table').exists()).toBe(false)
    })

    test('[P1] shows el-skeleton when store.loading is true', () => {
      const { pinia } = createEnv({ loading: true })
      const wrapper = mountWithI18n(BestHomoloTable, {
        pinia,
        global: { plugins: [ElementPlus] },
      })

      expect(wrapper.find('.el-skeleton').exists()).toBe(true)
      expect(wrapper.find('.el-table').exists()).toBe(false)
    })

    test('[P1] renders data table when loading is false and data exists', () => {
      const { pinia } = createEnv({ loading: false })
      const wrapper = mountWithI18n(BestHomoloTable, {
        pinia,
        global: { plugins: [ElementPlus] },
      })

      expect(
        wrapper.find('[data-testid="best-homolo-table"]').exists()
      ).toBe(true)
      expect(wrapper.find('.el-table').exists()).toBe(true)
    })
  })
})
