/**
 * Story 24.C2 — AdminPage mobile adaptation tests (Task 1 / AC1).
 *
 * happy-dom does not apply CSS media queries, so the responsive behavior is
 * guarded two ways (same style as 24.C1 Landing/CitePage tests):
 *   1. Static source checks using the _helpers/css.js extractBlock (balanced-
 *      brace parser — NOT the \n\}-regex) assert the mobile-first grid
 *      (base single column / ≥768px two columns / ≥1024px three columns),
 *      the tightened mobile padding, and the ≥44px back-btn touch target.
 *   2. A mount check asserts the three admin cards render with their
 *      data-testids intact and no hard `min-width: 280px` remains.
 */
import { describe, test, expect, vi } from 'vitest'
import { ref } from 'vue'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mountWithI18n } from './_helpers/mountWithI18n'
import { extractBlock } from './_helpers/css'

const adminPath = resolve(__dirname, '../../src/components/AdminPage.vue')
const src = readFileSync(adminPath, 'utf8')

// ==================== Mocks ====================

const { authState } = vi.hoisted(() => {
  return {
    authState: {
      isAdmin: true,
    },
  }
})

vi.mock('@/composables/useAuth', () => ({
  useAuth: () => ({
    isAdmin: ref(authState.isAdmin),
    checkAuth: vi.fn(() => Promise.resolve()),
  }),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({
    push: vi.fn(),
  }),
}))

import AdminPage from '@/components/AdminPage.vue'

function createWrapper() {
  return mountWithI18n(AdminPage, {
    global: {
      stubs: {
        'el-card': {
          template: '<div class="el-card"><header><slot name="header" /></header><slot /></div>',
        },
        'el-icon': { template: '<span class="el-icon"><slot /></span>' },
        'el-button': { template: '<button class="el-button"><slot /></button>' },
      },
    },
  })
}

// ==================== Tests ====================

describe('AdminPage mobile adaptation (AC1)', () => {
  test('admin-cards is a mobile-first grid: single column at base', () => {
    const cards = extractBlock(src, '.admin-cards')
    expect(cards).not.toBeNull()
    expect(cards).toMatch(/grid-template-columns:\s*1fr;/)
  })

  test('admin-cards restores two columns at ≥768px (tablet tier)', () => {
    const tablet = extractBlock(src, '@media (min-width: 768px)')
    expect(tablet).not.toBeNull()
    expect(tablet).toMatch(/\.admin-cards[\s\S]*?grid-template-columns:\s*repeat\(2,\s*1fr\);/)
  })

  test('admin-cards restores three columns at ≥1024px (desktop tier)', () => {
    const desktop = extractBlock(src, '@media (min-width: 1024px)')
    expect(desktop).not.toBeNull()
    expect(desktop).toMatch(/\.admin-cards[\s\S]*?grid-template-columns:\s*repeat\(3,\s*1fr\);/)
  })

  test('admin-card no longer carries the min-width: 280px hard floor', () => {
    expect(src).not.toMatch(/min-width:\s*280px/)
    const card = extractBlock(src, '.admin-card')
    expect(card).not.toBeNull()
    expect(card).toMatch(/min-width:\s*0;/)
  })

  test('admin-page padding tightens on mobile and loosens at ≥768px', () => {
    const page = extractBlock(src, '.admin-page')
    expect(page).not.toBeNull()
    expect(page).toMatch(/padding:\s*24px 16px;/)
    const tablet = extractBlock(src, '@media (min-width: 768px)')
    expect(tablet).toMatch(/\.admin-page[\s\S]*?padding:\s*40px 20px;/)
  })

  test('back-btn reaches ≥44×44px touch target on mobile only', () => {
    const mobile = extractBlock(src, '@media (max-width: 767px)')
    expect(mobile).not.toBeNull()
    expect(mobile).toMatch(/\.back-btn[\s\S]*?min-width:\s*44px;/)
    expect(mobile).toMatch(/\.back-btn[\s\S]*?min-height:\s*44px;/)
  })

  test('mobile tier uses max-width: 767px (contract §1.1 — never 768px)', () => {
    expect(src).toMatch(/@media \(max-width: 767px\)/)
    expect(src).not.toMatch(/@media \(max-width: 768px\)/)
  })

  test('mounts the three admin cards with intact data-testids', () => {
    const wrapper = createWrapper()
    expect(wrapper.find('[data-testid="admin-page"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="admin-card-status"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="admin-card-users"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="admin-card-tasks"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="back-btn"]').exists()).toBe(true)
    expect(wrapper.findAll('.admin-card').length).toBe(3)
    wrapper.unmount()
  })
})
