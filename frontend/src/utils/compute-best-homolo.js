/**
 * Compute the "Gene → Best Homolo" list from the gene-celltype GEXF graph.
 *
 * 恢复旧 ResultDisplayModal.computeBestHomoloList：激活某 celltype 后，对每个 gene
 * 取「到该 celltype 的 relation_confidence 最高」的 homolo，得到每基因一行。
 *
 * 为何独立于 parse-gene-graph-xml.js：后者是 EvidenceTable 契约 (返回 {id,type,label}
 * + {source,target})，其单测用 toEqual 锁死了边形状；本表需要边上的 relation_confidence
 * (GEXF 边 attvalue for="5")，故单独解析，互不污染。
 *
 * GEXF attvalue 映射 (已对真实样本 cluster_0_gene2celltype.xml 核验)：
 *   node: for="0"=name, for="1"=weight, for="2"=type (gene|homolo|celltype)
 *   edge: for="5"=relation_confidence
 * namespace：用 getElementsByTagName (DOM Level 1, 按 local name 匹配)，因 GEXF 默认
 *   namespace 会让 querySelector 找不到节点 (同 parse-gene-graph-xml.js 既有修复)。
 */

function attvalueMap(el) {
  const m = {}
  for (const av of Array.from(el.getElementsByTagName('attvalue'))) {
    m[av.getAttribute('for')] = av.getAttribute('value')
  }
  return m
}

/**
 * Parse GEXF XML into a weighted graph (edges carry relationConfidence).
 * @param {string} xmlString
 * @returns {{ nodes: Array<{id,name,type,weight}>, links: Array<{source,target,relationConfidence}> }}
 */
export function parseWeightedGraph(xmlString) {
  if (!xmlString || typeof xmlString !== 'string') return { nodes: [], links: [] }

  let xmlDoc
  try {
    xmlDoc = new DOMParser().parseFromString(xmlString, 'text/xml')
  } catch {
    return { nodes: [], links: [] }
  }
  if (xmlDoc.getElementsByTagName('parsererror').length > 0) {
    return { nodes: [], links: [] }
  }

  const nodes = []
  const nodeIds = new Set()
  for (const node of Array.from(xmlDoc.getElementsByTagName('node'))) {
    const id = node.getAttribute('id')
    if (!id) continue
    const av = attvalueMap(node)
    const type = av['2'] || 'unknown'
    // 只保留 gene/homolo/celltype，跳过 metadata 等无标记节点
    if (type !== 'gene' && type !== 'homolo' && type !== 'celltype') continue
    const name = av['0'] || node.getAttribute('label') || id
    const weight = parseFloat(av['1'])
    nodes.push({ id, name, type, weight: Number.isNaN(weight) ? 1 : weight })
    nodeIds.add(id)
  }

  const links = []
  for (const edge of Array.from(xmlDoc.getElementsByTagName('edge'))) {
    const source = edge.getAttribute('source')
    const target = edge.getAttribute('target')
    if (!source || !target || !nodeIds.has(source) || !nodeIds.has(target)) continue
    const rc = parseFloat(attvalueMap(edge)['5'])
    links.push({ source, target, relationConfidence: Number.isNaN(rc) ? 1 : rc })
  }

  return { nodes, links }
}

/**
 * For each gene, keep the single homolo whose relation_confidence to the target
 * celltype is highest. Genes whose homolos don't connect to the celltype are dropped.
 *
 * @param {{ nodes: Array, links: Array }} graph - output of parseWeightedGraph
 * @param {string} celltype - matched against a celltype node's name OR id
 * @returns {Array<{gene, homolo, relationConfidence}>} sorted by confidence desc
 */
export function computeBestHomolo(graph, celltype) {
  if (!graph || !celltype || !Array.isArray(graph.nodes) || !Array.isArray(graph.links)) {
    return []
  }
  const { nodes, links } = graph
  const byId = new Map(nodes.map(n => [n.id, n]))

  // homolo name -> 到该 celltype 的最高 relation_confidence
  const homoloMax = new Map()
  for (const l of links) {
    const s = byId.get(l.source)
    const t = byId.get(l.target)
    if (s && t && s.type === 'homolo' && t.type === 'celltype' &&
        (t.name === celltype || t.id === celltype)) {
      const prev = homoloMax.get(s.name)
      if (prev === undefined || l.relationConfidence > prev) {
        homoloMax.set(s.name, l.relationConfidence)
      }
    }
  }

  // gene name -> 最佳 homolo (其到 celltype 的 relation_confidence 最高)
  const best = {}
  for (const l of links) {
    const s = byId.get(l.source)
    const t = byId.get(l.target)
    if (s && t && s.type === 'gene' && t.type === 'homolo' && homoloMax.has(t.name)) {
      const rc = homoloMax.get(t.name)
      if (!best[s.name] || rc > best[s.name].relationConfidence) {
        best[s.name] = { gene: s.name, homolo: t.name, relationConfidence: rc }
      }
    }
  }

  return Object.values(best).sort((a, b) => b.relationConfidence - a.relationConfidence)
}
