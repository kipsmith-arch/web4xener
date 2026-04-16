<template>
  <el-dialog
    v-model="dialogVisible"
    :title="`结果展示 - ${taskInfo.label}`"
    width="900px"
    :close-on-click-modal="false"
    @close="handleClose"
  >
    <div class="result-container">
      <!-- 上半部分: 任务概览 -->
      <div class="section">
        <div class="section-title">任务参数</div>
        <div class="params-grid">
          <div class="param-item">
            <span class="param-label">提交时间:</span>
            <span class="param-value">{{ taskInfo.submitTime || '-' }}</span>
          </div>
          <div class="param-item">
            <span class="param-label">组织:</span>
            <span class="param-value">{{ taskInfo.organ || '-' }}</span>
          </div>
          <div class="param-item">
            <span class="param-label">参考物种:</span>
            <span class="param-value">{{ taskInfo.modelSpecies?.join(', ') || '-' }}</span>
          </div>
          <div class="param-item">
            <span class="param-label">Cluster Key:</span>
            <span class="param-value">{{ taskInfo.clusterKey || 'leiden' }}</span>
          </div>
        </div>

        <div class="section-title" style="margin-top: 16px;">UMAP可视化</div>
        <div class="umap-wrapper">
          <div class="umap-canvas-container" v-loading="loadingUmap">
            <div v-if="umapError" class="umap-error">{{ umapError }}</div>
            <canvas
              ref="umapCanvas"
              class="umap-canvas"
              @mousemove="handleUmapHover"
              @mouseleave="hideTooltip"
            ></canvas>
            <!-- 悬浮提示框 -->
            <div v-if="hoveredCell" class="umap-tooltip" :style="tooltipStyle">
              <div>细胞索引: {{ hoveredCell.index }}</div>
              <div>UMAP_1: {{ hoveredCell.umap1.toFixed(4) }}</div>
              <div>UMAP_2: {{ hoveredCell.umap2.toFixed(4) }}</div>
              <div>细胞类型: {{ hoveredCell.celltype }}</div>
            </div>
          </div>
          <!-- 图例 -->
          <div class="umap-legend">
            <div class="legend-title">细胞类型</div>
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
          下载 xener_result.zip
        </el-button>
      </div>

      <!-- 下半部分: 细分功能 -->
      <div class="section">
        <div class="section-title">细分功能</div>

        <!-- 第一行: 簇选择和权重表格 -->
        <el-row :gutter="16">
          <el-col :span="8">
            <div class="cluster-selector">
              <span class="selector-label">选择簇ID:</span>
              <el-select
                v-model="selectedCluster"
                placeholder="请选择簇ID"
                style="width: 200px;"
                :disabled="isRefining"
                clearable
                @change="handleClusterChange"
                @clear="handleClusterClear"
              >
                <el-option
                  v-for="cluster in clusters"
                  :key="cluster"
                  :label="`簇 ${cluster}`"
                  :value="cluster"
                />
              </el-select>
            </div>
          </el-col>
        </el-row>

        <el-row :gutter="16" style="margin-top: 16px;">
          <!-- 细胞类型权重表格 -->
          <el-col :span="12">
            <div class="panel">
              <div class="panel-title">细胞类型权重</div>
              <el-table
                v-if="celltypeWeights.length > 0"
                :data="celltypeWeights"
                style="width: 100%"
                :row-height="36"
                v-loading="loadingWeights"
                :default-sort="{ prop: 'init_weight', order: 'descending' }"
              >
                <el-table-column prop="celltype" label="细胞类型" />
                <el-table-column prop="init_weight" label="权重" sortable width="80">
                  <template #default="{ row }">
                    {{ row.init_weight.toFixed(4) }}
                  </template>
                </el-table-column>
                <el-table-column prop="cluster_count" label="细胞数" sortable width="80" />
              </el-table>
              <div v-else-if="!loadingWeights && selectedCluster" class="no-data-tip">
                暂无细胞类型权重数据
              </div>
              <div v-else class="no-data-tip">
                请先选择一个簇
              </div>
              <el-button
                type="primary"
                size="small"
                :disabled="celltypeWeights.length === 0"
                :loading="downloadingCelltypeWeight"
                @click="handleDownloadCelltypeWeight"
                style="margin-top: 8px;"
              >
                下载 celltype_weight.zip
              </el-button>
            </div>
          </el-col>

          <!-- 基因-细胞类型关系图 -->
          <el-col :span="12">
            <div class="panel">
              <div class="panel-title">基因-细胞类型关系图</div>
              <div
                ref="geneGraphContainer"
                class="gene-graph-container"
                v-loading="loadingGeneGraph"
                empty-text="请先选择簇"
              >
                <div v-if="!selectedCluster" class="empty-text">请先选择簇</div>
              </div>
              <el-button
                type="primary"
                size="small"
                :disabled="!selectedCluster"
                :loading="downloadingGeneGraph"
                @click="handleDownloadGeneGraph"
                style="margin-top: 8px;"
              >
                下载关系图
              </el-button>
            </div>
          </el-col>
        </el-row>

        <!-- 第二行: 细分候选选择 -->
        <el-row :gutter="16" style="margin-top: 16px;">
          <el-col :span="24">
            <div class="refine-selector">
              <span class="selector-label">细分候选:</span>
              <el-select
                v-model="candidateCelltype1"
                placeholder="请选择细胞类型1"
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
                placeholder="请选择细胞类型2"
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
              >
                {{ isRefining ? '细分中...' : '生成细分' }}
              </el-button>
            </div>
            <div v-if="generateError" class="error-text">{{ generateError }}</div>
          </el-col>
        </el-row>

        <!-- 细分结果UMAP -->
        <el-row v-if="refineResult" :gutter="16" style="margin-top: 16px;">
          <el-col :span="24">
            <div class="panel" v-loading="refineLoading">
              <div class="panel-title">细分结果</div>
              <canvas ref="refineCanvas" class="umap-canvas"></canvas>
              <el-button
                type="primary"
                size="small"
                :loading="downloadingRefine"
                @click="handleRefineDownload"
                style="margin-top: 12px;"
              >
                下载细分结果
              </el-button>
            </div>
          </el-col>
        </el-row>
      </div>
    </div>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage } from 'element-plus'
