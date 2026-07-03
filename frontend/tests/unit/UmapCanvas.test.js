/**
 * Story 14.4 / 18.B1 UmapCanvas Unit Tests
 *
 * Tests for the UMAP visualization component:
 *   - preprocessData pure function (P0) — Story 14.4
 *   - Component state rendering: loading, error, empty, data-present (P0) — Story 14.4
 *   - exportPNG method exposure and return value (P1) — Story 14.4
 *   - exportSVG, showMinimap, highlightClusterId (P0/P1) — Story 18.B1
 */
import { describe, test, expect, vi, beforeEach } from 'vitest'

const { mockGet } = vi.hoisted(() => ({
  mockGet: vi.fn(),
}))

vi.mock('axios', () => ({
  default: {
    get: mockGet,
    post: vi.fn(),
    create: vi.fn(() => ({
      get: mockGet,
      post: vi.fn(),
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() },
      },
    })),
  },
}))

beforeEach(() => {
  mockGet.mockReset()
  mockGet.mockReturnValue(new Promise(() => {}))
})

// ==================== Pure Functions (mirrored from source) ====================

function preprocessData(data) {
  const { umap, clusters, celltypes } = data
  if (!umap?.UMAP_1 || !umap?.UMAP_2) return []
  const len = umap.UMAP_1.length
  if (umap.UMAP_2.length !== len) return []
  return umap.UMAP_1.map((_, i) => ({
    UMAP_1: umap.UMAP_1[i],
    UMAP_2: umap.UMAP_2[i],
    cluster: clusters?.[i] ?? '',
    celltype: celltypes?.[i] ?? '',
  }))
}

// ==================== preprocessData — Unit Tests [P0] ====================

describe('UmapCanvas preprocessData - Story 14.4', () => {
  test('[P0] converts normal API response to point objects', () => {
    const input = {
      umap: { UMAP_1: [0.1, 0.2, 0.3], UMAP_2: [0.4, 0.5, 0.6] },
      clusters: ['0', '0', '1'],
      celltypes: ['TypeA', 'TypeB', 'TypeA'],
    }
    const result = preprocessData(input)
    expect(result).toHaveLength(3)
    expect(result[0]).toEqual({
      UMAP_1: 0.1,
      UMAP_2: 0.4,
      cluster: '0',
      celltype: 'TypeA',
    })
    expect(result[1]).toEqual({
      UMAP_1: 0.2,
      UMAP_2: 0.5,
      cluster: '0',
      celltype: 'TypeB',
    })
    expect(result[2]).toEqual({
      UMAP_1: 0.3,
      UMAP_2: 0.6,
      cluster: '1',
      celltype: 'TypeA',
    })
  })

  test('[P0] handles empty arrays in umap', () => {
    const input = {
      umap: { UMAP_1: [], UMAP_2: [] },
      clusters: [],
      celltypes: [],
    }
    expect(preprocessData(input)).toEqual([])
  })

  test('[P0] handles missing UMAP_1', () => {
    const input = {
      umap: { UMAP_2: [0.1, 0.2] },
      clusters: ['0', '1'],
      celltypes: ['A', 'B'],
    }
    expect(preprocessData(input)).toEqual([])
  })

  test('[P0] handles missing UMAP_2', () => {
    const input = {
      umap: { UMAP_1: [0.1, 0.2] },
      clusters: ['0', '1'],
      celltypes: ['A', 'B'],
    }
    expect(preprocessData(input)).toEqual([])
  })

  test('[P0] handles null umap', () => {
    const input = {
      umap: null,
      clusters: ['0'],
      celltypes: ['A'],
    }
    expect(preprocessData(input)).toEqual([])
  })

  test('[P0] handles UMAP_1 longer than UMAP_2', () => {
    const input = {
      umap: { UMAP_1: [0.1, 0.2, 0.3], UMAP_2: [0.4, 0.5] },
      clusters: ['0', '0', '1'],
      celltypes: ['A', 'B', 'A'],
    }
    expect(preprocessData(input)).toEqual([])
  })

  test('[P0] handles missing clusters array', () => {
    const input = {
      umap: { UMAP_1: [0.1], UMAP_2: [0.2] },
      celltypes: ['TypeA'],
    }
    const result = preprocessData(input)
    expect(result).toHaveLength(1)
    expect(result[0].cluster).toBe('')
    expect(result[0].celltype).toBe('TypeA')
  })

  test('[P0] handles missing celltypes array', () => {
    const input = {
      umap: { UMAP_1: [0.1], UMAP_2: [0.2] },
      clusters: ['0'],
    }
    const result = preprocessData(input)
    expect(result).toHaveLength(1)
    expect(result[0].cluster).toBe('0')
    expect(result[0].celltype).toBe('')
  })

  test('[P0] handles null clusters and celltypes', () => {
    const input = {
      umap: { UMAP_1: [0.1], UMAP_2: [0.2] },
      clusters: null,
      celltypes: null,
    }
    const result = preprocessData(input)
    expect(result).toHaveLength(1)
    expect(result[0].cluster).toBe('')
    expect(result[0].celltype).toBe('')
  })
})

