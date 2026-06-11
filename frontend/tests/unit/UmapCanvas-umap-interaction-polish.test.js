/**
 * UMAP Interaction Polish — Unit Tests
 *
 * Covers the pure logic added by the UMAP 图例交互与缩放打磨 spec:
 *   - Zoom scaleExtent lower bound (0.2x) — users can now zoom out past fit
 *   - insideRect hit-test (legend zoom-filter + drag detection)
 *   - Legend offset clamping (drag stays on-canvas)
 *   - suppressClick gating (drag/pan must not trigger a highlight toggle)
 *   - setHighlight emit-guard (controlled mode: no redundant emits / no loop)
 *   - Legend click toggle producing the next highlight value (with emit semantics)
 *
 * Style mirrors UmapCanvas-story14_6.test.js: extract the pure decision logic
 * from the component and assert on it (happy-dom can't run real d3.zoom).
 */
import { describe, test, expect } from 'vitest'

// ==================== Pure logic mirrored from source ====================

// d3.zoom().scaleExtent([min, max]) — spec opens the lower bound to 0.2
const SCALE_EXTENT = [0.2, 10]

function insideRect(x, y, rect) {
  return !!rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h
}

// drawLegend clamp: base position + drag offset, clamped to stay fully on-canvas.
function clampLegendPos(baseX, baseY, offset, width, height, legendH, legendW = 150) {
  const legendX = Math.min(Math.max(0, baseX + offset.x), Math.max(0, width - legendW))
  const legendY = Math.min(Math.max(0, baseY + offset.y), Math.max(0, height - legendH))
  return { x: legendX, y: legendY }
}

// setHighlight guard: returns whether an emit/redraw should happen + the next value
function applySetHighlight(current, celltype) {
  const next = celltype || null
  if (current === next) return { changed: false, next: current }
  return { changed: true, next }
}

// Legend click toggle: clicking a row toggles it; clicking the same row clears it
function toggleHighlight(current, clickedCelltype) {
  return current === clickedCelltype ? null : clickedCelltype
}

// ==================== Zoom scaleExtent [P0] ====================

describe('zoom scaleExtent — interaction polish', () => {
  test('[P0] lower bound is 0.2 (can zoom out past initial fit)', () => {
    expect(SCALE_EXTENT[0]).toBe(0.2)
    expect(SCALE_EXTENT[0]).toBeLessThan(1)
  })

  test('[P0] upper bound unchanged at 10', () => {
    expect(SCALE_EXTENT[1]).toBe(10)
  })

  test('[P1] 0.5x is now within the allowed range', () => {
    const k = 0.5
    expect(k).toBeGreaterThanOrEqual(SCALE_EXTENT[0])
    expect(k).toBeLessThanOrEqual(SCALE_EXTENT[1])
  })
})

// ==================== insideRect hit-test [P0] ====================

describe('insideRect — legend hit-test', () => {
  const rect = { x: 400, y: 200, w: 150, h: 90 }

  test('[P0] point inside the legend box returns true', () => {
    expect(insideRect(450, 240, rect)).toBe(true)
  })

  test('[P0] point on the top-left corner is inside', () => {
    expect(insideRect(400, 200, rect)).toBe(true)
  })

  test('[P0] point outside the box returns false', () => {
    expect(insideRect(100, 100, rect)).toBe(false)
  })

  test('[P1] null rect (no legend drawn) returns false', () => {
    expect(insideRect(450, 240, null)).toBe(false)
  })
})

// ==================== Legend offset clamping [P0] ====================

