<template>
  <el-main>
    <el-row :gutter="20">
      <el-col :span="24">
        <el-card>
          <template #header>
            <div class="card-header">
              <span>Task List</span>
              <el-button type="primary" size="small" data-testid="submit-task-btn" @click="$emit('submit-task')">+ Submit Task</el-button>
            </div>
          </template>
          <div v-if="!loadingTasks && taskList.length === 0" class="empty-placeholder">
            <el-empty description="暂无任务" />
          </div>
          <div v-else class="task-cards" data-testid="task-cards" v-loading="loadingTasks">
            <el-card
              v-for="task in taskList"
              :key="task.task_id || task.label"
              class="task-card"
              data-testid="task-card"
              :class="{
                'task-card--running': isRunningStatus(task.status),
                'task-card--public': task.visibility !== 'private',
                'task-card--private': task.visibility === 'private'
              }"
            >
              <div class="task-card__header">
                <div class="task-card__header-left">
                  <span class="task-card__time">{{ formatTime(task.submitTime) }}</span>
                  <el-tag v-if="task.visibility != null"
                    :type="task.visibility === 'private' ? 'primary' : 'info'" size="small" class="visibility-tag" data-testid="visibility-tag">
                    {{ task.visibility === 'private' ? '私有' : '公开' }}
                  </el-tag>
                </div>
                <div class="task-card__header-right">
                  <el-switch
                    v-if="isTaskOwner(task)"
                    :model-value="task.visibility === 'private'"
                    data-testid="visibility-switch"
                    @change="handleVisibilityChange(task, $event)"
                    active-color="#1E3A5F"
                    inactive-color="#CBD5E0"
                    :disabled="toggleLoading[task.task_id]"
                    size="small"
                  />
                  <el-tag :type="getStatusType(task.status)" size="small">
                    {{ getStatusText(task.status) }}
                  </el-tag>
                </div>
              </div>
              <div class="task-card__body">
                <div class="task-card__row">
                  <span class="task-card__label">Label:</span>
                  <span class="task-card__value">{{ task.label }}</span>
                </div>
                <div class="task-card__row">
                  <span class="task-card__label">Organ:</span>
                  <span class="task-card__value">{{ formatOrgan(task.organ) }}</span>
                </div>
                <div class="task-card__row">
                  <span class="task-card__label">Reference Species:</span>
                  <span class="task-card__value">{{ formatSpecies(task.model_species) }}</span>
                </div>
                <div v-if="isRunningStatus(task.status)" class="task-card__progress">
                  <el-progress
                    :percentage="task.progress_percent || 0"
                    :status="getProgressStatus(task.status)"
                    :show-text="false"
                    :stroke-width="6"
                  />
                  <span class="progress-text">{{ task.display_text || task.step_name }}</span>
                </div>
              </div>
              <div class="task-card__footer">
                <el-button
                  v-if="task.status === 'finished'"
                  type="primary"
                  size="small"
                  @click="viewResult(task)"
                >
                  View Results
                </el-button>
              </div>
            </el-card>
          </div>
        </el-card>
      </el-col>
    </el-row>
  </el-main>
</template>

<script setup>
import { ref, onMounted, onUnmounted, inject } from 'vue'
import { ElMessage } from 'element-plus'
import axios from 'axios'
import { websocketService } from '@/services/websocketService'
import { useAuth } from '@/composables/useAuth'

defineEmits(['submit-task'])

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

const { currentUser, isLoggedIn, checkAuth } = useAuth()
const { showResultModal, currentTaskInfo } = inject('resultDisplay', { showResultModal: { value: false }, currentTaskInfo: { value: {} } })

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
    'get_topk_gene', 'cell_annotation', 'saving', 'queued'].includes(status)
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
      websocketService.subscribe(
        runningTask.task_id || runningTask.label,
        null,
        handleStatusUpdate,
      )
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
    return timeStr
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
  const newVisibility = newVal ? 'private' : 'public'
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
  loadTaskList()
})

onUnmounted(() => {
  websocketService.disconnect()
})
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.task-cards {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(340px, 1fr));
  gap: 16px;
}

.task-card {
  height: fit-content;
}

.task-card--public {
  border-left: 3px solid #CBD5E0;
}

.task-card--private {
  border-left: 3px solid #1E3A5F;
  background-color: #EBF4FF;
}

.task-card--running {
  border-left: 3px solid #D69E2E;
}

.task-card__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.task-card__time {
  font-size: 12px;
  color: #909399;
}

.task-card__header-left {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow: hidden;
}

.task-card__header-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.visibility-tag {
  flex-shrink: 0;
}

.visibility-tag.el-tag--info {
  --el-tag-text-color: #718096;
  color: #718096;
}

.visibility-tag.el-tag--primary {
  --el-tag-text-color: #1E3A5F;
  color: #1E3A5F;
}

.task-card__body {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.task-card__row {
  display: flex;
  gap: 8px;
  font-size: 13px;
}

.task-card__label {
  color: #606266;
  flex-shrink: 0;
}

.task-card__value {
  color: #303133;
}

.task-card__progress {
  margin-top: 8px;
}

.task-card__footer {
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid #f0f0f0;
}

.empty-placeholder {
  padding: 40px 0;
}

.task-progress {
  margin-top: 4px;
}

.progress-text {
  font-size: 11px;
  color: #909399;
  margin-top: 2px;
}

.el-main {
  padding: 20px;
}
</style>
