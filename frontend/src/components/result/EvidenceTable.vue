<template>
  <div
    ref="containerRef"
    class="evidence-table-container"
    data-testid="evidence-table"
  >
    <div
      v-if="loading"
      class="evidence-state"
      data-testid="evidence-loading"
    >
      <el-skeleton
        :rows="6"
        animated
      />
    </div>
    <div
      v-else-if="error"
      class="evidence-state evidence-error"
    >
      <el-empty :description="error" />
    </div>
    <div
      v-else-if="!hasData"
      class="evidence-state"
      data-testid="evidence-empty"
    >
      <el-empty :description="t('evidenceTable.empty')" />
    </div>
    <div
      v-show="!loading && !error && hasData"
      ref="headerBarRef"
      class="evidence-header-bar"
    >
      <span class="header-label header-gene">Gene</span>
      <span class="header-label header-homolo">Homolo</span>
      <span class="header-label header-celltype">Celltype</span>
    </div>
    <svg
      v-show="!loading && !error && hasData"
      ref="svgRef"
      class="evidence-svg"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import * as d3 from 'd3'
import { computeTableHighlight, nextSelectedNode, orderColumnForFocus, orderColumnsByBarycenter } from '@/utils/compute-table-highlight.js'
import { getNodeColor, getNodeRadius, nodeTooltipHtml, createNodeTooltip } from '@/utils/node-display.js'

const { t } = useI18n()

// Debounce utility — delays fn execution until after `delay` ms have elapsed
// since the last call. Used to coalesce rapid events like window resize.
function debounce(fn, delay) {
  let timer = null
  return function (...args) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(() => {
      fn.apply(this, args)
    }, delay)
  }
}

const props = defineProps({
  taskId: {
    type: [String, Number],
    default: null,
  },
  filterCluster: {
    type: [String, Number],
    default: null,
  },
  evidenceData: {
    type: Object,
    default: null,
  },
  // Shared interaction channels (mirror graph view). Drive highlight+dim of the
  // static table layout — they NEVER add/remove rows.
  //   graphUpstream  : the expanded celltype name (State2: highlight its upstream fan)
  //   highlightPath  : {gene, homolo, celltype} (State3: highlight that single path)
  graphUpstream: {
    type: String,
    default: null,
  },
  highlightPath: {
    type: Object,
    default: null,
  },
})

const emit = defineEmits(['celltype-click'])

const containerRef = ref(null)
const svgRef = ref(null)
const headerBarRef = ref(null)
const graphData = ref(null)
const loading = ref(false)
const error = ref(null)

// Table-specific local interaction: clicking a gene or homolo node highlights its
// neighborhood (gene → downstream fan; homolo → both-sides fan). Local-only — does
// NOT touch shared state or the graph. Cleared whenever shared state / data changes.
// Shape: { type: 'gene'|'homolo', label } | null.
const selectedNode = ref(null)

// Column layout constants
const COL_WIDTHS = { gene: 0.30, homolo: 0.30, celltype: 0.40 }
const NODE_RADIUS = 12
const NODE_SPACING_Y = 72
const HEADER_HEIGHT = 40
const PADDING_X = 30
const PADDING_TOP = 60

let resizeObserver = null
let debouncedRender = null
let svgSelection = null
let currentLayout = { nodes: [], links: [] }
// Holds the latest render()'s applyFocus closure (captures live D3 selections).
// Lets prop/selectedNode watchers re-apply focus WITHOUT a full re-render
// (the static layout is unchanged — only positions/opacity shift). Null before first render.
let applyHighlightRef = null
// Latest content height (for the drag-reorder math; updated by applyFocus).
let lastContentHeight = 0
// Shared hover tooltip controller (node-display module). Removed on cleanup.
const tooltip = createNodeTooltip()

const hasData = computed(() => {
  return graphData.value && 
         graphData.value.nodes && 
         graphData.value.nodes.length > 0
})

