/**
 * 「基因 → 最佳同源」表 + State3 路径高亮 — Unit Tests
 *
 * Covers spec-graph-best-homolo-table:
 *   - parseWeightedGraph: GEXF → {nodes, links} with relation_confidence (edge for="5")
 *   - computeBestHomolo: per-gene highest-confidence homolo for a celltype, desc-sorted
 *   - Interaction mirror (FloatingPanel + ResultPage): row-click emit payload,
 *     parent highlightPath toggle, active-row predicate
 *
 * The util tests exercise the REAL functions (happy-dom provides DOMParser, as the
 * existing parse-gene-graph-xml tests rely on). The interaction tests mirror the
 * pure decision logic (style of FloatingPanel-weight-graph-link.test.js).
 */
import { describe, test, expect } from 'vitest'
import { parseWeightedGraph, computeBestHomolo } from '@/utils/compute-best-homolo.js'

// ==================== GEXF fixture ====================
// GeneA → {Hm1 (rc→meso 0.3), Hm2 (rc→meso 0.8)}  ⇒ best = Hm2 (0.8)
// GeneB → Hm3 (rc→meso 0.5)                         ⇒ best = Hm3 (0.5)
// GeneC → Hm4 (no edge to meso)                     ⇒ dropped
// celltype node id === name === "mesophyll"
function gexf(edgeBlocks) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<gexf xmlns="http://www.gexf.net/1.2draft" version="1.2">
  <graph defaultedgetype="directed">
    <nodes>
      <node id="gene_A" label="gene_A"><attvalues><attvalue for="0" value="GeneA"/><attvalue for="1" value="10"/><attvalue for="2" value="gene"/></attvalues></node>
      <node id="gene_B" label="gene_B"><attvalues><attvalue for="0" value="GeneB"/><attvalue for="1" value="8"/><attvalue for="2" value="gene"/></attvalues></node>
      <node id="gene_C" label="gene_C"><attvalues><attvalue for="0" value="GeneC"/><attvalue for="1" value="6"/><attvalue for="2" value="gene"/></attvalues></node>
      <node id="homolo_1" label="homolo_1"><attvalues><attvalue for="0" value="Hm1"/><attvalue for="1" value="5"/><attvalue for="2" value="homolo"/></attvalues></node>
      <node id="homolo_2" label="homolo_2"><attvalues><attvalue for="0" value="Hm2"/><attvalue for="1" value="5"/><attvalue for="2" value="homolo"/></attvalues></node>
      <node id="homolo_3" label="homolo_3"><attvalues><attvalue for="0" value="Hm3"/><attvalue for="1" value="5"/><attvalue for="2" value="homolo"/></attvalues></node>
      <node id="homolo_4" label="homolo_4"><attvalues><attvalue for="0" value="Hm4"/><attvalue for="1" value="5"/><attvalue for="2" value="homolo"/></attvalues></node>
      <node id="mesophyll" label="mesophyll"><attvalues><attvalue for="0" value="mesophyll"/><attvalue for="1" value="1"/><attvalue for="2" value="celltype"/></attvalues></node>
    </nodes>
    <edges>${edgeBlocks}</edges>
  </graph>
