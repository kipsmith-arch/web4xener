<template>
  <div
    ref="containerRef"
    class="gene-celltype-graph"
  >
    <svg
      ref="svgRef"
      class="graph-svg"
    />
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { drag as d3Drag, mean, select, zoom, zoomTransform, forceSimulation, forceLink, forceManyBody, forceCenter, forceCollide, forceX, forceY, zoomIdentity } from 'd3'
import { getNodeColor, getNodeRadius, nodeTooltipHtml, createNodeTooltip } from '@/utils/node-display.js'
import { getVisibleElementsFrom } from '@/utils/visible-graph-elements.js'

// Props
const props = defineProps({
  data: {
    type: String,
    required: true,
    validator: (value) => {
      return typeof value === 'string'
    }
  },
  width: {
    type: Number,
    default: 600
  },
  height: {
    type: Number,
    default: 400
  },
  baseColor: {
    type: String,
    default: '#0D7377'
  },
  // New props for three-state display
  showAllUpstream: {
    type: String,
    default: null  // celltype_id to show all upstream paths for
  },
  highlightPath: {
    type: Object,
    default: null  // {gene, homolo, celltype} to highlight
  },
  // Filter celltype nodes: a Set of celltype labels to retain. All other
  // celltype nodes (and their connected genes/homologs) are hidden.
  celltypeFilter: {
    type: Set,
    default: null,
  }
})

// Emits
const emit = defineEmits(['node-hover', 'node-click'])

// Refs
const containerRef = ref(null)
const svgRef = ref(null)

// Graph data
let nodes = []
let links = []
let simulation = null
let svg = null
let g = null
let linkGroup = null
let nodeGroup = null
let zoomBehavior = null
let resizeObserver = null
let maxLinkWeight = 1
// Actual rendered viewBox dimensions (container-based, not the 600/400 prop
// defaults). Forces + zoomToFit must use these so centering targets the real
// coordinate space. Set in initGraph.
let viewWidth = 0
let viewHeight = 0

// Layout cache: id -> {x, y}. Populated on the first initGraph, never cleared
// except when props.data changes (i.e. a new gene graph is loaded). Decouples
// layout from visibility: subsequent state changes only filter visible nodes
// for rendering, and positions come from this cache without re-running d3-force.
let layoutCache = new Map()
let isLayoutReady = false

// Get edge color based on weight (higher weight = darker color)
function getEdgeColor(weight) {
  const normalized = 0.2 + (weight / maxLinkWeight) * 0.8
  const r = Math.round(parseInt(props.baseColor.slice(1, 3), 16) * normalized)
  const g = Math.round(parseInt(props.baseColor.slice(3, 5), 16) * normalized)
  const b = Math.round(parseInt(props.baseColor.slice(5, 7), 16) * normalized)
  return `rgb(${r}, ${g}, ${b})`
}

// Node radius (getNodeRadius) and color (getNodeColor) come from the shared
// node-display module — see import above. graph nodes carry a weight, so radius
// scales with it; identical to the previous local clamp(weight*30, 5, 20).

