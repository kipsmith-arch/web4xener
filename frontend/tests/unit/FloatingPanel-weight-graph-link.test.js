/**
 * 权重表行点击驱动 graph 展开 — Unit Tests
 *
 * Covers the pure logic added by spec-graph-weight-table-link:
 *   - Weight-table row click → graph-expand-change emit payload (the row's celltype)
 *   - Parent toggle decision on graphUpstreamCelltype (same → collapse, different → switch)
 *     reusing the SAME single source of truth as graph node clicks
 *   - Active-row class predicate (row.celltype === graphUpstream)
 *   - Forwarder ignores rows without a celltype (no spurious emit)
 *
 * Style mirrors GeneCelltypeGraph-graph-interaction.test.js: extract the pure decision
 * logic from the components and assert on it (no real DOM / el-table needed).
 */
import { describe, test, expect } from 'vitest'

// ==================== Pure logic mirrored from source ====================

// FloatingPanel.handleWeightRowClick: pure forwarder — emits the row's celltype,
// or nothing when the row lacks a celltype. The parent owns the toggle.
function rowClickEmit(row) {
  if (!row || !row.celltype) return undefined // no emit
  return row.celltype
}

// ResultPage.handleGraphExpandChange: toggle on the shared graphUpstreamCelltype.
// Identical semantics to handleGraphNodeClick so both sources stay in sync.
function nextUpstream(current, celltype) {
  if (!celltype) return current
  return current === celltype ? null : celltype
}

// FloatingPanel.weightRowClassName: reflect the externally-driven graphUpstream.
function rowClass(row, graphUpstream) {
  return row && row.celltype === graphUpstream ? 'weight-row-active' : ''
}

// ==================== Row-click emit payload [P0] ====================

describe('handleWeightRowClick — forwards the row celltype', () => {
  test('[P0] emits the clicked row celltype', () => {
    expect(rowClickEmit({ celltype: 'T-cell', init_weight: 0.9 })).toBe('T-cell')
  })

  test('[P0] does NOT emit for a row without a celltype', () => {
    expect(rowClickEmit({ init_weight: 0.5 })).toBeUndefined()
    expect(rowClickEmit(null)).toBeUndefined()
    expect(rowClickEmit({ celltype: '' })).toBeUndefined()
  })
})

// ==================== Parent toggle decision [P0] ====================

describe('handleGraphExpandChange — toggle shared single source of truth', () => {
  test('[P0] clicking a row while none expanded expands it', () => {
    expect(nextUpstream(null, 'T-cell')).toBe('T-cell')
  })

  test('[P0] clicking the currently-expanded celltype collapses it', () => {
    expect(nextUpstream('T-cell', 'T-cell')).toBe(null)
  })

  test('[P0] clicking a different celltype switches expansion', () => {
    expect(nextUpstream('T-cell', 'B-cell')).toBe('B-cell')
  })

  test('[P1] falsy celltype leaves state unchanged', () => {
    expect(nextUpstream('T-cell', null)).toBe('T-cell')
    expect(nextUpstream('T-cell', '')).toBe('T-cell')
  })

  test('[P0] semantics match graph-node toggle (parity)', () => {
    // Graph node click and weight-table click must produce identical transitions
    // because they write the same ref.
    const graphNodeToggle = (cur, name) => (cur === name ? null : name)
    for (const [cur, x] of [[null, 'A'], ['A', 'A'], ['A', 'B']]) {
      expect(nextUpstream(cur, x)).toBe(graphNodeToggle(cur, x))
    }
  })
})

// ==================== Active-row reflection [P0] ====================

describe('weightRowClassName — reflect graphUpstream as active row', () => {
  test('[P0] matching celltype gets the active class', () => {
    expect(rowClass({ celltype: 'T-cell' }, 'T-cell')).toBe('weight-row-active')
  })

  test('[P0] non-matching celltype gets no class', () => {
    expect(rowClass({ celltype: 'B-cell' }, 'T-cell')).toBe('')
  })

  test('[P1] null graphUpstream → no row active', () => {
    expect(rowClass({ celltype: 'T-cell' }, null)).toBe('')
  })

  test('[P1] reflects graph-originated expansion (bidirectional)', () => {
    // A celltype expanded by clicking the graph node shows as the active table row.
    const graphUpstream = 'Neuron'
    expect(rowClass({ celltype: 'Neuron' }, graphUpstream)).toBe('weight-row-active')
    expect(rowClass({ celltype: 'Glia' }, graphUpstream)).toBe('')
  })
})
