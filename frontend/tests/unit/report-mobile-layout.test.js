/**
 * Story 24.B1 — ReportPage responsive layout tests (AC1–AC4).
 *
 * happy-dom does not apply CSS media queries, so the responsive behavior is
 * guarded two ways (same style as 24.0 mobile-adaptation.test.js):
 *   1. Static source checks assert the mobile (<768px) and desktop (≥768px)
 *      layout rules exist in report-grid.css and the Section components.
 *   2. Mount checks assert the components still render their desktop
 *      structure (data-testids intact) so the CSS-only adaptation cannot
 *      regress the desktop layout.
 */
import { describe, test, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mount } from '@vue/test-utils'
import ReportHeader from '@/components/report/ReportHeader.vue'
import SectionOverview from '@/components/report/SectionOverview.vue'
import SectionSubcluster from '@/components/report/SectionSubcluster.vue'
import { mountWithI18n } from './_helpers/mountWithI18n'

// =============================================================================
// Module mock — report store singleton (only used by section mount checks)
// =============================================================================

vi.mock('@/stores/report', () => ({
  useReportStore: () => ({
    taskId: 'test-123',
    umapData: [],
    clusters: [],
    selectedCluster: null,
    legendMode: 'celltype',
    clusterColorMap: {},
    celltypeColorMap: {},
    legendClusterHighlight: null,
    activeHighlight: null,
    setClusterLegendHighlight: vi.fn(),
    setHighlight: vi.fn(),
    weightsData: [],
    maxWeight: 0,
    subclusterCelltype1: null,
    subclusterCelltype2: null,
    handleRefineSaved: vi.fn(),
  }),
}))

// =============================================================================
// Source under test
// =============================================================================

const gridCssPath = resolve(__dirname, '../../src/assets/report-grid.css')
const reportPagePath = resolve(__dirname, '../../src/views/ReportPage.vue')
const overviewPath = resolve(__dirname, '../../src/components/report/SectionOverview.vue')
const clusterPath = resolve(__dirname, '../../src/components/report/SectionCluster.vue')
const evidencePath = resolve(__dirname, '../../src/components/report/SectionEvidence.vue')
const subclusterPath = resolve(__dirname, '../../src/components/report/SectionSubcluster.vue')
const headerPath = resolve(__dirname, '../../src/components/report/ReportHeader.vue')

const gridCss = readFileSync(gridCssPath, 'utf8')
const reportPageSrc = readFileSync(reportPagePath, 'utf8')
const evidenceSrc = readFileSync(evidencePath, 'utf8')
const subclusterSrc = readFileSync(subclusterPath, 'utf8')
const headerSrc = readFileSync(headerPath, 'utf8')

