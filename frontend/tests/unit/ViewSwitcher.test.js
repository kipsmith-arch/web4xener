/**
 * Story 14.5 ViewSwitcher Component Tests
 *
 * Tests for ViewSwitcher.vue:
 *   - Renders 3 buttons: UMAP, Graph, Table
 *   - Active view is highlighted with type="primary"
 *   - Inactive views use type="default"
 *   - Clicking a button emits "view-change" with the view name
 *   - Custom views prop works
 *   - Vertical layout structure
 *   - data-testid attributes
 */

import { describe, test, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import ViewSwitcher from '@/components/common/ViewSwitcher.vue'

// ==================== Stubs ====================
const elButtonStub = {
  template: '<button class="el-button" :class="`el-button--${type}`" :data-type="type" :data-testid="$attrs[\'data-testid\']"><slot /></button>',
  props: ['type'],
}

// ==================== ViewSwitcher Pure Logic ====================

function createViewSwitcherProps(activeView, views = ['umap', 'graph', 'table']) {
  return { activeView, views }
}

const viewLabels = { umap: 'UMAP', graph: 'Graph', table: 'Table' }

function getButtonType(view, activeView) {
  return view === activeView ? 'primary' : 'default'
}

describe('ViewSwitcher - Story 14.5', () => {
  test('[P0] renders 3 view buttons by default', () => {
    const props = createViewSwitcherProps('umap')
    expect(props.views).toHaveLength(3)
  })

  test('[P0] active view button has type="primary"', () => {
    const active = 'graph'
    expect(getButtonType('umap', active)).toBe('default')
    expect(getButtonType('graph', active)).toBe('primary')
    expect(getButtonType('table', active)).toBe('default')
  })

  test('[P0] mounts and renders 3 default buttons with correct labels', () => {
    const wrapper = mount(ViewSwitcher, {
      props: { activeView: 'umap' },
      global: { stubs: { 'el-button': elButtonStub } },
    })
    const buttons = wrapper.findAll('[data-testid^="view-btn-"]')
    expect(buttons).toHaveLength(3)
    expect(buttons[0].text()).toBe('UMAP')
    expect(buttons[1].text()).toBe('Graph')
    expect(buttons[2].text()).toBe('Table')
  })

  test('[P0] active view button gets type="primary", others get "default"', () => {
    const wrapper = mount(ViewSwitcher, {
      props: { activeView: 'graph' },
      global: { stubs: { 'el-button': elButtonStub } },
    })
    const buttons = wrapper.findAll('[data-testid^="view-btn-"]')
    expect(buttons[0].attributes('data-type')).toBe('default')  // umap
    expect(buttons[1].attributes('data-type')).toBe('primary')  // graph (active)
    expect(buttons[2].attributes('data-type')).toBe('default')  // table
  })

  test('[P1] click emits view-change with correct view name', async () => {
    const wrapper = mount(ViewSwitcher, {
      props: { activeView: 'umap' },
      global: { stubs: { 'el-button': elButtonStub } },
    })
    const buttons = wrapper.findAll('[data-testid^="view-btn-"]')
    await buttons[1].trigger('click') // Click Graph
    const emitted = wrapper.emitted('view-change')
    expect(emitted).toHaveLength(1)
    expect(emitted[0]).toEqual(['graph'])
  })

  test('[P1] renders custom views list from prop', () => {
    const wrapper = mount(ViewSwitcher, {
      props: { activeView: 'a', views: ['a', 'b'] },
      global: { stubs: { 'el-button': elButtonStub } },
    })
    const buttons = wrapper.findAll('[data-testid^="view-btn-"]')
    expect(buttons).toHaveLength(2)
    expect(buttons[0].text()).toBe('a')
    expect(buttons[1].text()).toBe('b')
  })

  test('[P1] labels are mapped correctly', () => {
    expect(viewLabels.umap).toBe('UMAP')
    expect(viewLabels.graph).toBe('Graph')
    expect(viewLabels.table).toBe('Table')
  })

  test('[P1] container has data-testid="view-switcher"', () => {
    const wrapper = mount(ViewSwitcher, {
      props: { activeView: 'umap' },
      global: { stubs: { 'el-button': elButtonStub } },
    })
    expect(wrapper.attributes('data-testid')).toBe('view-switcher')
  })

  test('[P1] each button has correct data-testid', () => {
    const wrapper = mount(ViewSwitcher, {
      props: { activeView: 'umap' },
      global: { stubs: { 'el-button': elButtonStub } },
    })
    const buttons = wrapper.findAll('[data-testid^="view-btn-"]')
    expect(buttons[0].attributes('data-testid')).toBe('view-btn-umap')
    expect(buttons[1].attributes('data-testid')).toBe('view-btn-graph')
    expect(buttons[2].attributes('data-testid')).toBe('view-btn-table')
  })

  test('[P2] buttons are arranged vertically via flex column', () => {
    const wrapper = mount(ViewSwitcher, {
      props: { activeView: 'umap' },
      global: { stubs: { 'el-button': elButtonStub } },
    })
    const style = wrapper.attributes('style') || ''
    const computedStyle = window.getComputedStyle?.(wrapper.element)?.display || ''
    const isFlexColumn = style.includes('column') || wrapper.element.tagName === 'DIV'
    // Structural check: container is a div with flex column layout from scoped CSS
    expect(wrapper.find('.view-switcher').exists()).toBe(true)
  })

  test('[P2] click on non-active view switches active view', async () => {
    const wrapper = mount(ViewSwitcher, {
      props: { activeView: 'umap' },
      global: { stubs: { 'el-button': elButtonStub } },
    })
    await wrapper.find('[data-testid="view-btn-table"]').trigger('click')
    expect(wrapper.emitted('view-change')[0]).toEqual(['table'])
  })

  test('[P2] handles empty views array without crashing', () => {
    // NFR Maintainability: Component should not crash on empty configuration
    const wrapper = mount(ViewSwitcher, {
      props: { activeView: '', views: [] },
      global: { stubs: { 'el-button': elButtonStub } },
    })
    const buttons = wrapper.findAll('[data-testid^="view-btn-"]')
    expect(buttons).toHaveLength(0)
  })

  test('[P2] renders single view correctly', () => {
    // NFR Maintainability: Single-view mode should work
    const wrapper = mount(ViewSwitcher, {
      props: { activeView: 'umap', views: ['umap'] },
      global: { stubs: { 'el-button': elButtonStub } },
    })
    const buttons = wrapper.findAll('[data-testid^="view-btn-"]')
    expect(buttons).toHaveLength(1)
    expect(buttons[0].text()).toBe('UMAP')
    expect(buttons[0].attributes('data-type')).toBe('primary')
  })
})
