<template>
  <div
    class="task-detail"
    data-testid="task-detail"
  >
    <h3 class="detail-title">
      {{ t('task.detail.title') }}
    </h3>

    <div
      v-if="!task"
      class="detail-empty"
    >
      <p>{{ t('task.detail.empty') }}</p>
    </div>

    <template v-else>
      <div class="detail-section info-section">
        <div class="detail-row">
          <label>{{ t('task.detail.labelLabel') }}</label>
          <span>{{ task.label ?? '-' }}</span>
        </div>
        <div class="detail-row">
          <label>{{ t('task.detail.submitTimeLabel') }}</label>
          <span>{{ formatTime(task.submitTime) }}</span>
        </div>
        <div class="detail-row">
          <label>{{ t('task.detail.organLabel') }}</label>
          <span>{{ formatOrgan(task.organ) }}</span>
        </div>
        <div class="detail-row">
          <label>{{ t('task.detail.speciesLabel') }}</label>
          <span>{{ formatSpecies(task.model_species) }}</span>
        </div>
      </div>

      <div class="detail-section status-section">
        <div class="status-row">
          <span
            class="status-dot"
            :style="{ backgroundColor: getStatusDotColor(task.status) }"
          />
          <span :class="'status-text status-' + task.status">{{ getStatusText(task.status) }}</span>
        </div>
        <el-progress
          v-if="isRunningStatus(task.status)"
          :percentage="task.progress_percent || 0"
          :status="getProgressStatus(task.status)"
          :stroke-width="6"
        />
        <p
          v-if="task.step_name"
          class="step-text"
        >
          {{ task.step_name }}
        </p>
        <p
          v-if="task.error_msg"
          class="error-text"
        >
          {{ task.error_msg }}
        </p>
      </div>

      <div class="detail-section actions-section">
        <el-button
          v-if="task.status === 'finished'"
          type="primary"
          class="browse-btn"
          data-testid="browse-result-btn"
          @click="handleBrowse"
        >
          {{ t('task.detail.browseButton') }}
        </el-button>

        <div
          v-if="task.status === 'finished'"
          class="download-buttons"
        >
          <el-button @click="downloadFile('xener-result')">
            {{ t('task.detail.downloadResult') }}
          </el-button>
        </div>
      </div>

      <div
        v-if="isTaskOwner(task)"
        class="detail-section visibility-section"
      >
        <div
          class="visibility-toggle"
          data-testid="detail-visibility-toggle"
          @click="handleVisibilityRowClick"
        >
          <span class="visibility-label">{{ t('task.detail.visibilityLabel') }}</span>
          <el-switch
            :model-value="task.visibility"
            active-value="private"
            inactive-value="public"
            active-color="#0D7377"
            inactive-color="#CBD5E0"
            :loading="toggleLoading?.[task.task_id]"
            data-testid="visibility-switch"
            @change="handleVisibilityChange"
            @click.stop
          />
          <span
            class="visibility-text"
            data-testid="visibility-tag"
          >
            {{ task.visibility === 'private' ? t('common.private') : t('common.public') }}
          </span>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus'
import {
  formatTime,
  formatSpecies,
  formatOrgan,
  getStatusText,
  getStatusDotColor,
  getProgressStatus,
  isRunningStatus,
} from '@/utils/format.js'

const props = defineProps({
  task: { type: Object, default: null },
  isLoggedIn: { type: Boolean, default: false },
  toggleLoading: { type: Object, default: () => ({}) },
  isTaskOwner: { type: Function, default: () => false },
})

const emit = defineEmits(['visibility-change'])

const router = useRouter()
const { t } = useI18n()

function handleBrowse() {
  if (!props.task) return
  const taskId = props.task.task_id || props.task.label
  if (taskId) {
    router.push(`/result/${taskId}`)
  }
}

function downloadFile(filename) {
  if (!props.task) return
  const taskId = props.task.task_id || props.task.label
  if (!taskId) return
  const url = `/api/tasks/${taskId}/download/${filename}`
  window.open(url, '_blank', 'noopener,noreferrer')
}

async function handleVisibilityChange(newVal) {
  if (!props.task) return
  emit('visibility-change', { task: props.task, newVal: newVal === 'public' })
}

function handleVisibilityRowClick() {
  if (!props.task) return
  handleVisibilityChange(props.task.visibility === 'private' ? 'public' : 'private')
}
</script>

<style scoped>
.task-detail {
  padding: var(--space-6);
}

.detail-title {
  margin: 0 0 20px;
  font-size: var(--font-size-title, 17px);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text);
}

.detail-empty {
  text-align: center;
  padding: 60px 0;
  color: var(--color-text-muted);
}

.detail-section {
  margin-bottom: 20px;
}

.info-section {
  background: var(--color-surface-2);
  border-radius: var(--radius-lg);
  padding: var(--space-4);
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 6px 0;
}

.detail-row + .detail-row {
  border-top: 1px solid var(--color-border-light);
}

.detail-row label {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-muted);
  flex-shrink: 0;
  margin-right: 12px;
}

.detail-row span {
  font-size: var(--font-size-sm);
  color: var(--color-text);
  text-align: right;
  word-break: break-all;
}

.status-section {
  padding: var(--space-4);
  background: var(--color-surface-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
}

.status-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.status-dot {
  width: 8px;
  height: 8px;
  border-radius: var(--radius-full);
  display: inline-block;
  flex-shrink: 0;
}

.status-text {
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-medium);
}

.status-finished { color: var(--color-success); }
.status-failed { color: var(--color-danger); }
.status-running { color: var(--color-accent-text); }
.status-queued { color: var(--color-text-muted); }
.status-timeout { color: var(--color-accent-text); }

.step-text {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
  margin: 8px 0 0;
}

.error-text {
  font-size: var(--font-size-sm);
  color: var(--color-danger);
  margin: 8px 0 0;
  padding: 8px;
  background: var(--color-danger-light);
  border-radius: var(--radius-sm);
}

.actions-section {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.browse-btn {
  width: 100%;
}

.download-buttons {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.download-buttons .el-button {
  width: 100%;
}

.visibility-section {
  padding: var(--space-4);
  background: var(--color-surface-2);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
}

.visibility-toggle {
  display: flex;
  align-items: center;
  gap: 12px;
}

.visibility-label {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-medium);
  color: var(--color-text-secondary);
}

.visibility-text {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
}

:deep(.el-button--primary) {
  background-color: var(--color-primary);
  border-color: var(--color-primary);
}

:deep(.el-button--primary:hover) {
  background-color: var(--color-primary-hover);
  border-color: var(--color-primary-hover);
}

/* Story 24.A2 (AC1/AC2): detail lives in the right sidebar which shrinks to
   40% on tablets (768–1023px, RightSidebar 24.A1), so the label-over-value
   stacking + ≥44px touch targets apply up to 1023px. Desktop ≥1024px
   unchanged. Review D1 — decision → extend mobile rules to tablet. */
@media (max-width: 1023px) {
  .detail-row {
    flex-direction: column;
    align-items: flex-start;
    gap: 2px;
  }

  .detail-row span {
    text-align: left;
  }

  .browse-btn,
  .download-buttons :deep(.el-button) {
    min-height: 44px;
  }

  .visibility-toggle {
    min-height: 44px;
    cursor: pointer;
  }
}
</style>