// =============================================================================
// AC1 — report-grid single-column stack on mobile
// =============================================================================
describe('report-grid.css mobile-first layout (AC1)', () => {
  test('removes the min-width: 1024px hard constraint', () => {
    expect(gridCss).not.toMatch(/min-width:\s*1024px/)
    expect(reportPageSrc).not.toMatch(/\.report-page\s*\{[^}]*min-width:\s*1024px/)
  })

  test('mobile base rule: .report-grid is single column + content-height + narrow padding', () => {
    const gridBlock = gridCss.match(/\.report-grid\s*\{([\s\S]*?)\n\}/)
    expect(gridBlock).not.toBeNull()
    expect(gridBlock[1]).toMatch(/grid-template-columns:\s*1fr;/)
    // Story Mobile-Accordion: the grid must size to content (not flex:1 fill the
    // viewport, which stretched the 4 auto rows into ~134px strips). Page scroll
    // is owned by .report-page's overflow-y:auto.
    expect(gridBlock[1]).toMatch(/flex:\s*none;/)
    expect(gridBlock[1]).toMatch(/height:\s*auto;/)
    expect(gridBlock[1]).toMatch(/padding:\s*0 8px 8px;/)
  })

  test('mobile base rule: .report-row-inner stacks vertically (flex-direction column)', () => {
    const innerBlock = gridCss.match(/\.report-row-inner\s*\{([\s\S]*?)\n\}/)
    expect(innerBlock).not.toBeNull()
    expect(innerBlock[1]).toMatch(/flex-direction:\s*column;/)
  })

  test('mobile base rule: .sub-grid becomes a single column', () => {
    const subGridBlock = gridCss.match(/\.sub-grid\s*\{([\s\S]*?)\n\}/)
    expect(subGridBlock).not.toBeNull()
    expect(subGridBlock[1]).toMatch(/grid-template-columns:\s*1fr;/)
  })

  test('mobile base rule: .umap-square uses aspect-ratio 1/1 (height collapse guard)', () => {
    const squareBlock = gridCss.match(/\.umap-square\s*\{([\s\S]*?)\n\}/)
    expect(squareBlock).not.toBeNull()
    expect(squareBlock[1]).toMatch(/aspect-ratio:\s*1\s*\/\s*1;/)
  })

  test('desktop (≥768px) rule restores the 2×2 grid + hidden overflow', () => {
    const desktopBlock = gridCss.match(/@media \(min-width: 768px\) \{([\s\S]*?)\n\}/)
    expect(desktopBlock).not.toBeNull()
    expect(desktopBlock[1]).toMatch(/\.report-grid[\s\S]*?grid-template-columns:\s*1fr 1fr;/)
    expect(desktopBlock[1]).toMatch(/\.report-grid[\s\S]*?overflow:\s*hidden;/)
  })

  test('desktop (≥768px) rule restores row / sub-grid / umap-square desktop layout', () => {
    const desktopBlock = gridCss.match(/@media \(min-width: 768px\) \{([\s\S]*?)\n\}/)
    expect(desktopBlock[1]).toMatch(/\.report-row-inner[\s\S]*?flex-direction:\s*row;/)
    expect(desktopBlock[1]).toMatch(/\.sub-grid[\s\S]*?grid-template-columns:\s*1fr 1fr;/)
    expect(desktopBlock[1]).toMatch(/\.umap-square[\s\S]*?height:\s*100%;/)
  })
})

// =============================================================================
// AC2 — Section components mobile layout
// =============================================================================
describe('Section component mobile layout (AC2)', () => {
  test('SectionEvidence .evidence-grid switches to a single column on mobile', () => {
    const mobileBlock = evidenceSrc.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock[1]).toMatch(/\.evidence-grid[\s\S]*?grid-template-columns:\s*1fr;/)
  })

  test('SectionEvidence gives .evidence-right a definite mobile height (graph collapse guard)', () => {
    const mobileBlock = evidenceSrc.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock[1]).toMatch(/\.evidence-right[\s\S]*?height:\s*50vh;/)
  })

  test('SectionSubcluster stacks body and candidate-grid on mobile', () => {
    const mobileBlock = subclusterSrc.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock[1]).toMatch(/\.subcluster-body[\s\S]*?flex-direction:\s*column;/)
    expect(mobileBlock[1]).toMatch(/\.candidate-grid[\s\S]*?grid-template-columns:\s*1fr;/)
  })

  test('SectionSubcluster gives .panel-area a definite mobile height (subcluster UMAP collapse guard)', () => {
    const mobileBlock = subclusterSrc.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock[1]).toMatch(/\.panel-area[\s\S]*?height:\s*50vh;/)
  })

  test('Section components keep their desktop structure (testids intact)', () => {
    const overview = readFileSync(overviewPath, 'utf8')
    const cluster = readFileSync(clusterPath, 'utf8')
    expect(overview).toContain('data-testid="section-overview"')
    expect(cluster).toContain('data-testid="section-cluster"')
    expect(evidenceSrc).toContain('data-testid="section-evidence"')
    expect(subclusterSrc).toContain('data-testid="section-subcluster"')
    // SectionOverview/SectionCluster rely on .report-row-inner flex-direction
    // for the vertical stack; both keep their two report-cell layout.
    expect(overview).toMatch(/report-cell-left/)
    expect(overview).toMatch(/report-cell-right/)
    expect(cluster).toMatch(/report-cell-left/)
    expect(cluster).toMatch(/report-cell-right/)
  })
})

