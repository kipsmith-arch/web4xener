<template>
  <div class="lab-dashboard">
    <LeftSidebar
      :tasks="sortedTaskList"
      :selected-task-id="selectedTaskId"
      :loading="loadingTasks"
      :mobile-open="mobileDrawerOpen"
      @task-select="handleTaskSelect"
      @submit-click="handleSubmitClick"
      @mobile-close="mobileDrawerOpen = false"
    />
    <div
      v-if="mobileDrawerOpen"
      class="drawer-mask"
      data-testid="drawer-mask"
      @click="mobileDrawerOpen = false"
    />
    <button
      ref="mobileTaskListBtnRef"
      class="mobile-task-list-btn"
      type="button"
      data-testid="mobile-task-list-btn"
      :aria-expanded="mobileDrawerOpen ? 'true' : 'false'"
      :aria-label="mobileDrawerOpen ? t('task.list.close') : t('task.list.toggle')"
      @click="toggleMobileDrawer"
    >
      <span
        class="mobile-task-list-btn__icon"
        aria-hidden="true"
      >☰</span>
    </button>
    <div
      class="center-area"
      data-testid="center-area"
    >
      <div
        v-if="!selectedTask"
        class="center-empty"
      >
        <el-empty :description="t('assembly.emptyHint')" />
      </div>
      <template v-else>
        <transition name="umap-fade">
          <div
            v-if="showUmap"
            class="umap-background"
          >
            <UmapCanvas
              :task-id="selectedTask?.task_id || selectedTask?.label"
              :show-minimap="true"
            />
          </div>
        </transition>
        <div
          class="assembly-line-wrapper"
          :class="{ 'assembly-line-wrapper--compact': selectedTask?.status === 'finished' }"
        >
          <AssemblyLine
            :task-status="selectedTask?.status ?? null"
            :step-name="selectedTask?.step_name ?? null"
            :compact="selectedTask?.status === 'finished'"
          />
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
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import { apiClient } from '@/api/tasks'
import { websocketService } from '@/services/websocketService'
import { useAuth } from '@/composables/useAuth'
import { useRoute, useRouter } from 'vue-router'
import LeftSidebar from '@/components/layout/LeftSidebar.vue'
import RightSidebar from '@/components/layout/RightSidebar.vue'
import AssemblyLine from '@/components/common/AssemblyLine.vue'
import UmapCanvas from '@/components/result/UmapCanvas.vue'
import { isRunningStatus } from '@/utils/format.js'

const taskList = ref([])
const { t } = useI18n()
const loadingTasks = ref(false)
const toggleLoading = ref({})
const selectedTaskId = ref(null)
const showUmap = ref(false)
const skipUmapAnimation = ref(false)
const mobileDrawerOpen = ref(false)
let currentWsSubId = null

const { currentUser, isLoggedIn, checkAuth } = useAuth()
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

// Control UMAP visibility — animate on first completion, show immediately for already-finished tasks
watch(selectedTask, (newTask, oldTask) => {
  if (skipUmapAnimation.value) {
    skipUmapAnimation.value = false
    return
  }
  if (!newTask) {
    showUmap.value = false
    return
  }
  if (newTask.status === 'finished') {
    if (oldTask?.status && oldTask.status !== 'finished') {
      // Task just completed via WebSocket — animate fade-in
      nextTick(() => {
        setTimeout(() => { showUmap.value = true }, 50)
      })
    } else if (!oldTask) {
      // Task was already finished when selected (mount with query, etc.) — show immediately
      showUmap.value = true
    }
    // else: was already finished and visible — no-op
  } else {
    showUmap.value = false
  }
})

function handleTaskSelect(task) {
  selectedTaskId.value = task ? (task.task_id != null ? task.task_id : task.label) : null
  if (task?.status === 'finished') {
    showUmap.value = true
    skipUmapAnimation.value = true
  } else {
    showUmap.value = false
    skipUmapAnimation.value = false
  }
  // Mobile drawer: selecting a task closes the drawer so the form/detail
  // below the center area is not obscured.
  mobileDrawerOpen.value = false
}

function handleSubmitClick() {
  selectedTaskId.value = null
  mobileDrawerOpen.value = false
}

function toggleMobileDrawer() {
  mobileDrawerOpen.value = !mobileDrawerOpen.value
}