</gexf>`
}

const EDGES = `
      <edge source="gene_A" target="homolo_1" id="0"><attvalues><attvalue for="5" value="99"/></attvalues></edge>
      <edge source="gene_A" target="homolo_2" id="1"><attvalues><attvalue for="5" value="99"/></attvalues></edge>
      <edge source="gene_B" target="homolo_3" id="2"><attvalues><attvalue for="5" value="99"/></attvalues></edge>
      <edge source="gene_C" target="homolo_4" id="3"><attvalues><attvalue for="5" value="99"/></attvalues></edge>
      <edge source="homolo_1" target="mesophyll" id="4"><attvalues><attvalue for="5" value="0.3"/></attvalues></edge>
      <edge source="homolo_2" target="mesophyll" id="5"><attvalues><attvalue for="5" value="0.8"/></attvalues></edge>
      <edge source="homolo_3" target="mesophyll" id="6"><attvalues><attvalue for="5" value="0.5"/></attvalues></edge>`

// ==================== parseWeightedGraph [P0] ====================

describe('parseWeightedGraph', () => {
  test('[P0] extracts gene/homolo/celltype nodes with name+type, edges with relationConfidence', () => {
    const { nodes, links } = parseWeightedGraph(gexf(EDGES))
    expect(nodes).toHaveLength(8) // 3 gene + 4 homolo + 1 celltype
    const meso = nodes.find(n => n.id === 'mesophyll')
    expect(meso).toMatchObject({ id: 'mesophyll', name: 'mesophyll', type: 'celltype' })
    const e = links.find(l => l.source === 'homolo_2' && l.target === 'mesophyll')
    expect(e.relationConfidence).toBeCloseTo(0.8)
    expect(links).toHaveLength(7)
  })

  test('[P1] edge without for="5" defaults relationConfidence to 1', () => {
    const xml = gexf(`<edge source="homolo_1" target="mesophyll" id="0"><attvalues/></edge>`)
    const { links } = parseWeightedGraph(xml)
    expect(links).toHaveLength(1)
    expect(links[0].relationConfidence).toBe(1)
  })

  test('[P1] empty / invalid XML → empty graph', () => {
    expect(parseWeightedGraph('')).toEqual({ nodes: [], links: [] })
    expect(parseWeightedGraph(null)).toEqual({ nodes: [], links: [] })
    expect(parseWeightedGraph('<gexf><graph><nodes/></graph>')).toEqual({ nodes: [], links: [] })
  })
})

// ==================== computeBestHomolo [P0] ====================

describe('computeBestHomolo', () => {
  test('[P0] per gene keeps the highest-confidence homolo, sorted desc', () => {
    const graph = parseWeightedGraph(gexf(EDGES))
    const result = computeBestHomolo(graph, 'mesophyll')
    expect(result).toEqual([
      { gene: 'GeneA', homolo: 'Hm2', relationConfidence: 0.8 },
      { gene: 'GeneB', homolo: 'Hm3', relationConfidence: 0.5 },
    ])
  })

  test('[P0] genes whose homolos do not reach the celltype are dropped (GeneC)', () => {
    const graph = parseWeightedGraph(gexf(EDGES))
    const genes = computeBestHomolo(graph, 'mesophyll').map(r => r.gene)
    expect(genes).not.toContain('GeneC')
  })

  test('[P0] matches celltype by id as well as name', () => {
    const graph = parseWeightedGraph(gexf(EDGES))
    // here id === name, but the predicate must accept either
    expect(computeBestHomolo(graph, 'mesophyll')).toHaveLength(2)
  })

  test('[P1] unknown celltype → empty', () => {
    const graph = parseWeightedGraph(gexf(EDGES))
    expect(computeBestHomolo(graph, 'no-such-celltype')).toEqual([])
  })

  test('[P0] self-homolo: gene and its best homolo share a name (dominant real-world case)', () => {
    // Real data: gene_ATCG00490 and homolo_ATCG00490 BOTH have for="0"="ATCG00490".
    // computeBestHomolo must still pick it and emit gene === homolo (a valid self-homolog
    // row). This is what the graph's type-gated State3 highlight expects; the distinct-name
    // fixture above never exercises it. Hm_self (name "X") beats Hm_other (name "Y").
    const xml = `<?xml version="1.0"?>
<gexf xmlns="http://www.gexf.net/1.2draft">
  <graph>
    <nodes>
      <node id="gene_X"><attvalues><attvalue for="0" value="X"/><attvalue for="2" value="gene"/></attvalues></node>
      <node id="homolo_X"><attvalues><attvalue for="0" value="X"/><attvalue for="2" value="homolo"/></attvalues></node>
      <node id="homolo_Y"><attvalues><attvalue for="0" value="Y"/><attvalue for="2" value="homolo"/></attvalues></node>
      <node id="meso"><attvalues><attvalue for="0" value="mesophyll"/><attvalue for="2" value="celltype"/></attvalues></node>
    </nodes>
    <edges>
      <edge source="gene_X" target="homolo_X" id="0"><attvalues><attvalue for="5" value="99"/></attvalues></edge>
      <edge source="gene_X" target="homolo_Y" id="1"><attvalues><attvalue for="5" value="99"/></attvalues></edge>
      <edge source="homolo_X" target="meso" id="2"><attvalues><attvalue for="5" value="0.9"/></attvalues></edge>
      <edge source="homolo_Y" target="meso" id="3"><attvalues><attvalue for="5" value="0.4"/></attvalues></edge>
    </edges>
  </graph>
