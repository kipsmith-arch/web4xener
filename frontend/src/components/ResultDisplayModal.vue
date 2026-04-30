<template>
  <el-dialog
    v-model="dialogVisible"
    :title="`Results - ${taskInfo.label}`"
    width="1200px"
    :close-on-click-modal="false"
    @close="handleClose"
    class="result-dialog"
  >
    <el-tabs v-model="activeTab" class="result-tabs">
      <!-- Tab 1: Overall Results -->
      <el-tab-pane label="Overall Results" name="overall">
        <div class="result-container">
          <div class="section">
            <div class="section-title">Task Parameters</div>
            <div class="params-grid">
              <div class="param-item">
                <span class="param-label">Submit Time:</span>
                <span class="param-value">{{ taskInfo.submitTime || '-' }}</span>
              </div>
              <div class="param-item">
                <span class="param-label">Organ:</span>
                <span class="param-value">{{ formattedOrgan }}</span>
              </div>
              <div class="param-item">
                <span class="param-label">Reference Species:</span>
                <span class="param-value">{{ formattedSpecies }}</span>
              </div>
              <div class="param-item">
                <span class="param-label">Cluster Key:</span>
                <span class="param-value">{{ taskInfo.clusterKey || 'leiden' }}</span>
              </div>
            </div>

            <div class="section-title" style="margin-top: 16px;">UMAP Visualization</div>
            <div class="umap-wrapper">
              <div class="umap-canvas-container" v-loading="loadingUmap">
                <div v-if="umapError" class="umap-error">{{ umapError }}</div>
                <canvas
                  ref="umapCanvas"
                  class="umap-canvas"
                  @mousemove="handleUmapHover"
                  @mouseleave="hideTooltip"
                ></canvas>
                <div v-if="hoveredCell" class="umap-tooltip" :style="tooltipStyle">
                  <div>Cluster ID: {{ hoveredCell.clusterId ?? '-' }}</div>
                  <div>Cell Type: {{ hoveredCell.celltype }}</div>
                </div>
              </div>
              <div class="umap-legend">
                <div class="legend-title">Cell Type</div>
                <div
                  v-for="item in legendData"
                  :key="item.celltype"
                  class="legend-item"
                  :class="{ active: highlightedCelltype === item.celltype }"
                  @click="toggleHighlight(item.celltype)"
                >
                  <span class="legend-color" :style="{ background: item.color }"></span>
                  <span class="legend-label">{{ item.celltype }}</span>
                </div>
              </div>
            </div>
            <el-button
              type="primary"
              size="small"
              :loading="downloading"
              @click="downloadResult"
              style="margin-top: 12px;"
            >
              Download xener_result.zip
            </el-button>
          </div>
        </div>
      </el-tab-pane>

      <!-- Tab 2: Cluster Info -->
      <el-tab-pane label="Cluster Info" name="cluster">
        <div class="cluster-info-container">
          <!-- Left-right layout -->
          <div class="lr-layout">
            <!-- Left: selector + two tables stacked vertically -->
            <div class="left-tables">
              <!-- Cluster selector -->
              <div class="cluster-selector-row">
                <span class="selector-label">Select Cluster ID:</span>
                <el-select
                  v-model="selectedCluster"
                  placeholder="Please select cluster ID"
                  style="width: 200px;"
                  :disabled="isRefining"
                  clearable
                  @change="handleClusterChange"
                  @clear="handleClusterClear"
                >
                  <el-option
                    v-for="cluster in clusters"
                    :key="cluster"
                    :label="`Cluster ${cluster}`"
                    :value="cluster"
                  />
                </el-select>
              </div>

              <!-- Cell type weight table -->
              <div class="panel weight-panel">
                <div class="section-title">Cell Type Weight</div>
                <el-table
                  :data="celltypeWeights"
                  style="width: 100%;"
                  :height="345"
                  v-loading="loadingWeights"
                  :default-sort="{ prop: 'init_weight', order: 'descending' }"
                  :empty-text="selectedCluster ? 'No cell type weight data' : 'Please select a cluster first'"
                  :row-class-name="getCelltypeRowClass"
                  @row-click="handleCelltypeRowClick"
                  class="celltype-table"
                >
                  <el-table-column prop="celltype" label="Cell Type" min-width="0" />
                  <el-table-column prop="init_weight" label="Weight" sortable width="80">
                    <template #default="{ row }">
                      {{ row.init_weight.toFixed(4) }}
                    </template>
                  </el-table-column>
                </el-table>
              </div>

              <!-- Gene -> Best Homolo table (without confidence column) -->
              <div class="panel gene-homolo-panel">
                <div class="section-title">Gene → Best Homolo</div>
                <el-table
                  :data="bestHomoloList"
                  style="width: 100%;"
                  :height="345"
                  v-loading="loadingBestHomolo"
                  :empty-text="activatedCelltype ? 'No upstream genes' : 'Please select a cell type first'"
                  :row-class-name="getGeneHomoloRowClass"
                  @row-click="handleGeneHomoloRowClick"
                  class="gene-homolo-table"
                >
                  <el-table-column prop="gene" label="Gene" min-width="0" />
                  <el-table-column prop="homolo" label="Best Homolo" min-width="0" align="right" header-align="right" />
                </el-table>
              </div>
            </div>

            <!-- Right: Full directed graph -->
            <div class="right-graph">
              <div class="panel graph-panel">
                <div class="section-title">
                  Gene → Homolo → Celltype Graph
                  <span class="graph-legend">
                    <span class="legend-dot gene-dot"></span>Gene
                    <span class="legend-dot homolo-dot"></span>Homolo
                    <span class="legend-dot celltype-dot"></span>Celltype
                  </span>
                </div>
                <div class="gene-graph-wrapper" v-loading="loadingGeneGraph">
                  <div v-if="!selectedCluster" class="empty-text">Please select a cluster first</div>
                  <GeneCelltypeGraph
                    v-else-if="geneGraphData"
                    ref="geneGraphComponent"
                    :data="geneGraphData"
                    :width="700"
                    :height="700"
                    :show-all-upstream="showAllUpstreamCelltype"
                    :highlight-path="highlightPath"
                    @node-click="handleGraphNodeClick"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </el-tab-pane>

      <!-- Tab 3: Refinement -->
      <el-tab-pane label="Refinement" name="refinement">
        <div class="result-container">
          <div class="section">
            <div class="section-title">Refinement Function</div>

            <!-- Cluster selection -->
            <el-row :gutter="16">
              <el-col :span="8">
                <div class="cluster-selector">
                  <span class="selector-label">Select Cluster ID:</span>
                  <el-select
                    v-model="selectedCluster"
                    placeholder="Please select cluster ID"
                    style="width: 200px;"
                    :disabled="isRefining"
                    clearable
                    @change="handleClusterChange"
                    @clear="handleClusterClear"
                  >
                    <el-option
                      v-for="cluster in clusters"
                      :key="cluster"
                      :label="`Cluster ${cluster}`"
                      :value="cluster"
                    />
                  </el-select>
                </div>
              </el-col>
            </el-row>

            <el-row :gutter="16" style="margin-top: 16px;">
              <!-- Cell type weight table -->
              <el-col :span="12">
                <div class="panel">
                  <div class="panel-title">Cell Type Weight</div>
                  <el-table
                    :data="celltypeWeights"
                    style="width: 100%; height: 360px; overflow-y: auto;"
                    :row-height="36"
                    v-loading="loadingWeights"
                    :default-sort="{ prop: 'init_weight', order: 'descending' }"
                    :empty-text="selectedCluster ? 'No cell type weight data' : 'Please select a cluster first'"
                  >
                    <el-table-column prop="celltype" label="Cell Type" />
                    <el-table-column prop="init_weight" label="Weight" sortable width="80">
                      <template #default="{ row }">
                        {{ row.init_weight.toFixed(4) }}
                      </template>
                    </el-table-column>
                  </el-table>
                </div>
              </el-col>

              <!-- Gene-Cell type relationship graph -->
              <el-col :span="12">
                <div class="panel">
                  <div class="panel-title">Cell Type Relationship Graph</div>
                  <div class="gene-graph-container" v-loading="loadingGeneGraph">
                    <div v-if="!selectedCluster" class="empty-text">Please select a cluster first</div>
                    <GeneCelltypeGraph
                      v-else-if="geneGraphData"
                      ref="geneGraphComponentRefine"
                      :data="geneGraphData"
                      :width="350"
                      :height="360"
                      @node-click="handleGraphNodeClick"
                    />
                  </div>
                </div>
              </el-col>
            </el-row>

            <!-- Second row: Refinement candidate selection -->
            <el-row :gutter="16" style="margin-top: 16px;">
              <el-col :span="24">
                <div class="refine-selector">
                  <span class="selector-label">Refinement Candidates:</span>
                  <el-select
                    v-model="candidateCelltype1"
                    placeholder="Please select cell type 1"
                    style="width: 50%; margin-right: 16px;"
                    :disabled="!selectedCluster || isRefining"
                    @change="handleCandidateChange"
                  >
                    <el-option
                      v-for="celltype in availableCelltypes1"
                      :key="celltype"
                      :label="celltype"
                      :value="celltype"
                    />
                  </el-select>
                  <el-select
                    v-model="candidateCelltype2"
                    placeholder="Please select cell type 2"
                    style="width: 50%; margin-right: 16px;"
                    :disabled="!selectedCluster || isRefining"
                    @change="handleCandidateChange"
                  >
                    <el-option
                      v-for="celltype in availableCelltypes2"
                      :key="celltype"
                      :label="celltype"
                      :value="celltype"
                    />
                  </el-select>
                  <el-button
                    type="primary"
                    :disabled="!canGenerate || isRefining"
                    :loading="isRefining"
                    @click="handleGenerate"
                    :class="{ 'pulse-button': needsGenerate }"
                  >
                    {{ isRefining ? 'Refining...' : 'Generate Refinement' }}
                  </el-button>
                </div>
                <div v-if="generateError" class="error-text">{{ generateError }}</div>
              </el-col>
            </el-row>

            <!-- Refine result UMAP -->
            <div v-if="refineResult" class="umap-wrapper" style="margin-top: 16px;">
              <div class="umap-canvas-container" v-loading="refineLoading">
                <canvas ref="refineCanvas" class="umap-canvas"></canvas>
              </div>
              <div class="umap-legend" v-if="refineLegendData.length">
                <div class="legend-title">Cell Type</div>
                <div
                  v-for="item in refineLegendData"
                  :key="item.celltype"
                  class="legend-item"
                >
                  <span class="legend-color" :style="{ background: item.color }"></span>
                  <span class="legend-label">{{ item.celltype }}</span>
                </div>
              </div>
            </div>
            <el-button
              v-if="refineResult"
              type="primary"
              size="small"
              :loading="downloadingRefine"
              @click="handleRefineDownload"
              style="margin-top: 12px;"
            >
              Download Refine Result
            </el-button>
          </div>
        </div>
      </el-tab-pane>
    </el-tabs>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch, onUnmounted, nextTick } from 'vue'
