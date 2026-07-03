import { defineStore } from 'pinia'
import { ref, computed, watch } from 'vue'
import * as d3 from 'd3'
import { apiClient } from '@/api/tasks'
import { getGeneGraph } from '@/api/results'
import { parseGeneGraphXml } from '@/utils/parse-gene-graph-xml.js'
import { parseWeightedGraph, computeBestHomolo } from '@/utils/compute-best-homolo.js'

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

  // Agent focus
  const agentFocusTarget = ref(null)
  const userBrokeFocus = ref(false)

  // Weights data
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
    const scale = d3.scaleOrdinal(d3.schemeCategory10)
    const map = {}
    celltypes.value.forEach(ct => { map[ct] = scale(ct) })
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

  const canGenerateSubcluster = computed(() =>
    !!(subclusterCelltype1.value && subclusterCelltype2.value && subclusterCelltype1.value !== subclusterCelltype2.value)
  )

  const clusterDisabled = computed(() =>
    loadingClusters.value || !!clusterError.value || !clusters.value || clusters.value.length === 0
  )

  // ==================== Watchers ====================

  // graphUpstreamCelltype 变化 → 清除高亮路径
  watch(graphUpstreamCelltype, () => {
    highlightPath.value = null
  })

  // selectedCluster 变化 → 静默拉取视图数据（不闪 loading，不重跑 fetchClusters）
  watch(selectedCluster, (newCluster, oldCluster) => {
    if (newCluster === oldCluster) return
    graphUpstreamCelltype.value = null
    subclusterCelltype1.value = null
    subclusterCelltype2.value = null
    if (!newCluster) {
      geneGraphXml.value = ''
      evidenceData.value = null
      return
    }
    fetchViewData()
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

  async function fetchViewData() {
    if (!taskId.value) return
    if (!selectedCluster.value) return

    try {
      const res = await apiClient.get(`/api/tasks/${taskId.value}/result/umap`)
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
      console.error('Failed to load UMAP data:', err)
      error.value = true
    }

    try {
      const xml = await getGeneGraph(taskId.value, selectedCluster.value)
      geneGraphXml.value = xml
      evidenceData.value = parseGeneGraphXml(xml)
    } catch (err) {
      console.error('Failed to load gene graph XML:', err)
      error.value = true
      geneGraphXml.value = ''
      evidenceData.value = { nodes: [], edges: [] }
    }
  }

  async function fetchWeights() {
    if (!taskId.value || !selectedCluster.value) return
    try {
      const res = await apiClient.get(`/api/tasks/${taskId.value}/result/celltype-weight`, {
        params: { cluster: selectedCluster.value }
      })
      const raw = res.data?.weights || res.data || []
      // Sort descending by init_weight, matching FloatingPanel behavior
      if (Array.isArray(raw)) {
        raw.sort((a, b) => (b.init_weight || 0) - (a.init_weight || 0))
      }
      weightsData.value = raw
    } catch (err) {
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

  function breakAgentFocus() {
    userBrokeFocus.value = true
  }

  async function loadPageData() {
    loading.value = true
    error.value = false
    await Promise.all([fetchTaskDetail(), fetchClusters()])
    // fetchClusters 已设置 selectedCluster（若有数据）
    // 显式调用 fetchViewData 确保数据加载
    if (selectedCluster.value !== null && selectedCluster.value !== undefined) {
      await fetchViewData()
      // fetchWeights 依赖 selectedCluster 已有值，单独调用填充 SectionCluster
      // 左侧的 WeightTable；如不调用，store.weightsData 一直为 null，
      // WeightTable 会显示 "No data" 状态。
      await fetchWeights()
    }
    loading.value = false
  }

  // ==================== INIT ====================

  function init(taskIdValue) {
    taskId.value = taskIdValue
  }

  return {
    // State
    taskId, taskDetail, loading, error,
    clusters, selectedCluster, loadingClusters, clusterError,
    currentView, celltypes, activeHighlight,
    umapData, evidenceData, geneGraphXml,
    graphUpstreamCelltype, highlightPath,
    subclusterCelltype1, subclusterCelltype2, subclusterUmapData,
    agentFocusTarget, userBrokeFocus,
    weightsData,

    // Getters
    activeCelltypes, celltypeColorMap,
    weightedGraph, bestHomoloList,
    maxWeight, canGenerateSubcluster,
    clusterDisabled,

    // Actions
    init, loadPageData,
    handleDownload,
    setHighlight, expandCelltype, setHighlightPath, selectCluster,
    fetchTaskDetail, fetchClusters, fetchViewData, fetchWeights,
    generateSubcluster, saveSubcluster,
    setAgentFocus, breakAgentFocus,
    handleRefineSaved,
    handleCelltypeClick, handleGraphNodeClick,
    handleGraphExpandChange, handleHighlightPathChange, handleHighlightChange,
  }
})
