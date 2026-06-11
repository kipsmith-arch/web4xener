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
import * as d3 from 'd3'

// Props
const props = defineProps({
  data: {
    type: String,
    required: true,
    validator: (value) => {
      return typeof value === 'string' && value.length > 0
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
    default: '#2A9D8F'
  },
  // New props for three-state display
  showAllUpstream: {
    type: String,
    default: null  // celltype_id to show all upstream paths for
  },
  highlightPath: {
    type: Object,
    default: null  // {gene, homolo, celltype} to highlight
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

// Get edge color based on weight (higher weight = darker color)
function getEdgeColor(weight) {
  const normalized = 0.2 + (weight / maxLinkWeight) * 0.8
  const r = Math.round(parseInt(props.baseColor.slice(1, 3), 16) * normalized)
  const g = Math.round(parseInt(props.baseColor.slice(3, 5), 16) * normalized)
  const b = Math.round(parseInt(props.baseColor.slice(5, 7), 16) * normalized)
  return `rgb(${r}, ${g}, ${b})`
}

// Get node radius based on weight
function getNodeRadius(d) {
  return Math.max(5, Math.min(20, d.weight * 30))
}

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

  return d3.drag()
    .on('start', dragstarted)
    .on('drag', dragged)
    .on('end', dragended)
}

// Node colors by type
const NODE_COLORS = {
  gene: '#A8DADC',    // light cyan
  homolo: '#F4A261',  // orange
  celltype: '#E63946' // red
}

// Get node color based on type
function getNodeColor(type) {
  return NODE_COLORS[type] || props.baseColor
}

// Initialize graph
//   preserve=true  (expand/collapse): carry over existing node positions so the
//                  layout doesn't jump, settle gently from a low alpha.
//   fit=true       (initial / data change): fit-to-view once on settle.
function initGraph({ preserve = false, fit = true } = {}) {
  if (!svgRef.value || !props.data) return

  // Snapshot current node positions by id BEFORE re-parsing (re-parse yields
  // fresh node objects with no x/y). Only nodes that were actually simulated
  // have finite positions; others fall through to a center seed below.
  const prevPos = preserve
    ? new Map(nodes.filter(n => Number.isFinite(n.x) && Number.isFinite(n.y)).map(n => [n.id, { x: n.x, y: n.y }]))
    : null

  // Clear previous content
  d3.select(svgRef.value).selectAll('*').remove()

  // Parse data
  const parsed = parseXmlToGraph(props.data)
  nodes = parsed.nodes
  links = parsed.links

  if (nodes.length === 0) return

  // Calculate max link weight for color normalization
  const validWeights = links.map(l => l.weight).filter(w => isFinite(w))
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

  svg = d3.select(svgRef.value)
    .attr('width', '100%')
    .attr('height', '100%')
    .attr('viewBox', [0, 0, containerWidth, containerHeight])

  // Add zoom behavior
  zoomBehavior = d3.zoom()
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
  g.attr('transform', d3.zoomTransform(svg.node()))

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
    .attr('fill', '#999')

  // Determine which nodes and links to show based on display state
  const { visibleNodes, visibleLinks } = getVisibleElements()

  // Create simulation
  // cx/cy use the ACTUAL viewBox center so the layout sits in the visible space.
  // distanceMax bounds the repulsion so disconnected components don't get shoved
  // to the edges; a persistent weak forceX/Y pulls every node (even unconnected
  // ones, which forceCenter alone can't corral) back toward the center.
  const cx = viewWidth / 2
  const cy = viewHeight / 2

  // Restore preserved positions onto matching nodes; seed everything else at
  // center. Must run BEFORE forceSimulation() so it keeps these coordinates
  // (forceSimulation only auto-seeds nodes that lack finite x/y).
  if (prevPos) {
    nodes.forEach(n => {
      const p = prevPos.get(n.id)
      n.x = p ? p.x : cx
      n.y = p ? p.y : cy
    })
  }

  simulation = d3.forceSimulation(visibleNodes)
    .force('link', d3.forceLink(visibleLinks).id(d => d.id).distance(100))
    .force('charge', d3.forceManyBody().strength(-300).distanceMax(280))
    .force('center', d3.forceCenter(cx, cy))
    .force('collision', d3.forceCollide().radius(d => getNodeRadius(d) + 5))
    .force('x', d3.forceX(cx).strength(0.05))
    .force('y', d3.forceY(cy).strength(0.05))

  // Tighter centering pull when a celltype is expanded (showAllUpstream).
  if (props.showAllUpstream) {
    const centerNode = visibleNodes.find(n => n.id === props.showAllUpstream || n.name === props.showAllUpstream)
    if (centerNode) {
      simulation.force('x', d3.forceX(cx).strength(0.1))
      simulation.force('y', d3.forceY(cy).strength(0.1))
    }
  }

  // Expand/collapse re-render: keep existing nodes put and settle gently.
  // Drop the rigid forceCenter — it re-centers the centroid every tick (not
  // alpha-damped), so when the visible set shrinks on collapse it would
  // translate the whole preserved layout (a visible jump). The weak forceX/Y
  // springs still prevent long-term drift without that rigid shift.
  if (preserve) {
    simulation.force('center', null)
    simulation.alpha(0.3)
  }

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

  // Draw nodes (colored by type)
  nodeGroup = g.append('g').attr('class', 'nodes')
  const node = nodeGroup.selectAll('circle')
    .data(visibleNodes)
    .join('circle')
    .attr('class', 'node')
    .attr('cx', d => d.x)
    .attr('cy', d => d.y)
    .attr('r', d => isHighlightedNode(d) ? getNodeRadius(d) * 1.3 : getNodeRadius(d))
    .attr('fill', d => getNodeColor(d.type))
    .attr('stroke', d => isHighlightedNode(d) ? '#333' : '#fff')
    .attr('stroke-width', d => isHighlightedNode(d) ? 3 : 1.5)
    .attr('opacity', d => isDimmedNode(d) ? 0.3 : 1)
    .call(drag(simulation))
    .on('mouseover', handleMouseOver)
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
    .attr('fill', d => isDimmedNode(d) ? '#999' : '#333')
    .attr('text-anchor', 'middle')
    .attr('dy', d => getNodeRadius(d) + 12)
    .attr('opacity', d => isDimmedNode(d) ? 0.3 : 1)
    .style('pointer-events', 'none')

  // Update positions on tick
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

  // Fit-to-view only when requested (initial render / data change). Expand and
  // collapse pass fit:false so the view never jarringly rescales on a click.
  // Guard: fit only on the FIRST settle per render — drag-end also cools the
  // simulation and re-fires 'end', and re-fitting after every drag is jarring.
  if (fit) {
    let hasFitted = false
    simulation.on('end', () => {
      if (hasFitted) return
      hasFitted = true
      zoomToFit()
    })
  }
}

// Get visible elements based on display state
function getVisibleElements() {
  if (!props.showAllUpstream && !props.highlightPath) {
    // State 1: Only celltype nodes and celltype-to-celltype relationships
    const celltypeNodes = nodes.filter(n => n.type === 'celltype')
    const celltypeIds = new Set(celltypeNodes.map(n => n.id))
    const celltypeLinks = links.filter(l =>
      celltypeIds.has(l.source.id || l.source) && celltypeIds.has(l.target.id || l.target)
    )
    return { visibleNodes: celltypeNodes, visibleLinks: celltypeLinks }
  }

  if (props.showAllUpstream && !props.highlightPath) {
    // State 2: Show all upstream paths for the activated celltype
    const targetCelltype = props.showAllUpstream
    const upstreamNodes = new Set()
    const upstreamLinks = []

    // Find all upstream nodes and links for this celltype
    // gene -> homolo -> celltype
    links.forEach(link => {
      const sourceId = link.source.id || link.source
      const targetId = link.target.id || link.target
      const targetNode = nodes.find(n => n.id === targetId)

      if (targetNode && (targetNode.name === targetCelltype || targetNode.id === targetCelltype)) {
        upstreamNodes.add(sourceId)
        upstreamNodes.add(targetId)
        upstreamLinks.push(link)

        // Find the gene for this homolo
        const sourceNode = nodes.find(n => n.id === sourceId)
        if (sourceNode && sourceNode.type === 'homolo') {
          links.forEach(l2 => {
            const srcId = l2.source.id || l2.source
            const tgtId = l2.target.id || l2.target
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
      const srcId = l.source.id || l.source
      const tgtId = l.target.id || l.target
      const srcNode = nodes.find(n => n.id === srcId)
      const tgtNode = nodes.find(n => n.id === tgtId)
      if (srcNode && tgtNode && srcNode.type === 'celltype' && tgtNode.type === 'celltype') {
        if (!upstreamLinks.includes(l)) upstreamLinks.push(l)
      }
    })

    const visibleNodes = nodes.filter(n => upstreamNodes.has(n.id))
    return { visibleNodes, visibleLinks: upstreamLinks }
  }

  if (props.highlightPath) {
    // State 3: Highlight specific gene->homolo->celltype path
    const { gene, homolo, celltype } = props.highlightPath
    const highlightedNodes = new Set()
    const highlightedLinks = []

    // Find the path
    links.forEach(link => {
      const sourceId = link.source.id || link.source
      const targetId = link.target.id || link.target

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
      const srcId = l.source.id || l.source
      const tgtId = l.target.id || l.target
      const srcNode = nodes.find(n => n.id === srcId)
      const tgtNode = nodes.find(n => n.id === tgtId)
      if (srcNode && tgtNode && srcNode.type === 'celltype' && tgtNode.type === 'celltype') {
        if (!highlightedLinks.includes(l)) highlightedLinks.push(l)
      }
    })

    // Also show all upstream paths for the highlighted celltype
    links.forEach(link => {
      const sourceId = link.source.id || link.source
      const targetId = link.target.id || link.target
      const tgtNode = nodes.find(n => n.id === targetId)

      if (tgtNode && (tgtNode.name === celltype || tgtNode.id === celltype)) {
        highlightedNodes.add(sourceId)
        highlightedNodes.add(targetId)
        if (!highlightedLinks.includes(link)) highlightedLinks.push(link)

        // Find gene for this homolo
        const srcNode = nodes.find(n => n.id === sourceId)
        if (srcNode && srcNode.type === 'homolo') {
          links.forEach(l2 => {
            const srcId2 = l2.source.id || l2.source
            const tgtId2 = l2.target.id || l2.target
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

// Handle mouse over
function handleMouseOver(event, d) {
  const relatedLinks = links.filter(l =>
    (l.source.name === d.name || l.source === d.name) ||
    (l.target.name === d.name || l.target === d.name)
  )

  const relatedInfo = relatedLinks
    .map(l => {
      const otherNode = l.source.name === d.name ? l.target : l.source
      return `${otherNode}: ${l.weight.toFixed(3)}`
    })
    .join('<br>')

  showTooltip(event, `
    <strong>${d.name}</strong><br>
    Weight: ${d.weight.toFixed(3)}<br>
    ${relatedInfo ? 'Related:<br>' + relatedInfo : ''}
  `)

  emit('node-hover', { id: d.name, name: d.name, weight: d.weight })
}

// Handle mouse out
function handleMouseOut() {
  hideTooltip()
}

// Handle click
function handleClick(event, d) {
  // Include `type` so the parent can act only on celltype nodes (expand upstream)
  // and ignore gene/homolo clicks. id/name/weight kept for backward compatibility.
  emit('node-click', { id: d.name, name: d.name, weight: d.weight, type: d.type })
}

// Tooltip functions
let tooltip = null

function showTooltip(event, html) {
  if (!tooltip) {
    tooltip = d3.select('body')
      .append('div')
      .attr('class', 'graph-tooltip')
      .style('position', 'absolute')
      .style('visibility', 'hidden')
      .style('background', 'rgba(0,0,0,0.8)')
      .style('color', '#fff')
      .style('padding', '8px 12px')
      .style('border-radius', '4px')
      .style('font-size', '12px')
      .style('pointer-events', 'none')
      .style('z-index', '1000')
  }

  tooltip
    .html(html)
    .style('visibility', 'visible')
    .style('left', (event.pageX + 10) + 'px')
    .style('top', (event.pageY - 10) + 'px')
}

function hideTooltip() {
  if (tooltip) {
    tooltip.style('visibility', 'hidden')
  }
}

// Watch for data changes
watch(
  () => props.data,
  async (newData) => {
    if (simulation) {
      simulation.stop()
      simulation = null
    }
    if (!newData) return
    await initGraph()
  },
)

// Watch for showAllUpstream changes (expand/collapse — preserve positions, no re-fit)
watch(
  () => props.showAllUpstream,
  async () => {
    if (simulation) {
      simulation.stop()
      simulation = null
    }
    if (!props.data) return
    await initGraph({ preserve: true, fit: false })
  }
)

// Watch for highlightPath changes (path highlight — preserve positions, no re-fit)
watch(
  () => props.highlightPath,
  async () => {
    if (simulation) {
      simulation.stop()
      simulation = null
    }
    if (!props.data) return
    await initGraph({ preserve: true, fit: false })
  }
)

// Exposed methods
defineExpose({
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
    .call(zoomBehavior.transform, d3.zoomIdentity)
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
      d3.zoomIdentity.translate(translate[0], translate[1]).scale(scale)
    )
}

// Lifecycle
onMounted(() => {
  initGraph()
  if (containerRef.value) {
    resizeObserver = new ResizeObserver(() => {
      if (svg && zoomBehavior) {
        zoomToFit()
      }
    })
    resizeObserver.observe(containerRef.value)
  }
})

onBeforeUnmount(() => {
  if (simulation) {
    simulation.stop()
  }
  if (tooltip) {
    tooltip.remove()
    tooltip = null
  }
  if (resizeObserver) {
    resizeObserver.disconnect()
  }
})
</script>

<style scoped>
.gene-celltype-graph {
  width: 100%;
  aspect-ratio: 1 / 1;
  background: #fff;
  border-radius: 8px;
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
