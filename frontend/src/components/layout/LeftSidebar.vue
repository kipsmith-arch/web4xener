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
        {{ t('task.list.submitNew') }}
      </el-button>
    </div>
    <div
      v-loading="loading"
      class="task-list"
      :element-loading-text="t('common.loading')"
    >
      <div
        v-if="!loading && tasks.length === 0"
        class="empty-tasks"
      >
        <el-empty
          :image-size="60"
          :description="t('task.list.empty')"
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
              data-testid="visibility-tag"
            >
              {{ task.visibility === 'private' ? t('common.private') : t('common.public') }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatTime } from '@/utils/format.js'

const props = defineProps({
  tasks: { type: Array, default: () => [] },
  selectedTaskId: { type: [Number, String], default: null },
  loading: { type: Boolean, default: false },
})

const emit = defineEmits(['task-select', 'submit-click'])
const { t } = useI18n()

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
</script>

<style scoped>
.left-sidebar {
  width: 240px;
  flex-shrink: 0;
  border-right: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  background: var(--color-surface);
  height: 100%;
  overflow: clip;
}

.sidebar-header {
  padding: var(--space-4);
  flex-shrink: 0;
}

.submit-btn {
  width: 100%;
  background-color: var(--color-primary);
  border-color: var(--color-primary);
}

.task-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 var(--space-2);
}

.task-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px;
  border-left: 3px solid transparent;
  cursor: pointer;
  transition: background-color var(--transition-fast);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  margin-bottom: 2px;
}

.task-item:hover {
  background-color: var(--color-bg);
}

.task-item--selected {
  border-left-color: var(--color-primary);
  background-color: var(--color-primary-light);
}

.task-item--selected:hover {
  background-color: var(--color-primary-light);
}

.task-item__status-dot {
  width: 10px;
  height: 10px;
  border-radius: var(--radius-full);
  flex-shrink: 0;
}

.status-finished { background-color: var(--color-status-finished); }
.status-failed { background-color: var(--color-status-failed); }
.status-running { background-color: var(--color-status-running); animation: pulse 1.5s ease-in-out infinite; }
.status-queued { background-color: var(--color-status-queued); }
.status-timeout { background-color: var(--color-status-timeout); }

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

.task-item__info {
  flex: 1;
  min-width: 0;
}

.task-item__label {
  font-size: var(--font-size-sm);
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.task-item__time {
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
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
  border-radius: var(--radius-sm);
  line-height: 1.4;
}

.visibility-public {
  color: var(--color-text-muted);
  background: var(--color-border-light);
}

.visibility-private {
  color: var(--color-primary);
  background: var(--color-primary-light);
}

.empty-tasks {
  padding: 40px 0;
}
</style>
