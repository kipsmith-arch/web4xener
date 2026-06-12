/**
 * vue-i18n singleton instance
 *
 * Spec 1A — frontend i18n infrastructure.
 *
 * - Composition mode (`legacy: false`) so templates use `{{ $t('key') }}`
 *   and JS modules use `i18n.global.t('key')`.
 * - `globalInjection: true` so `$t` is auto-injected into templates.
 * - `fallbackLocale: 'en-US'` so missing keys never error.
 * - Initial locale is read from `localStorage.locale` if present,
 *   otherwise defaults to `en-US`.
 *
 * The Element Plus locale is intentionally NOT bound here — App.vue owns
 * the `<el-config-provider :locale="elLocale">` binding so the EP locale
 * follows i18n changes reactively.
 */
import { createI18n } from 'vue-i18n'

import enUS from './locales/en-US.js'
import zhCN from './locales/zh-CN.js'

export const SUPPORTED_LOCALES = ['en-US', 'zh-CN']

function readInitialLocale() {
  try {
    if (typeof localStorage === 'undefined') return 'en-US'
    const stored = localStorage.getItem('locale')
    if (stored && SUPPORTED_LOCALES.includes(stored)) return stored
    if (stored && typeof console !== 'undefined') {
      console.warn(`[i18n] discarding unsupported stored locale: ${stored}`)
    }
  } catch {
    // localStorage access can throw (Safari private mode, sandboxed iframes).
  }
  return 'en-US'
}

const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: readInitialLocale(),
  fallbackLocale: 'en-US',
  messages: {
    'en-US': enUS,
    'zh-CN': zhCN,
  },
})

export default i18n
