/**
 * Table 视图（EvidenceTable）高亮集计算 — 纯函数，无 Vue / DOM 依赖。
 *
 * 让 Table 视图与 graph 视图共享同一套交互语义（spec-evidence-table-interaction）：
 *   - graphUpstream (State2): 高亮某 celltype 及其上游 gene/homolo 扇形
 *   - highlightPath  (State3): 仅高亮单条 gene→homolo→celltype 路径
 *   - selectedNode  (表特有): gene → 下游扇形；homolo → 两头邻域（上游 gene + 下游 celltype）
 *
 * 优先级 selectedNode > highlightPath > graphUpstream > 无。三者实际互斥
 * （EvidenceTable 在共享态变化时清空 selectedNode），优先级仅为防御。
 *
 * 数据来源 parseGeneGraphXml 的输出：
 *   { nodes: [{ id, type, label }], edges: [{ source, target }] }
 *   - type ∈ {gene, homolo, celltype}；label = GEXF for="0"（= graph 的 node.name）
 *   - edges 方向：gene→homolo（source=gene）、homolo→celltype（source=homolo），无权重
 *
 * 共享态里的名字（graphUpstream / highlightPath.{gene,homolo,celltype}）都是
 * “name”，与 node.label 同源，故全程按 (type 门控 + label 匹配) 命中节点——
 * 防止真实数据里 gene 与其自身 homolo 同名（如 ATCG00490）造成跨类型误命中
 * （沿用 compute-best-homolo / GeneCelltypeGraph State3 的 type 门控约定）。
 *
 * 返回 { nodes: Set<nodeId>, links: Set<"srcId->tgtId"> }。空/非法输入 → 空集，
 * 调用方据此判定“无高亮态”（全部正常不透明度，不淡出）。
 */

function emptyHighlight() {
  return { nodes: new Set(), links: new Set() }
}

const linkKey = (sourceId, targetId) => `${sourceId}->${targetId}`

// Build id → node lookup once per computation.
function indexById(nodes) {
  const byId = new Map()
  for (const n of nodes) byId.set(n.id, n)
  return byId
}

/**
 * 某 gene 的下游扇形：gene → homolo → celltype（表特有 selectedNode=gene 高亮）。
 * @param {{nodes:Array, edges:Array}} graph
 * @param {string} geneLabel
 */
function fanFromGene(graph, geneLabel) {
  const { nodes, edges } = graph
  const byId = indexById(nodes)
  const hl = emptyHighlight()

  // gene 节点（type 门控）
  const geneIds = new Set(
    nodes.filter(n => n.type === 'gene' && n.label === geneLabel).map(n => n.id)
  )
  if (geneIds.size === 0) return hl
  geneIds.forEach(id => hl.nodes.add(id))

  // gene → homolo
  const homoloIds = new Set()
  for (const e of edges) {
    const tgt = byId.get(e.target)
    if (geneIds.has(e.source) && tgt && tgt.type === 'homolo') {
      homoloIds.add(e.target)
      hl.nodes.add(e.target)
      hl.links.add(linkKey(e.source, e.target))
    }
  }

  // homolo → celltype
  for (const e of edges) {
    const tgt = byId.get(e.target)
    if (homoloIds.has(e.source) && tgt && tgt.type === 'celltype') {
      hl.nodes.add(e.target)
      hl.links.add(linkKey(e.source, e.target))
    }
  }

  return hl
}

/**
 * 某 homolo 的完整邻域：上游 gene + 下游 celltype（表特有 homolo 点击高亮，两头都亮）。
 * 镜像 fanFromGene/fanToCelltype 的 type 门控结构。
 * @param {{nodes:Array, edges:Array}} graph
 * @param {string} homoloLabel
 */
function fanFromHomolo(graph, homoloLabel) {
  const { nodes, edges } = graph
  const byId = indexById(nodes)
  const hl = emptyHighlight()

  // homolo 节点（type 门控）
  const homoloIds = new Set(
    nodes.filter(n => n.type === 'homolo' && n.label === homoloLabel).map(n => n.id)
  )
  if (homoloIds.size === 0) return hl
  homoloIds.forEach(id => hl.nodes.add(id))

  for (const e of edges) {
    // gene → homolo（上游）
    if (homoloIds.has(e.target)) {
      const src = byId.get(e.source)
      if (src && src.type === 'gene') {
        hl.nodes.add(e.source)
        hl.links.add(linkKey(e.source, e.target))
      }
    }
    // homolo → celltype（下游）
    if (homoloIds.has(e.source)) {
      const tgt = byId.get(e.target)
      if (tgt && tgt.type === 'celltype') {
        hl.nodes.add(e.target)
        hl.links.add(linkKey(e.source, e.target))
      }
    }
  }

  return hl
}

