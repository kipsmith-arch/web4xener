<template>
  <div
    ref="containerRef"
    class="umap-canvas-container"
    data-testid="umap-canvas"
  >
    <div
      v-if="loading"
      class="umap-state"
      data-testid="umap-loading"
    >
      <el-skeleton
        :rows="6"
        animated
      />
    </div>
    <div
      v-else-if="error"
      class="umap-state umap-error"
    >
      <el-empty :description="error" />
    </div>
    <div
      v-else-if="displayPoints.length === 0 && props.filterCluster"
      class="umap-state"
      data-testid="umap-empty-filter"
    >
      <el-empty :description="t('umap.emptyForCluster')" />
    </div>
    <div
      v-else-if="points.length === 0"
      class="umap-state"
    >
      <el-empty :description="t('umap.empty')" />
    </div>
    <canvas
      v-show="!loading && !error && displayPoints.length > 0"
      ref="canvasRef"
      class="umap-canvas"
    />
    <canvas
      v-show="showMinimap && !loading && !error && points.length > 0"
      ref="minimapCanvasRef"
      class="umap-minimap"
    />
    <el-tooltip
      v-if="!loading && !error && displayPoints.length > 0"
      :content="t('umap.resetView')"
      placement="left"
    >
      <el-button
        class="umap-reset-btn"
        size="small"
        circle
        :icon="Aim"
        aria-label="Reset view"
        data-testid="umap-reset-view"
        @click="resetView"
      />
    </el-tooltip>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { Aim } from '@element-plus/icons-vue'
import { zoomIdentity, scaleOrdinal, schemeCategory10, scaleLinear, mean, max, quadtree as d3Quadtree, zoom, select, extent } from 'd3'
import { apiClient } from '@/api/tasks'
import { createNodeTooltip, escapeHtml } from '@/utils/node-display.js'

const { t } = useI18n()

// Throttle utility — limits fn calls to once per `delay` ms
function throttle(fn, delay) {
  let lastCall = 0
  return function (...args) {
    const now = Date.now()
    if (now - lastCall >= delay) {
      lastCall = now
      return fn.apply(this, args)
    }
  }
}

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
  umapData: {
    type: Array,
    default: () => [],
  },
  filterCluster: {
    type: [String, Number],
    default: null,
  },
  // Controlled highlight (e.g. driven by FloatingPanel legend on ResultPage).
  // When unbound (LabDashboard), the component self-manages highlight internally.
  highlight: {
    type: String,
    default: null,
  },
  colorMap: {
    type: Object,
    default: null,
  },
  showLegend: {
    type: Boolean,
    default: true,
  },
  // Story 18.B1: Controls minimap visibility. false by default for report mode;
  // LabDashboard passes :show-minimap="true" to keep minimap visible.
  showMinimap: {
    type: Boolean,
    default: false,
  },
  // Story 18.B1: Reserved prop for future 💡 badge positioning (Epic 22).
  // Only defines the interface; no rendering logic in this story.
  highlightClusterId: {
    type: [Number, String],
    default: null,
  },
  // Shared UMAP extent metadata produced by `computeGlobalUmapExtent` so all
  // canvases on ReportPage (Overview / Cluster / Subcluster) agree on the
  // (xDomain, yDomain) pair and pixel-align the same celltype points.
  // When null (e.g. LabDashboard), falls back to per-data extent.
  globalExtent: {
    type: Object,
    default: null,
  },
  // Story: legend-redesign. Which key to use when looking up a point's color
  // and when comparing against the highlight. 'celltype' = original behavior
  // (color by cell type). 'cluster' = color by cluster id (used by the new
  // cluster legend on ReportPage). The parent passes the appropriate colorMap.
  colorBy: {
    type: String,
    default: 'celltype',  // 'celltype' | 'cluster'
  },
  // Story: legend-redesign. Controlled highlight key. Replaces the old
  // `highlight` prop. The component still self-manages highlight internally
  // when this prop is null/unbound (LabDashboard mode), but the parent can
  // drive it directly (ReportPage legend).
  highlightKey: {
    type: String,
    default: null,
  },
})

const emit = defineEmits(['export', 'update:highlightKey'])

// Shared hover tooltip controller (node-display module). Attaches to <body>,
// so it is never clipped by ancestor overflow (unlike a child of the canvas
// container). Removed on unmount.
const tooltip = createNodeTooltip()

const containerRef = ref(null)
const canvasRef = ref(null)
const minimapCanvasRef = ref(null)
const points = ref([])
const loading = ref(false)
const error = ref(null)

let currentTransform = zoomIdentity
let homeTransform = null  // last-applied home transform; null = never applied
let zoomBehavior = null
let quadtree = null
let resizeObserver = null
let debouncedRender = null

// --- Visual constants ---
const POINT_RADIUS = 1
const CENTERING_MARGIN = 1.2  // 20 % zoom-out around the data centroid
let legendItems = []  // [{celltype, x, y, w, h}] for click detection
let legendOffset = { x: 0, y: 0 }  // user-dragged offset applied to legend position
let legendRect = null  // {x, y, w, h} current legend bounds for zoom-filter + drag hit-test
let draggingLegend = false  // true while the legend itself is being dragged
let legendDragMoved = false  // true once a legend drag passes the move threshold
let zoomMoved = false  // true when the current zoom/pan gesture actually moved
let suppressClick = false  // swallow the click that trails a real drag/pan
let tooltipVisible = false  // true while the hover tooltip is on screen
let lastHoverKey = null  // "cluster|celltype" of the currently rendered tooltip
// Story 24.0 hub: marks that the most recent input was a touch (tap → click
// bridge). Consumed by the trailing click so the expanded ≥44px legend-row
// hit area is only applied to touch-originated clicks, never to mouse clicks.
let pendingTouchTap = false
// Debounce timer for the tap tooltip: a two-finger pinch starts with a single
// finger, so showing the tooltip immediately would flash it during pinch.
const TAP_TOOLTIP_DELAY = 100  // ms — long enough for a pinch's 2nd finger to cancel

