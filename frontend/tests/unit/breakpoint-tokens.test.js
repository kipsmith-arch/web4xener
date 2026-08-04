/**
 * Story 24.0 hub — breakpoint token tests (Task 1 / AC1).
 *
 * Static source checks against design-tokens.css. The :root breakpoint
 * variables are the single source of truth consumed by useBreakpoint and
 * by the bp-* utility classes. These tests guard against accidental removal
 * or drift between the tokens, the CSS media-query literals, and the
 * contract documented in docs/mobile-contract.md.
 */
import { describe, test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const cssPath = resolve(__dirname, '../../src/assets/design-tokens.css')
const css = readFileSync(cssPath, 'utf8')

const CONTRACT = {
  '--bp-tablet': '768px',
  '--bp-desktop': '1024px',
}

describe('design-tokens.css breakpoint tokens (AC1)', () => {
  test('defines --bp-tablet and --bp-desktop inside :root', () => {
    const rootMatch = css.match(/:root\s*\{([\s\S]*?)\n\}/)
    expect(rootMatch).not.toBeNull()
    expect(rootMatch[1]).toContain('--bp-tablet')
    expect(rootMatch[1]).toContain('--bp-desktop')
  })

  test('breakpoint values match the contract exactly', () => {
    expect(css).toMatch(/-{2}bp-tablet:\s*768px;/)
    expect(css).toMatch(/-{2}bp-desktop:\s*1024px;/)
  })

  test('each contract token exists in :root (whitespace tolerant)', () => {
    for (const [token, value] of Object.entries(CONTRACT)) {
      const escaped = token.replace(/^--/, '--\\s*')
      expect(css).toMatch(new RegExp(`${escaped}:\\s*${value}`))
    }
  })

  test('utility classes are declared for all six bp-* variants', () => {
    for (const cls of [
      '.bp-mobile-only',
      '.bp-tablet-only',
      '.bp-desktop-only',
      '.bp-mobile-up',
      '.bp-tablet-up',
      '.bp-desktop-down',
    ]) {
      expect(css).toContain(cls)
    }
  })

  test('media-query literals match the token values (768 / 1024)', () => {
    expect(css).toContain('@media (min-width: 768px)')
    expect(css).toContain('@media (min-width: 1024px)')
  })

  test('base rule hides mobile-up and tablet-up on mobile (<768px)', () => {
    const baseBlock = css.match(/\.bp-mobile-only \{ display: block; \}[\s\S]*?@media \(min-width: 768px\)/)
    expect(baseBlock).not.toBeNull()
    expect(baseBlock[0]).toMatch(/\.bp-mobile-up[\s\S]*?display: none/)
    expect(baseBlock[0]).toMatch(/\.bp-tablet-up[\s\S]*?display: none/)
  })

  test('base rule keeps desktop-down visible on mobile (<768px)', () => {
    const baseBlock = css.match(/\.bp-mobile-only \{ display: block; \}[\s\S]*?@media \(min-width: 768px\)/)
    expect(baseBlock).not.toBeNull()
    expect(baseBlock[0]).toMatch(/\.bp-desktop-down \{ display: block; \}/)
  })

  test('768px rule shows mobile-up but keeps tablet-up hidden and desktop-down visible', () => {
    const tabletBlock = css.match(/@media \(min-width: 768px\) \{([\s\S]*?)\n\}/)
    expect(tabletBlock).not.toBeNull()
    expect(tabletBlock[1]).toMatch(/.bp-mobile-up[\s\S]*?display: block/)
    expect(tabletBlock[1]).not.toMatch(/\.bp-tablet-up[\s\S]*?display: block/)
    expect(tabletBlock[1]).not.toMatch(/\.bp-desktop-down[\s\S]*?display: none/)
  })

  test('tablet tier is constrained to 768–1023px (below desktop)', () => {
    // .bp-tablet-only must be hidden again at the desktop breakpoint.
    const desktopBlock = css.match(/@media \(min-width: 1024px\) \{([\s\S]*?)\n\}/)
    expect(desktopBlock).not.toBeNull()
    expect(desktopBlock[1]).toContain('.bp-tablet-only')
    expect(desktopBlock[1]).toMatch(/.bp-tablet-only[\s\S]*display: none/)
  })

  test('desktop tier starts at ≥1024px via the min-width media query', () => {
    const desktopBlock = css.match(/@media \(min-width: 1024px\) \{([\s\S]*?)\n\}/)
    expect(desktopBlock).not.toBeNull()
    expect(desktopBlock[1]).toContain('.bp-desktop-only')
    expect(desktopBlock[1]).toMatch(/.bp-desktop-only[\s\S]*display: block/)
  })

  test('1024px rule shows tablet-up and hides desktop-down (desktop tier)', () => {
    const desktopBlock = css.match(/@media \(min-width: 1024px\) \{([\s\S]*?)\n\}/)
    expect(desktopBlock).not.toBeNull()
    expect(desktopBlock[1]).toMatch(/.bp-tablet-up[\s\S]*?display: block/)
    expect(desktopBlock[1]).toMatch(/.bp-desktop-down[\s\S]*?display: none/)
  })
})
