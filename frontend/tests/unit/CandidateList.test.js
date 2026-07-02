/**
 * Story 18.B4 — CandidateList Component Tests (Red Phase)
 *
 * CandidateList is a props-driven component that displays a list of
 * candidate cell types with colored dots, names, and weight bars.
 * It emits 'update:selected' on row click.
 * Selection exclusion logic (removing the other side's chosen celltype)
 * is handled by the parent (SectionSubcluster) via pre-filtered props.
 *
 * All tests are wrapped in test() per TDD Red Phase convention.
 * Remove .skip when implementing the component.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { mountWithI18n } from './_helpers/mountWithI18n'
import CandidateList from '@/components/report/CandidateList.vue'

// ==================== Sample Data ====================

const MOCK_CELLTYPES = ['Neuron', 'Astrocyte', 'Microglia']
const MOCK_COLORMAP = {
  Neuron: '#FF6B6B',
  Astrocyte: '#4ECDC4',
  Microglia: '#FFE66D',
}
const MOCK_WEIGHTS = [
  { celltype: 'Neuron', init_weight: 0.85 },
  { celltype: 'Astrocyte', init_weight: 0.62 },
  { celltype: 'Microglia', init_weight: 0.31 },
]
const MOCK_MAX_WEIGHT = 0.85

// ==================== Helpers ====================

/**
 * Mount CandidateList with the given props.
 * The component is props-driven (no Pinia store needed), but
 * mountWithI18n installs i18n and we add ElementPlus for el-empty.
 */
function mountCandidateList(props = {}) {
  return mountWithI18n(CandidateList, {
    props: {
      celltypes: MOCK_CELLTYPES,
      colorMap: MOCK_COLORMAP,
      selected: null,
      side: 1,
      weightsData: MOCK_WEIGHTS,
      maxWeightVal: MOCK_MAX_WEIGHT,
      ...props,
    },
    global: {
      plugins: [ElementPlus],
    },
  })
}

// ==================== Tests ====================