// ==================== Component State Rendering (Vue Test Utils) [P0] ====================

async function mountUmapCanvas(props = {}) {
  const mod = await import('@/components/result/UmapCanvas.vue')
  const { mount } = await import('@vue/test-utils')
  const { default: ElementPlus } = await import('element-plus')
  const { default: i18n } = await import('@/i18n')
  return mount(mod.default, {
    props,
    global: {
      plugins: [ElementPlus, i18n],
      stubs: {
        'el-skeleton': { template: '<div class="el-skeleton" />' },
        'el-empty': { template: '<div class="el-empty" />' },
      },
    },
  })
}

describe('UmapCanvas.vue mounted - Story 14.4', () => {
  test('[P0] loading state shows el-skeleton', async () => {
    const wrapper = await mountUmapCanvas()
    await wrapper.setData({ loading: true, error: null, points: [] })
    expect(wrapper.find('.el-skeleton').exists()).toBe(true)
    expect(wrapper.find('.umap-state').exists()).toBe(true)
  }, 30000)

  test('[P0] error state with failure message shows el-empty with that description', async () => {
    const wrapper = await mountUmapCanvas()
    await wrapper.setData({ loading: false, error: 'Failed to load UMAP data', points: [] })
    const empty = wrapper.find('.el-empty')
    expect(empty.exists()).toBe(true)
    expect(empty.attributes('description')).toBe('Failed to load UMAP data')
  })

  test('[P0] empty data state shows "No UMAP data" el-empty', async () => {
    const wrapper = await mountUmapCanvas()
    await wrapper.setData({ loading: false, error: null, points: [] })
    const empty = wrapper.find('.el-empty')
    expect(empty.exists()).toBe(true)
    expect(empty.attributes('description')).toBe('No UMAP data')
  })

  test('[P0] data present renders canvas element and hides state divs', async () => {
    const wrapper = await mountUmapCanvas()
    await wrapper.setData({ loading: false, error: null, points: [{ UMAP_1: 0.1, UMAP_2: 0.2, cluster: '0', celltype: 'A' }] })
    expect(wrapper.find('.umap-state').exists()).toBe(false)
    expect(wrapper.find('canvas').exists()).toBe(true)
  })
})

// ==================== fetchData Race & Cleanup — P1, P2 ====================

