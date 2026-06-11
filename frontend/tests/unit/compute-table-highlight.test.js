/**
 * Table 视图接入共享交互模型 — Unit Tests
 *
 * Covers spec-evidence-table-interaction:
 *   - computeTableHighlight: 三优先级 (selectedGene > highlightPath > graphUpstream)
 *       · graphUpstream (State2): celltype 上游扇形 gene→homolo→celltype
 *       · highlightPath  (State3): 仅单条 gene→homolo→celltype 路径 (3 节点 + 2 边)
 *       · selectedGene  (表特有): gene 下游扇形
 *       · type 门控自同源 (gene 与 homolo 同 label)
 *       · 空/非法输入 → 空集
 *   - nextSelectedGene: gene 点击 toggle
 *   - 纯逻辑镜像: ResultPage.handleCelltypeClick 与 graph 节点点击 / 权重行 toggle parity
 *
 * computeTableHighlight 直接吃 parseGeneGraphXml 的 {nodes,edges} JSON（非 XML），故
 * fixture 直接构造对象。风格沿用 compute-best-homolo / FloatingPanel-weight-graph-link。
 */
import { describe, test, expect } from 'vitest'
import { computeTableHighlight, nextSelectedGene } from '@/utils/compute-table-highlight.js'

// ==================== fixture ====================
// gene_A(GeneA) ─┬─→ homolo_1(Hm1) ─→ ct_meso(Meso)
//                └─→ homolo_2(Hm2) ─┬→ ct_meso(Meso)
// gene_B(GeneB) ────→ homolo_2(Hm2) ─┘ + homolo_2 ─→ ct_phlo(Phlo)
const GRAPH = {
  nodes: [
    { id: 'gene_A', type: 'gene', label: 'GeneA' },
    { id: 'gene_B', type: 'gene', label: 'GeneB' },
    { id: 'homolo_1', type: 'homolo', label: 'Hm1' },
    { id: 'homolo_2', type: 'homolo', label: 'Hm2' },
    { id: 'ct_meso', type: 'celltype', label: 'Meso' },
    { id: 'ct_phlo', type: 'celltype', label: 'Phlo' },
  ],
  edges: [
    { source: 'gene_A', target: 'homolo_1' },
    { source: 'gene_A', target: 'homolo_2' },
    { source: 'gene_B', target: 'homolo_2' },
    { source: 'homolo_1', target: 'ct_meso' },
    { source: 'homolo_2', target: 'ct_meso' },
    { source: 'homolo_2', target: 'ct_phlo' },
  ],
}

const sorted = set => [...set].sort()

// ==================== State2: graphUpstream celltype 上游扇形 [P0] ====================

describe('computeTableHighlight — graphUpstream (State2 celltype 上游扇形)', () => {
  test('[P0] 高亮该 celltype + 其全部上游 homolo/gene + 连边', () => {
    const hl = computeTableHighlight(GRAPH, { graphUpstream: 'Meso' })
    expect(sorted(hl.nodes)).toEqual(['ct_meso', 'gene_A', 'gene_B', 'homolo_1', 'homolo_2'])
    expect(sorted(hl.links)).toEqual([
      'gene_A->homolo_1', 'gene_A->homolo_2', 'gene_B->homolo_2',
      'homolo_1->ct_meso', 'homolo_2->ct_meso',
    ])
  })

  test('[P0] 不含其它 celltype（Phlo 及其独占边被淡出）', () => {
    const hl = computeTableHighlight(GRAPH, { graphUpstream: 'Meso' })
    expect(hl.nodes.has('ct_phlo')).toBe(false)
    expect(hl.links.has('homolo_2->ct_phlo')).toBe(false)
  })

  test('[P1] 未知 celltype → 空集', () => {
    const hl = computeTableHighlight(GRAPH, { graphUpstream: 'no-such' })
    expect(hl.nodes.size).toBe(0)
    expect(hl.links.size).toBe(0)
  })
})

// ==================== State3: highlightPath 单条路径 [P0] ====================