// Get column X position (0 = gene, 1 = homolo, 2 = celltype)
function getColumnX(colIndex, totalWidth) {
  if (colIndex === 0) return totalWidth * 0.15
  if (colIndex === 1) return totalWidth * 0.50
  return totalWidth * 0.82
}

function preprocessGraphData(data) {
  // Expected: { nodes: [{id, type, label}], edges: [{source, target}] }
  if (!data || !data.nodes || !data.edges) return { nodes: [], links: [] }

  const nodes = data.nodes.map(n => ({ ...n }))
  const links = data.edges
    .filter(e => e.source && e.target)
    .map(e => ({ ...e }))

  return { nodes, links }
}

// Position every node in its column (mutates node.x/y/col on the SAME objects the
// DOM is bound to, so d3 can animate them on reposition). Always lays out ALL nodes
// (始终展开). `columnOrder` is the crossing-reduced (barycenter) per-column ordering
// computed once per render. When a highlight set is active, gathers highlighted nodes
// to each column's middle (orderColumnForFocus) so they form a tight, centered band;
// the rest stay in place (dimmed by applyFocus, never removed). Returns the real
// content height (drives the scrollable SVG) and the focusY (band center, for scroll).
//
// IMPORTANT: contentHeight is derived ONLY from node count, not from container height.
// If we used Math.max(containerHeight, ...) the SVG would expand the container
// (overflow:auto wraps a block-level svg), which fires ResizeObserver → re-render
// → reads the now-larger containerHeight → loop. The container is sized by its CSS
// (min-height: 400px from SectionEvidence); the svg overflows it and scrolls.
function positionNodes(columnOrder, width, highlightIds) {
  const cols = [columnOrder.gene, columnOrder.homolo, columnOrder.celltype]
  const maxNodesPerCol = Math.max(cols[0].length, cols[1].length, cols[2].length, 1)
  // Pure content-driven height: never references containerHeight, breaks the
  // render-loop that previously caused the svg to grow unboundedly.
  const contentHeight = maxNodesPerCol * NODE_SPACING_Y + PADDING_TOP + 40
  const minY = PADDING_TOP + NODE_RADIUS + 10

  cols.forEach((colNodes, c) => {
    const ordered = orderColumnForFocus(colNodes, highlightIds)
    const colX = getColumnX(c, width)
    // Center the column's stack within contentHeight; with the gather reorder the
    // highlighted block sits in the column middle ⇒ near contentHeight/2 across columns.
    const blockTop = PADDING_TOP + (contentHeight - PADDING_TOP - ordered.length * NODE_SPACING_Y) / 2
    ordered.forEach((node, i) => {
      node.x = colX
      node.y = Math.max(minY, blockTop + i * NODE_SPACING_Y)
      node.col = c
    })
  })

  let focusY = contentHeight / 2
  if (highlightIds && highlightIds.size > 0) {
    const hy = []
    for (const col of cols) for (const n of col) if (highlightIds.has(n.id)) hy.push(n.y)
    if (hy.length) focusY = hy.reduce((a, b) => a + b, 0) / hy.length
  }
  return { contentHeight, focusY }
}

// Resolve raw {source,target} id edges to links carrying the actual node objects
// (so a link's path follows its endpoints when positionNodes mutates their x/y).
function resolveLinks(nodes, rawLinks) {
  const byId = new Map(nodes.map(n => [n.id, n]))
  return rawLinks
    .map(l => {
      const source = byId.get(typeof l.source === 'object' ? l.source.id : l.source)
      const target = byId.get(typeof l.target === 'object' ? l.target.id : l.target)
      return source && target ? { ...l, source, target } : null
    })
    .filter(Boolean)
}

function linkPathD(d) {
  const sx = d.source.x
  const sy = d.source.y
  const tx = d.target.x
  const ty = d.target.y
  const midX = (sx + tx) / 2
  return `M${sx + NODE_RADIUS},${sy} Q${midX},${sy} ${tx - NODE_RADIUS},${ty}`
}