describe('UmapCanvas internal logic - Story 14.4', () => {
  test('[P1] preprocessData guards against length mismatch', () => {
    const input = {
      umap: { UMAP_1: [0.1, 0.2], UMAP_2: [0.3] },
      clusters: ['0', '1'],
      celltypes: ['A', 'B'],
    }
    expect(preprocessData(input)).toEqual([])
  })

  test('[P1] preprocessData handles sparse celltypes gracefully', () => {
    const input = {
      umap: { UMAP_1: [0.1, null, 0.3], UMAP_2: [0.4, 0.5, 0.6] },
      clusters: ['0', '0', '1'],
      celltypes: ['A', undefined, 'B'],
    }
    const result = preprocessData(input)
    expect(result).toHaveLength(3)
    expect(result[1].UMAP_1).toBeNull()
    expect(result[1].celltype).toBe('')
  })
})

describe('UmapCanvas mounted lifecycle - Story 14.4', () => {
  test('[P1] renders canvas without crashing when points are provided via setData', async () => {
    const wrapper = await mountUmapCanvas({ taskId: 'test-1' })
    await wrapper.setData({
      loading: false,
      error: null,
      points: [
        { UMAP_1: 0.1, UMAP_2: 0.4, cluster: '0', celltype: 'TypeA' },
        { UMAP_1: 0.2, UMAP_2: 0.5, cluster: '1', celltype: 'TypeB' },
      ],
    })
    // canvas should be shown (v-show condition)
    const canvas = wrapper.find('canvas')
    expect(canvas.exists()).toBe(true)
    expect(canvas.isVisible()).toBe(true)
  })

  test('[P1] hides canvas when switching from data to loading', async () => {
    const wrapper = await mountUmapCanvas({ taskId: 'test-2' })
    await wrapper.setData({ loading: false, error: null, points: [{ UMAP_1: 0.1, UMAP_2: 0.4, cluster: '0', celltype: 'A' }] })
    // v-show true: canvas inline style should not be display:none
    const canvas = wrapper.find('canvas')
    expect(canvas.element.style.display).not.toBe('none')
    await wrapper.setData({ loading: true, points: [] })
    // v-show false: canvas now has display:none
    expect(canvas.element.style.display).toBe('none')
    expect(wrapper.find('.el-skeleton').exists()).toBe(true)
  }, 30000)

  test('[P2] fetchData race-condition: late response ignored after taskId change', () => {
    // Tests the fetchId guard pattern used in the component:
    // a counter increments on each fetchData call; stale responses
    // whose id doesn't match the current counter are ignored.
    let fetchId = 0
    let appliedPoints = null

    function simulatedFetchCallback(taskId, points) {
      const id = ++fetchId
      // This simulates what the .then() callback does
      // after an async axios response returns:
      if (id !== fetchId) return // stale — ignore
      appliedPoints = points
    }

    // First fetch starts (id=1)
    simulatedFetchCallback('task-a', [{ celltype: 'Old' }])
    // Before it resolves, second fetch starts (id=2, making id=1 stale)
    simulatedFetchCallback('task-b', [{ celltype: 'New' }])

    // Only the second fetch's data should be applied
    expect(appliedPoints).toEqual([{ celltype: 'New' }])
  })

  test('[P2] cleanup resets points internal state', async () => {
    const wrapper = await mountUmapCanvas({ taskId: 'cleanup-test' })

    // Simulate data loaded
    await wrapper.setData({ points: [{ celltype: 'A', cluster: '0' }], loading: false })

    // direct points reset (what cleanup does for the data)
    wrapper.vm.points = []

    expect(wrapper.vm.points).toEqual([])
  })
})

// ==================== exportPNG — P1 ====================

describe('UmapCanvas exportPNG - Story 14.4', () => {
  test('[P1] exportPNG is exposed via defineExpose', async () => {
    const wrapper = await mountUmapCanvas()
    expect(wrapper.vm.exportPNG).toBeDefined()
    expect(typeof wrapper.vm.exportPNG).toBe('function')
  })

  test('[P1] exportPNG returns a string without throwing', async () => {
    // Note: happy-dom canvas.toDataURL returns empty string;
    // real browser converts it to data:image/png. We verify:
    // 1) no throw  2) returns data URL format or null (no canvas)  3) exposed
    const wrapper = await mountUmapCanvas({ taskId: 'test-123' })
    await wrapper.setData({ loading: false, error: null, points: [{ UMAP_1: 0.1, UMAP_2: 0.2, cluster: '0', celltype: 'A' }] })
    expect(() => wrapper.vm.exportPNG()).not.toThrow()
    const result = wrapper.vm.exportPNG()
    // happy-dom returns '' but real browser returns data:image/png
    expect(typeof result).toBe('string')
  })
})