describe('computeTableHighlight — highlightPath (State3 单条路径)', () => {
  test('[P0] 仅高亮 gene→homolo→celltype 的 3 节点 + 2 边', () => {
    const hl = computeTableHighlight(GRAPH, {
      highlightPath: { gene: 'GeneA', homolo: 'Hm1', celltype: 'Meso' },
    })
    expect(sorted(hl.nodes)).toEqual(['ct_meso', 'gene_A', 'homolo_1'])
    expect(sorted(hl.links)).toEqual(['gene_A->homolo_1', 'homolo_1->ct_meso'])
  })

  test('[P0] 不牵连同 homolo 的其它 gene/celltype（GeneB / Phlo 不在内）', () => {
    const hl = computeTableHighlight(GRAPH, {
      highlightPath: { gene: 'GeneA', homolo: 'Hm2', celltype: 'Phlo' },
    })
    expect(sorted(hl.nodes)).toEqual(['ct_phlo', 'gene_A', 'homolo_2'])
    expect(hl.nodes.has('gene_B')).toBe(false)
    expect(hl.nodes.has('ct_meso')).toBe(false)
    expect(sorted(hl.links)).toEqual(['gene_A->homolo_2', 'homolo_2->ct_phlo'])
  })

  test('[P1] 不完整 highlightPath（缺 celltype）→ 落到下一优先级或空', () => {
    const hl = computeTableHighlight(GRAPH, { highlightPath: { gene: 'GeneA', homolo: 'Hm1' } })
    expect(hl.nodes.size).toBe(0) // 既无 graphUpstream/selectedGene → 空
  })
})

// ==================== selectedGene: gene 下游扇形 [P0] ====================

describe('computeTableHighlight — selectedGene (表特有下游扇形)', () => {
  test('[P0] 高亮该 gene + 其全部下游 homolo/celltype + 连边', () => {
    const hl = computeTableHighlight(GRAPH, { selectedGene: 'GeneA' })
    expect(sorted(hl.nodes)).toEqual(['ct_meso', 'ct_phlo', 'gene_A', 'homolo_1', 'homolo_2'])
    expect(sorted(hl.links)).toEqual([
      'gene_A->homolo_1', 'gene_A->homolo_2',
      'homolo_1->ct_meso', 'homolo_2->ct_meso', 'homolo_2->ct_phlo',
    ])
  })

  test('[P0] 不含其它 gene（GeneB 不在内）', () => {
    const hl = computeTableHighlight(GRAPH, { selectedGene: 'GeneA' })
    expect(hl.nodes.has('gene_B')).toBe(false)
  })

  test('[P1] 未知 gene → 空集', () => {
    expect(computeTableHighlight(GRAPH, { selectedGene: 'no-gene' }).nodes.size).toBe(0)
  })
})

// ==================== 优先级 selectedGene > highlightPath > graphUpstream [P0] ====================

describe('computeTableHighlight — 优先级', () => {
  test('[P0] selectedGene 压过 highlightPath 与 graphUpstream', () => {
    const hl = computeTableHighlight(GRAPH, {
      selectedGene: 'GeneA',
      highlightPath: { gene: 'GeneB', homolo: 'Hm2', celltype: 'Meso' },
      graphUpstream: 'Phlo',
    })
    // == selectedGene=GeneA 的下游扇形
    expect(sorted(hl.nodes)).toEqual(['ct_meso', 'ct_phlo', 'gene_A', 'homolo_1', 'homolo_2'])
  })

  test('[P0] 无 selectedGene 时 highlightPath 压过 graphUpstream', () => {
    const hl = computeTableHighlight(GRAPH, {
      highlightPath: { gene: 'GeneA', homolo: 'Hm1', celltype: 'Meso' },
      graphUpstream: 'Phlo',
    })
    expect(sorted(hl.nodes)).toEqual(['ct_meso', 'gene_A', 'homolo_1']) // == 单条路径
  })

  test('[P0] 三者皆空 → 空集（无高亮态，全部正常）', () => {
    const hl = computeTableHighlight(GRAPH, {})
    expect(hl.nodes.size).toBe(0)
    expect(hl.links.size).toBe(0)
  })
})

// ==================== type 门控自同源 [P0] ====================