import { ElMessage } from 'element-plus'
import * as d3 from 'd3'
import axios from 'axios'
import GeneCelltypeGraph from './GeneCelltypeGraph.vue'
import {
  getClusters,
  getCelltypes,
  getCelltypeWeight,
  getGeneGraph,
  getUmapData,
  refineCluster,
  getRefineUmapData,
  checkRefineResultExists,
  downloadXenerResult,
  downloadRefineResult
} from '../api/results.js'

// 固定颜色色板
const COLORS = [
  '#E63946', '#457B9D', '#2A9D8F', '#E9C46A', '#F4A261',
  '#264653', '#8AB17D', '#BABB74', '#1D3557', '#A8DADC'
]

const ALLOWED_SPECIES = [
  'arabidopsis_thaliana', 'zea_mays', 'glycine_max', 'oryza_sativa',
  'solanum_lycopersicum', 'nicotiana_tabacum', 'triticum_aestivum',
  'populus_alba_var_pyramidalis', 'gossypium_bickii', 'medicago_truncatula',
  'manihot_esculenta', 'catharanthus_roseus', 'fragaria_vesca', 'brassica_rapa',
  'populus_alba_x_populus_glandulosa', 'nicotiana_attenuata', 'gossypium_hirsutum',
  'bombax_ceiba'
]

const props = defineProps({
  visible: {
    type: Boolean,
    default: false
  },
  taskInfo: {
    type: Object,
    default: () => ({})
  }
})

const emit = defineEmits(['update:visible'])

// 对话框状态
const dialogVisible = computed({
  get: () => props.visible,
  set: (val) => emit('update:visible', val)
})

// 格式化后的参考物种（过滤 + 去除下划线）
const formattedSpecies = computed(() => {
  if (!props.taskInfo.modelSpecies?.length) return '-'
  const allowedLower = ALLOWED_SPECIES.map(s => s.toLowerCase())
  return props.taskInfo.modelSpecies
    .filter(s => allowedLower.includes(s.toLowerCase()))
    .map(s => s.replace(/_/g, ' '))
    .join(', ')
})

// 格式化后的组织类型（过滤 unknown）
const formattedOrgan = computed(() => {
  const organ = props.taskInfo.organ || ''
  if (!organ) return '-'
  if (organ.toLowerCase() === 'unknown') return '-'
  return organ
})

