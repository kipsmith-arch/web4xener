/**
 * Graph 展开/收起平滑过渡 — Unit Tests
 *
 * Covers the pure logic added by spec-graph-expand-smooth:
 *   - Position snapshot: only nodes with FINITE positions are captured
 *     (parsed-but-never-simulated nodes have undefined x/y and must NOT be carried over)
 *   - Position restore: matching id keeps its position; everything else seeds at center
 *   - Render-option semantics per trigger (data → full+fit; expand/highlight → preserve, no fit)
 *
 * Style mirrors GeneCelltypeGraph-graph-interaction.test.js / umap-interaction-polish:
 * extract the pure decision logic from the component and assert on it.
 */
import { describe, test, expect } from 'vitest'

// ==================== Pure logic mirrored from initGraph ====================

// Snapshot current node positions by id BEFORE re-parse — only fully-finite positions.
function snapshotPositions(nodes) {
  return new Map(
    nodes
      .filter(n => Number.isFinite(n.x) && Number.isFinite(n.y))
      .map(n => [n.id, { x: n.x, y: n.y }])
  )
}

// Restore preserved positions onto fresh nodes; seed anything else at center.
function restorePositions(nodes, prevPos, cx, cy) {
  nodes.forEach(n => {
    const p = prevPos.get(n.id)
    n.x = p ? p.x : cx
    n.y = p ? p.y : cy
  })
  return nodes
}

// Watcher → initGraph options. data = full rebuild + fit; expand/highlight = preserve, no fit.
const RENDER_OPTS = {
  data: { preserve: false, fit: true },
  showAllUpstream: { preserve: true, fit: false },
  highlightPath: { preserve: true, fit: false },
}

// ==================== Position snapshot [P0] ====================

describe('snapshotPositions — only finite positions carried over', () => {
  test('[P0] captures simulated nodes (finite x/y)', () => {
    const snap = snapshotPositions([
      { id: 'c1', x: 100, y: 200 },
      { id: 'c2', x: 300, y: 400 },
    ])
    expect(snap.get('c1')).toEqual({ x: 100, y: 200 })
    expect(snap.size).toBe(2)
  })

  test('[P0] skips parsed-but-never-simulated nodes (undefined x)', () => {
    const snap = snapshotPositions([
      { id: 'c1', x: 100, y: 200 },
      { id: 'h1' }, // never visible → no x/y
    ])
    expect(snap.has('c1')).toBe(true)
    expect(snap.has('h1')).toBe(false) // must NOT carry over a bogus undefined position
  })

  test('[P1] NaN positions are excluded', () => {
    const snap = snapshotPositions([{ id: 'c1', x: NaN, y: 5 }])
    expect(snap.has('c1')).toBe(false)
  })

  test('[P1] finite-x-but-non-finite-y is excluded (symmetric filter)', () => {
    const snap = snapshotPositions([{ id: 'c1', x: 5, y: NaN }, { id: 'c2', x: 5, y: undefined }])
    expect(snap.has('c1')).toBe(false)
    expect(snap.has('c2')).toBe(false)
  })
})

// ==================== Force policy on preserve [P0] ====================

// On a preserve re-render we drop the rigid forceCenter (it would translate the
// whole layout when the visible set shrinks) and lower alpha; otherwise full.
function forcePolicy(preserve) {
  return { center: preserve ? null : 'forceCenter', alpha: preserve ? 0.3 : 1 }
}

describe('forcePolicy — preserve keeps the layout still', () => {
  test('[P0] preserve drops forceCenter and lowers alpha', () => {
    expect(forcePolicy(true)).toEqual({ center: null, alpha: 0.3 })
  })

  test('[P0] non-preserve keeps forceCenter at full alpha', () => {
    expect(forcePolicy(false)).toEqual({ center: 'forceCenter', alpha: 1 })
  })
})

// ==================== Position restore [P0] ====================

describe('restorePositions — keep matching, seed the rest at center', () => {
  const cx = 400, cy = 300

  test('[P0] persisting node keeps its old position (no jump)', () => {
    const prev = new Map([['c1', { x: 100, y: 200 }]])
    const [n] = restorePositions([{ id: 'c1' }], prev, cx, cy)
    expect(n).toMatchObject({ x: 100, y: 200 })
  })

  test('[P0] newly-revealed node seeds at center', () => {
    const prev = new Map([['c1', { x: 100, y: 200 }]])
    const nodes = restorePositions([{ id: 'c1' }, { id: 'h_new' }], prev, cx, cy)
    expect(nodes[1]).toMatchObject({ x: cx, y: cy }) // h_new not in snapshot → center
  })

  test('[P0] empty snapshot seeds everything at center', () => {
    const nodes = restorePositions([{ id: 'a' }, { id: 'b' }], new Map(), cx, cy)
    expect(nodes.every(n => n.x === cx && n.y === cy)).toBe(true)
  })
})

// ==================== Render-option semantics [P0] ====================

describe('render options per trigger', () => {
  test('[P0] data change → full rebuild + fit (no preserve)', () => {
    expect(RENDER_OPTS.data).toEqual({ preserve: false, fit: true })
  })

  test('[P0] expand (showAllUpstream) → preserve positions, no re-fit', () => {
    expect(RENDER_OPTS.showAllUpstream).toEqual({ preserve: true, fit: false })
  })

  test('[P0] path highlight → preserve positions, no re-fit', () => {
    expect(RENDER_OPTS.highlightPath).toEqual({ preserve: true, fit: false })
  })

  test('[P1] only data-driven renders re-fit the view', () => {
    const fits = Object.entries(RENDER_OPTS).filter(([, o]) => o.fit).map(([k]) => k)
    expect(fits).toEqual(['data'])
  })
})