// =============================================================================
// Mobile Accordion (spec-mobile-report-accordion) — AC: accordion chrome
// =============================================================================
describe('ReportPage mobile accordion (spec-mobile-report-accordion)', () => {
  test('mobile base: .report-accordion-header is a visible 44px touch target', () => {
    const headerBlock = gridCss.match(/\.report-accordion-header\s*\{([\s\S]*?)\n\}/)
    expect(headerBlock).not.toBeNull()
    expect(headerBlock[1]).toMatch(/min-height:\s*44px;/)
    expect(headerBlock[1]).toMatch(/display:\s*flex;/)
    expect(headerBlock[1]).toMatch(/cursor:\s*pointer;/)
  })

  test('mobile base: .report-accordion-body is collapsed by default, .is-active expands as a flex column', () => {
    const bodyBlock = gridCss.match(/\.report-accordion-body\s*\{([\s\S]*?)\n\}/)
    expect(bodyBlock).not.toBeNull()
    expect(bodyBlock[1]).toMatch(/display:\s*none;/)
    const activeBlock = gridCss.match(/\.report-accordion-body\.is-active\s*\{([\s\S]*?)\n\}/)
    expect(activeBlock).not.toBeNull()
    // Flex column preserves the 8px inter-cell gap the row-inner used to provide.
    expect(activeBlock[1]).toMatch(/display:\s*flex;/)
    expect(activeBlock[1]).toMatch(/flex-direction:\s*column;/)
  })

  test('mobile base: active header flips the chevron', () => {
    const chevronBlock = gridCss.match(/\.report-accordion-header\.is-active \.report-accordion-chevron\s*\{([\s\S]*?)\n\}/)
    expect(chevronBlock).not.toBeNull()
    expect(chevronBlock[1]).toMatch(/transform:\s*rotate\(180deg\);/)
  })

  test('desktop (≥768px): accordion chrome disappears, bodies rejoin the flex row', () => {
    const desktopBlock = gridCss.match(/@media \(min-width: 768px\) \{([\s\S]*?)\n\}/)
    expect(desktopBlock).not.toBeNull()
    expect(desktopBlock[1]).toMatch(/\.report-accordion-header[\s\S]*?display:\s*none;/)
    expect(desktopBlock[1]).toMatch(/\.report-accordion-body[\s\S]*?display:\s*contents;/)
  })

  test('ReportPage.vue renders an accordion header + body per section with activeSection bindings', () => {
    const src = readFileSync(reportPagePath, 'utf8')
    for (const key of ['overview', 'cluster', 'evidence', 'subcluster']) {
      expect(src).toContain(`report-accordion-header-${key}`)
      expect(src).toContain(`store.activeSection === '${key}'`)
      expect(src).toContain(`store.setActiveSection('${key}')`)
      expect(src).toContain('report.accordionExpand')
      expect(src).toContain('report.accordionCollapse')
    }
  })

  test('store defaults activeSection to overview and exposes setActiveSection', () => {
    const storeSrc = readFileSync(resolve(__dirname, '../../src/stores/report.js'), 'utf8')
    expect(storeSrc).toMatch(/const activeSection = ref\('overview'\)/)
    expect(storeSrc).toMatch(/function setActiveSection/)
  })
})

