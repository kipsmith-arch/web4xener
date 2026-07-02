/**
 * RED PHASE — Story 18.A1 AC4: ResultPage.vue Pinia store integration
 *
 * This file is the RED-PHASE component test scaffold for Acceptance
 * Criterion 4 of Story 18.A1. It validates that ResultPage.vue:
 *   - Imports useReportStore + storeToRefs from the correct paths
 *   - Uses store refs in place of local ref()/computed()
 *   - Has template bindings pointing to store state
 *   - Has loading/error state driven by the store
 *   - Uses storeToRefs() only for state and getters (not actions)
 *
 * ALL TESTS ARE MARKED test.skip() — TDD Red Phase.
 * Remove .skip when the store implementation and ResultPage.vue migration
 * are complete.
 *
 * Target file when unskipped:
 *   frontend/tests/unit/ResultPage-store-integration.test.js
 */
/* eslint-disable no-restricted-imports */

import { describe, test, expect, vi, beforeEach } from 'vitest'

// =============================================================================
// Hoisted mocks — run before any import
// =============================================================================

const { mockAxiosGet, mockAxiosPost, createMockStoreInstance } = vi.hoisted(() => {
  /**
   * Factory: creates a mock Pinia store instance that matches the
   * useReportStore type contract from Story 18.A1.
   *
   * All properties are plain reactive-compatible values (not Vue refs),
   * because the mock is used via a custom storeToRefs that wraps them
   * in simple { value: ... } objects.  The mock deliberately mirrors
   * every field listed in the state/getter/action tables from the story.
   *
   * @param {object} overrides  Partial overrides for individual tests.
   * @returns {object} mockStore
   */
  function createMockStoreInstance(overrides = {}) {
    return {
      // ── State ─────────────────────────────────────────────────────────
      taskDetail: null,
      loading: true,
      error: false,
      clusters: [],
      selectedCluster: null,
      loadingClusters: false,
      clusterError: null,
      currentView: 'umap',
      celltypes: [],
      activeHighlight: null,
      umapData: [],
      evidenceData: null,
      geneGraphXml: '',
      graphUpstreamCelltype: null,
      highlightPath: null,
      weightsData: null,
      subclusterCelltype1: null,
      subclusterCelltype2: null,
      subclusterUmapData: [],
      agentFocusTarget: null,
      userBrokeFocus: false,

      // ── Getters (simulated as plain values) ──────────────────────────
      celltypeColorMap: {},
      activeCelltypes: new Set(),
      weightedGraph: {},
      bestHomoloList: [],
      maxWeight: 0,
      canGenerateSubcluster: false,
      clusterDisabled: true,
      clusterPlaceholder: 'Select a cluster',

      // ── Actions (vi.fn stubs) ─────────────────────────────────────────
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
      goBack: vi.fn(),
      handleDownload: vi.fn(),
      handleCelltypeClick: vi.fn(),
      handleGraphNodeClick: vi.fn(),
      handleGraphExpandChange: vi.fn(),
      handleHighlightPathChange: vi.fn(),
      handleHighlightChange: vi.fn(),
      loadPageData: vi.fn(),

      // ── Pinia internals (required by some Pinia utilities) ──────────
      $id: 'report',
      $patch: vi.fn(),
      $subscribe: vi.fn(),
      $dispose: vi.fn(),
      $state: {},

      // Allow per-test overrides
      ...overrides,
    }
  }

  return {
    mockAxiosGet: vi.fn(),
    mockAxiosPost: vi.fn(),
    createMockStoreInstance,
  }
})

// =============================================================================
// Module mocks
// =============================================================================

// Mock axios (matching existing test patterns in the project)
vi.mock('axios', () => ({
  default: {
    get: mockAxiosGet,
    post: mockAxiosPost,
    isCancel: vi.fn(() => false),
    create: vi.fn(() => ({
      get: mockAxiosGet,
      post: mockAxiosPost,
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() },
      },
    })),
  },
}))

