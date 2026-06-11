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
      <el-empty description="暂无证据表数据" />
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
import * as d3 from 'd3'
import { computeTableHighlight, nextSelectedGene } from '@/utils/compute-table-highlight.js'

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
const graphData = ref(null)
const loading = ref(false)
const error = ref(null)

// Table-specific local interaction: clicking a gene node highlights its downstream
// fan (gene→homolo→celltype). Local-only — does NOT touch shared state or the graph
// (the table has no edge confidence, so it can't pick a single "best" path for
// highlightPath). Cleared whenever shared state or data changes (see watchers).
const selectedGene = ref(null)

// Column layout constants
const COL_WIDTHS = { gene: 0.30, homolo: 0.30, celltype: 0.40 }
const NODE_RADIUS = 20
const NODE_SPACING_Y = 60
const HEADER_HEIGHT = 40
const PADDING_X = 30
const PADDING_TOP = 60

let resizeObserver = null
let debouncedRender = null
let svgSelection = null
let currentLayout = { nodes: [], links: [] }
// Holds the latest render()'s applyHighlight closure (captures live D3 selections).
// Lets prop/selectedGene watchers re-apply highlight WITHOUT a full re-render
// (the static layout is unchanged — only opacity/stroke shift). Null before first render.
let applyHighlightRef = null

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

