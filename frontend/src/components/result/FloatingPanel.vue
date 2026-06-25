<template>
  <div
    ref="panelRef"
    class="floating-panel"
    data-testid="floating-panel"
    :style="panelStyle"
  >
    <!-- Drag Handle Header -->
    <div
      class="panel-header"
      data-testid="floating-panel-header"
      @mousedown="startDrag"
      @touchstart="startDrag"
    >
      <span class="panel-title">{{ t('floatingPanel.title') }}</span>
      <div
        class="panel-view-switch"
        data-testid="view-switcher"
      >
        <span
          v-for="(view, idx) in views"
          :key="view"
        >
          <span
            v-if="idx > 0"
            class="view-switch-sep"
          >|</span>
          <span
            class="view-switch-text"
            :class="{ active: view === activeView }"
            :data-testid="`view-btn-${view}`"
            @click.stop="handleViewSwitch(view)"
          >{{ viewLabels[view] || view }}</span>
        </span>
      </div>
      <span
        data-testid="floating-panel-collapse-btn"
        class="panel-collapse-btn"
        :title="isCollapsed ? t('floatingPanel.expand') : t('floatingPanel.collapse')"
        @click.stop="toggleCollapse"
      >{{ isCollapsed ? '▼' : '▲' }}</span>
    </div>

    <!-- Panel Content -->
    <div
      v-show="!isCollapsed"
      class="panel-content"
    >
      <!-- Legend Panel -->
      <div
        class="panel-section"
        data-testid="panel-legend"
      >
        <div
          class="section-header"
          @click="toggleSection('legend')"
        >
          <span>{{ t('floatingPanel.legend') }}</span>
          <span class="section-toggle">{{ legendOpen ? '−' : '+' }}</span>
        </div>
        <div
          v-show="legendOpen"
          class="section-content"
        >
          <div
            v-for="item in legendItems"
            :key="item.celltype"
            class="legend-item"
            :class="{ active: highlightedCelltype === item.celltype, inactive: !item.active }"
            @click="handleLegendClick(item.celltype)"
          >
            <span
              class="legend-color"
              :style="{ backgroundColor: item.color }"
            />
            <span class="legend-label">{{ item.celltype }}</span>
          </div>
          <div
            v-if="legendItems.length === 0"
            class="empty-text"
          >
            {{ t('floatingPanel.legendEmpty') }}
          </div>
        </div>
      </div>

      <!-- Parameters Panel -->
      <div
        class="panel-section"
        data-testid="panel-params"
      >
        <div
          class="section-header"
          @click="toggleSection('params')"
        >
          <span>{{ t('floatingPanel.params') }}</span>
          <span class="section-toggle">{{ paramsOpen ? '−' : '+' }}</span>
        </div>
        <div
          v-show="paramsOpen"
          class="section-content"
        >
          <div class="param-row">
            <span class="param-label">Organ:</span>
            <span class="param-value">{{ taskDetail?.organ || '-' }}</span>
          </div>
          <div class="param-row">
            <span class="param-label">Species:</span>
            <span class="param-value">{{ formattedSpecies }}</span>
          </div>
          <div class="param-row">
            <span class="param-label">Cluster Key:</span>
            <span class="param-value">{{ taskDetail?.cluster_key || '-' }}</span>
          </div>
          <div class="param-row">
            <span class="param-label">{{ t('floatingPanel.paramsSubmitTime') }}</span>
            <span class="param-value">{{ formatDate(taskDetail?.submitTime) }}</span>
          </div>
        </div>
      </div>

      <!-- Weights Panel -->
      <div
        class="panel-section"
        data-testid="panel-weights"
      >
        <div
          class="section-header"
          @click="toggleSection('weights')"
        >
          <span>{{ t('floatingPanel.weights') }}</span>
          <span class="section-toggle">{{ weightsOpen ? '−' : '+' }}</span>
        </div>
        <div
          v-show="weightsOpen"
          class="section-content"
        >
          <div v-if="weightsLoading">
            <el-skeleton :rows="3" />
          </div>
          <div
            v-else-if="weightsError"
            class="error-text"
          >
            {{ weightsError }}
          </div>
          <div
            v-else-if="(weightsData || []).length === 0"
            class="empty-text"
          >
            {{ t('floatingPanel.weightsEmpty') }}
          </div>
          <el-table
            v-else
            :data="weightsData"
            size="small"
            :max-height="tableMaxHeight"
            style="width: 100%"
            data-testid="weight-table"
            :row-class-name="weightRowClassName"
            @row-click="handleWeightRowClick"
          >
            <el-table-column
              prop="celltype"
              label="Celltype"
            />
            <el-table-column
              prop="init_weight"
              label="Init_weight"
              sortable
            >
              <template #default="{ row: rowData }">
                <div
                  class="weight-bar-cell"
                  :style="{ '--bar-pct': `${((rowData?.init_weight || 0) / maxWeight) * 100}%` }"
                >
                  <span class="weight-bar-fill" />
                  <span class="weight-bar-text">{{ rowData?.init_weight?.toFixed(4) || '-' }}</span>
                </div>
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>

      <!-- Best Homolo Panel -->
      <div
        class="panel-section"
        data-testid="panel-best-homolo"
      >
        <div
          class="section-header"
          @click="toggleSection('bestHomolo')"
        >
          <span>{{ t('floatingPanel.bestHomolo') }}</span>
          <span class="section-toggle">{{ bestHomoloOpen ? '−' : '+' }}</span>
        </div>
        <div
          v-show="bestHomoloOpen"
          class="section-content"
        >
          <div
            v-if="!graphUpstream"
            class="empty-text"
          >
            {{ t('floatingPanel.bestHomoloEmptySelect') }}
          </div>
          <div
            v-else-if="bestHomoloList.length === 0"
            class="empty-text"
          >
            {{ t('floatingPanel.bestHomoloEmptyNoUpstream') }}
          </div>
          <el-table
            v-else
            :data="bestHomoloList"
            size="small"
            :max-height="tableMaxHeight"
            style="width: 100%"
            data-testid="best-homolo-table"
            :row-class-name="bestHomoloRowClassName"
            @row-click="handleBestHomoloRowClick"
          >
            <el-table-column
              prop="gene"
              label="Gene"
            />
            <el-table-column
              prop="homolo"
              label="Best Homolo"
            />
          </el-table>
        </div>
      </div>

      <!-- Subcluster Panel -->
      <div
        class="panel-section"
        data-testid="panel-subcluster"
      >
        <div
          class="section-header"
          @click="toggleSection('subcluster')"
        >
          <span>{{ t('floatingPanel.subcluster') }}</span>
          <span class="section-toggle">{{ subclusterOpen ? '−' : '+' }}</span>
        </div>
        <div
          v-show="subclusterOpen"
          class="section-content"
        >
          <div class="subcluster-controls">
            <el-select
              v-model="subclusterCelltype1"
              :placeholder="t('floatingPanel.subclusterPlaceholder1')"
              size="small"
              style="width: 100%; margin-bottom: 8px"
              :disabled="subclusterLoading"
              filterable
              :placement="selectPlacement"
            >
              <el-option
                v-for="ct in celltype1Options"
                :key="ct"
                :label="ct"
                :value="ct"
              >
                <div
                  class="weight-bar-option"
                  :style="{ '--bar-pct': `${((weightMap[ct] || 0) / maxWeight) * 100}%` }"
                >
                  <span class="weight-bar-fill" />
                  <span class="weight-bar-label">{{ ct }}</span>
                  <span class="weight-bar-value">{{ (weightMap[ct] || 0).toFixed(4) }}</span>
                </div>
              </el-option>
            </el-select>
            <el-select
              v-model="subclusterCelltype2"
              :placeholder="t('floatingPanel.subclusterPlaceholder2')"
              size="small"
              style="width: 100%; margin-bottom: 8px"
              :disabled="subclusterLoading"
              filterable
              :placement="selectPlacement"
            >
              <el-option
                v-for="ct in celltype2Options"
                :key="ct"
                :label="ct"
                :value="ct"
              >
                <div
                  class="weight-bar-option"
                  :style="{ '--bar-pct': `${((weightMap[ct] || 0) / maxWeight) * 100}%` }"
                >
                  <span class="weight-bar-fill" />
                  <span class="weight-bar-label">{{ ct }}</span>
                  <span class="weight-bar-value">{{ (weightMap[ct] || 0).toFixed(4) }}</span>
                </div>
              </el-option>
            </el-select>
            <el-button
              type="primary"
              size="small"
              :disabled="!canGenerateSubcluster || subclusterLoading"
              :loading="subclusterLoading"
              style="width: 100%"
              @click="generateSubcluster"
            >
              {{ t('floatingPanel.subclusterGenerate') }}
            </el-button>
            <el-button
              v-if="subclusterUmapData"
              type="success"
              size="small"
              :loading="subclusterSaveLoading"
              :disabled="subclusterSaved"
              style="width: 100%; margin-top: 8px"
              @click="saveSubclusterToGlobal"
            >
              {{ subclusterSaved ? t('floatingPanel.subclusterSaved') : t('floatingPanel.subclusterSave') }}
            </el-button>
          </div>
          <div
            v-if="subclusterError"
            class="error-text"
          >
            {{ subclusterError }}
          </div>
          <canvas
            v-if="subclusterUmapData"
            ref="subclusterCanvasRef"
            class="subcluster-umap"
            data-testid="subcluster-umap"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import * as d3 from 'd3'