/**
 * 某 celltype 的上游扇形：gene → homolo → celltype（State2 graphUpstream）。
 * 反向遍历：找指向该 celltype 的 homolo，再找指向那些 homolo 的 gene。
 * @param {{nodes:Array, edges:Array}} graph
 * @param {string} celltypeName
 */
function fanToCelltype(graph, celltypeName) {
  const { nodes, edges } = graph
  const byId = indexById(nodes)
  const hl = emptyHighlight()

  // celltype 节点（type 门控）
  const celltypeIds = new Set(
    nodes.filter(n => n.type === 'celltype' && n.label === celltypeName).map(n => n.id)
  )
  if (celltypeIds.size === 0) return hl
  celltypeIds.forEach(id => hl.nodes.add(id))

  // homolo → celltype（收 homolo）
  const homoloIds = new Set()
  for (const e of edges) {
    const src = byId.get(e.source)
    if (celltypeIds.has(e.target) && src && src.type === 'homolo') {
      homoloIds.add(e.source)
      hl.nodes.add(e.source)
      hl.links.add(linkKey(e.source, e.target))
    }
  }

  // gene → homolo（收 gene）
  for (const e of edges) {
    const src = byId.get(e.source)
    if (homoloIds.has(e.target) && src && src.type === 'gene') {
      hl.nodes.add(e.source)
      hl.links.add(linkKey(e.source, e.target))
    }
  }

  return hl
}

/**
 * 单条路径：仅 gene→homolo→celltype 三节点 + 两边（State3 highlightPath）。
 * 逐字镜像 GeneCelltypeGraph 的 isHighlightedNode/isHighlightedLink：type+name 双重门控。
 * @param {{nodes:Array, edges:Array}} graph
 * @param {{gene:string, homolo:string, celltype:string}} path
 */
function singlePath(graph, { gene, homolo, celltype }) {
  const { nodes, edges } = graph
  const byId = indexById(nodes)
  const hl = emptyHighlight()

  const geneIds = new Set(nodes.filter(n => n.type === 'gene' && n.label === gene).map(n => n.id))
  const homoloIds = new Set(nodes.filter(n => n.type === 'homolo' && n.label === homolo).map(n => n.id))
  const celltypeIds = new Set(nodes.filter(n => n.type === 'celltype' && n.label === celltype).map(n => n.id))

  geneIds.forEach(id => hl.nodes.add(id))
  homoloIds.forEach(id => hl.nodes.add(id))
  celltypeIds.forEach(id => hl.nodes.add(id))

  for (const e of edges) {
    const src = byId.get(e.source)
    const tgt = byId.get(e.target)
    if (!src || !tgt) continue
    const isGeneToHomolo =
      src.type === 'gene' && tgt.type === 'homolo' && src.label === gene && tgt.label === homolo
    const isHomoloToCelltype =
      src.type === 'homolo' && tgt.type === 'celltype' && src.label === homolo && tgt.label === celltype
    if (isGeneToHomolo || isHomoloToCelltype) hl.links.add(linkKey(e.source, e.target))
  }

  return hl
}

/**
 * 主入口：按优先级算出 Table 视图应高亮的节点/边集合。
 * @param {{nodes:Array, edges:Array}} graph  parseGeneGraphXml 的输出
 * @param {{selectedNode?:{type:string,label:string}, highlightPath?:object, graphUpstream?:string}} state
 * @returns {{nodes:Set<string>, links:Set<string>}}
 */
export function computeTableHighlight(graph, state = {}) {
  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) return emptyHighlight()
  const { selectedNode, highlightPath, graphUpstream } = state

  // 表本地选中（最高优先级）：gene → 下游扇形；homolo → 两头邻域。
  if (selectedNode && selectedNode.label) {
    if (selectedNode.type === 'gene') return fanFromGene(graph, selectedNode.label)
    if (selectedNode.type === 'homolo') return fanFromHomolo(graph, selectedNode.label)
  }

  const hp = highlightPath
  if (hp && hp.gene && hp.homolo && hp.celltype) return singlePath(graph, hp)

  if (graphUpstream) return fanToCelltype(graph, graphUpstream)

  return emptyHighlight()
}

/**
 * 表特有的 gene/homolo 点击 toggle：点同一节点 → 取消(null)，点别的 → 切换，
 * falsy → 保持。本地选中 = {type, label}。
 */
export const nextSelectedNode = (cur, type, label) => {
  if (!label) return cur
  return (cur && cur.type === type && cur.label === label) ? null : { type, label }
}

/**
 * 选中态下的「聚拢」重排：把某一列里命中高亮的节点挪到该列**中间**，
 * 未命中的均分到上/下两侧。配合各列垂直居中，三列的高亮块都落在内容中心
 * 附近 → 形成一条对齐的紧凑高亮带（其余节点仍在、靠淡出区分；不删行）。
 * 无高亮 → 原序返回。
 * @param {Array<{id:string}>} colNodes  某一列的节点（原序）
 * @param {Set<string>} highlightNodeIds  高亮节点 id 集
 * @returns {Array} 重排后的列节点
 */
