import { ref, computed } from 'vue'
import * as authApi from '../api/auth'

const currentUser = ref(null)
const authLoading = ref(false)

export function useAuth() {
  const isLoggedIn = computed(() => currentUser.value !== null)
  const isAdmin = computed(() => currentUser.value?.is_admin ?? false)

  async function sendCode(email) {
    return await authApi.sendCode(email)
  }

  async function login(email, code) {
    const response = await authApi.login(email, code)
    const { token, user } = response.data
    localStorage.setItem('xener_token', token)
    currentUser.value = user
    return user
  }

  async function logout() {
    try {
      await authApi.logout()
    } catch {
      // 即使服务端登出失败，也清除本地状态
    }
    localStorage.removeItem('xener_token')
    currentUser.value = null
  }

  async function checkAuth() {
    const token = localStorage.getItem('xener_token')
    if (!token) {
      currentUser.value = null
      return
    }
    try {
      const response = await authApi.getMe()
      currentUser.value = response.data
    } catch (err) {
      if (err.response?.status === 401) {
        localStorage.removeItem('xener_token')
        currentUser.value = null
      }
      // 网络错误静默保留 token（spec 静默降级策略）
    }
  }

  function clearCachedTasks() {
    try {
      const keys = Object.keys(localStorage)
      for (const key of keys) {
        if (key.startsWith('task_list:')) {
          localStorage.removeItem(key)
        }
      }
    } catch {
      // localStorage 不可用时静默失败
    }
  }

  return {
    currentUser,
    authLoading,
    isLoggedIn,
    isAdmin,
    sendCode,
    login,
    logout,
    checkAuth,
    clearCachedTasks,
  }
}
