<template>
  <div id="app">
    <el-container>
      <el-header>
        <div class="header-content">
          <h1>Xenologous Evidence-based Network Resolver</h1>
          <div class="user-area">
            <template v-if="isLoggedIn">
              <span class="user-email" data-testid="user-email">{{ currentUser.email }}</span>
              <button class="logout-btn" data-testid="logout-btn" @click="handleLogout">登出</button>
            </template>
            <template v-else>
              <button class="login-btn" data-testid="login-trigger" @click="showLoginModal = true">登录</button>
            </template>
          </div>
        </div>
      </el-header>
      <el-main>
        <AdminPage
          v-if="showAdmin && isAdmin"
          @go-home="showAdmin = false"
        />
        <template v-else>
        <el-row :gutter="20">
          <el-col :span="24">
            <el-card>
              <template #header>
                <div class="card-header">
                  <span>Task List</span>
                  <el-button type="primary" size="small" data-testid="submit-task-btn" @click="showTaskModal = true">+ Submit Task</el-button>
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
        </template>
      </el-main>
    </el-container>

    <TaskSubmitModal
      v-model:visible="showTaskModal"
      :is-logged-in="isLoggedIn"
      @submit="handleTaskSubmit"
    />

    <ResultDisplayModal
      v-model:visible="showResultModal"
      :task-info="currentTaskInfo"
    />

    <LoginModal
      v-model:visible="showLoginModal"
      @login-success="handleLoginSuccess"
    />
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'
import axios from 'axios'
import TaskSubmitModal from './components/TaskSubmitModal.vue'
import ResultDisplayModal from './components/ResultDisplayModal.vue'
import LoginModal from './components/LoginModal.vue'
import AdminPage from './components/AdminPage.vue'
import { websocketService } from './services/websocketService'
import { useAuth } from './composables/useAuth'

const ALLOWED_SPECIES = [
  'arabidopsis_thaliana', 'zea_mays', 'glycine_max', 'oryza_sativa',
  'solanum_lycopersicum', 'nicotiana_tabacum', 'triticum_aestivum',
  'populus_alba_var_pyramidalis', 'gossypium_bickii', 'medicago_truncatula',
  'manihot_esculenta', 'catharanthus_roseus', 'fragaria_vesca', 'brassica_rapa',
  'populus_alba_x_populus_glandulosa', 'nicotiana_attenuata', 'gossypium_hirsutum',
  'bombax_ceiba'
]

const showTaskModal = ref(false)
const showResultModal = ref(false)
const showLoginModal = ref(false)
const taskList = ref([])
const currentTaskInfo = ref({})
const loadingTasks = ref(false)
const showAdmin = ref(false)
const toggleLoading = ref({})

const { currentUser, isLoggedIn, isAdmin, checkAuth, logout, clearCachedTasks } = useAuth()

// WebSocket状态更新处理
function handleStatusUpdate(statusData) {
  // 更新对应任务的进度信息
  const index = taskList.value.findIndex(
    t => t.task_id == statusData.task_id || t.label === statusData.task_id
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
      error_msg: statusData.error_msg
    }
  }
}

// 判断是否为运行中状态
function isRunningStatus(status) {
  return ['init', 'get_markers', 'get_gene_weight', 'mapping',
          'get_topk_gene', 'cell_annotation', 'saving', 'queued'].includes(status)
}

// 获取进度条状态
function getProgressStatus(status) {
  if (status === 'failed') return 'exception'
  if (status === 'timeout') return 'warning'
  return null
}

// 任务排序：public在前，private在后；同可见性按submitTime降序
function sortTaskList(tasks) {
  return [...tasks].sort((a, b) => {
    const aVis = a.visibility === 'private' ? 1 : 0
    const bVis = b.visibility === 'private' ? 1 : 0
    if (aVis !== bVis) return aVis - bVis
    return new Date(b.submitTime || 0) - new Date(a.submitTime || 0)
  })
}