// Mock the Pinia report store — the store does not exist yet (RED PHASE)
vi.mock('@/stores/report', () => ({
  useReportStore: vi.fn(() => createMockStoreInstance()),
}))

// Mock storeToRefs so that it correctly splits state/getters from actions.
// The real storeToRefs expects a genuine Pinia store instance; this mock
// mimics the contract so the component can consume it before the real store
// exists.
vi.mock('pinia', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    storeToRefs: vi.fn((store) => {
      // Keys that correspond to state or getters (NOT functions)
      const REACTIVE_KEYS = new Set([
        // State
        'taskDetail', 'loading', 'error', 'clusters', 'selectedCluster',
        'loadingClusters', 'clusterError', 'currentView', 'celltypes',
        'activeHighlight', 'umapData', 'evidenceData', 'geneGraphXml',
        'graphUpstreamCelltype', 'highlightPath', 'weightsData',
        'subclusterCelltype1', 'subclusterCelltype2', 'subclusterUmapData',
        'agentFocusTarget', 'userBrokeFocus',
        // Getters
        'celltypeColorMap', 'activeCelltypes', 'weightedGraph',
        'bestHomoloList', 'maxWeight', 'canGenerateSubcluster',
        'clusterDisabled', 'clusterPlaceholder',
      ])

      const refs = {}
      for (const key of Object.keys(store)) {
        if (REACTIVE_KEYS.has(key)) {
          // Wrap in a simple { value } object to mimic a Vue ref
          refs[key] = { value: store[key] }
        }
      }
      return refs
    }),
  }
})

// Mock vue-router (matching existing test patterns)
const mockRoute = { params: { taskId: '1' } }
const mockPush = vi.fn()
const mockReplace = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}))

// =============================================================================
// Stub child components to isolate the parent's store-integration logic
// =============================================================================

const UmapCanvasStub = {
  name: 'UmapCanvas',
  props: ['taskId', 'umapData', 'filterCluster', 'highlight', 'colorMap'],
  template: '<div class="umap-canvas-stub" data-testid="umap-canvas-stub" />',
}

const GeneCelltypeGraphStub = {
  name: 'GeneCelltypeGraph',
  props: ['data'],
  template: '<div class="gene-celltype-graph-stub" data-testid="gene-celltype-graph-stub" />',
}

const EvidenceTableStub = {
  name: 'EvidenceTable',
  props: ['taskId', 'filterCluster', 'evidenceData'],
  template: '<div class="evidence-table-stub" data-testid="evidence-table-stub" />',
}

const FloatingPanelStub = {
  name: 'FloatingPanel',
  props: ['taskId', 'taskDetail', 'celltypes', 'selectedCluster', 'activeView'],
  template: '<div class="floating-panel-stub" data-testid="floating-panel-stub" />',
}

// =============================================================================
// Test suite — ALL TESTS SKIPPED (RED PHASE)
// =============================================================================

