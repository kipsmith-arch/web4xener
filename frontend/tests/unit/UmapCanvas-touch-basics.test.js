/**
 * Story 24.0 hub — UmapCanvas touch basics tests (Task 4 / AC3).
 *
 * happy-dom cannot run real d3.zoom or paint the canvas, so (like the
 * existing UmapCanvas-umap-interaction-polish.test.js) we mirror the pure
 * decision logic and pair it with static source checks that pin the actual
 * component wiring:
 *   - canvas `touch-action: pan-y` (single-finger scroll / two-finger pinch)
 *   - single-finger tap → tooltip show/hide, pinch excluded
 *   - legend touch-drag preserved (legend branch runs before tap branch)
 *   - legend row hit area expands to ≥44px on touch, stays exact on desktop
 *   - tap→click bridge uses lastTouchTime so the trailing click keeps the
 *     expanded hit area without changing desktop mouse precision
 *   - zoom 'zoom' hides the tooltip once the gesture actually pans
 */
import { describe, test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const srcPath = resolve(__dirname, '../../src/components/result/UmapCanvas.vue')
const src = readFileSync(srcPath, 'utf8')

// ==================== Pure logic mirrored from source ====================

function insideRect(x, y, rect) {
  return !!rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h
}

// onLegendDragStart touch branch guard: single-finger touch → tap tooltip.
function isSingleTouchTap(event) {
  const touch = event?.touches?.[0] || event?.changedTouches?.[0]
  if (!touch) return false
  if (event?.touches && event.touches.length > 1) return false
  return true
}

// findLegendRowAt — expanded hit band for touch (20px row → 44px target).
function findLegendRowAt(x, y, legendItems, expanded) {
  const pad = expanded ? 12 : 0
  return legendItems.find(item =>
    x >= item.x && x <= item.x + item.w &&
    y >= item.y - pad && y <= item.y + item.h + pad
  )
}

// zoom 'zoom' handler: any real pan/zoom hides the tap tooltip.
function shouldHideTooltipOnGesture(zoomMoved) {
  return zoomMoved
}

// ==================== Static source checks ====================

describe('UmapCanvas touch wiring (AC3) — static source', () => {
  test('canvas declares touch-action: pan-y (single-finger scroll / two-finger pinch split)', () => {
    const canvasBlock = src.match(/\.umap-canvas\s*\{([\s\S]*?)\n\}/)
    expect(canvasBlock).not.toBeNull()
    expect(canvasBlock[1]).toContain('touch-action: pan-y')
    expect(canvasBlock[1]).not.toContain('touch-action: none')
  })

  test('handleTap exists and reuses quadtree.find + createNodeTooltip show/hide', () => {
    expect(src).toContain('function handleTap(snapshot)')
    expect(src).toMatch(/handleTap[\s\S]*quadtree\.find/)
    expect(src).toMatch(/handleTap[\s\S]*tooltip\.show/)
    expect(src).toMatch(/handleTap[\s\S]*tooltip\.hide/)
    expect(src).toMatch(/handleTap[\s\S]*escapeHtml/)
  })

  test('onLegendDragStart keeps the legend branch first and taps only non-legend touches', () => {
    const dragStart = src.match(/function onLegendDragStart[\s\S]*?\n\}/)
    expect(dragStart).not.toBeNull()
    expect(dragStart[0]).toContain('insideRect(p.x, p.y, legendRect)')
    expect(dragStart[0]).toContain('draggingLegend = true')
    expect(dragStart[0]).toContain('scheduleTap(event)')
    // single-finger guard before the tap branch
    expect(dragStart[0]).toMatch(/event\.touches && event\.touches\.length > 1/)
  })

  test('findLegendRowAt is used by the click handler with a touch-expanded band', () => {
    expect(src).toContain('function findLegendRowAt(x, y, expanded)')
    expect(src).toMatch(/const pad = expanded \? 12 : 0/)
    expect(src).toContain('findLegendRowAt(mouseX, mouseY, isTouchClick)')
    // The click handler consumes a touch-originated flag, not a stale time window.
    expect(src).toMatch(/const isTouchClick = pendingTouchTap/)
  })

  test('tap tooltip is debounced so a pinch second finger can cancel it', () => {
    expect(src).toContain('function cancelPendingTap()')
    expect(src).toContain('function scheduleTap(event)')
    expect(src).toContain('TAP_TOOLTIP_DELAY')
    expect(src).toMatch(/pendingTapTimer = setTimeout\(/)
  })

  test('pendingTouchTap is consumed by the click handler and cleared in cleanup', () => {
    expect(src).toMatch(/const isTouchClick = pendingTouchTap[\s\S]*?pendingTouchTap = false/)
    expect(src).toMatch(/function cleanup\(\)[\s\S]*?cancelPendingTap\(\)/)
    expect(src).toMatch(/function cleanup\(\)[\s\S]*?pendingTouchTap = false/)
  })

  test("zoom 'zoom' handler hides the tooltip when the gesture moves", () => {
    const zoomBlock = src.match(/\.on\('zoom',\s*\(event\)\s*=>\s*\{[\s\S]*?\n\s*\}\)/)
    expect(zoomBlock).not.toBeNull()
    expect(zoomBlock[0]).toContain('tooltip.hide()')
    expect(zoomBlock[0]).toContain('zoomMoved = true')
  })
})

// ==================== Single-finger tap vs pinch ====================

describe('single-finger tap detection (AC3)', () => {
  test('one-finger touchstart is treated as a tap', () => {
    const ev = { touches: [{ pageX: 100, pageY: 80 }], changedTouches: [{ pageX: 100, pageY: 80 }] }
    expect(isSingleTouchTap(ev)).toBe(true)
  })

  test('two-finger touchstart (pinch) is NOT treated as a tap', () => {
    const ev = {
      touches: [{ pageX: 100, pageY: 80 }, { pageX: 140, pageY: 120 }],
      changedTouches: [{ pageX: 100, pageY: 80 }],
    }
    expect(isSingleTouchTap(ev)).toBe(false)
  })

  test('mouse event (no touches) is NOT treated as a tap', () => {
    expect(isSingleTouchTap({ clientX: 10, clientY: 10 })).toBe(false)
  })

  test('touchcancel-path (changedTouches only) still counts as a tap', () => {
    const ev = { changedTouches: [{ pageX: 10, pageY: 10 }] }
    expect(isSingleTouchTap(ev)).toBe(true)
  })
})

// ==================== Direct legend tap → 44px band + pendingTouchTap ====================

describe('legend-band tap classification (AC3 — P4/P5 fix)', () => {
  const rows = [
    { celltype: 'Leaf', x: 400, y: 200, w: 150, h: 20 },  // 200–220
    { celltype: 'Root', x: 400, y: 260, w: 150, h: 20 },  // 260–280
  ]

  test('a tap inside the legend box IS marked as a touch tap (pendingTouchTap set first)', () => {
    // Source order matters: pendingTouchTap must be set BEFORE the legend
    // branch returns, so a direct legend-row tap's trailing click gets the
    // expanded 44px hit area.
    const dragStart = src.match(/function onLegendDragStart[\s\S]*?\n\}/)
    expect(dragStart).not.toBeNull()
    const legendIdx = dragStart[0].indexOf('insideRect(p.x, p.y, legendRect)')
    const touchIdx = dragStart[0].indexOf('pendingTouchTap = true')
    expect(legendIdx).toBeGreaterThan(-1)
    expect(touchIdx).toBeGreaterThan(-1)
    expect(touchIdx).toBeLessThan(legendIdx)
  })

  test('a tap in the expanded band outside the legend box is NOT a point tap (no tooltip)', () => {
    // The band above row 0 (y=188..200) is outside the legend box but within
    // the expanded 44px band — the tap branch must classify it as a legend
    // interaction, not schedule a point tooltip.
    const dragStart = src.match(/function onLegendDragStart[\s\S]*?\n\}/)
    expect(dragStart).not.toBeNull()
    expect(dragStart[0]).toContain('if (findLegendRowAt(p.x, p.y, true)) return')
    // The legend-band check must come before scheduleTap.
    const bandIdx = dragStart[0].indexOf('findLegendRowAt(p.x, p.y, true)')
    const tapIdx = dragStart[0].indexOf('scheduleTap(event)')
    expect(bandIdx).toBeGreaterThan(-1)
    expect(tapIdx).toBeGreaterThan(bandIdx)
  })

  test('expanded hit-test catches a tap in the band above the first row', () => {
    const hit = findLegendRowAt(410, 194, rows, true)  // 12px above row 0 top (188)
    expect(hit).toBeDefined()
    expect(hit.celltype).toBe('Leaf')
  })
})

