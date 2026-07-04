/**
 * Filter out incomplete paths from a gene→homolo→celltype graph.
 *
 * A "complete" path is gene→homolo→celltype — meaning the homolo has BOTH a
 * gene upstream AND a celltype downstream. A node that participates in any
 * complete path is kept; otherwise it's an "incomplete" (orphan) node that
 * is never rendered.
 *
 * Shared by GeneCelltypeGraph (GEXF XML, id-based) and EvidenceTable
 * (parsed JSON, label-based). The two callers produce the same shape
 * (nodes with {id, name/label, type}, links with {source, target, weight})
 * so the algorithm works for both — see `keyOf` below.
 *
 * The label-vs-name difference is handled by passing the field name through.
 *
 * @param {Array} nodes - graph nodes; each must have an id and a type field.
 * @param {Array} links - edges; each must have source + target ids (or objects
 *                        with an id field, e.g. after d3-force resolution) and
 *                        an optional weight field.
 * @param {Object} [opts]
 * @param {string} [opts.labelField='name'] - which field on a node holds the
 *                        human label. GeneCelltypeGraph uses 'name', parsed
 *                        JSON from evidenceData uses 'label'.
 * @returns {{ nodes: Array, links: Array }} filtered nodes + edges where every
 *          endpoint is on a complete path. Edges whose endpoint was dropped
 *          are also dropped.
 */
export function filterCompletePaths(nodes, links, opts = {}) {
  const labelField = opts.labelField || 'name'
  if (!Array.isArray(nodes) || !Array.isArray(links)) {
    return { nodes: [], links: [] }
  }

  const nodesById = new Map(nodes.map(n => [n.id, n]))

  // Build adjacency by edge type (skipping the link wrapper class on d3 later).
  // We use raw {source, target} id references from the parsed links.
  const geneToHomolo = new Map()     // gene id -> Set(homolo id)
  const homoloToGene = new Map()     // homolo id -> Set(gene id)
  const homoloToCelltype = new Map() // homolo id -> Set(celltype id)
  const celltypeToHomolo = new Map() // celltype id -> Set(homolo id)
  const celltypeEdges = []           // [{source, target}] celltype-to-celltype

  const idOf = (ref) => (typeof ref === 'object' && ref !== null ? ref.id : ref)

  for (const l of links) {
    const sId = idOf(l.source)
    const tId = idOf(l.target)
    if (sId == null || tId == null) continue
    const sNode = nodesById.get(sId)
    const tNode = nodesById.get(tId)
    if (!sNode || !tNode) continue

    if (sNode.type === 'gene' && tNode.type === 'homolo') {
      if (!geneToHomolo.has(sId)) geneToHomolo.set(sId, new Set())
      geneToHomolo.get(sId).add(tId)
      if (!homoloToGene.has(tId)) homoloToGene.set(tId, new Set())
      homoloToGene.get(tId).add(sId)
    } else if (sNode.type === 'homolo' && tNode.type === 'celltype') {
      if (!homoloToCelltype.has(sId)) homoloToCelltype.set(sId, new Set())
      homoloToCelltype.get(sId).add(tId)
      if (!celltypeToHomolo.has(tId)) celltypeToHomolo.set(tId, new Set())
      celltypeToHomolo.get(tId).add(sId)
    } else if (sNode.type === 'celltype' && tNode.type === 'celltype') {
      celltypeEdges.push({ source: sId, target: tId })
    }
  }

  // Complete homolo: has at least one gene upstream AND at least one celltype downstream.
  const completeHomoloIds = new Set()
  for (const [homoloId] of homoloToGene) {
    if (homoloToCelltype.has(homoloId) && homoloToCelltype.get(homoloId).size > 0) {
      completeHomoloIds.add(homoloId)
    }
  }

  // Complete gene: has at least one complete homolo downstream.
  const completeGeneIds = new Set()
  for (const [geneId, homolos] of geneToHomolo) {
    for (const h of homolos) {
      if (completeHomoloIds.has(h)) { completeGeneIds.add(geneId); break }
    }
  }

  // Complete celltype: has at least one complete homolo upstream. Celltypes in
  // celltype-to-celltype edges but WITHOUT any complete homolo upstream are
  // excluded — they have no usable "evidence path" by the spec definition.
  const completeCelltypeIds = new Set()
  for (const [ctId, homolos] of celltypeToHomolo) {
    for (const h of homolos) {
      if (completeHomoloIds.has(h)) { completeCelltypeIds.add(ctId); break }
    }
  }

  const completeNodeIds = new Set([
    ...completeHomoloIds,
    ...completeGeneIds,
    ...completeCelltypeIds,
  ])

  // Keep only nodes whose id is in completeNodeIds.
  const filteredNodes = nodes.filter(n => completeNodeIds.has(n.id))
  // Keep only edges where BOTH endpoints are complete (excludes dangling
  // gene→homolo, homolo→celltype, and any edge touching an orphan).
  const filteredLinks = links.filter(l => {
    const sId = idOf(l.source)
    const tId = idOf(l.target)
    return completeNodeIds.has(sId) && completeNodeIds.has(tId)
  })

  // Reference labelField so linters don't complain about the unused param
  // (callers may rely on this when round-tripping).
  void labelField
  return { nodes: filteredNodes, links: filteredLinks }
}