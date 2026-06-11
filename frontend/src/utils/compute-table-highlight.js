/**
 * Table 视图（EvidenceTable）高亮集计算 — 纯函数，无 Vue / DOM 依赖。
 *
 * 让 Table 视图与 graph 视图共享同一套交互语义（spec-evidence-table-interaction）：
 *   - graphUpstream (State2): 高亮某 celltype 及其上游 gene/homolo 扇形
 *   - highlightPath  (State3): 仅高亮单条 gene→homolo→celltype 路径
 *   - selectedGene  (表特有): 高亮某 gene 的下游 gene→homolo→celltype 扇形
 *
 * 优先级 selectedGene > highlightPath > graphUpstream > 无。三者实际互斥
 * （EvidenceTable 在共享态变化时清空 selectedGene），优先级仅为防御。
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
 * 某 gene 的下游扇形：gene → homolo → celltype（表特有 selectedGene 高亮）。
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
 * @param {{selectedGene?:string, highlightPath?:object, graphUpstream?:string}} state
 * @returns {{nodes:Set<string>, links:Set<string>}}
 */
export function computeTableHighlight(graph, state = {}) {
  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) return emptyHighlight()
  const { selectedGene, highlightPath, graphUpstream } = state

  if (selectedGene) return fanFromGene(graph, selectedGene)

  const hp = highlightPath
  if (hp && hp.gene && hp.homolo && hp.celltype) return singlePath(graph, hp)

  if (graphUpstream) return fanToCelltype(graph, graphUpstream)

  return emptyHighlight()
}

/**
 * 表特有的 gene 点击 toggle：同 → 取消，异 → 切换，falsy → 保持。
 * 镜像 #2/#3 的 toggle 语义（celltype/path），但作用于本地 selectedGene。
 */
export const nextSelectedGene = (cur, label) => (label && cur === label ? null : label || cur)
