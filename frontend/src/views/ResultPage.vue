<template>
  <div
    class="result-page"
    data-testid="result-page"
  >
    <div
      v-if="loading"
      v-loading="loading"
      class="result-page-loading"
    >
      <span>{{ t('result.loading') }}</span>
    </div>

    <div
      v-else-if="error"
      class="result-page-error"
    >
      <el-empty :description="t('result.notFound')">
        <el-button
          type="primary"
          @click="router.push('/try')"
        >
          {{ t('result.backHome') }}
        </el-button>
      </el-empty>
    </div>

    <template v-else>
      <!-- Navigation Bar -->
      <div class="result-navbar">
        <div class="navbar-left">
          <el-button
            data-testid="navbar-back-btn"
            size="small"
            @click="goBack"
          >
            {{ t('result.backToList') }}
          </el-button>
        </div>
        <div class="navbar-center">
          <span class="navbar-title">{{ t('result.navbarTitlePrefix') }}{{ taskDetail?.label || '' }}</span>
        </div>
        <div class="navbar-right">
          <span class="cluster-label">{{ t('result.clusterLabel') }}</span>
          <el-select
            v-model="selectedCluster"
            :loading="loadingClusters"
            :disabled="clusterDisabled"
            :placeholder="clusterPlaceholder"
            data-testid="cluster-selector"
            size="small"
            style="width: 160px"
          >
            <el-option
              v-for="c in clusters"
              :key="c"
              :label="c"
              :value="c"
            />
          </el-select>
          <el-button
            data-testid="download-btn"
            size="small"
            type="primary"
            @click="handleDownload"
          >
            {{ t('result.downloadZip') }}
          </el-button>
        </div>
      </div>

      <!-- Main Display Area -->
      <div class="result-main">
        <transition
          name="fade"
          mode="out-in"
        >
          <UmapCanvas
            v-if="currentView === 'umap'"
            key="umap"
            :task-id="taskId"
            :umap-data="umapData"
            :filter-cluster="selectedCluster"
            :highlight="activeHighlight"
            :color-map="celltypeColorMap"
            :show-legend="false"
            class="view-pane"
            @update:highlight="activeHighlight = $event"
          />
          <div
            v-else-if="currentView === 'graph'"
            key="graph"
            class="view-pane"
          >
            <GeneCelltypeGraph
              v-if="geneGraphXml"
              :data="geneGraphXml"
              :show-all-upstream="graphUpstreamCelltype"
              :highlight-path="highlightPath"
              @node-click="handleGraphNodeClick"
            />
            <el-empty
              v-else-if="!selectedCluster"
              :description="t('result.graphEmptySelectCluster')"
            />
            <el-empty
              v-else
              :description="t('result.graphEmptyNoData')"
            />
          </div>
          <div
            v-else-if="currentView === 'table'"
            key="table"
            class="view-pane"
          >
            <EvidenceTable
              v-if="currentView === 'table'"
              :task-id="taskId"
              :filter-cluster="selectedCluster"
              :evidence-data="evidenceData"
              :graph-upstream="graphUpstreamCelltype"
              :highlight-path="highlightPath"
              @celltype-click="handleCelltypeClick"
            />
          </div>
        </transition>

        <ViewSwitcher
          :active-view="currentView"
          @view-change="currentView = $event"
        />

        <FloatingPanel
          :task-id="taskId"
          :task-detail="taskDetail"
          :celltypes="celltypes"
          :active-celltypes="activeCelltypes"
          :selected-cluster="selectedCluster"
          :highlight="activeHighlight"
          :graph-upstream="graphUpstreamCelltype"
          :best-homolo-list="bestHomoloList"
          :highlight-path="highlightPath"
          :color-map="celltypeColorMap"
          @highlight-change="handleHighlightChange"
          @graph-expand-change="handleGraphExpandChange"
          @highlight-path-change="handleHighlightPathChange"
          @refine-saved="handleRefineSaved"
        />
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import * as d3 from 'd3'
import { apiClient } from '@/api/tasks'
import UmapCanvas from '@/components/result/UmapCanvas.vue'
import EvidenceTable from '@/components/result/EvidenceTable.vue'
import FloatingPanel from '@/components/result/FloatingPanel.vue'
import ViewSwitcher from '@/components/common/ViewSwitcher.vue'
import GeneCelltypeGraph from '@/components/GeneCelltypeGraph.vue'
import { getGeneGraph } from '@/api/results'
import { parseGeneGraphXml } from '@/utils/parse-gene-graph-xml.js'
import { parseWeightedGraph, computeBestHomolo } from '@/utils/compute-best-homolo.js'