// Parse GEXF XML to graph data (keeps all node types and all edges)
function parseXmlToGraph(xmlString) {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlString, 'text/xml')

  const allNodes = []
  const allLinks = []
  const nodeMap = {}

  // Check for parse errors
  if (xmlDoc.querySelectorAll('parsererror').length > 0) {
    console.error('XML parsing failed')
    return { nodes: [], links: [] }
  }

  // Check if this is GEXF format
  const isGexf = xmlDoc.querySelector('gexf') !== null

  if (isGexf) {
    // GEXF format parsing - keep ALL node types (gene, homolo, celltype)
    xmlDoc.querySelectorAll('node').forEach(node => {
      const id = node.getAttribute('id')
      const label = node.getAttribute('label') || id

      // Get attributes from attvalues
      const attvalues = {}
      node.querySelectorAll('attvalue').forEach(av => {
        const forAttr = av.getAttribute('for')
        const value = av.getAttribute('value')
        attvalues[forAttr] = value
      })

      // for="0" = name, for="1" = weight, for="2" = type
      const name = attvalues['0'] || label
      const weight = parseFloat(attvalues['1']) || 1
      const type = attvalues['2'] || 'unknown'

      // Keep all three types: gene, homolo, celltype
      if (type === 'gene' || type === 'homolo' || type === 'celltype') {
        const nodeObj = { id, name, weight, type }
        allNodes.push(nodeObj)
        nodeMap[id] = nodeObj
      }
    })

    // Parse edges - keep ALL edges with relation_confidence
    xmlDoc.querySelectorAll('edge').forEach(edge => {
      const source = edge.getAttribute('source')
      const target = edge.getAttribute('target')

      // Get edge attributes from attvalue
      const attvalues = {}
      edge.querySelectorAll('attvalue').forEach(av => {
        attvalues[av.getAttribute('for')] = av.getAttribute('value')
      })
      // for="5" = relation_confidence
      const weight = parseFloat(attvalues['5']) || 1

      // Only add edge if both source and target exist in nodeMap
      if (nodeMap[source] && nodeMap[target]) {
        allLinks.push({ source, target, weight })
      }
    })
  } else {
    // Simple XML format parsing (fallback for non-GEXF)
    xmlDoc.querySelectorAll('node').forEach(node => {
      const id = node.getAttribute('id') || node.getAttribute('name')
      const type = node.getAttribute('type') || 'gene'
      const weight = parseFloat(node.getAttribute('weight')) || 1
      const label = node.querySelector('label')?.textContent || id

      // Keep all three types
      if (type === 'gene' || type === 'homolo' || type === 'celltype') {
        const nodeObj = { id, name: label, weight, type }
        allNodes.push(nodeObj)
        nodeMap[id] = nodeObj
      }
    })

    xmlDoc.querySelectorAll('edge').forEach(edge => {
      const source = edge.getAttribute('source')
      const target = edge.getAttribute('target')
      const weight = parseFloat(edge.querySelector('weight')?.textContent) || 1

      if (nodeMap[source] && nodeMap[target]) {
        allLinks.push({ source, target, weight })
      }
    })
  }

  return { nodes: allNodes, links: allLinks }
}

// Create drag function
function drag(simulation) {
  function dragstarted(event, d) {
    if (!event.active) simulation.alphaTarget(0.3).restart()
    d.fx = d.x
    d.fy = d.y
  }

  function dragged(event, d) {
    d.fx = event.x
    d.fy = event.y
  }

  function dragended(event, d) {
    if (!event.active) simulation.alphaTarget(0)
    d.fx = null
    d.fy = null
  }

  return d3Drag()
    .on('start', dragstarted)
    .on('drag', dragged)
    .on('end', dragended)
}

// After the first simulation settles, populate cache positions for nodes that
// were never in the visible set (so when they appear in a later state, they
// don't pop in from (cx, cy)). Uses the cached positions of each node's
// neighbors in `links` as anchors.
function seedUnseenPositions(allNodes, links, cache, cx, cy) {
  const R = 60
  for (const n of allNodes) {
    if (cache.has(n.id)) continue
    const neighborIds = []
    for (const l of links) {
      const sId = (typeof l.source === 'object' && l.source) ? l.source.id : l.source
      const tId = (typeof l.target === 'object' && l.target) ? l.target.id : l.target
      if (sId === n.id) neighborIds.push(tId)
      else if (tId === n.id) neighborIds.push(sId)
    }
    const anchors = neighborIds
      .map(id => cache.get(id))
      .filter(p => p)
    let x, y
    if (anchors.length > 0) {
      const ax = mean(anchors, p => p.x)
      const ay = mean(anchors, p => p.y)
      x = ax + (Math.random() - 0.5) * R
      y = ay + (Math.random() - 0.5) * R
    } else {
      x = cx + (Math.random() - 0.5) * R
      y = cy + (Math.random() - 0.5) * R
    }
    n.x = x; n.y = y
    cache.set(n.id, { x, y })
  }
}

