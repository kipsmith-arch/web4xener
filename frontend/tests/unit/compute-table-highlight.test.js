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
import { computeTableHighlight, nextSelectedNode, orderColumnForFocus, orderColumnsByBarycenter } from '@/utils/compute-table-highlight.js'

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

// ==================== selectedNode=gene: gene 下游扇形 [P0] ====================

describe('computeTableHighlight — selectedNode gene (表特有下游扇形)', () => {
  test('[P0] 高亮该 gene + 其全部下游 homolo/celltype + 连边', () => {
    const hl = computeTableHighlight(GRAPH, { selectedNode: { type: 'gene', label: 'GeneA' } })
    expect(sorted(hl.nodes)).toEqual(['ct_meso', 'ct_phlo', 'gene_A', 'homolo_1', 'homolo_2'])
    expect(sorted(hl.links)).toEqual([
      'gene_A->homolo_1', 'gene_A->homolo_2',
      'homolo_1->ct_meso', 'homolo_2->ct_meso', 'homolo_2->ct_phlo',
    ])
  })

  test('[P0] 不含其它 gene（GeneB 不在内）', () => {
    const hl = computeTableHighlight(GRAPH, { selectedNode: { type: 'gene', label: 'GeneA' } })
    expect(hl.nodes.has('gene_B')).toBe(false)
  })

  test('[P1] 未知 gene → 空集', () => {
    expect(computeTableHighlight(GRAPH, { selectedNode: { type: 'gene', label: 'no-gene' } }).nodes.size).toBe(0)
  })
})

// ==================== selectedNode=homolo: 两头邻域 [P0] ====================

describe('computeTableHighlight — selectedNode homolo (两头都高亮)', () => {
  test('[P0] 高亮该 homolo + 上游 gene + 下游 celltype + 两段连边', () => {
    // Hm2 ← {GeneA, GeneB}（上游）, Hm2 → {Meso, Phlo}（下游）
    const hl = computeTableHighlight(GRAPH, { selectedNode: { type: 'homolo', label: 'Hm2' } })
    expect(sorted(hl.nodes)).toEqual(['ct_meso', 'ct_phlo', 'gene_A', 'gene_B', 'homolo_2'])
    expect(sorted(hl.links)).toEqual([
      'gene_A->homolo_2', 'gene_B->homolo_2',
      'homolo_2->ct_meso', 'homolo_2->ct_phlo',
    ])
  })

  test('[P0] 不牵连别的 homolo（Hm1 及其边不在内）', () => {
    const hl = computeTableHighlight(GRAPH, { selectedNode: { type: 'homolo', label: 'Hm1' } })
    expect(sorted(hl.nodes)).toEqual(['ct_meso', 'gene_A', 'homolo_1'])
    expect(hl.nodes.has('homolo_2')).toBe(false)
    expect(sorted(hl.links)).toEqual(['gene_A->homolo_1', 'homolo_1->ct_meso'])
  })

  test('[P1] 未知 homolo → 空集', () => {
    expect(computeTableHighlight(GRAPH, { selectedNode: { type: 'homolo', label: 'no-hm' } }).nodes.size).toBe(0)
  })
})

// ==================== 优先级 selectedNode > highlightPath > graphUpstream [P0] ====================

