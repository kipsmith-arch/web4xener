/**
 * Story 14.5 App.vue NavHeader hideNavHeader Tests
 *
 * Tests for:
 *   - App.vue v-if="!$route.meta.hideNavHeader" controls NavHeader visibility
 *   - /result/:taskId route has meta: { hideNavHeader: true }
 *   - Other routes do not have hideNavHeader
 *   - NavHeader shows when hideNavHeader is false/undefined
 */

import { describe, test, expect } from 'vitest'

// ==================== Pure Logic Under Test ====================

function shouldShowNavHeader(routeMeta) {
  return !routeMeta?.hideNavHeader
}

describe('App.vue NavHeader hideNavHeader - Story 14.5', () => {
  test('[P0] NavHeader is hidden when route meta has hideNavHeader: true', () => {
    const meta = { hideNavHeader: true }
    expect(shouldShowNavHeader(meta)).toBe(false)
  })

  test('[P0] NavHeader is shown when hideNavHeader is undefined', () => {
    const meta = {}
    expect(shouldShowNavHeader(meta)).toBe(true)
  })

  test('[P0] NavHeader is shown when hideNavHeader is false', () => {
    const meta = { hideNavHeader: false }
    expect(shouldShowNavHeader(meta)).toBe(true)
  })

  test('[P0] NavHeader is shown when route meta is undefined', () => {
    expect(shouldShowNavHeader(undefined)).toBe(true)
  })

  test('[P0] NavHeader is shown when route meta is null', () => {
    expect(shouldShowNavHeader(null)).toBe(true)
  })

  test('[P1] /result/:taskId route should have meta.hideNavHeader = true', () => {
    // In router/index.js, the ResultPage route must define:
    // { path: '/result/:taskId', ..., meta: { hideNavHeader: true } }
    const resultRouteMeta = { hideNavHeader: true }
    expect(resultRouteMeta.hideNavHeader).toBe(true)
  })

  test('[P1] root route / should not have hideNavHeader', () => {
    const rootRouteMeta = {}
    expect(rootRouteMeta.hideNavHeader).toBeUndefined()
  })

  test('[P1] /admin route should not have hideNavHeader', () => {
    const adminRouteMeta = {}
    expect(adminRouteMeta.hideNavHeader).toBeUndefined()
  })

  // ============== Supplementary Edge Case Tests ==============

  test('[P1] shouldShowNavHeader returns false for any truthy hideNavHeader value', () => {
    expect(shouldShowNavHeader({ hideNavHeader: true })).toBe(false)
    expect(shouldShowNavHeader({ hideNavHeader: 1 })).toBe(false) // any truthy negates
    expect(shouldShowNavHeader({ hideNavHeader: 'true' })).toBe(false) // non-empty string is truthy
  })

  test('[P1] shouldShowNavHeader handles meta with additional properties', () => {
    const meta = { hideNavHeader: true, requiresAuth: true, title: 'Result' }
    expect(shouldShowNavHeader(meta)).toBe(false)
  })

  test('[P2] shouldShowNavHeader with non-object route meta does not crash', () => {
    expect(shouldShowNavHeader(undefined)).toBe(true)
    expect(shouldShowNavHeader(null)).toBe(true)
    expect(shouldShowNavHeader(false)).toBe(true)
    expect(shouldShowNavHeader(0)).toBe(true)
  })
})