// 加载任务列表
async function loadTaskList() {
  loadingTasks.value = true
  try {
    const response = await axios.get('/api/tasks')
    taskList.value = sortTaskList(response.data.tasks || [])

    // 找到正在运行的任务，订阅WebSocket
    const runningTask = taskList.value.find(t => isRunningStatus(t.status))
    if (runningTask) {
      websocketService.subscribe(
        runningTask.task_id || runningTask.label,
        null,
        handleStatusUpdate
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

// 格式化时间
function formatTime(timeStr) {
  if (!timeStr) return '-'
  try {
    const date = new Date(timeStr)
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    })
  } catch {
    return timeStr
  }
}

// 状态显示映射
function getStatusType(status) {
  const map = {
    finished: 'success',
    failed: 'danger',
    running: 'warning',
    queued: 'info',
    timeout: 'warning'
  }
  return map[status] || 'info'
}

function getStatusText(status) {
  const map = {
    finished: 'Success',
    failed: 'Failed',
    running: 'Running',
    queued: 'Queued',
    timeout: 'Timeout'
  }
  return map[status] || status
}

// 格式化参考物种（过滤 + 去除下划线）
function formatSpecies(speciesList) {
  if (!speciesList?.length) return '-'
  const allowedLower = ALLOWED_SPECIES.map(s => s.toLowerCase())
  return speciesList
    .filter(s => allowedLower.includes(s.toLowerCase()))
    .map(s => s.replace(/_/g, ' '))
    .join(', ')
}

// 格式化组织类型（过滤 unknown）
function formatOrgan(organ) {
  if (!organ) return '-'
  if (organ.toLowerCase() === 'unknown') return '-'
  return organ
}

// 查看结果
async function viewResult(task) {
  try {
    const response = await axios.get(`/api/tasks/${task.task_id || task.label}`)
    const detail = response.data
    currentTaskInfo.value = {
      label: detail.label,
      submitTime: detail.submitTime,
      organ: detail.organ,
      modelSpecies: detail.model_species,
      clusterKey: detail.cluster_key
    }
    showResultModal.value = true
  } catch (error) {
    console.error('Failed to get task details:', error)
    // Fallback to task data from list
    currentTaskInfo.value = {
      label: task.label,
      submitTime: task.submitTime,
      organ: task.organ,
      modelSpecies: task.model_species,
      clusterKey: task.cluster_key
    }
    showResultModal.value = true
  }
}

function handleTaskSubmit() {
  console.log('Task submitted successfully')
  loadTaskList()
}

function handleLoginSuccess(user) {
  clearCachedTasks()
  if (user.is_admin) {
    showAdmin.value = true
  } else {
    loadTaskList()
  }
}

async function handleLogout() {
  await logout()
  clearCachedTasks()
  showAdmin.value = false
  loadTaskList()
}

// 判断当前用户是否为任务所有者
function isTaskOwner(task) {
  return isLoggedIn.value && task.user_id != null && String(task.user_id) === String(currentUser.value?.id)
}

// 处理可见性切换
async function handleVisibilityChange(task, newVal) {
  if (task.task_id == null) return
  if (toggleLoading.value[task.task_id]) return
  const newVisibility = newVal ? 'private' : 'public'
  toggleLoading.value[task.task_id] = true

  try {
    await axios.patch(`/api/tasks/${task.task_id}/visibility`, {
      visibility: newVisibility
    })
    // 通过数组索引更新以解决 WebSocket handleStatusUpdate 的竞态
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

// 页面加载时检查登录状态再获取任务列表
onMounted(async () => {
  await checkAuth()
  loadTaskList()
})

// 页面卸载时断开WebSocket
onUnmounted(() => {
  websocketService.disconnect()
})
</script>

<style>
#app {
  font-family: Avenir, Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: #2c3e50;
}

.el-header {
  background-color: #409eff;
  color: white;
  display: flex;
  align-items: center;
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.el-header h1 {
  margin: 0;
  font-size: 18px;
}

.user-area {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-email {
  font-size: 14px;
  color: #fff;
}

.login-btn {
  background: #fff;
  color: #1E3A5F;
  border: 1px solid #fff;
  border-radius: 4px;
  padding: 6px 16px;
  font-size: 14px;
  cursor: pointer;
  transition: background-color 200ms;
}
.login-btn:hover {
  background: #f0f4ff;
}

.logout-btn {
  background: transparent;
  color: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: 4px;
  padding: 4px 12px;
  font-size: 13px;
  cursor: pointer;
  transition: background-color 200ms;
}
.logout-btn:hover {
  background: rgba(255, 255, 255, 0.15);
}

.el-main {
  padding: 20px;
}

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
</style>
