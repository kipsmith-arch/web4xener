import { describe, test, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import { useReportStore } from '@/stores/report'
import { mountWithI18n } from './_helpers/mountWithI18n'
import LegendPanel from '@/components/report/LegendPanel.vue'

function createLegendEnv({ celltypes = ['T cell', 'B cell'], clusters = ['0', '1', '2'] } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useReportStore()
  store.celltypes = celltypes
  store.clusters = clusters
  return { store, pinia }
}

describe('LegendPanel (Story: legend-redesign)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('renders celltype tags by default and hides cluster tags', () => {
    const { store, pinia } = createLegendEnv()
    const wrapper = mountWithI18n(LegendPanel, {
      pinia,
      global: { plugins: [ElementPlus] },
    })
    expect(wrapper.text()).toContain('T cell')
    expect(wrapper.text()).toContain('B cell')
    expect(wrapper.text()).not.toContain('0')  // cluster name not shown
    // Count only tag buttons (not the cloud container which shares the prefix).
    expect(wrapper.findAll('.legend-tag')).toHaveLength(2)
    expect(store.legendMode).toBe('celltype')
    wrapper.unmount()
  })

  test('clicking the cluster tab switches mode and renders cluster tags', async () => {
    const { store, pinia } = createLegendEnv()
    const wrapper = mountWithI18n(LegendPanel, {
      pinia,
      global: { plugins: [ElementPlus] },
    })
    // The Tab is an el-radio-group with two el-radio-button children.
    // Simulate by calling the store action directly (Tab is exercised in E2E).
    store.setLegendMode('cluster')
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('0')
    expect(wrapper.text()).toContain('1')
    expect(wrapper.text()).toContain('2')
    expect(wrapper.text()).not.toContain('T cell')
    expect(store.legendMode).toBe('cluster')
    wrapper.unmount()
  })

  test('switching to cluster mode clears any active celltype highlight', async () => {
    const { store, pinia } = createLegendEnv()
    const wrapper = mountWithI18n(LegendPanel, {
      pinia,
      global: { plugins: [ElementPlus] },
    })
    store.setHighlight('T cell')
    expect(store.activeHighlight).toBe('T cell')
    store.setLegendMode('cluster')
    expect(store.activeHighlight).toBeNull()
    wrapper.unmount()
  })

  test('clicking a celltype tag toggles activeHighlight', async () => {
    const { store, pinia } = createLegendEnv()
    const wrapper = mountWithI18n(LegendPanel, {
      pinia,
      global: { plugins: [ElementPlus] },
    })
    const tag = wrapper.find('[data-testid="legend-tag-T cell"]')
    expect(tag.exists()).toBe(true)
    await tag.trigger('click')
    expect(store.activeHighlight).toBe('T cell')
    await tag.trigger('click')
    expect(store.activeHighlight).toBeNull()
    wrapper.unmount()
  })

  test('clicking a cluster tag toggles legendClusterHighlight', async () => {
    const { store, pinia } = createLegendEnv()
    const wrapper = mountWithI18n(LegendPanel, {
      pinia,
      global: { plugins: [ElementPlus] },
    })
    store.setLegendMode('cluster')
    await wrapper.vm.$nextTick()
    const tag = wrapper.find('[data-testid="legend-tag-0"]')
    expect(tag.exists()).toBe(true)
    await tag.trigger('click')
    expect(store.legendClusterHighlight).toBe('0')
    await tag.trigger('click')
    expect(store.legendClusterHighlight).toBeNull()
    wrapper.unmount()
  })

  test('renders an empty-state message when there are no items in the current mode', async () => {
    const { pinia } = createLegendEnv({ celltypes: [], clusters: [] })
    const wrapper = mountWithI18n(LegendPanel, {
      pinia,
      global: { plugins: [ElementPlus] },
    })
    expect(wrapper.find('.el-empty').exists()).toBe(true)
    wrapper.unmount()
  })
})