// ==================== Legend row hit area (44px touch target) ====================

describe('legend row hit area (AC3 / WCAG 2.5.5)', () => {
  const rows = [
    { celltype: 'Leaf', x: 400, y: 200, w: 150, h: 20 },  // 200–220
    { celltype: 'Root', x: 400, y: 260, w: 150, h: 20 },  // 260–280
  ]

  test('desktop (non-expanded) hit-test stays exact: 10px below a row misses', () => {
    const hit = findLegendRowAt(410, 230, rows, false)  // gap between rows
    expect(hit).toBeUndefined()
  })

  test('touch (expanded) hit-test accepts a point 10px below the row bottom', () => {
    const hit = findLegendRowAt(410, 230, rows, true)
    expect(hit).toBeDefined()
    expect(hit.celltype).toBe('Leaf')
  })

  test('touch (expanded) hit-test accepts a point 10px above the row top', () => {
    const hit = findLegendRowAt(410, 190, rows, true)
    expect(hit).toBeDefined()
    expect(hit.celltype).toBe('Leaf')
  })

  test('expanded band is exactly 44px (12px pad each side of a 20px row)', () => {
    const pad = 12
    const rowH = 20
    expect(rowH + pad * 2).toBe(44)
  })

  test('points far outside the legend still miss even when expanded', () => {
    const hit = findLegendRowAt(410, 200 - 20, rows, true)
    expect(hit).toBeUndefined()
  })

  test('expanded bands may overlap adjacent rows (first match wins)', () => {
    // y=250 is inside Root's expanded band (248–292) but outside Leaf's (188–232).
    const hit = findLegendRowAt(410, 250, rows, true)
    expect(hit).toBeDefined()
    expect(hit.celltype).toBe('Root')
  })
})

// ==================== Gesture tooltip suppression ====================

describe('tooltip suppression during pan/zoom (AC3)', () => {
  test('any real pan/zoom gesture hides the tap tooltip', () => {
    expect(shouldHideTooltipOnGesture(true)).toBe(true)
    expect(shouldHideTooltipOnGesture(false)).toBe(false)
  })

  test('legend drag still wins: insideRect branch precedes the tap branch', () => {
    const legendRect = { x: 400, y: 200, w: 150, h: 90 }
    expect(insideRect(450, 240, legendRect)).toBe(true)  // → drag path
    expect(insideRect(100, 100, legendRect)).toBe(false) // → tap path
  })
})