const colorScale = scaleOrdinal(schemeCategory10)
// Internal mirror of the `highlightKey` prop. Renamed from `highlightKey` to
// avoid a vue/no-dupe-keys collision with the prop of the same name (the prop
// is the controlled-mode API; this ref is the render-time source of truth and
// is kept in sync by the `watch(() => props.highlightKey)` below).
const highlightState = ref(null)  // null = normal, set = highlighted key (celltype or cluster id)

function getColor(key) {
  if (props.colorMap && props.colorMap[key]) return props.colorMap[key]
  return colorScale(key)
}

// Single entry point for highlight changes: updates internal state, repaints,
// and notifies the parent (controlled mode). Guards against redundant emits.
// The key is whatever the current `colorBy` is (celltype or cluster id).
function setHighlightKey(key) {
  const next = key || null
  if (highlightState.value === next) return
  highlightState.value = next
  redraw()
  emit('update:highlightKey', next)
}

const displayPoints = computed(() => {
  if (props.filterCluster == null) return points.value
  return points.value.filter(p => String(p.cluster) === String(props.filterCluster))
})
let fetchId = 0
let logicalW = 0
let logicalH = 0
// Mutable render state for zoom handler closure (avoids stale data after cluster change)
let _renderCtx = null
let _renderData = []
let _renderXScale = null
let _renderYScale = null

function preprocessData(data) {
  const { umap, clusters, celltypes } = data
  if (!umap?.UMAP_1 || !umap?.UMAP_2) return []
  const len = umap.UMAP_1.length
  if (umap.UMAP_2.length !== len) return []
  return umap.UMAP_1.map((_, i) => ({
    UMAP_1: umap.UMAP_1[i],
    UMAP_2: umap.UMAP_2[i],
    cluster: clusters?.[i] ?? '',
    celltype: celltypes?.[i] ?? '',
  }))
}

function renderWithTransform(ctx, data, transform, xScale, yScale) {
  if (!ctx || !xScale || !yScale) return
  if (!data || data.length === 0) {
    ctx.clearRect(0, 0, logicalW, logicalH)
    return
  }
  ctx.clearRect(0, 0, logicalW, logicalH)
  ctx.save()
  ctx.translate(transform.x, transform.y)
  ctx.scale(transform.k, transform.k)

  data.forEach(d => {
    const key = props.colorBy === 'cluster' ? d.cluster : d.celltype
    const isHighlighted = !highlightState.value || key === highlightState.value
    ctx.globalAlpha = isHighlighted ? 0.8 : 0.15
    const cx = xScale(d.UMAP_1)
    const cy = yScale(d.UMAP_2)
    ctx.beginPath()
    ctx.arc(cx, cy, POINT_RADIUS, 0, Math.PI * 2)
    ctx.fillStyle = getColor(key)
    ctx.fill()
  })

  ctx.globalAlpha = 1
  ctx.restore()
  if (props.showLegend) {
    drawLegend(ctx, data, logicalW, logicalH)
  }
}