export function orderColumnForFocus(colNodes, highlightNodeIds) {
  if (!Array.isArray(colNodes)) return []
  if (!highlightNodeIds || highlightNodeIds.size === 0) return colNodes.slice()
  const H = []
  const D = []
  for (const n of colNodes) (highlightNodeIds.has(n.id) ? H : D).push(n)
  if (H.length === 0) return colNodes.slice()
  const above = Math.floor(D.length / 2)
  return [...D.slice(0, above), ...H, ...D.slice(above)]
}

// 稳定排序：按 keyFn 升序，key 相等时保持当前相对顺序（避免抖动）。
function stableSortBy(arr, keyFn) {
  return arr
    .map((n, i) => ({ n, i, k: keyFn(n) }))
    .sort((a, b) => (a.k - b.k) || (a.i - b.i))
    .map(o => o.n)
}

/**
 * 连边感知的列内排序：用重心(barycenter)启发式减少 gene→homolo→celltype 三层间的
 * 连线交叉（经典分层图 crossing reduction）。来回扫 `sweeps` 遍：
 *   前扫：homolo 按其相连 celltype 的平均行号排、gene 按其相连 homolo 排；
 *   后扫：celltype 按其相连 homolo 排、homolo 按其相连 gene 排。
 * 孤立(无连边)节点用其原始行号兜底，保持稳定不乱跳。
 * @param {Array<{id:string,type:string}>} nodes
 * @param {Array<{source:string,target:string}>} edges  source/target 为 node id
 * @returns {{gene:Array, homolo:Array, celltype:Array}} 每列排好序的节点
 */
export function orderColumnsByBarycenter(nodes, edges, { sweeps = 3 } = {}) {
  const safeNodes = Array.isArray(nodes) ? nodes : []
  const safeEdges = Array.isArray(edges) ? edges : []
  const byId = indexById(safeNodes)
  const typeOf = id => { const n = byId.get(id); return n ? n.type : null }

  let gene = safeNodes.filter(n => n.type === 'gene')
  let homolo = safeNodes.filter(n => n.type === 'homolo')
  let celltype = safeNodes.filter(n => n.type === 'celltype')

  // 邻接（按 id）：gene→homolo、homolo→celltype（type 门控）
  const geneToHomolo = new Map() // geneId -> [homoloId]
  const homoloToGene = new Map() // homoloId -> [geneId]
  const homoloToCelltype = new Map() // homoloId -> [celltypeId]
  const celltypeToHomolo = new Map() // celltypeId -> [homoloId]
  const push = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v) }
  for (const e of safeEdges) {
    const st = typeOf(e.source)
    const tt = typeOf(e.target)
    if (st === 'gene' && tt === 'homolo') {
      push(geneToHomolo, e.source, e.target)
      push(homoloToGene, e.target, e.source)
    } else if (st === 'homolo' && tt === 'celltype') {
      push(homoloToCelltype, e.source, e.target)
      push(celltypeToHomolo, e.target, e.source)
    }
  }

  const indexMap = arr => new Map(arr.map((n, i) => [n.id, i]))
  // 重心 = 相连节点平均行号；无相连 → 原始行号兜底（保持稳定）
  const bary = (neighborIds, idxMap, fallbackIdx) => {
    if (!neighborIds || !neighborIds.length) return fallbackIdx
    let sum = 0
    let cnt = 0
    for (const id of neighborIds) {
      const v = idxMap.get(id)
      if (v != null) { sum += v; cnt++ }
    }
    return cnt ? sum / cnt : fallbackIdx
  }
  const origGene = indexMap(gene)
  const origHomolo = indexMap(homolo)
  const origCelltype = indexMap(celltype)

  for (let s = 0; s < sweeps; s++) {
    // 前扫
    let cIdx = indexMap(celltype)
    homolo = stableSortBy(homolo, h => bary(homoloToCelltype.get(h.id), cIdx, origHomolo.get(h.id)))
    let hIdx = indexMap(homolo)
    gene = stableSortBy(gene, g => bary(geneToHomolo.get(g.id), hIdx, origGene.get(g.id)))
    // 后扫
    hIdx = indexMap(homolo)
    celltype = stableSortBy(celltype, c => bary(celltypeToHomolo.get(c.id), hIdx, origCelltype.get(c.id)))
    const gIdx = indexMap(gene)
    homolo = stableSortBy(homolo, h => bary(homoloToGene.get(h.id), gIdx, origHomolo.get(h.id)))
  }

  return { gene, homolo, celltype }
}
