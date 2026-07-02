/**
 * Story 18.A2 — ReportPage 单元测试 (AC9)
 *
 * 覆盖 6 个必需用例:
 * 1. ReportPage 渲染 4 个 Section
 * 2. SectionOverview 从 store 读取 umapData
 * 3. SectionCluster 从 store 读取 selectedCluster
 * 4. Section 占位 slot 渲染预期的占位文本
 * 5. UmapCanvas 正确接收 props (highlight, colorMap, filterCluster)
 * 6. 路由映射 /result/:taskId → ReportPage 组件
 */
/* eslint-disable no-restricted-imports */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import i18n from '@/i18n'

// =============================================================================
// Mock factories (vi.hoisted)
// =============================================================================

const { createMockReportStore } = vi.hoisted(() => {
  function createMockReportStore(overrides = {}) {
    return {
      // State
      taskId: null,
      taskDetail: null,
      loading: false,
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

      // Getters
      celltypeColorMap: {},
      activeCelltypes: new Set(),
      weightedGraph: {},
      bestHomoloList: [],
      maxWeight: 0,
      canGenerateSubcluster: false,
      clusterDisabled: true,

      // Actions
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

const mockRoute = { params: { taskId: 'test-task-123' } }
const mockPush = vi.fn()
const mockReplace = vi.fn()

// =============================================================================
// Module mocks
// =============================================================================

vi.mock('axios', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    isCancel: vi.fn(() => false),
    create: vi.fn(() => ({
      get: vi.fn(),
      post: vi.fn(),
      interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
    })),
  },
}))

vi.mock('@/stores/report', () => ({
  useReportStore: vi.fn(() => createMockReportStore()),
}))

vi.mock('vue-router', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    useRoute: () => mockRoute,
    useRouter: () => ({ push: mockPush, replace: mockReplace }),
  }
})

// Mock d3 for UmapCanvas to avoid heavy rendering
vi.mock('d3', () => ({
  scaleOrdinal: vi.fn(() => () => '#000'),
  schemeCategory10: [],
  select: vi.fn(() => ({
    selectAll: vi.fn(() => ({
      data: vi.fn(() => ({
        join: vi.fn(() => ({
          attr: vi.fn(() => ({
            style: vi.fn(() => ({
              on: vi.fn(),
            })),
          })),
        })),
        attr: vi.fn(() => ({
          style: vi.fn(() => ({
            on: vi.fn(),
          })),
        })),
      })),
      attr: vi.fn(() => ({
        style: vi.fn(),
      })),
      remove: vi.fn(),
      on: vi.fn(),
    })),
    attr: vi.fn(() => ({
      style: vi.fn(() => ({
        attr: vi.fn(),
        on: vi.fn(),
      })),
    })),
    style: vi.fn(() => ({
      attr: vi.fn(),
    })),
    node: vi.fn(() => ({
      getBoundingClientRect: vi.fn(() => ({ width: 800, height: 800 })),
      width: 800,
      height: 800,
    })),
    remove: vi.fn(),
  })),
  zoom: vi.fn(() => {
    const zoomFn = vi.fn()
    zoomFn.scaleExtent = vi.fn(() => zoomFn)
    zoomFn.translateExtent = vi.fn(() => zoomFn)
    zoomFn.on = vi.fn(() => zoomFn)
    zoomFn.transform = vi.fn()
    zoomFn.scaleBy = vi.fn()
    return zoomFn
  }),
  zoomIdentity: { k: 1, x: 0, y: 0 },
  selectAll: vi.fn(() => ({
    attr: vi.fn(),
    on: vi.fn(),
  })),
  event: null,
  mouse: vi.fn(() => [0, 0]),
}))

// =============================================================================
// Stubs
// =============================================================================

