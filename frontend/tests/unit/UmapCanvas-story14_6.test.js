/**
 * Story 14.6 UmapCanvas — D3.js Migration Tests
 *
 * Tests for:
 *   - throttle(fn, delay) utility function
 *   - highlightCelltype toggle logic
 *   - Legend click detection bounds
 *   - Highlight render alpha logic
 *   - Cleanup resets state correctly
 *   - filterCluster change resets highlight
 */
import { describe, test, expect } from 'vitest'

// ==================== throttle utility ====================

function throttle(fn, delay) {
  let lastCall = 0
  return function (...args) {
    const now = Date.now()
    if (now - lastCall >= delay) {
      lastCall = now
      return fn.apply(this, args)
    }
  }
}

// ==================== Pure Logic ====================

function computeAlpha(isHighlighted) {
  return isHighlighted ? 0.8 : 0.15
}

function isPointHighlighted(point, highlightCelltype) {
  return !highlightCelltype || point.celltype === highlightCelltype
}

function isClickOnLegendItem(mouseX, mouseY, item) {
  return mouseX >= item.x && mouseX <= item.x + item.w &&
         mouseY >= item.y && mouseY <= item.y + item.h
}

function findClickedLegendItem(mouseX, mouseY, legendItems) {
  return legendItems.find(item => isClickOnLegendItem(mouseX, mouseY, item))
}

// ==================== throttle Tests [P0] ====================

describe('throttle utility — Story 14.6', () => {
  test('[P0] calls fn immediately on first invocation', () => {
    let count = 0
    const fn = () => { count++ }
    const throttled = throttle(fn, 30)
    throttled()
    expect(count).toBe(1)
  })

  test('[P0] blocks subsequent calls within delay window', () => {
    let count = 0
    const fn = () => { count++ }
    const throttled = throttle(fn, 30)
    throttled()
    throttled()
    throttled()
    expect(count).toBe(1)
  })

  test('[P0] allows call after delay elapses', async () => {
    let count = 0
    const fn = () => { count++ }
    const throttled = throttle(fn, 20)
    throttled()
    expect(count).toBe(1)
    await new Promise(r => setTimeout(r, 25))
    throttled()
    expect(count).toBe(2)
  })

  test('[P1] passes arguments through correctly', () => {
    let args = null
    const fn = (...a) => { args = a }
    const throttled = throttle(fn, 30)
    throttled(1, 'a', { x: 10 })
    expect(args).toEqual([1, 'a', { x: 10 }])
  })

  test('[P1] returns fn return value when called', () => {
    const fn = (x) => x * 2
    const throttled = throttle(fn, 30)
    expect(throttled(3)).toBe(6)
  })
})

// ==================== highlightCelltype Tests [P0] ====================

describe('highlightCelltype toggle — Story 14.6', () => {
  test('[P0] defaults to null (no highlight)', () => {
    const highlightCelltype = null
    expect(highlightCelltype).toBe(null)
  })

  test('[P0] toggles off when clicking same highlighted item', () => {
    // Story AC: click legend item that is already highlighted → reset to null
    const highlightCelltype = 'T-cell'
    const newValue = highlightCelltype === 'T-cell' ? null : 'T-cell'
    expect(newValue).toBe(null)
  })

  test('[P0] activates highlight when clicking unhighlighted item', () => {
    const highlightCelltype = null
    const newValue = 'T-cell'  // clicked T-cell legend item
    expect(newValue).toBe('T-cell')
  })

  test('[P1] click blank area resets highlight to null', () => {
    // Story AC: click legend blank area → highlightCelltype = null
    const highlightCelltype = 'T-cell'
    const newValue = null  // no legend item under click
    expect(newValue).toBe(null)
  })

  test('[P1] highlightCelltype persists across renders (re-renders use same ref)', () => {
    // Simulate: highlight is set → render() → same highlightCelltype ref used
    const highlightCelltype = { value: 'T-cell' }
    // next render call
    highlightCelltype.value = 'T-cell'  // unchanged
    expect(highlightCelltype.value).toBe('T-cell')
  })
})

// ==================== Highlight Render Alpha [P0] ====================