function buildLayout(data, width, height) {
  if (!data.nodes.length) return { nodes: [], links: [] }

  // Group nodes by type
  const geneNodes = data.nodes.filter(n => n.type === 'gene')
  const homoloNodes = data.nodes.filter(n => n.type === 'homolo')
  const celltypeNodes = data.nodes.filter(n => n.type === 'celltype')

  // Calculate Y positions per column
  const maxNodesPerCol = Math.max(geneNodes.length, homoloNodes.length, celltypeNodes.length)
  const totalHeight = Math.max(height - PADDING_TOP - 40, maxNodesPerCol * NODE_SPACING_Y + PADDING_TOP)

  const col0X = getColumnX(0, width)
  const col1X = getColumnX(1, width)
  const col2X = getColumnX(2, width)

  // Assign positions to gene nodes
  geneNodes.forEach((node, i) => {
    const yOffset = PADDING_TOP + (i * NODE_SPACING_Y) + (totalHeight - PADDING_TOP - geneNodes.length * NODE_SPACING_Y) / 2
    node.x = col0X
    node.y = Math.max(PADDING_TOP + NODE_RADIUS + 10, yOffset)
    node.col = 0
  })

  // Assign positions to homolo nodes
  homoloNodes.forEach((node, i) => {
    const yOffset = PADDING_TOP + (i * NODE_SPACING_Y) + (totalHeight - PADDING_TOP - homoloNodes.length * NODE_SPACING_Y) / 2
    node.x = col1X
    node.y = Math.max(PADDING_TOP + NODE_RADIUS + 10, yOffset)
    node.col = 1
  })

  // Assign positions to celltype nodes
  celltypeNodes.forEach((node, i) => {
    const yOffset = PADDING_TOP + (i * NODE_SPACING_Y) + (totalHeight - PADDING_TOP - celltypeNodes.length * NODE_SPACING_Y) / 2
    node.x = col2X
    node.y = Math.max(PADDING_TOP + NODE_RADIUS + 10, yOffset)
    node.col = 2
  })

  // Build link references with positions
  const nodeMap = new Map(data.nodes.map(n => [n.id, n]))
  const links = data.links
    .map(l => {
      const source = nodeMap.get(typeof l.source === 'object' ? l.source.id : l.source)
      const target = nodeMap.get(typeof l.target === 'object' ? l.target.id : l.target)
      if (!source || !target) return null
      return { ...l, source, target }
    })
    .filter(l => l !== null)

  return { nodes: data.nodes, links }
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

  svgSelection = d3.select(svg)
    .attr('width', width)
    .attr('height', height)

  if (!graphData.value) return

  const processed = preprocessGraphData(graphData.value)
  const layout = buildLayout(processed, width, height)
  currentLayout = layout

  // Create node map for path highlighting
  const nodeMap = new Map(layout.nodes.map(n => [n.id, n]))

  // Create arrow markers
  const defs = svgSelection.append('defs')

  // Blue arrow for gene->homolo
  defs.append('marker')
    .attr('id', 'arrow-blue')
    .attr('viewBox', '0 -5 10 10')
    .attr('refX', 8)
    .attr('refY', 0)
    .attr('markerWidth', 6)
    .attr('markerHeight', 6)
    .attr('orient', 'auto')
    .append('path')
    .attr('d', 'M0,-5L10,0L0,5')
    .attr('fill', '#457B9D')

  // Orange arrow for homolo->celltype
  defs.append('marker')
    .attr('id', 'arrow-orange')
    .attr('viewBox', '0 -5 10 10')
    .attr('refX', 8)
    .attr('refY', 0)
    .attr('markerWidth', 6)
    .attr('markerHeight', 6)
    .attr('orient', 'auto')
    .append('path')
    .attr('d', 'M0,-5L10,0L0,5')
    .attr('fill', '#F4A261')

  // Draw links
  const linkGroup = svgSelection.append('g').attr('class', 'links')
  const links = linkGroup.selectAll('.link')
    .data(layout.links)
    .enter()
    .append('path')
    .attr('class', 'link')
    .attr('d', d => {
      const sx = d.source.x
      const sy = d.source.y
      const tx = d.target.x
      const ty = d.target.y
      // Curved path with slight arc
      const midX = (sx + tx) / 2
      return `M${sx + NODE_RADIUS},${sy} Q${midX},${sy} ${tx - NODE_RADIUS},${ty}`
    })
    .attr('stroke', d => {
      if (d.source.type === 'gene' && d.target.type === 'homolo') return '#457B9D'
      return '#F4A261'
    })
    .attr('stroke-width', 2)
    .attr('fill', 'none')
    .attr('marker-end', d => {
      if (d.source.type === 'gene' && d.target.type === 'homolo') return 'url(#arrow-blue)'
      return 'url(#arrow-orange)'
    })
    .attr('opacity', 0.7)

  // Draw column headers
  const headerGroup = svgSelection.append('g').attr('class', 'headers')
  const headers = [
    { label: 'Gene', x: getColumnX(0, width), color: '#A8DADC' },
    { label: 'Homolo', x: getColumnX(1, width), color: '#F4A261' },
    { label: 'Celltype', x: getColumnX(2, width), color: '#E63946' },
  ]

  headers.forEach(h => {
    headerGroup.append('text')
      .attr('x', h.x)
      .attr('y', 25)
      .attr('text-anchor', 'middle')
      .attr('fill', h.color)
      .attr('font-size', '14px')
      .attr('font-weight', 'bold')
      .text(h.label)
  })

  // Draw nodes
  const nodeGroup = svgSelection.append('g').attr('class', 'nodes')
  const nodes = nodeGroup.selectAll('.node')
    .data(layout.nodes)
    .enter()
    .append('g')
    .attr('class', 'node')
    .attr('transform', d => `translate(${d.x},${d.y})`)
    .attr('data-testid', d => `${d.type}-node-${d.id}`)
    .style('cursor', 'pointer')

  // Node circles
  nodes.append('circle')
    .attr('r', NODE_RADIUS)
    .attr('fill', d => {
      if (d.type === 'gene') return '#A8DADC'
      if (d.type === 'homolo') return '#F4A261'
      return '#E63946'
    })
    .attr('stroke', '#fff')
    .attr('stroke-width', 2)

  // Node labels
  nodes.append('text')
    .attr('text-anchor', 'middle')
    .attr('dy', '0.35em')
    .attr('fill', '#fff')
    .attr('font-size', '10px')
    .attr('font-weight', 'bold')
    .text(d => d.label.length > 10 ? d.label.substring(0, 10) + '…' : d.label)

  // ---- Persistent highlight (shared interaction model, mirrors graph view) ----
  // Single source of resting visual truth. Reads live props + local selectedGene,
  // computes the highlight set, and applies highlight+dim. Empty set ⇒ everything
  // at normal opacity (no dimming). Dimming uses node-group + link opacity (NOT
  // row add/remove). Re-callable cheaply on gene-click / mouseleave.
  function applyHighlight() {
    const hl = computeTableHighlight(graphData.value, {
      selectedGene: selectedGene.value,
      highlightPath: props.highlightPath,
      graphUpstream: props.graphUpstream,
    })
    const active = hl.nodes.size > 0 || hl.links.size > 0
    const linkKey = l => `${l.source.id}->${l.target.id}`

    nodes
      .attr('opacity', n => (!active || hl.nodes.has(n.id)) ? 1 : 0.3)
    nodes.select('circle').attr('r', NODE_RADIUS)
    links
      .attr('stroke-width', l => (active && hl.links.has(linkKey(l))) ? 4 : 2)
      .attr('opacity', l => !active ? 0.7 : (hl.links.has(linkKey(l)) ? 1 : 0.2))
  }

  // Hover preview (gene nodes): ephemeral emphasis of this gene's downstream fan.
  // Operates on the SAME node-group opacity channel as applyHighlight so they don't
  // compound; mouseleave restores the persistent highlight (not a hard reset).
  nodes.on('mouseenter', function(event, d) {
    if (d.type !== 'gene') return

    const geneId = d.id
    const connectedHomolos = layout.links
      .filter(l => l.source.id === geneId)
      .map(l => l.target.id)
    const connectedCelltypes = layout.links
      .filter(l => connectedHomolos.includes(l.source.id))
      .map(l => l.target.id)

    const highlightIds = new Set([geneId, ...connectedHomolos, ...connectedCelltypes])

    links
      .attr('stroke-width', l => {
        if (l.source.id === geneId || connectedHomolos.includes(l.source.id)) return 4
        return 2
      })
      .attr('opacity', l => {
        if (l.source.id === geneId || connectedHomolos.includes(l.source.id)) return 1
        return 0.2
      })

    nodes.attr('opacity', n => highlightIds.has(n.id) ? 1 : 0.3)
    nodes.select('circle').attr('r', n => highlightIds.has(n.id) ? NODE_RADIUS * 1.2 : NODE_RADIUS)

  }).on('mouseleave', function() {
    // Restore the persistent (shared-state / selectedGene driven) highlight.
    applyHighlight()
  })

  // Click interactions.
  //   celltype node → emit celltype-click (parent toggles the SHARED graphUpstream,
  //     same single source of truth as graph node clicks). Gated on filterCluster
  //     to preserve the story14_7 contract.
  //   gene node     → toggle the table-LOCAL selectedGene highlight. Never emits,
  //     never touches shared state / the graph (table-specific affordance).
  nodes.on('click', function(event, d) {
    if (d.type === 'celltype') {
      if (props.filterCluster !== undefined) emit('celltype-click', d.label)
      return
    }
    if (d.type === 'gene') {
      selectedGene.value = nextSelectedGene(selectedGene.value, d.label)
      applyHighlight()
    }
  })

  // Apply the initial resting highlight (reflects any shared state present at render).
  applyHighlight()

  // Expose the latest closure so prop/selectedGene watchers can re-apply highlight
  // without re-rendering the whole layout.
  applyHighlightRef = applyHighlight
}

