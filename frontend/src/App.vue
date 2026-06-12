<template>
  <div id="app">
    <NavHeader
      v-if="!$route.meta.hideNavHeader"
      @login-click="showLoginModal = true"
      @logout="handleLogout"
    />
    <router-view :key="routerViewKey" />

    <LoginModal
      v-model:visible="showLoginModal"
      @login-success="handleLoginSuccess"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import NavHeader from '@/components/layout/NavHeader.vue'
import LoginModal from '@/components/LoginModal.vue'

const showLoginModal = ref(false)
const routerViewKey = ref(0)

const { logout, clearCachedTasks } = useAuth()
const router = useRouter()

function handleLoginSuccess(user) {
  clearCachedTasks()
  if (typeof user.is_admin === 'boolean' && user.is_admin) {
    router.push('/admin')
  } else {
    routerViewKey.value++
  }
}

async function handleLogout() {
  try {
    await logout()
    clearCachedTasks()
    router.push('/try')
  } catch (err) {
    console.error('Logout failed:', err)
    router.push('/try')
  }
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
