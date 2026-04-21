<template>
  <div ref="containerRef" class="umap-viewer">
    <div ref="plotRef" class="umap-plot"></div>
    <!-- Custom Tooltip - not constrained by container, auto width -->
    <div
      v-if="hoveredCell"
      ref="tooltipRef"
      class="umap-tooltip"
      :style="tooltipStyle"
    >
      <div class="tooltip-row">
        <span class="tooltip-label">Cluster ID:</span>
        <span class="tooltip-value">{{ hoveredCell.clusterId || '-' }}</span>
      </div>
      <div class="tooltip-row">
        <span class="tooltip-label">Cell Type:</span>
        <span class="tooltip-value">{{ hoveredCell.celltype }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount, computed } from 'vue'
import Plotly from 'plotly.js/dist/plotly.min.js'

// Props
const props = defineProps({
  data: {
    type: Object,
    required: true,
    validator: (value) => {
      return value &&
        value.umap &&
        Array.isArray(value.umap.UMAP_1) &&
        Array.isArray(value.umap.UMAP_2) &&
        Array.isArray(value.celltypes)
    }
  },
  height: {
    type: Number,
    default: 500
  },
  width: {
    type: Number,
    default: 800
  },
  cellColors: {
    type: Object,
    default: null
  },
  highlightCelltype: {
    type: String,
    default: null
  },
  highlightClusterId: {
    type: [String, Number],
    default: null,
    validator: (val) => val === null || typeof val === 'string' || typeof val === 'number'
  },
  showLegend: {
    type: Boolean,
    default: true
  },
  showToolbar: {
    type: Boolean,
    default: true
  }
})

// Emits
const emit = defineEmits(['cell-hover', 'cell-click', 'legend-item-click'])

// Refs
const containerRef = ref(null)
const plotRef = ref(null)

// Hovered cell state
const hoveredCell = ref(null)
const tooltipPosition = ref({ x: 0, y: 0 })

// Hover sequence counter for discarding stale events
let hoverSeq = 0

// Fixed color palette (from ux-design-specification.md)
const COLORS = [
  '#E63946', '#457B9D', '#2A9D8F', '#E9C46A', '#F4A261',
  '#264653', '#8AB17D', '#BABB74', '#1D3557', '#A8DADC',
  '#E76F51', '#6D597A'
]

// Computed color map for cell types
const colorMap = computed(() => {
  if (props.cellColors) {
    return props.cellColors
  }
  const uniqueTypes = [...new Set(props.data.celltypes)]
  const map = {}
  uniqueTypes.forEach((type, i) => {
    map[type] = COLORS[i % COLORS.length]
  })
  return map
})

// Get marker colors based on highlight state
function getMarkerColors() {
  const hasClusters = Array.isArray(props.data.clusters) && props.data.clusters.length >= props.data.celltypes.length

  const colors = props.data.celltypes.map((type, i) => {
    // Cluster highlight takes priority over celltype highlight
    if (hasClusters && props.highlightClusterId !== null && props.highlightClusterId !== undefined) {
      const clusterId = props.data.clusters[i]
      if (String(clusterId) !== String(props.highlightClusterId)) {
        return '#CCCCCC'
      }
    } else if (props.highlightCelltype != null) {
      if (type !== props.highlightCelltype) {
        return '#CCCCCC'
      }
    }
    return colorMap.value[type]
  })
  const opacities = props.data.celltypes.map((type, i) => {
    // Cluster highlight takes priority over celltype highlight
    if (hasClusters && props.highlightClusterId !== null && props.highlightClusterId !== undefined) {
      const clusterId = props.data.clusters[i]
      if (String(clusterId) !== String(props.highlightClusterId)) {
        return 0.3
      }
    } else if (props.highlightCelltype != null) {
      if (type !== props.highlightCelltype) {
        return 0.3
      }
    }
    return 0.8
  })
  return { colors, opacities }
}

// Build trace data for Plotly
function buildTrace() {
  const { colors, opacities } = getMarkerColors()

  return {
    x: props.data.umap.UMAP_1,
    y: props.data.umap.UMAP_2,
    mode: 'markers',
    type: 'scatter',
    marker: {
      size: 5,
      color: colors,
      opacity: opacities
    },
    text: props.data.celltypes,
    hoverinfo: 'skip'
  }
}

