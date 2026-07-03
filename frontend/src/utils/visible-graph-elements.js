/**
 * Compute the visible subset of a gene→homolo→celltype graph based on the
 * current display state.
 *
 * Three display states (matches the GeneCelltypeGraph spec):
 *   1. No upstream, no highlight → only celltype nodes and celltype-to-celltype links
 *   2. showAllUpstream set       → celltype + all upstream gene/homolo nodes for
 *                                  that celltype, plus all celltype-to-celltype links
 *   3. highlightPath set         → the specific gene→homolo→celltype path, plus
 *                                  the full set of celltype nodes and their links
 *
 * Pure function: does not read or mutate any reactive state outside its
 * arguments. Test-friendly and decoupled from the .vue component.
 *
 * @param {Array} nodes  - graph nodes; each must have id, name, type
 * @param {Array} links  - edges; each must have source + target (string ids or
 *                         objects with an id field, e.g. after d3-force resolution)
 * @param {string|null} showAllUpstream - celltype name/id whose upstream to show
 * @param {{gene, homolo, celltype}|null} highlightPath - explicit path to highlight
 * @returns {{visibleNodes: Array, visibleLinks: Array}}
 */
export function getVisibleElementsFrom(nodes, links, showAllUpstream, highlightPath) {
  if (!showAllUpstream && !highlightPath) {
    // State 1: Only celltype nodes and celltype-to-celltype relationships
    const celltypeNodes = nodes.filter(n => n.type === 'celltype')
    const celltypeIds = new Set(celltypeNodes.map(n => n.id))
    const celltypeLinks = links.filter(l => {
      const sId = (typeof l.source === 'object' && l.source) ? l.source.id : l.source
      const tId = (typeof l.target === 'object' && l.target) ? l.target.id : l.target
      return celltypeIds.has(sId) && celltypeIds.has(tId)
    })
    return { visibleNodes: celltypeNodes, visibleLinks: celltypeLinks }
  }

  if (showAllUpstream && !highlightPath) {
    // State 2: Show all upstream paths for the activated celltype
    const targetCelltype = showAllUpstream
    const upstreamNodes = new Set()
    const upstreamLinks = []

    // Find all upstream nodes and links for this celltype
    // gene -> homolo -> celltype
    links.forEach(link => {
      const sourceId = (typeof link.source === 'object' && link.source) ? link.source.id : link.source
      const targetId = (typeof link.target === 'object' && link.target) ? link.target.id : link.target
      const targetNode = nodes.find(n => n.id === targetId)

      if (targetNode && (targetNode.name === targetCelltype || targetNode.id === targetCelltype)) {
        upstreamNodes.add(sourceId)
        upstreamNodes.add(targetId)
        upstreamLinks.push(link)

        // Find the gene for this homolo
        const sourceNode = nodes.find(n => n.id === sourceId)
        if (sourceNode && sourceNode.type === 'homolo') {
          links.forEach(l2 => {
            const srcId = (typeof l2.source === 'object' && l2.source) ? l2.source.id : l2.source
            const tgtId = (typeof l2.target === 'object' && l2.target) ? l2.target.id : l2.target
            if (tgtId === sourceId) {
              upstreamNodes.add(srcId)
              upstreamLinks.push(l2)
            }
          })
        }
      }
    })

    // Always include all celltype nodes and their relationships
    nodes.forEach(n => {
      if (n.type === 'celltype') upstreamNodes.add(n.id)
    })
    links.forEach(l => {
      const srcId = (typeof l.source === 'object' && l.source) ? l.source.id : l.source
      const tgtId = (typeof l.target === 'object' && l.target) ? l.target.id : l.target
      const srcNode = nodes.find(n => n.id === srcId)
      const tgtNode = nodes.find(n => n.id === tgtId)
      if (srcNode && tgtNode && srcNode.type === 'celltype' && tgtNode.type === 'celltype') {
        if (!upstreamLinks.includes(l)) upstreamLinks.push(l)
      }
    })

    const visibleNodes = nodes.filter(n => upstreamNodes.has(n.id))
    return { visibleNodes, visibleLinks: upstreamLinks }
  }

  if (highlightPath) {
    // State 3: Highlight specific gene->homolo->celltype path
    const { gene, homolo, celltype } = highlightPath
    const highlightedNodes = new Set()
    const highlightedLinks = []

    // Find the path
    links.forEach(link => {
      const sourceId = (typeof link.source === 'object' && link.source) ? link.source.id : link.source
      const targetId = (typeof link.target === 'object' && link.target) ? link.target.id : link.target

      // Direct path: gene -> homolo -> celltype
      const srcNode = nodes.find(n => n.id === sourceId)
      const tgtNode = nodes.find(n => n.id === targetId)

      if (srcNode && tgtNode) {
        const srcName = srcNode.name
        const tgtName = tgtNode.name

        // Check if this link is part of the highlighted path
        if (
          (srcName === gene && tgtName === homolo) ||
          (srcName === homolo && tgtName === celltype)
        ) {
          highlightedNodes.add(sourceId)
          highlightedNodes.add(targetId)
          highlightedLinks.push(link)
        }
      }
    })

    // Include all celltype nodes and their relationships
    nodes.forEach(n => {
      if (n.type === 'celltype') highlightedNodes.add(n.id)
    })
    links.forEach(l => {
      const srcId = (typeof l.source === 'object' && l.source) ? l.source.id : l.source
      const tgtId = (typeof l.target === 'object' && l.target) ? l.target.id : l.target
      const srcNode = nodes.find(n => n.id === srcId)
      const tgtNode = nodes.find(n => n.id === tgtId)
      if (srcNode && tgtNode && srcNode.type === 'celltype' && tgtNode.type === 'celltype') {
        if (!highlightedLinks.includes(l)) highlightedLinks.push(l)
      }
    })

    // Also show all upstream paths for the highlighted celltype
    links.forEach(link => {
      const sourceId = (typeof link.source === 'object' && link.source) ? link.source.id : link.source
      const targetId = (typeof link.target === 'object' && link.target) ? link.target.id : link.target
      const tgtNode = nodes.find(n => n.id === targetId)

      if (tgtNode && (tgtNode.name === celltype || tgtNode.id === celltype)) {
        highlightedNodes.add(sourceId)
        highlightedNodes.add(targetId)
        if (!highlightedLinks.includes(link)) highlightedLinks.push(link)

        // Find gene for this homolo
        const srcNode = nodes.find(n => n.id === sourceId)
        if (srcNode && srcNode.type === 'homolo') {
          links.forEach(l2 => {
            const srcId2 = (typeof l2.source === 'object' && l2.source) ? l2.source.id : l2.source
            const tgtId2 = (typeof l2.target === 'object' && l2.target) ? l2.target.id : l2.target
            if (tgtId2 === sourceId) {
              highlightedNodes.add(srcId2)
              if (!highlightedLinks.includes(l2)) highlightedLinks.push(l2)
            }
          })
        }
      }
    })

    const visibleNodes = nodes.filter(n => highlightedNodes.has(n.id))
    return { visibleNodes, visibleLinks: highlightedLinks }
  }

  return { visibleNodes: nodes, visibleLinks: links }
}