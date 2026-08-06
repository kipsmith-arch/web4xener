import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import { schemeTableau10, schemeSet3, hsl, range } from 'd3'
import { apiClient } from '@/api/tasks'
import { getGeneGraph } from '@/api/results'
import { parseGeneGraphXml } from '@/utils/parse-gene-graph-xml.js'
import { parseWeightedGraph, computeBestHomolo } from '@/utils/compute-best-homolo.js'

/**
 * Filter evidence data (parsed {nodes, edges}) to keep only nodes/edges
 * related to the retained celltype labels.
 */
function filterEvidenceData(evidence, retainedCelltypeLabels) {
  if (!evidence || !evidence.nodes || evidence.nodes.length === 0 || retainedCelltypeLabels.size === 0) return evidence

  const celltypeNodeIds = new Set()
  for (const n of evidence.nodes) {
    if (n.type === 'celltype' && retainedCelltypeLabels.has(n.label)) {
      celltypeNodeIds.add(n.id)
    }
  }
  if (celltypeNodeIds.size === 0) return evidence

  const retainedNodeIds = new Set(celltypeNodeIds)
  for (const e of evidence.edges) {
    if (celltypeNodeIds.has(e.source)) retainedNodeIds.add(e.target)
    if (celltypeNodeIds.has(e.target)) retainedNodeIds.add(e.source)
  }

  return {
    nodes: evidence.nodes.filter(n => retainedNodeIds.has(n.id)),
    edges: evidence.edges.filter(e => retainedNodeIds.has(e.source) && retainedNodeIds.has(e.target)),
  }
}

