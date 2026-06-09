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
      <span>加载中...</span>
    </div>

    <div
      v-else-if="error"
      class="result-page-error"
    >
      <el-empty description="任务未找到">
        <el-button
          type="primary"
          @click="router.push('/')"
        >
          返回主页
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
            ← 返回任务列表
          </el-button>
        </div>
        <div class="navbar-center">
          <span class="navbar-title">结果展示 - {{ taskDetail?.label || '' }}</span>
        </div>
        <div class="navbar-right">
          <el-select
            v-model="selectedCluster"
            :loading="loadingClusters"
            :disabled="clusterDisabled"
            :placeholder="clusterPlaceholder"
            data-testid="cluster-selector"
            size="small"
            style="width: 180px"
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
            下载结果.zip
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
            class="view-pane"
          />
          <div
            v-else-if="currentView === 'graph'"
            key="graph"
            class="view-pane"
          >
            <GeneCelltypeGraph v-if="geneGraphXml" :data="geneGraphXml" />
            <el-empty
              v-else-if="!selectedCluster"
              description="请先选择簇"
            />
            <el-empty
              v-else
              description="暂无关系图数据"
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
          :selected-cluster="selectedCluster"
          @highlight-change="handleHighlightChange"
        />
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { apiClient } from '@/api/tasks'
import UmapCanvas from '@/components/result/UmapCanvas.vue'
import EvidenceTable from '@/components/result/EvidenceTable.vue'
import FloatingPanel from '@/components/result/FloatingPanel.vue'
import ViewSwitcher from '@/components/common/ViewSwitcher.vue'
import GeneCelltypeGraph from '@/components/GeneCelltypeGraph.vue'
import { getGeneGraph } from '@/api/results'

const props = defineProps({
  taskId: {
    type: String,
    required: true,
  },
})

const route = useRoute()
const router = useRouter()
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

// UMAP and Evidence data (fetched once at parent level to avoid redundant fetches on view switch)
const umapData = ref([])
const evidenceData = ref(null)
const geneGraphXml = ref('')

function goBack() {
  router.replace({ path: '/', query: { selectTask: props.taskId } })
}

function handleDownload() {
  const a = document.createElement('a')
  a.href = `/api/tasks/${props.taskId}/download/xener-result`
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  a.click()
}

function handleCelltypeClick(celltype) {
  console.log('Celltype clicked:', celltype)
  // Future: trigger floating panel to show weights for this celltype
}

function handleHighlightChange(celltype) {
  console.log('Highlight changed:', celltype)
  // Future: communicate to UmapCanvas to highlight points
}

// Cluster selector state machine
const clusterDisabled = computed(() => {
  return loadingClusters.value || !!clusterError.value || !clusters.value || clusters.value.length === 0
})

const clusterPlaceholder = computed(() => {
  if (loadingClusters.value) return '加载簇列表中...'
  if (clusterError.value) return '获取簇列表失败'
  if (!clusters.value || clusters.value.length === 0) return '暂无簇数据'
  return '选择簇'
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
    clusters.value = clusterList
    if (clusterList.length > 0) {
      selectedCluster.value = clusterList[0]
    }
  } catch (err) {
    console.error('Failed to load clusters:', err)
    clusterError.value = '获取簇列表失败'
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

  // Fetch evidence graph data once (for EvidenceTable)
  try {
    const res = await apiClient.get(
      `/api/tasks/${props.taskId}/result/gene-graph`,
      { params: { cluster: selectedCluster.value } }
    )
    evidenceData.value = res.data
  } catch (err) {
    console.error('Failed to load evidence data:', err)
  }

  // Fetch gene graph XML (for GeneCelltypeGraph)
  try {
    const xml = await getGeneGraph(props.taskId, selectedCluster.value)
    geneGraphXml.value = xml
  } catch (err) {
    // 404 / 422 → empty data → 组件内部空态兜底
    console.error('Failed to load gene graph XML:', err)
    geneGraphXml.value = ''
  }
}

async function loadPageData() {
  await Promise.all([fetchTaskDetail(), fetchClusters(), fetchViewData()])
  loading.value = false
}

onMounted(loadPageData)

watch([() => props.taskId, () => selectedCluster.value], () => {
  loading.value = true
  loadPageData()
})
</script>

<style scoped>
.result-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #F7FAFC;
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
  background: #fff;
  border-bottom: 1px solid #E2E8F0;
  flex-shrink: 0;
  gap: 12px;
}

.navbar-left {
  flex-shrink: 0;
}

.navbar-center {
  flex: 1;
  text-align: center;
  overflow: hidden;
}

.navbar-title {
  font-size: 16px;
  font-weight: 600;
  color: #1E3A5F;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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