describe('CandidateList - Story 18.B4 (Red Phase)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ================================================================
  // Test 1: Render rows matching celltypes.length
  // ================================================================
  describe('renders celltype rows - Story 18.B4', () => {
    test('[P0] renders correct number of candidate-item rows matching celltypes.length', () => {
      const wrapper = mountCandidateList()
      const items = wrapper.findAll('.candidate-item')
      expect(items).toHaveLength(MOCK_CELLTYPES.length)
    })

    test('[P0] renders row for each celltype name in the list', () => {
      const wrapper = mountCandidateList()
      const text = wrapper.text()
      MOCK_CELLTYPES.forEach(ct => {
        expect(text).toContain(ct)
      })
    })
  })

  // ================================================================
  // Test 1b: Filterable search (AC3)
  // ================================================================
  describe('filterable search - Story 18.B4', () => {
    test('[P1] search input is rendered', () => {
      const wrapper = mountCandidateList()
      expect(wrapper.find('.candidate-search').exists()).toBe(true)
      expect(wrapper.find('.el-input__inner').exists()).toBe(true)
    })

    test('[P1] typing in search filters the displayed cell types', async () => {
      const wrapper = mountCandidateList()
      const searchInput = wrapper.find('.el-input__inner')
      await searchInput.setValue('neu')

      const items = wrapper.findAll('.candidate-item')
      expect(items).toHaveLength(1)
      expect(items[0].text()).toContain('Neuron')
    })

    test('[P1] search is case-insensitive', async () => {
      const wrapper = mountCandidateList()
      const searchInput = wrapper.find('.el-input__inner')
      await searchInput.setValue('ASTROCYTE')

      const items = wrapper.findAll('.candidate-item')
      expect(items).toHaveLength(1)
      expect(items[0].text()).toContain('Astrocyte')
    })

    test('[P1] empty search shows all items', async () => {
      const wrapper = mountCandidateList()
      const searchInput = wrapper.find('.el-input__inner')
      await searchInput.setValue('neuron')
      expect(wrapper.findAll('.candidate-item')).toHaveLength(1)

      await searchInput.setValue('')
      expect(wrapper.findAll('.candidate-item')).toHaveLength(MOCK_CELLTYPES.length)
    })
  })

  // ================================================================
  // Test 2: Selected row has candidate-item-active class
  // ================================================================
  describe('selected row highlight - Story 18.B4', () => {
    test('[P0] row matching selected prop has candidate-item-active class', () => {
      const wrapper = mountCandidateList({ selected: 'Astrocyte' })
      const activeItems = wrapper.findAll('.candidate-item-active')
      expect(activeItems).toHaveLength(1)
      expect(activeItems[0].text()).toContain('Astrocyte')
    })

    test('[P0] no row has active class when selected is null', () => {
      const wrapper = mountCandidateList({ selected: null })
      const activeItems = wrapper.findAll('.candidate-item-active')
      expect(activeItems).toHaveLength(0)
    })

    test('[P1] only the selected row has the active class, not others', () => {
      const wrapper = mountCandidateList({ selected: 'Neuron' })
      const items = wrapper.findAll('.candidate-item')
      items.forEach(item => {
        if (item.text().includes('Neuron')) {
          expect(item.classes()).toContain('candidate-item-active')
        } else {
          expect(item.classes()).not.toContain('candidate-item-active')
        }
      })
    })
  })

  // ================================================================
  // Test 3: Click triggers update:selected event
  // ================================================================
  describe('row click emits update:selected - Story 18.B4', () => {
    test('[P0] clicking a row emits update:selected with the celltype name', async () => {
      const wrapper = mountCandidateList()
      const items = wrapper.findAll('.candidate-item')
      await items[1].trigger('click')
      expect(wrapper.emitted('update:selected')).toBeTruthy()
      expect(wrapper.emitted('update:selected')[0]).toEqual(['Astrocyte'])
    })

    test('[P0] clicking the first row emits update:selected with first celltype', async () => {
      const wrapper = mountCandidateList()
      const items = wrapper.findAll('.candidate-item')
      await items[0].trigger('click')
      expect(wrapper.emitted('update:selected')[0]).toEqual(['Neuron'])
    })

    test('[P1] clicking the last row emits update:selected with last celltype', async () => {
      const wrapper = mountCandidateList()
      const items = wrapper.findAll('.candidate-item')
      await items[2].trigger('click')
      expect(wrapper.emitted('update:selected')[0]).toEqual(['Microglia'])
    })
  })

  // ================================================================
  // Test 4: Empty state when celltypes is empty
  // ================================================================
  describe('empty state - Story 18.B4', () => {
    test('[P1] shows el-empty when celltypes is an empty array', () => {
      const wrapper = mountCandidateList({ celltypes: [] })
      expect(wrapper.find('.el-empty').exists()).toBe(true)
    })

    test('[P1] does not render candidate-item rows when celltypes is empty', () => {
      const wrapper = mountCandidateList({ celltypes: [] })
      expect(wrapper.findAll('.candidate-item')).toHaveLength(0)
    })

    test('[P1] shows el-empty instead of candidate-list-header when celltypes is empty', () => {
      const wrapper = mountCandidateList({ celltypes: [] })
      // Header should still render (side label), but no items
      expect(wrapper.find('.candidate-list-header').exists()).toBe(true)
      expect(wrapper.find('.candidate-items').exists()).toBe(false)
    })
  })

  // ================================================================
  // Test 5: Exclusion logic — celltypes prop already pre-filtered
  //         by parent, so we verify that a pre-filtered list does not
  //         contain the excluded celltype.
  // ================================================================
  describe('exclusion logic (parent pre-filters celltypes) - Story 18.B4', () => {
    test('[P1] side=1 CandidateList does not render a celltype excluded by parent filter', () => {
      // Simulate parent filtering out 'Astrocyte' (e.g. because side=2 selected it)
      const filteredCelltypes = MOCK_CELLTYPES.filter(ct => ct !== 'Astrocyte')
      const wrapper = mountCandidateList({ celltypes: filteredCelltypes, side: 1 })

      const items = wrapper.findAll('.candidate-item')
      expect(items).toHaveLength(2)
      expect(wrapper.text()).not.toContain('Astrocyte')
    })

    test('[P1] side=2 CandidateList does not render a celltype excluded by parent filter', () => {
      // Simulate parent filtering out 'Neuron' (e.g. because side=1 selected it)
      const filteredCelltypes = MOCK_CELLTYPES.filter(ct => ct !== 'Neuron')
      const wrapper = mountCandidateList({ celltypes: filteredCelltypes, side: 2 })

      const items = wrapper.findAll('.candidate-item')
      expect(items).toHaveLength(2)
      expect(wrapper.text()).not.toContain('Neuron')
    })

    test('[P1] all rows excluded results in empty state', () => {
      // Both cell types already selected by the two sides — no candidates left
      const wrapper = mountCandidateList({ celltypes: [], side: 1 })
      expect(wrapper.find('.el-empty').exists()).toBe(true)
    })
  })

  // ================================================================
  // Test 6: Color dot rendering
  // ================================================================
  describe('color dot rendering - Story 18.B4', () => {
    test('[P2] each candidate-item contains a .candidate-dot element', () => {
      const wrapper = mountCandidateList()
      const items = wrapper.findAll('.candidate-item')
      items.forEach(item => {
        expect(item.find('.candidate-dot').exists()).toBe(true)
      })
    })

    test('[P2] candidate-dot has correct background-color from colorMap', () => {
      const wrapper = mountCandidateList()
      const items = wrapper.findAll('.candidate-item')
      MOCK_CELLTYPES.forEach((ct, idx) => {
        const dot = items[idx].find('.candidate-dot')
        // The component binds :style="{ backgroundColor: colorMap?.[ct] || '#999' }"
        // We check the inline style attribute
        const style = dot.attributes('style')
        expect(style).toContain(MOCK_COLORMAP[ct])
      })
    })
  })

  // ================================================================
  // Test 7: Weight bar rendering
  // ================================================================
  describe('weight bar rendering - Story 18.B4', () => {
    test('[P2] each candidate-item contains .weight-bar-option element', () => {
      const wrapper = mountCandidateList()
      const items = wrapper.findAll('.candidate-item')
      items.forEach(item => {
        expect(item.find('.weight-bar-option').exists()).toBe(true)
      })
    })

    test('[P2] each weight-bar-option contains a .weight-bar-fill child', () => {
      const wrapper = mountCandidateList()
      const items = wrapper.findAll('.candidate-item')
      items.forEach(item => {
        const bar = item.find('.weight-bar-option')
        expect(bar.find('.weight-bar-fill').exists()).toBe(true)
      })
    })

    test('[P2] weight-bar-option has --bar-pct CSS variable set correctly', () => {
      const wrapper = mountCandidateList()
      const items = wrapper.findAll('.candidate-item')

      // Neuron: 0.85 / 0.85 * 100 = 100%
      const neuronBar = items[0].find('.weight-bar-option')
      expect(neuronBar.attributes('style')).toContain('100.00%')

      // Astrocyte: 0.62 / 0.85 * 100 ≈ 72.94%
      const astrocyteBar = items[1].find('.weight-bar-option')
      expect(astrocyteBar.attributes('style')).toContain('72.94')

      // Microglia: 0.31 / 0.85 * 100 ≈ 36.47%
      const microgliaBar = items[2].find('.weight-bar-option')
      expect(microgliaBar.attributes('style')).toContain('36.47')
    })

    test('[P2] weight-bar-option displays weight value text', () => {
      const wrapper = mountCandidateList()
      const items = wrapper.findAll('.candidate-item')
      MOCK_WEIGHTS.forEach((w, idx) => {
        const text = items[idx].find('.weight-bar-option').text()
        expect(text).toContain(w.init_weight.toFixed(4))
      })
    })

    test('[P2] maxWeightVal=0 does not cause NaN% in bar width', () => {
      const wrapper = mountCandidateList({ maxWeightVal: 0 })
      const items = wrapper.findAll('.candidate-item')
      items.forEach(item => {
        const bar = item.find('.weight-bar-option')
        const style = bar.attributes('style')
        expect(style).not.toContain('NaN')
        expect(style).not.toContain('Infinity')
      })
    })

    test('[P2] maxWeightVal=null uses default fallback', () => {
      const wrapper = mountCandidateList({ maxWeightVal: null })
      const items = wrapper.findAll('.candidate-item')
      items.forEach(item => {
        const bar = item.find('.weight-bar-option')
        const style = bar.attributes('style')
        expect(style).toContain('%')
        expect(style).not.toContain('NaN')
      })
    })
  })
})
