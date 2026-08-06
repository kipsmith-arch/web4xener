/**
 * Story 24.0 hub — contract drift guard (Task 6 / AC5).
 *
 * docs/mobile-contract.md is the contract that 24.A1/A2, 24.B1/B2 and
 * 24.C1/C2 depend on. This test pins the contract against the actual
 * implementation so a future edit to either side surfaces as a failure
 * instead of silently drifting.
 */
import { describe, test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const repoRoot = resolve(__dirname, '../../..')
const frontendRoot = resolve(__dirname, '../..')
const contract = readFileSync(resolve(repoRoot, 'docs/mobile-contract.md'), 'utf8')
const tokens = readFileSync(resolve(frontendRoot, 'src/assets/design-tokens.css'), 'utf8')
const useBreakpointSrc = readFileSync(resolve(frontendRoot, 'src/composables/useBreakpoint.js'), 'utf8')
const topNavSrc = readFileSync(resolve(frontendRoot, 'src/components/layout/TopNav.vue'), 'utf8')
const umapSrc = readFileSync(resolve(frontendRoot, 'src/components/result/UmapCanvas.vue'), 'utf8')
const loginModalSrc = readFileSync(resolve(frontendRoot, 'src/components/LoginModal.vue'), 'utf8')
const footerSrc = readFileSync(resolve(frontendRoot, 'src/components/layout/SiteFooter.vue'), 'utf8')
const pwConfig = readFileSync(resolve(frontendRoot, 'playwright.config.ts'), 'utf8')

describe('mobile-contract.md vs implementation (AC5 — no drift)', () => {
  test('contract documents both breakpoint tokens', () => {
    expect(contract).toContain('--bp-tablet:  768px')
    expect(contract).toContain('--bp-desktop: 1024px')
  })

  test('breakpoint tokens exist in design-tokens.css :root', () => {
    expect(tokens).toMatch(/-{2}bp-tablet:\s*768px;/)
    expect(tokens).toMatch(/-{2}bp-desktop:\s*1024px;/)
  })

  test('contract class naming matches the bp-* utility classes in CSS', () => {
    const documented = [
      '.bp-mobile-only',
      '.bp-tablet-only',
      '.bp-desktop-only',
      '.bp-mobile-up',
      '.bp-tablet-up',
      '.bp-desktop-down',
    ]
    for (const cls of documented) {
      expect(contract).toContain(cls)
      expect(tokens).toContain(cls)
    }
  })

  test('contract breakpoint semantics match the actual CSS behavior', () => {
    const baseBlock = tokens.match(/\.bp-mobile-only \{ display: block; \}[\s\S]*?@media \(min-width: 768px\)/)
    expect(baseBlock).not.toBeNull()
    const tabletBlock = tokens.match(/@media \(min-width: 768px\) \{([\s\S]*?)\n\}/)
    expect(tabletBlock).not.toBeNull()
    const desktopBlock = tokens.match(/@media \(min-width: 1024px\) \{([\s\S]*?)\n\}/)
    expect(desktopBlock).not.toBeNull()

    // mobile-only → <768px only; tablet-only → 768-1023; desktop-only → ≥1024
    expect(baseBlock[0]).toMatch(/\.bp-mobile-only \{ display: block; \}/)
    expect(baseBlock[0]).toMatch(/\.bp-tablet-only[\s\S]*?display: none/)
    expect(baseBlock[0]).toMatch(/\.bp-desktop-only[\s\S]*?display: none/)
    expect(tabletBlock[1]).toMatch(/.bp-tablet-only[\s\S]*?display: block/)
    expect(desktopBlock[1]).toMatch(/.bp-desktop-only[\s\S]*?display: block/)

    // mobile-up → ≥768; tablet-up → ≥1024; desktop-down → <1024
    expect(baseBlock[0]).toMatch(/\.bp-mobile-up[\s\S]*?display: none/)
    expect(baseBlock[0]).toMatch(/\.bp-tablet-up[\s\S]*?display: none/)
    expect(baseBlock[0]).toMatch(/\.bp-desktop-down \{ display: block; \}/)
    expect(tabletBlock[1]).toMatch(/.bp-mobile-up[\s\S]*?display: block/)
    expect(tabletBlock[1]).not.toMatch(/\.bp-tablet-up[\s\S]*?display: block/)
    expect(desktopBlock[1]).toMatch(/.bp-tablet-up[\s\S]*?display: block/)
    expect(desktopBlock[1]).toMatch(/.bp-desktop-down[\s\S]*?display: none/)
  })

  test('useBreakpoint API in contract matches the composable exports', () => {
    for (const name of ['isMobile', 'isTablet', 'isDesktop', 'current', 'isReady']) {
      expect(contract).toContain(name)
      expect(useBreakpointSrc).toContain(name)
    }
    expect(useBreakpointSrc).toMatch(/useBreakpoint\s*\(\)\s*\{\s*return\s*\{/)
  })

  test('TopNav hamburger contract matches the implementation', () => {
    for (const token of ['nav-hamburger', 'aria-expanded', 'aria-label', 'nav.menu', 'nav.closeMenu', 'max-width: 767px']) {
      expect(topNavSrc).toContain(token)
    }
    // 44px touch target on the hamburger
    expect(topNavSrc).toMatch(/\.nav-hamburger[\s\S]*?width: 44px/)
    expect(topNavSrc).toMatch(/\.nav-hamburger[\s\S]*?height: 44px/)
  })

  test('UmapCanvas touch contract matches the implementation', () => {
    // 24.0 review deferred: single-finger scroll / two-finger pinch split —
    // pan-y lets the browser claim single-finger drags; the d3 zoom filter
    // then only accepts multi-touch (pinch) gestures.
    expect(umapSrc).toContain('touch-action: pan-y')
    expect(umapSrc).toMatch(/event\.type === 'touchstart'[\s\S]*touches\.length < 2/)
    expect(umapSrc).toContain('function handleTap')
    expect(umapSrc).toContain('function findLegendRowAt')
    expect(umapSrc).toContain('const pad = expanded ? 12 : 0')
    // 20px row + 2×12px pad = 44px target
    expect(contract).toContain('44px')
  })

  test('SiteFooter / LoginModal touch-target contract matches implementation', () => {
    expect(footerSrc).toContain('@media (max-width: 767px)')
    expect(footerSrc).toMatch(/\.foot-main[\s\S]*flex-direction: column/)
    expect(loginModalSrc).toContain('@media (max-width: 767px)')
    expect(loginModalSrc).toMatch(/\.email-input[\s\S]*height: 44px/)
    expect(loginModalSrc).toMatch(/\.code-input[\s\S]*height: 44px/)
  })

  test('Playwright mobile projects in contract match the config', () => {
    expect(pwConfig).toContain("name: 'mobile-iphone'")
    expect(pwConfig).toContain("name: 'mobile-pixel'")
    expect(pwConfig).toContain("devices['iPhone 13']")
    expect(pwConfig).toContain("devices['Pixel 7']")
    expect(pwConfig).toMatch(/testMatch: \/mobile-.*\\\.spec\\\.ts\//)
    expect(pwConfig).toContain('testIgnore')
  })

  test('mobile helpers exist at the documented path', () => {
    const mobileHelper = readFileSync(resolve(frontendRoot, 'e2e/support/helpers/mobile.ts'), 'utf8')
    // 24.0 review deferred: isTablet/isDesktop/tapByTestId/tapLocator/
    // assertViewportSize had no consumers once all three tracks landed and
    // were removed — the contract now lists the surviving helpers only.
    for (const name of ['isMobile', 'assertViewportIsMobile', 'navigateViaRouter', 'MOBILE_BP']) {
      expect(mobileHelper).toContain(name)
    }
    for (const removed of ['isTablet', 'isDesktop', 'tapByTestId', 'tapLocator', 'assertViewportSize', 'TABLET_BP']) {
      expect(mobileHelper).not.toContain(removed)
    }
  })
})