// 注: 原 fetchData() 函数 (从 apiClient.get /result/gene-graph 拉数据) 是死代码,
//   从未被调用,移除避免误用 (Story 16.1 修复时清理)
// EvidenceTable 数据来源完全依赖父组件 ResultPage 通过 :evidence-data prop 传入

function cleanup() {
  graphData.value = null
  error.value = null
  selectedGene.value = null
  applyHighlightRef = null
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
  // Data swap invalidates any local gene selection (ids/labels belong to old data).
  selectedGene.value = null
  if (data) {
    graphData.value = data
    nextTick(render)
  }
}, { deep: false, immediate: true })

// Shared interaction channels change (celltype expanded elsewhere, or a best-homolo
// path highlighted): a local gene selection must yield to the shared state, then the
// table re-reflects it. No full re-render — just re-apply highlight on the live layout.
watch(() => [props.graphUpstream, props.highlightPath], () => {
  selectedGene.value = null
  if (applyHighlightRef) applyHighlightRef()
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
  if (resizeObserver) {
    resizeObserver.disconnect()
    resizeObserver = null
  }
})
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
  height: 100%;
  min-width: 600px;
  cursor: default;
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
  color: #E53E3E;
}

.link {
  transition: stroke-width 0.2s, opacity 0.2s;
}

.node {
  transition: opacity 0.2s;
}
</style>