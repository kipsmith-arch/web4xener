<template>
  <div id="app">
    <NavHeader @login-click="showLoginModal = true" @logout="handleLogout" />
    <router-view :key="routerViewKey" @submit-task="showTaskModal = true" />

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
import { ref, provide } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import NavHeader from '@/components/layout/NavHeader.vue'
import TaskSubmitModal from '@/components/TaskSubmitModal.vue'
import ResultDisplayModal from '@/components/ResultDisplayModal.vue'
import LoginModal from '@/components/LoginModal.vue'

const showTaskModal = ref(false)
const showResultModal = ref(false)
const showLoginModal = ref(false)
const currentTaskInfo = ref({})
const routerViewKey = ref(0)

provide('resultDisplay', { showResultModal, currentTaskInfo })

const { currentUser, isLoggedIn, logout, clearCachedTasks } = useAuth()
const router = useRouter()

function handleTaskSubmit() {
  routerViewKey.value++
}

function handleLoginSuccess(user) {
  clearCachedTasks()
  if (user.is_admin) {
    router.push('/admin')
  } else {
    routerViewKey.value++
  }
}

async function handleLogout() {
  await logout()
  clearCachedTasks()
  router.push('/')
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
  display: flex;
  align-items: center;
}

.el-main {
  padding: 20px;
}
</style>
