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
              <el-empty description="暂无任务，请提交新任务" />
            </el-card>
          </el-col>
        </el-row>
      </el-main>
    </el-container>

    <TaskSubmitModal
      v-model:visible="showTaskModal"
      @submit="handleTaskSubmit"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import TaskSubmitModal from './components/TaskSubmitModal.vue'

const showTaskModal = ref(false)

function handleTaskSubmit() {
  console.log('任务提交成功')
}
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