function render() {
  const svg = svgRef.value
  const container = containerRef.value
  if (!svg || !container) return

  const rect = container.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return

  const width = rect.width
  const height = rect.height

  // Clear previous content
  d3.select(svg).selectAll('*').remove()

  if (!graphData.value) {
    d3.select(svg).attr('width', width).attr('height', height)
    return
  }

  const processed = preprocessGraphData(graphData.value)
  const allNodes = processed.nodes
  const allLinks = resolveLinks(allNodes, processed.links)

  // Crossing-reduced per-column ordering (barycenter). Topology-only ⇒ computed once
  // per render and reused across focus changes; keeps connected nodes aligned so the
  // edges read cleanly instead of crossing everywhere.
  const columnOrder = orderColumnsByBarycenter(allNodes, processed.links)

  // Initial highlight set (may be empty). Positions gather highlighted nodes to the
  // column middle; height is the REAL content height so the container can scroll.
  const initialHl = computeTableHighlight(graphData.value, {
    selectedNode: selectedNode.value,
    highlightPath: props.highlightPath,
    graphUpstream: props.graphUpstream,
  })
  const { contentHeight } = positionNodes(columnOrder, width, initialHl.nodes)
  currentLayout = { nodes: allNodes, links: allLinks }

  // SVG is as tall as the content (NOT clamped to the viewport) → container's
  // overflow:auto gives a vertical scrollbar, so the table scrolls whether or not
  // anything is selected (始终可滑动).
  svgSelection = d3.select(svg)
    .attr('width', width)
    .attr('height', contentHeight)

  // Create arrow markers
  const defs = svgSelection.append('defs')

  // Teal arrow for gene->homolo
  defs.append('marker')
    .attr('id', 'arrow-teal')
    .attr('viewBox', '0 -5 10 10')
    .attr('refX', 8)
    .attr('refY', 0)
    .attr('markerWidth', 6)
    .attr('markerHeight', 6)
    .attr('orient', 'auto')
    .append('path')
    .attr('d', 'M0,-5L10,0L0,5')
    .attr('fill', '#0D7377')

  // Amber arrow for homolo->celltype
  defs.append('marker')
    .attr('id', 'arrow-amber')
    .attr('viewBox', '0 -5 10 10')
    .attr('refX', 8)
    .attr('refY', 0)
    .attr('markerWidth', 6)
    .attr('markerHeight', 6)
    .attr('orient', 'auto')
    .append('path')
    .attr('d', 'M0,-5L10,0L0,5')
    .attr('fill', '#F59E0B')

  // Draw links — keyed join (stable across repositions so transitions animate).
  const linkGroup = svgSelection.append('g').attr('class', 'links')
  const links = linkGroup.selectAll('.link')
    .data(allLinks, d => `${d.source.id}->${d.target.id}`)
    .enter()
    .append('path')
    .attr('class', 'link')
    .attr('d', linkPathD)
    .attr('stroke', d => (d.source.type === 'gene' && d.target.type === 'homolo') ? '#0D7377' : '#F59E0B')
    .attr('stroke-width', 2)
    .attr('fill', 'none')
    .attr('marker-end', d => (d.source.type === 'gene' && d.target.type === 'homolo') ? 'url(#arrow-teal)' : 'url(#arrow-amber)')
    .attr('opacity', 0.7)

  if (headerBarRef.value) {
    const svgRenderedWidth = Math.max(width, 600)
    headerBarRef.value.style.width = svgRenderedWidth + 'px'
    const geneEl = headerBarRef.value.querySelector('.header-gene')
    const homoloEl = headerBarRef.value.querySelector('.header-homolo')
    const celltypeEl = headerBarRef.value.querySelector('.header-celltype')
    if (geneEl) geneEl.style.left = getColumnX(0, width) + 'px'
    if (homoloEl) homoloEl.style.left = getColumnX(1, width) + 'px'
    if (celltypeEl) celltypeEl.style.left = getColumnX(2, width) + 'px'
  }

  // Draw nodes — keyed join (stable across repositions).
  const nodeGroup = svgSelection.append('g').attr('class', 'nodes')
  const nodes = nodeGroup.selectAll('.node')
    .data(allNodes, d => d.id)
    .enter()
    .append('g')
    .attr('class', 'node')
    .attr('transform', d => `translate(${d.x},${d.y})`)
    .attr('data-testid', d => `${d.type}-node-${d.id}`)
    .style('cursor', 'pointer')

  // Node circles — color/radius from the shared node-display module (table nodes have
  // no weight ⇒ getNodeRadius returns the fixed value, uniform size).
  nodes.append('circle')
    .attr('r', d => getNodeRadius(d, { fixed: NODE_RADIUS }))
    .attr('fill', d => getNodeColor(d.type))
    .attr('stroke', '#fff')
    .attr('stroke-width', 2)

  // Node labels — full name BELOW the circle (unified with graph; no truncation).
  nodes.append('text')
    .attr('class', 'node-label')
    .attr('text-anchor', 'middle')
    .attr('dy', NODE_RADIUS + 12)
    .attr('fill', '#0F172A')
    .attr('font-size', '10px')
    .text(d => d.label)

  // ---- Focus (shared interaction model: 始终展开 → 聚拢 + 居中 + 淡出) ----
  // Single source of resting visual truth. Reads live props + local selectedNode:
  //   1. compute highlight set
  //   2. reposition ALL nodes (gather highlighted to column middle) — animated
  //   3. dim non-highlighted (opacity), emphasize highlighted links
  //   4. auto-scroll so the highlighted band sits in the viewport center
  // Empty set ⇒ even distribution, full opacity, no auto-scroll. Nodes are never
  // added/removed (始终展开); selection only moves + dims them.
  function applyFocus({ animate = true, recenter = true } = {}) {
    const hl = computeTableHighlight(graphData.value, {
      selectedNode: selectedNode.value,
      highlightPath: props.highlightPath,
      graphUpstream: props.graphUpstream,
    })
    const active = hl.nodes.size > 0 || hl.links.size > 0
    const linkKey = l => `${l.source.id}->${l.target.id}`

    // Reposition (mutates the bound node objects), then move DOM to match.
    const { contentHeight: ch, focusY } = positionNodes(columnOrder, width, hl.nodes)
    lastContentHeight = ch

    const nodeSel = animate ? nodes.transition().duration(450) : nodes
    nodeSel.attr('transform', d => `translate(${d.x},${d.y})`)
    const linkSel = animate ? links.transition().duration(450) : links
    linkSel.attr('d', linkPathD)

    // Highlight + dim (opacity channel). Node size stays uniform (labels are below
    // the circle now; enlarging would collide with the next row's label).
    nodes.attr('opacity', n => (!active || hl.nodes.has(n.id)) ? 1 : 0.18)
    links
      .attr('stroke-width', l => (active && hl.links.has(linkKey(l))) ? 4 : 2)
      .attr('opacity', l => !active ? 0.7 : (hl.links.has(linkKey(l)) ? 1 : 0.12))

    // Auto-center the highlighted band in the viewport (滑到屏幕中央).
    if (active && recenter && containerRef.value && typeof containerRef.value.scrollTo === 'function') {
      const target = Math.max(0, focusY - containerRef.value.clientHeight / 2)
      containerRef.value.scrollTo({ top: target, behavior: animate ? 'smooth' : 'auto' })
    }
  }

  // Hover → tooltip (shared node-display formatter; unified with graph). The table's
  // parsed data has no weights, so related nodes are listed without weights.
  function tooltipNode(d) {
    const related = []
    for (const l of allLinks) {
      if (l.source.id === d.id) related.push({ label: l.target.label })
      else if (l.target.id === d.id) related.push({ label: l.source.label })
    }
    return { label: d.label, type: d.type, related }
  }
  nodes
    .on('mouseover', function(event, d) { tooltip.show(event, nodeTooltipHtml(tooltipNode(d))) })
    .on('mousemove', function(event) { tooltip.move(event) })
    .on('mouseout', function() { tooltip.hide() })

  // Distinguishes a real drag from a click so the trailing click doesn't toggle focus.
  let draggedThisGesture = false

  // Click interactions.
  //   celltype node → emit celltype-click (parent toggles the SHARED graphUpstream,
  //     same single source of truth as graph node clicks). Gated on filterCluster
  //     to preserve the story14_7 contract.
  //   gene / homolo → toggle the table-LOCAL selectedNode focus (gene = downstream
  //     fan; homolo = both-sides neighborhood). Never emits / touches shared state /
  //     the graph (table-specific affordance).
  nodes.on('click', function(event, d) {
    if (draggedThisGesture) return
    if (d.type === 'celltype') {
      if (props.filterCluster !== undefined) emit('celltype-click', d.label)
      return
    }
    if (d.type === 'gene' || d.type === 'homolo') {
      selectedNode.value = nextSelectedNode(selectedNode.value, d.type, d.label)
      applyFocus()
    }
  })

  // Vertical drag = reorder rows WITHIN the column (horizontal/column fixed). Dragging
  // a node up/down inserts it at the slot under the cursor; the other nodes in that
  // column shift to fill (insert-and-shift). On release the dragged node snaps to its
  // slot. The reorder only changes current display positions — the next re-layout
  // (focus change / resize / data swap) recomputes from barycenter order, so it resets.
  function colSlotTop(count) {
    return PADDING_TOP + (lastContentHeight - PADDING_TOP - count * NODE_SPACING_Y) / 2
  }
  function nodeDrag() {
    let startY = 0
    let colX = 0
    let colNodes = []
    let slotTop = 0
    return d3.drag()
      .on('start', function(event, d) {
        draggedThisGesture = false
        startY = event.y
        colX = getColumnX(d.col, width)
        tooltip.hide()
        d3.select(this).raise()
        // Current display order of this column (by y), excluding nothing.
        colNodes = currentLayout.nodes.filter(n => n.col === d.col).sort((a, b) => a.y - b.y)
        slotTop = colSlotTop(colNodes.length)
      })
      .on('drag', function(event, d) {
        if (Math.abs(event.y - startY) > 4) draggedThisGesture = true
        const n = colNodes.length
        // dragged node follows the cursor vertically; x locked to its column.
        const minY = slotTop
        const maxY = slotTop + (n - 1) * NODE_SPACING_Y
        const cy = Math.max(minY, Math.min(maxY, event.y))
        d.x = colX
        d.y = cy
        // target slot index under the cursor
        const targetIdx = Math.max(0, Math.min(n - 1, Math.round((cy - slotTop) / NODE_SPACING_Y)))
        // reorder: others fill every slot except targetIdx (reserved for dragged)
        const others = colNodes.filter(o => o.id !== d.id)
        let oi = 0
        for (let i = 0; i < n; i++) {
          if (i === targetIdx) continue
          const node = others[oi++]
          node.x = colX
          node.y = slotTop + i * NODE_SPACING_Y
        }
        // move DOM: dragged follows cursor, others snap to slots (instant during drag)
        nodes.attr('transform', nd => `translate(${nd.x},${nd.y})`)
        links.filter(l => l.source.col === d.col || l.target.col === d.col).attr('d', linkPathD)
      })
      .on('end', function(event, d) {
        const n = colNodes.length
        const cy = Math.max(slotTop, Math.min(slotTop + (n - 1) * NODE_SPACING_Y, d.y))
        const targetIdx = Math.max(0, Math.min(n - 1, Math.round((cy - slotTop) / NODE_SPACING_Y)))
        d.x = colX
        d.y = slotTop + targetIdx * NODE_SPACING_Y
        // snap dragged to its slot (the others are already placed from the last drag tick)
        d3.select(this).transition().duration(150).attr('transform', `translate(${d.x},${d.y})`)
        links.filter(l => l.source.id === d.id || l.target.id === d.id)
          .transition().duration(150).attr('d', linkPathD)
      })
  }
  nodes.call(nodeDrag())

  // Apply the initial resting focus (reflects any shared state present at render).
  // No animation on first paint; recenter if something is already selected.
  applyFocus({ animate: false, recenter: true })

  // Expose the latest closure so prop/selectedNode watchers can re-apply focus
  // without rebuilding the whole SVG.
  applyHighlightRef = applyFocus
}

