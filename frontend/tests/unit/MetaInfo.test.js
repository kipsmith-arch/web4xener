/**
 * Story 18.B3 — MetaInfo Component Tests
 *
 * Tests for the MetaInfo component that displays task metadata:
 *   - Key-value list: Organ, Species, Cluster Key, Submit Time,
 *     Clusters count, Celltypes count
 *   - Download ZIP button
 *   - Loading skeleton state
 *   - Null data fallback
 *
 * ✅ Story 18.B3 — MetaInfo implementation complete.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import { useReportStore } from '@/stores/report'
import { mountWithI18n } from './_helpers/mountWithI18n'
import MetaInfo from '@/components/report/MetaInfo.vue'

// ==================== Helpers ====================

/**
 * Create a pre-configured Pinia store with the given state overrides.
 * Returns an object with { store, pinia } so mountWithI18n can use
 * the same pinia instance the component will see.
 */
function createMetaInfoEnv(overrides = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useReportStore()

  const defaults = {
    taskDetail: {
      organ: 'Brain',
      model_species: ['arabidopsis_thaliana'],
      cluster_key: 'leiden_1.0',
      submitTime: '2026-06-15T10:30:00Z',
      label: 'test-sample',
      status: 'finished',
    },
    clusters: ['0', '1', '2'],
    celltypes: ['Neuron', 'Astrocyte', 'Microglia'],
    loading: false,
  }

  // Set ref state using $patch (canonical Pinia way to set multiple state values)
  store.$patch({ ...defaults, ...overrides })
  return { store, pinia }
}

/**
 * Mount MetaInfo with the given pinia instance (so component sees
 * the same store state).
 */
function mountMetaInfo(pinia) {
  return mountWithI18n(MetaInfo, {
    pinia,
    global: { plugins: [ElementPlus] },
  })
}

// ==================== Tests ====================

describe('MetaInfo - Story 18.B3', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ================================================================
  // Test 1: MetaInfo renders all 6 info fields from store
  // ================================================================
  describe('renders info fields - Story 18.B3', () => {
    test('[P0] MetaInfo renders all 6 fields (organ/species/cluster_key/submitTime/clusters/celltypes)', () => {
      const { pinia } = createMetaInfoEnv()
      const wrapper = mountMetaInfo(pinia)
      const text = wrapper.text()
      expect(text).toContain('Organ')
      expect(text).toContain('Brain')
      expect(text).toContain('Species')
      // formatSpecies(['arabidopsis_thaliana']) returns 'arabidopsis thaliana'
      expect(text).toContain('arabidopsis')
      expect(text).toContain('Cluster Key')
      expect(text).toContain('leiden_1.0')
      expect(text).toContain('Submit Time')
      expect(text).toContain('Clusters')
      expect(text).toContain('3')       // store.clusters.length
      expect(text).toContain('Cell Types')
      expect(text).toContain('3')       // store.celltypes.length
    })
  })

  // ================================================================
  // Test 2: Null/undefined data shows '-' fallback
  // ================================================================
  describe('null data handling - Story 18.B3', () => {
    test('[P0] MetaInfo shows "-" when taskDetail is null', () => {
      const { pinia } = createMetaInfoEnv({ taskDetail: null, clusters: [], celltypes: [] })
      const wrapper = mountMetaInfo(pinia)

      // Renders 6 meta-rows all with '-' values
      const metaValues = wrapper.findAll('.meta-value')
      metaValues.forEach(val => {
        expect(['-', '0']).toContain(val.text())
      })
      expect(() => mountMetaInfo(pinia)).not.toThrow()
    })

    test('[P1] MetaInfo shows "-" when individual fields are null/undefined', () => {
      const { pinia } = createMetaInfoEnv({
        taskDetail: {
          organ: null,
          model_species: undefined,
          cluster_key: null,
          submitTime: undefined,
        },
      })
      const wrapper = mountMetaInfo(pinia)

      expect(wrapper.text()).toContain('-')
      expect(() => mountMetaInfo(pinia)).not.toThrow()
    })
  })

  // ================================================================
  // Test 3: Download ZIP button triggers store.handleDownload()
  // ================================================================
  describe('download button - Story 18.B3', () => {
    test('[P0] Download ZIP button exists and calls store.handleDownload on click', async () => {
      const { store, pinia } = createMetaInfoEnv()
      store.handleDownload = vi.fn()

      const wrapper = mountMetaInfo(pinia)

      const downloadBtn = wrapper.find('[data-testid="meta-download-btn"]')
      expect(downloadBtn.exists()).toBe(true)
      expect(downloadBtn.text()).toContain('Download ZIP')

      await downloadBtn.trigger('click')
      expect(store.handleDownload).toHaveBeenCalledOnce()
    })
  })

  // ================================================================
  // Test 4: Loading state shows el-skeleton placeholder
  // ================================================================
  describe('loading state - Story 18.B3', () => {
    test('[P0] MetaInfo shows el-skeleton when store.loading is true', () => {
      const { pinia } = createMetaInfoEnv({ loading: true })
      const wrapper = mountMetaInfo(pinia)

      // Should render skeleton instead of data rows
      expect(wrapper.find('.el-skeleton').exists()).toBe(true)
      expect(wrapper.find('[data-testid="meta-info"]').exists()).toBe(true)
      // Data rows should NOT be visible during loading
      expect(wrapper.find('.meta-row').exists()).toBe(false)
    })

    test('[P1] MetaInfo shows data rows after loading completes', () => {
      const { pinia } = createMetaInfoEnv({ loading: false })
      const wrapper = mountMetaInfo(pinia)

      expect(wrapper.find('.el-skeleton').exists()).toBe(false)
      expect(wrapper.findAll('.meta-row').length).toBe(6)
    })
  })

  // ================================================================
  // Test 5: Edge — clusters/celltypes as empty arrays
  // ================================================================
  describe('edge cases - Story 18.B3', () => {
    test('[P1] MetaInfo handles empty clusters and celltypes arrays', () => {
      const { pinia } = createMetaInfoEnv({ clusters: [], celltypes: [] })
      const wrapper = mountMetaInfo(pinia)

      expect(wrapper.text()).toContain('0')  // clusters.length = 0
      expect(() => mountMetaInfo(pinia)).not.toThrow()
    })
  })
})