import { ElMessage } from 'element-plus'
import { getCelltypeWeight, getRefineUmapData, saveRefineToGlobal } from '@/api/results'
import { formatSpecies } from '@/utils/format.js'

const { t } = useI18n()

// 表格最大高度 (px) —— weights 与 bestHomolo 统一设定
const tableMaxHeight = 280

const props = defineProps({
  taskId: {
    type: [String, Number],
    default: null,
  },
  taskDetail: {
    type: Object,
    default: null,
  },
  celltypes: {
    type: Array,
    default: () => [],
  },
  activeCelltypes: {
    type: Set,
    default: null,
  },
  selectedCelltype: {
    type: String,
    default: null,
  },
  selectedCluster: {
    type: [String, Number],
    default: null,
  },
  // Externally-driven highlight (single source of truth lives in ResultPage).
  // Synced into internal highlightedCelltype so canvas-originated highlights
  // reflect as the active legend row here.
  highlight: {
    type: String,
    default: null,
  },
  // Externally-driven graph expansion target (single source of truth lives in
  // ResultPage as graphUpstreamCelltype, also set by graph node clicks). Used to
  // reflect the currently-expanded celltype as the active weight-table row.
  graphUpstream: {
    type: String,
    default: null,
  },
  // Best-homolo rows for the currently-expanded celltype (computed in ResultPage
  // from the gene-graph XML). Display-only; row clicks drive graph State3 via emit.
  bestHomoloList: {
    type: Array,
    default: () => [],
  },
  // Externally-driven State3 path target {gene, homolo, celltype} (single source of
  // truth in ResultPage). Used to reflect the active best-homolo row.
  highlightPath: {
    type: Object,
    default: null,
  },
  colorMap: {
    type: Object,
    default: null,
  },
  activeView: {
    type: String,
    default: 'umap',
  },
})