// 注: 原 fetchData() 函数 (从 apiClient.get /result/gene-graph 拉数据) 是死代码,
//   从未被调用,移除避免误用 (Story 16.1 修复时清理)
// EvidenceTable 数据来源完全依赖父组件 ResultPage 通过 :evidence-data prop 传入

function cleanup() {
  graphData.value = null
  error.value = null
  selectedNode.value = null
  applyHighlightRef = null
  tooltip.remove()
  if (svgRef.value) {
    d3.select(svgRef.value).selectAll('*').remove()
  }
}

watch(() => props.taskId, (newId, oldId) => {
  if (newId !== oldId) cleanup()
}, { immediate: true })

// Story 16.1 follow-up (Kip 手动验证反馈): 必须加 immediate: true
// 否则组件挂载时若 evidenceData prop 已存在,watcher 不触发 → graphData 保持 null → 永远空态
// 时序: 1) 父 fetchViewData 设置 evidenceData = parsed JSON
//       2) 用户切到 Table 视图 → EvidenceTable 挂载
//       3) taskId watcher (immediate) 触发 cleanup → graphData = null
//       4) evidenceData watcher (immediate) 触发 → graphData = data, render
watch(() => props.evidenceData, (data) => {
  // Data swap invalidates any local node selection (ids/labels belong to old data).
  selectedNode.value = null
  if (data) {
    graphData.value = data
    nextTick(render)
  }
}, { deep: false, immediate: true })

