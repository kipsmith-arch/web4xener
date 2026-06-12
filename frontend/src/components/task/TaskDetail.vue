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
        <div class="visibility-toggle">
          <span class="visibility-label">{{ t('task.detail.visibilityLabel') }}</span>
          <el-switch
            :model-value="task.visibility"
            active-value="private"
            inactive-value="public"
            active-color="#1E3A5F"
            inactive-color="#CBD5E0"
            :loading="toggleLoading?.[task.task_id]"
            data-testid="visibility-switch"
            @change="handleVisibilityChange"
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
  window.open(url, '_blank')
}

async function handleVisibilityChange(newVal) {
  if (!props.task) return
  emit('visibility-change', { task: props.task, newVal: newVal === 'public' })
}
</script>

<style scoped>
.task-detail {
  padding: 24px;
}

.detail-title {
  margin: 0 0 20px;
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.detail-empty {
  text-align: center;
  padding: 60px 0;
  color: #909399;
}

.detail-section {
  margin-bottom: 20px;
}

.info-section {
  background: #F7FAFC;
  border-radius: 8px;
  padding: 16px;
}

.detail-row {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  padding: 6px 0;
}

.detail-row + .detail-row {
  border-top: 1px solid #EDF2F7;
}

.detail-row label {
  font-size: 13px;
  font-weight: 500;
  color: #909399;
  flex-shrink: 0;
  margin-right: 12px;
}

.detail-row span {
  font-size: 13px;
  color: #303133;
  text-align: right;
  word-break: break-all;
}

.status-section {
  padding: 16px;
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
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
  border-radius: 50%;
  display: inline-block;
  flex-shrink: 0;
}

.status-text {
  font-size: 14px;
  font-weight: 500;
}

.status-finished { color: #67C23A; }
.status-failed { color: #F56C6C; }
.status-running { color: #409EFF; }
.status-queued { color: #909399; }
.status-timeout { color: #E6A23C; }

.step-text {
  font-size: 13px;
  color: #606266;
  margin: 8px 0 0;
}

.error-text {
  font-size: 13px;
  color: #F56C6C;
  margin: 8px 0 0;
  padding: 8px;
  background: #FEF0F0;
  border-radius: 4px;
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
  padding: 16px;
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 8px;
}

.visibility-toggle {
  display: flex;
  align-items: center;
  gap: 12px;
}

.visibility-label {
  font-size: 13px;
  font-weight: 500;
  color: #606266;
}

.visibility-text {
  font-size: 13px;
  color: #606266;
}

:deep(.el-button--primary) {
  background-color: #1E3A5F;
  border-color: #1E3A5F;
}

:deep(.el-button--primary:hover) {
  background-color: #2c4a72;
  border-color: #2c4a72;
}
</style>