describe('computeTableHighlight — type 门控（gene 与 homolo 同 label）', () => {
  // 真实数据：gene_ATCG00490 与 homolo_ATCG00490 的 label 都是 'X'。
  const SELF = {
    nodes: [
      { id: 'gene_X', type: 'gene', label: 'X' },
      { id: 'homolo_X', type: 'homolo', label: 'X' },
      { id: 'ct_m', type: 'celltype', label: 'M' },
    ],
    edges: [
      { source: 'gene_X', target: 'homolo_X' },
      { source: 'homolo_X', target: 'ct_m' },
    ],
  }

  test('[P0] singlePath 按 type+label 双门控命中正确节点，无跨类型误命中', () => {
    const hl = computeTableHighlight(SELF, { highlightPath: { gene: 'X', homolo: 'X', celltype: 'M' } })
    expect(sorted(hl.nodes)).toEqual(['ct_m', 'gene_X', 'homolo_X'])
    expect(sorted(hl.links)).toEqual(['gene_X->homolo_X', 'homolo_X->ct_m'])
  })

  test('[P0] selectedGene=X 只从 gene 类型出发（不把 homolo_X 当起点）', () => {
    const hl = computeTableHighlight(SELF, { selectedGene: 'X' })
    // gene_X → homolo_X → ct_m
    expect(sorted(hl.nodes)).toEqual(['ct_m', 'gene_X', 'homolo_X'])
    expect(sorted(hl.links)).toEqual(['gene_X->homolo_X', 'homolo_X->ct_m'])
  })
})

// ==================== 兜底 [P1] ====================

describe('computeTableHighlight — 兜底', () => {
  test('[P1] null / 非法 graph → 空集', () => {
    const empty = { nodes: 0, links: 0 }
    for (const g of [null, undefined, {}, { nodes: [] }, { edges: [] }, { nodes: 'x', edges: [] }]) {
      const hl = computeTableHighlight(g, { graphUpstream: 'Meso' })
      expect({ nodes: hl.nodes.size, links: hl.links.size }).toEqual(empty)
    }
  })

  test('[P1] 缺 state 参数 → 空集（不抛错）', () => {
    expect(computeTableHighlight(GRAPH).nodes.size).toBe(0)
  })
})

// ==================== nextSelectedGene toggle [P0] ====================

describe('nextSelectedGene — 表特有 gene 点击 toggle', () => {
  test('[P0] 无选中 → 选中点击的 gene', () => {
    expect(nextSelectedGene(null, 'GeneA')).toBe('GeneA')
  })
  test('[P0] 点击当前选中 gene → 取消', () => {
    expect(nextSelectedGene('GeneA', 'GeneA')).toBe(null)
  })
  test('[P0] 点击不同 gene → 切换', () => {
    expect(nextSelectedGene('GeneA', 'GeneB')).toBe('GeneB')
  })
  test('[P1] falsy label → 保持当前', () => {
    expect(nextSelectedGene('GeneA', null)).toBe('GeneA')
    expect(nextSelectedGene('GeneA', '')).toBe('GeneA')
  })
})

// ==================== handleCelltypeClick toggle parity [P0] ====================

// ResultPage.handleCelltypeClick: toggle 同一 graphUpstreamCelltype 真源。
// 必须与 graph 节点点击 / 权重行点击逐字一致。
function nextUpstream(current, celltype) {
  if (!celltype) return current
  return current === celltype ? null : celltype
}

describe('handleCelltypeClick — 与 graph/权重行 toggle parity', () => {
  test('[P0] none→A 展开；A→A 收起；A→B 切换；falsy 保持', () => {
    expect(nextUpstream(null, 'Meso')).toBe('Meso')
    expect(nextUpstream('Meso', 'Meso')).toBe(null)
    expect(nextUpstream('Meso', 'Phlo')).toBe('Phlo')
    expect(nextUpstream('Meso', null)).toBe('Meso')
  })

  test('[P0] 三个来源（graph 节点 / 权重行 / Table celltype）transition 完全一致', () => {
    const graphNodeToggle = (cur, name) => (cur === name ? null : name)
    for (const [cur, x] of [[null, 'A'], ['A', 'A'], ['A', 'B']]) {
      expect(nextUpstream(cur, x)).toBe(graphNodeToggle(cur, x))
    }
  })
})