const emit = defineEmits(['celltype-click', 'highlight-change', 'graph-expand-change', 'highlight-path-change', 'refine-saved', 'view-change'])

// View-switcher (embedded in panel header)
const views = ['umap', 'graph', 'table']
const viewLabels = { umap: 'UMAP', graph: 'Graph', table: 'Table' }

function handleViewSwitch(view) {
  if (view === props.activeView) return
  emit('view-change', view)
}

// Panel state
const panelRef = ref(null)
const isCollapsed = ref(false)

// Drag state
const panelRightOffset = ref(20)
const panelY = ref(100)
const isDragging = ref(false)
const dragStartX = ref(0)
const dragStartY = ref(0)
const dragStartRightOffset = ref(0)
const dragPanelStartY = ref(0)

// Window width tracking (reactive, used by selectPlacement)
const PANEL_WIDTH = 280
const windowWidth = ref(window.innerWidth)

function handleResize() {
  windowWidth.value = window.innerWidth
}

// Section collapse state — initial: only legend expanded, all others collapsed
const legendOpen = ref(true)
const paramsOpen = ref(false)
const weightsOpen = ref(false)
const subclusterOpen = ref(false)
const bestHomoloOpen = ref(false)

// Legend state
const highlightedCelltype = ref(null)

// Weights data
const weightsData = ref([])
const weightsLoading = ref(false)
const weightsError = ref(null)

