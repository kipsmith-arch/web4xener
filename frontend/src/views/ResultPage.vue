<template>
  <div class="result-page" data-testid="result-page">
    <div v-if="loading" v-loading="loading" class="result-page-loading">
      <span>加载中...</span>
    </div>

    <div v-else-if="error" class="result-page-error">
      <el-empty description="任务未找到">
        <el-button type="primary" @click="router.push('/')">返回主页</el-button>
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
        <transition name="fade" mode="out-in">
          <UmapCanvas
            v-if="currentView === 'umap'"
            key="umap"
            :task-id="taskId"
            :filter-cluster="selectedCluster"
            class="view-pane"
          />
          <div v-else-if="currentView === 'graph'" key="graph" class="view-pane view-pane-empty">
            <el-empty description="关系图视图将在后续迭代中实现" />
          </div>
          <div v-else key="table" class="view-pane view-pane-empty">
            <el-empty description="证据表视图将在后续迭代中实现" />
          </div>
        </transition>

        <ViewSwitcher
          :active-view="currentView"
          @view-change="currentView = $event"
        />
      </div>
    </template>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'
import UmapCanvas from '@/components/result/UmapCanvas.vue'
import ViewSwitcher from '@/components/common/ViewSwitcher.vue'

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
    const res = await axios.get(`/api/tasks/${props.taskId}`)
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
    const res = await axios.get(`/api/tasks/${props.taskId}/result/clusters`)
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

async function loadPageData() {
  await Promise.all([fetchTaskDetail(), fetchClusters()])
  loading.value = false
}

onMounted(loadPageData)

watch(() => props.taskId, () => {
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