// Initialize graph
//   preserve=true  (expand/collapse): carry over existing node positions so the
//                  layout doesn't jump, settle gently from a low alpha.
//   fit=true       (initial / data change): fit-to-view once on settle.
function initGraph({ preserve = false, fit = true } = {}) {
  if (!svgRef.value || !props.data) return

  // Phase 0: stop the previous simulation
  if (simulation) { simulation.stop(); simulation = null }

  // Phase 1: parse data — fresh node/link arrays
  const parsed = parseXmlToGraph(props.data)
  let nodesAll = parsed.nodes
  let linksAll = parsed.links

  if (nodesAll.length === 0) return

  // Filter celltype nodes when celltypeFilter is provided
  if (props.celltypeFilter && props.celltypeFilter.size > 0) {
    const filter = props.celltypeFilter
    const celltypeIdsToRemove = new Set()
    for (const n of nodesAll) {
      if (n.type === 'celltype' && !filter.has(n.name)) {
        celltypeIdsToRemove.add(n.id)
      }
    }
    if (celltypeIdsToRemove.size > 0) {
      const retainedNodeIds = new Set()
      for (const n of nodesAll) {
        if (!celltypeIdsToRemove.has(n.id)) retainedNodeIds.add(n.id)
      }
      // Also keep genes/homologs connected to retained celltypes
      for (const l of parsed.links) {
        const sId = typeof l.source === 'object' ? l.source.id : l.source
        const tId = typeof l.target === 'object' ? l.target.id : l.target
        if (!celltypeIdsToRemove.has(sId) && !celltypeIdsToRemove.has(tId)) {
          retainedNodeIds.add(sId)
          retainedNodeIds.add(tId)
        }
      }
      nodesAll = nodesAll.filter(n => retainedNodeIds.has(n.id))
      linksAll = linksAll.filter(l => {
        const sId = typeof l.source === 'object' ? l.source.id : l.source
        const tId = typeof l.target === 'object' ? l.target.id : l.target
        return retainedNodeIds.has(sId) && retainedNodeIds.has(tId)
      })
    }
  }

  // Calculate max link weight for color normalization
  const validWeights = linksAll.map(l => l.weight).filter(w => isFinite(w))
  maxLinkWeight = Math.max(...validWeights, 1)

  // Create SVG
  // Get container dimensions for responsive SVG
  const container = containerRef.value
  const containerWidth = container ? container.clientWidth : props.width
  const containerHeight = container ? container.clientHeight : props.height
  if (!containerWidth || !containerHeight) return

  // Record actual viewBox dims for forces + zoomToFit (NOT the prop defaults).
  viewWidth = containerWidth
  viewHeight = containerHeight

  // Clear previous content
  select(svgRef.value).selectAll('*').remove()

  svg = select(svgRef.value)
    .attr('width', '100%')
    .attr('height', '100%')
    .attr('viewBox', [0, 0, containerWidth, containerHeight])

  // Add zoom behavior
  zoomBehavior = zoom()
    .scaleExtent([0.1, 4])
    .on('zoom', (event) => {
      g.attr('transform', event.transform)
    })

  svg.call(zoomBehavior)

  // Create main container
  g = svg.append('g')
  // The svg node retains its zoom transform (__zoom) across re-renders, but a
  // freshly-appended <g> starts at identity -- re-apply the current transform so
  // the graph doesn't jump to raw coords on re-render (and snap back on first pan).
  g.attr('transform', zoomTransform(svg.node()))

  // Add arrow marker for directed edges
  svg.append('defs').append('marker')
    .attr('id', 'arrowhead')
    .attr('viewBox', '0 -5 10 10')
    .attr('refX', 20)
    .attr('refY', 0)
    .attr('markerWidth', 6)
    .attr('markerHeight', 6)
    .attr('orient', 'auto')
    .append('path')
    .attr('d', 'M0,-5L10,0L0,5')
    .attr('fill', '#94A3B8')

  // cx/cy use the ACTUAL viewBox center so the layout sits in the visible space.
  // distanceMax bounds the repulsion so disconnected components don't get shoved
  // to the edges; a persistent weak forceX/Y pulls every node (even unconnected
  // ones, which forceCenter alone can't corral) back toward the center.
  const cx = viewWidth / 2
  const cy = viewHeight / 2

  // Phase 2: determine visibility (via the pure function)
  const { visibleNodes, visibleLinks } = getVisibleElementsFrom(
    nodesAll, linksAll, props.showAllUpstream, props.highlightPath
  )

  // Phase 3: seed positions
  if (layoutCache.size > 0) {
    // Stable layout: pull positions from cache
    for (const n of visibleNodes) {
      const p = layoutCache.get(n.id)
      if (p) { n.x = p.x; n.y = p.y }
    }
  } else {
    // First time (or data changed): seed near center with small jitter
    for (const n of visibleNodes) {
      n.x = cx + (Math.random() - 0.5) * 10
      n.y = cy + (Math.random() - 0.5) * 10
    }
  }

  // Phase 4: always run a simulation (so positions dynamically settle when
  // showAllUpstream/highlightPath changes). Seeded from cache, so it settles
  // quickly.
  simulation = forceSimulation(visibleNodes)
    .alpha(0.3)
    .force('link', forceLink(visibleLinks).id(d => d.id).distance(100))
    .force('charge', forceManyBody().strength(-300).distanceMax(280))
    .force('center', forceCenter(cx, cy))
    .force('collision', forceCollide().radius(d => getNodeRadius(d) + 5))
    .force('x', forceX(cx).strength(0.05))
    .force('y', forceY(cy).strength(0.05))

  // Tighter centering pull when a celltype is expanded (showAllUpstream).
  if (props.showAllUpstream) {
    const centerNode = visibleNodes.find(n => n.id === props.showAllUpstream || n.name === props.showAllUpstream)
    if (centerNode) {
      simulation.force('x', forceX(cx).strength(0.1))
      simulation.force('y', forceY(cy).strength(0.1))
    }
  }

  simulation.on('end', () => {
    for (const n of visibleNodes) {
      if (Number.isFinite(n.x) && Number.isFinite(n.y)) {
        layoutCache.set(n.id, { x: n.x, y: n.y })
      }
    }
    seedUnseenPositions(nodesAll, linksAll, layoutCache, cx, cy)
    isLayoutReady = true
    if (fit) zoomToFit()
  })

  const nodeById = new Map(nodesAll.map(n => [n.id, n]))

  // Draw links (directed with arrow)
  linkGroup = g.append('g').attr('class', 'links')
  const link = linkGroup.selectAll('line')
    .data(visibleLinks)
    .join('line')
    .attr('class', 'link')
    .attr('stroke', d => getEdgeColor(d.weight))
    .attr('stroke-opacity', d => isHighlightedLink(d) ? 1 : 0.6)
    .attr('stroke-width', d => isHighlightedLink(d) ? Math.sqrt(d.weight) * 3 + 2 : Math.sqrt(d.weight) * 2)
    .attr('marker-end', 'url(#arrowhead)')
    .attr('x1', d => nodeById.get(typeof d.source === 'object' ? d.source.id : d.source)?.x ?? 0)
    .attr('y1', d => nodeById.get(typeof d.source === 'object' ? d.source.id : d.source)?.y ?? 0)
    .attr('x2', d => nodeById.get(typeof d.target === 'object' ? d.target.id : d.target)?.x ?? 0)
    .attr('y2', d => nodeById.get(typeof d.target === 'object' ? d.target.id : d.target)?.y ?? 0)

  // Draw nodes (colored by type)
  nodeGroup = g.append('g').attr('class', 'nodes')
  const node = nodeGroup.selectAll('circle')
    .data(visibleNodes)
    .join('circle')
    .attr('class', 'node')
    .attr('cx', d => d.x)
    .attr('cy', d => d.y)
    .attr('r', d => isHighlightedNode(d) ? getNodeRadius(d) * 1.3 : getNodeRadius(d))
    .attr('fill', d => getNodeColor(d.type, props.baseColor))
    .attr('stroke', d => isHighlightedNode(d) ? '#0F172A' : '#fff')
    .attr('stroke-width', d => isHighlightedNode(d) ? 3 : 1.5)
    .attr('opacity', d => isDimmedNode(d) ? 0.3 : 1)
    // Only attach the drag behavior when we have a live simulation.
    .call(simulation ? drag(simulation) : () => {})
    .on('mouseover', handleMouseOver)
    .on('mousemove', (event) => tooltip.move(event))
    .on('mouseout', handleMouseOut)
    .on('click', handleClick)

  // Add labels to nodes
  nodeGroup.selectAll('text')
    .data(visibleNodes)
    .join('text')
    .attr('class', 'node-label')
    .attr('x', d => d.x)
    .attr('y', d => d.y)
    .text(d => d.name)
    .attr('font-size', d => isHighlightedNode(d) ? '12px' : '10px')
    .attr('fill', d => isDimmedNode(d) ? '#94A3B8' : '#0F172A')
    .attr('text-anchor', 'middle')
    .attr('dy', d => getNodeRadius(d) + 12)
    .attr('opacity', d => isDimmedNode(d) ? 0.3 : 1)
    .style('pointer-events', 'none')

  // Update positions on tick — only attach when we have a live simulation.
  if (simulation) {
    simulation.on('tick', () => {
      link
        .attr('x1', d => d.source.x)
        .attr('y1', d => d.source.y)
        .attr('x2', d => d.target.x)
        .attr('y2', d => d.target.y)

      node
        .attr('cx', d => d.x)
        .attr('cy', d => d.y)

      nodeGroup.selectAll('text')
        .attr('x', d => d.x)
        .attr('y', d => d.y)
    })
  }

  nodes = nodesAll; links = linksAll
}

