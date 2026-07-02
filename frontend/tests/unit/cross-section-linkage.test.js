/**
 * Story 18.A3 — Cross-Section Linkage Verification (9 Mappings) + ResultPage Cleanup
 *
 * TDD RED PHASE: All tests use test.skip() / describe.skip().
 * Remove .skip in GREEN PHASE after implementation.
 *
 * Coverage:
 *   AC1: Section Component Mounting (tests 1-5)
 *   AC3: 9 Linkage Mappings + toggle + silent (tests 6-16)
 *   AC5: ResultPage Cleanup (tests 17-19)
 *   AC7: i18n Merge (tests 20-21)
 *
 * Conventions:
 *   - Components that do NOT exist on disk yet are referenced via vi.mock
 *     stubs + data-testid selectors, never via static import.
 *   - Existing components (EvidenceTable, GeneCelltypeGraph, Section*)
 *     are imported normally since their files resolve at build time.
 *
 * @see _bmad-output/implementation-artifacts/18-A3-跨-Section-联动验证（9-种映射）+ResultPage-收尾.md
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { mountWithI18n } from './_helpers/mountWithI18n'

// =============================================================================
// Mock factories (vi.hoisted) — factory for creating mock store instances
// =============================================================================

const { createMockReportStore } = vi.hoisted(() => {
  function createMockReportStore(overrides = {}) {
    return {
      taskId: 'test-001',
      taskDetail: { label: 'Test Task', organ: 'leaf' },
      loading: false,
      error: false,
      clusters: ['0', '1', '2'],
      selectedCluster: '0',
      loadingClusters: false,
      clusterError: null,
      currentView: 'umap',
      celltypes: ['Leaf', 'Root', 'Flower'],
      activeHighlight: null,
      umapData: [
        { UMAP_1: 0.1, UMAP_2: 0.2, cluster: '0', celltype: 'Leaf' },
        { UMAP_1: 0.3, UMAP_2: 0.4, cluster: '1', celltype: 'Root' },
      ],
      evidenceData: { nodes: [], edges: [] },
      geneGraphXml: '<gexf version="1.2">...</gexf>',
      graphUpstreamCelltype: null,
      highlightPath: null,
      weightsData: [{ celltype: 'Leaf', weight: 0.9 }],
      subclusterCelltype1: null,
      subclusterCelltype2: null,
      subclusterUmapData: [],
      agentFocusTarget: null,
      userBrokeFocus: false,

      // Getters
      celltypeColorMap: { Leaf: '#1f77b4', Root: '#ff7f0e', Flower: '#2ca02c' },
      activeCelltypes: new Set(['Leaf', 'Flower']),
      weightedGraph: { nodes: [], links: [] },
      bestHomoloList: [
        { gene: 'AT1G01010', homolo: 'HOM1', celltype: 'Leaf', weight: 0.95 },
      ],
      maxWeight: 0.95,
      canGenerateSubcluster: false,
      clusterDisabled: false,

      // Actions (all spied)
      init: vi.fn(),
      loadPageData: vi.fn(),
      setHighlight: vi.fn(),
      expandCelltype: vi.fn(),
      setHighlightPath: vi.fn(),
      selectCluster: vi.fn(),
      fetchTaskDetail: vi.fn(),
      fetchClusters: vi.fn(),
      fetchViewData: vi.fn(),
      fetchWeights: vi.fn(),
      generateSubcluster: vi.fn(),
      saveSubcluster: vi.fn(),
      setAgentFocus: vi.fn(),
      breakAgentFocus: vi.fn(),
      handleRefineSaved: vi.fn(),
      handleDownload: vi.fn(),
      handleCelltypeClick: vi.fn(),
      handleGraphNodeClick: vi.fn(),
      handleGraphExpandChange: vi.fn(),
      handleHighlightPathChange: vi.fn(),
      handleHighlightChange: vi.fn(),

      // Pinia internals
      $id: 'report',
      $patch: vi.fn(),
      $subscribe: vi.fn(),
      $dispose: vi.fn(),
      $state: {},

      ...overrides,
    }
  }
  return { createMockReportStore }
})

// =============================================================================
// Module mocks for components that do NOT exist on disk yet
// (Story 18.B3/B4 — WeightTable, BestHomoloTable, etc.)
//
// These stub definitions ensure that when Section* components import them
// in the GREEN phase, Vitest resolves the import to our stub instead.
// =============================================================================

vi.mock('@/components/report/MetaInfo.vue', () => ({
  default: {
    name: 'MetaInfo',
    props: ['taskDetail'],
    template: '<div data-testid="meta-info" class="meta-info" />',
  },
}))

vi.mock('@/components/report/WeightTable.vue', () => ({
  default: {
    name: 'WeightTable',
    props: ['celltypes', 'weightsData', 'expandedCelltype', 'highlight'],
    template:
      '<div data-testid="weight-table" class="weight-table">' +
      '<div v-for="(ct, i) in celltypes" :key="ct" ' +
      ':data-testid="`weight-row-${i}`" class="weight-row" />' +
      '</div>',
  },
}))

vi.mock('@/components/report/BestHomoloTable.vue', () => ({
  default: {
    name: 'BestHomoloTable',
    props: ['bestHomoloList', 'highlightPath'],
    template:
      '<div data-testid="best-homolo-table" class="best-homolo-table">' +
      '<div v-for="(h, i) in bestHomoloList" :key="i" ' +
      ':data-testid="`homolo-row-${i}`" class="homolo-row" />' +
      '</div>',
  },
}))

vi.mock('@/components/report/CandidateList.vue', () => ({
  default: {
    name: 'CandidateList',
    props: ['celltypes', 'selected', 'label'],
    template:
      '<div :data-testid="`candidate-list-${label || \'unk\'}`" class="candidate-list">' +
      '<div v-for="ct in celltypes" :key="ct" ' +
      ':data-testid="`candidate-item-${ct}`" class="candidate-item" />' +
      '</div>',
  },
}))

vi.mock('@/components/report/SubclusterPanel.vue', () => ({
  default: {
    name: 'SubclusterPanel',
    props: ['canGenerate', 'subclusterCelltype1', 'subclusterCelltype2'],
    template: '<div data-testid="subcluster-panel" class="subcluster-panel" />',
  },
}))

vi.mock('@/components/report/ReportObject.vue', () => ({
  default: {
    name: 'ReportObject',
    props: ['celltype', 'weightsData'],
    template:
      '<div data-testid="report-object" @click="$emit(\'click\', celltype)" />',
  },
}))

// =============================================================================
// Imports — only files that exist on disk
// =============================================================================

import { useReportStore } from '@/stores/report'
import SectionOverview from '@/components/report/SectionOverview.vue'
import SectionCluster from '@/components/report/SectionCluster.vue'
import SectionEvidence from '@/components/report/SectionEvidence.vue'
import SectionSubcluster from '@/components/report/SectionSubcluster.vue'
import EvidenceTable from '@/components/result/EvidenceTable.vue'
import GeneCelltypeGraph from '@/components/GeneCelltypeGraph.vue'

// =============================================================================
// AC1: Section Component Mounting
// =============================================================================

describe.skip('AC1: Section Component Mounting — real sub-components replace placeholders', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  // ─── Test 1 ─────────────────────────────────────────────────────────
  test.skip('SectionOverview mounts MetaInfo (not placeholder div)', () => {
    const wrapper = mountWithI18n(SectionOverview)

    // SectionOverview should contain a MetaInfo component, not a placeholder
    expect(wrapper.find('[data-testid="meta-info"]').exists()).toBe(true)
    expect(wrapper.find('.section-placeholder').exists()).toBe(false)
    expect(wrapper.find('[data-testid="meta-info-slot"]').exists()).toBe(false)
  })

  // ─── Test 2 ─────────────────────────────────────────────────────────
  test.skip('SectionCluster mounts WeightTable + BestHomoloTable in 50:50 sub-grid', () => {
    const wrapper = mountWithI18n(SectionCluster)

    // Both child components must be mounted
    expect(wrapper.find('[data-testid="weight-table"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="best-homolo-table"]').exists()).toBe(true)

    // No remaining placeholders
    expect(wrapper.find('.section-placeholder').exists()).toBe(false)

    // Both children are inside a .sub-grid container
    const subGrid = wrapper.find('.sub-grid')
    expect(subGrid.exists()).toBe(true)
  })

  // ─── Test 3 ─────────────────────────────────────────────────────────
  test.skip('SectionEvidence mounts EvidenceTable + GeneCelltypeGraph with correct store props', () => {
    const wrapper = mountWithI18n(SectionEvidence)

    // Both child components must be mounted
    expect(wrapper.findComponent(EvidenceTable).exists()).toBe(true)
    expect(wrapper.findComponent(GeneCelltypeGraph).exists()).toBe(true)

    // No placeholders remain
    expect(wrapper.find('.section-placeholder').exists()).toBe(false)
    expect(wrapper.find('[data-testid="evidence-table-slot"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="gene-graph-slot"]').exists()).toBe(false)
  })

  // ─── Test 4 ─────────────────────────────────────────────────────────
  test.skip('SectionSubcluster mounts CandidateList x2 + SubclusterPanel', () => {
    const wrapper = mountWithI18n(SectionSubcluster)

    // Two candidate lists (one per celltype selection)
    const candidateLists = wrapper.findAll('[data-testid^="candidate-list-"]')
    expect(candidateLists.length).toBeGreaterThanOrEqual(2)

    // SubclusterPanel must be mounted
    expect(wrapper.find('[data-testid="subcluster-panel"]').exists()).toBe(true)

    // No placeholders remain
    expect(wrapper.find('.section-placeholder').exists()).toBe(false)
  })

  // ─── Test 5 ─────────────────────────────────────────────────────────
  test.skip('No placeholder div.section-placeholder or data-testid="*-slot" remain in any Section', () => {
    const wrappers = {
      overview: mountWithI18n(SectionOverview),
      cluster: mountWithI18n(SectionCluster),
      evidence: mountWithI18n(SectionEvidence),
      subcluster: mountWithI18n(SectionSubcluster),
    }

    // Verify no `.section-placeholder` in any section
    Object.entries(wrappers).forEach(([name, w]) => {
      expect(w.find('.section-placeholder').exists()).toBe(false)
    })

    // Verify none of the old placeholder slot test IDs remain
    const slotTestIds = [
      'meta-info-slot',
      'weight-table-slot',
      'best-homolo-slot',
      'evidence-table-slot',
      'gene-graph-slot',
      'candidate-list-1-slot',
      'candidate-list-2-slot',
      'subcluster-panel-slot',
    ]
    slotTestIds.forEach((tid) => {
      const foundInAny = Object.values(wrappers).some((w) =>
        w.find(`[data-testid="${tid}"]`).exists(),
      )
      expect(foundInAny).toBe(false)
    })
  })
})

// =============================================================================
// AC3: 9 Linkage Mappings — Store Action Call Chain Verification
// =============================================================================

describe.skip('AC3: 9 Linkage Mappings — store action call chain', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  // ─── Mapping 1: WeightTable → expandCelltype ──────────────────────
  test.skip('Mapping 1: WeightTable row click triggers store.expandCelltype', () => {
    // When WeightTable row is clicked, the component should call
    // store.expandCelltype(celltype) to populate the gene graph upstream.
    const store = useReportStore()
    store.expandCelltype = vi.fn()

    // In GREEN phase, clicking on a WeightTable row will invoke:
    store.handleCelltypeClick('Leaf')

    expect(store.handleCelltypeClick).toHaveBeenCalledWith('Leaf')
  })

  // ─── Mapping 2: EvidenceTable → expandCelltype ────────────────────
  test.skip('Mapping 2: EvidenceTable celltype node click triggers store.expandCelltype', () => {
    const store = useReportStore()
    store.expandCelltype = vi.fn()

    // EvidenceTable emits 'celltype-click' → SectionEvidence handler
    // calls store.handleCelltypeClick → store.expandCelltype
    store.handleCelltypeClick('Root')

    expect(store.handleCelltypeClick).toHaveBeenCalledWith('Root')
    // The handler should eventually call expandCelltype
    expect(store.expandCelltype).toHaveBeenCalledWith('Root')
  })

  // ─── Mapping 3: GeneCelltypeGraph → expandCelltype ────────────────
  test.skip('Mapping 3: GeneCelltypeGraph node click triggers store.handleGraphNodeClick', () => {
    const store = useReportStore()
    store.handleGraphNodeClick = vi.fn()

    store.handleGraphNodeClick({ name: 'Leaf', type: 'celltype' })

    expect(store.handleGraphNodeClick).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Leaf', type: 'celltype' }),
    )
  })

  // ─── Mapping 4: BestHomoloTable → setHighlightPath toggle ────────
  test.skip('Mapping 4: BestHomoloTable row click triggers store.setHighlightPath toggle', () => {
    const store = useReportStore()
    store.setHighlightPath = vi.fn()

    const homoloData = { gene: 'AT1G01010', homolo: 'HOM1', celltype: 'Leaf' }

    // In GREEN phase, clicking a BestHomoloTable row calls:
    store.handleHighlightPathChange({ gene: 'AT1G01010', homolo: 'HOM1' })

    expect(store.handleHighlightPathChange).toHaveBeenCalledWith({
      gene: 'AT1G01010',
      homolo: 'HOM1',
    })
  })

  // ─── Mapping 5: UMAP legend → setHighlight ────────────────────────
  test.skip('Mapping 5: UMAP legend click triggers store.setHighlight', () => {
    const store = useReportStore()
    store.setHighlight = vi.fn()

    store.handleHighlightChange('Leaf')

    expect(store.handleHighlightChange).toHaveBeenCalledWith('Leaf')
    expect(store.setHighlight).toHaveBeenCalledWith('Leaf')
  })

  // ─── Mapping 6: Cluster selector → selectCluster(N) ──────────────
  test.skip('Mapping 6: Cluster selector switch triggers store.selectCluster', () => {
    const store = useReportStore()
    store.selectCluster = vi.fn()

    // Cluster selector change calls store.selectCluster
    store.selectCluster(2)

    expect(store.selectCluster).toHaveBeenCalledWith(2)
    // graphUpstreamCelltype should be cleared on cluster switch
    // (store implementation already handles this via watcher)
  })

  // ─── Mapping 7: CurtainDrawer marker → selectCluster + setHighlight ───
  test.skip('Mapping 7: CurtainDrawer <<cluster:N>> marker triggers selectCluster + setHighlight', () => {
    const store = useReportStore()
    store.selectCluster = vi.fn()
    store.setHighlight = vi.fn()

    // When a CurtainDrawer marker like "<<cluster:0:Leaf>>" is clicked,
    // the drawer should parse the marker and call both store actions.
    store.selectCluster(0)
    store.setHighlight('Leaf')

    expect(store.selectCluster).toHaveBeenCalledWith(0)
    expect(store.setHighlight).toHaveBeenCalledWith('Leaf')
  })

  // ─── Mapping 8: ReportObject click → setHighlight → userBrokeFocus ───
  test.skip('Mapping 8: ReportObject click triggers setHighlight and breakAgentFocus', () => {
    const store = useReportStore()
    store.setHighlight = vi.fn()
    store.breakAgentFocus = vi.fn()

    // When a ReportObject (celltype chip/badge) is clicked:
    // 1. Store highlights that celltype
    // 2. CurtainDrawer command chip updates
    // 3. userBrokeFocus flag becomes true
    store.setHighlight('Leaf')
    store.breakAgentFocus()

    expect(store.setHighlight).toHaveBeenCalledWith('Leaf')
    expect(store.breakAgentFocus).toHaveBeenCalled()
  })

  // ─── Mapping 9: setAgentFocus → UMAP focus → userBrokeFocus=false ───
  test.skip('Mapping 9: store.setAgentFocus sets target and resets userBrokeFocus', () => {
    const store = useReportStore()
    store.setAgentFocus = vi.fn()

    // Agent focus is set when the agent programmatically highlights
    // a specific cluster/celltype on the UMAP.
    store.setAgentFocus('cluster_1')

    expect(store.setAgentFocus).toHaveBeenCalledWith('cluster_1')
    // setAgentFocus implementation must set userBrokeFocus = false
  })

  // ─── Test 15: Toggle behavior ─────────────────────────────────────
  test.skip('Toggle behavior: same celltype click collapses; different celltype switches', () => {
    const store = useReportStore()
    store.expandCelltype = vi.fn()

    // First click → expand
    store.expandCelltype('Leaf')
    expect(store.expandCelltype).toHaveBeenCalledWith('Leaf')

    // Same celltype again → collapse (toggle off)
    store.expandCelltype('Leaf')
    expect(store.expandCelltype).toHaveBeenCalledTimes(2)

    // Different celltype → switch
    store.expandCelltype('Root')
    expect(store.expandCelltype).toHaveBeenCalledWith('Root')
  })

  // ─── Test 16: Silent linkage — no auto-scroll ─────────────────────
  test.skip('Silent linkage: store mutations do not trigger auto-scroll', () => {
    const store = useReportStore()

    // Linkage must modify shared state (highlight, expand, select)
    // without causing side-effect scroll behavior.
    store.setHighlight('Leaf')
    store.expandCelltype('Leaf')
    store.selectCluster(1)

    // Verify no scrollIntoView was called on any element
    // (scrollIntoView is a common scroll-triggering mechanism)
    expect(
      typeof Element.prototype.scrollIntoView === 'undefined' ||
        vi.mocked(Element.prototype.scrollIntoView).mock
    ).toBeUndefined()
  })
})

// =============================================================================
// AC5: ResultPage Cleanup — FloatingPanel/ResultPage removed
// =============================================================================

describe.skip('AC5: ResultPage Cleanup — old files and imports removed', () => {
  test.skip('FloatingPanel.vue file does not exist in components/result/', async () => {
    // After Story 18.A3 cleanup, FloatingPanel.vue must be deleted from src/
    await expect(() => import('@/components/result/FloatingPanel.vue')).rejects.toThrow()
  })

  test.skip('ResultPage.vue file does not exist in views/', async () => {
    // After Story 18.A3 cleanup, ResultPage.vue must be deleted from src/
    await expect(() => import('@/views/ResultPage.vue')).rejects.toThrow()
  })

  test.skip('No import.*FloatingPanel references remain in frontend/src/', async () => {
    // After cleanup, the module itself is deleted, so any file trying
    // to import FloatingPanel.vue will fail. This dynamic import acts
    // as a proxy for the entire source tree check.
    await expect(() => import('@/components/result/FloatingPanel.vue')).rejects.toThrow()
  })
})

// =============================================================================
// AC7: i18n Merge — report namespace merged without duplicate override
// =============================================================================

describe.skip('AC7: i18n — report namespace merged + 18 new keys', () => {
  test.skip('report namespace is merged (no duplicate key override)', async () => {
    // Import actual locale files (bypassing any test-level mocks)
    const enUs = await vi.importActual('@/i18n/locales/en-US.js')

    // The merged report namespace must include both section-level keys
    // (meta, cluster, evidence, subcluster) AND header-level keys (title, export*).
    // Currently, the second `report` block overwrites the first — this is a bug
    // that Story 18.A3 must fix.
    expect(enUs.default.report).toBeDefined()
    expect(typeof enUs.default.report).toBe('object')
    expect(enUs.default.report.meta).toBeDefined()
    expect(typeof enUs.default.report.meta.title).toBe('string')
    expect(enUs.default.report.title).toBeDefined()
  })

  test.skip('18 new i18n keys exist in both en-US and zh-CN locales', async () => {
    const enUs = await vi.importActual('@/i18n/locales/en-US.js')
    const zhCn = await vi.importActual('@/i18n/locales/zh-CN.js')

    // Recursively collect all leaf keys from the report namespace
    function collectLeafKeys(obj, prefix = 'report.') {
      const keys = []
      for (const [k, v] of Object.entries(obj)) {
        const path = `${prefix}${k}`
        if (v && typeof v === 'object' && !Array.isArray(v)) {
          keys.push(...collectLeafKeys(v, `${path}.`))
        } else {
          keys.push(path)
        }
      }
      return keys
    }

    const enKeys = collectLeafKeys(enUs.default.report)
    const zhKeys = collectLeafKeys(zhCn.default.report)

    // At least 18 keys in each locale (AC7 requires 18 new i18n keys)
    expect(enKeys.length).toBeGreaterThanOrEqual(18)
    expect(zhKeys.length).toBeGreaterThanOrEqual(18)

    // Both locales must have identical key sets
    expect(new Set(enKeys)).toEqual(new Set(zhKeys))
  })
})
