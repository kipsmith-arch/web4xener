/**
 * Story 24.0 hub — SiteFooter / LoginModal mobile adaptation tests (Task 3 / AC2).
 *
 * happy-dom does not apply CSS media queries, so the responsive behavior is
 * guarded two ways:
 *   1. Static source checks assert the mobile (@media max-width: 767px) rules
 *      exist with the required stacking / ≥44px touch-target declarations.
 *   2. Mount checks assert the components still render their desktop
 *      structure (data-testids intact) so the CSS-only adaptation cannot
 *      regress the desktop layout.
 */
import { describe, test, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mount } from '@vue/test-utils'
import SiteFooter from '@/components/layout/SiteFooter.vue'
import LoginModal from '@/components/LoginModal.vue'
import { mountWithI18n } from './_helpers/mountWithI18n'

const footerPath = resolve(__dirname, '../../src/components/layout/SiteFooter.vue')
const modalPath = resolve(__dirname, '../../src/components/LoginModal.vue')

vi.mock('@/api/auth', () => ({
  sendCode: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
  getMe: vi.fn(),
}))

vi.mock('@/composables/useAuth', () => ({
  useAuth: () => ({ login: vi.fn() }),
}))

describe('SiteFooter mobile adaptation (AC2)', () => {
  const src = readFileSync(footerPath, 'utf8')

  test('declares a mobile media query at max-width 767px', () => {
    expect(src).toMatch(/@media \(max-width: 767px\)/)
  })

  test('stacks foot-main vertically on mobile', () => {
    const mobileBlock = src.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock[1]).toMatch(/.foot-main[\s\S]*flex-direction: column/)
  })

  test('stacks foot-meta vertically on mobile', () => {
    const mobileBlock = src.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)
    expect(mobileBlock[1]).toMatch(/.foot-meta[\s\S]*flex-direction: column/)
  })

  test('mounts with the site-footer data-testid intact', () => {
    const wrapper = mountWithI18n(SiteFooter)
    expect(wrapper.find('[data-testid="site-footer"]').exists()).toBe(true)
    expect(wrapper.find('.foot-main').exists()).toBe(true)
    expect(wrapper.find('.foot-meta').exists()).toBe(true)
    wrapper.unmount()
  })
})

describe('LoginModal mobile adaptation (AC2)', () => {
  const src = readFileSync(modalPath, 'utf8')

  test('declares a mobile media query at max-width 767px', () => {
    expect(src).toMatch(/@media \(max-width: 767px\)/)
  })

  test('modal width narrows on mobile without horizontal overflow', () => {
    const mobileBlock = src.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock[1]).toMatch(/\.login-modal[\s\S]*width: calc\(100vw - 32px\)/)
    expect(mobileBlock[1]).toMatch(/max-width: 420px/)
  })

  test('email input and code inputs reach ≥44px height on mobile', () => {
    const mobileBlock = src.match(/@media \(max-width: 767px\) \{([\s\S]*?)\n\}/)
    expect(mobileBlock[1]).toMatch(/\.email-input[\s\S]*height: 44px/)
    expect(mobileBlock[1]).toMatch(/\.code-input[\s\S]*height: 44px/)
    expect(mobileBlock[1]).toMatch(/\.btn-primary[\s\S]*min-height: 44px/)
  })

  test('mounts with modal and email input when visible', () => {
    const wrapper = mountWithI18n(LoginModal, {
      props: { visible: true },
    })
    // LoginModal teleports to <body>.
    const body = document.body
    expect(body.querySelector('.login-modal')).not.toBeNull()
    expect(body.querySelector('[data-testid="email-input"]')).not.toBeNull()
    expect(body.querySelector('[data-testid="send-code-btn"]')).not.toBeNull()
    wrapper.unmount()
    // unmount removes teleported content
    expect(body.querySelector('.login-modal')).toBeNull()
  })

  test('mounts without body when hidden', () => {
    const wrapper = mountWithI18n(LoginModal, {
      props: { visible: false },
    })
    expect(wrapper.find('.login-overlay').exists()).toBe(false)
    wrapper.unmount()
  })
})
