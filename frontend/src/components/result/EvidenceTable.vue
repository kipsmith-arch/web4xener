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
      <el-input
        v-model="searchGene"
        :placeholder="$t('evidenceTable.searchGene')"
        size="small"
        clearable
        class="header-search header-search-gene"
        data-testid="evidence-search-gene"
        @keyup.enter="handleSearch"
      />
      <el-input
        v-model="searchHomolo"
        :placeholder="$t('evidenceTable.searchHomolo')"
        size="small"
        clearable
        class="header-search header-search-homolo"
        data-testid="evidence-search-homolo"
        @keyup.enter="handleSearch"
      />
      <el-input
        v-model="searchCelltype"
        :placeholder="$t('evidenceTable.searchCelltype')"
        size="small"
        clearable
        class="header-search header-search-celltype"
        data-testid="evidence-search-celltype"
        @keyup.enter="handleSearch"
      />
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
import { select, drag } from 'd3'
import { computeTableHighlight, nextSelectedNode, orderColumnForFocus, orderColumnsByBarycenter } from '@/utils/compute-table-highlight.js'
import { getNodeColor, getNodeRadius, nodeTooltipHtml, createNodeTooltip } from '@/utils/node-display.js'
import { filterCompletePaths } from '@/utils/filter-complete-paths.js'
import { useBreakpoint } from '@/composables/useBreakpoint'

const { t } = useI18n()
const { isMobile, isTablet } = useBreakpoint()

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

const emit = defineEmits(['celltype-click', 'search-miss', 'search-hit'])

const containerRef = ref(null)
const svgRef = ref(null)
const headerBarRef = ref(null)
const graphData = ref(null)
const loading = ref(false)
const error = ref(null)

// Header-bar search inputs (per spec impl-3). User types Gene / Homolo / Celltype
// and presses Enter → either activates the matching path (if all terms are found
// in the graph) or clears all activation (if any term is missing). Empty inputs
// are ignored (treated as "not searching" rather than "not found").
const searchGene = ref('')
const searchHomolo = ref('')
const searchCelltype = ref('')

// Execute the header-bar search. Behaviour:
//   - For each non-empty input, look up a node with matching (type, label).
//   - If all non-empty inputs are found, set the table-LOCAL `selectedNode` to
//     the first input (gene if present, else homolo, else celltype) and re-apply
//     focus. The graph will also receive the activation via the existing shared
//     highlightPath prop on the next render.
//   - If any non-empty input fails to find a node, clear `selectedNode` and
//     emit a `search-miss` event (so the parent can also clear the shared
//     highlightPath on the store).
//   - If all 3 inputs (gene + homolo + celltype) are provided, also set the
//     shared highlightPath on the store so the graph and the table both show
//     the exact path (not just one node's neighborhood).
function handleSearch() {
  if (!graphData.value) return
  // Search against the FILTERED node pool — i.e. only nodes that survive
  // filterCompletePaths (a complete gene→homolo→celltype path). Searching
  // orphan nodes would let the user "find" a node that the SVG never
  // renders, which would be confusing (input said hit, but nothing lights
  // up). If the user types a name that's only in the orphan set we treat
  // it as a miss and clear all activation (per spec).
  const renderedNodes = preprocessGraphData(graphData.value).nodes
  const findOne = (type, label) => {
    if (!label) return null
    const lower = label.trim().toLowerCase()
    if (!lower) return null
    return renderedNodes.find(n => n.type === type && String(n.label || '').toLowerCase() === lower) || null
  }
  const geneHit = searchGene.value ? findOne('gene', searchGene.value) : null
  const homoloHit = searchHomolo.value ? findOne('homolo', searchHomolo.value) : null
  const celltypeHit = searchCelltype.value ? findOne('celltype', searchCelltype.value) : null

  // Determine which inputs were non-empty
  const provided = [
    searchGene.value && 'gene',
    searchHomolo.value && 'homolo',
    searchCelltype.value && 'celltype',
  ].filter(Boolean)

  if (provided.length === 0) {
    // Empty submit → just clear local selection (no miss event).
    selectedNode.value = null
    if (applyHighlightRef) applyHighlightRef({ animate: true, recenter: true })
    return
  }

  // Check for any miss among non-empty inputs
  const misses = []
  if (searchGene.value && !geneHit) misses.push('gene')
  if (searchHomolo.value && !homoloHit) misses.push('homolo')
  if (searchCelltype.value && !celltypeHit) misses.push('celltype')

  if (misses.length > 0) {
    // Spec: "若找不到则取消激活所有路径" — clear all activation on miss.
    selectedNode.value = null
    emit('search-miss', { misses })
    if (applyHighlightRef) applyHighlightRef({ animate: true, recenter: true })
    return
  }

  // All provided inputs hit. Set the local selection to the first non-empty
  // input (gene preferred, then homolo, then celltype) so the existing
  // computeTableHighlight fan-out highlights the full neighborhood.
  if (geneHit) {
    selectedNode.value = { type: 'gene', label: geneHit.label }
  } else if (homoloHit) {
    selectedNode.value = { type: 'homolo', label: homoloHit.label }
  } else if (celltypeHit) {
    // Celltype hits here: also emit celltype-click to propagate to the store
    // (mirrors clicking a celltype node in the table).
    emit('celltype-click', celltypeHit.label)
  }
  if (applyHighlightRef) applyHighlightRef({ animate: true, recenter: true })

  // When all 3 inputs are provided, also drive the SHARED highlightPath on the
  // store. The parent's `setHighlightPath` accepts a {gene, homolo, celltype}
  // object and toggles — we always want to set, not toggle, so we go through
  // the store's clear-then-set path via the parent's search-hit event. The
  // parent will set highlightPath on the store if all 3 are valid.
  if (geneHit && homoloHit && celltypeHit) {
    emit('search-hit', {
      gene: geneHit.label,
      homolo: homoloHit.label,
      celltype: celltypeHit.label,
    })
  }
}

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