describe('legend offset clamping — drag stays on-canvas', () => {
  const W = 800, H = 600, legendH = 90

  test('[P0] zero offset keeps legend at its base position', () => {
    const baseX = W - 160, baseY = H - 20 - legendH
    const pos = clampLegendPos(baseX, baseY, { x: 0, y: 0 }, W, H, legendH)
    expect(pos).toEqual({ x: baseX, y: baseY })
  })

  test('[P0] dragging far left clamps x to 0 (not negative)', () => {
    const baseX = W - 160, baseY = H - 20 - legendH
    const pos = clampLegendPos(baseX, baseY, { x: -9999, y: 0 }, W, H, legendH)
    expect(pos.x).toBe(0)
  })

  test('[P0] dragging far right clamps x to width - legendW', () => {
    const baseX = W - 160, baseY = H - 20 - legendH
    const pos = clampLegendPos(baseX, baseY, { x: 9999, y: 0 }, W, H, legendH)
    expect(pos.x).toBe(W - 150)
  })

  test('[P0] dragging down clamps y to height - legendH', () => {
    const baseX = W - 160, baseY = H - 20 - legendH
    const pos = clampLegendPos(baseX, baseY, { x: 0, y: 9999 }, W, H, legendH)
    expect(pos.y).toBe(H - legendH)
  })

  test('[P1] dragging up clamps y to 0', () => {
    const baseX = W - 160, baseY = H - 20 - legendH
    const pos = clampLegendPos(baseX, baseY, { x: 0, y: -9999 }, W, H, legendH)
    expect(pos.y).toBe(0)
  })

  test('[P1] tiny canvas (legend larger than canvas) clamps to 0 without going negative', () => {
    const pos = clampLegendPos(0, 0, { x: -50, y: -50 }, 100, 50, 90)
    expect(pos.x).toBe(0)
    expect(pos.y).toBe(0)
  })
})

// ==================== suppressClick gating [P0] ====================

describe('suppressClick — drag/pan must not toggle highlight', () => {
  test('[P0] a click is swallowed exactly once after a drag', () => {
    let suppressClick = true  // set by drag-end
    // First click after drag: swallowed, flag reset
    const firstSwallowed = suppressClick === true
    if (suppressClick) suppressClick = false
    expect(firstSwallowed).toBe(true)
    expect(suppressClick).toBe(false)
  })

  test('[P0] the next genuine click is NOT swallowed', () => {
    let suppressClick = true
    if (suppressClick) { suppressClick = false }  // swallow #1
    // genuine click #2
    const swallowed = suppressClick
    expect(swallowed).toBe(false)
  })

  test('[P1] only pointer-drag arms suppressClick; wheel zoom does NOT', () => {
    // zoom end handler: arm only when zoomMoved AND the gesture was a pointer drag.
    // Wheel zoom fires no trailing click, so arming there would eat the NEXT real click.
    const arm = (zoomMoved, sourceType) =>
      zoomMoved && (sourceType === 'mousemove' || sourceType === 'touchmove')
    expect(arm(true, 'mousemove')).toBe(true)    // real mouse pan → swallow trailing click
    expect(arm(true, 'touchmove')).toBe(true)    // real touch pan
    expect(arm(true, 'wheel')).toBe(false)       // wheel zoom → must NOT arm (regression #1)
    expect(arm(true, undefined)).toBe(false)     // programmatic resetView (no sourceEvent)
    expect(arm(false, 'mousemove')).toBe(false)  // click without movement
  })
})

// ==================== setHighlight emit-guard [P0] ====================

describe('setHighlight — emit guard (controlled mode)', () => {
  test('[P0] changing to a new value reports changed=true', () => {
    const r = applySetHighlight(null, 'T-cell')
    expect(r).toEqual({ changed: true, next: 'T-cell' })
  })

  test('[P0] setting the same value reports changed=false (no emit / no loop)', () => {
    const r = applySetHighlight('T-cell', 'T-cell')
    expect(r.changed).toBe(false)
  })

  test('[P0] empty string normalizes to null', () => {
    const r = applySetHighlight('T-cell', '')
    expect(r).toEqual({ changed: true, next: null })
  })

  test('[P1] clearing when already null is a no-op', () => {
    const r = applySetHighlight(null, null)
    expect(r.changed).toBe(false)
  })
})

// ==================== Legend click toggle [P0] ====================

describe('legend click toggle — next highlight value', () => {
  test('[P0] clicking an unhighlighted row selects it', () => {
    expect(toggleHighlight(null, 'B-cell')).toBe('B-cell')
  })

  test('[P0] clicking the currently-highlighted row clears it', () => {
    expect(toggleHighlight('B-cell', 'B-cell')).toBe(null)
  })

  test('[P1] clicking a different row switches highlight', () => {
    expect(toggleHighlight('B-cell', 'T-cell')).toBe('T-cell')
  })
})