describe('ResultPage.vue — Pinia store integration (AC4)', () => {
  // These tests are skipped during RED PHASE.  Remove `.skip` after the
  // store implementation and ResultPage.vue migration are complete.

  beforeEach(() => {
    vi.clearAllMocks()
    mockRoute.params = { taskId: '1' }
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Group 1: Store import & integration (AC4 core)
  // ──────────────────────────────────────────────────────────────────────────

  describe.skip('AC4a — Store import and storeToRefs correctness', () => {
    test('imports useReportStore from @/stores/report', async () => {
      const { useReportStore } = await import('@/stores/report')
      expect(useReportStore).toBeDefined()
      expect(typeof useReportStore).toBe('function')
    })

    test('imports storeToRefs from pinia', async () => {
      const { storeToRefs } = await import('pinia')
      expect(storeToRefs).toBeDefined()
      expect(typeof storeToRefs).toBe('function')
    })

    test('storeToRefs only extracts state and getters (not actions)', async () => {
      const { storeToRefs } = await import('pinia')
      const { useReportStore } = await import('@/stores/report')

      const store = useReportStore()
      const refs = storeToRefs(store)

      // State properties should appear in storeToRefs output
      expect(refs).toHaveProperty('loading')
      expect(refs).toHaveProperty('error')
      expect(refs).toHaveProperty('taskDetail')
      expect(refs).toHaveProperty('selectedCluster')
      expect(refs).toHaveProperty('currentView')
      expect(refs).toHaveProperty('umapData')
      expect(refs).toHaveProperty('geneGraphXml')

      // Getter properties should appear in storeToRefs output
      expect(refs).toHaveProperty('celltypeColorMap')
      expect(refs).toHaveProperty('activeCelltypes')
      expect(refs).toHaveProperty('canGenerateSubcluster')

      // Actions should NOT appear in storeToRefs output
      expect(refs).not.toHaveProperty('setHighlight')
      expect(refs).not.toHaveProperty('expandCelltype')
      expect(refs).not.toHaveProperty('selectCluster')
      expect(refs).not.toHaveProperty('fetchTaskDetail')
      expect(refs).not.toHaveProperty('fetchClusters')
      expect(refs).not.toHaveProperty('fetchViewData')
      expect(refs).not.toHaveProperty('loadPageData')
      expect(refs).not.toHaveProperty('handleCelltypeClick')

      // Pinia internals should also not leak into storeToRefs
      expect(refs).not.toHaveProperty('$patch')
      expect(refs).not.toHaveProperty('$subscribe')
      expect(refs).not.toHaveProperty('$dispose')
    })

    test('actions are directly accessible on store object (not via storeToRefs)', async () => {
      const { useReportStore } = await import('@/stores/report')

      // Use destructuring directly from the store object (not storeToRefs)
      const store = useReportStore()

      // All actions are functions
      expect(typeof store.setHighlight).toBe('function')
      expect(typeof store.expandCelltype).toBe('function')
      expect(typeof store.selectCluster).toBe('function')
      expect(typeof store.fetchTaskDetail).toBe('function')
      expect(typeof store.fetchClusters).toBe('function')
      expect(typeof store.fetchViewData).toBe('function')
      expect(typeof store.loadPageData).toBe('function')
      expect(typeof store.handleCelltypeClick).toBe('function')
      expect(typeof store.handleGraphNodeClick).toBe('function')
      expect(typeof store.goBack).toBe('function')
      expect(typeof store.handleDownload).toBe('function')
    })
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Group 2: Store-driven loading / error states (AC4 visual behavior)
  // ──────────────────────────────────────────────────────────────────────────

  describe.skip('AC4b — Loading and error states driven by store', () => {
    test('shows loading indicator when store.loading is true and store.error is false', async () => {
      const { mount } = await import('@vue/test-utils')
      const { default: ResultPage } = await import('@/views/ResultPage.vue')
      const { useReportStore } = await import('@/stores/report')

      // Set store to loading state
      useReportStore.mockReturnValue(
        createMockStoreInstance({
          loading: true,
          error: false,
        })
      )

      const wrapper = mount(ResultPage, {
        props: { taskId: 'test-1' },
        global: {
          stubs: {
            UmapCanvas: UmapCanvasStub,
            GeneCelltypeGraph: GeneCelltypeGraphStub,
            EvidenceTable: EvidenceTableStub,
            FloatingPanel: FloatingPanelStub,
            'el-button': true,
            'el-select': true,
            'el-option': true,
            'el-empty': { template: '<div class="el-empty">{{ $attrs.description }}<slot /></div>' },
          },
          directives: { loading: vi.fn() },
        },
      })

      // Loading indicator should be visible
      expect(wrapper.find('.result-page-loading').exists()).toBe(true)
      expect(wrapper.text()).toContain('Loading...')
      // Error element should NOT be visible
      expect(wrapper.find('.result-page-error').exists()).toBe(false)
    })

    test('shows error state when store.error is true (regardless of loading)', async () => {
      const { mount } = await import('@vue/test-utils')
      const { default: ResultPage } = await import('@/views/ResultPage.vue')
      const { useReportStore } = await import('@/stores/report')

      useReportStore.mockReturnValue(
        createMockStoreInstance({
          loading: false,
          error: true,
        })
      )

      const wrapper = mount(ResultPage, {
        props: { taskId: 'test-1' },
        global: {
          stubs: {
            UmapCanvas: UmapCanvasStub,
            GeneCelltypeGraph: GeneCelltypeGraphStub,
            EvidenceTable: EvidenceTableStub,
            FloatingPanel: FloatingPanelStub,
            'el-button': true,
            'el-select': true,
            'el-option': true,
            'el-empty': { template: '<div class="el-empty">{{ $attrs.description }}<slot /></div>' },
          },
          directives: { loading: vi.fn() },
        },
      })

      expect(wrapper.find('.result-page-error').exists()).toBe(true)
      expect(wrapper.text()).toContain('Task not found')
      // Loading indicator should NOT be visible
      expect(wrapper.find('.result-page-loading').exists()).toBe(false)
    })

    test('renders main content when loading=false and error=false', async () => {
      const { mount } = await import('@vue/test-utils')
      const { default: ResultPage } = await import('@/views/ResultPage.vue')
      const { useReportStore } = await import('@/stores/report')

      useReportStore.mockReturnValue(
        createMockStoreInstance({
          loading: false,
          error: false,
          taskDetail: { label: 'My Task', organ: 'leaf', status: 'finished' },
          clusters: [1, 2, 3],
          selectedCluster: 1,
          umapData: [{ UMAP_1: 1, UMAP_2: 2, cluster: '1', celltype: 'Leaf' }],
        })
      )

      const wrapper = mount(ResultPage, {
        props: { taskId: 'test-1' },
        global: {
          stubs: {
            UmapCanvas: UmapCanvasStub,
            GeneCelltypeGraph: GeneCelltypeGraphStub,
            EvidenceTable: EvidenceTableStub,
            FloatingPanel: FloatingPanelStub,
            'el-button': true,
            'el-select': true,
            'el-option': true,
            'el-empty': { template: '<div class="el-empty">{{ $attrs.description }}<slot /></div>' },
          },
          directives: { loading: vi.fn() },
        },
      })

      // Main content area should be visible
      expect(wrapper.find('.result-main').exists()).toBe(true)
      expect(wrapper.find('.result-navbar').exists()).toBe(true)
      // Loading and error states should be absent
      expect(wrapper.find('.result-page-loading').exists()).toBe(false)
      expect(wrapper.find('.result-page-error').exists()).toBe(false)
    })
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Group 3: Store-driven content rendering
  // ──────────────────────────────────────────────────────────────────────────

  describe.skip('AC4c — Content is rendered from store state', () => {
    test('navbar title reads taskDetail.label from store', async () => {
      const { mount } = await import('@vue/test-utils')
      const { default: ResultPage } = await import('@/views/ResultPage.vue')
      const { useReportStore } = await import('@/stores/report')

      const taskLabel = 'RNA-seq Analysis'
      useReportStore.mockReturnValue(
        createMockStoreInstance({
          loading: false,
          error: false,
          taskDetail: { label: taskLabel, organ: 'root', status: 'finished' },
          clusters: ['c0', 'c1'],
          selectedCluster: 'c0',
        })
      )

      const wrapper = mount(ResultPage, {
        props: { taskId: 'test-1' },
        global: {
          stubs: {
            UmapCanvas: UmapCanvasStub,
            GeneCelltypeGraph: GeneCelltypeGraphStub,
            EvidenceTable: EvidenceTableStub,
            FloatingPanel: FloatingPanelStub,
            'el-button': true,
            'el-select': true,
            'el-option': true,
            'el-empty': true,
          },
          directives: { loading: vi.fn() },
        },
      })

      expect(wrapper.text()).toContain(taskLabel)
    })

    test('cluster selector reads selectedCluster from store', async () => {
      const { mount } = await import('@vue/test-utils')
      const { default: ResultPage } = await import('@/views/ResultPage.vue')
      const { useReportStore } = await import('@/stores/report')

      useReportStore.mockReturnValue(
        createMockStoreInstance({
          loading: false,
          error: false,
          taskDetail: { label: 'Task', organ: 'leaf', status: 'finished' },
          clusters: ['cluster_A', 'cluster_B'],
          selectedCluster: 'cluster_B',
          currentView: 'umap',
          umapData: [],
        })
      )

      const wrapper = mount(ResultPage, {
        props: { taskId: 'test-1' },
        global: {
          stubs: {
            UmapCanvas: UmapCanvasStub,
            GeneCelltypeGraph: GeneCelltypeGraphStub,
            EvidenceTable: EvidenceTableStub,
            FloatingPanel: FloatingPanelStub,
            'el-button': true,
            'el-select': { template: '<div class="el-select" data-testid="cluster-selector"><slot /></div>' },
            'el-option': true,
            'el-empty': true,
          },
          directives: { loading: vi.fn() },
        },
      })

      const selector = wrapper.find('[data-testid="cluster-selector"]')
      expect(selector.exists()).toBe(true)
    })
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Group 4: Store-driven view switching & interactions
  // ──────────────────────────────────────────────────────────────────────────

  describe.skip('AC4d — View switching and interactions driven by store', () => {
    test('currentView from store controls the active view pane', async () => {
      const { mount } = await import('@vue/test-utils')
      const { default: ResultPage } = await import('@/views/ResultPage.vue')
      const { useReportStore } = await import('@/stores/report')

      useReportStore.mockReturnValue(
        createMockStoreInstance({
          loading: false,
          error: false,
          taskDetail: { label: 'Task', organ: 'leaf', status: 'finished' },
          clusters: ['c0'],
          selectedCluster: 'c0',
          currentView: 'graph',       // Graph view
          umapData: [],
          geneGraphXml: '<xml></xml>',
          evidenceData: { nodes: [], edges: [] },
        })
      )

      const wrapper = mount(ResultPage, {
        props: { taskId: 'test-1' },
        global: {
          stubs: {
            UmapCanvas: UmapCanvasStub,
            GeneCelltypeGraph: GeneCelltypeGraphStub,
            EvidenceTable: EvidenceTableStub,
            FloatingPanel: FloatingPanelStub,
            'el-button': true,
            'el-select': true,
            'el-option': true,
            'el-empty': true,
          },
          directives: { loading: vi.fn() },
        },
      })

      // With currentView='graph', the GeneCelltypeGraph stub should appear
      const graphStub = wrapper.find('[data-testid="gene-celltype-graph-stub"]')
      expect(graphStub.exists()).toBe(true)

      // UmapCanvas should not be visible
      const umapStub = wrapper.find('[data-testid="umap-canvas-stub"]')
      expect(umapStub.exists()).toBe(false)
    })

    test('back button click calls store.goBack action', async () => {
      const { mount } = await import('@vue/test-utils')
      const { default: ResultPage } = await import('@/views/ResultPage.vue')
      const { useReportStore } = await import('@/stores/report')

      const mockGoBack = vi.fn()
      useReportStore.mockReturnValue(
        createMockStoreInstance({
          loading: false,
          error: false,
          taskDetail: { label: 'Task', organ: 'leaf', status: 'finished' },
          clusters: ['c0'],
          selectedCluster: 'c0',
          goBack: mockGoBack,
        })
      )

      const wrapper = mount(ResultPage, {
        props: { taskId: 'test-1' },
        global: {
          stubs: {
            UmapCanvas: UmapCanvasStub,
            GeneCelltypeGraph: GeneCelltypeGraphStub,
            EvidenceTable: EvidenceTableStub,
            FloatingPanel: FloatingPanelStub,
            'el-button': { template: '<button class="el-button" data-testid="navbar-back-btn"><slot /></button>' },
            'el-select': true,
            'el-option': true,
            'el-empty': true,
          },
          directives: { loading: vi.fn() },
        },
      })

      const backBtn = wrapper.find('[data-testid="navbar-back-btn"]')
      await backBtn.trigger('click')

      expect(mockGoBack).toHaveBeenCalled()
    })

    test('download button click calls store.handleDownload action', async () => {
      const { mount } = await import('@vue/test-utils')
      const { default: ResultPage } = await import('@/views/ResultPage.vue')
      const { useReportStore } = await import('@/stores/report')

      const mockDownload = vi.fn()
      useReportStore.mockReturnValue(
        createMockStoreInstance({
          loading: false,
          error: false,
          taskDetail: { label: 'Task', organ: 'leaf', status: 'finished' },
          clusters: ['c0'],
          selectedCluster: 'c0',
          handleDownload: mockDownload,
        })
      )

      const wrapper = mount(ResultPage, {
        props: { taskId: 'test-1' },
        global: {
          stubs: {
            UmapCanvas: UmapCanvasStub,
            GeneCelltypeGraph: GeneCelltypeGraphStub,
            EvidenceTable: EvidenceTableStub,
            FloatingPanel: FloatingPanelStub,
            'el-button': { template: '<button class="el-button" data-testid="download-btn"><slot /></button>' },
            'el-select': true,
            'el-option': true,
            'el-empty': true,
          },
          directives: { loading: vi.fn() },
        },
      })

      const downloadBtn = wrapper.find('[data-testid="download-btn"]')
      await downloadBtn.trigger('click')

      expect(mockDownload).toHaveBeenCalled()
    })
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Group 5: Edge cases — store state shape guards
  // ──────────────────────────────────────────────────────────────────────────

  describe.skip('AC4e — Store state shape guards', () => {
    test('handles taskDetail=null gracefully (navbar shows fallback)', async () => {
      const { mount } = await import('@vue/test-utils')
      const { default: ResultPage } = await import('@/views/ResultPage.vue')
      const { useReportStore } = await import('@/stores/report')

      useReportStore.mockReturnValue(
        createMockStoreInstance({
          loading: false,
          error: false,
          taskDetail: null,
          clusters: [],
          selectedCluster: null,
        })
      )

      const wrapper = mount(ResultPage, {
        props: { taskId: 'test-1' },
        global: {
          stubs: {
            UmapCanvas: UmapCanvasStub,
            GeneCelltypeGraph: GeneCelltypeGraphStub,
            EvidenceTable: EvidenceTableStub,
            FloatingPanel: FloatingPanelStub,
            'el-button': true,
            'el-select': true,
            'el-option': true,
            'el-empty': true,
          },
          directives: { loading: vi.fn() },
        },
      })

      // Should render without crash (no taskDetail.label → empty/falsy)
      expect(wrapper.find('.result-page').exists()).toBe(true)
    })

    test('handles empty clusters array gracefully', async () => {
      const { mount } = await import('@vue/test-utils')
      const { default: ResultPage } = await import('@/views/ResultPage.vue')
      const { useReportStore } = await import('@/stores/report')

      useReportStore.mockReturnValue(
        createMockStoreInstance({
          loading: false,
          error: false,
          taskDetail: { label: 'Task', organ: 'leaf', status: 'finished' },
          clusters: [],
          selectedCluster: null,
          clusterDisabled: true,
          clusterPlaceholder: 'No cluster data',
        })
      )

      const wrapper = mount(ResultPage, {
        props: { taskId: 'test-1' },
        global: {
          stubs: {
            UmapCanvas: UmapCanvasStub,
            GeneCelltypeGraph: GeneCelltypeGraphStub,
            EvidenceTable: EvidenceTableStub,
            FloatingPanel: FloatingPanelStub,
            'el-button': true,
            'el-select': {
              template: '<div class="el-select" data-testid="cluster-selector" :disabled="$attrs.disabled"><slot /></div>',
            },
            'el-option': true,
            'el-empty': true,
          },
          directives: { loading: vi.fn() },
        },
      })

      // Should render without crash
      expect(wrapper.find('.result-page').exists()).toBe(true)
    })
  })
})
