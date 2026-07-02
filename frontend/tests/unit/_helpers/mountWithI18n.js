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
 */
import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import i18n from '@/i18n'

export function mountWithI18n(component, options = {}) {
  const { global = {}, ...rest } = options
  const existingPlugins = global.plugins || []
  return mount(component, {
    ...rest,
    global: {
      ...global,
      plugins: [i18n, createPinia(), ...existingPlugins],
    },
  })
}

export default mountWithI18n
