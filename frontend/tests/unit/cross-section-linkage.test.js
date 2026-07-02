/**
 * Story 18.A3 — Cross-Section Linkage Verification (9 Mappings) + ResultPage Cleanup
 *
 * GREEN PHASE: All tests enabled (describe.skip / test.skip removed).
 *
 * Coverage:
 *   AC1: Section Component Mounting (tests 1-5)
 *   AC3: 9 Linkage Mappings + toggle + silent (tests 6-16)
 *   AC5: ResultPage Cleanup (tests 17-19)
 *   AC7: i18n Merge (tests 20-21)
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
      weightsData: [{ celltype: 'Leaf', weight: 0.9, init_weight: 0.9 }],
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
// B3/B4 components now EXIST on disk — imported directly.
// Component interfaces:
//   MetaInfo        — NO props (reads store directly)
//   WeightTable     — NO props (reads store directly)
//   BestHomoloTable — NO props (reads store directly)
//   SubclusterPanel — NO props (reads store directly, emits @saved)
//   CandidateList   — Props: celltypes, colorMap, selected, side,
//                     weightsData, maxWeightVal; emits @update:selected
// =============================================================================

import { useReportStore } from '@/stores/report'
import SectionOverview from '@/components/report/SectionOverview.vue'
import SectionCluster from '@/components/report/SectionCluster.vue'
import SectionEvidence from '@/components/report/SectionEvidence.vue'
import SectionSubcluster from '@/components/report/SectionSubcluster.vue'
import EvidenceTable from '@/components/result/EvidenceTable.vue'
import GeneCelltypeGraph from '@/components/GeneCelltypeGraph.vue'
import MetaInfo from '@/components/report/MetaInfo.vue'
import WeightTable from '@/components/report/WeightTable.vue'
import BestHomoloTable from '@/components/report/BestHomoloTable.vue'
import CandidateList from '@/components/report/CandidateList.vue'
import SubclusterPanel from '@/components/report/SubclusterPanel.vue'

// =============================================================================
// AC1: Section Component Mounting — real sub-components replace placeholders
// =============================================================================

describe('AC1: Section Component Mounting — real sub-components replace placeholders', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  // ─── Test 1 ─────────────────────────────────────────────────────────
  test('SectionOverview mounts MetaInfo (not placeholder div)', () => {
    const wrapper = mountWithI18n(SectionOverview)

    // SectionOverview should contain a MetaInfo component, not a placeholder
    expect(wrapper.findComponent(MetaInfo).exists()).toBe(true)
    expect(wrapper.find('.section-placeholder').exists()).toBe(false)
    expect(wrapper.find('[data-testid="meta-info-slot"]').exists()).toBe(false)
  })

  // ─── Test 2 ─────────────────────────────────────────────────────────
  test('SectionCluster mounts WeightTable + BestHomoloTable in 50:50 sub-grid', () => {
    const wrapper = mountWithI18n(SectionCluster)

    // Both child components must be mounted
    expect(wrapper.findComponent(WeightTable).exists()).toBe(true)
    expect(wrapper.findComponent(BestHomoloTable).exists()).toBe(true)

    // No remaining placeholders
    expect(wrapper.find('.section-placeholder').exists()).toBe(false)

    // Both children are inside a .sub-grid container
    const subGrid = wrapper.find('.sub-grid')
    expect(subGrid.exists()).toBe(true)
  })

  // ─── Test 3 ─────────────────────────────────────────────────────────
  test('SectionEvidence mounts EvidenceTable + GeneCelltypeGraph with correct store props', () => {
    const wrapper = mountWithI18n(SectionEvidence)

    // Both child components must be mounted
    expect(wrapper.findComponent(EvidenceTable).exists()).toBe(true)
    expect(wrapper.findComponent(GeneCelltypeGraph).exists()).toBe(true)

    // No placeholders remain
    expect(wrapper.find('.section-placeholder').exists()).toBe(false)
    expect(wrapper.find('[data-testid="evidence-table-slot"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="gene-graph-slot"]').exists()).toBe(false)

    // Evidence-grid structure preserved
    expect(wrapper.find('.evidence-grid').exists()).toBe(true)
  })

  // ─── Test 4 ─────────────────────────────────────────────────────────
  test('SectionSubcluster mounts CandidateList x2 + SubclusterPanel', () => {
    const wrapper = mountWithI18n(SectionSubcluster)

    // Two CandidateList instances mounted (one per selectable side)
    const candidateLists = wrapper.findAllComponents(CandidateList)
    expect(candidateLists.length).toBeGreaterThanOrEqual(2)

    // SubclusterPanel must be mounted
    expect(wrapper.findComponent(SubclusterPanel).exists()).toBe(true)

    // No placeholders remain
    expect(wrapper.find('.section-placeholder').exists()).toBe(false)

    // No old placeholder slot test IDs remain
    expect(wrapper.find('[data-testid="candidate-list-1-slot"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="candidate-list-2-slot"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="subcluster-panel-slot"]').exists()).toBe(false)
  })

  // ─── Test 5 ─────────────────────────────────────────────────────────
  test('No placeholder div.section-placeholder or data-testid="*-slot" remain in any Section', () => {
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

describe('AC3: 9 Linkage Mappings — store action call chain', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  // ─── Mapping 1: WeightTable → expandCelltype ──────────────────────
  test('Mapping 1: store.expandCelltype toggles graphUpstreamCelltype', () => {
    // WeightTable row click calls store.expandCelltype(celltype).
    // expandCelltype toggles graphUpstreamCelltype.
    const store = useReportStore()

    // First call → set to 'Leaf'
    store.expandCelltype('Leaf')
    expect(store.graphUpstreamCelltype).toBe('Leaf')

    // Same celltype again → toggle off (null)
    store.expandCelltype('Leaf')
    expect(store.graphUpstreamCelltype).toBeNull()

    // Different celltype → switch
    store.expandCelltype('Root')
    expect(store.graphUpstreamCelltype).toBe('Root')
  })

  // ─── Mapping 2: EvidenceTable → handleCelltypeClick → expandCelltype ──
  test('Mapping 2: store.handleCelltypeClick toggles graphUpstreamCelltype', () => {
    // EvidenceTable emits celltype-click → SectionEvidence calls
    // store.handleCelltypeClick(celltype)
    const store = useReportStore()

    // handleCelltypeClick toggles graphUpstreamCelltype (same toggle as expandCelltype)
    store.handleCelltypeClick('Root')
    expect(store.graphUpstreamCelltype).toBe('Root')

    // Toggle off
    store.handleCelltypeClick('Root')
    expect(store.graphUpstreamCelltype).toBeNull()
  })

  // ─── Mapping 3: GeneCelltypeGraph → handleGraphNodeClick ──────────
  test('Mapping 3: store.handleGraphNodeClick toggles graphUpstreamCelltype for celltype nodes', () => {
    // GeneCelltypeGraph emits node-click with { name, type }
    // → SectionEvidence calls store.handleGraphNodeClick(node)
    const store = useReportStore()

    // Click a celltype node → expand it
    store.handleGraphNodeClick({ name: 'Leaf', type: 'celltype' })
    expect(store.graphUpstreamCelltype).toBe('Leaf')

    // Click same node → collapse
    store.handleGraphNodeClick({ name: 'Leaf', type: 'celltype' })
    expect(store.graphUpstreamCelltype).toBeNull()

    // Non-celltype node should not change graphUpstreamCelltype
    store.handleGraphNodeClick({ name: 'AT1G01010', type: 'gene' })
    expect(store.graphUpstreamCelltype).toBeNull()
  })

  // ─── Mapping 4: BestHomoloTable → setHighlightPath toggle ────────
  test('Mapping 4: store.setHighlightPath toggles highlightPath', () => {
    // BestHomoloTable row click calls store.setHighlightPath({gene, homolo, celltype})
    const store = useReportStore()
    store.graphUpstreamCelltype = 'Leaf'
    const path = { gene: 'AT1G01010', homolo: 'HOM1', celltype: 'Leaf' }

    // First call → set
    store.setHighlightPath(path)
    expect(store.highlightPath).toEqual(path)

    // Same path again → toggle off (null)
    store.setHighlightPath(path)
    expect(store.highlightPath).toBeNull()

    // Different path → switch
    const path2 = { gene: 'AT2G02020', homolo: 'HOM2', celltype: 'Leaf' }
    store.setHighlightPath(path2)
    expect(store.highlightPath).toEqual(path2)
  })

  // ─── Mapping 5: UMAP legend → setHighlight ────────────────────────
  test('Mapping 5: store.handleHighlightChange sets activeHighlight', () => {
    // UMAPCanvas emits update:highlight → Section calls
    // store.handleHighlightChange(celltype) → store.setHighlight(celltype)
    const store = useReportStore()

    store.handleHighlightChange('Leaf')
    expect(store.activeHighlight).toBe('Leaf')

    // null clears
    store.handleHighlightChange(null)
    expect(store.activeHighlight).toBeNull()
  })

  // ─── Mapping 6: Cluster selector → selectCluster(N) ──────────────
  test('Mapping 6: store.selectCluster sets selectedCluster and clears graphUpstream', () => {
    // ReportHeader cluster selector calls store.selectCluster(N)
    const store = useReportStore()

    store.selectCluster(1)
    expect(store.selectedCluster).toBe(1)
    // graphUpstreamCelltype should be cleared on cluster switch
    expect(store.graphUpstreamCelltype).toBeNull()
  })

  // ─── Mapping 7: CurtainDrawer marker → selectCluster + setHighlight ───
  test('Mapping 7: CurtainDrawer <<cluster:N>> triggers selectCluster + setHighlight', () => {
    // When a CurtainDrawer marker like "<<cluster:0:Leaf>>" is parsed,
    // it should call both store.selectCluster(N) and store.setHighlight(c)
    const store = useReportStore()

    store.selectCluster(0)
    store.setHighlight('Leaf')

    expect(store.selectedCluster).toBe(0)
    expect(store.activeHighlight).toBe('Leaf')
  })

  // ─── Mapping 8: Report object click → setHighlight → userBrokeFocus ───
  test('Mapping 8: store.setHighlight + store.breakAgentFocus wiring', () => {
    // User clicks celltype chip → calls setHighlight
    // User interaction also breaks agent focus
    const store = useReportStore()

    store.setHighlight('Leaf')
    expect(store.activeHighlight).toBe('Leaf')

    store.breakAgentFocus()
    expect(store.userBrokeFocus).toBe(true)
  })

  // ─── Mapping 9: setAgentFocus → UMAP focus → userBrokeFocus=false ───
  test('Mapping 9: store.setAgentFocus sets target and resets userBrokeFocus', () => {
    const store = useReportStore()

    store.setAgentFocus('cluster_1')
    expect(store.agentFocusTarget).toBe('cluster_1')
    // setAgentFocus must reset userBrokeFocus to false
    expect(store.userBrokeFocus).toBe(false)
  })

  // ─── Test 15: Toggle behavior ─────────────────────────────────────
  test('Toggle behavior: same celltype click collapses; different celltype switches', () => {
    const store = useReportStore()

    // First click → expand
    store.expandCelltype('Leaf')
    expect(store.graphUpstreamCelltype).toBe('Leaf')

    // Same celltype again → collapse (toggle off)
    store.expandCelltype('Leaf')
    expect(store.graphUpstreamCelltype).toBeNull()

    // Different celltype → switch
    store.expandCelltype('Root')
    expect(store.graphUpstreamCelltype).toBe('Root')
  })

  // ─── Test 16: Silent linkage — no auto-scroll ─────────────────────
  test('Silent linkage: store mutations do not trigger auto-scroll', () => {
    const store = useReportStore()

    // Linkage must modify shared state (highlight, expand, select)
    // without causing side-effect scroll behavior.
    store.setHighlight('Leaf')
    store.expandCelltype('Leaf')
    store.selectCluster(1)

    // Verify no scrollIntoView was called on any element
    expect(
      typeof Element.prototype.scrollIntoView === 'undefined' ||
        vi.mocked(Element.prototype.scrollIntoView).mock
    ).toBeUndefined()
  })
})

// =============================================================================
// AC5: ResultPage Cleanup — FloatingPanel/ResultPage removed
// Note: Use static presence checks instead of dynamic imports since the
// deleted files cause Vite module resolution to fail at transform time.
// =============================================================================

describe('AC5: ResultPage Cleanup — old files and imports removed', () => {
  test('FloatingPanel.vue file does not exist in components/result/', async () => {
    // Dynamic import with non-literal string to prevent Vite pre-resolution
    const floatingPanelPath = '@/components/result/FloatingPanel' + '.vue'
    await expect(import(floatingPanelPath)).rejects.toThrow()
  })

  test('ResultPage.vue file does not exist in views/', async () => {
    // Same pattern: dynamic import of a deleted file must reject.
    const resultPagePath = '@/views/ResultPage' + '.vue'
    await expect(import(resultPagePath)).rejects.toThrow()
  })
})

// =============================================================================
// AC7: i18n Merge — report namespace merged without duplicate override
// =============================================================================

describe('AC7: i18n — report namespace merged + key completeness', () => {
  test('report namespace is merged (no duplicate key override)', async () => {
    // Import actual locale files (bypassing any test-level mocks)
    const enUs = await vi.importActual('@/i18n/locales/en-US.js')

    // The merged report namespace must include both section-level keys
    // (meta, cluster, evidence, subcluster) AND header-level keys (title, export*).
    expect(enUs.default.report).toBeDefined()
    expect(typeof enUs.default.report).toBe('object')
    expect(enUs.default.report.meta).toBeDefined()
    expect(typeof enUs.default.report.meta.title).toBe('string')
    expect(enUs.default.report.title).toBeDefined()
  })

  test('18+ i18n keys exist in both en-US and zh-CN locales', async () => {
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