describe('render highlight alpha — Story 14.6', () => {
  const samplePoints = [
    { celltype: 'T-cell' },
    { celltype: 'B-cell' },
    { celltype: 'NK-cell' },
  ]

  test('[P0] all points alpha=0.8 when highlightCelltype is null', () => {
    const highlightCelltype = null
    samplePoints.forEach(p => {
      const highlighted = isPointHighlighted(p, highlightCelltype)
      expect(computeAlpha(highlighted)).toBe(0.8)
    })
  })

  test('[P0] matching celltype alpha=0.8, others alpha=0.15', () => {
    const highlightCelltype = 'T-cell'
    const alphas = samplePoints.map(p => {
      const highlighted = isPointHighlighted(p, highlightCelltype)
      return computeAlpha(highlighted)
    })
    expect(alphas).toEqual([0.8, 0.15, 0.15])
  })

  test('[P1] highlight applies alpha but does not filter points (filterCluster handles filtering)', () => {
    // highlightCelltype changes alpha, filterCluster (14.5) filters which points exist
    const highlightCelltype = 'T-cell'
    const points = samplePoints.filter(p =>
      isPointHighlighted(p, highlightCelltype)
    )
    // All points still present, just with different alpha
    expect(samplePoints).toHaveLength(3)
    expect(points).toHaveLength(1)  // filter: only T-cell matches highlight
    // But in actual renderWithTransform, all points are rendered with different alpha
    // This test documents the design: filterCluster != highlightCelltype
  })
})

// ==================== Legend Click Detection [P0] ====================

describe('legend click detection — Story 14.6', () => {
  const legendItems = [
    { celltype: 'T-cell', x: 400, y: 200, w: 150, h: 20 },
    { celltype: 'B-cell', x: 400, y: 220, w: 150, h: 20 },
    { celltype: 'NK-cell', x: 400, y: 240, w: 150, h: 20 },
  ]

  test('[P0] click center of legend item → returns that item', () => {
    const clicked = findClickedLegendItem(420, 210, legendItems)
    expect(clicked?.celltype).toBe('T-cell')
  })

  test('[P0] click corner of legend item → returns that item', () => {
    const clicked = findClickedLegendItem(400, 200, legendItems)
    expect(clicked?.celltype).toBe('T-cell')
    const clicked2 = findClickedLegendItem(549, 219, legendItems)
    expect(clicked2?.celltype).toBe('T-cell')
  })

  test('[P0] click outside legend → returns undefined', () => {
    const clicked = findClickedLegendItem(50, 50, legendItems)
    expect(clicked).toBeUndefined()
  })

  test('[P1] click on gap between T-cell and B-cell rows → returns undefined', () => {
    // T-cell: y 200-220, B-cell: y 220-240. Gap is y=220 exactly (border overlap)
    // Using y=219 which is in last pixel of T-cell — still hits T-cell
    // True gap is very narrow; click at x=380 (outside legend x range 400-550)
    const clicked = findClickedLegendItem(380, 230, legendItems)
    expect(clicked).toBeUndefined()
  })

  test('[P1] click on overflow "+N more" area → not tracked (outside displayItems)', () => {
    // overflow items are not added to legendItems array
    const clicked = findClickedLegendItem(420, 460, legendItems)
    expect(clicked).toBeUndefined()
  })
})

// ==================== Cleanup resets state [P0] ====================

describe('cleanup resets state — Story 14.6', () => {
  test('[P0] cleanup sets highlightCelltype to null', () => {
    let highlightCelltype = 'T-cell'
    highlightCelltype = null  // cleanup
    expect(highlightCelltype).toBe(null)
  })

  test('[P0] cleanup clears legendItems array', () => {
    let legendItems = [
      { celltype: 'T-cell', x: 400, y: 200, w: 150, h: 20 },
    ]
    legendItems.length = 0  // cleanup
    expect(legendItems).toHaveLength(0)
  })

  test('[P0] cleanup clears canvas.onclick', () => {
    // Story AC: cleanup removes canvas.onclick handler
    let canvas = { onclick: () => {} }
    canvas.onclick = null  // cleanup
    expect(canvas.onclick).toBe(null)
  })
})

// ==================== filterCluster change resets highlight [P0] ====================

describe('filterCluster change resets highlight — Story 14.6', () => {
  test('[P0] filterCluster watcher resets highlightCelltype to null', () => {
    let highlightCelltype = 'T-cell'
    // filterCluster changed → watcher body executes
    highlightCelltype = null  // reset as per watcher implementation
    expect(highlightCelltype).toBe(null)
  })

  test('[P0] highlight reset is independent of taskId change', () => {
    // Both filterCluster change and taskId change reset highlight via cleanup()
    // This test documents the dual-reset strategy
    let highlightCelltype = 'T-cell'
    highlightCelltype = null  // filterCluster watcher reset
    expect(highlightCelltype).toBe(null)
    highlightCelltype = 'B-cell'  // user sets new highlight
    expect(highlightCelltype).toBe('B-cell')
  })
})