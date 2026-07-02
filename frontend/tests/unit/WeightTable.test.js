/**
 * Story 18.B3 — WeightTable Component Tests
 *
 * Tests for the WeightTable component that displays cell type weights:
 *   - el-table with Celltype (color dot) + Init_weight (bar visualization)
 *   - Row click → store.expandCelltype(celltype)
 *   - Active row highlight via weight-row-active class
 *   - Empty state via el-empty
 *   - Loading skeleton state
 *
 * ✅ Story 18.B3 — WeightTable implementation complete.
 *
 * Note: el-table slot content (celltype names, weight-bar-cell) is not
 * rendered in happy-dom test environment. Tests verify structural DOM
 * (row count, row classes with weight-row-active, empty/loading states)
 * and store action invocation (expandCelltype on row click).
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import { useReportStore } from '@/stores/report'
import { mountWithI18n } from './_helpers/mountWithI18n'
import WeightTable from '@/components/report/WeightTable.vue'

// ==================== Sample Data ====================

const MOCK_WEIGHTS = [
  { celltype: 'Neuron', init_weight: 0.85 },
  { celltype: 'Astrocyte', init_weight: 0.62 },
  { celltype: 'Microglia', init_weight: 0.31 },
]

const MOCK_CELLTYPES = MOCK_WEIGHTS.map(w => w.celltype)

// ==================== Helpers ====================

function createWeightTableEnv(overrides = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useReportStore()

  // Set underlying refs (computed properties celltypeColorMap/maxWeight
  // derive from celltypes/weightsData and cannot be assigned directly).
  const defaults = {
    weightsData: MOCK_WEIGHTS,
    celltypes: MOCK_CELLTYPES,
    graphUpstreamCelltype: null,
    loading: false,
  }

  store.$patch({ ...defaults, ...overrides })

  store.expandCelltype = vi.fn()

  return { store, pinia }
}

// ==================== Tests ====================

describe('WeightTable - Story 18.B3', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ================================================================
  // Test 1: WeightTable renders data rows correctly
  // ================================================================
  describe('renders weight data - Story 18.B3', () => {
    test('[P0] WeightTable renders correct number of rows matching weightsData.length', () => {
      const { pinia } = createWeightTableEnv()
      const wrapper = mountWithI18n(WeightTable, { pinia, global: { plugins: [ElementPlus] } })

      const rows = wrapper.findAll('.el-table__body tr')
      expect(rows).toHaveLength(3)  // MOCK_WEIGHTS.length
    })

    test('[P2] WeightTable container renders with data', () => {
      const { pinia } = createWeightTableEnv()
      const wrapper = mountWithI18n(WeightTable, { pinia, global: { plugins: [ElementPlus] } })

      // Container exists — verifies the component renders (not just empty/loading)
      expect(wrapper.find('.weight-table').exists()).toBe(true)
      expect(wrapper.find('.el-table').exists()).toBe(true)
    })
  })

  // ================================================================
  // Test 2: Row click triggers store.expandCelltype
  // ================================================================
  describe('row click interaction - Story 18.B3', () => {
    test('[P0] Row click calls store.expandCelltype with the row celltype', async () => {
      const { store, pinia } = createWeightTableEnv()
      const wrapper = mountWithI18n(WeightTable, { pinia, global: { plugins: [ElementPlus] } })

      const rows = wrapper.findAll('.el-table__body tr')
      await rows[0].trigger('click')

      expect(store.expandCelltype).toHaveBeenCalledWith('Neuron')
    })

    test('[P1] Clicking a different row calls expandCelltype with that celltype', async () => {
      const { store, pinia } = createWeightTableEnv()
      const wrapper = mountWithI18n(WeightTable, { pinia, global: { plugins: [ElementPlus] } })

      const rows = wrapper.findAll('.el-table__body tr')
      await rows[1].trigger('click')

      expect(store.expandCelltype).toHaveBeenCalledWith('Astrocyte')
    })
  })

  // ================================================================
  // Test 3: Active row highlight class
  // ================================================================
  describe('active row highlight - Story 18.B3', () => {
    test('[P0] Row matching graphUpstreamCelltype has weight-row-active class', () => {
      const { pinia } = createWeightTableEnv({ graphUpstreamCelltype: 'Neuron' })
      const wrapper = mountWithI18n(WeightTable, { pinia, global: { plugins: [ElementPlus] } })

      const activeRows = wrapper.findAll('tr.weight-row-active')
      expect(activeRows.length).toBeGreaterThanOrEqual(1)
      // Not ALL rows should have the active class
      expect(activeRows.length).toBeLessThan(MOCK_WEIGHTS.length)
    })

    test('[P1] No row has active class when graphUpstreamCelltype is null', () => {
      const { pinia } = createWeightTableEnv({ graphUpstreamCelltype: null })
      const wrapper = mountWithI18n(WeightTable, { pinia, global: { plugins: [ElementPlus] } })

      const activeRows = wrapper.findAll('tr.weight-row-active')
      expect(activeRows).toHaveLength(0)
    })
  })

  // ================================================================
  // Test 4: Empty and loading states
  // ================================================================
  describe('empty and loading states - Story 18.B3', () => {
    test('[P0] WeightTable shows el-empty when weightsData is null', () => {
      const { pinia } = createWeightTableEnv({ weightsData: null })
      const wrapper = mountWithI18n(WeightTable, { pinia, global: { plugins: [ElementPlus] } })

      expect(wrapper.find('.el-empty').exists()).toBe(true)
      expect(wrapper.find('.el-table').exists()).toBe(false)
    })

    test('[P0] WeightTable shows el-empty when weightsData is empty array', () => {
      const { pinia } = createWeightTableEnv({ weightsData: [] })
      const wrapper = mountWithI18n(WeightTable, { pinia, global: { plugins: [ElementPlus] } })

      expect(wrapper.find('.el-empty').exists()).toBe(true)
    })

    test('[P1] WeightTable shows el-skeleton when store.loading is true', () => {
      const { pinia } = createWeightTableEnv({ loading: true })
      const wrapper = mountWithI18n(WeightTable, { pinia, global: { plugins: [ElementPlus] } })

      expect(wrapper.find('.el-skeleton').exists()).toBe(true)
      expect(wrapper.find('.el-table').exists()).toBe(false)
    })

    test('[P1] WeightTable shows data table after loading completes', () => {
      const { pinia } = createWeightTableEnv({ loading: false })
      const wrapper = mountWithI18n(WeightTable, { pinia, global: { plugins: [ElementPlus] } })

      expect(wrapper.find('.el-skeleton').exists()).toBe(false)
      expect(wrapper.find('.weight-table').exists()).toBe(true)
    })
  })
})
