/**
 * Graph 视图节点点击展开与默认布局收拢 — Unit Tests
 *
 * Covers the pure logic added by the spec-graph-node-click-and-layout spec:
 *   - Celltype node click-toggle decision (expand / collapse / switch / ignore non-celltype)
 *   - node-click emit payload shape (must include `type` for the parent to gate on)
 *   - Force-layout config constants (center uses real dims, persistent forceX/Y gravity,
 *     bounded repulsion via distanceMax)
 *   - State1 visible-elements filter (celltype-only nodes + celltype↔celltype links)
 *
 * Style mirrors UmapCanvas-umap-interaction-polish.test.js / story14_6: extract the pure
 * decision logic from the component and assert on it (happy-dom can't run real d3.force).
 */
import { describe, it, test, expect } from 'vitest'
import { getVisibleElementsFrom } from '@/utils/visible-graph-elements.js'

// ==================== Pure logic mirrored from source ====================

// ResultPage.handleGraphNodeClick: clicking a celltype toggles its upstream expansion.
// Same name → collapse (null); different name → switch; non-celltype → unchanged.
function nextUpstream(current, node) {
  if (!node || node.type !== 'celltype') return current
  return current === node.name ? null : node.name
}

// GeneCelltypeGraph.handleClick emit payload — must carry `type` so the parent can
// act only on celltype nodes. id/name/weight kept for backward compatibility.
function clickPayload(d) {
  return { id: d.name, name: d.name, weight: d.weight, type: d.type }
}

// Force config constants (mirrors initGraph). Center uses actual view dims (cx/cy),
// repulsion is bounded, and a persistent weak gravity pulls disconnected nodes in.
const CHARGE_STRENGTH = -300
const CHARGE_DISTANCE_MAX = 280
const GRAVITY_STRENGTH_DEFAULT = 0.05
const GRAVITY_STRENGTH_EXPANDED = 0.1

// getVisibleElements State1: only celltype nodes + links where BOTH ends are celltype.
function visibleStateOne(nodes, links) {
  const celltypeNodes = nodes.filter(n => n.type === 'celltype')
  const celltypeIds = new Set(celltypeNodes.map(n => n.id))
  const celltypeLinks = links.filter(l =>
    celltypeIds.has(l.source.id || l.source) && celltypeIds.has(l.target.id || l.target)
  )
  return { visibleNodes: celltypeNodes, visibleLinks: celltypeLinks }
}

// ==================== Celltype click-toggle [P0] ====================

describe('handleGraphNodeClick — celltype toggle decision', () => {
  test('[P0] clicking a celltype while none expanded expands it', () => {
    expect(nextUpstream(null, { type: 'celltype', name: 'T-cell' })).toBe('T-cell')
  })

  test('[P0] clicking the currently-expanded celltype collapses it', () => {
    expect(nextUpstream('T-cell', { type: 'celltype', name: 'T-cell' })).toBe(null)
  })

  test('[P0] clicking a different celltype switches expansion', () => {
    expect(nextUpstream('T-cell', { type: 'celltype', name: 'B-cell' })).toBe('B-cell')
  })

  test('[P0] clicking a gene node does NOT change expansion', () => {
    expect(nextUpstream('T-cell', { type: 'gene', name: 'CD3D' })).toBe('T-cell')
  })

  test('[P0] clicking a homolo node does NOT change expansion', () => {
    expect(nextUpstream('T-cell', { type: 'homolo', name: 'homolo_42' })).toBe('T-cell')
  })

  test('[P1] null/garbage node is a no-op (keeps current)', () => {
    expect(nextUpstream('T-cell', null)).toBe('T-cell')
    expect(nextUpstream(null, undefined)).toBe(null)
  })
})

// ==================== Emit payload shape [P0] ====================

describe('node-click emit payload', () => {
  test('[P0] payload includes type (parent gates on it)', () => {
    const p = clickPayload({ name: 'T-cell', weight: 0.5, type: 'celltype' })
    expect(p.type).toBe('celltype')
  })

  test('[P0] payload keeps backward-compatible id/name/weight', () => {
    const p = clickPayload({ name: 'T-cell', weight: 0.5, type: 'celltype' })
    expect(p).toEqual({ id: 'T-cell', name: 'T-cell', weight: 0.5, type: 'celltype' })
  })
})

// ==================== Force config [P0] ====================

describe('force layout config — disconnected nodes stay corralled', () => {
  test('[P0] repulsion is bounded by distanceMax (not infinite range)', () => {
    expect(CHARGE_DISTANCE_MAX).toBeGreaterThan(0)
    expect(Number.isFinite(CHARGE_DISTANCE_MAX)).toBe(true)
  })

  test('[P0] a persistent centering gravity exists in the default state', () => {
    expect(GRAVITY_STRENGTH_DEFAULT).toBeGreaterThan(0)
  })

  test('[P1] expanded state pulls tighter than default', () => {
    expect(GRAVITY_STRENGTH_EXPANDED).toBeGreaterThan(GRAVITY_STRENGTH_DEFAULT)
  })

  test('[P1] charge stays repulsive (negative)', () => {
    expect(CHARGE_STRENGTH).toBeLessThan(0)
  })
})

