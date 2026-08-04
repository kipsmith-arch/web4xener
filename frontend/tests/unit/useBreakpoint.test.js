/**
 * Story 24.0 hub — useBreakpoint tests (Task 2 / AC1).
 *
 * The composable is a module-level `ref()` singleton that initializes at
 * import time, so each test resets the module registry and re-imports after
 * installing the desired matchMedia stub. `matches` is a getter driven by a
 * mutable `width` so a dispatched change event can simulate a live resize.
 *
 * Pinia constraint (AGENTS.md): the composable must be a ref() singleton,
 * never a Pinia store — asserted by a static source check at the bottom.
 */
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'

let width = 1280
let changeHandlers = []

function installMatchMedia() {
  changeHandlers = []
  vi.stubGlobal('matchMedia', (query) => {
    const min = parseInt(query.match(/(\d+)px/)[1], 10)
    return {
      get matches() { return width >= min },
      media: query,
      addEventListener: (_evt, cb) => changeHandlers.push(cb),
      addListener: (_evt, cb) => changeHandlers.push(cb),
      removeEventListener: () => {},
      removeListener: () => {},
    }
  })
}

async function loadBreakpoint() {
  vi.resetModules()
  const mod = await import('@/composables/useBreakpoint')
  return mod.useBreakpoint()
}

beforeEach(() => {
  width = 1280
  vi.unstubAllGlobals()
  installMatchMedia()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('useBreakpoint three-state tiers', () => {
  test('mobile (<768px): isMobile=true, current="mobile"', async () => {
    width = 375
    const bp = await loadBreakpoint()
    expect(bp.isMobile.value).toBe(true)
    expect(bp.isTablet.value).toBe(false)
    expect(bp.isDesktop.value).toBe(false)
    expect(bp.current.value).toBe('mobile')
  })

  test('tablet (768–1023px): isTablet=true, current="tablet"', async () => {
    width = 900
    const bp = await loadBreakpoint()
    expect(bp.isMobile.value).toBe(false)
    expect(bp.isTablet.value).toBe(true)
    expect(bp.isDesktop.value).toBe(false)
    expect(bp.current.value).toBe('tablet')
  })

  test('desktop (≥1024px): isDesktop=true, current="desktop"', async () => {
    width = 1440
    const bp = await loadBreakpoint()
    expect(bp.isMobile.value).toBe(false)
    expect(bp.isTablet.value).toBe(false)
    expect(bp.isDesktop.value).toBe(true)
    expect(bp.current.value).toBe('desktop')
  })

  test('exactly 768px is tablet (not mobile)', async () => {
    width = 768
    const bp = await loadBreakpoint()
    expect(bp.isMobile.value).toBe(false)
    expect(bp.isTablet.value).toBe(true)
    expect(bp.current.value).toBe('tablet')
  })

  test('exactly 1024px is desktop (not tablet)', async () => {
    width = 1024
    const bp = await loadBreakpoint()
    expect(bp.isTablet.value).toBe(false)
    expect(bp.isDesktop.value).toBe(true)
    expect(bp.current.value).toBe('desktop')
  })

  test('exactly 767px is mobile (below the 768px tablet floor)', async () => {
    width = 767
    const bp = await loadBreakpoint()
    expect(bp.isMobile.value).toBe(true)
    expect(bp.current.value).toBe('mobile')
  })
})

describe('useBreakpoint reactivity', () => {
  test('dispatched change events re-evaluate all three states', async () => {
    width = 900
    const bp = await loadBreakpoint()
    expect(bp.current.value).toBe('tablet')

    width = 375
    changeHandlers.forEach(fn => fn())
    expect(bp.current.value).toBe('mobile')
    expect(bp.isMobile.value).toBe(true)

    width = 1440
    changeHandlers.forEach(fn => fn())
    expect(bp.current.value).toBe('desktop')
    expect(bp.isDesktop.value).toBe(true)
    expect(bp.isMobile.value).toBe(false)
  })

  test('isReady is true after init with matchMedia present', async () => {
    const bp = await loadBreakpoint()
    expect(bp.isReady.value).toBe(true)
  })
})

describe('useBreakpoint fallbacks and singleton', () => {
  test('degrades to desktop when matchMedia is unavailable (SSR/test)', async () => {
    vi.stubGlobal('matchMedia', undefined)
    const bp = await loadBreakpoint()
    expect(bp.isDesktop.value).toBe(true)
    expect(bp.isTablet.value).toBe(false)
    expect(bp.isMobile.value).toBe(false)
    expect(bp.current.value).toBe('desktop')
    expect(bp.isReady.value).toBe(true)
  })

  test('useBreakpoint() returns the same module-level refs (singleton)', async () => {
    const mod = await import('@/composables/useBreakpoint')
    const first = mod.useBreakpoint()
    const second = mod.useBreakpoint()
    expect(first.current).toBe(second.current)
    expect(first.isMobile).toBe(second.isMobile)
    expect(first.isTablet).toBe(second.isTablet)
    expect(first.isDesktop).toBe(second.isDesktop)
  })
})

describe('useBreakpoint Pinia constraint (AGENTS.md)', () => {
  test('source does not import pinia and is a ref() singleton', () => {
    const { readFileSync } = require('node:fs')
    const { resolve } = require('node:path')
    const src = readFileSync(resolve(__dirname, '../../src/composables/useBreakpoint.js'), 'utf8')
    expect(src).not.toMatch(/from\s+['"]pinia['"]/)
    expect(src).toMatch(/import\s*\{\s*ref\s*\}\s*from\s*['"]vue['"]/)
    expect(src).toMatch(/useBreakpoint\s*\(\)\s*\{\s*return\s*\{/)
  })
})