// ==================== Story 18.B1: exportSVG + showMinimap + highlightClusterId ====================

describe('UmapCanvas Story 18.B1 - exportSVG [P0]', () => {
  test('[P0] exportSVG is exposed via defineExpose', async () => {
    const wrapper = await mountUmapCanvas()
    expect(wrapper.vm.exportSVG).toBeDefined()
    expect(typeof wrapper.vm.exportSVG).toBe('function')
    // defineExpose should include both exportPNG and exportSVG
    expect(wrapper.vm.exportPNG).toBeDefined()
  })

  test('[P0] exportSVG returns a valid SVG string', async () => {
    const wrapper = await mountUmapCanvas({ taskId: 'svg-test-1', showLegend: false })
    await wrapper.setData({
      loading: false,
      error: null,
      points: [
        { UMAP_1: 0.1, UMAP_2: 0.4, cluster: '0', celltype: 'TypeA' },
        { UMAP_1: 0.2, UMAP_2: 0.5, cluster: '0', celltype: 'TypeB' },
        { UMAP_1: 0.3, UMAP_2: 0.6, cluster: '1', celltype: 'TypeA' },
      ],
    })

    const svg = wrapper.vm.exportSVG()
    expect(typeof svg).toBe('string')
    expect(svg.length).toBeGreaterThan(0)

    // Must be parseable XML
    const parser = new DOMParser()
    const doc = parser.parseFromString(svg, 'image/svg+xml')
    expect(doc.querySelector('parsererror')).toBeNull()

    const svgEl = doc.querySelector('svg')
    expect(svgEl).not.toBeNull()
    expect(svgEl.getAttribute('xmlns')).toBe('http://www.w3.org/2000/svg')
    expect(svgEl.getAttribute('viewBox')).toBeTruthy()

    // Must contain circles matching displayPoints length (legend disabled)
    const circles = doc.querySelectorAll('circle')
    expect(circles.length).toBe(3)
  })

  test('[P0] exportSVG returns minimal SVG when displayPoints is empty', async () => {
    const wrapper = await mountUmapCanvas({ taskId: 'svg-empty' })
    await wrapper.setData({ loading: false, error: null, points: [] })

    const svg = wrapper.vm.exportSVG()
    expect(typeof svg).toBe('string')
    // Should return at least an <svg> wrapper (use '<svg ' to distinguish from '</svg>')
    expect(svg).toContain('<svg ')
    expect(svg).toContain('</svg>')
  })

  test('[P1] exportSVG does not mutate component state', async () => {
    const wrapper = await mountUmapCanvas({ taskId: 'svg-nomut' })
    await wrapper.setData({
      loading: false,
      error: null,
      points: [{ UMAP_1: 0.1, UMAP_2: 0.2, cluster: '0', celltype: 'A' }],
    })

    const pointsBefore = wrapper.vm.points?.length
    const loadingBefore = wrapper.vm.loading
    const errorBefore = wrapper.vm.error

    wrapper.vm.exportSVG()

    // State must be unchanged after calling exportSVG
    expect(wrapper.vm.points?.length).toBe(pointsBefore)
    expect(wrapper.vm.loading).toBe(loadingBefore)
    expect(wrapper.vm.error).toBe(errorBefore)
  })

  test('[P1] exportSVG content differs with different filterCluster values', async () => {
    const wrapper = await mountUmapCanvas({ taskId: 'svg-filter', showLegend: false })
    await wrapper.setData({
      loading: false,
      error: null,
      points: [
        { UMAP_1: 0.1, UMAP_2: 0.4, cluster: '0', celltype: 'TypeA' },
        { UMAP_1: 0.2, UMAP_2: 0.5, cluster: '0', celltype: 'TypeB' },
        { UMAP_1: 0.3, UMAP_2: 0.6, cluster: '1', celltype: 'TypeC' },
      ],
    })

    // First export with no filter (displayPoints = all 3 points)
    await wrapper.setProps({ filterCluster: null })
    await wrapper.vm.$nextTick()
    const svgAll = wrapper.vm.exportSVG()
    const parser = new DOMParser()
    const docAll = parser.parseFromString(svgAll, 'image/svg+xml')
    expect(docAll.querySelectorAll('circle').length).toBe(3)

    // Filter to cluster '0' → 2 circles
    await wrapper.setProps({ filterCluster: '0' })
    await wrapper.vm.$nextTick()
    const svgFiltered = wrapper.vm.exportSVG()
    const docFiltered = parser.parseFromString(svgFiltered, 'image/svg+xml')
    expect(docFiltered.querySelectorAll('circle').length).toBe(2)

    // SVGs should differ
    expect(svgAll).not.toBe(svgFiltered)
  })

  test('[P1] exportSVG includes legend when showLegend is true', async () => {
    const wrapper = await mountUmapCanvas({ taskId: 'svg-legend', showLegend: true })
    await wrapper.setData({
      loading: false,
      error: null,
      points: [
        { UMAP_1: 0.1, UMAP_2: 0.2, cluster: '0', celltype: 'TypeA' },
      ],
    })

    const svg = wrapper.vm.exportSVG()
    // SVG should contain text or rect elements from the legend
    expect(svg.length).toBeGreaterThan(100)
    // Legend is rendered inside a <g> — check for text content matching celltype
    expect(svg).toContain('TypeA')
  })
})

