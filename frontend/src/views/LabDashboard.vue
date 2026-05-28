<template>
  <div class="lab-dashboard">
    <LeftSidebar
      :tasks="sortedTaskList"
      :selected-task-id="selectedTaskId"
      :loading="loadingTasks"
      @task-select="handleTaskSelect"
      @submit-click="handleSubmitClick"
    />
    <div class="center-area" data-testid="center-area">
      <div v-if="!selectedTask" class="center-empty">
        <el-empty description="提交任务开始分析" />
      </div>
      <template v-else>
        <el-button
          v-if="selectedTask?.status === 'finished'"
          class="view-toggle-btn"
          data-testid="view-toggle-btn"
          size="small"
          round
          @click="toggleViewMode"
        >
          {{ viewMode === 'lab' ? '📊 UMAP' : '🏭 Lab' }}
        </el-button>
        <div v-if="viewMode === 'lab'" class="assembly-line-wrapper">
          <AssemblyLine :task-status="selectedTask?.status ?? null" :step-name="selectedTask?.step_name ?? null" />
        </div>
        <div v-else class="umap-wrapper">
          <UmapCanvas :task-id="selectedTask?.task_id || selectedTask?.label" />
        </div>
      </template>
    </div>
    <RightSidebar
      :selected-task="selectedTask"
      :is-logged-in="isLoggedIn"
      :toggle-loading="toggleLoading"
      :is-task-owner="isTaskOwner"
      @submit-success="handleSubmitSuccess"
      @visibility-change="(payload) => handleVisibilityChange(payload.task, payload.newVal)"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, inject } from 'vue'
import { ElMessage } from 'element-plus'
import axios from 'axios'
import { websocketService } from '@/services/websocketService'
import { useAuth } from '@/composables/useAuth'
import { useRoute, useRouter } from 'vue-router'
import LeftSidebar from '@/components/layout/LeftSidebar.vue'
import RightSidebar from '@/components/layout/RightSidebar.vue'
import AssemblyLine from '@/components/common/AssemblyLine.vue'
import UmapCanvas from '@/components/result/UmapCanvas.vue'

const ALLOWED_SPECIES = [
  'arabidopsis_thaliana', 'zea_mays', 'glycine_max', 'oryza_sativa',
  'solanum_lycopersicum', 'nicotiana_tabacum', 'triticum_aestivum',
  'populus_alba_var_pyramidalis', 'gossypium_bickii', 'medicago_truncatula',
  'manihot_esculenta', 'catharanthus_roseus', 'fragaria_vesca', 'brassica_rapa',
  'populus_alba_x_populus_glandulosa', 'nicotiana_attenuata', 'gossypium_hirsutum',
  'bombax_ceiba',
]

const taskList = ref([])
const loadingTasks = ref(false)
const toggleLoading = ref({})
const selectedTaskId = ref(null)
const viewMode = ref('lab')
let currentWsSubId = null

function toggleViewMode() {
  viewMode.value = viewMode.value === 'lab' ? 'umap' : 'lab'
}

const { currentUser, isLoggedIn, checkAuth } = useAuth()
const { showResultModal, currentTaskInfo } = inject('resultDisplay', { showResultModal: { value: false }, currentTaskInfo: { value: {} } })
const route = useRoute()
const router = useRouter()

const sortedTaskList = computed(() => sortTaskList(taskList.value))

const selectedTask = computed(() => {
  if (selectedTaskId.value == null) return null
  // Prefer exact task_id match; fall back to label match only if no task_id matches
  const byId = taskList.value.find(
    t => String(t.task_id) === String(selectedTaskId.value)
  )
  if (byId) return byId
  return taskList.value.find(
    t => t.label === selectedTaskId.value
  ) || null
})

// Reset viewMode when selected task is no longer finished
watch(() => selectedTask.value?.status, (newStatus) => {
  if (newStatus && newStatus !== 'finished') {
    viewMode.value = 'lab'
  }
})

function handleTaskSelect(task) {
  selectedTaskId.value = task ? (task.task_id != null ? task.task_id : task.label) : null
  viewMode.value = 'lab'
}

function handleSubmitClick() {
  selectedTaskId.value = null
}

function handleSubmitSuccess() {
  loadTaskList()
}

// WebSocket状态更新处理
function handleStatusUpdate(statusData) {
  const index = taskList.value.findIndex(
    t => t.task_id == statusData.task_id || t.label === statusData.task_id,
  )
  if (index !== -1) {
    taskList.value[index] = {
      ...taskList.value[index],
      status: statusData.status,
      progress: statusData.progress,
      total_steps: statusData.total_steps,
      progress_percent: statusData.progress_percent,
      display_text: statusData.display_text,
      step_name: statusData.step_name,
      error_msg: statusData.error_msg,
    }
  }
}

function isRunningStatus(status) {
  return ['init', 'get_markers', 'get_gene_weight', 'mapping',
    'get_topk_gene', 'cell_annotation', 'saving', 'queued', 'running'].includes(status)
}

function getProgressStatus(status) {
  if (status === 'failed') return 'exception'
  if (status === 'timeout') return 'warning'
  return null
}