// Check if node should be highlighted
function isHighlightedNode(d) {
  if (props.highlightPath) {
    const { gene, homolo, celltype } = props.highlightPath
    // Must match BOTH type and name to avoid ambiguity when gene and homolo share the same name
    if (d.type === 'gene' && d.name === gene) return true
    if (d.type === 'homolo' && d.name === homolo) return true
    if (d.type === 'celltype' && d.name === celltype) return true
    return false
  }
  if (props.showAllUpstream) {
    return d.name === props.showAllUpstream || d.id === props.showAllUpstream
  }
  return false
}

// Check if node should be dimmed
function isDimmedNode(d) {
  if (props.highlightPath) {
    return !isHighlightedNode(d)
  }
  return false
}

// Check if link should be highlighted
function isHighlightedLink(d) {
  if (!props.highlightPath) return false
  const { gene, homolo, celltype } = props.highlightPath

  // Get source and target nodes with their types
  const sourceId = d.source.id || d.source
  const targetId = d.target.id || d.target
  const sourceNode = nodes.find(n => n.id === sourceId)
  const targetNode = nodes.find(n => n.id === targetId)

  if (!sourceNode || !targetNode) return false

  // gene->homolo: source must be gene type with gene name, target must be homolo type with homolo name
  const isGeneToHomolo = sourceNode.type === 'gene' && targetNode.type === 'homolo' &&
                         sourceNode.name === gene && targetNode.name === homolo

  // homolo->celltype: source must be homolo type with homolo name, target must be celltype type with celltype name
  const isHomoloToCelltype = sourceNode.type === 'homolo' && targetNode.type === 'celltype' &&
                              sourceNode.name === homolo && targetNode.name === celltype

  return isGeneToHomolo || isHomoloToCelltype
}

