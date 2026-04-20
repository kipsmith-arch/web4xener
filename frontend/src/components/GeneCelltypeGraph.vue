<template>
  <div ref="containerRef" class="gene-celltype-graph">
    <svg ref="svgRef" class="graph-svg"></svg>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount, computed } from 'vue'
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
  nodeColors: {
    type: Object,
    default: null
  },
  showLegend: {
    type: Boolean,
    default: true
  }
})

// Emits
const emit = defineEmits(['node-hover', 'node-click'])

// Refs
const containerRef = ref(null)
const svgRef = ref(null)

// Fixed color palette (from ux-design-specification.md)
const COLORS = [
  '#E63946', '#457B9D', '#2A9D8F', '#E9C46A', '#F4A261',
  '#264653', '#8AB17D', '#BABB74', '#1D3557', '#A8DADC',
  '#E76F51', '#6D597A'
]

// Graph data
let nodes = []
let links = []
let simulation = null
let svg = null
let g = null
let linkGroup = null
let nodeGroup = null
let legendGroup = null
let zoomBehavior = null
let resizeObserver = null

// Hidden celltypes for legend toggle
const hiddenCelltypes = new Set()

// Computed color map for cell types
const colorMap = computed(() => {
  if (props.nodeColors) {
    return props.nodeColors
  }
  const celltypeSet = new Set(nodes.map(n => n.name).filter(Boolean))
  const map = {}
  let colorIndex = 0
  celltypeSet.forEach((type) => {
    map[type] = COLORS[colorIndex % COLORS.length]
    colorIndex++
  })
  return map
})

// Get node color by celltype name
function getNodeColor(celltypeName) {
  return colorMap.value[celltypeName] || '#999'
}

// Get node radius based on weight
function getNodeRadius(d) {
  return Math.max(5, Math.min(20, d.weight * 30))
}