// Build layout configuration
function buildLayout() {
  return {
    height: props.height,
    width: props.width,
    showlegend: props.showLegend,
    legend: {
      x: 1,
      y: 1,
      xanchor: 'left',
      yanchor: 'top',
      bgcolor: 'rgba(255,255,255,0.8)',
      bordercolor: '#ddd',
      borderwidth: 1
    },
    hovermode: 'none',  // 完全禁用Plotly内置hover，由自定义tooltip接管
    dragmode: 'pan',
    plot_bgcolor: '#ffffff',
    paper_bgcolor: '#ffffff',
    xaxis: {
      title: 'UMAP_1',
      gridcolor: '#f0f0f0',
      zeroline: false
    },
    yaxis: {
      title: 'UMAP_2',
      gridcolor: '#f0f0f0',
      zeroline: false
    },
    margin: { t: 40, r: 40, b: 60, l: 60 }
  }
}

// Build config options
function buildConfig() {
  return {
    responsive: true,
    displayModeBar: props.showToolbar,
    modeBarButtonsToRemove: ['lasso2d', 'select2d'],
    displaylogo: false,
    modeBarButtons: [
      ['zoomIn2d', 'zoomOut2d', 'resetScale2d'],
      ['pan2d'],
      ['zoom2d', 'autoScale2d']
    ]
  }
}

// Plot instance
let plotInstance = null

// Initialize plot
async function initPlot() {
  if (!plotRef.value || !props.data) return

  const trace = buildTrace()
  const layout = buildLayout()
  const config = buildConfig()

  plotInstance = await Plotly.newPlot(plotRef.value, [trace], layout, config)

  // Register event handlers
  plotRef.value.on('plotly_hover', handleHover)
  plotRef.value.on('plotly_unhover', handleUnhover)
  plotRef.value.on('plotly_click', handleClick)
  plotRef.value.on('plotly_legendclick', handleLegendClick)
}

// Handle hover event - 使用自定义tooltip
function handleHover(data) {
  if (!containerRef.value) return
  if (!data.points || data.points.length === 0) return

  // Discard stale hover events
  const currentSeq = ++hoverSeq

  const point = data.points[0]
  const index = point.pointIndex

  // Bounds check
  if (index < 0 || index >= props.data.celltypes.length) return

  // 获取簇ID（如果有）
  const clusterId = props.data.clusters && index < props.data.clusters.length
    ? props.data.clusters[index]
    : null

  // Check if event is stale
  if (currentSeq !== hoverSeq) return

  hoveredCell.value = {
    celltype: props.data.celltypes[index],
    clusterId
  }

  // 计算tooltip位置（相对于视口，使用fixed定位）
  tooltipPosition.value = {
    x: data.event.clientX + 15,
    y: data.event.clientY + 15
  }

  emit('cell-hover', {
    index,
    umap1: props.data.umap.UMAP_1[index],
    umap2: props.data.umap.UMAP_2[index],
    celltype: props.data.celltypes[index],
    clusterId
  })
}

// Handle unhover event - 隐藏tooltip
function handleUnhover() {
  hoveredCell.value = null
}

// Handle click event
function handleClick(data) {
  if (!data.points || data.points.length === 0) return
  const point = data.points[0]
  const index = point.pointIndex
  emit('cell-click', {
    index,
    umap1: props.data.umap.UMAP_1[index],
    umap2: props.data.umap.UMAP_2[index],
    celltype: props.data.celltypes[index]
  })
}

// Handle legend click for filtering
function handleLegendClick(data) {
  const celltype = data.data[0].text[data.curveNumber]
  emit('legend-item-click', celltype)
  return true
}

// Computed tooltip style - 绝对定位，不受容器overflow限制，带视口边界检测
const tooltipStyle = computed(() => {
  const x = tooltipPosition.value.x
  const y = tooltipPosition.value.y
  // 确保不超出视口
  const maxX = typeof window !== 'undefined' ? window.innerWidth - 200 : 1000
  const maxY = typeof window !== 'undefined' ? window.innerHeight - 100 : 600
  return {
    left: `${Math.min(x, maxX)}px`,
    top: `${Math.min(y, maxY)}px`
  }
})

