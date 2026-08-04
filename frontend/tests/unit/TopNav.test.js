/**
 * TopNav Component Tests
 *
 * Tests for the shared hybrid top navigation bar:
 *   - Renders the four route links (Home / Try / Cite / Gene Table)
 *   - Login/logout button rendering + user email display
 *   - Event emissions (login-click / logout)
 *
 * Replaces the retired NavHeader.test.js (NavHeader.vue was removed when the
 * app consolidated to a single shared TopNav across all non-result routes).
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'

// ==================== Mocks ====================

const { authState } = vi.hoisted(() => {
  return {
    authState: {
      currentUser: { email: 'test@xener.com' },
      isLoggedIn: true,
    },
  }
})

vi.mock('@/composables/useAuth', () => ({
  useAuth: () => ({
    currentUser: authState.currentUser,
    isLoggedIn: ref(authState.isLoggedIn),
  }),
}))

import TopNav from '@/components/layout/TopNav.vue'
import { mountWithI18n } from './_helpers/mountWithI18n'

// ==================== Helpers ====================

// RouterLink stub: forwards `to` to a data attribute so tests can assert
// the destination without a real router. class/data-testid fall through
// (inheritAttrs default) onto the rendered <a>.
function createWrapper() {
  return mountWithI18n(TopNav, {
    global: {
      stubs: {
        RouterLink: {
          name: 'RouterLink',
          props: ['to'],
          template: '<a class="router-link" :data-to="to"><slot /></a>',
        },
      },
    },
  })
}

// ==================== Tests ====================

describe('TopNav', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authState.isLoggedIn = true
    authState.currentUser = { email: 'test@xener.com' }
  })

  describe('nav links', () => {
    test('renders exactly four nav links', () => {
      const wrapper = createWrapper()
      expect(wrapper.findAll('.nav-link')).toHaveLength(4)
    })

    test('points each nav link to the correct route', () => {
      const wrapper = createWrapper()
      expect(wrapper.find('[data-testid="nav-home"]').attributes('data-to')).toBe('/')
      expect(wrapper.find('[data-testid="nav-try"]').attributes('data-to')).toBe('/try')
      expect(wrapper.find('[data-testid="nav-cite"]').attributes('data-to')).toBe('/cite')
      expect(wrapper.find('[data-testid="nav-gene-table"]').attributes('data-to')).toBe('/gene-table')
    })

    test('brand logo links back to home', () => {
      const wrapper = createWrapper()
      expect(wrapper.find('[data-testid="logo-home"]').attributes('data-to')).toBe('/')
    })
  })

  describe('login/logout rendering', () => {
    test('shows login button when not logged in', () => {
      authState.isLoggedIn = false
      const wrapper = createWrapper()
      expect(wrapper.find('[data-testid="login-trigger"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="logout-btn"]').exists()).toBe(false)
    })

    test('shows user email and logout button when logged in', () => {
      const wrapper = createWrapper()
      expect(wrapper.find('[data-testid="user-email"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="user-email"]').text()).toBe('test@xener.com')
      expect(wrapper.find('[data-testid="logout-btn"]').exists()).toBe(true)
      expect(wrapper.find('[data-testid="login-trigger"]').exists()).toBe(false)
    })

    test('emits "login-click" when login button is clicked', () => {
      authState.isLoggedIn = false
      const wrapper = createWrapper()
      wrapper.find('[data-testid="login-trigger"]').trigger('click')
      expect(wrapper.emitted('login-click')).toBeTruthy()
      expect(wrapper.emitted('login-click')).toHaveLength(1)
    })

    test('emits "logout" when logout button is clicked', () => {
      const wrapper = createWrapper()
      wrapper.find('[data-testid="logout-btn"]').trigger('click')
      expect(wrapper.emitted('logout')).toBeTruthy()
      expect(wrapper.emitted('logout')).toHaveLength(1)
    })
  })

  describe('hamburger menu (Story 24.0 / AC2)', () => {
    test('renders a hamburger button with aria-expanded="false" and an aria-label', () => {
      const wrapper = createWrapper()
      const hamburger = wrapper.find('[data-testid="nav-hamburger"]')
      expect(hamburger.exists()).toBe(true)
      expect(hamburger.attributes('aria-expanded')).toBe('false')
      expect(hamburger.attributes('aria-label')).toBeTruthy()
      expect(hamburger.attributes('type')).toBe('button')
    })

    test('clicking the hamburger expands the menu (aria-expanded + open class)', async () => {
      const wrapper = createWrapper()
      const hamburger = wrapper.find('[data-testid="nav-hamburger"]')
      await hamburger.trigger('click')
      expect(hamburger.attributes('aria-expanded')).toBe('true')
      expect(wrapper.find('.nav-links').classes()).toContain('nav-links--open')
    })

    test('clicking the hamburger again collapses the menu', async () => {
      const wrapper = createWrapper()
      const hamburger = wrapper.find('[data-testid="nav-hamburger"]')
      await hamburger.trigger('click')
      await hamburger.trigger('click')
      expect(hamburger.attributes('aria-expanded')).toBe('false')
      expect(wrapper.find('.nav-links').classes()).not.toContain('nav-links--open')
    })

    test('clicking a nav link (inside nav-links) closes the menu', async () => {
      const wrapper = createWrapper()
      await wrapper.find('[data-testid="nav-hamburger"]').trigger('click')
      expect(wrapper.find('.nav-links').classes()).toContain('nav-links--open')
      await wrapper.find('.nav-links').trigger('click')
      expect(wrapper.find('.nav-links').classes()).not.toContain('nav-links--open')
    })

    test('mobile styles keep the four desktop nav links in the DOM', () => {
      const wrapper = createWrapper()
      expect(wrapper.findAll('.nav-link')).toHaveLength(4)
    })
  })
})