// 簇选择
const clusters = ref([])
const clusterKey = ref('leiden')
const selectedCluster = ref(null)

// Tab navigation
const activeTab = ref('overall')

// 细胞类型
const celltypes = ref([])
const candidateCelltype1 = ref(null)
const candidateCelltype2 = ref(null)

// 权重表格
const celltypeWeights = ref([])
const loadingWeights = ref(false)

// Cluster Info - Celltype activation and gene->best homolo
const activatedCelltype = ref(null)
const highlightedGeneHomolo = ref(null)  // For right table row highlight
const bestHomoloList = ref([])
const loadingBestHomolo = ref(false)
const showAllUpstreamCelltype = ref(null)
const highlightPath = ref(null)

// 基因关系图
const geneGraphData = ref(null)
const geneGraphComponent = ref(null)
const geneGraphComponentRefine = ref(null)
const loadingGeneGraph = ref(false)

// UMAP
const umapCanvas = ref(null)
const refineCanvas = ref(null)
const loadingUmap = ref(false)
const umapError = ref('')
const umapData = ref(null)

// 图例和交互
const legendData = ref([])
const hoveredCell = ref(null)
const tooltipStyle = ref({})
const highlightedCelltype = ref(null)

// 细分结果
const refineResult = ref(null)
const refineParams = ref(null)
const refineLoading = ref(false)
const needsGenerate = ref(false)
const refineLegendData = ref([])

// 加载状态
const downloading = ref(false)
const downloadingRefine = ref(false)
const generating = ref(false)
const isRefining = ref(false)
const generateError = ref('')

// 进行中的请求 AbortController，用于取消过时请求
let pendingClusterController = null
let pendingRefineController = null

// 计算属性: 可用于候选1的细胞类型 (排除候选2已选的)
const availableCelltypes1 = computed(() => {
  if (!candidateCelltype2.value) {
    return celltypes.value
  }
  return celltypes.value.filter(c => c !== candidateCelltype2.value)
})

// 计算属性: 可用于候选2的细胞类型 (排除候选1已选的)
const availableCelltypes2 = computed(() => {
  if (!candidateCelltype1.value) {
    return celltypes.value
  }
  return celltypes.value.filter(c => c !== candidateCelltype1.value)
})

// 计算属性: 是否可以生成细分
const canGenerate = computed(() => {
  return selectedCluster.value !== null
    && candidateCelltype1.value !== null
    && candidateCelltype2.value !== null
    && candidateCelltype1.value !== candidateCelltype2.value
})

// 监听对话框打开
watch(() => props.visible, (newVal) => {
  if (newVal && props.taskInfo?.label) {
    loadInitialData()
  }
})

// 加载初始数据
async function loadInitialData() {
  const taskId = props.taskInfo.label

  try {
    // 加载簇列表
    const clustersResponse = await getClusters(taskId)
    clusters.value = clustersResponse.clusters
    clusterKey.value = clustersResponse.cluster_key

    // 加载细胞类型列表
    const celltypesResponse = await getCelltypes(taskId)
    celltypes.value = celltypesResponse.celltypes

    // 加载UMAP数据
    await loadUmapData(taskId)

    // 默认选中第一个簇
    if (clusters.value.length > 0) {
      selectedCluster.value = clusters.value[0]
      await handleClusterChange(selectedCluster.value)
    }
  } catch (error) {
    console.error('Failed to load initial data:', error)
    ElMessage.error('Failed to load data')
  }
}

// 加载UMAP数据
async function loadUmapData(taskId) {
  loadingUmap.value = true
  umapError.value = ''

  try {
    umapData.value = await getUmapData(taskId)
    renderUmap(umapCanvas.value, umapData.value, null)
    // 计算图例数据
    calculateLegendData()
  } catch (error) {
    console.error('Failed to load UMAP data:', error)
    umapError.value = 'Failed to load UMAP data'
  } finally {
    loadingUmap.value = false
  }
}

// 计算图例数据
function calculateLegendData() {
  if (!umapData.value?.celltypes?.length) {
    legendData.value = []
    return
  }
  const uniqueCelltypes = [...new Set(umapData.value.celltypes)]
  const colorMap = {}
  uniqueCelltypes.forEach((ct, i) => {
    colorMap[ct] = COLORS[i % COLORS.length]
  })
  legendData.value = uniqueCelltypes.map(ct => ({
    celltype: ct,
    color: colorMap[ct]
  }))
}

// 计算细分结果图例数据
function calculateRefineLegendData(celltypes) {
  if (!celltypes || !celltypes.length) {
    refineLegendData.value = []
    return
  }
  const uniqueCelltypes = [...new Set(celltypes)]
  const colorMap = {}
  uniqueCelltypes.forEach((ct, i) => {
    colorMap[ct] = COLORS[i % COLORS.length]
  })
  refineLegendData.value = uniqueCelltypes.map(ct => ({
    celltype: ct,
    color: colorMap[ct]
  }))
}

// 加载细分UMAP数据
async function loadRefineUmapData(taskId) {
  if (!refineParams.value) return

  // 取消前一个进行中的请求
  if (pendingRefineController) {
    pendingRefineController.abort()
    pendingRefineController = null
  }
  pendingRefineController = new AbortController()

  refineLoading.value = true
  try {
    const data = await getRefineUmapData(
      taskId,
      refineParams.value.cluster,
      refineParams.value.celltype1,
      refineParams.value.celltype2
    )
    refineResult.value = data
    // 计算细分结果图例数据
    calculateRefineLegendData(data.celltypes)
    // 等待下一帧渲染，确保 canvas 容器已渲染
    await nextTick()
    // 渲染细分UMAP
    renderRefineUmap(refineCanvas.value, data)
  } catch (error) {
    // 如果是取消的请求，不显示错误
    if (axios.isCancel(error)) return
    console.error('加载细分UMAP数据失败:', error?.message || error)
    ElMessage.error('Failed to load refine result')
    // 重置 needsGenerate 状态以恢复按钮闪烁
    needsGenerate.value = true
  } finally {
    refineLoading.value = false
    pendingRefineController = null
  }
}

// 渲染UMAP
// AC3: 高亮过渡效果状态
const umapTransition = {
  isAnimating: false,
  rafId: null,
  // 上一状态的highlight参数用于交叉淡入淡出
  prevHighlightCluster: null,
  prevHighlightCelltype: null,
  // 当前状态的highlight参数
  currHighlightCluster: null,
  currHighlightCelltype: null,
  // 动画参数
  duration: 200, // ms
  startTime: 0,
  // Canvas和数据引用
  canvas: null,
  data: null,
  // 离屏canvas用于存储上一状态
  offscreenCanvas: null
}

// easeInOut缓动函数
function easeInOutCubic(t) {
  return t < 0.5
    ? 4 * t * t * t
    : 1 - Math.pow(-2 * t + 2, 3) / 2
}

