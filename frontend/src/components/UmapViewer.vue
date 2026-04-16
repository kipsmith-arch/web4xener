<template>
  <div ref="containerRef" class="umap-viewer">
    <div ref="plotRef" class="umap-plot"></div>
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
  const colors = props.data.celltypes.map(type => {
    if (props.highlightCelltype == null) {
      return colorMap.value[type]
    }
    return type === props.highlightCelltype ? colorMap.value[type] : '#CCCCCC'
  })
  const opacities = props.data.celltypes.map(type => {
    if (props.highlightCelltype == null) {
      return 0.8
    }
    return type === props.highlightCelltype ? 0.8 : 0.3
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
    hovertemplate:
      '索引: %{pointIndex}<br>' +
      'UMAP_1: %{x:.4f}<br>' +
      'UMAP_2: %{y:.4f}<br>' +
      '类型: %{text}<extra></extra>'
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
    hovermode: 'closest',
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
  plotRef.value.on('plotly_click', handleClick)
  plotRef.value.on('plotly_legendclick', handleLegendClick)
}

// Handle hover event
function handleHover(data) {
  if (!data.points || data.points.length === 0) return
  const point = data.points[0]
  const index = point.pointIndex
  emit('cell-hover', {
    index,
    umap1: props.data.umap.UMAP_1[index],
    umap2: props.data.umap.UMAP_2[index],
    celltype: props.data.celltypes[index]
  })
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

// Exposed methods
defineExpose({
  downloadPng,
  resetZoom,
  setHighlightCelltype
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
  }, [0])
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
  overflow: hidden;
}

.umap-plot {
  width: 100%;
}
</style>
