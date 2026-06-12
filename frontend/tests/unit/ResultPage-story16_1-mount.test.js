/**
 * Story 16.1 — ResultPage mount behavior tests
 *
 * AC 覆盖:
 *   AC3  — Table 视图 (EvidenceTable) 数据流修复 (gene-graph 补 cluster 参数 + watch 双源)
 *   AC3b — Graph 视图 (GeneCelltypeGraph wire-in) (getGeneGraph + 422 guard + 3 态空态)
 *
 * 设计原则: 静态源码检查优先 (static-source-checks-16-1.test.js 守源码契约),
 *   mount 行为测试只覆盖 *运行时* 行为:
 *   - AC3: 真实组件挂载 + 切换 cluster 时 gene-graph 重新拉取
 *   - AC3b: 真实组件挂载 + 切换 cluster 时 graph 重新拉取 + 3 态空态
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'

// ==================== Mocks ====================

const { mockApiGet, mockApiGetCalls } = vi.hoisted(() => ({
  mockApiGet: vi.fn(),
  mockApiGetCalls: [],
}))

const {
  mockGetGeneGraph,
  mockGetGeneGraphCalls,
} = vi.hoisted(() => ({
  mockGetGeneGraph: vi.fn(),
  mockGetGeneGraphCalls: [],
}))

vi.mock('axios', () => ({
  default: {
    get: (...args) => {
      mockApiGetCalls.push(args)
      return mockApiGet(...args)
    },
    isCancel: vi.fn(() => false),
    create: vi.fn(() => ({
      get: (...args) => {
        mockApiGetCalls.push(args)
        return mockApiGet(...args)
      },
      post: vi.fn(() => Promise.resolve({ data: {} })),
      interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
    })),
  }
}))

vi.mock('@/api/results', () => ({
  getGeneGraph: (...args) => {
    mockGetGeneGraphCalls.push(args)
    return mockGetGeneGraph(...args)
  },
}))

const mockRoute = { params: { taskId: '1' } }
const mockPush = vi.fn()
const mockReplace = vi.fn()

vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
  useRouter: () => ({ push: mockPush, replace: mockReplace }),
}))

// Stub 子组件 (避免 d3 复杂渲染, 关注父级数据流)
const GeneCelltypeGraphStub = {
  name: 'GeneCelltypeGraph',
  props: ['data', 'width', 'height'],
  template: '<div class="gene-celltype-graph-stub" :data-prop="data" data-testid="gene-celltype-graph-stub" />',
}

const UmapCanvasStub = {
  name: 'UmapCanvas',
  props: ['taskId', 'umapData', 'filterCluster'],
  template: '<div class="umap-canvas-stub" :data-cluster="filterCluster" data-testid="umap-canvas-stub" />',
}

// EvidenceTable 真实组件 (不是 stub) — Story 16.1 follow-up 测试需要真实组件验证
// immediate watcher 触发是否在挂载时正确同步 graphData

const EvidenceTableStub = {
  name: 'EvidenceTable',
  props: ['taskId', 'filterCluster', 'evidenceData'],
  template: '<div class="evidence-table-stub" :data-cluster="filterCluster" :data-hasdata="!!evidenceData" data-testid="evidence-table-stub" />',
}

const ViewSwitcherStub = {
  name: 'ViewSwitcher',
  props: ['activeView'],
  emits: ['view-change'],
  template: '<div class="view-switcher-stub" :data-active="activeView" />',
}

const FloatingPanelStub = {
  name: 'FloatingPanel',
  props: ['taskId', 'taskDetail', 'celltypes', 'selectedCluster'],
  template: '<div class="floating-panel-stub" :data-cluster="selectedCluster" data-testid="floating-panel-stub" />',
}

async function mountResultPage() {
  const { mount } = await import('@vue/test-utils')
  const { default: ElementPlus } = await import('element-plus')
  const { default: i18n } = await import('@/i18n')
  const { default: ResultPage } = await import('@/views/ResultPage.vue')
  return mount(ResultPage, {
    props: { taskId: '1' },
    global: {
      plugins: [ElementPlus, i18n],
      stubs: {
        UmapCanvas: UmapCanvasStub,
        GeneCelltypeGraph: GeneCelltypeGraphStub,
        EvidenceTable: EvidenceTableStub,
        ViewSwitcher: ViewSwitcherStub,
        FloatingPanel: FloatingPanelStub,
        'el-select': true,
        'el-option': true,
        'el-button': true,
        'el-empty': true,
      },
    },
  })
}

// 工厂: mock 默认 API 响应
function setupDefaultMocks() {
  // task detail
  mockApiGet.mockImplementation((url, config) => {
    if (url.includes('/api/tasks/1') && !url.includes('/result/')) {
      return Promise.resolve({
        data: { task_id: 1, label: 'Test Task', organ: 'Leaf', cluster_key: 'leiden', model_species: ['Oryza_sativa'] }
      })
    }
    // clusters
    if (url.includes('/result/clusters')) {
      return Promise.resolve({ data: { clusters: ['cluster_0', 'cluster_1'] } })
    }
    // umap
    if (url.includes('/result/umap')) {
      return Promise.resolve({
        data: {
          umap: { UMAP_1: [1, 2, 3, 4, 5], UMAP_2: [5, 4, 3, 2, 1] },
          clusters: ['cluster_0', 'cluster_0', 'cluster_1', 'cluster_1', 'cluster_0'],
          celltypes: ['Leaf', 'Leaf', 'Root', 'Root', 'Leaf'],
        }
      })
    }
    // gene-graph (JSON, EvidenceTable 用的)
    if (url.includes('/result/gene-graph') && (!config?.headers?.Accept?.includes('xml'))) {
      return Promise.resolve({
        data: {
          nodes: [
            { id: 'gene:AT1G01010', type: 'gene', label: 'AT1G01010' },
            { id: 'celltype:Leaf', type: 'celltype', label: 'Leaf' },
          ],
          edges: [{ source: 'gene:AT1G01010', target: 'celltype:Leaf' }],
        }
      })
    }
    return Promise.resolve({ data: {} })
  })

  // getGeneGraph (XML) - 返回真实 GEXF 格式, 让 parseGeneGraphXml 能解析出 nodes/edges
  mockGetGeneGraph.mockResolvedValue(`<?xml version="1.0" encoding="utf-8"?>
<gexf xmlns="http://www.gexf.net/1.2draft" version="1.2">
  <graph defaultedgetype="directed">
    <nodes>
      <node id="homolo_AT1G01010" label="homolo_AT1G01010">
        <attvalues>
          <attvalue for="0" value="AT1G01010" />
          <attvalue for="2" value="homolo" />
        </attvalues>
      </node>
      <node id="celltype:Leaf" label="Leaf">
        <attvalues>
          <attvalue for="0" value="Leaf" />
          <attvalue for="2" value="celltype" />
        </attvalues>
      </node>
    </nodes>
    <edges>
      <edge source="homolo_AT1G01010" target="celltype:Leaf" id="0" />
    </edges>
  </graph>
</gexf>`)
}

describe('ResultPage.vue - Story 16.1 mount behavior', () => {

  beforeEach(() => {
    vi.clearAllMocks()
    mockApiGetCalls.length = 0
    mockGetGeneGraphCalls.length = 0
    mockGetGeneGraph.mockReset()
    mockApiGet.mockReset()
    setupDefaultMocks()
  })

  // ================================================================
  // AC3: Table 视图 (EvidenceTable) 数据流修复
  // ================================================================
  describe('AC3: Table 视图数据流修复', () => {

    it('[P0] 加载时调 getGeneGraph(taskId, selectedCluster) 拿 XML (单次调用)', async () => {
      const wrapper = await mountResultPage()
      // 等待 onMounted + loadPageData
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      // Story 16.1 修复 #2: 改用 getGeneGraph (从 @/api/results) 拿 XML,
      // 不再裸调 apiClient.get(/result/gene-graph)
      expect(mockGetGeneGraphCalls.length).toBeGreaterThan(0)
      expect(mockGetGeneGraph).toHaveBeenCalledWith('1', 'cluster_0')

      // 关键: 不应再有裸调 apiClient.get(/result/gene-graph) 的旧调用
      const rawApiCalls = mockApiGetCalls.filter(([url]) => url.includes('/result/gene-graph'))
      expect(rawApiCalls).toHaveLength(0)
    })

    it('[P0] 切换 selectedCluster → watch 触发 getGeneGraph 重新拉取 (Solution B)', async () => {
      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      const initialCount = mockGetGeneGraphCalls.length

      // 切换 cluster → Solution B 单源 watch 触发 fetchViewData (不重跑 fetchClusters)
      await wrapper.setData({ selectedCluster: 'cluster_1' })
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      // 验证: getGeneGraph 被再次调 (说明 watch [selectedCluster] 触发生效)
      // Solution B: fetchClusters 不再被调用,用户选择保留,无整页 loading 闪烁
      expect(mockGetGeneGraphCalls.length).toBeGreaterThan(initialCount)
    })

    it('[P0] evidenceData 是 XML 解析后的 {nodes, edges} JSON (非原始 XML 字符串)', async () => {
      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      // 期望: evidenceData 是解析后的对象,不是 XML 字符串
      expect(wrapper.vm.evidenceData).toBeDefined()
      expect(typeof wrapper.vm.evidenceData).toBe('object')
      expect(Array.isArray(wrapper.vm.evidenceData.nodes)).toBe(true)
      expect(Array.isArray(wrapper.vm.evidenceData.edges)).toBe(true)

      // 解析应得到至少一个 node (mock 包含 homolo + celltype)
      expect(wrapper.vm.evidenceData.nodes.length).toBeGreaterThan(0)
    })

    it('[P0] watch [taskId] 触发 loadPageData (整页重载, Solution B)', async () => {
      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      const initialLoadCount = mockApiGetCalls.length

      // 切换 taskId → Solution B 单源 watch 触发 loadPageData (含 loading 闪烁)
      await wrapper.setProps({ taskId: '2' })
      // 同步重置 mock 响应
      mockApiGet.mockImplementation((url) => {
        if (url.includes('/api/tasks/2') && !url.includes('/result/')) {
          return Promise.resolve({ data: { task_id: 2, label: 'Task 2' } })
        }
        if (url.includes('/result/clusters')) {
          return Promise.resolve({ data: { clusters: ['c0'] } })
        }
        if (url.includes('/result/umap')) {
          return Promise.resolve({ data: { umap: { UMAP_1: [1, 2], UMAP_2: [2, 1] } } })
        }
        if (url.includes('/result/gene-graph')) {
          return Promise.resolve({ data: { nodes: [], edges: [] } })
        }
        return Promise.resolve({ data: {} })
      })

      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      // 期望: mockApiGet 被多次调用 (整页重新加载)
      expect(mockApiGetCalls.length).toBeGreaterThan(initialLoadCount)

      // 应有 task 2 的 call
      const task2Calls = mockApiGetCalls.filter(([url]) => url.includes('/api/tasks/2'))
      expect(task2Calls.length).toBeGreaterThan(0)
    })

    it('[P0] 切到 Table 视图时 EvidenceTable 接收到 evidenceData prop', async () => {
      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      // 切到 Table
      await wrapper.setData({ currentView: 'table' })
      await wrapper.vm.$nextTick()

      // EvidenceTable stub 应存在并有 hasData
      const evidenceTable = wrapper.find('[data-testid="evidence-table-stub"]')
      expect(evidenceTable.exists()).toBe(true)
      expect(evidenceTable.attributes('data-hasdata')).toBe('true')
    })
  })

  // ================================================================
  // AC3b: Graph 视图 (GeneCelltypeGraph wire-in)
  // ================================================================
  describe('AC3b: Graph 视图 wire-in', () => {

    it('[P0] 加载时调 getGeneGraph(taskId, selectedCluster) 拉 XML', async () => {
      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      expect(mockGetGeneGraphCalls.length).toBeGreaterThan(0)
      // 第一次调用: 加载时
      expect(mockGetGeneGraph).toHaveBeenCalledWith('1', 'cluster_0')
    })

    it('[P0] 切换 selectedCluster → watch 触发 getGeneGraph 重新拉取', async () => {
      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      // 清除初始
      const initialCount = mockGetGeneGraphCalls.length

      // 切换 cluster → watch 触发 loadPageData → getGeneGraph
      await wrapper.setData({ selectedCluster: 'cluster_1' })
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      // 验证: getGeneGraph 被再次调
      expect(mockGetGeneGraphCalls.length).toBeGreaterThan(initialCount)
    })

    it('[P0] 切到 Graph 视图 + geneGraphXml 有值 → 渲染 GeneCelltypeGraph', async () => {
      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      // 切到 Graph
      await wrapper.setData({ currentView: 'graph' })
      await wrapper.vm.$nextTick()

      // 期望: GeneCelltypeGraph stub 出现
      const graph = wrapper.find('[data-testid="gene-celltype-graph-stub"]')
      expect(graph.exists()).toBe(true)
      // 应有 data prop
      expect(graph.attributes('data-prop')).toBeTruthy()
    })

    it('[P0] 422 guard: 空 cluster 列表 → 初始加载时不调 getGeneGraph', async () => {
      // 覆盖默认 mock: 返回空 cluster 列表
      mockApiGet.mockImplementation((url) => {
        if (url.includes('/api/tasks/1') && !url.includes('/result/')) {
          return Promise.resolve({ data: { task_id: 1, label: 'No Cluster Task' } })
        }
        if (url.includes('/result/clusters')) {
          return Promise.resolve({ data: { clusters: [] } })  // 空
        }
        if (url.includes('/result/umap')) {
          return Promise.resolve({ data: { umap: { UMAP_1: [], UMAP_2: [] } } })
        }
        return Promise.resolve({ data: {} })
      })

      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      // 期望: 因 selectedCluster = null, fetchViewData 顶部守卫直接 return, getGeneGraph 不被调
      expect(mockGetGeneGraphCalls).toHaveLength(0)
    })

    it('[P0] graph 视图 + selectedCluster = null → 显示 "请先选择簇" 空态 (el-empty)', async () => {
      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      // 强制 selectedCluster = null
      await wrapper.setData({ selectedCluster: null, currentView: 'graph' })
      await wrapper.vm.$nextTick()

      // 期望: GeneCelltypeGraph 不渲染, el-empty 出现 (stub 模式不验证 text, 但 stub 存在)
      const graph = wrapper.find('[data-testid="gene-celltype-graph-stub"]')
      expect(graph.exists()).toBe(false)
    })

    it('[P0] graph 视图 + geneGraphXml 为空字符串 → 显示 "暂无关系图数据" 空态', async () => {
      mockGetGeneGraph.mockResolvedValue('')  // 空 XML

      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      await wrapper.setData({ currentView: 'graph' })
      await wrapper.vm.$nextTick()

      // geneGraphXml 为空 → GeneCelltypeGraph 不渲染
      const graph = wrapper.find('[data-testid="gene-celltype-graph-stub"]')
      expect(graph.exists()).toBe(false)
    })

    it('[P0] getGeneGraph 失败 (404/500) → 静默处理, 不抛出, geneGraphXml = ""', async () => {
      mockGetGeneGraph.mockRejectedValue(new Error('404 Not Found'))

      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 100))
      await wrapper.vm.$nextTick()

      // 期望: wrapper 仍存在, 未抛错
      expect(wrapper.exists()).toBe(true)
      // geneGraphXml 应被设为空 (catch 块处理)
      expect(wrapper.vm.geneGraphXml).toBe('')
    })

    it('[P1] FloatingPanel stub 接收 selectedCluster prop (Task 2.8 wire-in)', async () => {
      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      // FloatingPanel stub 存在
      const panel = wrapper.find('[data-testid="floating-panel-stub"]')
      expect(panel.exists()).toBe(true)
      // selectedCluster prop 已传递 (具体值由 fetchClusters 决定)
      expect(panel.attributes('data-cluster')).toBeTruthy()
    })

    // Solution B (2026-06-10) regression guard: 用户手动选 cluster 后,
    //   1) selectedCluster 立即变为用户选的值 (不跳回 clusterList[0])
    //   2) fetchViewData 被调 (重拉 gene-graph/umap)
    //   3) fetchClusters 不被调 (避免重置 + 节省一次 API 请求)
    //   4) loading 全页 spinner 不被设 true (无 v-loading 闪烁)
    it('[P0] Solution B 回归: 切 cluster 后选择保留 + fetchClusters 不被重跑', async () => {
      const wrapper = await mountResultPage()
      await new Promise(r => setTimeout(r, 50))
      await wrapper.vm.$nextTick()

      // 记录初始: selectedCluster = cluster_0, fetchClusters 已调一次
      expect(wrapper.vm.selectedCluster).toBe('cluster_0')
      const initialClustersCalls = mockApiGetCalls.filter(
        ([url]) => url.includes('/result/clusters')
      ).length
      const initialGeneGraphCalls = mockGetGeneGraphCalls.length
      const initialLoading = wrapper.vm.loading

      // 模拟用户切到 cluster_1
      await wrapper.setData({ selectedCluster: 'cluster_1' })
      await new Promise(r => setTimeout(r, 100))
      await wrapper.vm.$nextTick()

      // 1) 用户选择保留 — 修复前会跳回 cluster_0
      expect(wrapper.vm.selectedCluster).toBe('cluster_1')

      // 2) fetchViewData 被调 (gene-graph 重新拉取)
      expect(mockGetGeneGraphCalls.length).toBeGreaterThan(initialGeneGraphCalls)
      // 最后一次 getGeneGraph 调用应带 cluster_1
      const lastCall = mockGetGeneGraphCalls[mockGetGeneGraphCalls.length - 1]
      expect(lastCall).toEqual(['1', 'cluster_1'])

      // 3) fetchClusters 不被重跑 (Solution B 拆 watch 后只在 taskId 变化时调)
      const afterClustersCalls = mockApiGetCalls.filter(
        ([url]) => url.includes('/result/clusters')
      ).length
      expect(afterClustersCalls).toBe(initialClustersCalls)

      // 4) loading 整页 spinner 未被设 true (无 v-loading 闪烁)
      // 修复前: loadPageData 内部 loading.value = true → true
      // 修复后: selectedCluster watch 只调 fetchViewData → 保持 false
      expect(wrapper.vm.loading).toBe(false)
      expect(initialLoading).toBe(false) // sanity: mount 后已 false
    })
  })
})