// AC3: 高亮过渡效果 - 交叉淡入淡出实现
function renderUmap(canvas, data, highlightCluster, highlightCelltype = null) {
  if (!canvas || !data) return

  // 如果已有动画在进行，先停止
  if (umapTransition.isAnimating && umapTransition.rafId) {
    cancelAnimationFrame(umapTransition.rafId)
  }

  const container = canvas.parentElement

  // AC3: 高亮过渡效果 (200ms ease-in-out)
  if (container && container.classList.contains('umap-container') &&
      (highlightCluster !== umapTransition.currHighlightCluster ||
       highlightCelltype !== umapTransition.currHighlightCelltype)) {

    // 保存当前状态到离屏canvas（用于交叉淡入淡出）
    if (!umapTransition.offscreenCanvas) {
      umapTransition.offscreenCanvas = document.createElement('canvas')
    }
    umapTransition.offscreenCanvas.width = canvas.width
    umapTransition.offscreenCanvas.height = canvas.height
    const offCtx = umapTransition.offscreenCanvas.getContext('2d')
    offCtx.drawImage(canvas, 0, 0)

    // 保存前一个状态的高亮参数
    umapTransition.prevHighlightCluster = umapTransition.currHighlightCluster
    umapTransition.prevHighlightCelltype = umapTransition.currHighlightCelltype

    // 设置新状态
    umapTransition.currHighlightCluster = highlightCluster
    umapTransition.currHighlightCelltype = highlightCelltype
    umapTransition.canvas = canvas
    umapTransition.data = data
    umapTransition.startTime = performance.now()
    umapTransition.isAnimating = true

    // 启动交叉淡入淡出动画
    umapTransition.rafId = requestAnimationFrame(animateUmapTransition)
  } else {
    // 直接渲染（无过渡）
    umapTransition.currHighlightCluster = highlightCluster
    umapTransition.currHighlightCelltype = highlightCelltype
    doRenderUmap(canvas, data, highlightCluster, highlightCelltype)
  }
}

// AC3: 交叉淡入淡出动画
function animateUmapTransition(timestamp) {
  if (!umapTransition.isAnimating) return

  const elapsed = timestamp - umapTransition.startTime
  const progress = Math.min(elapsed / umapTransition.duration, 1)
  const easedProgress = easeInOutCubic(progress)

  const { canvas, data, offscreenCanvas, prevHighlightCluster, prevHighlightCelltype,
          currHighlightCluster, currHighlightCelltype } = umapTransition

  if (!canvas || !data) {
    umapTransition.isAnimating = false
    return
  }

  const ctx = canvas.getContext('2d')
  const width = canvas.width
  const height = canvas.height

  // 清空画布
  ctx.clearRect(0, 0, width, height)

  // 绘制前一个状态（淡出）
  if (prevHighlightCluster !== null || prevHighlightCelltype !== null) {
    ctx.globalAlpha = 1 - easedProgress
    doRenderUmapToContext(ctx, width, height, data, prevHighlightCluster, prevHighlightCelltype)
  }

  // 绘制当前状态（淡入）
  ctx.globalAlpha = easedProgress
  doRenderUmapToContext(ctx, width, height, data, currHighlightCluster, currHighlightCelltype)

  ctx.globalAlpha = 1

  if (progress < 1) {
    umapTransition.rafId = requestAnimationFrame(animateUmapTransition)
  } else {
    // 动画结束，渲染最终状态
    umapTransition.isAnimating = false
    umapTransition.rafId = null
    ctx.clearRect(0, 0, width, height)
    doRenderUmap(canvas, data, currHighlightCluster, currHighlightCelltype)
  }
}

// AC3: 渲染UMAP到指定context（用于交叉淡入淡出）
function doRenderUmapToContext(ctx, width, height, data, highlightCluster, highlightCelltype) {
  const umap1 = data.umap.UMAP_1
  const umap2 = data.umap.UMAP_2
  const clusters = data.clusters
  const celltypes = data.celltypes

  if (!umap1.length || !umap2.length) return

  const xMin = Math.min(...umap1)
  const xMax = Math.max(...umap1)
  const yMin = Math.min(...umap2)
  const yMax = Math.max(...umap2)
  const xRange = xMax - xMin || 1
  const yRange = yMax - yMin || 1

  const colorMap = {}
  const uniqueCelltypes = [...new Set(celltypes)]
  uniqueCelltypes.forEach((ct, i) => {
    colorMap[ct] = COLORS[i % COLORS.length]
  })

  for (let i = 0; i < umap1.length; i++) {
    if (isNaN(umap1[i]) || isNaN(umap2[i])) continue

    const x = ((umap1[i] - xMin) / xRange) * (width - 40) + 20
    const y = ((umap2[i] - yMin) / yRange) * (height - 40) + 20

    const pointCluster = clusters[i]
    let color = colorMap[celltypes[i]] || '#999999'
    let alpha = 1

    if (highlightCluster !== null) {
      if (pointCluster !== highlightCluster) {
        color = '#CCCCCC'
        alpha = 0.3
      }
    } else if (highlightCelltype !== null) {
      if (celltypes[i] !== highlightCelltype) {
        color = '#CCCCCC'
        alpha = 0.3
      }
    }

    ctx.fillStyle = color
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.arc(x, y, 2, 0, Math.PI * 2)
    ctx.fill()
  }
}

