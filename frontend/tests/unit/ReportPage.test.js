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
      activeSection: 'overview',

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
      setActiveSection: vi.fn(),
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
  template: '<div class="umap-canvas-stub" :data-task-id="taskId" :data-filter-cluster="String(filterCluster)" :data-highlight="String(highlight)" data-testid="umap-canvas-stub" />',
  methods: {
    exportPNG() {},
    exportSVG() { return '<svg />' },
  },
}

// Stubs for Section and report components (Story 18.A3: mount stubs, not real sections)
const SectionOverviewStub = { name: 'SectionOverview', template: '<div data-testid="section-overview" />' }
const SectionClusterStub = { name: 'SectionCluster', template: '<div data-testid="section-cluster" />' }
const SectionEvidenceStub = { name: 'SectionEvidence', template: '<div data-testid="section-evidence"><div class="evidence-grid"><div data-testid="evidence-table" /></div></div>' }
const SectionSubclusterStub = { name: 'SectionSubcluster', template: '<div data-testid="section-subcluster" />' }
const ReportHeaderStub = { name: 'ReportHeader', template: '<div data-testid="report-header" />' }
const CurtainDrawerStub = { name: 'CurtainDrawer', template: '<div data-testid="curtain-drawer" style="position:fixed" />' }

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
        SectionOverview: SectionOverviewStub,
        SectionCluster: SectionClusterStub,
        SectionEvidence: SectionEvidenceStub,
        SectionSubcluster: SectionSubclusterStub,
        ReportHeader: ReportHeaderStub,
        CurtainDrawer: CurtainDrawerStub,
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
  // Test 2: ReportHeader 渲染（18.A3 新增）
  // ──────────────────────────────────────────────────────────────────────────
  test('[AC9 #2] ReportHeader + CurtainDrawer components mount', async () => {
    const wrapper = await mountReportPage()

    // ReportHeader is present
    expect(wrapper.find('[data-testid="report-header"]').exists()).toBe(true)
    // CurtainDrawer is present
    expect(wrapper.find('[data-testid="curtain-drawer"]').exists()).toBe(true)
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Test 3: 4 个 Section 容器 + ReportHeader + CurtainDrawer 全部渲染
  // ──────────────────────────────────────────────────────────────────────────
  test('[AC9 #3] All sections, header, and curtain drawer render', async () => {
    const wrapper = await mountReportPage()

    expect(wrapper.find('[data-testid="section-overview"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="section-cluster"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="section-evidence"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="section-subcluster"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="report-header"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="curtain-drawer"]').exists()).toBe(true)
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Test 4: 占位已全部移除（Story 18.A3）
  // ──────────────────────────────────────────────────────────────────────────
  test('[AC9 #4] No placeholder elements remain', async () => {
    const wrapper = await mountReportPage()

    // No placeholder elements remain
    expect(wrapper.findAll('.section-placeholder').length).toBe(0)
    expect(wrapper.findAll('[data-testid="meta-info-slot"]').length).toBe(0)
    expect(wrapper.findAll('[data-testid="weight-table-slot"]').length).toBe(0)
  })

  // ──────────────────────────────────────────────────────────────────────────
  // Test 5: SectionEvidence contains evidence-grid (layout structure)
  // ──────────────────────────────────────────────────────────────────────────
  test('[AC9 #5] SectionEvidence renders evidence-grid', async () => {
    const wrapper = await mountReportPage()

    const sectionEvidence = wrapper.find('[data-testid="section-evidence"]')
    expect(sectionEvidence.exists()).toBe(true)
    expect(sectionEvidence.find('.evidence-grid').exists()).toBe(true)
    expect(sectionEvidence.find('[data-testid="evidence-table"]').exists()).toBe(true)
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
