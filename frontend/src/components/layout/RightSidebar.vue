<template>
  <div class="right-sidebar" data-testid="right-sidebar">
    <div v-if="selectedTask" class="task-detail-placeholder">
      <h3>任务详情</h3>
      <p><strong>Label:</strong> {{ selectedTask.label ?? '-' }}</p>
      <p><strong>状态:</strong> {{ getStatusText(selectedTask.status) ?? '-' }}</p>
      <p><strong>提交时间:</strong> {{ formatTime(selectedTask.submitTime) ?? '-' }}</p>
      <el-button
        v-if="selectedTask.status === 'finished'"
        type="primary"
        style="background-color:#1E3A5F;border-color:#1E3A5F"
        @click="emit('view-result', selectedTask)"
      >
        浏览结果
      </el-button>
    </div>
    <div v-else class="form-placeholder">
      <el-empty description="选择任务以查看详情" />
      <p class="hint-text">或点击 [+提交新任务] 开始分析</p>
    </div>
  </div>
</template>

<script setup>
defineProps({
  selectedTask: { type: Object, default: null },
})

const emit = defineEmits(['view-result'])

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
.right-sidebar {
  width: 400px;
  flex-shrink: 0;
  border-left: 1px solid #E2E8F0;
  overflow-y: auto;
  background: #FFFFFF;
  height: 100%;
}

.task-detail-placeholder {
  padding: 24px;
}

.task-detail-placeholder h3 {
  margin: 0 0 16px;
  font-size: 16px;
  color: #303133;
}

.task-detail-placeholder p {
  margin: 0 0 10px;
  font-size: 14px;
  color: #606266;
}

.form-placeholder {
  padding: 60px 24px;
  text-align: center;
}

.hint-text {
  font-size: 13px;
  color: #909399;
  margin-top: 12px;
}
</style>