import * as d3 from 'd3'
import axios from 'axios'
import {
  getClusters,
  getCelltypes,
  getCelltypeWeight,
  getGeneGraph,
  getUmapData,
  refineCluster,
  getRefineUmapData,
  downloadXenerResult,
  downloadCelltypeWeight,
  downloadGeneGraph,
  downloadRefineResult
} from '../api/results.js'

// 固定颜色色板
const COLORS = [
  '#E63946', '#457B9D', '#2A9D8F', '#E9C46A', '#F4A261',
  '#264653', '#8AB17D', '#BABB74', '#1D3557', '#A8DADC'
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

// 簇选择
const clusters = ref([])
const clusterKey = ref('leiden')
const selectedCluster = ref(null)

// 细胞类型
const celltypes = ref([])
const candidateCelltype1 = ref(null)
const candidateCelltype2 = ref(null)

// 权重表格
const celltypeWeights = ref([])
const loadingWeights = ref(false)

// 基因关系图
const geneGraphContainer = ref(null)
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

// 加载状态
const downloading = ref(false)
const downloadingRefine = ref(false)
const downloadingGeneGraph = ref(false)
const downloadingCelltypeWeight = ref(false)
const generating = ref(false)
const isRefining = ref(false)
const generateError = ref('')

// D3 力导向图 simulation 引用，用于防止内存泄漏
let geneGraphSimulation = null

// 进行中的请求 AbortController，用于取消过时请求
let pendingClusterController = null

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
    console.error('加载初始数据失败:', error)
    ElMessage.error('加载数据失败')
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
    console.error('加载UMAP数据失败:', error)
    umapError.value = '加载UMAP数据失败'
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

// 加载细分UMAP数据
async function loadRefineUmapData(taskId) {
  if (!refineParams.value) return

  refineLoading.value = true
  try {
    const data = await getRefineUmapData(
      taskId,
      refineParams.value.cluster,
      refineParams.value.celltype1,
      refineParams.value.celltype2
    )
    refineResult.value = data
    // 渲染细分UMAP
    renderRefineUmap(refineCanvas.value, data)
  } catch (error) {
    console.error('加载细分UMAP数据失败:', error?.message || error)
    ElMessage.error('加载细分结果失败')
  } finally {
    refineLoading.value = false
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
    return {
      index: closestIndex,
      umap1: umap1[closestIndex],
      umap2: umap2[closestIndex],
      celltype: celltypes[closestIndex]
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
  const margin = { top: 10, right: 20, bottom: 30, left: 40 }
  const plotWidth = width - margin.left - margin.right
  const plotHeight = height - margin.top - margin.bottom

  canvas.width = width
  canvas.height = height

  // 清空画布
  ctx.clearRect(0, 0, width, height)

  const umap1 = data.umap.UMAP_1
  const umap2 = data.umap.UMAP_2
  const refineCelltypes = data.celltypes

  // 计算范围
  if (!umap1.length || !umap2.length) return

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

  // 绘制点
  for (let i = 0; i < umap1.length; i++) {
    if (isNaN(umap1[i]) || isNaN(umap2[i])) continue

    const x = ((umap1[i] - xMin) / xRange) * plotWidth + margin.left
    const y = height - margin.bottom - ((umap2[i] - yMin) / yRange) * plotHeight

    const color = colorMap[refineCelltypes[i]] || '#999999'

    ctx.fillStyle = color
    ctx.globalAlpha = 1
    ctx.beginPath()
    ctx.arc(x, y, 2, 0, Math.PI * 2)
    ctx.fill()
  }

  ctx.globalAlpha = 1

  // 绘制坐标轴
  ctx.strokeStyle = '#666666'
  ctx.lineWidth = 1
  ctx.fillStyle = '#666666'
  ctx.font = '10px Arial'

  // X轴
  ctx.beginPath()
  ctx.moveTo(margin.left, height - margin.bottom)
  ctx.lineTo(width - margin.right, height - margin.bottom)
  ctx.stroke()

  // Y轴
  ctx.beginPath()
  ctx.moveTo(margin.left, height - margin.bottom)
  ctx.lineTo(margin.left, margin.top)
  ctx.stroke()

  // X轴刻度和标签
  const xTicks = 5
  for (let i = 0; i <= xTicks; i++) {
    const x = margin.left + (i / xTicks) * plotWidth
    const value = xMin + (i / xTicks) * xRange
    ctx.beginPath()
    ctx.moveTo(x, height - margin.bottom)
    ctx.lineTo(x, height - margin.bottom + 4)
    ctx.stroke()
    ctx.textAlign = 'center'
    ctx.fillText(value.toFixed(2), x, height - margin.bottom + 14)
  }

  // Y轴刻度和标签
  const yTicks = 5
  for (let i = 0; i <= yTicks; i++) {
    const y = height - margin.bottom - (i / yTicks) * plotHeight
    const value = yMin + (i / yTicks) * yRange
    ctx.beginPath()
    ctx.moveTo(margin.left - 4, y)
    ctx.lineTo(margin.left, y)
    ctx.stroke()
    ctx.textAlign = 'right'
    ctx.fillText(value.toFixed(2), margin.left - 6, y + 3)
  }

  // 轴标签
  ctx.font = '11px Arial'
  ctx.textAlign = 'center'
  ctx.fillText('UMAP_1', width / 2, height - 4)

  ctx.save()
  ctx.translate(12, height / 2)
  ctx.rotate(-Math.PI / 2)
  ctx.fillText('UMAP_2', 0, 0)
  ctx.restore()
}

// 簇选择变化
async function handleClusterChange(cluster) {
  // 清除细胞类型高亮（簇高亮和细胞类型高亮互斥）
  highlightedCelltype.value = null

  if (!cluster) return

  // 校验 cluster 类型 (Issue #12)
  if (typeof cluster !== 'number' || !Number.isInteger(cluster) || cluster < 0) {
    console.error('无效的簇ID:', cluster)
    ElMessage.error('无效的簇ID')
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

  // 停止旧的 geneGraph simulation
  if (geneGraphSimulation) {
    geneGraphSimulation.stop()
    geneGraphSimulation = null
  }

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
    ElMessage.error('加载权重数据失败')
  } finally {
    loadingWeights.value = false
    pendingClusterController = null
  }

  // 加载基因关系图
  loadingGeneGraph.value = true
  try {
    const taskId = props.taskInfo.label
    const xmlContent = await getGeneGraph(taskId, cluster)
    renderGeneGraph(xmlContent)
  } catch (error) {
    if (axios.isCancel(error)) return
    console.error('加载基因关系图失败:', error)
    if (geneGraphContainer.value) {
      // 使用 textContent 防止 XSS
      geneGraphContainer.value.textContent = '加载基因关系图失败'
    }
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
  // 停止 geneGraph simulation
  if (geneGraphSimulation) {
    geneGraphSimulation.stop()
    geneGraphSimulation = null
  }
  // 清除基因关系图容器内容
  if (geneGraphContainer.value) {
    d3.select(geneGraphContainer.value).selectAll('*').remove()
  }
  // 重新渲染UMAP，无高亮
  if (umapData.value) {
    renderUmap(umapCanvas.value, umapData.value, null, null)
  }
}

// 候选变化
function handleCandidateChange() {
  generateError.value = ''

  // 检查是否选择了相同的细胞类型
  if (candidateCelltype1.value && candidateCelltype2.value) {
    if (candidateCelltype1.value === candidateCelltype2.value) {
      generateError.value = '两个候选细胞类型不能相同'
    }
  }
}

// 渲染基因关系图 (使用D3.js力导向图)
function renderGeneGraph(xmlContent) {
  if (!geneGraphContainer.value) return

  // 停止旧的 simulation，防止内存泄漏
  if (geneGraphSimulation) {
    geneGraphSimulation.stop()
    geneGraphSimulation = null
  }

  // 清空容器
  d3.select(geneGraphContainer.value).selectAll('*').remove()

  // 解析XML数据
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlContent, 'text/xml')

  // 检查XML解析错误
  if (xmlDoc.querySelectorAll('parsererror').length > 0) {
    console.error('XML解析失败:', xmlDoc.querySelector('parsererror').textContent)
    // 使用 textContent 防止 XSS
    geneGraphContainer.value.textContent = '关系图数据格式错误'
    return
  }

  // 提取节点和边
  const nodes = []
  const links = []
  const nodeMap = {}

  // 解析节点 (基因和细胞类型)
  xmlDoc.querySelectorAll('node').forEach(node => {
    const id = node.getAttribute('id')
    const type = node.getAttribute('type') || 'gene'
    const label = node.querySelector('label')?.textContent || id
    const weight = parseFloat(node.querySelector('weight')?.textContent) || 1

    const nodeObj = { id, type, label, weight }
    nodes.push(nodeObj)
    nodeMap[id] = nodeObj
  })

  // 解析边 (关系)
  xmlDoc.querySelectorAll('edge').forEach(edge => {
    const source = edge.getAttribute('source')
    const target = edge.getAttribute('target')
    const weight = parseFloat(edge.querySelector('weight')?.textContent) || 1

    if (nodeMap[source] && nodeMap[target]) {
      links.push({ source, target, weight })
    }
  })

  if (nodes.length === 0) {
    // 使用 textContent 防止 XSS
    geneGraphContainer.value.textContent = '关系图数据为空'
    return
  }

  // 创建D3力导向图
  const container = geneGraphContainer.value
  const width = container.clientWidth || 350
  const height = 250

  const svg = d3.select(container)
    .append('svg')
    .attr('width', width)
    .attr('height', height)
    .attr('viewBox', [0, 0, width, height])

  // 定义缩放行为
  const zoom = d3.zoom()
    .scaleExtent([0.5, 3])
    .on('zoom', (event) => {
      g.attr('transform', event.transform)
    })

  svg.call(zoom)

  const g = svg.append('g')

  // 创建力导向模拟
  geneGraphSimulation = d3.forceSimulation(nodes)
    .force('link', d3.forceLink(links).id(d => d.id).distance(60))
    .force('charge', d3.forceManyBody().strength(-150))
    .force('center', d3.forceCenter(width / 2, height / 2))
    .force('collision', d3.forceCollide().radius(20))

  // 绘制边
  const link = g.append('g')
    .attr('class', 'links')
    .selectAll('line')
    .data(links)
    .join('line')
    .attr('stroke', '#999')
    .attr('stroke-opacity', 0.6)
    .attr('stroke-width', d => Math.sqrt(d.weight) * 2)

  // 绘制节点
  const node = g.append('g')
    .attr('class', 'nodes')
    .selectAll('g')
    .data(nodes)
    .join('g')
    .call(d3.drag()
      .on('start', dragstarted)
      .on('drag', dragged)
      .on('end', dragended))

  // 节点圆形
  node.append('circle')
    .attr('r', d => 5 + d.weight * 8)
    .attr('fill', d => d.type === 'gene' ? '#457B9D' : '#2A9D8F')
    .attr('stroke', '#fff')
    .attr('stroke-width', 1.5)

  // 节点标签
  node.append('text')
    .text(d => d.label.length > 10 ? d.label.substring(0, 10) + '...' : d.label)
    .attr('x', 8)
    .attr('y', 4)
    .attr('font-size', '9px')
    .attr('fill', '#333')

  // 悬停提示
  node.append('title')
    .text(d => `${d.label}\n类型: ${d.type}\n权重: ${d.weight.toFixed(4)}`)

  // 更新位置
  geneGraphSimulation.on('tick', () => {
    link
      .attr('x1', d => d.source.x)
      .attr('y1', d => d.source.y)
      .attr('x2', d => d.target.x)
      .attr('y2', d => d.target.y)

    node.attr('transform', d => `translate(${d.x},${d.y})`)
  })

  // 拖拽函数
  function dragstarted(event) {
    if (!event.active) geneGraphSimulation.alphaTarget(0.3).restart()
    event.subject.fx = event.subject.x
    event.subject.fy = event.subject.y
  }

  function dragged(event) {
    event.subject.fx = event.x
    event.subject.fy = event.y
  }

  function dragended(event) {
    if (!event.active) geneGraphSimulation.alphaTarget(0)
    event.subject.fx = null
    event.subject.fy = null
  }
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
      ElMessage.success('细分分析完成')
      // 保存细分参数
      refineParams.value = {
        cluster: selectedCluster.value,
        celltype1: candidateCelltype1.value,
        celltype2: candidateCelltype2.value
      }
      // 加载并显示细分UMAP结果
      await loadRefineUmapData(taskId)
    } else {
      generateError.value = result.error || '细分分析失败'
      ElMessage.error(result.error || '细分分析失败')
    }
  } catch (error) {
    console.error('生成细分失败:', error)
    generateError.value = error.response?.data?.detail || '生成细分失败'
    ElMessage.error(error.response?.data?.detail || '生成细分失败')
  } finally {
    isRefining.value = false
    generating.value = false
  }
}

// 下载结果
async function downloadResult() {
  downloading.value = true
  try {
    await downloadXenerResult(taskInfo.value.label)
    ElMessage.success('下载成功')
  } catch (error) {
    console.error('下载失败:', error)
    if (error.response?.status === 404) {
      ElMessage.error('xener_result.zip 文件不存在')
    } else {
      ElMessage.error('下载失败')
    }
  } finally {
    downloading.value = false
  }
}

// 下载细分结果
async function handleRefineDownload() {
  if (!refineResult.value || !refineParams.value) {
    ElMessage.warning('请先生成细分结果')
    return
  }
  downloadingRefine.value = true
  try {
    const { cluster, celltype1, celltype2 } = refineParams.value
    // 防御性校验 (Issue #13)
    if (
      cluster == null || typeof cluster !== 'number' ||
      !celltype1 || typeof celltype1 !== 'string' ||
      !celltype2 || typeof celltype2 !== 'string'
    ) {
      ElMessage.error('细分参数数据不完整')
      return
    }
    const celltypes = [celltype1, celltype2].sort((a, b) => a.localeCompare(b))
    const typeStr = celltypes.join('__')
    await downloadRefineResult(taskInfo.value.label, cluster, typeStr)
    ElMessage.success('下载成功')
  } catch (error) {
    console.error('下载失败:', error)
    if (error.response?.status === 404) {
      ElMessage.error('细分结果文件不存在')
    } else {
      ElMessage.error('下载失败')
    }
  } finally {
    downloadingRefine.value = false
  }
}

// 下载基因-细胞类型关系图
async function handleDownloadGeneGraph() {
  if (!selectedCluster.value) {
    ElMessage.warning('请先选择一个簇')
    return
  }
  downloadingGeneGraph.value = true
  try {
    await downloadGeneGraph(taskInfo.value.label, selectedCluster.value)
    ElMessage.success('下载成功')
  } catch (error) {
    console.error('下载失败:', error)
    if (error.response?.status === 404) {
      ElMessage.error('关系图文件不存在')
    } else {
      ElMessage.error('下载失败')
    }
  } finally {
    downloadingGeneGraph.value = false
  }
}

// 下载细胞类型权重
async function handleDownloadCelltypeWeight() {
  if (celltypeWeights.value.length === 0) {
    ElMessage.warning('暂无细胞类型权重数据可下载')
    return
  }
  downloadingCelltypeWeight.value = true
  try {
    await downloadCelltypeWeight(taskInfo.value.label)
    ElMessage.success('下载成功')
  } catch (error) {
    console.error('下载失败:', error)
    if (error.response?.status === 404) {
      ElMessage.error('celltype_weight.zip 文件不存在')
    } else {
      ElMessage.error('下载失败')
    }
  } finally {
    downloadingCelltypeWeight.value = false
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
  min-height: 200px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: #909399;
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
</style>