const props = defineProps({
  taskId: {
    type: String,
    required: true,
  },
})

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const taskDetail = ref(null)
const loading = ref(true)
const error = ref(false)

// Cluster selector state
const clusters = ref([])
const selectedCluster = ref(null)
const loadingClusters = ref(false)
const clusterError = ref(null)

// View switching
const currentView = ref('umap')

// Celltypes from UMAP data (for floating panel legend)
const celltypes = ref([])

// Celltypes present in the currently selected cluster
const activeCelltypes = computed(() => {
  if (!selectedCluster.value || umapData.value.length === 0) return new Set(celltypes.value)
  const s = new Set()
  umapData.value.forEach(p => {
    if (String(p.cluster) === String(selectedCluster.value) && p.celltype) s.add(p.celltype)
  })
  return s
})

// Shared color map: celltype → color. Single source of truth for both
// UmapCanvas and FloatingPanel so they always use the same palette.
const celltypeColorMap = computed(() => {
  const scale = d3.scaleOrdinal(d3.schemeCategory10)
  const map = {}
  celltypes.value.forEach(ct => { map[ct] = scale(ct) })
  return map
})

// Single source of truth for legend highlight, shared by UmapCanvas (canvas legend)
// and FloatingPanel (panel legend). Either can drive it; both reflect it.
const activeHighlight = ref(null)

// UMAP and Evidence data (fetched once at parent level to avoid redundant fetches on view switch)
const umapData = ref([])
const evidenceData = ref(null)
const geneGraphXml = ref('')

// Graph view: which celltype's upstream paths (homolo/gene) are expanded.
// Drives GeneCelltypeGraph's :show-all-upstream. Null = default State1 (celltype-only).
const graphUpstreamCelltype = ref(null)

// Graph view State3: which gene→homolo→celltype path is highlighted (rest dim).
// Single source of truth, mirrors graphUpstreamCelltype. Set by FloatingPanel's
// best-homolo row click; cleared whenever the expanded celltype changes (watch below).
const highlightPath = ref(null)

// Best-homolo list for the currently-expanded celltype, computed from the full
// gene-graph XML (relation_confidence per homolo→celltype edge). Drives the
// FloatingPanel "基因 → 最佳同源" section. Parse is memoized separately so it only
// re-runs when the XML changes, not on every celltype switch. Empty until a
// celltype is expanded.
const weightedGraph = computed(() => parseWeightedGraph(geneGraphXml.value))
const bestHomoloList = computed(() =>
  graphUpstreamCelltype.value
    ? computeBestHomolo(weightedGraph.value, graphUpstreamCelltype.value)
    : []
)

// Switching/collapsing the expanded celltype invalidates any path highlight (it
// references the old celltype). Covers weight-row toggle, graph node click, and
// cluster reset (which nulls graphUpstreamCelltype). A best-homolo row click sets
// highlightPath WITHOUT changing graphUpstreamCelltype, so this never clobbers it.
watch(graphUpstreamCelltype, () => {
  highlightPath.value = null
})

function goBack() {
  router.replace({ path: '/try', query: { selectTask: props.taskId } })
}

function handleDownload() {
  const a = document.createElement('a')
  a.href = `/api/tasks/${props.taskId}/download/xener-result`
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  a.click()
}

// Table view celltype node click → SAME single source of truth as graph node clicks
// and weight-table rows. Toggle: same celltype collapses, a different one switches.
// (Was a no-op stub before; the Table view shared none of the graph's interaction.)
function handleCelltypeClick(celltype) {
  if (!celltype) return
  graphUpstreamCelltype.value = graphUpstreamCelltype.value === celltype ? null : celltype
}

// Graph view: clicking a celltype node toggles its upstream expansion.
// Same celltype → collapse (back to State1); a different one → switch.
// Non-celltype nodes (gene/homolo) are ignored so they don't collapse the view.
function handleGraphNodeClick(node) {
  if (!node || node.type !== 'celltype') return
  const name = node.name
  graphUpstreamCelltype.value = graphUpstreamCelltype.value === name ? null : name
}