// Shared interaction channels change (celltype expanded elsewhere, or a best-homolo
// path highlighted): a local node selection must yield to the shared state, then the
// table re-focuses (reposition + dim + recenter) — animated, no full SVG rebuild.
watch(() => [props.graphUpstream, props.highlightPath], () => {
  selectedNode.value = null
  if (applyHighlightRef) applyHighlightRef({ animate: true, recenter: true })
}, { deep: true })

onMounted(() => {
  debouncedRender = debounce(() => {
    if (hasData.value) nextTick(render)
  }, 150)
  resizeObserver = new ResizeObserver(debouncedRender)
  if (containerRef.value) resizeObserver.observe(containerRef.value)
})

onUnmounted(() => {
  cleanup()
  tooltip.remove()
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
})

// Expose SVG ref for parent export functionality
defineExpose({ svgRef })
</script>

<style scoped>
.evidence-table-container {
  width: 100%;
  height: 100%;
  position: relative;
  min-height: 300px;
  overflow: auto;
}

.evidence-svg {
  display: block;
  width: 100%;
  min-width: 600px;
  cursor: default;
}

.evidence-header-bar {
  position: sticky;
  top: 0;
  z-index: 10;
  height: 40px;
  background: var(--color-bg, #fff);
  border-bottom: 1px solid var(--color-border, #e5e7eb);
  min-width: 600px;
  flex-shrink: 0;
}

.header-label {
  position: absolute;
  top: 50%;
  transform: translate(-50%, -50%);
  font-size: 14px;
  font-weight: bold;
}

.header-gene {
  color: #7FC8C9;
}

.header-homolo {
  color: #F59E0B;
}

.header-celltype {
  color: #E63946;
}

.evidence-state {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 300px;
  padding: 40px;
}

.evidence-error {
  color: var(--color-danger);
}

.link {
  transition: stroke-width 0.2s, opacity 0.2s;
}

.node {
  transition: opacity 0.2s;
}
</style>