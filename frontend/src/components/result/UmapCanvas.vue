<template>
  <div class="umap-canvas-container" ref="containerRef" data-testid="umap-canvas">
    <div v-if="loading" class="umap-state" data-testid="umap-loading">
      <el-skeleton :rows="6" animated />
    </div>
    <div v-else-if="error" class="umap-state umap-error">
      <el-empty :description="error" />
    </div>
    <div v-else-if="displayPoints.length === 0 && props.filterCluster" class="umap-state" data-testid="umap-empty-filter">
      <el-empty description="该 cluster 无 UMAP 数据" />
    </div>
    <div v-else-if="points.length === 0" class="umap-state">
      <el-empty description="暂无UMAP数据" />
    </div>
    <canvas
      v-show="!loading && !error && displayPoints.length > 0"
      ref="canvasRef"
      class="umap-canvas"
    />
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import * as d3 from 'd3'
import axios from 'axios'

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
})

const emit = defineEmits(['export'])

const containerRef = ref(null)
const canvasRef = ref(null)
const points = ref([])
const loading = ref(false)
const error = ref(null)

let currentTransform = d3.zoomIdentity
let zoomBehavior = null
let quadtree = null
let resizeObserver = null

const colorScale = d3.scaleOrdinal(d3.schemeCategory10)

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

function renderWithTransform(ctx, data, transform, xScale, yScale, color) {
  ctx.clearRect(0, 0, logicalW, logicalH)
  ctx.save()
  ctx.translate(transform.x, transform.y)
  ctx.scale(transform.k, transform.k)
  ctx.globalAlpha = 0.6

  data.forEach(d => {
    const cx = xScale(d.UMAP_1)
    const cy = yScale(d.UMAP_2)
    ctx.beginPath()
    ctx.arc(cx, cy, 2, 0, Math.PI * 2)
    ctx.fillStyle = color(d.celltype || d.cluster)
    ctx.fill()
  })

  ctx.globalAlpha = 1
  ctx.restore()
  drawLegend(ctx, data, color, logicalW, logicalH)
}