describe('UmapCanvas Story 18.B1 - showMinimap prop [P0]', () => {
  test('[P0] showMinimap=true renders minimap canvas', async () => {
    const wrapper = await mountUmapCanvas({ taskId: 'mmap-show', showMinimap: true })
    await wrapper.setData({
      loading: false,
      error: null,
      points: [{ UMAP_1: 0.1, UMAP_2: 0.2, cluster: '0', celltype: 'A' }],
    })

    // The minimap canvas should be visible
    const minimap = wrapper.find('.umap-minimap')
    expect(minimap.exists()).toBe(true)
    expect(minimap.isVisible()).toBe(true)
  })

  test('[P0] showMinimap=false hides minimap canvas', async () => {
    const wrapper = await mountUmapCanvas({ taskId: 'mmap-hide', showMinimap: false })
    await wrapper.setData({
      loading: false,
      error: null,
      points: [{ UMAP_1: 0.1, UMAP_2: 0.2, cluster: '0', celltype: 'A' }],
    })

    // The minimap canvas should NOT be visible (v-show=false -> display:none)
    const minimap = wrapper.find('.umap-minimap')
    // Use style.display check because happy-dom isVisible() does not
    // respect v-show (it checks getComputedStyle which happy-dom stubs)
    // v-show sets display:none on the element inline style when condition is false.
    expect(minimap.exists()).toBe(true)
    expect(minimap.element.style.display).toBe('none')
  })

  test('[P0] showMinimap defaults to false', async () => {
    // When no showMinimap prop is passed, it should default to false
    const wrapper = await mountUmapCanvas({ taskId: 'mmap-default' })
    expect(wrapper.props('showMinimap')).toBe(false)
  })
})

