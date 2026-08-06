/**
 * Story 24.B2 — Report domain mobile touch tests (AC1–AC3).
 *
 * happy-dom does not apply CSS media queries or real layout, so (like 24.B1
 * report-mobile-layout.test.js and 24.0 UmapCanvas-touch-basics.test.js) the
 * responsive behavior is guarded two ways:
 *   1. Static source checks pin the mobile rules inside the three components.
 *   2. Mount checks exercise the JS behaviour: CurtainDrawer fullscreen
 *      open/close under a mobile window (stubbed useBreakpoint) and the
 *      WeightTable row-tap → store.expandCelltype with the real store.
 *
 * All three components only ever read `useBreakpoint()`; the singleton is
 * stubbed to report `mobile` for this file so the mobile code paths run.
 */
import { describe, test, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { setActivePinia, createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import { apiClient } from '@/api/tasks'
import { useReportStore } from '@/stores/report'
import { mountWithI18n } from './_helpers/mountWithI18n'
import WeightTable from '@/components/report/WeightTable.vue'
import CurtainDrawer from '@/components/report/CurtainDrawer.vue'
import EvidenceTable from '@/components/result/EvidenceTable.vue'

vi.mock('@/composables/useBreakpoint', () => ({
  useBreakpoint: () => ({
    isMobile: { value: true },
    isTablet: { value: false },
    isDesktop: { value: false },
    current: { value: 'mobile' },
    isReady: { value: true },
  }),
}))

// =============================================================================
// Sources under test
// =============================================================================

const evidencePath = resolve(__dirname, '../../src/components/result/EvidenceTable.vue')
const weightPath = resolve(__dirname, '../../src/components/report/WeightTable.vue')
const curtainPath = resolve(__dirname, '../../src/components/report/CurtainDrawer.vue')
const enUSPath = resolve(__dirname, '../../src/i18n/locales/en-US.js')
const zhCNPath = resolve(__dirname, '../../src/i18n/locales/zh-CN.js')

const evidenceSrc = readFileSync(evidencePath, 'utf8')
const weightSrc = readFileSync(weightPath, 'utf8')
const curtainSrc = readFileSync(curtainPath, 'utf8')
const enUS = readFileSync(enUSPath, 'utf8')
const zhCN = readFileSync(zhCNPath, 'utf8')

const MOBILE_MEDIA_RE = /@media \(max-width: 767px\) \{([\s\S]*?)\n\}/
// EvidenceTable covers mobile AND tablet (<1024px) since 24.0 review deferred
// (tablet 2×2 columns squeeze below 640px) — its own regex, distinct from the
// 767px-only WeightTable / CurtainDrawer blocks.
const EVIDENCE_MEDIA_RE = /@media \(max-width: 1023px\) \{([\s\S]*?)\n\}/

// =============================================================================
// AC1 — EvidenceTable touch
// =============================================================================
describe('EvidenceTable touch (AC1) — static source', () => {
  test('mobile/tablet media query turns the container into a horizontal-scroll container', () => {
    const mobileBlock = evidenceSrc.match(EVIDENCE_MEDIA_RE)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock[1]).toMatch(/\.evidence-table-container[\s\S]*?overflow-x:\s*auto;/)
    // width stays 100% (fills a ≥640px tablet cell); min-width is the floor.
    expect(mobileBlock[1]).toMatch(/\.evidence-svg[\s\S]*?min-width:\s*640px;/)
    // Standalone `width: 640px` must NOT exist (the SVG keeps its base
    // width:100% and only gains a min-width floor). Lookbehind so the
    // substring inside `min-width` does not false-match.
    expect(mobileBlock[1]).not.toMatch(/(?<!min-)width:\s*640px;/)
  })

  test('render() uses MIN_CONTENT_WIDTH on mobile/tablet so columns never squeeze', () => {
    expect(evidenceSrc).toContain('const MIN_CONTENT_WIDTH = 640')
    expect(evidenceSrc).toMatch(/isTablet\.value[\s\S]*?Math\.max\(rect\.width, MIN_CONTENT_WIDTH\)/)
  })

  test('nodes bind touchstart.tap and stopPropagation so blank-area taps stay hidden', () => {
    expect(evidenceSrc).toContain(".on('touchstart.tap',")
    expect(evidenceSrc).toMatch(/touchstart\.tap[\s\S]*event\.stopPropagation\(\)/)
  })

  test('tap tooltip is debounced, drag-guarded, and pinch-cancelled', () => {
    const schedule = evidenceSrc.match(/function scheduleNodeTap[\s\S]*?\n  }/)
    expect(schedule).not.toBeNull()
    expect(schedule[0]).toContain('TAP_TOOLTIP_DELAY')
    expect(schedule[0]).toContain('draggedThisGesture')
    expect(schedule[0]).toContain('nodeTooltipHtml')
    expect(schedule[0]).toContain('tooltip.show')
    expect(evidenceSrc).toContain('function clearPendingNodeTap')
    expect(evidenceSrc).toMatch(/event\.touches && event\.touches\.length > 1/)
  })

  test('svg root touchstart.tap hides the tooltip on blank taps', () => {
    expect(evidenceSrc).toMatch(/\.on\('touchstart\.tap', function \(\) \{[\s\S]*?tooltip\.hide\(\)/)
  })

  test('cleanup clears the pending tap timer', () => {
    expect(evidenceSrc).toMatch(/function cleanup\(\)[\s\S]*?clearPendingNodeTap\(\)/)
  })

  test('hover / click-highlight / drag wiring preserved', () => {
    expect(evidenceSrc).toContain(".on('mouseover', function(event, d)")
    expect(evidenceSrc).toContain("nodes.on('click', function(event, d)")
    expect(evidenceSrc).toContain('nodes.call(nodeDrag())')
    expect(evidenceSrc).toContain('data-testid="evidence-table"')
    expect(evidenceSrc).toContain('data-testid="evidence-empty"')
  })
})

// =============================================================================
// AC2 — WeightTable mobile
// =============================================================================
describe('WeightTable mobile (AC2)', () => {
  test('mobile media query: ≥44px rows + horizontal scroll not clipped', () => {
    const mobileBlock = weightSrc.match(MOBILE_MEDIA_RE)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock[1]).toMatch(/\.weight-table[\s\S]*?overflow-x:\s*auto;/)
    expect(mobileBlock[1]).toMatch(/:deep\(\.el-table__row\)[\s\S]*?min-height:\s*44px;/)
    expect(mobileBlock[1]).toMatch(/td\.el-table__cell[\s\S]*?min-height:\s*44px;/)
  })

  test('weight-bar-cell reaches ≥44px on mobile (shared global style)', () => {
    expect(weightSrc).toMatch(/@media \(max-width: 767px\) \{[\s\S]*?\.weight-bar-cell[\s\S]*?min-height:\s*44px;/)
  })

  test('row-click → expandCelltype + active-row highlight + testids preserved', () => {
    expect(weightSrc).toContain('@row-click="handleWeightRowClick"')
    expect(weightSrc).toContain('store.expandCelltype(row.celltype)')
    expect(weightSrc).toContain('weight-row-active')
    expect(weightSrc).toContain('data-testid="weight-table"')
    expect(weightSrc).toContain('celltype-name-${row.celltype}')
    expect(weightSrc).toContain('data-testid="weight-bar-row"')
  })

  test('row tap (synthetic click) triggers store.expandCelltype', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const store = useReportStore()
    store.$patch({
      weightsData: [
        { celltype: 'Neuron', init_weight: 0.85 },
        { celltype: 'Astrocyte', init_weight: 0.62 },
      ],
      celltypes: ['Neuron', 'Astrocyte'],
      graphUpstreamCelltype: null,
      loading: false,
    })
    store.expandCelltype = vi.fn()

    const wrapper = mountWithI18n(WeightTable, { pinia, global: { plugins: [ElementPlus] } })
    const rows = wrapper.findAll('.el-table__body tr')
    await rows[1].trigger('click')

    expect(store.expandCelltype).toHaveBeenCalledWith('Astrocyte')
    wrapper.unmount()
  })
})

// =============================================================================
// AC3 — CurtainDrawer mobile fullscreen
// =============================================================================
describe('CurtainDrawer mobile fullscreen (AC3)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} })
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 390,
    })
  })

  test('mobile media query: ≥44px edge strip + ≥44px input/send + close btn visible', () => {
    const mobileBlock = curtainSrc.match(MOBILE_MEDIA_RE)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock[1]).toMatch(/\.curtain-edge-zone[\s\S]*?width:\s*44px;/)
    expect(mobileBlock[1]).toMatch(/\.curtain-close-btn[\s\S]*?display:\s*flex;/)
    expect(mobileBlock[1]).toMatch(/\.curtain-input,\s*\.curtain-send-btn[\s\S]*?min-height:\s*44px;/)
  })

  test('close button exists, is ≥44×44px, and is desktop-hidden (display:none base)', () => {
    expect(curtainSrc).toContain('data-testid="curtain-close-btn"')
    expect(curtainSrc).toMatch(/\.curtain-close-btn \{[\s\S]*?width:\s*44px;[\s\S]*?height:\s*44px;/)
    const base = curtainSrc.match(/\.curtain-close-btn \{([\s\S]*?)\n\}/)
    expect(base).not.toBeNull()
    expect(base[1]).toMatch(/display:\s*none;/)
  })

  test('getMaxWidth() returns window.innerWidth on mobile (fullscreen)', () => {
    expect(curtainSrc).toMatch(/function getMaxWidth[\s\S]*?if \(isMobile\.value\) return window\.innerWidth/)
  })

  test('snap logic on mobile snaps open widths to full, never partial', () => {
    const snap = curtainSrc.match(/function snapDrawer[\s\S]*?\n  \}/)
    expect(snap).not.toBeNull()
    expect(snap[0]).toMatch(/if \(isMobile\.value\)/)
    expect(snap[0]).toContain('drawerWidth.value = mw')
    expect(curtainSrc).toMatch(/watch\(drawerWidth, \(newVal\) => \{[\s\S]*?if \(isMobile\.value\) return/)
  })

  test('drawer height keeps the 100dvh mobile fallback', () => {
    const drawer = curtainSrc.match(/\.curtain-drawer \{([\s\S]*?)\n\}/)
    expect(drawer).not.toBeNull()
    expect(drawer[1]).toContain('height: 100vh;')
    expect(drawer[1]).toContain('height: 100dvh;')
  })

  test('curtain.* aria-label i18n keys added in both locales', () => {
    expect(enUS).toMatch(/curtain: \{[\s\S]*?close:\s*'Close panel'/)
    expect(enUS).toMatch(/openFullscreen:\s*'Open fullscreen panel'/)
    expect(zhCN).toMatch(/curtain: \{[\s\S]*?close:\s*'关闭面板'/)
    expect(zhCN).toMatch(/openFullscreen:\s*'打开全屏面板'/)
  })

  test('tap the collapsed narrow strip opens fullscreen; close button collapses', async () => {
    const wrapper = mountWithI18n(CurtainDrawer, {
      props: { visible: false },
      attachTo: document.body,
    })

    // Closed → the strip is the tap target; opening gives the full viewport.
    expect(wrapper.find('.curtain-edge-zone').exists()).toBe(true)
    expect(wrapper.vm.drawerWidth).toBe(0)

    await wrapper.find('.curtain-edge-zone').trigger('click')
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.drawerWidth).toBe(390)

    // Fullscreen drawer + close button visible, tap collapses to 0.
    const closeBtn = wrapper.find('[data-testid="curtain-close-btn"]')
    expect(closeBtn.exists()).toBe(true)
    await closeBtn.trigger('click')
    await wrapper.vm.$nextTick()
    expect(wrapper.vm.drawerWidth).toBe(0)

    wrapper.unmount()
  })
})

// =============================================================================
// AC1/AC3 — mount regression (mobile code paths do not break desktop mount)
// =============================================================================
describe('Report touch mount regression', () => {
  test('EvidenceTable still mounts with data and renders the SVG', async () => {
    const evidenceData = {
      nodes: [
        { id: 'gene:AT1G01010', type: 'gene', label: 'AT1G01010' },
        { id: 'homolo:Os01g01010', type: 'homolo', label: 'Os01g01010' },
        { id: 'celltype:Leaf', type: 'celltype', label: 'Leaf' },
      ],
      edges: [
        { source: 'gene:AT1G01010', target: 'homolo:Os01g01010' },
        { source: 'homolo:Os01g01010', target: 'celltype:Leaf' },
      ],
    }
    // Patch P7: happy-dom returns 0x0 rects, which made render() early-return
    // and the test pass vacuously. Give the container a real size so the mount
    // actually exercises the render path and joins the nodes into the SVG.
    const originalRect = Element.prototype.getBoundingClientRect
    Element.prototype.getBoundingClientRect = function () {
      return { width: 800, height: 600, top: 0, left: 0, right: 800, bottom: 600, x: 0, y: 0 }
    }
    try {
      const wrapper = mountWithI18n(EvidenceTable, {
        props: { taskId: 't1', evidenceData },
        global: { stubs: { 'el-skeleton': true, 'el-empty': true } },
      })
      await wrapper.vm.$nextTick()
      await new Promise(r => setTimeout(r, 0))

      expect(wrapper.vm.hasData).toBe(true)
      expect(wrapper.find('svg.evidence-svg').exists()).toBe(true)
      expect(wrapper.find('[data-testid="evidence-table"]').exists()).toBe(true)
      // render() actually ran: the 3 complete-path nodes were joined into the SVG.
      expect(wrapper.findAll('svg.evidence-svg .node').length).toBe(3)
      wrapper.unmount()
    } finally {
      Element.prototype.getBoundingClientRect = originalRect
    }
  })
})