function drawLegend(ctx, data, color, width, height) {
  const celltypes = [...new Set(data.map(d => d.celltype).filter(Boolean))]
  if (celltypes.length === 0) return

  const maxItems = 10
  const displayTypes = celltypes.slice(0, maxItems)
  const overflow = celltypes.length - maxItems
  const totalRows = displayTypes.length + (overflow > 0 ? 1 : 0)
  const legendH = totalRows * 20 + 10
  const legendX = width - 160
  const legendY = Math.max(10, height - 20 - legendH)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
  ctx.fillRect(legendX, legendY, 150, legendH)
  ctx.strokeStyle = '#CBD5E0'
  ctx.lineWidth = 1
  ctx.strokeRect(legendX, legendY, 150, legendH)

  displayTypes.forEach((ct, i) => {
    const y = legendY + 8 + i * 20
    ctx.fillStyle = color(ct)
    ctx.beginPath()
    ctx.arc(legendX + 10, y + 4, 5, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#333'
    ctx.font = '11px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(ct.length > 12 ? ct.substring(0, 12) + '…' : ct, legendX + 22, y + 8)
  })

  if (overflow > 0) {
    const y = legendY + 8 + maxItems * 20
    ctx.fillStyle = '#666'
    ctx.font = '11px sans-serif'
    ctx.textAlign = 'left'
    ctx.fillText(`+${overflow} more...`, legendX + 10, y + 8)
  }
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

  const xExtent = d3.extent(data, d => d.UMAP_1)
  const yExtent = d3.extent(data, d => d.UMAP_2)
  const xScale = d3.scaleLinear().domain(xExtent).range([30, logicalW - 30])
  const yScale = d3.scaleLinear().domain(yExtent).range([logicalH - 30, 30])

  // Update mutable render state so the zoom handler always uses current data/scales
  _renderCtx = ctx
  _renderData = data
  _renderXScale = xScale
  _renderYScale = yScale

  quadtree = d3.quadtree()
    .x(d => xScale(d.UMAP_1))
    .y(d => yScale(d.UMAP_2))
    .addAll(data)

  if (!zoomBehavior) {
    zoomBehavior = d3.zoom()
      .scaleExtent([1, 10])
      .on('zoom', (event) => {
        currentTransform = event.transform
        renderWithTransform(_renderCtx, _renderData, currentTransform, _renderXScale, _renderYScale, colorScale)
      })
    d3.select(canvas).call(zoomBehavior)
  }
  zoomBehavior.translateExtent([[0, 0], [logicalW, logicalH]])

  canvas.onmousemove = (event) => {
    if (!quadtree || displayPoints.value.length === 0) return
    const rect_ = canvas.getBoundingClientRect()
    const mouseX = event.clientX - rect_.left
    const mouseY = event.clientY - rect_.top

    const invX = (mouseX - currentTransform.x) / currentTransform.k
    const invY = (mouseY - currentTransform.y) / currentTransform.k

    const nearest = quadtree.find(invX, invY, 5 / currentTransform.k)
    if (nearest) {
      const tooltip = document.getElementById('umap-tooltip')
      if (tooltip) {
        tooltip.style.display = 'block'
        tooltip.style.left = (event.clientX - rect_.left + 12) + 'px'
        tooltip.style.top = (event.clientY - rect_.top - 10) + 'px'
        tooltip.textContent = `Cluster: ${nearest.cluster}, Cell Type: ${nearest.celltype}`
      }
    } else {
      const tooltip = document.getElementById('umap-tooltip')
      if (tooltip) tooltip.style.display = 'none'
    }
  }

  canvas.onmouseleave = () => {
    const tooltip = document.getElementById('umap-tooltip')
    if (tooltip) tooltip.style.display = 'none'
  }

  renderWithTransform(ctx, data, currentTransform, xScale, yScale, colorScale)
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

  axios.get(`/api/tasks/${taskId}/result/umap`)
    .then(res => {
      if (id !== fetchId) return
      const processed = preprocessData(res.data)
      points.value = processed
      nextTick(render)
    })
    .catch(() => {
      if (id !== fetchId) return
      error.value = '获取UMAP数据失败'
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

defineExpose({ exportPNG })

function cleanup() {
  points.value = []
  quadtree = null
  currentTransform = d3.zoomIdentity
  const canvas = canvasRef.value
  if (canvas) {
    if (zoomBehavior) d3.select(canvas).on('.zoom', null)
    canvas.onmousemove = null
    canvas.onmouseleave = null
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, canvas.width, canvas.height)
  }
  zoomBehavior = null
}

watch(() => props.taskId, (newId, oldId) => {
  if (newId !== oldId) cleanup()
  if (newId) {
    if (props.umapData && props.umapData.length > 0) {
      points.value = props.umapData
      nextTick(render)
    } else {
      fetchData(newId)
    }
  }
}, { immediate: true })

watch(() => props.umapData, (data) => {
  if (data && data.length > 0) {
    points.value = data
    nextTick(render)
  }
}, { deep: false })

watch(() => props.filterCluster, () => {
  fetchId++
  currentTransform = d3.zoomIdentity
  nextTick(() => {
    if (zoomBehavior && canvasRef.value) {
      d3.select(canvasRef.value).call(zoomBehavior.transform, d3.zoomIdentity)
    }
    render()
  })
})

onMounted(() => {
  resizeObserver = new ResizeObserver(() => {
    if (displayPoints.value.length > 0) nextTick(render)
  })
  if (containerRef.value) resizeObserver.observe(containerRef.value)

  if (!document.getElementById('umap-tooltip')) {
    const tooltip = document.createElement('div')
    tooltip.id = 'umap-tooltip'
    tooltip.style.cssText = `
      display: none; position: absolute; z-index: 1000;
      background: rgba(0,0,0,0.8); color: #fff; padding: 6px 10px;
      border-radius: 6px; font-size: 12px; pointer-events: none;
      white-space: nowrap;
    `
    containerRef.value.appendChild(tooltip)
  }
})

onUnmounted(() => {
  cleanup()
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
  const tooltip = document.getElementById('umap-tooltip')
  if (tooltip) tooltip.remove()
})
</script>

<style scoped>
.umap-canvas-container {
  width: 100%;
  height: 100%;
  position: relative;
  min-height: 300px;
}

.umap-canvas {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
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

.umap-error {
  color: #E53E3E;
}
</style>