// Story 24.B2 (AC1): on mobile the three columns must never squeeze together,
// so the render canvas keeps at least this content width and the container
// scrolls horizontally (see the @media (max-width: 767px) rule). Mirrored in
// the CSS below; keep the literal in sync.
const MIN_CONTENT_WIDTH = 640

// Tap→tooltip debounce (mirrors UmapCanvas TAP_TOOLTIP_DELAY): a pinch's
// second finger (or a drag that starts moving) cancels a pending tap tooltip.
const TAP_TOOLTIP_DELAY = 100
let pendingNodeTapTimer = null
function clearPendingNodeTap() {
  if (pendingNodeTapTimer !== null) {
    clearTimeout(pendingNodeTapTimer)
    pendingNodeTapTimer = null
  }
}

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

  // Per spec impl-3: drop incomplete paths (nodes that don't form a full
  // gene→homolo→celltype path). Without this filter the table renders orphan
  // homolos / genes / celltypes and the user sees "incomplete paths" that
  // should not be drawn at all. The filter is shared with GeneCelltypeGraph
  // so both views stay in sync — neither renders orphan nodes.
  // `labelField: 'label'` because parsed JSON evidenceData uses 'label',
  // not 'name' (GeneCelltypeGraph's GEXF path uses 'name' but the algorithm
  // only depends on id + type, so the field is ignored here).
  const filtered = filterCompletePaths(nodes, links, { labelField: 'label' })
  return { nodes: filtered.nodes, links: filtered.links }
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

  // Story 24.B2 (AC1) + tablet decision: mobile/tablet the table is a
  // horizontal-scroll container — the SVG keeps a fixed MIN_CONTENT_WIDTH of
  // content width so the three columns (30/30/40%) never overlap and the CSS
  // `min-width: 640px` literal stays in sync for every viewport below 1024px.
  // `getColumnX`/`positionNodes`/svg `width` all consume this same width, so
  // nodes stay under their columns even when the container scrolls. On tablet
  // the width is the larger of the cell and MIN_CONTENT_WIDTH (a ≥640px tablet
  // cell fills fully, a narrower one scrolls like mobile). The container's own
  // width is unchanged (overflow-x: auto), which keeps the ResizeObserver
  // loop-free.
  const width = isTablet.value
    ? Math.max(rect.width, MIN_CONTENT_WIDTH)
    : (isMobile.value ? MIN_CONTENT_WIDTH : rect.width)
  const height = rect.height

  // Clear previous content
  select(svg).selectAll('*').remove()

  if (!graphData.value) {
    select(svg).attr('width', width).attr('height', height)
    return
  }

  const processed = preprocessGraphData(graphData.value)
  const fullNodes = processed.nodes
  const fullLinks = processed.links

  // Per spec impl-3 / impl-4 (revised): unrender instead of dim.
  // The user explicitly asked for "未被激活的部分由淡化改为取消渲染" — when
  // a highlight set is active we render ONLY the highlighted nodes + links;
  // no more opacity channel, no more rest-of-the-graph kept at low opacity.
  // When nothing is highlighted we show the full filtered graph (no orphan
  // nodes, thanks to filterCompletePaths above).
  //
  // Compute the highlight set FIRST (depends on the full graph so the path
  // is resolved against all candidates), then slice the render set down to
  // its nodes + the links that connect pairs of them.
  const initialHl = computeTableHighlight(graphData.value, {
    selectedNode: selectedNode.value,
    highlightPath: props.highlightPath,
    graphUpstream: props.graphUpstream,
  })
  const hasHighlight = initialHl.nodes.size > 0

  // build the renderable node/link sets
  let renderNodes, renderLinks
  if (hasHighlight) {
    // Keep only the highlighted node ids; the user sees ONLY the active path
    // (or upstream fan in State2) — nothing else is on the canvas.
    const idSet = initialHl.nodes
    renderNodes = fullNodes.filter(n => idSet.has(n.id))
    // Keep only links whose BOTH endpoints are in the highlight set AND that
    // are explicitly listed in `initialHl.links` (so we don't accidentally
    // draw gene→homolo→celltype connections that cross between separate fans
    // — only the edges the highlight set authorises).
    const idOk = idSet
    renderLinks = []
    for (const e of fullLinks) {
      if (!idOk.has(e.source) || !idOk.has(e.target)) continue
      const sId = typeof e.source === 'object' ? e.source.id : e.source
      const tId = typeof e.target === 'object' ? e.target.id : e.target
      if (initialHl.links.has(`${sId}->${tId}`)) renderLinks.push(e)
    }
  } else {
    // No active highlight → show full filtered graph (no orphan nodes).
    renderNodes = fullNodes
    renderLinks = fullLinks
  }

  const allNodes = renderNodes
  const allLinks = resolveLinks(allNodes, renderLinks)

  // Crossing-reduced per-column ordering (barycenter). Topology-only ⇒ computed once
  // per render and reused across focus changes; keeps connected nodes aligned so the
  // edges read cleanly instead of crossing everywhere.
  const columnOrder = orderColumnsByBarycenter(allNodes, renderLinks)

  const { contentHeight } = positionNodes(columnOrder, width, initialHl.nodes)
  currentLayout = { nodes: allNodes, links: allLinks }

  // SVG is as tall as the content (NOT clamped to the viewport) → container's
  // overflow:auto gives a vertical scrollbar, so the table scrolls whether or not
  // anything is selected (始终可滑动).
  svgSelection = select(svg)
    .attr('width', width)
    .attr('height', contentHeight)
    // Story 24.B2 (AC1): a touch that lands on blank SVG area hides any tap
    // tooltip (node taps stopPropagation, so they never reach here).
    .on('touchstart.tap', function () {
      clearPendingNodeTap()
      tooltip.hide()
    })
    // Story 24.B2 (patch P4): once a touch starts moving (drag / horizontal
    // swipe) cancel the pending tap and hide any shown tooltip — the 100ms
    // debounce alone can't catch a drag that begins after TAP_TOOLTIP_DELAY.
    // Mirrors UmapCanvas's touchmove-cancel pattern.
    .on('touchmove.tap', function () {
      clearPendingNodeTap()
      tooltip.hide()
    })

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

  // Header bar width is now controlled by CSS (100% of container),
  // not locked to SVG width. The JS override is removed so the
  // three el-input adapt to the evidence-table-container width.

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

  // ---- Focus (shared interaction model: unrender → 聚拢 + 居中) ----
  // Per spec impl-3 / impl-4 (revised): non-highlighted nodes are
  // CANCELLED (not dimmed) on highlight — i.e. they don't appear in the
  // SVG at all. The cleanest way to implement that is to rebuild the SVG
  // on every focus change; the d3 data join in render() then emits the
  // correct (smaller) node set with the correct positions and no opacity
  // channel involved.
  //
  // This used to be a soft transition (mutate x/y + opacity). It can't be
  // soft anymore: removing nodes mid-transition would either snap them
  // out abruptly or require a complex morph between two disjoint data
  // sets. The user-visible effect is an instant rebuild — which is
  // exactly what "cancel render" means.
  function applyFocus({ animate = true, recenter = true } = {}) {
    // animate / recenter are kept in the signature for compatibility with
    // the [graphUpstream, highlightPath] watcher and the click-handler
    // call sites, but both are no-ops now: render() is always a clean
    // rebuild, and recenter is implicit (column-center gather).
    void animate; void recenter
    render()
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

  // Story 24.B2 (AC1): single-finger tap → show the shared hover tooltip at the
  // touch point. Debounced so a pinch's second finger or a drag that starts
  // moving (draggedThisGesture) cancels it — the same trick UmapCanvas uses.
  // stopPropagation keeps a node tap from hitting the svg's blank-area hide
  // handler. The synthetic click still fires afterwards, so the existing
  // highlight logic (celltype → emit, gene/homolo → selectedNode) is untouched.
  function scheduleNodeTap(event, d) {
    clearPendingNodeTap()
    const touch = event.touches?.[0] || event.changedTouches?.[0]
    if (!touch) return
    // Snapshot the touch coordinates + HTML: the TouchEvent expires before the
    // debounced callback runs.
    const snapshot = { pageX: touch.pageX, pageY: touch.pageY, html: nodeTooltipHtml(tooltipNode(d)) }
    pendingNodeTapTimer = setTimeout(() => {
      pendingNodeTapTimer = null
      if (draggedThisGesture) return
      tooltip.show({ pageX: snapshot.pageX, pageY: snapshot.pageY }, snapshot.html)
    }, TAP_TOOLTIP_DELAY)
  }
  nodes
    .on('touchstart.tap', function(event, d) {
      event.stopPropagation()
      if (event.touches && event.touches.length > 1) {
        // Pinch: never flash a tap tooltip.
        clearPendingNodeTap()
        return
      }
      scheduleNodeTap(event, d)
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
    return drag()
      .on('start', function(event, d) {
        draggedThisGesture = false
        startY = event.y
        colX = getColumnX(d.col, width)
        tooltip.hide()
        select(this).raise()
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
        select(this).transition().duration(150).attr('transform', `translate(${d.x},${d.y})`)
        links.filter(l => l.source.id === d.id || l.target.id === d.id)
          .transition().duration(150).attr('d', linkPathD)
      })
  }
  // Story 24.B2 (patch P1): reorder-drag is desktop-only. d3-drag sets
  // `touch-action: none` on the node <g> elements, which blocks the AC1
  // horizontal-scroll container whenever a swipe starts on a node, and its
  // vertical-only >4px threshold makes horizontal swipes flash a tap tooltip.
  // Desktop (≥768px) keeps the exact pre-existing drag behaviour.
  if (!isMobile.value) nodes.call(nodeDrag())

  // The initial render is complete. The current selection / highlight state
  // has already been baked into the renderable node/link sets at the top of
  // render(), so no further applyFocus() is needed here. (Historically this
  // was a soft applyFocus call to set opacity, but under the new "unrender
  // rest" model the highlight is structural — a second pass would just
  // call render() recursively and lock up the page.)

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
  clearPendingNodeTap()
  tooltip.remove()
  if (svgRef.value) {
    select(svgRef.value).selectAll('*').remove()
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
})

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

// Expose SVG ref + render for parent export functionality
defineExpose({ svgRef, render })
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
  cursor: default;
}