// FloatingPanel weight-table row click → same single source of truth as graph
// node clicks. Toggle: same celltype collapses, a different one switches.
function handleGraphExpandChange(celltype) {
  if (!celltype) return
  graphUpstreamCelltype.value = graphUpstreamCelltype.value === celltype ? null : celltype
}

// FloatingPanel best-homolo row click → graph State3 path highlight (single source
// of truth here, mirrors handleGraphExpandChange). The celltype is the currently
// expanded one; toggle: clicking the already-active gene+homolo row clears it.
function handleHighlightPathChange({ gene, homolo }) {
  const celltype = graphUpstreamCelltype.value
  if (!celltype || !gene || !homolo) return
  const p = highlightPath.value
  highlightPath.value =
    p && p.gene === gene && p.homolo === homolo && p.celltype === celltype
      ? null
      : { gene, homolo, celltype }
}

async function handleRefineSaved() {
  // 细分结果已保存到全局注释 — 刷新主 UMAP 数据（保持当前 selectedCluster 不变）
  // graph 展开态失效（旧簇的展开态细胞类型在新注释中可能不存在）
  graphUpstreamCelltype.value = null
  try {
    await fetchViewData()
  } catch (e) {
    console.error('Failed to refresh UMAP after save:', e)
  }
}

function handleHighlightChange(celltype) {
  // FloatingPanel legend → single source of truth → flows into UmapCanvas via :highlight
  activeHighlight.value = celltype || null
}

// Cluster selector state machine
const clusterDisabled = computed(() => {
  return loadingClusters.value || !!clusterError.value || !clusters.value || clusters.value.length === 0
})

const clusterPlaceholder = computed(() => {
  if (loadingClusters.value) return t('result.clusterLoading')
  if (clusterError.value) return t('result.clusterLoadFailed')
  if (!clusters.value || clusters.value.length === 0) return t('result.clusterEmpty')
  return t('result.clusterPlaceholder')
})

async function fetchTaskDetail() {
  try {
    const res = await apiClient.get(`/api/tasks/${props.taskId}`)
    taskDetail.value = res.data
  } catch (err) {
    console.error('Failed to load task detail:', err)
    error.value = true
  }
}

async function fetchClusters() {
  loadingClusters.value = true
  clusterError.value = null
  try {
    const res = await apiClient.get(`/api/tasks/${props.taskId}/result/clusters`)
    const clusterList = res.data?.clusters || []
    // Sort a copy to avoid mutating the API response array.
    const sorted = [...clusterList]
    // Sort cluster labels as integers for intuitive display order
    // (e.g., ["1","2","3","10","11"] instead of ["1","10","11","2","3"]).
    // Non-numeric labels sort to the end alphabetically.
    sorted.sort((a, b) => {
      const nA = Number(a), nB = Number(b)
      if (!isNaN(nA) && !isNaN(nB)) return nA - nB
      if (!isNaN(nA)) return -1
      if (!isNaN(nB)) return 1
      return a.localeCompare(b)
    })
    clusters.value = sorted
    // Solution B (defense-in-depth): only override selectedCluster if it is unset
    // or no longer in the fetched list. This preserves user's manual cluster
    // selection across watch re-triggers (e.g. taskId change) and prevents the
    // pre-16.1 "user picks c1 → silently snaps back to c0" regression.
    if (clusterList.length > 0) {
      if (!selectedCluster.value || !clusterList.includes(selectedCluster.value)) {
        selectedCluster.value = clusterList[0]
      }
    }
  } catch (err) {
    console.error('Failed to load clusters:', err)
    clusterError.value = t('result.clusterLoadFailed')
    clusters.value = []
    selectedCluster.value = null
  } finally {
    loadingClusters.value = false
  }
}

