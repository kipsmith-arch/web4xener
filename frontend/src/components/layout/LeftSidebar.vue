<template>
  <div
    class="left-sidebar"
    data-testid="left-sidebar"
  >
    <div class="sidebar-header">
      <el-button
        type="primary"
        class="submit-btn"
        data-testid="sidebar-submit-btn"
        @click="emit('submit-click')"
      >
        + 提交新任务
      </el-button>
    </div>
    <div
      v-loading="loading"
      class="task-list"
      element-loading-text="加载中..."
    >
      <div
        v-if="!loading && tasks.length === 0"
        class="empty-tasks"
      >
        <el-empty
          :image-size="60"
          description="暂无任务"
        />
      </div>
      <div
        v-for="task in tasks"
        :key="task.task_id || task.label"
        class="task-item"
        :class="[
          'task-card',
          task.visibility ? `task-card--${task.visibility}` : '',
          { 'task-item--selected': isSelected(task) },
        ]"
        :data-testid="'task-item-' + (task.task_id != null ? task.task_id : task.label)"
        @click="emit('task-select', task)"
      >
        <div
          class="task-item__status-dot"
          :class="'status-' + task.status"
        />
        <div class="task-item__info">
          <div class="task-item__label">
            {{ task.label }}
          </div>
          <div class="task-item__meta">
            <span class="task-item__time">{{ formatTime(task.submitTime) }}</span>
            <span
              v-if="task.visibility != null"
              class="task-item__visibility"
              :class="'visibility-' + task.visibility"
            >
              {{ task.visibility === 'private' ? '私有' : '公开' }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'

const props = defineProps({
  tasks: { type: Array, default: () => [] },
  selectedTaskId: { type: [Number, String], default: null },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['task-select', 'submit-click'])

const isMounted = ref(false)

onMounted(() => {
  isMounted.value = true
})

onUnmounted(() => {
  isMounted.value = false
})

function isSelected(task) {
  if (props.selectedTaskId == null) return false
  return String(task.task_id) === String(props.selectedTaskId) || task.label === props.selectedTaskId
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
</script>

<style scoped>
.left-sidebar {
  width: 240px;
  flex-shrink: 0;
  border-right: 1px solid #E2E8F0;
  display: flex;
  flex-direction: column;
  background: #FFFFFF;
  height: 100%;
  overflow: clip;
}

.sidebar-header {
  padding: 16px;
  flex-shrink: 0;
}

.submit-btn {
  width: 100%;
  background-color: #1E3A5F;
  border-color: #1E3A5F;
}

.task-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 8px;
}

.task-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px;
  border-left: 3px solid transparent;
  cursor: pointer;
  transition: background-color 0.2s, border-color 0.2s;
  border-radius: 0 4px 4px 0;
  margin-bottom: 2px;
}

.task-item:hover {
  background-color: #F7FAFC;
}

.task-item--selected {
  border-left-color: #1E3A5F;
  background-color: #EBF4FF;
}

.task-item--selected:hover {
  background-color: #EBF4FF;
}

.task-item__status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}

.status-finished { background-color: #38A169; }
.status-failed { background-color: #E53E3E; }
.status-running { background-color: #D69E2E; animation: pulse 1.5s ease-in-out infinite; }
.status-queued { background-color: #718096; }
.status-timeout { background-color: #DD6B20; }

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

.task-item__info {
  flex: 1;
  min-width: 0;
}

.task-item__label {
  font-size: 13px;
  color: #303133;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.task-item__time {
  font-size: 11px;
  color: #909399;
}

.task-item__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
}

.task-item__visibility {
  font-size: 10px;
  padding: 0 4px;
  border-radius: 2px;
  line-height: 1.4;
}

.visibility-public {
  color: #718096;
  background: #EDF2F7;
}

.visibility-private {
  color: #1E3A5F;
  background: #EBF4FF;
}

.empty-tasks {
  padding: 40px 0;
}
</style>