</gexf>`
    expect(computeBestHomolo(parseWeightedGraph(xml), 'mesophyll'))
      .toEqual([{ gene: 'X', homolo: 'X', relationConfidence: 0.9 }])
  })

  test('[P1] null/empty inputs → empty', () => {
    expect(computeBestHomolo(null, 'mesophyll')).toEqual([])
    expect(computeBestHomolo({ nodes: [], links: [] }, '')).toEqual([])
    expect(computeBestHomolo({ nodes: [], links: [] }, 'mesophyll')).toEqual([])
  })
})

// ==================== Interaction mirror (FloatingPanel + ResultPage) ====================

// FloatingPanel.handleBestHomoloRowClick — pure forwarder of {gene, homolo}
function rowClickEmit(row) {
  if (!row || !row.gene || !row.homolo) return undefined
  return { gene: row.gene, homolo: row.homolo }
}

// ResultPage.handleHighlightPathChange — toggle on shared highlightPath
function nextHighlightPath(current, gene, homolo, celltype) {
  if (!celltype || !gene || !homolo) return current
  const p = current
  return p && p.gene === gene && p.homolo === homolo && p.celltype === celltype
    ? null
    : { gene, homolo, celltype }
}

// FloatingPanel.bestHomoloRowClassName — reflect active highlightPath
function rowClass(row, highlightPath) {
  const hp = highlightPath
  return hp && row && row.gene === hp.gene && row.homolo === hp.homolo
    ? 'best-homolo-row-active'
    : ''
}

describe('handleBestHomoloRowClick — forwards {gene, homolo}', () => {
  test('[P0] emits the clicked row gene+homolo', () => {
    expect(rowClickEmit({ gene: 'GeneA', homolo: 'Hm2', relationConfidence: 0.8 }))
      .toEqual({ gene: 'GeneA', homolo: 'Hm2' })
  })

  test('[P0] does NOT emit for incomplete rows', () => {
    expect(rowClickEmit({ gene: 'GeneA' })).toBeUndefined()
    expect(rowClickEmit({ homolo: 'Hm2' })).toBeUndefined()
    expect(rowClickEmit(null)).toBeUndefined()
  })
})

describe('handleHighlightPathChange — toggle shared highlightPath', () => {
  test('[P0] none → set the triple (celltype from current expansion)', () => {
    expect(nextHighlightPath(null, 'GeneA', 'Hm2', 'mesophyll'))
      .toEqual({ gene: 'GeneA', homolo: 'Hm2', celltype: 'mesophyll' })
  })

  test('[P0] clicking the active row clears it', () => {
    const cur = { gene: 'GeneA', homolo: 'Hm2', celltype: 'mesophyll' }
    expect(nextHighlightPath(cur, 'GeneA', 'Hm2', 'mesophyll')).toBe(null)
  })

  test('[P0] clicking a different row switches', () => {
    const cur = { gene: 'GeneA', homolo: 'Hm2', celltype: 'mesophyll' }
    expect(nextHighlightPath(cur, 'GeneB', 'Hm3', 'mesophyll'))
      .toEqual({ gene: 'GeneB', homolo: 'Hm3', celltype: 'mesophyll' })
  })

  test('[P0] same gene+homolo but different celltype is NOT a toggle-off (switch)', () => {
    const cur = { gene: 'GeneA', homolo: 'Hm2', celltype: 'mesophyll' }
    expect(nextHighlightPath(cur, 'GeneA', 'Hm2', 'phloem'))
      .toEqual({ gene: 'GeneA', homolo: 'Hm2', celltype: 'phloem' })
  })

  test('[P1] no expanded celltype (falsy) leaves state unchanged', () => {
    expect(nextHighlightPath(null, 'GeneA', 'Hm2', null)).toBe(null)
    const cur = { gene: 'GeneA', homolo: 'Hm2', celltype: 'mesophyll' }
    expect(nextHighlightPath(cur, '', 'Hm2', 'mesophyll')).toBe(cur)
  })
})

describe('bestHomoloRowClassName — reflect highlightPath as active row', () => {
  test('[P0] matching gene+homolo gets the active class', () => {
    const hp = { gene: 'GeneA', homolo: 'Hm2', celltype: 'mesophyll' }
    expect(rowClass({ gene: 'GeneA', homolo: 'Hm2' }, hp)).toBe('best-homolo-row-active')
  })

  test('[P0] non-matching row gets no class', () => {
    const hp = { gene: 'GeneA', homolo: 'Hm2', celltype: 'mesophyll' }
    expect(rowClass({ gene: 'GeneB', homolo: 'Hm3' }, hp)).toBe('')
  })

  test('[P1] null highlightPath → no active row', () => {
    expect(rowClass({ gene: 'GeneA', homolo: 'Hm2' }, null)).toBe('')
  })
})