// Handle mouse over → shared tooltip (unified format: name + type + weight + related).
function handleMouseOver(event, d) {
  const related = links
    .map(l => {
      const sName = (l.source && l.source.name) || l.source
      const tName = (l.target && l.target.name) || l.target
      if (sName === d.name) return { label: tName, weight: l.weight }
      if (tName === d.name) return { label: sName, weight: l.weight }
      return null
    })
    .filter(Boolean)

  tooltip.show(event, nodeTooltipHtml({ name: d.name, type: d.type, weight: d.weight, related }))
  emit('node-hover', { id: d.name, name: d.name, weight: d.weight })
}

// Handle mouse out
function handleMouseOut() {
  tooltip.hide()
}

// Handle click
function handleClick(event, d) {
  // Include `type` so the parent can act only on celltype nodes (expand upstream)
  // and ignore gene/homolo clicks. id/name/weight kept for backward compatibility.
  emit('node-click', { id: d.name, name: d.name, weight: d.weight, type: d.type })
}

// Shared hover tooltip controller (node-display module). Removed on unmount.
const tooltip = createNodeTooltip()

// Watch for data changes
watch(
  () => props.data,
  async (newData) => {
    if (simulation) {
      simulation.stop()
      simulation = null
    }
    if (!newData) return
    layoutCache.clear()       // new data → new graph → new layout
    isLayoutReady = false
    await initGraph()
  },
)