/* Story 24.B2 (AC1) + tablet decision (24.0 review deferred): mobile AND
   tablet (<1024px) use a horizontal-scroll container with a fixed content
   width so the 3 columns (gene/homolo/celltype = 30/30/40%) never squeeze.
   Desktop (≥1024px) keeps the exact pre-existing behaviour (SVG width:100%).
   The SVG only applies min-width:640px (its base width stays 100%) so a
   tablet cell that is already ≥640px wide fills it fully with no scroll.
   The 640px literal is mirrored by MIN_CONTENT_WIDTH in <script setup>;
   keep both in sync. */
@media (max-width: 1023px) {
  .evidence-table-container {
    overflow-x: auto;
  }

  .evidence-svg {
    min-width: 640px;
  }

  /* Story 24.B2 (patch P3): keep the sticky search header glued to the 640px
     column layout so it doesn't scroll away from the columns horizontally and
     the three inputs stay aligned with gene/homolo/celltype columns. */
  .evidence-header-bar {
    min-width: 640px;
  }
}

.evidence-header-bar {
  position: sticky;
  top: 0;
  z-index: 10;
  display: flex;
  gap: 8px;
  align-items: center;
  height: 48px;
  padding: 0 12px;
  background: var(--color-bg, #fff);
  border-bottom: 1px solid var(--color-border, #e5e7eb);
  width: 100%;
  flex-shrink: 0;
  box-sizing: border-box;
}

.header-search {
  flex: 1;
  min-width: 0;
}

/* Column-tinted placeholder text (gene=teal, homolo=amber, celltype=red)
   echoes the node colors in the SVG, so the three inputs read as "this column
   over here" even though they're laid out as a flex row. */
.header-search-gene :deep(input::placeholder) {
  color: #7FC8C9;
}

.header-search-homolo :deep(input::placeholder) {
  color: #F59E0B;
}

.header-search-celltype :deep(input::placeholder) {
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