describe('computeTableHighlight — 优先级', () => {
  test('[P0] selectedNode 压过 highlightPath 与 graphUpstream', () => {
    const hl = computeTableHighlight(GRAPH, {
      selectedNode: { type: 'gene', label: 'GeneA' },
      highlightPath: { gene: 'GeneB', homolo: 'Hm2', celltype: 'Meso' },
      graphUpstream: 'Phlo',
    })
    // == selectedNode=GeneA 的下游扇形
    expect(sorted(hl.nodes)).toEqual(['ct_meso', 'ct_phlo', 'gene_A', 'homolo_1', 'homolo_2'])
  })

  test('[P0] 无 selectedNode 时 highlightPath 压过 graphUpstream', () => {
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

  test('[P0] selectedNode=gene "X" 只从 gene 类型出发（不把 homolo_X 当起点）', () => {
    const hl = computeTableHighlight(SELF, { selectedNode: { type: 'gene', label: 'X' } })
    // gene_X → homolo_X → ct_m
    expect(sorted(hl.nodes)).toEqual(['ct_m', 'gene_X', 'homolo_X'])
    expect(sorted(hl.links)).toEqual(['gene_X->homolo_X', 'homolo_X->ct_m'])
  })

  test('[P0] selectedNode=homolo "X" 只从 homolo 类型出发（两头都对）', () => {
    const hl = computeTableHighlight(SELF, { selectedNode: { type: 'homolo', label: 'X' } })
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

// ==================== nextSelectedNode toggle [P0] ====================

describe('nextSelectedNode — 表特有 gene/homolo 点击 toggle', () => {
  test('[P0] 无选中 → 选中点击的节点（带 type）', () => {
    expect(nextSelectedNode(null, 'gene', 'GeneA')).toEqual({ type: 'gene', label: 'GeneA' })
    expect(nextSelectedNode(null, 'homolo', 'Hm1')).toEqual({ type: 'homolo', label: 'Hm1' })
  })
  test('[P0] 点击当前选中（同 type+label）→ 取消', () => {
    expect(nextSelectedNode({ type: 'gene', label: 'GeneA' }, 'gene', 'GeneA')).toBe(null)
  })
  test('[P0] 点击不同 label → 切换', () => {
    expect(nextSelectedNode({ type: 'gene', label: 'GeneA' }, 'gene', 'GeneB'))
      .toEqual({ type: 'gene', label: 'GeneB' })
  })
  test('[P0] 同 label 不同 type → 切换（不当作取消）', () => {
    expect(nextSelectedNode({ type: 'gene', label: 'X' }, 'homolo', 'X'))
      .toEqual({ type: 'homolo', label: 'X' })
  })
  test('[P1] falsy label → 保持当前', () => {
    const cur = { type: 'gene', label: 'GeneA' }
    expect(nextSelectedNode(cur, 'gene', null)).toBe(cur)
    expect(nextSelectedNode(cur, 'gene', '')).toBe(cur)
  })
})

// ==================== orderColumnsByBarycenter 连边感知重排 [P0] ====================

describe('orderColumnsByBarycenter — 重心排序减少交叉', () => {
  // 故意把顺序排乱，使初始连线交叉；重心排序后应让相连节点对齐。
  //   g1→hB, g2→hA （gene 顺序 g1,g2；homolo 顺序 hA,hB → 交叉）
  //   hA→cB, hB→cA （同理 celltype 交叉）
  const NODES = [
    { id: 'g1', type: 'gene', label: 'g1' },
    { id: 'g2', type: 'gene', label: 'g2' },
    { id: 'hA', type: 'homolo', label: 'hA' },
    { id: 'hB', type: 'homolo', label: 'hB' },
    { id: 'cA', type: 'celltype', label: 'cA' },
    { id: 'cB', type: 'celltype', label: 'cB' },
  ]
  const EDGES = [
    { source: 'g1', target: 'hB' },
    { source: 'g2', target: 'hA' },
    { source: 'hA', target: 'cB' },
    { source: 'hB', target: 'cA' },
  ]

  test('[P0] 输出每列节点集合不变（不增不减 — 始终展开）', () => {
    const { gene, homolo, celltype } = orderColumnsByBarycenter(NODES, EDGES)
    expect(gene.map(n => n.id).sort()).toEqual(['g1', 'g2'])
    expect(homolo.map(n => n.id).sort()).toEqual(['hA', 'hB'])
    expect(celltype.map(n => n.id).sort()).toEqual(['cA', 'cB'])
  })

  test('[P0] 相连节点行号对齐（减少交叉）', () => {
    const { gene, homolo, celltype } = orderColumnsByBarycenter(NODES, EDGES)
    const gi = Object.fromEntries(gene.map((n, i) => [n.id, i]))
    const hi = Object.fromEntries(homolo.map((n, i) => [n.id, i]))
    const ci = Object.fromEntries(celltype.map((n, i) => [n.id, i]))
    // g1→hB：g1 与 hB 应在同一相对行；g2→hA 同理 → 顺序对齐、连线不交叉
    expect(gi['g1'] === hi['hB']).toBe(true)
    expect(gi['g2'] === hi['hA']).toBe(true)
    // hA→cB, hB→cA：homolo 行号应与其 celltype 行号对齐
    expect(hi['hA'] === ci['cB']).toBe(true)
    expect(hi['hB'] === ci['cA']).toBe(true)
  })

  test('[P1] 孤立节点（无连边）不报错、仍保留', () => {
    const nodes = [...NODES, { id: 'gX', type: 'gene', label: 'gX' }]
    const { gene } = orderColumnsByBarycenter(nodes, EDGES)
    expect(gene.map(n => n.id).sort()).toEqual(['g1', 'g2', 'gX'])
  })

  test('[P1] 空输入 → 空列，不抛错', () => {
    const out = orderColumnsByBarycenter(null, null)
    expect(out).toEqual({ gene: [], homolo: [], celltype: [] })
  })
})

// ==================== orderColumnForFocus 聚拢重排 [P0] ====================

describe('orderColumnForFocus — 选中时把高亮节点聚到列中间', () => {
  const col = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id }))

  test('[P0] 无高亮 → 原序返回（副本）', () => {
    const out = orderColumnForFocus(col, new Set())
    expect(out.map(n => n.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(out).not.toBe(col) // 副本，不改原数组
  })

  test('[P0] 高亮节点被挪到中间，未高亮均分到上下', () => {
    // 高亮 b,d → 4 个非高亮 a,c,e... 实际非高亮 = a,c,e (3 个) → above=floor(3/2)=1
    const out = orderColumnForFocus(col, new Set(['b', 'd']))
    // [a] + [b,d] + [c,e]
    expect(out.map(n => n.id)).toEqual(['a', 'b', 'd', 'c', 'e'])
  })

  test('[P0] 高亮块连续居中（高亮集在结果里相邻）', () => {
    const out = orderColumnForFocus(col, new Set(['a', 'e']))
    const idx = out.map(n => n.id)
    // a,e 应相邻
    expect(Math.abs(idx.indexOf('a') - idx.indexOf('e'))).toBe(1)
  })

  test('[P0] 全部高亮 → 仍是全部（顺序不丢）', () => {
    const out = orderColumnForFocus(col, new Set(['a', 'b', 'c', 'd', 'e']))
    expect(out.map(n => n.id).sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
    expect(out).toHaveLength(5)
  })

  test('[P0] 该列无高亮命中 → 原序（高亮在别的列）', () => {
    const out = orderColumnForFocus(col, new Set(['x', 'y']))
    expect(out.map(n => n.id)).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  test('[P1] 不增不减：始终展开（输入输出节点集合相等）', () => {
    const out = orderColumnForFocus(col, new Set(['c']))
    expect(out.map(n => n.id).sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
  })

  test('[P1] 空列 / 非数组 → 安全返回', () => {
    expect(orderColumnForFocus([], new Set(['a']))).toEqual([])
    expect(orderColumnForFocus(null, new Set(['a']))).toEqual([])
  })
})

// ==================== handleCelltypeClick toggle parity [P0] ====================
// ResultPage.handleCelltypeClick: toggle 同一 graphUpstreamCelltype 真源，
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
