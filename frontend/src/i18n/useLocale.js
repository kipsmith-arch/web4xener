/**
 * useLocale() composable
 *
 * Returns `{ locale, setLocale(l) }`. The locale ref is a read-only
 * live read of the i18n singleton's reactive `global.locale` — use
 * `setLocale(l)` (the only supported mutation path) to change it.
 *
 * `setLocale` is the single source of truth for changing the app
 * language: it updates vue-i18n AND persists to `localStorage` so the
 * choice survives a reload. The Element Plus locale is bound in
 * App.vue via `<el-config-provider :locale="elLocale">` and reacts
 * automatically to the same `i18n.global.locale.value` change.
 *
 * Note: number/datetime `i18n.global.numberFormat` / `datetimeFormat`
 * are not yet wired in this spec; if a later spec adds them, this
 * composable will need to also update those locales to stay in sync.
 */
import { computed } from 'vue'
import i18n from './index.js'

const SUPPORTED_LOCALES = ['en-US', 'zh-CN']

export function useLocale() {
  // Read-only: forcing callers through setLocale() ensures persistence
  // and validation in one place.
  const locale = computed(() => i18n.global.locale.value)

  function setLocale(l) {
    if (!SUPPORTED_LOCALES.includes(l)) {
      if (typeof console !== 'undefined') {
        console.warn(`[useLocale] refusing unsupported locale: ${l}`)
      }
      return
    }
    i18n.global.locale.value = l
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('locale', l)
      }
    } catch {
      // localStorage write can throw (quota, private mode); tolerate.
    }
  }

  return { locale, setLocale }
}