// Subcluster state
const subclusterCelltype1 = ref(null)
const subclusterCelltype2 = ref(null)
const subclusterLoading = ref(false)
const subclusterError = ref(null)
const subclusterUmapData = ref(null)
const subclusterCanvasRef = ref(null)
const subclusterSaved = ref(false)
const subclusterSaveLoading = ref(false)
let saveSession = 0

const panelStyle = computed(() => ({
  right: `${panelRightOffset.value}px`,
  top: `${panelY.value}px`,
}))

const legendItems = computed(() => {
  if (!props.celltypes || props.celltypes.length === 0) return []
  const scale = d3.scaleOrdinal(d3.schemeCategory10)
  return props.celltypes.map((ct, i) => ({
    celltype: ct,
    color: props.colorMap?.[ct] || scale(ct),
    active: !props.activeCelltypes || props.activeCelltypes.has(ct),
  }))
})

const weightMap = computed(() => {
  const map = {}
  weightsData.value.forEach(w => { map[w.celltype] = w.init_weight || 0 })
  return map
})

const maxWeight = computed(() => {
  if (weightsData.value.length === 0) return 1
  return Math.max(...weightsData.value.map(w => w.init_weight || 0), 0.0001)
})

const celltype1Options = computed(() => {
  const selected = subclusterCelltype2.value
  return weightsData.value.map(w => w.celltype).filter(ct => ct !== selected)
})

const celltype2Options = computed(() => {
  const selected = subclusterCelltype1.value
  return weightsData.value.map(w => w.celltype).filter(ct => ct !== selected)
})

// 下拉弹出方向：面板在右侧时向左弹出（left），在左侧时向右弹出（right）
const selectPlacement = computed(() => {
  const panelLeft = windowWidth.value - panelRightOffset.value - PANEL_WIDTH
  return panelLeft < windowWidth.value / 2 ? 'right' : 'left'
})

const canGenerateSubcluster = computed(() => {
  return subclusterCelltype1.value && subclusterCelltype2.value && subclusterCelltype1.value !== subclusterCelltype2.value
})

const formattedSpecies = computed(() => formatSpecies(props.taskDetail?.model_species))

function formatDate(dateStr) {
  if (!dateStr) return '-'
  try {
    return new Date(dateStr).toLocaleDateString('zh-CN')
  } catch {
    return dateStr
  }
}

function toggleCollapse() {
  isCollapsed.value = !isCollapsed.value
}

function toggleSection(name) {
  switch (name) {
    case 'legend': legendOpen.value = !legendOpen.value; break
    case 'params': paramsOpen.value = !paramsOpen.value; break
    case 'weights': weightsOpen.value = !weightsOpen.value; break
    case 'subcluster': subclusterOpen.value = !subclusterOpen.value; break
    case 'bestHomolo': bestHomoloOpen.value = !bestHomoloOpen.value; break
  }
}

