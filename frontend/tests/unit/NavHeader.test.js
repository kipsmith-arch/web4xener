/**
 * Story 14.1 NavHeader Component Tests
 *
 * Tests for the navigation header component:
 *   - Back button visibility based on route name
 *   - Login/logout button rendering
 *   - User email display when logged in
 *   - Event emissions
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'

// ==================== Mocks ====================

const { mockPush, mockRoute, authState } = vi.hoisted(() => {
  return {
    mockPush: vi.fn(),
    mockRoute: { name: 'LabDashboard' },
    authState: {
      currentUser: { email: 'test@xener.com' },
      isLoggedIn: true,
    },
  }
})

vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
  useRouter: () => ({ push: mockPush }),
}))

vi.mock('@/composables/useAuth', () => ({
  useAuth: () => ({
    currentUser: authState.currentUser,
    isLoggedIn: ref(authState.isLoggedIn),
    // ref() makes Vue template reactivity work
  }),
}))

import NavHeader from '@/components/layout/NavHeader.vue'
import { mountWithI18n } from './_helpers/mountWithI18n'

// ==================== Helpers ====================

function createWrapper() {
  return mountWithI18n(NavHeader, {
    global: {
      stubs: {
        'el-header': { template: '<header><slot /></header>' },
        'el-button': { template: '<button class="el-button"><slot /></button>' },
      },
    },
  })
}

// ==================== Tests ====================

describe('NavHeader - Story 14.1', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRoute.name = 'LabDashboard'
    authState.isLoggedIn = true
    authState.currentUser = { email: 'test@xener.com' }
  })

  describe('back button visibility', () => {
    test('should NOT show back button on LabDashboard route', () => {
      mockRoute.name = 'LabDashboard'
      const wrapper = createWrapper()
      expect(wrapper.find('[data-testid="back-btn"]').exists()).toBe(false)
    })

    test('should show back button on ResultPage route', () => {
      mockRoute.name = 'ResultPage'
      const wrapper = createWrapper()
      expect(wrapper.find('[data-testid="back-btn"]').exists()).toBe(true)
    })

    test('should call router.push("/try") when back button is clicked', () => {
      mockRoute.name = 'ResultPage'
      const wrapper = createWrapper()
      wrapper.find('[data-testid="back-btn"]').trigger('click')
      expect(mockPush).toHaveBeenCalledWith('/try')
    })
  })

  describe('login/logout rendering', () => {
    test('should show login button when not logged in', () => {
      authState.isLoggedIn = false
      const wrapper = createWrapper()
      expect(wrapper.find('[data-testid="login-trigger"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="logout-btn"]').exists()).toBe(false)
    })

    test('should show user email and logout button when logged in', () => {
      authState.isLoggedIn = true
      const wrapper = createWrapper()
      expect(wrapper.find('[data-testid="user-email"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="user-email"]').text()).toBe('test@xener.com')
      expect(wrapper.find('[data-testid="logout-btn"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="login-trigger"]').exists()).toBe(false)
    })

    test('should emit "login-click" when login button is clicked', () => {
      authState.isLoggedIn = false
      const wrapper = createWrapper()
      wrapper.find('[data-testid="login-trigger"]').trigger('click')
      expect(wrapper.emitted('login-click')).toBeTruthy()
      expect(wrapper.emitted('login-click')).toHaveLength(1)
    })

    test('should emit "logout" when logout button is clicked', () => {
      authState.isLoggedIn = true
      const wrapper = createWrapper()
      wrapper.find('[data-testid="logout-btn"]').trigger('click')
      expect(wrapper.emitted('logout')).toBeTruthy()
      expect(wrapper.emitted('logout')).toHaveLength(1)
    })
  })
})