// =============================================================================
// AC3 — ReportHeader mobile adaptation
// =============================================================================
describe('ReportHeader mobile adaptation (AC3)', () => {
  test('mobile (≤767px) buttons reach ≥44×44px touch targets', () => {
    const mobileBlock = headerSrc.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock[1]).toMatch(/\.report-header \.el-button[\s\S]*?min-width:\s*44px/)
    expect(mobileBlock[1]).toMatch(/\.report-header \.el-button[\s\S]*?min-height:\s*44px/)
  })

  test('title is centered with ellipsis and can shrink within the grid header', () => {
    const headerBlock = headerSrc.match(/\.report-header\s*\{([\s\S]*?)\n\}/)
    expect(headerBlock).not.toBeNull()
    expect(headerBlock[1]).toMatch(/display:\s*grid;/)
    expect(headerBlock[1]).toMatch(/grid-template-columns:\s*1fr 1fr 1fr;/)
    const titleBlock = headerSrc.match(/\.header-title\s*\{([\s\S]*?)\n\}/)
    expect(titleBlock).not.toBeNull()
    expect(titleBlock[1]).toMatch(/text-align:\s*center;/)
    expect(titleBlock[1]).toMatch(/min-width:\s*0;/)
    expect(titleBlock[1]).toMatch(/overflow:\s*hidden;/)
    expect(titleBlock[1]).toMatch(/text-overflow:\s*ellipsis;/)
  })

  test('mobile (≤767px) title drops onto its own centered line', () => {
    const mobileBlock = headerSrc.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock[1]).toMatch(/\.header-title[\s\S]*?order:\s*2;/)
    expect(mobileBlock[1]).toMatch(/\.header-title[\s\S]*?flex-basis:\s*100%;/)
    expect(mobileBlock[1]).toMatch(/\.header-title[\s\S]*?text-align:\s*center;/)
  })

  test('keeps all report-header data-testids intact', () => {
    expect(headerSrc).toContain('data-testid="report-header"')
    expect(headerSrc).toContain('data-testid="report-back-btn"')
    expect(headerSrc).toContain('data-testid="report-export-pdf-btn"')
    expect(headerSrc).toContain('data-testid="report-header-title"')
  })
})

// =============================================================================
// Mount regression — desktop structure unchanged (AC4)
// =============================================================================
describe('ReportPage mobile-layout mount regression (AC4)', () => {
  test('ReportHeader mounts with title, back, and export buttons', () => {
    const wrapper = mountWithI18n(ReportHeader, {
      props: {
        taskId: 'test-123',
        taskDetail: { label: 'Test Sample' },
      },
      global: {
        stubs: {
          'el-button': { template: '<button class="el-button"><slot /></button>' },
          'el-icon': { template: '<span class="el-icon"><slot /></span>' },
        },
      },
    })
    expect(wrapper.find('[data-testid="report-header-title"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="report-back-btn"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="report-export-pdf-btn"]').exists()).toBe(true)
    wrapper.unmount()
  })

  test('SectionOverview mounts with its two-cell structure (stacked via CSS)', () => {
    const wrapper = mountWithI18n(SectionOverview, {
      global: {
        stubs: {
          UmapCanvas: { template: '<div data-testid="umap-canvas-stub" />' },
          MetaInfo: { template: '<div data-testid="meta-info-stub" />' },
        },
      },
    })
    expect(wrapper.find('[data-testid="section-overview"]').exists()).toBe(true)
    expect(wrapper.find('.umap-square').exists()).toBe(true)
    expect(wrapper.findAll('.report-cell').length).toBe(2)
    wrapper.unmount()
  })

  test('SectionSubcluster mounts with its subcluster-body structure', () => {
    const wrapper = mountWithI18n(SectionSubcluster, {
      global: {
        stubs: {
          CandidateList: { template: '<div data-testid="candidate-list-stub" />' },
          SubclusterPanel: { template: '<div data-testid="subcluster-panel-stub" />' },
        },
      },
    })
    expect(wrapper.find('[data-testid="section-subcluster"]').exists()).toBe(true)
    expect(wrapper.find('.subcluster-body').exists()).toBe(true)
    expect(wrapper.find('.candidate-grid').exists()).toBe(true)
    expect(wrapper.findAll('[data-testid="candidate-list-stub"]').length).toBe(2)
    wrapper.unmount()
  })
})