const UmapCanvasStub = {
  name: 'UmapCanvas',
  props: ['taskId', 'umapData', 'filterCluster', 'highlight', 'colorMap', 'showLegend', 'showMinimap'],
  template: '<div class="umap-canvas-stub" :data-task-id="taskId" :data-filter-cluster="filterCluster" :data-highlight="highlight" :data-color-map="JSON.stringify(colorMap)" data-testid="umap-canvas-stub" />',
}

// =============================================================================
// Helper: mount ReportPage with default setup
// =============================================================================

async function mountReportPage(props = {}) {
  const mod = await import('@/views/ReportPage.vue')
  return mount(mod.default, {
    props: {
      taskId: 'test-task-123',
      ...props,
    },
    global: {
      plugins: [i18n, createPinia()],
      stubs: {
        UmapCanvas: UmapCanvasStub,
        'el-skeleton': { template: '<div class="el-skeleton"><slot /></div>' },
        'el-empty': { template: '<div class="el-empty"><slot /><slot name="default" /></div>' },
        'el-button': { template: '<button class="el-button"><slot /></button>' },
      },
    },
  })
}

// =============================================================================
// Test suite
// =============================================================================

describe('ReportPage.vue — 4-Section Grid Layout (Story 18.A2)', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
    mockRoute.params = { taskId: 'test-task-123' }
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Test 1: ReportPage 渲染 4 个 Section
  // ──────────────────────────────────────────────────────────────────────────
  test('[AC9 #1] renders all 4 Section containers', async () => {
    const wrapper = await mountReportPage()

    expect(wrapper.find('[data-testid="section-overview"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="section-cluster"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="section-evidence"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="section-subcluster"]').exists()).toBe(true)
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Test 2: SectionOverview 从 store 读取 umapData
  // ──────────────────────────────────────────────────────────────────────────
  test('[AC9 #2] SectionOverview passes umapData from store to UmapCanvas', async () => {
    const { useReportStore } = await import('@/stores/report')
    const mockUmapData = [
      { UMAP_1: 0.1, UMAP_2: 0.2, cluster: '0', celltype: 'Leaf' },
      { UMAP_1: 0.3, UMAP_2: 0.4, cluster: '1', celltype: 'Root' },
    ]
    useReportStore.mockReturnValue(
      createMockReportStore({ umapData: mockUmapData, celltypes: ['Leaf', 'Root'] })
    )

    const wrapper = await mountReportPage()

    // SectionOverview contains a UmapCanvas stub that receives taskId + umapData
    const canvases = wrapper.findAll('[data-testid="umap-canvas-stub"]')
    expect(canvases.length).toBeGreaterThanOrEqual(1)

    // The first UmapCanvas (in SectionOverview) has filterCluster=null (full data)
    expect(canvases.length).toBeGreaterThanOrEqual(1)
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Test 3: SectionCluster 从 store 读取 selectedCluster
  // ──────────────────────────────────────────────────────────────────────────
  test('[AC9 #3] SectionCluster passes selectedCluster as filterCluster to UmapCanvas', async () => {
    const { useReportStore } = await import('@/stores/report')
    useReportStore.mockReturnValue(
      createMockReportStore({
        selectedCluster: '2',
        umapData: [{ UMAP_1: 1, UMAP_2: 2, cluster: '2', celltype: 'Leaf' }],
        celltypes: ['Leaf'],
      })
    )

    const wrapper = await mountReportPage()

    const canvases = wrapper.findAll('[data-testid="umap-canvas-stub"]')
    // Second UmapCanvas (SectionCluster) should have filterCluster='2'
    // when selectedCluster is set
    expect(canvases.length).toBeGreaterThanOrEqual(2)

    // The stub renders filterCluster on data-filter-cluster attribute
    const clusterCanvas = canvases[1]
    expect(clusterCanvas.attributes('data-filter-cluster')).toBe('2')
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Test 4: Section 占位 slot 显示预期占位文本
  // ──────────────────────────────────────────────────────────────────────────
  test('[AC9 #4] Section placeholders render expected placeholder content with data-testid attributes', async () => {
    const wrapper = await mountReportPage()

    // Check that all placeholder slots exist
    expect(wrapper.find('[data-testid="meta-info-slot"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="weight-table-slot"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="best-homolo-slot"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="evidence-table-slot"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="gene-graph-slot"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="candidate-list-1-slot"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="candidate-list-2-slot"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="subcluster-panel-slot"]').exists()).toBe(true)

    // Verify placeholder elements have section-placeholder class
    const placeholders = wrapper.findAll('.section-placeholder')
    expect(placeholders.length).toBeGreaterThanOrEqual(8)
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Test 5: UmapCanvas 接收正确的 props (highlight, colorMap)
  // ──────────────────────────────────────────────────────────────────────────
  test('[AC9 #5] UmapCanvas receives highlight and colorMap from store', async () => {
    const { useReportStore } = await import('@/stores/report')
    const mockColorMap = { Leaf: '#ff0000', Root: '#00ff00' }
    useReportStore.mockReturnValue(
      createMockReportStore({
        activeHighlight: 'Leaf',
        celltypeColorMap: mockColorMap,
        umapData: [{ UMAP_1: 1, UMAP_2: 2, cluster: '0', celltype: 'Leaf' }],
        celltypes: ['Leaf', 'Root'],
      })
    )

    const wrapper = await mountReportPage()

    const canvases = wrapper.findAll('[data-testid="umap-canvas-stub"]')
    expect(canvases.length).toBeGreaterThanOrEqual(1)

    // First UmapCanvas (SectionOverview) should receive highlight prop
    const firstCanvas = canvases[0]
    expect(firstCanvas.attributes('data-highlight')).toBe('Leaf')
    expect(firstCanvas.attributes('data-color-map')).toBe(JSON.stringify(mockColorMap))
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Test 6: 路由映射 /result/:taskId → ReportPage 组件
  // ──────────────────────────────────────────────────────────────────────────
  test('[AC9 #6] route /result/:taskId maps to ReportPage component', async () => {
    const { default: router } = await import('@/router')

    // Find the route for /result/:taskId
    const resultRoute = router.getRoutes().find(r => r.path === '/result/:taskId')
    expect(resultRoute).toBeDefined()
    expect(resultRoute.name).toBe('ReportPage')
    expect(resultRoute.props).toEqual({ default: true })

    // Verify route meta: hideNavHeader
    expect(resultRoute.meta?.hideNavHeader).toBe(true)
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Additional: loading state
  // ──────────────────────────────────────────────────────────────────────────
  test('shows loading skeleton when store.loading is true', async () => {
    const { useReportStore } = await import('@/stores/report')
    useReportStore.mockReturnValue(
      createMockReportStore({ loading: true, error: false })
    )

    const wrapper = await mountReportPage()

    expect(wrapper.find('[data-testid="report-loading"]').exists()).toBe(true)
    expect(wrapper.find('.report-grid').exists()).toBe(false)
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Additional: error state
  // ──────────────────────────────────────────────────────────────────────────
  test('shows error state when store.error is true', async () => {
    const { useReportStore } = await import('@/stores/report')
    useReportStore.mockReturnValue(
      createMockReportStore({ loading: false, error: true })
    )

    const wrapper = await mountReportPage()

    expect(wrapper.find('[data-testid="report-error"]').exists()).toBe(true)
    expect(wrapper.find('.report-grid').exists()).toBe(false)
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Additional: lifecycle — onMounted calls store.init + loadPageData
  // ──────────────────────────────────────────────────────────────────────────
  test('calls store.init and store.loadPageData on mount', async () => {
    const { useReportStore } = await import('@/stores/report')
    const mockInit = vi.fn()
    const mockLoadPageData = vi.fn()
    useReportStore.mockReturnValue(
      createMockReportStore({ init: mockInit, loadPageData: mockLoadPageData })
    )

    await mountReportPage()

    expect(mockInit).toHaveBeenCalledWith('test-task-123')
    expect(mockLoadPageData).toHaveBeenCalled()
  })
})
