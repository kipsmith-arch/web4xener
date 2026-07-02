/**
 * mountWithI18n — unit test helper for components that use $t()
 *
 * Spec 1A: tests should NOT read from localStorage (deterministic).
 * vue-i18n's createI18n with `legacy:false` defaults the locale to the
 * value set at i18n/index.js construction time, so as long as no test
 * or fixture writes `localStorage.locale = 'zh-CN'` before the import,
 * every test sees en-US by default. Tests that need a specific locale
 * can still override via `options.i18n.locale` once vue-i18n supports
 * the runtime locale setter, or via a fresh i18n instance.
 *
 * Version 2 (Story 18.A1): Also installs Pinia so components using
 * useReportStore can mount in tests.
 *
 * If a test needs to inject a specific Pinia instance (e.g. the same
 * one populated via setActivePinia/createPinia), pass it via
 * options.pinia, and mountWithI18n will use that instead of creating
 * a new one. This ensures the component sees the same store state.
 *
 * NOTE: ElementPlus is NOT auto-installed here to avoid conflicts
 * with test files that mock element-plus. Tests that need Element Plus
 * components should pass ElementPlus as a plugin in their own mount
 * call: mountWithI18n(Component, { plugins: [ElementPlus] }).
 */
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import i18n from '@/i18n'

export function mountWithI18n(component, options = {}) {
  const { global = {}, pinia, ...rest } = options
  const existingPlugins = global.plugins || []
  const piniaInstance = pinia || createPinia()
  return mount(component, {
    ...rest,
    global: {
      ...global,
      plugins: [i18n, piniaInstance, ...existingPlugins],
    },
  })
}

export default mountWithI18n