function handleLegendClick(celltype) {
  const item = legendItems.value.find(it => it.celltype === celltype)
  if (item && !item.active) return
  if (highlightedCelltype.value === celltype) {
    highlightedCelltype.value = null
  } else {
    highlightedCelltype.value = celltype
  }
  emit('highlight-change', highlightedCelltype.value)
}

// Weight-table row click → drive graph expansion only (NOT UMAP highlight).
// Pure forwarder: the parent owns the toggle on graphUpstreamCelltype, so a
// click on the already-active row collapses it. Mirrors the legend/highlight
// channel but lands on the graph instead of the UMAP.
function handleWeightRowClick(row) {
  if (!row || !row.celltype) return
  emit('graph-expand-change', row.celltype)
}

// Active-row class: reflect the externally-driven graphUpstream (graph node
// clicks set it too) as the selected weight-table row.
function weightRowClassName({ row }) {
  return row && row.celltype === props.graphUpstream ? 'weight-row-active' : ''
}

// Best-homolo row click → drive graph State3 path highlight only. Pure forwarder:
// the parent owns the toggle on highlightPath (clicking the active row clears it).
function handleBestHomoloRowClick(row) {
  if (!row || !row.gene || !row.homolo) return
  emit('highlight-path-change', { gene: row.gene, homolo: row.homolo })
}

// Active-row class: reflect the externally-driven highlightPath (gene+homolo match;
// celltype is implied by the current expansion).
function bestHomoloRowClassName({ row }) {
  const hp = props.highlightPath
  return hp && row && row.gene === hp.gene && row.homolo === hp.homolo
    ? 'best-homolo-row-active'
    : ''
}

// Sync externally-driven highlight (canvas legend / parent) into internal state.
// Set-only — never emit here, or it would loop with the parent's binding.
watch(() => props.highlight, (val) => {
  const next = val || null
  if (highlightedCelltype.value !== next) highlightedCelltype.value = next
})

// Drag functionality
function startDrag(e) {
  e.preventDefault()
  isDragging.value = true

  const clientX = e.touches ? e.touches[0].clientX : e.clientX
  const clientY = e.touches ? e.touches[0].clientY : e.clientY

  dragStartX.value = clientX
  dragStartY.value = clientY
  dragStartRightOffset.value = panelRightOffset.value
  dragPanelStartY.value = panelY.value

  document.addEventListener('mousemove', onDrag)
  document.addEventListener('mouseup', stopDrag)
  document.addEventListener('touchmove', onDrag)
  document.addEventListener('touchend', stopDrag)
}

function onDrag(e) {
  if (!isDragging.value) return

  const clientX = e.touches ? e.touches[0].clientX : e.clientX
  const clientY = e.touches ? e.touches[0].clientY : e.clientY

  const deltaX = clientX - dragStartX.value
  const deltaY = clientY - dragStartY.value

  // 拖右 = 距右边缘减小 (同向)
  panelRightOffset.value = Math.max(0, dragStartRightOffset.value - deltaX)
  panelY.value = Math.max(0, dragPanelStartY.value + deltaY)
}

function stopDrag() {
  isDragging.value = false
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
  document.removeEventListener('touchmove', onDrag)
  document.removeEventListener('touchend', stopDrag)
}

function fetchWeights() {
  if (!props.taskId || !props.selectedCluster) return
  weightsLoading.value = true
  weightsError.value = null

  getCelltypeWeight(props.taskId, props.selectedCluster)
    .then(data => {
      // Sort by init_weight descending
      weightsData.value = (data.weights || []).sort(
        (a, b) => (b.init_weight || 0) - (a.init_weight || 0)
      )
    })
    .catch(() => {
      weightsError.value = t('floatingPanel.weightsLoadFailed')
    })
    .finally(() => {
      weightsLoading.value = false
    })
}