// Parse GEXF XML to graph data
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
    // GEXF format parsing
    // Parse nodes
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

      if (type === 'celltype') {
        const nodeObj = { id, name, weight, type }
        allNodes.push(nodeObj)
        nodeMap[id] = nodeObj
      }
    })

    // Parse edges - only keep edges between celltype nodes
    xmlDoc.querySelectorAll('edge').forEach(edge => {
      const source = edge.getAttribute('source')
      const target = edge.getAttribute('target')

      // Get edge weight from attvalue (for="5" = relation_confidence)
      const attvalues = {}
      edge.querySelectorAll('attvalue').forEach(av => {
        attvalues[av.getAttribute('for')] = av.getAttribute('value')
      })
      const weight = parseFloat(attvalues['5']) || 1

      // Only add edge if both source and target are celltype nodes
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

      if (type === 'celltype') {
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

// Initialize graph
function initGraph() {
  if (!svgRef.value || !props.data) return

  // Clear previous content
  d3.select(svgRef.value).selectAll('*').remove()

  // Parse data
  const parsed = parseXmlToGraph(props.data)
  nodes = parsed.nodes
  links = parsed.links

  if (nodes.length === 0) return

  // Create SVG
  svg = d3.select(svgRef.value)
    .attr('width', props.width)
    .attr('height', props.height)
    .attr('viewBox', [0, 0, props.width, props.height])

  // Add zoom behavior
  zoomBehavior = d3.zoom()
    .scaleExtent([0.1, 4])
    .on('zoom', (event) => {
      g.attr('transform', event.transform)
    })

  svg.call(zoomBehavior)

  // Create main container
  g = svg.append('g')

  // Create simulation
  simulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(d => d.name).distance(100))
    .force('charge', d3.forceManyBody().strength(-300))
    .force('center', d3.forceCenter(props.width / 2, props.height / 2))
    .force('collision', d3.forceCollide().radius(d => getNodeRadius(d) + 5))

  // Draw links
  linkGroup = g.append('g').attr('class', 'links')
  const link = linkGroup.selectAll('line')
    .data(links)
    .join('line')
    .attr('class', 'link')
    .attr('stroke', '#999')
    .attr('stroke-opacity', 0.6)
    .attr('stroke-width', d => Math.sqrt(d.weight) * 2)

  // Draw nodes
  nodeGroup = g.append('g').attr('class', 'nodes')
  const node = nodeGroup.selectAll('circle')
    .data(nodes)
    .join('circle')
    .attr('class', 'node')
    .attr('r', d => getNodeRadius(d))
    .attr('fill', d => getNodeColor(d.name))
    .attr('stroke', '#fff')
    .attr('stroke-width', 1.5)
    .call(drag(simulation))
    .on('mouseover', handleMouseOver)
    .on('mouseout', handleMouseOut)
    .on('click', handleClick)

  // Add labels to nodes
  nodeGroup.selectAll('text')
    .data(nodes)
    .join('text')
    .attr('class', 'node-label')
    .text(d => d.name)
    .attr('font-size', '10px')
    .attr('fill', '#333')
    .attr('text-anchor', 'middle')
    .attr('dy', d => getNodeRadius(d) + 12)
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

  // Create legend
  if (props.showLegend) {
    createLegend()
  }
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
  emit('node-click', { id: d.name, name: d.name, weight: d.weight })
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

// Create legend
function createLegend() {
  if (legendGroup) {
    legendGroup.remove()
  }

  const celltypes = [...new Set(nodes.map(n => n.name).filter(Boolean))]

  legendGroup = svg.append('g')
    .attr('class', 'legend')
    .attr('transform', `translate(${props.width - 120}, 20)`)

  // Legend background
  legendGroup.append('rect')
    .attr('x', -10)
    .attr('y', -10)
    .attr('width', 110)
    .attr('height', celltypes.length * 22 + 20)
    .attr('fill', 'rgba(255,255,255,0.9)')
    .attr('stroke', '#ddd')
    .attr('rx', 4)

  celltypes.forEach((ct, i) => {
    const g = legendGroup.append('g')
      .attr('transform', `translate(0, ${i * 22})`)
      .style('cursor', 'pointer')
      .on('click', () => toggleNodes(ct))

    g.append('circle')
      .attr('cx', 5)
      .attr('cy', 0)
      .attr('r', 6)
      .attr('fill', getNodeColor(ct))
      .attr('class', 'legend-item')

    g.append('text')
      .attr('x', 18)
      .attr('y', 4)
      .text(ct.length > 12 ? ct.substring(0, 12) + '...' : ct)
      .attr('font-size', '11px')
      .attr('fill', '#333')
  })
}

// Toggle nodes visibility by celltype
function toggleNodes(celltype) {
  if (hiddenCelltypes.has(celltype)) {
    hiddenCelltypes.delete(celltype)
  } else {
    hiddenCelltypes.add(celltype)
  }
  updateVisibility()
}

// Update node visibility
function updateVisibility() {
  if (!nodeGroup) return

  nodeGroup.selectAll('circle')
    .attr('opacity', d => hiddenCelltypes.has(d.name) ? 0.2 : 1)

  nodeGroup.selectAll('text')
    .attr('opacity', d => hiddenCelltypes.has(d.name) ? 0.2 : 1)

  linkGroup.selectAll('line')
    .attr('stroke-opacity', d => {
      const sourceName = d.source.name
      return hiddenCelltypes.has(sourceName) ? 0.1 : 0.6
    })
}

// Watch for data changes
watch(
  () => props.data,
  async () => {
    hiddenCelltypes.clear()
    if (simulation) {
      simulation.stop()
      simulation = null
    }
    await initGraph()
  },
)

// Exposed methods
defineExpose({
  downloadSvg,
  resetView,
  zoomToFit
})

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
  const fullWidth = props.width
  const fullHeight = props.height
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
  background: #fff;
  border-radius: 8px;
  overflow: hidden;
  position: relative;
}

.graph-svg {
  width: 100%;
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
  stroke-opacity: 0.6;
}

.legend-item {
  cursor: pointer;
}

.legend-item:hover {
  opacity: 0.8;
}
</style>