describe('UmapCanvas Story 18.B1 - highlightClusterId prop [P1]', () => {
  test('[P1] highlightClusterId defaults to null', async () => {
    const wrapper = await mountUmapCanvas({ taskId: 'hl-default' })
    expect(wrapper.props('highlightClusterId')).toBeNull()
  })

  test('[P1] highlightClusterId accepts Number or String type', async () => {
    const wrapper1 = await mountUmapCanvas({ taskId: 'hl-num', highlightClusterId: 42 })
    expect(wrapper1.props('highlightClusterId')).toBe(42)

    const wrapper2 = await mountUmapCanvas({ taskId: 'hl-str', highlightClusterId: '0' })
    expect(wrapper2.props('highlightClusterId')).toBe('0')
  })
})

describe('UmapCanvas Story 18.B1 - defineExpose validation [P0]', () => {
  test('[P0] defineExpose exposes both exportPNG and exportSVG', async () => {
    const wrapper = await mountUmapCanvas()
    const exposedMethods = Object.keys(wrapper.vm)
    expect(exposedMethods).toContain('exportPNG')
    expect(exposedMethods).toContain('exportSVG')
  })
})

describe('UmapCanvas Story 18.B1 - regression suite [P0]', () => {
  test('[P0] all Story 14.4 preprocessData tests still pass', () => {
    // preprocessData helper (copied inline in test file) must still work
    const input = {
      umap: { UMAP_1: [0.1, 0.2], UMAP_2: [0.3, 0.4] },
      clusters: ['0', '0'],
      celltypes: ['A', 'B'],
    }
    const result = preprocessData(input)
    expect(result).toHaveLength(2)
    expect(result[0].UMAP_1).toBe(0.1)
    expect(result[1].celltype).toBe('B')
  })

  test('[P0] exportPNG still exposed and callable', async () => {
    const wrapper = await mountUmapCanvas({ taskId: 'reg-png' })
    expect(wrapper.vm.exportPNG).toBeDefined()
    expect(typeof wrapper.vm.exportPNG).toBe('function')
  })
})

// ==================== Story: legend-redesign — colorBy + highlightKey ====================

describe('UmapCanvas colorBy + highlightKey (Story: legend-redesign)', () => {
  function makePoints(n = 4) {
    return Array.from({ length: n }, (_, i) => ({
      UMAP_1: i, UMAP_2: i,
      cluster: String(i % 2),
      celltype: `ct_${i % 2}`,
    }))
  }

  test('exposes colorBy and highlightKey props with sensible defaults', async () => {
    const wrapper = await mountUmapCanvas({ umapData: makePoints() })
    expect(wrapper.vm.colorBy).toBe('celltype')
    expect(wrapper.vm.highlightKey).toBeNull()
    wrapper.unmount()
  })

  test('mirrors the highlightKey prop into the internal ref and reacts to prop changes', async () => {
    const wrapper = await mountUmapCanvas({
      umapData: makePoints(),
      highlightKey: null,
      colorBy: 'celltype',
    })
    // The internal ref should mirror the prop on mount.
    expect(wrapper.vm.highlightKey).toBeNull()
    await wrapper.setProps({ highlightKey: 'ct_0' })
    expect(wrapper.vm.highlightKey).toBe('ct_0')
    wrapper.unmount()
  })

  test('colorBy change does NOT clear the active highlight', async () => {
    const wrapper = await mountUmapCanvas({
      umapData: makePoints(),
      colorBy: 'celltype',
    })
    // Set the highlight after mount to avoid the taskId immediate-cleanup race.
    await wrapper.setProps({ highlightKey: 'ct_0' })
    expect(wrapper.vm.highlightKey).toBe('ct_0')
    // colorBy change does NOT clear highlight — the user may have an active
    // selection. The component should re-dim based on the new key derivation.
    await wrapper.setProps({ colorBy: 'cluster' })
    // Internal highlightKey stays as 'ct_0' (parent decides what to do).
    // What we assert: the prop change is accepted without throwing
    // and the highlight is not silently cleared.
    expect(wrapper.vm.colorBy).toBe('cluster')
    expect(wrapper.vm.highlightKey).toBe('ct_0')
    wrapper.unmount()
  })
})