function renderSubclusterUmap(data) {
  const canvas = subclusterCanvasRef.value
  if (!canvas || !data) return

  const rect = canvas.getBoundingClientRect()
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(rect.width * dpr)
  canvas.height = Math.round(150 * dpr)
  canvas.style.width = rect.width + 'px'
  canvas.style.height = '150px'

  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.scale(dpr, dpr)

  const width = rect.width
  const height = 150

  ctx.clearRect(0, 0, width, height)

  const { umap, celltypes } = data
  if (!umap?.UMAP_1 || !umap.UMAP_2) return

  const points = umap.UMAP_1.map((_, i) => ({
    x: umap.UMAP_1[i],
    y: umap.UMAP_2[i],
    celltype: celltypes?.[i] || '',
  }))

  const xExtent = d3.extent(points, d => d.x)
  const yExtent = d3.extent(points, d => d.y)
  const xScale = d3.scaleLinear().domain(xExtent).range([10, width - 10])
  const yScale = d3.scaleLinear().domain(yExtent).range([height - 10, 10])
  const colorScale = d3.scaleOrdinal(d3.schemeCategory10)

  points.forEach(p => {
    ctx.beginPath()
    ctx.arc(xScale(p.x), yScale(p.y), 3.5, 0, Math.PI * 2)
    ctx.fillStyle = colorScale(p.celltype)
    ctx.globalAlpha = 0.7
    ctx.fill()
  })
  ctx.globalAlpha = 1
}

function generateSubcluster() {
  if (!canGenerateSubcluster.value || !props.taskId || !props.selectedCluster) return

  subclusterLoading.value = true
  subclusterError.value = null
  subclusterUmapData.value = null
  subclusterSaved.value = false

  // 复用 results API 模块: 正确传当前 cluster_id, 命中 GET /result/refine-umap
  // (自动算-if-missing 并返回 {umap, celltypes, cluster})
  return getRefineUmapData(
    props.taskId,
    props.selectedCluster,
    subclusterCelltype1.value,
    subclusterCelltype2.value,
  )
    .then(data => {
      subclusterUmapData.value = data
      nextTick(() => renderSubclusterUmap(data))
    })
    .catch(() => {
      subclusterError.value = t('floatingPanel.subclusterGenerateFailed')
    })
    .finally(() => {
      subclusterLoading.value = false
    })
}

function saveSubclusterToGlobal() {
  if (!props.taskId || !props.selectedCluster || subclusterSaveLoading.value) return

  // P13: 相同 celltype 选择保护
  const celltypes = [subclusterCelltype1.value ?? '', subclusterCelltype2.value ?? '']
    .filter(Boolean)
  if (celltypes.length === 2 && celltypes[0] === celltypes[1]) {
    ElMessage.warning(t('floatingPanel.subclusterSameType'))
    return
  }

  // 构建 type_str: 对两个 celltype 排序后用双下划线连接
  // 使用 compare 而非 localeCompare 避免区域设置相关的不一致
  celltypes.sort((a, b) => a < b ? -1 : a > b ? 1 : 0)
  const typeStr = celltypes.join('__')
  const session = ++saveSession

  subclusterSaveLoading.value = true

  return saveRefineToGlobal(props.taskId, props.selectedCluster, typeStr)
    .then(() => {
      if (session !== saveSession) return  // P6: 簇已切换，忽略过期结果
      subclusterSaved.value = true
      subclusterSaveLoading.value = false
      ElMessage.success(t('floatingPanel.subclusterSaveSuccess'))
      emit('refine-saved')
      fetchWeights()
    })
    .catch(() => {
      if (session !== saveSession) return  // P6: 簇已切换，忽略过期结果
      subclusterSaveLoading.value = false
      ElMessage.error(t('floatingPanel.subclusterSaveFailed'))
    })
}

watch([weightsOpen, subclusterOpen, () => props.selectedCluster], ([wOpen, sOpen, cluster]) => {
  // 触发时先清空, 避免旧 cluster celltype 残留闪烁
  // 权重表与细分候选共用 weightsData (当前簇 celltype_weight 行),
  // 任一小节展开 + 有 cluster 即加载
  weightsData.value = []
  weightsError.value = null
  if ((wOpen || sOpen) && cluster) {
    fetchWeights()
  }
})