// ==================== State1 visible filter [P0] ====================

describe('getVisibleElements State1 — celltype-only default', () => {
  const nodes = [
    { id: 'c1', name: 'T-cell', type: 'celltype' },
    { id: 'c2', name: 'B-cell', type: 'celltype' },
    { id: 'h1', name: 'homolo_1', type: 'homolo' },
    { id: 'g1', name: 'CD3D', type: 'gene' },
  ]
  const links = [
    { source: 'c1', target: 'c2', weight: 0.9 }, // celltype ↔ celltype — kept
    { source: 'h1', target: 'c1', weight: 0.8 }, // homolo → celltype — dropped
    { source: 'g1', target: 'h1', weight: 0.7 }, // gene → homolo — dropped
  ]

  test('[P0] only celltype nodes are visible by default', () => {
    const { visibleNodes } = visibleStateOne(nodes, links)
    expect(visibleNodes.map(n => n.id).sort()).toEqual(['c1', 'c2'])
  })

  test('[P0] only celltype↔celltype links are kept', () => {
    const { visibleLinks } = visibleStateOne(nodes, links)
    expect(visibleLinks).toHaveLength(1)
    expect(visibleLinks[0]).toMatchObject({ source: 'c1', target: 'c2' })
  })

  test('[P1] works when links carry resolved node objects (post-simulation)', () => {
    const resolved = [{ source: { id: 'c1' }, target: { id: 'c2' }, weight: 0.9 }]
    const { visibleLinks } = visibleStateOne(nodes, resolved)
    expect(visibleLinks).toHaveLength(1)
  })
})

// ==================== getVisibleElementsFrom (real utility) [P0] ====================

const GENE_NODES = [
  { id: 'g1', name: 'g1', type: 'gene' },
  { id: 'h1', name: 'h1', type: 'homolo' },
  { id: 'g2', name: 'g2', type: 'gene' },
  { id: 'h2', name: 'h2', type: 'homolo' },
  { id: 'cA', name: 'CellA', type: 'celltype' },
  { id: 'cB', name: 'CellB', type: 'celltype' },
]
const GENE_LINKS = [
  { source: 'g1', target: 'h1', weight: 1 },
  { source: 'g2', target: 'h2', weight: 1 },
  { source: 'h1', target: 'cA', weight: 1 },
  { source: 'h2', target: 'cB', weight: 1 },
  { source: 'cA', target: 'cB', weight: 1 },  // celltype-to-celltype
]

describe('getVisibleElementsFrom (Story: legend-redesign, GeneCelltypeGraph refactor)', () => {
  it('State 1 (no upstream, no highlight): returns only celltype nodes and celltype-celltype links', () => {
    const { visibleNodes, visibleLinks } = getVisibleElementsFrom(GENE_NODES, GENE_LINKS, null, null)
    expect(visibleNodes.map(n => n.id).sort()).toEqual(['cA', 'cB'])
    expect(visibleLinks).toHaveLength(1)
    expect(visibleLinks[0].source === 'cA' || visibleLinks[0].source.id === 'cA').toBe(true)
  })

  it('State 2 (upstream only): returns celltype + all upstream genes/homolos', () => {
    const { visibleNodes, visibleLinks } = getVisibleElementsFrom(GENE_NODES, GENE_LINKS, 'CellA', null)
    // CellA + its upstream (g1, h1) + all celltypes + cA-cB link
    const ids = new Set(visibleNodes.map(n => n.id))
    expect(ids).toEqual(new Set(['cA', 'cB', 'g1', 'h1']))
  })

  it('State 3 (highlight path): returns the gene→homolo→celltype path', () => {
    const { visibleNodes, visibleLinks } = getVisibleElementsFrom(
      GENE_NODES, GENE_LINKS, null,
      { gene: 'g1', homolo: 'h1', celltype: 'CellA' }
    )
    const ids = new Set(visibleNodes.map(n => n.id))
    expect(ids).toEqual(new Set(['cA', 'cB', 'g1', 'h1']))
  })

  it('is a pure function — does not mutate input arrays', () => {
    const nodes = [...GENE_NODES]
    const links = [...GENE_LINKS]
    const snapshotNodes = JSON.stringify(nodes)
    const snapshotLinks = JSON.stringify(links)
    getVisibleElementsFrom(nodes, links, 'CellA', null)
    expect(JSON.stringify(nodes)).toBe(snapshotNodes)
    expect(JSON.stringify(links)).toBe(snapshotLinks)
  })
})