function doRenderUmap(canvas, data, highlightCluster, highlightCelltype) {
  const ctx = canvas.getContext('2d')
  const width = canvas.parentElement.clientWidth || 600
  const height = 400

  canvas.width = width
  canvas.height = height

  // 清空画布
  ctx.clearRect(0, 0, width, height)

  const umap1 = data.umap.UMAP_1
  const umap2 = data.umap.UMAP_2
  const clusters = data.clusters
  const celltypes = data.celltypes

  // 计算范围
  // 处理空数组情况
  if (!umap1.length || !umap2.length) return

  const xMin = Math.min(...umap1)
  const xMax = Math.max(...umap1)
  const yMin = Math.min(...umap2)
  const yMax = Math.max(...umap2)

  // 处理 xMax == xMin 或 yMax == yMin 的情况
  const xRange = xMax - xMin || 1
  const yRange = yMax - yMin || 1

  // 颜色映射
  const colorMap = {}
  const uniqueCelltypes = [...new Set(celltypes)]
  uniqueCelltypes.forEach((ct, i) => {
    colorMap[ct] = COLORS[i % COLORS.length]
  })

  // 绘制点
  for (let i = 0; i < umap1.length; i++) {
    // 跳过 NaN 值
    if (isNaN(umap1[i]) || isNaN(umap2[i])) continue

    const x = ((umap1[i] - xMin) / xRange) * (width - 40) + 20
    const y = ((umap2[i] - yMin) / yRange) * (height - 40) + 20

    const pointCluster = clusters[i]
    let color = colorMap[celltypes[i]] || '#999999'
    let alpha = 1

    // 簇高亮逻辑 - 优先于细胞类型高亮
    if (highlightCluster !== null) {
      if (pointCluster !== highlightCluster) {
        color = '#CCCCCC'
        alpha = 0.3
      }
    } else if (highlightCelltype !== null) {
      // 细胞类型高亮逻辑（簇高亮为空时生效）
      if (celltypes[i] !== highlightCelltype) {
        color = '#CCCCCC'
        alpha = 0.3
      }
    }

    ctx.fillStyle = color
    ctx.globalAlpha = alpha
    ctx.beginPath()
    ctx.arc(x, y, 2, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.globalAlpha = 1
}

// 鼠标悬停处理 (带节流，保留最新坐标)
let hoverRafId = null
let pendingX = 0
let pendingY = 0
function handleUmapHover(event) {
  if (!umapData.value || !umapCanvas.value) return
  pendingX = event.clientX  // 只保存坐标值，避免事件对象引用问题
  pendingY = event.clientY
  if (hoverRafId) return  // 已有帧在队列中，等下一帧处理最新事件
  hoverRafId = requestAnimationFrame(() => {
    hoverRafId = null
    _doHandleUmapHover(pendingX, pendingY)
  })
}

function _doHandleUmapHover(clientX, clientY) {
  if (!umapData.value || !umapCanvas.value) return  // 添加null检查
  const canvas = umapCanvas.value
  const rect = canvas.getBoundingClientRect()

  const point = findClosestPoint(
    clientX - rect.left,
    clientY - rect.top,
    canvas,
    umapData.value
  )
  if (point) {
    hoveredCell.value = point
    // 计算tooltip位置，确保不溢出视口
    const tooltipWidth = 150
    const tooltipHeight = 90
    const padding = 10
    const viewportWidth = window.innerWidth
    const viewportHeight = window.innerHeight
    const canvasLeft = rect.left
    const canvasTop = rect.top
    let left = clientX - rect.left + padding
    let top = clientY - rect.top + padding

    // 计算绝对位置用于边界检查
    let absLeft = canvasLeft + left
    let absTop = canvasTop + top

    // 先检查左边界
    if (absLeft < padding) {
      left = padding - canvasLeft
      absLeft = padding
    }
    // 先检查上边界
    if (absTop < padding) {
      top = padding - canvasTop
      absTop = padding
    }

    // 检查右边界
    if (absLeft + tooltipWidth > viewportWidth) {
      left = viewportWidth - canvasLeft - tooltipWidth - padding
    }
    // 检查下边界
    if (absTop + tooltipHeight > viewportHeight) {
      top = viewportHeight - canvasTop - tooltipHeight - padding
    }
    tooltipStyle.value = { left: `${left}px`, top: `${top}px` }
  } else {
    hoveredCell.value = null
  }
}

// 找到最近的点
function findClosestPoint(px, py, canvas, data) {
  const width = canvas.width || 600
  const height = canvas.height || 400
  if (width <= 0 || height <= 0) return null

  // 验证 data.umap 和 data.celltypes 存在
  if (!data?.umap?.UMAP_1 || !data?.umap?.UMAP_2 || !data?.celltypes) return null

  const umap1 = data.umap.UMAP_1
  const umap2 = data.umap.UMAP_2
  const celltypes = data.celltypes

  if (!umap1.length || !umap2.length || !celltypes.length) return null

  // 过滤出有效的数值数据点用于计算范围
  const validIndices = []
  const validUmaps1 = []
  const validUmaps2 = []
  for (let i = 0; i < Math.min(umap1.length, umap2.length); i++) {
    const v1 = Number(umap1[i])
    const v2 = Number(umap2[i])
    if (!isNaN(v1) && !isNaN(v2) && isFinite(v1) && isFinite(v2)) {
      validIndices.push(i)
      validUmaps1.push(v1)
      validUmaps2.push(v2)
    }
  }

  if (validUmaps1.length === 0) return null

  // 使用循环代替展开运算符，避免大数据集栈溢出
  let xMin = validUmaps1[0], xMax = validUmaps1[0]
  let yMin = validUmaps2[0], yMax = validUmaps2[0]
  for (let i = 1; i < validUmaps1.length; i++) {
    if (validUmaps1[i] < xMin) xMin = validUmaps1[i]
    if (validUmaps1[i] > xMax) xMax = validUmaps1[i]
    if (validUmaps2[i] < yMin) yMin = validUmaps2[i]
    if (validUmaps2[i] > yMax) yMax = validUmaps2[i]
  }

  const xRange = xMax - xMin || 1
  const yRange = yMax - yMin || 1

  let closestIndex = -1
  let minDist = Infinity

  for (let k = 0; k < validIndices.length; k++) {
    const i = validIndices[k]
    const v1 = validUmaps1[k]
    const v2 = validUmaps2[k]

    const pointX = ((v1 - xMin) / xRange) * (width - 40) + 20
    const pointY = ((v2 - yMin) / yRange) * (height - 40) + 20
    const dist = Math.sqrt((px - pointX) ** 2 + (py - pointY) ** 2)
    if (dist < minDist && dist < 20) {
      minDist = dist
      closestIndex = i
    }
  }

  if (closestIndex >= 0 && closestIndex < celltypes.length
      && closestIndex < umap1.length && closestIndex < umap2.length) {
    const clusterId = data.clusters ? data.clusters[closestIndex] : null
    return {
      index: closestIndex,
      umap1: umap1[closestIndex],
      umap2: umap2[closestIndex],
      celltype: celltypes[closestIndex],
      clusterId
    }
  }
  return null
}

// 隐藏tooltip
function hideTooltip() {
  hoveredCell.value = null
}

// 切换高亮细胞类型
function toggleHighlight(celltype) {
  if (highlightedCelltype.value === celltype) {
    highlightedCelltype.value = null
  } else {
    highlightedCelltype.value = celltype
    // 清除簇高亮（簇高亮和细胞类型高亮互斥）
    selectedCluster.value = null
  }
  // 重新渲染UMAP
  if (umapCanvas.value && umapData.value) {
    renderUmap(umapCanvas.value, umapData.value, null, highlightedCelltype.value)
  }
}

// 渲染细分UMAP
function renderRefineUmap(canvas, data) {
  if (!canvas || !data) return

  const ctx = canvas.getContext('2d')
  const width = canvas.parentElement.clientWidth || 600
  const height = 400

  canvas.width = width
  canvas.height = height

  // 清空画布
  ctx.clearRect(0, 0, width, height)

  const umap1 = data.umap.UMAP_1
  const umap2 = data.umap.UMAP_2
  const refineCelltypes = data.celltypes

  // 计算范围
  if (!umap1.length || !umap2.length) {
    // 显示空数据提示
    ctx.font = '14px Arial'
    ctx.fillStyle = '#909399'
    ctx.textAlign = 'center'
    ctx.fillText('No UMAP data available', width / 2, height / 2)
    return
  }

  const xMin = Math.min(...umap1)
  const xMax = Math.max(...umap1)
  const yMin = Math.min(...umap2)
  const yMax = Math.max(...umap2)

  const xRange = xMax - xMin || 1
  const yRange = yMax - yMin || 1

  // 颜色映射
  const colorMap = {}
  const uniqueCelltypes = [...new Set(refineCelltypes)]
  const colors = [
    '#E63946', '#457B9D', '#2A9D8F', '#E9C46A', '#F4A261',
    '#264653', '#8AB17D', '#BABB74', '#1D3557', '#A8DADC'
  ]
  uniqueCelltypes.forEach((ct, i) => {
    colorMap[ct] = colors[i % colors.length]
  })

  // 绘制点（不使用坐标轴）
  // 使用 Math.min 限制循环次数，防止数组长度不一致导致的问题
  const maxLen = Math.min(umap1.length, umap2.length, refineCelltypes.length)
  for (let i = 0; i < maxLen; i++) {
    if (isNaN(umap1[i]) || isNaN(umap2[i])) continue

    const x = ((umap1[i] - xMin) / xRange) * (width - 40) + 20
    const y = ((umap2[i] - yMin) / yRange) * (height - 40) + 20

    const color = colorMap[refineCelltypes[i]] || '#999999'

    ctx.fillStyle = color
    ctx.globalAlpha = 1
    ctx.beginPath()
    ctx.arc(x, y, 2, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.globalAlpha = 1
}

// 簇选择变化
async function handleClusterChange(cluster) {
  // 清除细胞类型高亮（簇高亮和细胞类型高亮互斥）
  highlightedCelltype.value = null

  // 重置 Cluster Info 状态
  activatedCelltype.value = null
  highlightedGeneHomolo.value = null
  bestHomoloList.value = []
  showAllUpstreamCelltype.value = null
  highlightPath.value = null

  if (!cluster) return

  // 校验 cluster 类型
  if (typeof cluster !== 'string' || cluster.trim() === '') {
    console.error('Invalid cluster ID:', cluster)
    ElMessage.error('Invalid cluster ID')
    return
  }

  // 取消前一个进行中的请求
  if (pendingClusterController) {
    pendingClusterController.abort()
    pendingClusterController = null
  }

  // 重置候选
  candidateCelltype1.value = null
  candidateCelltype2.value = null
  generateError.value = ''
  refineResult.value = null

  // 加载权重表格
  loadingWeights.value = true
  pendingClusterController = new AbortController()
  try {
    const taskId = props.taskInfo.label
    const response = await getCelltypeWeight(taskId, cluster)
    celltypeWeights.value = response.weights
  } catch (error) {
    // axios.isCancel() 是检测请求取消的标准方式
    if (axios.isCancel(error)) return
    console.error('加载权重失败:', error)
    ElMessage.error('Failed to load weight data')
  } finally {
    loadingWeights.value = false
    pendingClusterController = null
  }

  // 加载基因关系图
  loadingGeneGraph.value = true
  try {
    const taskId = props.taskInfo.label
    const xmlContent = await getGeneGraph(taskId, cluster)
    geneGraphData.value = xmlContent
  } catch (error) {
    if (axios.isCancel(error)) return
    console.error('加载基因关系图失败:', error)
    geneGraphData.value = null
  } finally {
    loadingGeneGraph.value = false
  }

  // 重新渲染UMAP (高亮选中簇)
  if (umapData.value) {
    renderUmap(umapCanvas.value, umapData.value, cluster)
  }
}

// 清除簇选择（取消高亮）
function handleClusterClear() {
  selectedCluster.value = null
  highlightedCelltype.value = null
  // 重置权重表格和候选选择（与handleClusterChange和handleClose保持一致）
  celltypeWeights.value = []
  candidateCelltype1.value = null
  candidateCelltype2.value = null
  generateError.value = ''
  refineResult.value = null
  // 取消进行中的请求
  if (pendingClusterController) {
    pendingClusterController.abort()
    pendingClusterController = null
  }
  // 清除基因关系图数据
  geneGraphData.value = null
  // 重置 Cluster Info 状态
  activatedCelltype.value = null
  highlightedGeneHomolo.value = null
  bestHomoloList.value = []
  showAllUpstreamCelltype.value = null
  highlightPath.value = null
  // 重新渲染UMAP，无高亮
  if (umapData.value) {
    renderUmap(umapCanvas.value, umapData.value, null, null)
  }
}

// Row class functions for manual highlight (replaces Element Plus highlight-current-row)
function getCelltypeRowClass({ row }) {
  return activatedCelltype.value === row.celltype ? 'activated-row' : ''
}

function getGeneHomoloRowClass({ row }) {
  return highlightedGeneHomolo.value === `${row.gene}::${row.homolo}` ? 'activated-row' : ''
}

// Cluster Info - Celltype row click (left table activation)
async function handleCelltypeRowClick(row) {
  const celltype = row.celltype

  // Toggle: if already activated, deselect
  if (activatedCelltype.value === celltype) {
    activatedCelltype.value = null
    bestHomoloList.value = []
    showAllUpstreamCelltype.value = null
    highlightPath.value = null
    highlightedGeneHomolo.value = null
    return
  }

  activatedCelltype.value = celltype
  highlightPath.value = null  // Clear right table highlight
  highlightedGeneHomolo.value = null  // Clear right table row highlight

  // Update graph to show all upstream paths for this celltype
  showAllUpstreamCelltype.value = celltype

  // Compute best homolo list from graph data
  computeBestHomoloList(celltype)
}

// Compute best homolo list: for each gene, keep only the homolo with highest relation_confidence
function computeBestHomoloList(targetCelltype) {
  if (!geneGraphComponent.value || !geneGraphData.value) {
    bestHomoloList.value = []
    return
  }

  loadingBestHomolo.value = true
  try {
    const graphData = geneGraphComponent.value.getGraphData()
    const { nodes, links } = graphData

    // Build upstream path: gene -> homolo -> celltype
    // Find all homolo->celltype edges for the target celltype
    const homoloToCelltypeEdges = []
    const homoloMap = {}
    const geneMap = {}

    links.forEach(link => {
      const sourceId = link.source.id || link.source
      const targetId = link.target.id || link.target
      const sourceNode = nodes.find(n => n.id === sourceId)
      const targetNode = nodes.find(n => n.id === targetId)

      if (!sourceNode || !targetNode) return

      const srcName = sourceNode.name
      const tgtName = targetNode.name

      // homolo -> celltype edge
      if (sourceNode.type === 'homolo' && targetNode.type === 'celltype' &&
          (tgtName === targetCelltype || targetId === targetCelltype)) {
        homoloToCelltypeEdges.push({
          homolo: srcName,
          homoloId: sourceId,
          celltype: tgtName,
          weight: link.weight
        })
        if (!homoloMap[srcName]) homoloMap[srcName] = []
        homoloMap[srcName].push(link.weight)
      }
    })

    // Find gene -> homolo edges
    const geneToHomoloEdges = []
    links.forEach(link => {
      const sourceId = link.source.id || link.source
      const targetId = link.target.id || link.target
      const sourceNode = nodes.find(n => n.id === sourceId)
      const targetNode = nodes.find(n => n.id === targetId)

      if (!sourceNode || !targetNode) return

      // gene -> homolo edge
      if (sourceNode.type === 'gene' && targetNode.type === 'homolo') {
        geneToHomoloEdges.push({
          gene: sourceNode.name,
          geneId: sourceId,
          homolo: targetNode.name,
          homoloId: targetId,
          weight: link.weight
        })
      }
    })

    // For each gene, find the best homolo (highest relation_confidence)
    // relation_confidence is the weight on the homolo->celltype edge
    const geneBestHomolo = {}

    // For each gene->homolo edge, find the corresponding homolo->celltype weight
    geneToHomoloEdges.forEach(edge => {
      const homoloWeights = homoloMap[edge.homolo] || []
      if (homoloWeights.length > 0) {
        const bestWeight = Math.max(...homoloWeights)
        if (!geneBestHomolo[edge.gene] || bestWeight > geneBestHomolo[edge.gene].relationConfidence) {
          geneBestHomolo[edge.gene] = {
            gene: edge.gene,
            homolo: edge.homolo,
            relationConfidence: bestWeight
          }
        }
      }
    })

    bestHomoloList.value = Object.values(geneBestHomolo)
  } catch (error) {
    console.error('Failed to compute best homolo list:', error)
    bestHomoloList.value = []
  } finally {
    loadingBestHomolo.value = false
  }
}

// Cluster Info - Gene->Homolo row click (right table activation)
function handleGeneHomoloRowClick(row) {
  if (!activatedCelltype.value) return  // Left must be activated first

  // Toggle: if already highlighted, deselect
  if (highlightPath.value &&
      highlightPath.value.gene === row.gene &&
      highlightPath.value.homolo === row.homolo &&
      highlightPath.value.celltype === activatedCelltype.value) {
    highlightPath.value = null
    highlightedGeneHomolo.value = null
    return
  }

  highlightPath.value = {
    gene: row.gene,
    homolo: row.homolo,
    celltype: activatedCelltype.value
  }
  highlightedGeneHomolo.value = `${row.gene}::${row.homolo}`
}

// 候选变化
async function handleCandidateChange() {
  generateError.value = ''
  refineResult.value = null

  // 检查是否选择了相同的细胞类型
  if (candidateCelltype1.value && candidateCelltype2.value) {
    if (candidateCelltype1.value === candidateCelltype2.value) {
      generateError.value = 'The two candidate cell types cannot be the same'
      needsGenerate.value = false
      return
    }

    // 检查对应的细分结果是否已存在
    try {
      const taskId = props.taskInfo.label
      const exists = await checkRefineResultExists(
        taskId,
        selectedCluster.value,
        candidateCelltype1.value,
        candidateCelltype2.value
      )
      needsGenerate.value = !exists

      // 如果结果已存在，直接加载并显示
      if (exists) {
        refineParams.value = {
          cluster: selectedCluster.value,
          celltype1: candidateCelltype1.value,
          celltype2: candidateCelltype2.value
        }
        await loadRefineUmapData(taskId)
      }
    } catch (error) {
      console.error('检查细分结果失败:', error)
      needsGenerate.value = true
    }
  } else {
    needsGenerate.value = false
  }
}

// 图节点点击处理
function handleGraphNodeClick(node) {
  // 可根据需要扩展功能，如高亮相关节点
}

// 生成细分
async function handleGenerate() {
  if (!canGenerate.value) return

  isRefining.value = true
  generating.value = true
  generateError.value = ''

  try {
    const taskId = props.taskInfo.label
    const result = await refineCluster(
      taskId,
      selectedCluster.value,
      candidateCelltype1.value,
      candidateCelltype2.value
    )

    if (result.success) {
      ElMessage.success('Refinement analysis completed')
      // Save refine params
      refineParams.value = {
        cluster: selectedCluster.value,
        celltype1: candidateCelltype1.value,
        celltype2: candidateCelltype2.value
      }
      // 停止按钮闪烁
      needsGenerate.value = false
      // Load and display refine UMAP result
      await loadRefineUmapData(taskId)
    } else {
      generateError.value = result.error || 'Refinement analysis failed'
      ElMessage.error(result.error || 'Refinement analysis failed')
    }
  } catch (error) {
    console.error('Failed to generate refinement:', error)
    generateError.value = error.response?.data?.detail || 'Failed to generate refinement'
    ElMessage.error(error.response?.data?.detail || 'Failed to generate refinement')
  } finally {
    isRefining.value = false
    generating.value = false
  }
}

// 下载结果
async function downloadResult() {
  downloading.value = true
  try {
    await downloadXenerResult(props.taskInfo.label)
    ElMessage.success('Download successful')
  } catch (error) {
    console.error('Download failed:', error)
    if (error.response?.status === 404) {
      ElMessage.error('xener_result.zip file does not exist')
    } else {
      ElMessage.error('Download failed')
    }
  } finally {
    downloading.value = false
  }
}

// 下载细分结果
async function handleRefineDownload() {
  if (!refineResult.value || !refineParams.value) {
    ElMessage.warning('Please generate refine result first')
    return
  }
  downloadingRefine.value = true
  try {
    const { cluster, celltype1, celltype2 } = refineParams.value
    // Defensive validation (Issue #13)
    if (
      cluster == null || typeof cluster !== 'number' ||
      !celltype1 || typeof celltype1 !== 'string' ||
      !celltype2 || typeof celltype2 !== 'string'
    ) {
      ElMessage.error('Refine parameter data incomplete')
      return
    }
    const celltypes = [celltype1, celltype2].sort((a, b) => a.localeCompare(b))
    const typeStr = celltypes.join('__')
    await downloadRefineResult(props.taskInfo.label, cluster, typeStr)
    ElMessage.success('Download successful')
  } catch (error) {
    console.error('Download failed:', error)
    if (error.response?.status === 404) {
      ElMessage.error('Refine result file does not exist')
    } else {
      ElMessage.error('Download failed')
    }
  } finally {
    downloadingRefine.value = false
  }
}

// 关闭对话框
function handleClose() {
  // 重置UMAP交互状态
  hoveredCell.value = null
  highlightedCelltype.value = null
  legendData.value = []
  tooltipStyle.value = {}
  // 取消悬停动画帧
  if (hoverRafId) {
    cancelAnimationFrame(hoverRafId)
    hoverRafId = null
  }
  // 重置状态
  clusters.value = []
  selectedCluster.value = null
  celltypes.value = []
  candidateCelltype1.value = null
  candidateCelltype2.value = null
  celltypeWeights.value = []
  refineResult.value = null
  umapData.value = null
  isRefining.value = false
  // 重置 Cluster Info 状态
  activeTab.value = 'overall'
  activatedCelltype.value = null
  bestHomoloList.value = []
  showAllUpstreamCelltype.value = null
  highlightPath.value = null
  dialogVisible.value = false
}
</script>

<style scoped>
.result-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.section {
  padding: 12px;
  background: #f5f7fa;
  border-radius: 4px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 12px;
  padding-bottom: 8px;
  border-bottom: 1px solid #e8e8e8;
}

.params-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.param-item {
  display: flex;
  gap: 8px;
  font-size: 13px;
}

.param-label {
  color: #606266;
}

.param-value {
  color: #303133;
}

.umap-container {
  width: 100%;
  height: 400px;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.umap-wrapper {
  display: flex;
  gap: 16px;
  align-items: flex-start;
}

.umap-canvas-container {
  flex: 1;
  position: relative;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  min-height: 400px;
}

.umap-canvas {
  max-width: 100%;
  display: block;
}

.umap-tooltip {
  position: absolute;
  background: rgba(0, 0, 0, 0.8);
  color: white;
  padding: 8px 12px;
  border-radius: 4px;
  font-size: 12px;
  pointer-events: none;
  z-index: 10;
  line-height: 1.6;
  white-space: nowrap;
}

.umap-legend {
  width: 150px;
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  padding: 12px;
}

.legend-title {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 8px;
  border-bottom: 1px solid #e8e8e8;
  padding-bottom: 8px;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 0;
  cursor: pointer;
  font-size: 12px;
  color: #606266;
  transition: all 0.2s;
}

.legend-item:hover {
  background: #f5f7fa;
}

.legend-item.active {
  background: #e8e8e8;
  font-weight: 500;
}

.legend-color {
  width: 12px;
  height: 12px;
  border-radius: 2px;
  flex-shrink: 0;
}

.legend-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.umap-error {
  color: #E53E3E;
  font-size: 13px;
}

.cluster-selector,
.refine-selector {
  display: flex;
  align-items: center;
  gap: 8px;
}

.selector-label {
  font-size: 13px;
  color: #606266;
}

.panel {
  background: #fff;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  padding: 12px;
}

.panel-title {
  font-size: 13px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 8px;
}

.gene-graph-container {
  height: 360px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #909399;
  overflow: auto;
}

.gene-graph-placeholder {
  width: 100%;
  overflow: auto;
}

.gene-graph-placeholder pre {
  font-size: 11px;
  color: #606266;
  white-space: pre-wrap;
  word-break: break-all;
}

.empty-text {
  color: #909399;
  font-size: 13px;
}

.error-text {
  color: #E53E3E;
  font-size: 12px;
  margin-top: 8px;
}

:deep(.el-dialog__header) {
  padding: 16px 20px;
  margin-right: 0;
  border-bottom: 1px solid #e8e8e8;
}

:deep(.el-dialog__title) {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

:deep(.el-dialog__body) {
  padding: 20px;
}

:deep(.el-table) {
  font-size: 12px;
}

:deep(.el-table .cell) {
  padding: 4px 8px;
}

:deep(.el-table__body-wrapper tr:hover) {
  background-color: #F7FAFC;
}

/* 按钮闪烁动画 */
@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(64, 158, 255, 0.7);
  }
  70% {
    box-shadow: 0 0 0 10px rgba(64, 158, 255, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(64, 158, 255, 0);
  }
}

.pulse-button:not(:disabled) {
  animation: pulse 1.5s infinite;
  border-color: #409EFF;
}

/* Result dialog - larger size with scroll */
:deep(.result-dialog) {
  max-height: 80vh;
}

:deep(.result-dialog .el-dialog__body) {
  padding: 20px;
  box-sizing: border-box;
}

.result-tabs {
  margin-top: -12px;
}

.cluster-info-container {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  box-sizing: border-box;
}

/* Left-right layout */
.lr-layout {
  display: flex;
  gap: 16px;
  width: 100%;
  box-sizing: border-box;
  align-items: stretch;
}

.left-tables {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 340px;
  flex-shrink: 0;
  box-sizing: border-box;
}

.right-graph {
  flex: 1;
  min-width: 0;
  width: auto;
}

/* Selector row */
.cluster-selector-row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  background: #fff;
}

.weight-panel,
.gene-homolo-panel {
  width: 100%;
  padding: 0;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  background: #fff;
  overflow: hidden;
}

.weight-panel .section-title,
.gene-homolo-panel .section-title {
  padding: 10px 12px;
  margin: 0;
  border-bottom: 1px solid #e8e8e8;
  font-size: 13px;
  font-weight: 600;
  color: #303133;
}

.weight-panel :deep(.el-table),
.gene-homolo-panel :deep(.el-table) {
  font-size: 12px;
}


.graph-panel {
  width: 100%;
  display: flex;
  flex-direction: column;
  padding: 0;
  border: 1px solid #e8e8e8;
  border-radius: 4px;
  background: #fff;
  box-sizing: border-box;
  flex-shrink: 0;
}

.graph-panel .section-title {
  padding: 10px 12px;
  margin: 0;
  border-bottom: 1px solid #e8e8e8;
  font-size: 13px;
  font-weight: 600;
  color: #303133;
}

.gene-graph-wrapper {
  padding: 12px;
  display: flex;
  justify-content: center;
  align-items: center;
  flex: 1;
  min-height: 0;
  box-sizing: border-box;
  width: 100%;
}

.gene-graph-container {
  display: flex;
  align-items: center;
  justify-content: center;
}

.graph-legend {
  float: right;
  font-size: 11px;
  font-weight: normal;
  color: #606266;
}

.legend-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-left: 8px;
  margin-right: 2px;
}

.gene-dot {
  background: #A8DADC;
}

.homolo-dot {
  background: #F4A261;
}

.celltype-dot {
  background: #E63946;
}

:deep(.celltype-table .activated-row td),
:deep(.gene-homolo-table .activated-row td) {
  background: #e6f7ff !important;
}

</style>