// Watch for showAllUpstream changes (expand/collapse — re-run simulation so
// positions dynamically settle into the new layout)
watch(
  () => props.showAllUpstream,
  async () => {
    if (simulation) {
      simulation.stop()
      simulation = null
    }
    if (!props.data) return
    isLayoutReady = false
    await initGraph({ preserve: true, fit: false })
  }
)

// Watch for highlightPath changes (path highlight — re-run simulation so
// positions dynamically settle into the new layout)
watch(
  () => props.highlightPath,
  async () => {
    if (simulation) {
      simulation.stop()
      simulation = null
    }
    if (!props.data) return
    isLayoutReady = false
    await initGraph({ preserve: true, fit: false })
  }
)

// Watch for celltypeFilter changes (filter — rebuild layout since nodes change)
watch(
  () => props.celltypeFilter,
  async () => {
    if (simulation) {
      simulation.stop()
      simulation = null
    }
    if (!props.data) return
    layoutCache.clear()
    isLayoutReady = false
    await initGraph()
  }
)

// Exposed methods and refs
defineExpose({
  svgRef,
  downloadSvg,
  resetView,
  zoomToFit,
  getGraphData
})

// Get parsed graph data for parent component
function getGraphData() {
  const parsed = parseXmlToGraph(props.data)
  return {
    nodes: parsed.nodes,
    links: parsed.links
  }
}

// Download as SVG
function downloadSvg(filename = 'gene_celltype_graph.svg') {
  if (!svgRef.value) return

  const svgElement = svgRef.value
  const svgData = new XMLSerializer().serializeToString(svgElement)
  const blob = new Blob([svgData], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)

  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

// Reset view
function resetView() {
  if (!svg || !zoomBehavior) return

  svg.transition()
    .duration(500)
    .call(zoomBehavior.transform, zoomIdentity)
}

// Zoom to fit
function zoomToFit() {
  if (!svg || !g || !zoomBehavior) return

  const bounds = g.node().getBBox()
  // Use the actual viewBox dims (matches the forces' coordinate space), falling
  // back to props only before the first render set them.
  const fullWidth = viewWidth || props.width
  const fullHeight = viewHeight || props.height
  const width = bounds.width
  const height = bounds.height
  const midX = bounds.x + width / 2
  const midY = bounds.y + height / 2

  if (width === 0 || height === 0) return

  const scale = 0.8 / Math.max(width / fullWidth, height / fullHeight)
  const translate = [fullWidth / 2 - scale * midX, fullHeight / 2 - scale * midY]

  svg.transition()
    .duration(500)
    .call(
      zoomBehavior.transform,
      zoomIdentity.translate(translate[0], translate[1]).scale(scale)
    )
}

// Lifecycle
let resizeObserverDebounce = null
onMounted(() => {
  initGraph()
  if (containerRef.value) {
    resizeObserver = new ResizeObserver(() => {
      if (resizeObserverDebounce) cancelAnimationFrame(resizeObserverDebounce)
      resizeObserverDebounce = requestAnimationFrame(() => {
        if (svg && zoomBehavior) {
          zoomToFit()
        }
      })
    })
    resizeObserver.observe(containerRef.value)
  }
})

onBeforeUnmount(() => {
  if (simulation) {
    simulation.stop()
  }
  tooltip.remove()
  if (resizeObserver) {
    resizeObserver.disconnect()
  }
})
</script>

<style scoped>
.gene-celltype-graph {
  width: 100%;
  height: 100%;
  min-height: 0;
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  overflow: hidden;
  position: relative;
}

.graph-svg {
  width: 100%;
  height: 100%;
  display: block;
}

.node {
  cursor: pointer;
  transition: opacity 0.2s;
}

.node:hover {
  opacity: 0.8;
}

.link {
  stroke-opacity: 0.8;
}
</style>