function sortTaskList(tasks) {
  return [...tasks].sort((a, b) => {
    const aVis = a.visibility === 'private' ? 1 : 0
    const bVis = b.visibility === 'private' ? 1 : 0
    if (aVis !== bVis) return aVis - bVis
    return new Date(b.submitTime || 0) - new Date(a.submitTime || 0)
  })
}

async function loadTaskList() {
  loadingTasks.value = true
  try {
    const response = await axios.get('/api/tasks')
    taskList.value = sortTaskList(response.data.tasks || [])

    const runningTask = taskList.value.find(t => isRunningStatus(t.status))
    if (runningTask) {
      const taskId = runningTask.task_id || runningTask.label
      if (currentWsSubId) {
        websocketService.unsubscribe(currentWsSubId)
      }
      currentWsSubId = taskId
      websocketService.subscribe(taskId, null, handleStatusUpdate)
    }
  } catch (error) {
    console.error('Failed to load task list:', error)
    ElMessage.error('Failed to load task list. Please try again later.')
    taskList.value = []
  } finally {
    loadingTasks.value = false
  }
}

function formatTime(timeStr) {
  if (!timeStr) return '-'
  try {
    const date = new Date(timeStr)
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return '-'
  }
}

function getStatusType(status) {
  const map = {
    finished: 'success',
    failed: 'danger',
    running: 'warning',
    queued: 'info',
    timeout: 'warning',
  }
  return map[status] || 'info'
}

function getStatusText(status) {
  const map = {
    finished: 'Success',
    failed: 'Failed',
    running: 'Running',
    queued: 'Queued',
    timeout: 'Timeout',
  }
  return map[status] || status
}

function formatSpecies(speciesList) {
  if (!speciesList?.length) return '-'
  const allowedLower = ALLOWED_SPECIES.map(s => s.toLowerCase())
  return speciesList
    .filter(s => allowedLower.includes(s.toLowerCase()))
    .map(s => s.replace(/_/g, ' '))
    .join(', ')
}

function formatOrgan(organ) {
  if (!organ) return '-'
  if (organ.toLowerCase() === 'unknown') return '-'
  return organ
}

async function viewResult(task) {
  try {
    const response = await axios.get(`/api/tasks/${task.task_id || task.label}`)
    const detail = response.data
    currentTaskInfo.value = {
      label: detail.label,
      submitTime: detail.submitTime,
      organ: detail.organ,
      modelSpecies: detail.model_species,
      clusterKey: detail.cluster_key,
    }
    showResultModal.value = true
  } catch (error) {
    console.error('Failed to get task details:', error)
    currentTaskInfo.value = {
      label: task.label,
      submitTime: task.submitTime,
      organ: task.organ,
      modelSpecies: task.model_species,
      clusterKey: task.cluster_key,
    }
    showResultModal.value = true
  }
}

function isTaskOwner(task) {
  return isLoggedIn.value && task.user_id != null && String(task.user_id) === String(currentUser.value?.id)
}

async function handleVisibilityChange(task, newVal) {
  if (task.task_id == null) return
  if (toggleLoading.value[task.task_id]) return
  const newVisibility = newVal ? 'public' : 'private'
  toggleLoading.value[task.task_id] = true

  try {
    await axios.patch(`/api/tasks/${task.task_id}/visibility`, {
      visibility: newVisibility,
    })
    const idx = taskList.value.findIndex(t => t.task_id == task.task_id)
    if (idx !== -1) {
      taskList.value[idx] = { ...taskList.value[idx], visibility: newVisibility }
    }
    taskList.value = sortTaskList(taskList.value)
  } catch (err) {
    console.error('Failed to toggle visibility:', err)
    if (err.response?.status === 401) {
      ElMessage.error('请先登录')
    } else if (err.response?.status === 403) {
      ElMessage.error('无操作权限')
    } else if (err.response?.status === 404) {
      ElMessage.error('任务不存在')
    } else if (err.response?.status === 400 || err.response?.status === 422) {
      ElMessage.error('请求参数错误')
    } else {
      ElMessage.error('网络异常，请稍后重试')
    }
  } finally {
    delete toggleLoading.value[task.task_id]
  }
}

onMounted(async () => {
  await checkAuth()
  await loadTaskList()

  // selectTask query: return from ResultPage with task selected
  const selectTask = route.query.selectTask
  if (selectTask) {
    selectedTaskId.value = selectTask
    router.replace({ query: {} })
  }
})

onUnmounted(() => {
  websocketService.disconnect()
})
</script>

<style scoped>
.lab-dashboard {
  display: flex;
  height: calc(100vh - 60px);
  min-width: 1024px;
  overflow-x: auto;
}

.center-area {
  flex: 1;
  overflow-y: auto;
  background: #F7FAFC;
  position: relative;
  display: flex;
  flex-direction: column;
}

.view-toggle-btn {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 10;
}

.assembly-line-wrapper {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}

.umap-wrapper {
  flex: 1;
  display: flex;
  padding: 16px;
}

.center-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
}
</style>