watch([() => props.taskId, () => props.taskDetail], () => {
  weightsData.value = []
  weightsError.value = null
})

// 簇变更 → 重置细分保存状态（新簇的细分尚未保存）
watch(() => props.selectedCluster, () => {
  saveSession++  // P6: 使正在进行的保存请求失效
  subclusterSaved.value = false
  subclusterSaveLoading.value = false
  subclusterUmapData.value = null
  subclusterError.value = null
})

onMounted(() => {
  window.addEventListener('resize', handleResize)
})

onUnmounted(() => {
  stopDrag()
  window.removeEventListener('resize', handleResize)
})
</script>

<style scoped>
.floating-panel {
  --fp-table-max-height: 280px;
  position: absolute;
  width: 280px;
  max-height: calc(100vh - 120px);
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  z-index: 100;
  overflow: hidden;
  transition: width 0.3s;
  user-select: none;
  top: 16px;
  right: 16px;
  /* The panel sits at top-right and can stretch near full height.
     Default to letting pointer events pass through the container;
     re-enable on the actual interactive children below. */
  pointer-events: none;
}

/* Re-enable pointer events on the real interactive surfaces
   (header drag handle, buttons, selects, clickable sections, table). */
.floating-panel .panel-header,
.floating-panel .panel-content,
.floating-panel .panel-section,
.floating-panel .section-header,
.floating-panel .legend-item,
.floating-panel .subcluster-controls,
.floating-panel .subcluster-umap,
.floating-panel .el-table,
.floating-panel .el-button,
.floating-panel .el-select {
  pointer-events: auto;
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: var(--color-primary);
  color: var(--color-text-inverse);
  cursor: move;
}

.panel-title {
  font-size: 14px;
  font-weight: var(--font-weight-semibold);
  flex-shrink: 0;
  margin-right: 10px;
}

/* Text-based view switch: `UMAP | Graph | Table` */
.panel-view-switch {
  display: flex;
  align-items: center;
  gap: 0;
  flex-shrink: 0;
  margin-left: auto;
  margin-right: 8px;
  font-size: 12px;
  line-height: 1;
}

.view-switch-text {
  color: rgba(255, 255, 255, 0.5);
  cursor: pointer;
  user-select: none;
  padding: 2px 4px;
  border-radius: 3px;
  transition: color 0.15s, background 0.15s;
}

.view-switch-text:hover {
  color: rgba(255, 255, 255, 0.8);
  background: rgba(255, 255, 255, 0.12);
}

.view-switch-text.active {
  color: #FFE066;
  font-weight: 600;
  cursor: default;
  background: rgba(255, 255, 255, 0.15);
}

.view-switch-sep {
  color: rgba(255, 255, 255, 0.25);
  padding: 0 2px;
  user-select: none;
  pointer-events: none;
}

.panel-collapse-btn {
  flex-shrink: 0;
  font-size: 14px;
  color: rgba(255, 255, 255, 0.7);
  cursor: pointer;
  user-select: none;
  padding: 2px 6px;
  border-radius: 3px;
  line-height: 1;
  transition: color 0.15s, background 0.15s;
}

.panel-collapse-btn:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.15);
}

.panel-content {
  max-height: calc(100vh - 180px);
  overflow-y: auto;
}

.panel-section {
  border-bottom: 1px solid var(--color-border);
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 12px;
  background: var(--color-bg);
  cursor: pointer;
  font-size: 13px;
  font-weight: var(--font-weight-semibold);
  color: var(--color-accent);
}

.section-header:hover {
  background: var(--color-border-light);
}

.section-toggle {
  font-size: 16px;
  color: var(--color-text-muted);
}

.section-content {
  padding: 10px 12px;
  overflow: visible;
}