async function fetchViewData() {
  // Guard: no cluster selected → skip cluster-dependent fetches
  if (!selectedCluster.value) return

  // Fetch UMAP data once (for both UmapCanvas and FloatingPanel)
  try {
    const res = await apiClient.get(`/api/tasks/${props.taskId}/result/umap`)
    const data = res.data
    // Preprocess into points format for UmapCanvas
    if (data?.umap?.UMAP_1 && data?.umap?.UMAP_2) {
      const len = data.umap.UMAP_1.length
      if (data.umap.UMAP_2.length === len) {
        umapData.value = data.umap.UMAP_1.map((_, i) => ({
          UMAP_1: data.umap.UMAP_1[i],
          UMAP_2: data.umap.UMAP_2[i],
          cluster: data.clusters?.[i] ?? '',
          celltype: data.celltypes?.[i] ?? '',
        }))
      }
    }
    // Extract celltypes for floating panel legend
    if (data?.celltypes) {
      celltypes.value = [...new Set(data.celltypes.filter(Boolean))]
    }
  } catch (err) {
    console.error('Failed to load UMAP data:', err)
  }

  // Fetch gene graph XML (single call, used for BOTH EvidenceTable + GeneCelltypeGraph)
  // Story 16.1: 后端 /result/gene-graph 端点只返回 XML,EvidenceTable 契约需要 {nodes, edges} JSON
  // 改用单次 getGeneGraph 拿 XML,然后:
  //   - 解析 XML → evidenceData (JSON 形态) 给 EvidenceTable
  //   - 原始 XML → geneGraphXml 给 GeneCelltypeGraph
  // 这样避免重复请求 + 修复 Table 视图永远空态的 bug
  try {
    const xml = await getGeneGraph(props.taskId, selectedCluster.value)
    geneGraphXml.value = xml
    evidenceData.value = parseGeneGraphXml(xml)
  } catch (err) {
    // 404 / 422 → empty data → 组件内部空态兜底
    console.error('Failed to load gene graph XML:', err)
    geneGraphXml.value = ''
    evidenceData.value = { nodes: [], edges: [] }
  }
}

async function loadPageData() {
  await Promise.all([fetchTaskDetail(), fetchClusters(), fetchViewData()])
  loading.value = false
}

onMounted(loadPageData)

// Solution B (Kip 手动验证反馈, 2026-06-10):
//   旧实现单 watch 监听 [taskId, selectedCluster] → 任一变化都触发整页 loadPageData
//   (含 v-loading 闪烁) + 跑 fetchClusters (无条件覆盖 selectedCluster 回 clusterList[0])
//   导致 2 个 P1 bug:
//     1. 切 cluster 时整页明显加载 (用户感知是页面刷新了)
//     2. 用户选 c1 后 200-500ms 内被静默覆盖回 c0
//   拆成 2 个独立 watch:
//     - taskId → 整页重载 (loadPageData, 含 v-loading)
//     - selectedCluster → 静默重拉 view data (fetchViewData, 不闪 loading, 不重跑 fetchClusters)
watch(() => props.taskId, () => {
  loading.value = true
  loadPageData()
})

watch(() => selectedCluster.value, (newCluster, oldCluster) => {
  // 守卫: 跳过初始挂载 (oldCluster = undefined 与首调时一致) 与无变化 (new === old)
  if (newCluster === oldCluster) return

  // 簇变更 → graph 展开态失效 (旧簇的 celltype 不属于新簇),清空回默认 State1
  graphUpstreamCelltype.value = null

  // 当 cluster 变 null (用户切空 / 任务无 cluster) → 清空 view data
  //   让 graph 分支显示 "请先选择簇" 空态,而不是渲染旧 cluster 的残留图
  if (!newCluster) {
    geneGraphXml.value = ''
    evidenceData.value = null
    return
  }

  fetchViewData()
})
</script>

<style scoped>
.result-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--color-bg);
}

.result-page-loading,
.result-page-error {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100vh;
}

/* Navigation Bar */
.result-navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 16px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
  gap: 12px;
  position: relative;
}

.navbar-left {
  flex-shrink: 0;
}

.navbar-center {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  text-align: center;
  overflow: hidden;
}

.navbar-title {
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  color: var(--color-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cluster-label {
  font-size: var(--font-size-sm, 13px);
  color: var(--color-text-secondary, #909399);
  white-space: nowrap;
}

.navbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

/* Main Display Area */
.result-main {
  flex: 1;
  position: relative;
  min-height: 500px;
  overflow: hidden;
}

.view-pane {
  position: absolute;
  inset: 0;
}

.view-pane-empty {
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Transition */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>