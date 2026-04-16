<template>
  <div id="app">
    <el-container>
      <el-header>
        <div class="header-content">
          <h1>Xener Web - 生信算法应用</h1>
          <el-button type="primary" @click="showTaskModal = true">
            + 提交任务
          </el-button>
        </div>
      </el-header>
      <el-main>
        <el-row :gutter="20">
          <el-col :span="24">
            <el-card>
              <template #header>
                <span>任务列表</span>
              </template>
              <el-table :data="taskList" style="width: 100%" v-loading="loadingTasks">
                <el-table-column prop="submitTime" label="提交时间" width="180">
                  <template #default="{ row }">
                    {{ formatTime(row.submitTime) }}
                  </template>
                </el-table-column>
                <el-table-column prop="label" label="标签" />
                <el-table-column prop="organ" label="组织" width="100" />
                <el-table-column prop="model_species" label="参考物种">
                  <template #default="{ row }">
                    {{ (row.model_species || []).join(', ') }}
                  </template>
                </el-table-column>
                <el-table-column prop="status" label="状态" width="100">
                  <template #default="{ row }">
                    <el-tag :type="getStatusType(row.status)">{{ getStatusText(row.status) }}</el-tag>
                  </template>
                </el-table-column>
                <el-table-column label="操作" width="120">
                  <template #default="{ row }">
                    <el-button
                      v-if="row.status === 'finished'"
                      type="primary"
                      size="small"
                      @click="viewResult(row)"
                    >
                      浏览
                    </el-button>
                  </template>
                </el-table-column>
              </el-table>
              <el-empty v-if="!loadingTasks && taskList.length === 0" description="暂无任务，请提交新任务" />
            </el-card>
          </el-col>
        </el-row>
      </el-main>
    </el-container>

    <TaskSubmitModal
      v-model:visible="showTaskModal"
      @submit="handleTaskSubmit"
    />

    <ResultDisplayModal
      v-model:visible="showResultModal"
      :task-info="currentTaskInfo"
    />
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import axios from 'axios'
import TaskSubmitModal from './components/TaskSubmitModal.vue'
import ResultDisplayModal from './components/ResultDisplayModal.vue'

const showTaskModal = ref(false)
const showResultModal = ref(false)
const taskList = ref([])
const currentTaskInfo = ref({})
const loadingTasks = ref(false)

// 加载任务列表
async function loadTaskList() {
  loadingTasks.value = true
  try {
    const response = await axios.get('/api/tasks')
    taskList.value = response.data.tasks || []
  } catch (error) {
    console.error('加载任务列表失败:', error)
    ElMessage.error('加载任务列表失败，请稍后重试')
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
    finished: '成功',
    failed: '失败',
    running: '进行中',
    queued: '排队中',
    timeout: '超时'
  }
  return map[status] || status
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
    console.error('获取任务详情失败:', error)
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
  console.log('任务提交成功')
  loadTaskList()
}

// 页面加载时获取任务列表
onMounted(() => {
  loadTaskList()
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
}

.header-content {
  display: flex;
  justify-content: space-between;
  align-items: center;
  width: 100%;
}

.el-header h1 {
  margin: 0;
}

.el-main {
  padding: 20px;
}
</style>
