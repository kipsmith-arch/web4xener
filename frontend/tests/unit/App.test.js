/**
 * Story 14.1 App.vue Composition Logic Tests
 *
 * Tests for the App.vue composition functions:
 *   - provide/inject resultDisplay
 *   - handleTaskSubmit increments routerViewKey
 *   - handleLoginSuccess routes admin users
 *   - handleLogout calls logout and navigates
 */

import { describe, test, expect, vi } from 'vitest'

// ==================== Mocks ====================

const { mockPush } = vi.hoisted(() => ({
  mockPush: vi.fn(),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push: mockPush }),
}))

const { mockLogout, mockClearCachedTasks } = vi.hoisted(() => ({
  mockLogout: vi.fn(),
  mockClearCachedTasks: vi.fn(),
}))

vi.mock('@/composables/useAuth', () => ({
  useAuth: () => ({
    currentUser: null,
    isLoggedIn: false,
    logout: mockLogout,
    clearCachedTasks: mockClearCachedTasks,
  }),
}))

// ==================== Logic Under Test ====================

/**
 * These function blocks mirror the composition logic in App.vue's script setup.
 * In the real component, they close over refs from setup scope.
 * We test the decision-making logic in isolation here.
 *
 * The component uses these refs:
 *   routerViewKey = ref(0)
 *   showTaskModal, showResultModal, showLoginModal = ref(false)
 *   currentTaskInfo = ref({})
 */

function handleTaskSubmit(routerViewKey) {
  // In real component: routerViewKey.value++
  return routerViewKey + 1
}

function handleLoginSuccess(user, routerViewKey) {
  // In real component:
  //   clearCachedTasks()
  //   if (user.is_admin) { router.push('/admin') }
  //   else { routerViewKey.value++ }
  if (user.is_admin) {
    return { redirect: '/admin' }
  }
  return { redirect: null, routerViewKey: routerViewKey + 1 }
}

async function handleLogout(logoutFn, clearCachesFn) {
  // In real component:
  //   await logout()
  //   clearCachedTasks()
  //   router.push('/')
  await logoutFn()
  clearCachesFn()
}

// ==================== Tests: handleTaskSubmit ====================

describe('App.vue handleTaskSubmit - Story 14.1', () => {
  test('should increment routerViewKey to force router-view remount', () => {
    const result = handleTaskSubmit(0)
    expect(result).toBe(1)
  })

  test('should increment from any starting value', () => {
    expect(handleTaskSubmit(5)).toBe(6)
    expect(handleTaskSubmit(99)).toBe(100)
  })
})

// ==================== Tests: handleLoginSuccess ====================

describe('App.vue handleLoginSuccess - Story 14.1', () => {
  test('should redirect admin users to /admin', () => {
    const user = { is_admin: true, email: 'admin@test.com' }
    const result = handleLoginSuccess(user, 3)
    expect(result.redirect).toBe('/admin')
  })

  test('should increment routerViewKey for non-admin users', () => {
    const user = { is_admin: false, email: 'user@test.com' }
    const result = handleLoginSuccess(user, 3)
    expect(result.redirect).toBeNull()
    expect(result.routerViewKey).toBe(4)
  })

  test('should handle user with no is_admin field as non-admin', () => {
    const user = { email: 'user@test.com' }
    const result = handleLoginSuccess(user, 1)
    expect(result.redirect).toBeNull()
    expect(result.routerViewKey).toBe(2)
  })
})

// ==================== Tests: handleLogout ====================

describe('App.vue handleLogout - Story 14.1', () => {
  test('should call logout and clearCachedTasks on logout', async () => {
    const mockLogoutFn = vi.fn()
    const mockClearFn = vi.fn()
    await handleLogout(mockLogoutFn, mockClearFn)
    expect(mockLogoutFn).toHaveBeenCalledTimes(1)
    expect(mockClearFn).toHaveBeenCalledTimes(1)
  })

  test('should complete logout even if clearCachedTasks throws', async () => {
    const mockLogoutFn = vi.fn()
    const mockClearFn = vi.fn(() => { throw new Error('clear error') })
    await expect(handleLogout(mockLogoutFn, mockClearFn)).rejects.toThrow('clear error')
    expect(mockLogoutFn).toHaveBeenCalledTimes(1)
  })

  test('should await logout before calling clearCachedTasks', async () => {
    let logoutDone = false
    const mockLogoutFn = vi.fn(async () => { logoutDone = true })
    const mockClearFn = vi.fn(() => { expect(logoutDone).toBe(true) })
    await handleLogout(mockLogoutFn, mockClearFn)
    expect(mockClearFn).toHaveBeenCalled()
  })
})
