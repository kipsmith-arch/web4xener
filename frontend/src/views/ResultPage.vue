<template>
  <el-main>
    <div v-if="loading" v-loading="loading" class="result-loading">
      <span>加载中...</span>
    </div>
    <div v-else-if="error" class="result-error">
      <el-empty description="任务未找到">
        <el-button type="primary" @click="router.push('/')">返回主页</el-button>
      </el-empty>
    </div>
    <div v-else class="result-page" data-testid="result-page">
      <h2 class="result-title">{{ taskDetail?.label || '任务结果' }}</h2>
      <div class="result-info">
        <div class="result-info__row">
          <span class="result-info__label">Task ID:</span>
          <span class="result-info__value">{{ taskId }}</span>
        </div>
        <div class="result-info__row">
          <span class="result-info__label">Organ:</span>
          <span class="result-info__value">{{ taskDetail?.organ || '-' }}</span>
        </div>
        <div class="result-info__row">
          <span class="result-info__label">Status:</span>
          <span class="result-info__value">{{ taskDetail?.status || '-' }}</span>
        </div>
      </div>

      <!-- 视图插槽：后续 stories 填充 UMAP/Graph/Table -->
      <div class="result-views-placeholder">
        <el-card>
          <template #header>
            <span>可视化视图</span>
          </template>
          <el-empty description="UMAP / 关系图 / 证据表将在后续迭代中实现" />
        </el-card>
      </div>
    </div>
  </el-main>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'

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

onMounted(async () => {
  try {
    const res = await axios.get(`/api/tasks/${props.taskId}`)
    taskDetail.value = res.data
  } catch (err) {
    console.error('Failed to load task detail:', err)
    error.value = true
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.result-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 20px;
}

.result-title {
  font-size: 22px;
  font-weight: 600;
  color: #1E3A5F;
  margin: 0 0 20px 0;
}

.result-info {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-bottom: 24px;
  padding: 16px;
  background: #F7FAFC;
  border-radius: 8px;
  border: 1px solid #E2E8F0;
}

.result-info__row {
  display: flex;
  gap: 8px;
  font-size: 14px;
}

.result-info__label {
  color: #606266;
  flex-shrink: 0;
  min-width: 80px;
}

.result-info__value {
  color: #303133;
}

.result-views-placeholder {
  margin-top: 20px;
}

.result-loading {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 200px;
}

.result-error {
  padding: 40px 0;
}

.el-main {
  padding: 20px;
}
</style>