// Update marker colors when highlight changes
async function updateColors() {
  if (!plotRef.value || !plotInstance) return

  const { colors, opacities } = getMarkerColors()

  await Plotly.restyle(plotRef.value, {
    marker: { color: colors, opacity: opacities }
  }, [0])
}

// Watch for data changes
watch(
  () => props.data,
  async () => {
    if (plotInstance) {
      await Plotly.purge(plotRef.value)
      plotInstance = null
    }
    await initPlot()
  },
  { deep: true }
)

// Watch for highlight changes
watch(
  () => props.highlightCelltype,
  async () => {
    await updateColors()
  }
)

// Watch for highlightClusterId changes
watch(
  () => props.highlightClusterId,
  async () => {
    await updateColors()
  },
  { immediate: true }
)

// Exposed methods
defineExpose({
  downloadPng,
  resetZoom,
  setHighlightCelltype,
  setHighlightClusterId
})

// Download as PNG
async function downloadPng(filename = 'umap.png') {
  if (!plotRef.value) return

  await Plotly.downloadImage(plotRef.value, {
    format: 'png',
    width: 1600,
    height: 1000,
    filename: filename.replace('.png', '')
  })
}

// Reset zoom
async function resetZoom() {
  if (!plotRef.value) return

  await Plotly.relayout(plotRef.value, {
    'xaxis.autorange': true,
    'yaxis.autorange': true
  })
}

// Set highlight celltype
async function setHighlightCelltype(celltype) {
  if (!plotRef.value) return

  const newCelltype = celltype === '' ? null : celltype
  const items = props.data.celltypes.map(type => {
    if (newCelltype === null) {
      return { color: colorMap.value[type], opacity: 0.8 }
    }
    return type === newCelltype
      ? { color: colorMap.value[type], opacity: 0.8 }
      : { color: '#CCCCCC', opacity: 0.3 }
  })
  const colors = items.map(item => item.color)
  const opacities = items.map(item => item.opacity)

  await Plotly.restyle(plotRef.value, {
    marker: { color: colors, opacity: opacities }
  }, [0], {
    transition: { duration: 200, easing: 'cubic-in-out' }
  })
}

// Set highlight cluster id
async function setHighlightClusterId(clusterId) {
  if (!plotRef.value) return

  const hasClusters = Array.isArray(props.data.clusters) && props.data.clusters.length >= props.data.celltypes.length
  const newClusterId = clusterId === '' || clusterId === null ? null : clusterId
  const items = props.data.celltypes.map((_, i) => {
    if (!hasClusters || newClusterId === null) {
      return { color: colorMap.value[props.data.celltypes[i]], opacity: 0.8 }
    }
    const pointClusterId = props.data.clusters[i]
    return String(pointClusterId) === String(newClusterId)
      ? { color: colorMap.value[props.data.celltypes[i]], opacity: 0.8 }
      : { color: '#CCCCCC', opacity: 0.3 }
  })
  const colors = items.map(item => item.color)
  const opacities = items.map(item => item.opacity)

  await Plotly.restyle(plotRef.value, {
    marker: { color: colors, opacity: opacities }
  }, [0], {
    transition: { duration: 200, easing: 'cubic-in-out' }
  })
}

// Lifecycle
onMounted(() => {
  initPlot()
})

onBeforeUnmount(() => {
  if (plotRef.value) {
    Plotly.purge(plotRef.value)
  }
})
</script>

<style scoped>
.umap-viewer {
  width: 100%;
  background: #fff;
  border-radius: 8px;
  position: relative;
  /* overflow: hidden; 注释掉，允许tooltip溢出 */
}

.umap-plot {
  width: 100%;
}

/* 自定义Tooltip样式 - fixed定位，不换行，宽度由内容决定 */
.umap-tooltip {
  position: fixed;
  z-index: 9999;
  background: rgba(0, 0, 0, 0.85);
  color: #fff;
  padding: 10px 14px;
  border-radius: 6px;
  font-size: 12px;
  pointer-events: none;
  line-height: 1.6;
  white-space: nowrap;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
}

.tooltip-row {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.tooltip-label {
  color: #aaa;
  flex-shrink: 0;
}

.tooltip-value {
  color: #fff;
  font-weight: 500;
}
</style>