export const useReportStore = defineStore('report', () => {
  // ==================== State ====================
  const taskId = ref(null)
  const taskDetail = ref(null)
  const loading = ref(true)
  const error = ref(false)

  // Cluster selector state
  const clusters = ref([])
  const selectedCluster = ref(null)
  const loadingClusters = ref(false)
  const clusterError = ref(null)

  // View switching
  const currentView = ref('umap')

  // Celltypes from UMAP data (for floating panel legend)
  const celltypes = ref([])

  // Single source of truth for legend highlight
  const activeHighlight = ref(null)

  // Legend mode: which dimension the tab-switched legend panel is currently
  // showing. Single-select: at any time exactly one of `activeHighlight` (celltype)
  // or `legendClusterHighlight` (cluster) is non-null — switching modes clears the
  // other. Default is 'celltype' to preserve pre-existing behavior.
  const legendMode = ref('celltype')
  const legendClusterHighlight = ref(null)

  // UMAP and Evidence data
  const umapData = ref([])
  const evidenceData = ref(null)
  const geneGraphXml = ref('')

  // Graph view expand / highlight
  const graphUpstreamCelltype = ref(null)
  const highlightPath = ref(null)

  // Subcluster state
  const subclusterCelltype1 = ref(null)
  const subclusterCelltype2 = ref(null)
  const subclusterUmapData = ref([])

  // Mobile accordion state — which section body is expanded. Only consumed by
  // ReportPage's mobile-only accordion (spec-mobile-report-accordion); desktop
  // (≥768px) shows all sections regardless.
  const activeSection = ref('overview')

  // Initial-load sentinel — true while loadPageData() drives the first
  // fetchViewData/fetchWeights. Suppresses the selectedCluster watcher so the
  // initial cluster set by fetchClusters doesn't double-fire the same fetches.
  // Subsequent cluster changes (user clicks) go through the watcher.
  const isInitializing = ref(false)

  // Cluster-fetch sequence guard. Incremented on every cluster change so an
  // in-flight fetchViewData/fetchWeights for cluster A doesn't overwrite fresh
  // cluster-B data when the user switches clusters faster than the network
  // round-trip. Mirrors UmapCanvas.vue's `fetchId` pattern (lines 178, 587-613).
  let clusterFetchSeq = 0

  // Agent focus
  const agentFocusTarget = ref(null)
  const userBrokeFocus = ref(false)

  // Weights data (top 15, 1 decimal place — processed on receive)
  const weightsData = ref(null)

  // ==================== Getters ====================

  const activeCelltypes = computed(() => {
    if (selectedCluster.value === null || selectedCluster.value === undefined || umapData.value.length === 0) return new Set(celltypes.value)
    const s = new Set()
    umapData.value.forEach(p => {
      if (String(p.cluster) === String(selectedCluster.value) && p.celltype) s.add(p.celltype)
    })
    return s
  })

  const celltypeColorMap = computed(() => {
    const map = {}
    const palette = legendPalette.value
    celltypes.value.forEach((ct, i) => { map[ct] = palette[i % palette.length] })
    return map
  })

  // Palette is sized to the larger of the two legend dimensions. Legends are
  // mutually exclusive in render (Tab switcher), so two items never share an
  // index in normal use. The modulo is defensive only.
  const legendPaletteSize = computed(() =>
    Math.max(
      (celltypes.value || []).length,
      (clusters.value || []).length,
      1  // floor at 1 so an empty page still has a valid palette
    )
  )

  // Build a categorical palette that scales from 1 to N distinct colors.
  // For small N we use named qualitative schemes; for large N we HSL-rotate
  // around the hue wheel. (d3.interpolateTurbo / Rainbow are sequential and
  // read as a gradient — wrong semantics for categorical legends.)
  const legendPalette = computed(() => {
    const n = legendPaletteSize.value
    const A = schemeTableau10   // 10 colors
    const B = schemeSet3        // 12 colors
    const named = [...A, ...B]     // 22 distinct qualitative colors
    if (n <= named.length) return named.slice(0, n)
    const head = named
    const tail = range(n - named.length).map(i =>
      hsl(((i * 360) / (n - named.length)) % 360, 0.65, 0.55).formatHex()
    )
    return [...head, ...tail]
  })

  const clusterColorMap = computed(() => {
    const map = {}
    const palette = legendPalette.value
    clusters.value.forEach((c, i) => { map[c] = palette[i % palette.length] })
    return map
  })

  const weightedGraph = computed(() => parseWeightedGraph(geneGraphXml.value))

  const bestHomoloList = computed(() =>
    graphUpstreamCelltype.value
      ? computeBestHomolo(weightedGraph.value, graphUpstreamCelltype.value)
      : []
  )

  const maxWeight = computed(() => {
    if (!weightsData.value || weightsData.value.length === 0) return 0
    return Math.max(...weightsData.value.map(w => w.weight ?? w.init_weight ?? 0))
  })

  // Top celltype labels from processed weights (used for filtering EvidenceTable + GeneCelltypeGraph)
  const topCelltypeLabels = computed(() => {
    const w = weightsData.value
    if (!Array.isArray(w) || w.length === 0) return new Set()
    return new Set(w.map(item => item.celltype).filter(Boolean))
  })

  // Filtered evidence data (computed from raw evidenceData + top celltype labels)
  const filteredEvidenceData = computed(() => {
    const raw = evidenceData.value
    const labels = topCelltypeLabels.value
    if (!raw || !raw.nodes || raw.nodes.length === 0 || labels.size === 0) return raw
    return filterEvidenceData(raw, labels)
  })

  const canGenerateSubcluster = computed(() =>
    !!(subclusterCelltype1.value && subclusterCelltype2.value && subclusterCelltype1.value !== subclusterCelltype2.value)
  )

  const clusterDisabled = computed(() =>
    loadingClusters.value || !!clusterError.value || !clusters.value || clusters.value.length === 0
  )

  // ==================== Watchers ====================

  // No explicit watcher needed — filteredEvidenceData is a computed that
  // reactively depends on evidenceData + topCelltypeLabels (via weightsData).

  // graphUpstreamCelltype 变化 → 清除高亮路径
  watch(graphUpstreamCelltype, () => {
    highlightPath.value = null
  })

  // selectedCluster 变化 → 静默拉取视图数据（不闪 loading，不重跑 fetchClusters）
  // Bug fix (spec-report-page-umap-cluster-fixes): also re-fetch weights so
  // WeightTable + CandidateList refresh on cluster change. The old watcher
  // only called fetchViewData, leaving weightsData stale.
  watch(selectedCluster, async (newCluster, oldCluster) => {
    if (newCluster === oldCluster) return
    // Initial cluster set by fetchClusters is handled by loadPageData; skip
    // here to avoid double-fetching.
    if (isInitializing.value) return
    // Increment sequence guard so any in-flight fetchViewData/fetchWeights
    // from the previous cluster bails out instead of overwriting fresh data.
    const seq = ++clusterFetchSeq
    graphUpstreamCelltype.value = null
    subclusterCelltype1.value = null
    subclusterCelltype2.value = null
    // Clear weightsData synchronously so WeightTable doesn't flash the
    // previous cluster's rows while the new fetch is in flight.
    weightsData.value = null
    if (!newCluster) {
      geneGraphXml.value = ''
      evidenceData.value = null
      return
    }
    await Promise.all([fetchViewData(seq), fetchWeights(seq)])
  })

  // ==================== Actions ====================

  function handleDownload() {
    if (!taskId.value) return
    const a = document.createElement('a')
    a.href = `/api/tasks/${taskId.value}/download/xener-result`
    a.target = '_blank'
    a.rel = 'noopener noreferrer'
    a.click()
  }

  function setHighlight(celltype) {
    activeHighlight.value = celltype || null
  }

  function setLegendMode(mode) {
    if (mode !== 'celltype' && mode !== 'cluster') return
    if (mode === legendMode.value) return
    legendMode.value = mode
    // Mutual exclusion: switching modes clears the OTHER mode's legend highlight
    // state. We do NOT clear `selectedCluster` (the default cluster set by
    // fetchClusters) — that's a separate concern from the user's legend click.
    if (mode === 'cluster') {
      setHighlight(null)
    } else {
      legendClusterHighlight.value = null
    }
  }

  function setClusterLegendHighlight(cluster) {
    // Three branches, in priority order:
    //   1. Explicit clear (cluster == null) — just drop the highlight.
    //      We must NOT call selectCluster(null) here: that would trigger the
    //      watch on selectedCluster, which clears geneGraphXml + evidenceData
    //      and re-renders the gene graph as empty. The user just wanted to
    //      deselect the cluster highlight, not invalidate the gene graph.
    //   2. Toggle off (cluster === current value, both non-null) — drop
    //      the highlight, again no selectCluster call.
    //   3. Activate a different cluster — set the highlight AND drive
    //      selectCluster() so the watch re-fetches UMAP + weights + gene
    //      graph for the new cluster.
    if (cluster == null) {
      legendClusterHighlight.value = null
      return
    }
    if (legendClusterHighlight.value === cluster) {
      legendClusterHighlight.value = null
      return
    }
    legendClusterHighlight.value = cluster
    // Call via `this` so it goes through the Pinia store proxy. This is the
    // only way `vi.spyOn(store, 'selectCluster')` can intercept the call
    // (a direct closure call would hit the original function reference).
    this.selectCluster(cluster)
  }

  function expandCelltype(celltype) {
    if (celltype == null) return
    graphUpstreamCelltype.value = graphUpstreamCelltype.value === celltype ? null : celltype
  }

  function setHighlightPath(path) {
    const p = highlightPath.value
    highlightPath.value =
      path && p && p.gene === path.gene && p.homolo === path.homolo && p.celltype === path.celltype
        ? null
        : path
  }

  async function selectCluster(cluster) {
    selectedCluster.value = cluster
    graphUpstreamCelltype.value = null
    // fetchViewData 由 watch(selectedCluster) 自动处理
  }

  function handleCelltypeClick(celltype) {
    if (!celltype) return
    graphUpstreamCelltype.value = graphUpstreamCelltype.value === celltype ? null : celltype
  }

  function handleGraphNodeClick(node) {
    if (!node || node.type !== 'celltype') return
    const name = node.name
    graphUpstreamCelltype.value = graphUpstreamCelltype.value === name ? null : name
  }

  function handleGraphExpandChange(celltype) {
    if (!celltype) return
    graphUpstreamCelltype.value = graphUpstreamCelltype.value === celltype ? null : celltype
  }

  function handleHighlightPathChange({ gene, homolo }) {
    const celltype = graphUpstreamCelltype.value
    if (!celltype || !gene || !homolo) return
    const p = highlightPath.value
    highlightPath.value =
      p && p.gene === gene && p.homolo === homolo && p.celltype === celltype
        ? null
        : { gene, homolo, celltype }
  }

  function handleHighlightChange(celltype) {
    activeHighlight.value = celltype || null
  }

  async function handleRefineSaved() {
    graphUpstreamCelltype.value = null
    try {
      await fetchViewData()
    } catch (e) {
      console.error('Failed to refresh UMAP after save:', e)
    }
  }

  async function fetchTaskDetail() {
    if (!taskId.value) return
    try {
      const res = await apiClient.get(`/api/tasks/${taskId.value}`)
      taskDetail.value = res.data
    } catch (err) {
      console.error('Failed to load task detail:', err)
      error.value = true
    }
  }

  async function fetchClusters() {
    if (!taskId.value) return
    loadingClusters.value = true
    clusterError.value = null
    try {
      const res = await apiClient.get(`/api/tasks/${taskId.value}/result/clusters`)
      const clusterList = res.data?.clusters || []
      // Sort with numeric-aware comparison: numeric labels sort numerically,
      // non-numeric labels fall back to localeCompare.
      const sorted = [...clusterList]
      sorted.sort((a, b) => {
        const nA = Number(a), nB = Number(b)
        if (!isNaN(nA) && !isNaN(nB)) return nA - nB
        if (!isNaN(nA)) return -1
        if (!isNaN(nB)) return 1
        return String(a).localeCompare(String(b))
      })
      clusters.value = sorted
      if (clusterList.length > 0) {
        if (!selectedCluster.value || !clusterList.some(c => String(c) === String(selectedCluster.value))) {
          selectedCluster.value = sorted[0]
        }
      }
    } catch (err) {
      console.error('Failed to load clusters:', err)
      clusterError.value = 'Failed to load clusters'
      clusters.value = []
      selectedCluster.value = null
    } finally {
      loadingClusters.value = false
    }
  }

  async function fetchViewData(seq = clusterFetchSeq) {
    if (!taskId.value) return
    if (!selectedCluster.value) return

    try {
      const res = await apiClient.get(`/api/tasks/${taskId.value}/result/umap`)
      // Bail if a newer cluster change has bumped the seq while we were waiting.
      if (seq !== clusterFetchSeq) return
      const data = res.data
      if (data?.umap?.UMAP_1 && data?.umap?.UMAP_2) {
        const len = data.umap.UMAP_1.length
        if (data.umap.UMAP_2.length === len) {
          umapData.value = data.umap.UMAP_1.map((_, i) => ({
            UMAP_1: data.umap.UMAP_1[i],
            UMAP_2: data.umap.UMAP_2[i],
            cluster: data.clusters?.[i] ?? '',
            celltype: data.celltypes?.[i] ?? '',
          }))
        }
      }
      if (data?.celltypes) {
        celltypes.value = [...new Set(data.celltypes.filter(Boolean))]
      }
    } catch (err) {
      if (seq !== clusterFetchSeq) return
      console.error('Failed to load UMAP data:', err)
      error.value = true
    }

    try {
      const xml = await getGeneGraph(taskId.value, selectedCluster.value)
      if (seq !== clusterFetchSeq) return
      geneGraphXml.value = xml
      evidenceData.value = parseGeneGraphXml(xml)
    } catch (err) {
      if (seq !== clusterFetchSeq) return
      console.error('Failed to load gene graph XML:', err)
      error.value = true
      geneGraphXml.value = ''
      evidenceData.value = { nodes: [], edges: [] }
    }
  }

  async function fetchWeights(seq = clusterFetchSeq) {
    if (!taskId.value || !selectedCluster.value) return
    try {
      const res = await apiClient.get(`/api/tasks/${taskId.value}/result/celltype-weight`, {
        params: { cluster: selectedCluster.value }
      })
      // Bail if a newer cluster change has bumped the seq while we were waiting.
      if (seq !== clusterFetchSeq) return
      const raw = res.data?.weights || res.data || []
      if (Array.isArray(raw)) {
        // Sort descending by init_weight, matching FloatingPanel behavior
        raw.sort((a, b) => (b.init_weight || 0) - (a.init_weight || 0))
        // Keep only top 15 + round weights to 1 decimal place
        const processed = raw.slice(0, 15).map(w => ({
          ...w,
          init_weight: w.init_weight != null ? Math.round(w.init_weight * 10) / 10 : w.init_weight,
        }))
        weightsData.value = processed
      } else {
        weightsData.value = raw
      }
    } catch (err) {
      if (seq !== clusterFetchSeq) return
      console.error('Failed to load weights:', err)
    }
  }

  async function generateSubcluster(ct1, ct2) {
    if (!taskId.value || !selectedCluster.value) return
    if (!canGenerateSubcluster.value) return
    try {
      await apiClient.post(`/api/tasks/${taskId.value}/refine`, {
        cluster_key: selectedCluster.value,
        celltype1: ct1,
        celltype2: ct2,
      })
    } catch (err) {
      console.error('Failed to generate subcluster:', err)
    }
  }

  async function saveSubcluster() {
    if (!taskId.value || !selectedCluster.value) return
    try {
      await apiClient.post(`/api/tasks/${taskId.value}/refine/save`, {
        cluster_key: selectedCluster.value,
      })
    } catch (err) {
      console.error('Failed to save subcluster:', err)
    }
  }

  function setAgentFocus(target) {
    agentFocusTarget.value = target
    userBrokeFocus.value = false
  }

  function setActiveSection(key) {
    if (key !== 'overview' && key !== 'cluster' && key !== 'evidence' && key !== 'subcluster') return
    // Exclusive accordion: clicking the active header collapses it (both →
    // nothing); clicking a different header switches.
    activeSection.value = activeSection.value === key ? null : key
  }

  function breakAgentFocus() {
    userBrokeFocus.value = true
  }

  async function loadPageData() {
    loading.value = true
    error.value = false
    // Suppress the selectedCluster watcher so the cluster set by fetchClusters
    // doesn't double-fetch. The sentinel is cleared after the initial load
    // completes; subsequent cluster changes (user clicks) flow through the
    // watcher.
    isInitializing.value = true
    // Bump seq so any stray fetches from a previous mount bail out.
    const seq = ++clusterFetchSeq
    try {
      await Promise.all([fetchTaskDetail(), fetchClusters()])
      if (selectedCluster.value !== null && selectedCluster.value !== undefined) {
        await Promise.all([fetchViewData(seq), fetchWeights(seq)])
      }
    } finally {
      isInitializing.value = false
    }
    loading.value = false
  }

  // ==================== INIT ====================

  function init(taskIdValue) {
    taskId.value = taskIdValue
    // Reset mobile accordion to its default (Overview) when navigating to a
    // different task, so a fresh report always opens on the overview section.
    activeSection.value = 'overview'
  }

  return {
    // State
    taskId, taskDetail, loading, error,
    clusters, selectedCluster, loadingClusters, clusterError,
    currentView, celltypes, activeHighlight,
    legendMode, legendClusterHighlight,
    umapData, evidenceData, geneGraphXml,
    graphUpstreamCelltype, highlightPath,
    subclusterCelltype1, subclusterCelltype2, subclusterUmapData,
    agentFocusTarget, userBrokeFocus,
    weightsData,
    activeSection,

    // Getters
    activeCelltypes, celltypeColorMap,
    legendPaletteSize, legendPalette, clusterColorMap,
    weightedGraph, bestHomoloList,
    maxWeight, canGenerateSubcluster,
    clusterDisabled,
    // Filtered graph data
    topCelltypeLabels, filteredEvidenceData,

    // Actions
    init, loadPageData,
    handleDownload,
    setHighlight, expandCelltype, setHighlightPath, selectCluster,
    setLegendMode, setClusterLegendHighlight,
    fetchTaskDetail, fetchClusters, fetchViewData, fetchWeights,
    generateSubcluster, saveSubcluster,
    setAgentFocus, breakAgentFocus,
    setActiveSection,
    handleRefineSaved,
    handleCelltypeClick, handleGraphNodeClick,
    handleGraphExpandChange, handleHighlightPathChange, handleHighlightChange,
  }
})