function drawLegend(ctx, data, width, height) {
  const celltypes = [...new Set(data.map(d => d.celltype).filter(Boolean))]
  if (celltypes.length === 0) {
    legendRect = null
    return
  }

  const maxItems = 10
  const displayTypes = celltypes.slice(0, maxItems)
  const overflow = celltypes.length - maxItems
  const totalRows = displayTypes.length + (overflow > 0 ? 1 : 0)
  const legendH = totalRows * 20 + 10
  ctx.font = 'bold 11px sans-serif'
  let legendW = 150
  if (displayTypes.length > 0) {
    let maxTextW = 0
    displayTypes.forEach(ct => {
      const tw = ctx.measureText(ct).width
      if (tw > maxTextW) maxTextW = tw
    })
    const celltypeWidth = 22 + maxTextW + 10
    let overflowWidth = 0
    if (overflow > 0) {
      ctx.font = '11px sans-serif'
      overflowWidth = 10 + ctx.measureText(`+${overflow} more...`).width + 10
    }
    legendW = Math.max(legendW, celltypeWidth, overflowWidth)
  }
  const baseX = Math.max(10, width - legendW - 10)
  const baseY = Math.max(10, height - 20 - legendH)
  const legendX = Math.min(Math.max(0, baseX + legendOffset.x), Math.max(0, width - legendW))
  const legendY = Math.min(Math.max(0, baseY + legendOffset.y), Math.max(0, height - legendH))

  legendRect = { x: legendX, y: legendY, w: legendW, h: legendH }
  legendOffset = { x: legendX - baseX, y: legendY - baseY }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.fillRect(legendX, legendY, legendW, legendH)
  ctx.strokeStyle = '#CBD5E0'
  ctx.lineWidth = 1
  ctx.strokeRect(legendX, legendY, legendW, legendH)

  legendItems.length = 0
  displayTypes.forEach((ct, i) => {
    const y = legendY + 8 + i * 20
    const isHl = highlightState.value === ct
    if (isHl) {
      ctx.strokeStyle = getColor(ct)
      ctx.lineWidth = 2
      ctx.strokeRect(legendX + 2, y - 4, legendW - 4, 18)
    }
    ctx.fillStyle = getColor(ct)
    ctx.beginPath()
    ctx.arc(legendX + 10, y + 4, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#0F172A'
    ctx.font = isHl ? 'bold 11px sans-serif' : '11px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(ct, legendX + 22, y + 8)
    legendItems.push({ celltype: ct, x: legendX, y, w: legendW, h: 20 })
  })

  if (overflow > 0) {
    const y = legendY + 8 + maxItems * 20
    ctx.fillStyle = '#475569'
    ctx.font = '11px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(`+${overflow} more...`, legendX + 10, y + 8)
  }
}

// Map a mouse/touch event to canvas-local logical coordinates.
function getCanvasPoint(event) {
  const canvas = canvasRef.value
  if (!canvas) return null
  const r = canvas.getBoundingClientRect()
  const src = event.touches?.[0] || event.changedTouches?.[0] || event
  return { x: src.clientX - r.left, y: src.clientY - r.top }
}

function insideRect(x, y, rect) {
  return rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h
}

// Repaint with the current transform/data (used after legend drag & highlight changes).
function redraw() {
  if (!_renderCtx || _renderData.length === 0) return
  renderWithTransform(_renderCtx, _renderData, currentTransform, _renderXScale, _renderYScale)
}

// ── Legend drag (hoisted to setup scope so listeners are stable & cleanable) ──
// mousedown/touchstart on the legend box starts a drag that moves the whole
// legend. The zoom .filter() already prevents pan/zoom from starting here.
let legendDragStart = null  // {mx, my, ox, oy}

function onLegendDragMove(e) {
  if (!draggingLegend || !legendDragStart) return
  if (e.cancelable) e.preventDefault()  // stop page scroll/zoom during touch drag
  const p = getCanvasPoint(e)
  if (!p) return
  const dx = p.x - legendDragStart.mx
  const dy = p.y - legendDragStart.my
  if (Math.abs(dx) > 3 || Math.abs(dy) > 3) legendDragMoved = true
  legendOffset = { x: legendDragStart.ox + dx, y: legendDragStart.oy + dy }
  redraw()  // drawLegend re-clamps the offset against canvas bounds
}

function detachLegendDragListeners() {
  document.removeEventListener('mousemove', onLegendDragMove)
  document.removeEventListener('mouseup', onLegendDragEnd)
  document.removeEventListener('touchmove', onLegendDragMove)
  document.removeEventListener('touchend', onLegendDragEnd)
  document.removeEventListener('touchcancel', onLegendDragEnd)
}

function onLegendDragEnd() {
  if (!draggingLegend) return
  draggingLegend = false
  if (legendDragMoved) suppressClick = true  // swallow trailing click
  detachLegendDragListeners()
}

function onLegendDragStart(event) {
  const p = getCanvasPoint(event)
  if (!p) return
  const touch = event.touches?.[0] || event.changedTouches?.[0]
  // Any touch (legend or plot) marks the trailing click as touch-originated,
  // so the click handler applies the expanded ≥44px legend-row hit area only
  // for touch taps (never for mouse clicks).
  if (touch) {
    pendingTouchTap = true
    if (event.touches && event.touches.length > 1) {
      // Two-finger pinch: never treat it as a tap.
      cancelPendingTap()
      pendingTouchTap = false
    }
  }
  if (insideRect(p.x, p.y, legendRect)) {
    draggingLegend = true
    legendDragMoved = false
    legendDragStart = { mx: p.x, my: p.y, ox: legendOffset.x, oy: legendOffset.y }
    document.addEventListener('mousemove', onLegendDragMove)
    document.addEventListener('mouseup', onLegendDragEnd)
    document.addEventListener('touchmove', onLegendDragMove, { passive: false })
    document.addEventListener('touchend', onLegendDragEnd)
    document.addEventListener('touchcancel', onLegendDragEnd)
    return
  }
  // Mouse down on the plot keeps its old behavior (no tooltip on mousedown).
  if (!touch) return
  // A tap landing in the expanded ≥44px legend-row band (outside the legend
  // box) is a legend interaction: let the trailing click toggle the highlight,
  // don't show a point tooltip on top of it.
  if (findLegendRowAt(p.x, p.y, true)) return
  scheduleTap(event)
}

// Story 24.0 hub (AC3): tap → show tooltip at the tapped data point (reuses
// quadtree.find + the shared createNodeTooltip controller); tap on blank area
// hides it. Uses the touch coordinates for positioning (pageX/pageY).
// Accepts a plain {clientX, clientY, pageX, pageY} snapshot so a debounced
// call never reads a stale/live TouchEvent.
function handleTap(snapshot) {
  const canvas = canvasRef.value
  if (!canvas || !quadtree || displayPoints.value.length === 0) return
  const p = getCanvasPoint(snapshot)
  if (!p) return
  const invX = (p.x - currentTransform.x) / currentTransform.k
  const invY = (p.y - currentTransform.y) / currentTransform.k
  const nearest = quadtree.find(invX, invY, 5 / currentTransform.k)
  const touch = snapshot.touches?.[0] || snapshot.changedTouches?.[0] || snapshot
  if (nearest) {
    const key = `${nearest.cluster}|${nearest.celltype}`
    const html = `Cluster: ${escapeHtml(nearest.cluster)}, Cell Type: ${escapeHtml(nearest.celltype)}`
    tooltip.show({ pageX: touch.pageX, pageY: touch.pageY }, html)
    tooltipVisible = true
    lastHoverKey = key
  } else {
    tooltip.hide()
    tooltipVisible = false
    lastHoverKey = null
  }
}

// A pinch begins with a single finger, so a tap tooltip must be debounced —
// if a second finger lands within TAP_TOOLTIP_DELAY the timer is cancelled
// and no tooltip flashes. Snapshot the touch coordinates so the delayed call
// does not depend on the (potentially expired) TouchEvent.
let pendingTapTimer = null
let pendingTapPoint = null

function cancelPendingTap() {
  if (pendingTapTimer !== null) {
    clearTimeout(pendingTapTimer)
    pendingTapTimer = null
  }
  pendingTapPoint = null
}

function scheduleTap(event) {
  cancelPendingTap()
  const touch = event.touches?.[0] || event.changedTouches?.[0]
  if (!touch) return
  pendingTapPoint = {
    clientX: touch.clientX,
    clientY: touch.clientY,
    pageX: touch.pageX,
    pageY: touch.pageY,
  }
  pendingTapTimer = setTimeout(() => {
    pendingTapTimer = null
    handleTap(pendingTapPoint)
    pendingTapPoint = null
  }, TAP_TOOLTIP_DELAY)
}

// Story 24.0 hub (AC3): legend row hit-test. Rows are drawn 20px tall; on
// touch, expand the hit band to ≥44px (WCAG 2.5.5) so each row is an adequate
// tap target without changing the drawn legend.
function findLegendRowAt(x, y, expanded) {
  const pad = expanded ? 12 : 0
  return legendItems.find(item =>
    x >= item.x && x <= item.x + item.w &&
    y >= item.y - pad && y <= item.y + item.h + pad
  )
}

function render() {
  const canvas = canvasRef.value
  if (!canvas || displayPoints.value.length === 0) return

  const rect = containerRef.value.getBoundingClientRect()
  if (rect.width === 0 || rect.height === 0) return

  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(rect.width * dpr)
  canvas.height = Math.round(rect.height * dpr)
  canvas.style.width = rect.width + 'px'
  canvas.style.height = rect.height + 'px'

  const ctx = canvas.getContext('2d')
  ctx.scale(dpr, dpr)

  const data = displayPoints.value
  logicalW = rect.width
  logicalH = rect.height

  // Compute scales. When globalExtent is provided (ReportPage mode), use the
  // shared extent + square constraint so this canvas pixel-aligns with the
  // other canvases on the page. Otherwise fall back to per-data mean-centering
  // (LabDashboard, where each canvas is self-contained).
  let xScale, yScale
  if (props.globalExtent && Array.isArray(props.globalExtent.xDomain) && Array.isArray(props.globalExtent.yDomain)) {
    const [xMin, xMax] = props.globalExtent.xDomain
    const [yMin, yMax] = props.globalExtent.yDomain
    const xLen = xMax - xMin || 1
    const yLen = yMax - yMin || 1
    // Square constraint: longest axis sets the side length so x and y share
    // the same "data units per pixel" ratio across all canvases.
    const sideLen = Math.max(xLen, yLen) * CENTERING_MARGIN
    const xCenter = (xMin + xMax) / 2
    const yCenter = (yMin + yMax) / 2
    xScale = scaleLinear()
      .domain([xCenter - sideLen / 2, xCenter + sideLen / 2])
      .range([30, logicalW - 30])
    yScale = scaleLinear()
      .domain([yCenter - sideLen / 2, yCenter + sideLen / 2])
      .range([logicalH - 30, 30])
  } else {
    // Centre the visual centre-of-mass (mean), not the bounding-box centre,
    // so the densest region sits at canvas centre.  Apply a 20 % zoom-out
    // margin so points don't crowd the edges.
    const meanX = mean(data, d => d.UMAP_1) ?? 0
    const meanY = mean(data, d => d.UMAP_2) ?? 0
    const xSpread = max(data, d => Math.abs(d.UMAP_1 - meanX)) * CENTERING_MARGIN || 1
    const ySpread = max(data, d => Math.abs(d.UMAP_2 - meanY)) * CENTERING_MARGIN || 1
    xScale = scaleLinear().domain([meanX - xSpread, meanX + xSpread]).range([30, logicalW - 30])
    yScale = scaleLinear().domain([meanY - ySpread, meanY + ySpread]).range([logicalH - 30, 30])
  }

  // Center the data mean (center of gravity) at canvas center to mitigate
  // outlier influence. Applies on first render and whenever the view is still
  // at the last-applied home transform (e.g. after a reset then a re-layout),
  // so the centroid stays centered across resizes until the user pans/zooms.
  const home = computeHomeTransform(xScale, yScale, data, logicalW, logicalH)
  const atHome = homeTransform === null
    ? currentTransform === zoomIdentity
    : (currentTransform.x === homeTransform.x && currentTransform.y === homeTransform.y && currentTransform.k === homeTransform.k)
  if (atHome) {
    currentTransform = home
  }
  homeTransform = home

  // Update mutable render state so the zoom handler always uses current data/scales
  _renderCtx = ctx
  _renderData = data
  _renderXScale = xScale
  _renderYScale = yScale

  quadtree = d3Quadtree()
    .x(d => xScale(d.UMAP_1))
    .y(d => yScale(d.UMAP_2))
    .addAll(data)

  if (!zoomBehavior) {
      zoomBehavior = zoom()
        .scaleExtent([0.2, 10])
        // Block zoom/pan gestures that START on the legend so the legend's
        // own drag handler can take over. Wheel-zoom stays allowed everywhere.
        .filter((event) => {
          if ((event.ctrlKey && event.type !== 'wheel') || event.button) return false
          // Single-finger scroll / two-finger pinch split: with
          // `touch-action: pan-y` the browser claims single-finger drags for
          // native page scroll, so d3 zoom must only claim multi-touch
          // (pinch) gestures on touch. Mouse drags keep their old behaviour.
          if (event.type === 'touchstart' && (!event.touches || event.touches.length < 2)) return false
          if (legendRect && (event.type === 'mousedown' || event.type === 'touchstart')) {
            const p = getCanvasPoint(event)
            if (p && insideRect(p.x, p.y, legendRect)) return false
          }
          return true
        })
        .on('start', () => { zoomMoved = false })
        .on('zoom', (event) => {
          zoomMoved = true
          // Story 24.0 hub (AC3): once the gesture actually pans/zooms, drop
          // the tap tooltip — the pointed-at data point is moving away.
          cancelPendingTap()
          tooltip.hide()
          tooltipVisible = false
          currentTransform = event.transform
          renderWithTransform(_renderCtx, _renderData, currentTransform, _renderXScale, _renderYScale)
        })
        .on('end', (event) => {
          // Only a real drag-pan is followed by a click that must be swallowed.
          // Wheel zoom fires no trailing click, so arming suppressClick there
          // would eat the user's NEXT genuine click. Restrict to pointer drags.
          const t = event.sourceEvent?.type
          if (zoomMoved && (t === 'mousemove' || t === 'touchmove')) suppressClick = true
        })
      select(canvas).call(zoomBehavior)
      // Replace native double-click-to-zoom with a view reset.
      select(canvas).on('dblclick.zoom', null)
    }
    // Free panning: no translateExtent — outliers can be panned away from.

    // Throttled mousemove handler for hover tooltip
    const handleMouseMove = (event) => {
      if (draggingLegend) { tooltip.hide(); tooltipVisible = false; return }  // suppress tooltip while dragging the legend
      if (!quadtree || displayPoints.value.length === 0) {
        tooltip.hide()
        tooltipVisible = false
        return
      }
      const rect_ = canvas.getBoundingClientRect()
      const mouseX = event.clientX - rect_.left
      const mouseY = event.clientY - rect_.top

      // Don't show point tooltip when hovering over the legend box.
      if (insideRect(mouseX, mouseY, legendRect)) {
        tooltip.hide()
        tooltipVisible = false
        return
      }

      const invX = (mouseX - currentTransform.x) / currentTransform.k
      const invY = (mouseY - currentTransform.y) / currentTransform.k

      const nearest = quadtree.find(invX, invY, 5 / currentTransform.k)
      if (nearest) {
        // Refresh tooltip content whenever the hovered point changes. Previously
        // only move() was called once the tooltip was visible, so dense (small)
        // UMAPs with no empty gaps kept stale info from the first hovered point.
        const key = `${nearest.cluster}|${nearest.celltype}`
        const html = `Cluster: ${escapeHtml(nearest.cluster)}, Cell Type: ${escapeHtml(nearest.celltype)}`
        if (tooltipVisible && key === lastHoverKey) tooltip.move(event)
        else { tooltip.show(event, html); tooltipVisible = true; lastHoverKey = key }
      } else {
        tooltip.hide()
        tooltipVisible = false
        lastHoverKey = null
      }
    }
    canvas.onmousemove = throttle(handleMouseMove, 30)

    canvas.onmouseleave = () => {
      tooltip.hide()
      tooltipVisible = false
    }

    // Legend drag start — hoisted handler keeps document listeners cleanable.
    canvas.onmousedown = onLegendDragStart
    canvas.ontouchstart = onLegendDragStart
    // Native scroll takeover (single-finger drag, touch-action: pan-y) fires a
    // touchcancel — drop any pending tap tooltip so it never pops on a point
    // that scrolled away under the finger.
    canvas.ontouchcancel = () => {
      cancelPendingTap()
      tooltip.hide()
      tooltipVisible = false
      lastHoverKey = null
    }

    // Canvas click for legend item highlight toggle
    canvas.onclick = (event) => {
      if (suppressClick) { suppressClick = false; return }  // ignore click after a drag/pan
      const rect_ = canvas.getBoundingClientRect()
      const mouseX = event.clientX - rect_.left
      const mouseY = event.clientY - rect_.top
      // Story 24.0 hub (AC3): a tap fires a trailing click — use the expanded
      // ≥44px touch hit area only when the click was preceded by a touch
      // gesture (consumed flag), never for a plain mouse click.
      const isTouchClick = pendingTouchTap
      pendingTouchTap = false
      const clickedItem = findLegendRowAt(mouseX, mouseY, isTouchClick)
      if (clickedItem) {
        // Toggle: if already highlighted, clear; otherwise highlight it
        setHighlightKey(highlightState.value === clickedItem.celltype ? null : clickedItem.celltype)
      } else if (insideRect(mouseX, mouseY, legendRect)) {
        // Click on legend background (not a row) — keep current highlight, do nothing
        return
      } else {
        // Click on blank plot area clears highlight
        setHighlightKey(null)
      }
    }

    // Double-click anywhere resets zoom/pan to the initial fit.
    canvas.ondblclick = () => { resetView() }

    renderWithTransform(ctx, data, currentTransform, xScale, yScale)
    renderMinimap()
}

function renderMinimap() {
  const canvas = minimapCanvasRef.value
  if (!canvas || points.value.length === 0) return

  const cssWidth = 140
  const cssHeight = 90
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(cssWidth * dpr)
  canvas.height = Math.round(cssHeight * dpr)
  canvas.style.width = cssWidth + 'px'
  canvas.style.height = cssHeight + 'px'

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(dpr, dpr)

  ctx.clearRect(0, 0, cssWidth, cssHeight)

  // White translucent background so minimap stands out against the UMAP canvas
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.fillRect(0, 0, cssWidth, cssHeight)

  const allPoints = points.value
  const selectedCluster = props.filterCluster
  const xExtent = extent(allPoints, p => p.UMAP_1)
  const yExtent = extent(allPoints, p => p.UMAP_2)
  const pad = 6
  const xScale = scaleLinear().domain(xExtent).range([pad, cssWidth - pad])
  const yScale = scaleLinear().domain(yExtent).range([cssHeight - pad, pad])
  const clusterHighlighted = selectedCluster != null

  // Pass 1: all points in muted gray
  allPoints.forEach(p => {
    ctx.beginPath()
    ctx.arc(xScale(p.UMAP_1), yScale(p.UMAP_2), 1.5, 0, Math.PI * 2)
    ctx.fillStyle = clusterHighlighted && String(p.cluster) === String(selectedCluster)
      ? 'rgba(160,160,160,0.25)'
      : 'rgba(180,180,180,0.35)'
    ctx.fill()
  })

  // Pass 2: selected cluster points in color
  if (clusterHighlighted) {
    allPoints.forEach(p => {
      if (String(p.cluster) !== String(selectedCluster)) return
      ctx.beginPath()
      ctx.arc(xScale(p.UMAP_1), yScale(p.UMAP_2), 2, 0, Math.PI * 2)
      ctx.fillStyle = getColor(p.celltype)
      ctx.globalAlpha = 0.85
      ctx.fill()
    })
    ctx.globalAlpha = 1
  }
}

function fetchData(taskId) {
  if (!taskId) {
    points.value = []
    error.value = null
    return
  }
  const id = ++fetchId
  loading.value = true
  error.value = null

  apiClient.get(`/api/tasks/${taskId}/result/umap`)
    .then(res => {
      if (id !== fetchId) return
      const processed = preprocessData(res.data)
      points.value = processed
      nextTick(render)
    })
    .catch(() => {
      if (id !== fetchId) return
      error.value = t('umap.loadFailed')
      points.value = []
    })
    .finally(() => {
      if (id !== fetchId) return
      loading.value = false
    })
}

function exportPNG() {
  const canvas = canvasRef.value
  if (!canvas) return null
  const link = document.createElement('a')
  link.download = `umap-${props.taskId || 'export'}.png`
  link.href = canvas.toDataURL('image/png')
  link.click()
  return canvas.toDataURL('image/png')
}

defineExpose({ exportPNG, exportSVG, resetView })

// ── Story 18.B1: SVG export (no side effects) ──

// Generate an SVG legend matching the Canvas drawLegend() algorithm.
// Returns SVG markup as a string fragment (no wrapping <g> — caller places it).
function generateLegendSVG(data, width, height) {
  const celltypes = [...new Set(data.map(d => d.celltype).filter(Boolean))]
  if (celltypes.length === 0) return ''

  const maxItems = 10
  const displayTypes = celltypes.slice(0, maxItems)
  const overflow = celltypes.length - maxItems
  const totalRows = displayTypes.length + (overflow > 0 ? 1 : 0)
  const legendH = totalRows * 20 + 10
  let legendW = 150
  if (displayTypes.length > 0) {
    // Approximate text width (11px sans-serif ≈ 6.5px per char average)
    const charWidth = 6.5
    let maxTextW = 0
    displayTypes.forEach(ct => {
      const tw = ct.length * charWidth
      if (tw > maxTextW) maxTextW = tw
    })
    const celltypeWidth = 22 + maxTextW + 10
    let overflowWidth = 0
    if (overflow > 0) {
      overflowWidth = 10 + (`+${overflow} more...`.length * charWidth) + 10
    }
    legendW = Math.max(legendW, celltypeWidth, overflowWidth)
  }
  // Clamp legend width so it doesn't exceed the SVG viewBox
  legendW = Math.min(legendW, Math.max(150, width - 20))
  const baseX = Math.max(10, width - legendW - 10)
  const baseY = Math.max(10, height - 20 - legendH)
  const legendX = Math.min(Math.max(0, baseX + legendOffset.x), Math.max(0, width - legendW))
  const legendY = Math.min(Math.max(0, baseY + legendOffset.y), Math.max(0, height - legendH))

  let svg = ''
  // Background rect
  svg += `<rect x="${legendX}" y="${legendY}" width="${legendW}" height="${legendH}" fill="rgba(255,255,255,0.85)" stroke="#CBD5E0" stroke-width="1" />`

  displayTypes.forEach((ct, i) => {
    const y = legendY + 8 + i * 20
    const isHl = highlightState.value === ct
    if (isHl) {
      const color = getColor(ct)
      svg += `<rect x="${legendX + 2}" y="${y - 4}" width="${legendW - 4}" height="18" fill="none" stroke="${color}" stroke-width="2" />`
    }
    const color = getColor(ct)
    svg += `<circle cx="${legendX + 10}" cy="${y + 4}" r="5" fill="${color}" />`
    svg += `<text x="${legendX + 22}" y="${y + 8}" fill="#0F172A" font-size="11" font-family="sans-serif" font-weight="${isHl ? 'bold' : 'normal'}" alignment-baseline="middle">${escapeXml(ct)}</text>`
  })

  if (overflow > 0) {
    const y = legendY + 8 + maxItems * 20
    svg += `<text x="${legendX + 10}" y="${y + 8}" fill="#475569" font-size="11" font-family="sans-serif" alignment-baseline="middle">+${overflow} more...</text>`
  }

  return svg
}

// Minimal XML escaping for SVG text content
function escapeXml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

/** Export the current UMAP view as an SVG string.
 *  Pure function — reads displayPoints, scales, and highlight state only.
 *  Does NOT read or mutate Canvas DOM (canvasRef.value).
 *  When no render has occurred yet (scales null), computes fallback scales
 *  from the current data so SVG export works before the first paint.
 *  @returns {string} SVG markup string
 */
function exportSVG() {
  const data = displayPoints.value
  if (!data || data.length === 0) {
    return '<svg xmlns="http://www.w3.org/2000/svg"></svg>'  // empty SVG
  }

  // Compute scales — use existing render state if available, otherwise fallback
  let xScale, yScale
  if (_renderXScale && _renderYScale) {
    xScale = _renderXScale
    yScale = _renderYScale
  } else {
    // Fallback: compute from data (same algorithm as render())
    const meanX = mean(data, d => d.UMAP_1) ?? 0
    const meanY = mean(data, d => d.UMAP_2) ?? 0
    const w = logicalW || 600
    const h = logicalH || 400
    const xSpread = max(data, d => Math.abs(d.UMAP_1 - meanX)) * CENTERING_MARGIN || 1
    const ySpread = max(data, d => Math.abs(d.UMAP_2 - meanY)) * CENTERING_MARGIN || 1
    xScale = scaleLinear().domain([meanX - xSpread, meanX + xSpread]).range([30, w - 30])
    yScale = scaleLinear().domain([meanY - ySpread, meanY + ySpread]).range([h - 30, 30])
  }

  const w = logicalW || 600
  const h = logicalH || 400

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`

  // Background
  svg += `<rect width="${w}" height="${h}" fill="#fff" />`

  // Scatter points — guard against NaN/undefined coordinates
  data.forEach(d => {
    const umap1 = +d.UMAP_1
    const umap2 = +d.UMAP_2
    if (!isFinite(umap1) || !isFinite(umap2)) return  // skip invalid coords
    const key = props.colorBy === 'cluster' ? d.cluster : d.celltype
    const isHighlighted = !highlightState.value || key === highlightState.value
    const cx = xScale(umap1)
    const cy = yScale(umap2)
    const opacity = isHighlighted ? 0.8 : 0.15
    svg += `<circle cx="${cx}" cy="${cy}" r="${POINT_RADIUS}" fill="${getColor(key)}" opacity="${opacity}" />`
  })

  // Legend (when showLegend is true)
  if (props.showLegend) {
    const legendSvg = generateLegendSVG(data, w, h)
    if (legendSvg) {
      svg += `<g id="umap-svg-legend">${legendSvg}</g>`
    }
  }

  svg += '</svg>'
  return svg
}

function cleanup() {
  points.value = []
  highlightState.value = null
  legendItems.length = 0
  legendOffset = { x: 0, y: 0 }
  legendRect = null
  draggingLegend = false
  legendDragMoved = false
  suppressClick = false
  cancelPendingTap()
  pendingTouchTap = false
  tooltip.hide()
  tooltipVisible = false
  detachLegendDragListeners()  // drop any document listeners left by an active drag
  quadtree = null
  currentTransform = zoomIdentity
  homeTransform = null
  const canvas = canvasRef.value
  if (canvas) {
    if (zoomBehavior) select(canvas).on('.zoom', null)
    canvas.onmousemove = null
    canvas.onmouseleave = null
    canvas.onclick = null
    canvas.onmousedown = null
    canvas.ontouchstart = null
    canvas.ondblclick = null
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }
  zoomBehavior = null
  // Also clear minimap canvas
  const mini = minimapCanvasRef.value
  if (mini) {
    const mctx = mini.getContext('2d')
    if (mctx) mctx.clearRect(0, 0, mini.width, mini.height)
  }
}

function clearCanvas() {
  const canvas = canvasRef.value
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.restore()
}

function resetZoom() {
  const canvas = canvasRef.value
  if (!zoomBehavior || !canvas) return
  _renderData = []
  _renderXScale = null
  _renderYScale = null
  _renderCtx = null
  const sel = select(canvas)
  sel.on('.zoom', null)
  sel.call(zoomBehavior.transform, zoomIdentity)
  sel.call(zoomBehavior)
}

// Home transform: data centroid (mean) at view center, zoom factor 1. When
// scales are null/unready (pre-render), falls back to identity.
function computeHomeTransform(xs, ys, data, w, h) {
  let t = zoomIdentity
  if (data && data.length > 0 && xs && ys && w > 0 && h > 0) {
    const meanX = mean(data, d => d.UMAP_1)
    const meanY = mean(data, d => d.UMAP_2)
    if (isFinite(meanX) && isFinite(meanY)) {
      const cx = xs(meanX)
      const cy = ys(meanY)
      t = zoomIdentity.translate(w / 2 - cx, h / 2 - cy)
    }
  }
  return t
}

// Reset view to center-of-gravity + zoom 1 (k=1), WITHOUT discarding render
// state, then repaint. Used by the reset button and the double-click handler.
// In globalExtent (ReportPage) mode the scale domain is the shared global
// extent, so plain identity would center the extent center — not the data
// centroid. Compute the translate that puts the current data mean at the
// view center so the reset is unambiguous across all modes.
function resetView() {
  const canvas = canvasRef.value
  if (!zoomBehavior || !canvas) return
  const t = computeHomeTransform(_renderXScale, _renderYScale, displayPoints.value, logicalW, logicalH)
  currentTransform = t
  homeTransform = t
  select(canvas).call(zoomBehavior.transform, t)
  redraw()
}

function cancelPendingRender() {
  if (renderRaf) {
    cancelAnimationFrame(renderRaf)
    renderRaf = 0
  }
}

let renderRaf = 0

// Controlled mode: parent (ResultPage) drives highlight via the `highlightKey` prop.
// Sync incoming value into internal state and repaint. No emit here (would loop).
// immediate: the canvas is unmounted on view switch (v-if) and remounted later —
// without immediate, a highlight set while away would be lost on remount.
watch(() => props.highlightKey, (val) => {
  const next = val || null
  if (highlightState.value === next) return
  highlightState.value = next
  redraw()
}, { immediate: true })

watch(() => props.taskId, (newId, oldId) => {
  if (newId !== oldId) {
    cancelPendingRender()
    cleanup()
  }
  if (newId) {
    if (props.umapData && props.umapData.length > 0) {
      points.value = props.umapData
      nextTick(render)
    } else if (!props.umapData || props.umapData.length === 0) {
      fetchData(newId)
    }
  }
}, { immediate: true })

// Re-render when the shared globalExtent prop changes — scale computation
// depends on it, so a new extent must rebuild xScale/yScale on the next paint.
watch(() => props.globalExtent, () => {
  if (displayPoints.value.length > 0) {
    cancelPendingRender()
    renderRaf = requestAnimationFrame(() => {
      renderRaf = 0
      render()
    })
  }
})

watch(() => props.filterCluster, () => {
  if (highlightState.value !== null) {
    highlightState.value = null
    emit('update:highlightKey', null)  // keep parent (controlled mode) in sync
  }
  fetchId++
  currentTransform = zoomIdentity
  homeTransform = null  // fresh cluster → re-center to the new data's centroid
  legendOffset = { x: 0, y: 0 }  // reset legend position on cluster change
  legendRect = null  // invalidate stale bounds until the next paint re-records them
  onLegendDragEnd()  // abort any in-progress legend drag (detaches document listeners)

  clearCanvas()
  resetZoom()

  cancelPendingRender()
  renderRaf = requestAnimationFrame(() => {
    renderRaf = 0
    if (displayPoints.value.length > 0) render()
  })
})

onMounted(() => {
  debouncedRender = debounce(() => {
    if (displayPoints.value.length > 0) nextTick(render)
  }, 150)
  resizeObserver = new ResizeObserver(debouncedRender)
  if (containerRef.value) resizeObserver.observe(containerRef.value)
})

onUnmounted(() => {
  cancelPendingRender()
  cleanup()
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  tooltip.remove()
})
</script>

<style scoped>
.umap-canvas-container {
  width: 100%;
  height: 100%;
  position: relative;
  z-index: 2;
  min-height: 300px;
}

.umap-canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
  background: var(--color-surface);
  /* Mobile scroll decision (24.0 review deferred): single-finger scroll /
     two-finger pinch split. `pan-y` lets the browser claim single-finger
     vertical drags for native page scroll — a full-viewport canvas never
     blocks page scrolling. Pinch is NOT in the permitted set, so the browser
     keeps delivering touch events to d3 zoom (see the filter's multitouch
     guard). Desktop wheel / mouse drag zoom unaffected. */
  touch-action: pan-y;
}

.umap-minimap {
  position: absolute;
  left: 8px;
  bottom: 8px;
  width: 140px;
  height: 90px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  pointer-events: none;
  z-index: 10;
  box-shadow: var(--shadow-sm);
}

/* Floating "reset view" control — re-centers the data centroid and resets the
   zoom factor to 1. Sibling of the canvas (never inside it), so clicks don't
   leak into the canvas drag/zoom handlers. */
.umap-reset-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 30;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid var(--color-border, #e5e7eb);
  box-shadow: var(--shadow-sm);
}

.umap-canvas:active {
  cursor: grabbing;
}

.umap-state {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 300px;
  padding: 40px;
}

/* Very narrow viewports (<~332px, e.g. Galaxy Fold): `.umap-square` sizes the
   container by aspect-ratio 1:1, and a 300px floor would force the canvas
   taller than the square and get cropped by its overflow:hidden. Drop the
   desktop fallback floor on mobile where aspect-ratio already guarantees a
   height. */
@media (max-width: 767px) {
  .umap-canvas-container,
  .umap-state {
    min-height: 0;
  }
}

.umap-error {
  color: var(--color-danger);
}
</style>