/* Legend styles */
.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 6px;
  cursor: pointer;
  border-radius: var(--radius-sm);
  transition: background var(--transition-fast);
}

.legend-item:hover {
  background: var(--color-border-light);
}

.legend-item.active {
  background: var(--color-border);
}

.legend-item.inactive {
  opacity: 0.35;
  cursor: default;
  pointer-events: none;
}

.legend-color {
  width: 12px;
  height: 12px;
  border-radius: var(--radius-full);
  flex-shrink: 0;
}

.legend-label {
  font-size: var(--font-size-sm);
  color: var(--color-text-secondary);
}

/* Parameter styles */
.param-row {
  display: flex;
  justify-content: space-between;
  padding: 4px 0;
  font-size: var(--font-size-sm);
}

.param-label {
  color: var(--color-text-muted);
}

.param-value {
  color: var(--color-primary);
  font-weight: var(--font-weight-medium);
}

/* Subcluster styles */
.subcluster-controls {
  padding-bottom: 8px;
}

.subcluster-umap {
  width: 100%;
  height: 150px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  margin-top: 8px;
}

/* Element Plus 全局 .el-button + .el-button { margin-left: 12px } 是水平排列用。
   细分区域的按钮是垂直堆叠 (width:100%)，该 margin-left 会让 "保存到全局" 按钮
   向右偏移 12px，破坏与上方 "生成细分" 按钮的左对齐。清零。 */
.subcluster-controls :deep(.el-button + .el-button) {
  margin-left: 0;
}

.empty-text,
.error-text {
  font-size: var(--font-size-sm);
  color: var(--color-text-muted);
  text-align: center;
  padding: 8px 0;
}

.error-text {
  color: var(--color-danger);
}

/* Weight-table rows are clickable (drive graph expansion); show pointer + active row. */
:deep([data-testid='weight-table'] .el-table__row) {
  cursor: pointer;
}

/* Active row = currently-expanded celltype. Use high specificity + !important so the
   selection stays visible even while the pointer hovers the row (el-table's own
   hover rule would otherwise override the background right where the user clicked). */
:deep(.el-table__body tr.weight-row-active > td.el-table__cell) {
  background-color: var(--color-primary-light) !important;
}

:deep(.el-table__body tr.weight-row-active:hover > td.el-table__cell) {
  background-color: var(--color-primary-lighter) !important;
}

/* Best-homolo rows are clickable (drive graph State3 path highlight); same
   pointer + active-row treatment as the weight table above. */
:deep([data-testid='best-homolo-table'] .el-table__row) {
  cursor: pointer;
}

:deep(.el-table__body tr.best-homolo-row-active > td.el-table__cell) {
  background-color: var(--color-primary-light) !important;
}

:deep(.el-table__body tr.best-homolo-row-active:hover > td.el-table__cell) {
  background-color: var(--color-primary-lighter) !important;
}

/* ---------- Weight background bars ---------- */

/* Shared bar fill — positioned absolutely behind text content */
.weight-bar-fill {
  position: absolute;
  inset: 0;
  width: var(--bar-pct);
  background: var(--color-primary-light);
  border-radius: 0 2px 2px 0;
  pointer-events: none;
}

/* --- Select dropdown option bar --- */
.weight-bar-option {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
  min-height: 22px;
  padding: 0 4px;
  overflow: hidden;
  border-radius: 2px;
}

.weight-bar-label {
  position: relative;
  z-index: 1;
  font-size: var(--font-size-sm);
  color: var(--color-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
  min-width: 0;
}

.weight-bar-value {
  position: relative;
  z-index: 1;
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
  flex-shrink: 0;
  margin-left: 8px;
}

/* --- Table cell bar --- */
.weight-bar-cell {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 20px;
  padding: 0 4px;
  overflow: hidden;
  border-radius: 2px;
}

.weight-bar-text {
  position: relative;
  z-index: 1;
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}
</style>