// Mobile drawer a11y (24.A1 review deferred): when the drawer closes, return
// focus to the task-list toggle so keyboard/screen-reader users are not left
// stranded. LeftSidebar itself moves focus into the drawer on open.
const mobileTaskListBtnRef = ref(null)
watch(mobileDrawerOpen, (open, wasOpen) => {
  if (wasOpen && !open) mobileTaskListBtnRef.value?.focus()
})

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
    const response = await apiClient.get('/api/tasks')
    taskList.value = sortTaskList(response.data.tasks || [])

    const runningTask = taskList.value.find(t => isRunningStatus(t.status))
    if (runningTask) {
      const taskId = String(runningTask.task_id || runningTask.label)
      if (currentWsSubId !== taskId) {
        currentWsSubId = taskId
        websocketService.subscribe(taskId, null, handleStatusUpdate)
      }
    }
  } catch (error) {
    console.error('Failed to load task list:', error)
    ElMessage.error(t('task.error.loadTaskList'))
    taskList.value = []
  } finally {
    loadingTasks.value = false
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
    await apiClient.patch(`/api/tasks/${task.task_id}/visibility`, {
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
      ElMessage.error(t('task.error.authRequired'))
    } else if (err.response?.status === 403) {
      ElMessage.error(t('task.error.noPermission'))
    } else if (err.response?.status === 404) {
      ElMessage.error(t('task.error.taskNotFound'))
    } else if (err.response?.status === 400 || err.response?.status === 422) {
      ElMessage.error(t('task.error.badRequest'))
    } else {
      ElMessage.error(t('task.error.networkError'))
    }
  } finally {
    delete toggleLoading.value[task.task_id]
  }
}

onMounted(async () => {
  await checkAuth()
  await loadTaskList()

  // selectTask query: return from ResultPage with task selected
  // Keep the query in the URL so a refresh/bookmark preserves the selection;
  // a subsequent task click (handleTaskSelect) or navigation away will clear it naturally.
  const selectTask = route.query.selectTask
  if (selectTask) {
    selectedTaskId.value = selectTask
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
}

/* Mobile (<768px): single-column stacking — center-area on top, RightSidebar
   below; LeftSidebar becomes an off-screen drawer toggled by the floating
   task-list button (see LeftSidebar.vue). Story 24.A1 (AC1). */
@media (max-width: 767px) {
  .lab-dashboard {
    flex-direction: column;
    height: auto;
    min-height: calc(100vh - 60px);
  }
}

.drawer-mask {
  position: fixed;
  top: 60px;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 79;
  background: rgba(0, 0, 0, 0.4);
}

/* If the viewport grows to ≥768px while the drawer is open, drop the mask
   so it never lingers over the desktop layout. Review 24.A1 — patch. */
@media (min-width: 768px) {
  .drawer-mask {
    display: none;
  }
}

.mobile-task-list-btn {
  display: none;
}

@media (max-width: 767px) {
  .mobile-task-list-btn {
    position: fixed;
    bottom: 16px;
    left: 16px;
    z-index: 85;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 48px;
    height: 48px;
    padding: 0;
    border: none;
    border-radius: var(--radius-xl);
    background: var(--color-primary);
    color: var(--color-text-inverse);
    font-size: var(--font-size-lg);
    cursor: pointer;
    box-shadow: var(--shadow-md);
    transition: background-color var(--transition-fast);
  }
}

.mobile-task-list-btn:hover {
  background: color-mix(in srgb, var(--color-primary) 88%, #000);
}

.mobile-task-list-btn__icon {
  font-size: var(--font-size-lg);
  line-height: 1;
}

.center-area {
  flex: 1;
  overflow: hidden;
  background: var(--color-bg);
  position: relative;
  display: flex;
  flex-direction: column;
}

@media (max-width: 767px) {
  .center-area {
    flex: none;
    min-height: 420px;
  }
}

.assembly-line-wrapper {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  position: relative;
  z-index: 2;
  transition: all var(--transition-normal);
}

.assembly-line-wrapper--compact {
  flex: none;
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 2;
  padding: 8px 24px;
  pointer-events: none;
}

.umap-background {
  position: absolute;
  inset: 0;
  z-index: 1;
  display: flex;
}

.umap-fade-enter-active {
  transition: opacity 0.5s ease;
}

.umap-fade-enter-from {
  opacity: 0;
}

.center-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  flex: 1;
}
</style>
