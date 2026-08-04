/**
 * useBreakpoint — responsive breakpoint composable (Story 24.0 hub / AC1).
 *
 * Module-level `ref()` singleton (same pattern as `useAuth.js`), NOT a Pinia
 * store (AGENTS.md: Pinia is limited to ReportPage's useReportStore). Every
 * consumer shares the same reactive state, so a single matchMedia listener
 * pair drives the whole app.
 *
 * Tiers (AD-36 / UX-DR24, contract in docs/mobile-contract.md):
 *   mobile  → width < 768px
 *   tablet  → 768px ≤ width < 1024px
 *   desktop → width ≥ 1024px
 *
 * The two queries use the breakpoint tokens defined in design-tokens.css
 * (--bp-tablet / --bp-desktop), read via getComputedStyle at init with a
 * hard fallback so SSR / test environments that lack matchMedia degrade to
 * the desktop state instead of throwing.
 *
 * Exposed API (module-scope refs, returned as-is so destructuring keeps
 * reactivity):
 *   { isMobile, isTablet, isDesktop, current, isReady }
 *     current: 'mobile' | 'tablet' | 'desktop'
 */
import { ref } from 'vue'

const DEFAULT_TABLET = '768px'
const DEFAULT_DESKTOP = '1024px'

const isMobile = ref(false)
const isTablet = ref(false)
const isDesktop = ref(false)
const current = ref('desktop')
const isReady = ref(false)

let mqTablet = null
let mqDesktop = null
let bound = false

function readToken(name, fallback) {
  if (
    typeof window !== 'undefined' &&
    window.getComputedStyle &&
    typeof document !== 'undefined' &&
    document.documentElement
  ) {
    try {
      const value = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim()
      if (value) return value
    } catch {
      // fall through to the default
    }
  }
  return fallback
}

function evaluate() {
  const tabletMatches = mqTablet ? mqTablet.matches : false
  const desktopMatches = mqDesktop ? mqDesktop.matches : false
  isMobile.value = !tabletMatches
  isTablet.value = tabletMatches && !desktopMatches
  isDesktop.value = desktopMatches
  current.value = desktopMatches ? 'desktop' : tabletMatches ? 'tablet' : 'mobile'
}

function onChange() {
  evaluate()
}

function init() {
  if (isReady.value) return

  // SSR / test environments without matchMedia: degrade to desktop.
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    isMobile.value = false
    isTablet.value = false
    isDesktop.value = true
    current.value = 'desktop'
    isReady.value = true
    return
  }

  const tabletQuery = `(min-width: ${readToken('--bp-tablet', DEFAULT_TABLET)})`
  const desktopQuery = `(min-width: ${readToken('--bp-desktop', DEFAULT_DESKTOP)})`
  mqTablet = window.matchMedia(tabletQuery)
  mqDesktop = window.matchMedia(desktopQuery)

  evaluate()
  isReady.value = true

  if (bound) return
  bound = true
  const hasAddEventListener = typeof mqTablet.addEventListener === 'function'
  const hasLegacyListener = typeof mqTablet.addListener === 'function'
  if (hasAddEventListener) {
    mqTablet.addEventListener('change', onChange)
    mqDesktop.addEventListener('change', onChange)
  } else if (hasLegacyListener) {
    mqTablet.addListener(onChange)
    mqDesktop.addListener(onChange)
  }
}

init()

export function useBreakpoint() {
  return { isMobile, isTablet, isDesktop, current, isReady }
}

// Test hook: re-read tokens and re-evaluate against the current matchMedia
// stubs. Module-private by design — used only by unit tests to re-sync after
// swapping the matchMedia implementation.
export function __resetBreakpoint() {
  mqTablet = null
  mqDesktop = null
  isReady.value = false
  init()
}
