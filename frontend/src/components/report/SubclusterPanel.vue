<template>
  <div
    class="subcluster-panel"
    data-testid="subcluster-panel"
  >
    <!-- Empty state -->
    <div
      v-if="!store.canGenerateSubcluster && !subclusterUmapDataLocal && !error"
      data-testid="subcluster-empty"
    >
      <el-empty :description="$t('report.subcluster.empty')" />
    </div>

    <!-- Generate button -->
    <div class="subcluster-actions">
      <el-button
        :disabled="!store.canGenerateSubcluster || loading"
        :loading="loading"
        size="small"
        type="primary"
        data-testid="subcluster-generate-btn"
        @click="generateSubcluster"
      >
        {{ $t('report.subcluster.generate') }}
      </el-button>
    </div>

    <!-- Error state -->
    <div
      v-if="error"
      class="subcluster-error"
      data-testid="subcluster-error"
    >
      {{ error }}
    </div>

    <!-- UMAP Canvas -->
    <canvas
      v-if="subclusterUmapDataLocal"
      ref="subclusterCanvasRef"
      class="subcluster-umap"
      data-testid="subcluster-umap-canvas"
    />

    <!-- Save button -->
    <div
      v-if="subclusterUmapDataLocal"
      class="subcluster-save"
    >
      <el-button
        size="small"
        :type="saved ? 'success' : 'primary'"
        :disabled="saved || saveLoading"
        :loading="saveLoading"
        data-testid="subcluster-save-btn"
        @click="saveSubclusterToGlobal"
      >
        {{ saved ? $t('report.subcluster.saved') : $t('report.subcluster.save') }}
      </el-button>
    </div>
  </div>
</template>

<script setup>
import { ref, nextTick, watch, onUnmounted } from 'vue'
import { useReportStore } from '@/stores/report'
import { useI18n } from 'vue-i18n'
import { getRefineUmapData, saveRefineToGlobal } from '@/api/results'
import * as d3 from 'd3'

const store = useReportStore()
const emit = defineEmits(['saved'])
const { t } = useI18n()

// Lifecycle guard — prevent state updates after unmount
const isDestroyed = ref(false)
onUnmounted(() => { isDestroyed.value = true })

// Local state (not store) for UMAP data and control flags
const loading = ref(false)
const error = ref(null)
const subclusterUmapDataLocal = ref(null)
const saved = ref(false)
const saveLoading = ref(false)
const subclusterCanvasRef = ref(null)

// Track which cluster the current generate request was made for
const generatingCluster = ref(null)

// Reset state when selectedCluster changes
watch(() => store.selectedCluster, () => {
  if (isDestroyed.value) return
  subclusterUmapDataLocal.value = null
  error.value = null
  saved.value = false
  loading.value = false
  saveLoading.value = false
  generatingCluster.value = null
})

async function generateSubcluster() {
  if (!store.canGenerateSubcluster || !store.taskId || !store.selectedCluster) return
  if (isDestroyed.value) return
  loading.value = true
  error.value = null
  subclusterUmapDataLocal.value = null
  saved.value = false
  generatingCluster.value = store.selectedCluster

  try {
    const data = await getRefineUmapData(
      store.taskId,
      store.selectedCluster,
      store.subclusterCelltype1,
      store.subclusterCelltype2,
    )
    // Guard: skip stale response if cluster changed or component destroyed
    if (isDestroyed.value || generatingCluster.value !== store.selectedCluster) return
    subclusterUmapDataLocal.value = data
    nextTick(() => renderSubclusterUmap(data))
  } catch (e) {
    if (isDestroyed.value) return
    error.value = `${t('report.subcluster.generateFailed')}: ${e?.message || ''}`
  } finally {
    if (!isDestroyed.value) loading.value = false
  }
}

function renderSubclusterUmap(data) {
  const canvas = subclusterCanvasRef.value
  if (!canvas || !data) return

  const rect = canvas.getBoundingClientRect()
  // Guard: zero-size canvas (hidden or not yet laid out)
  if (rect.width === 0 || rect.height === 0) return

  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(rect.width * dpr)
  canvas.height = Math.round(150 * dpr)
  canvas.style.width = rect.width + 'px'
  canvas.style.height = '150px'

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    error.value = 'Canvas rendering unavailable'
    return
  }
  ctx.scale(dpr, dpr)

  const width = rect.width
  const height = 150

  ctx.clearRect(0, 0, width, height)

  const { umap, celltypes } = data
  // Guard: empty or missing arrays
  if (!umap?.UMAP_1?.length || !umap?.UMAP_2?.length) return

  const points = umap.UMAP_1.map((_, i) => ({
    x: umap.UMAP_1[i],
    y: umap.UMAP_2[i],
    celltype: celltypes?.[i] || '',
  }))

  // Guard: no valid points to render
  if (points.length === 0) return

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

async function saveSubclusterToGlobal() {
  if (!store.taskId || !store.selectedCluster || saveLoading.value) return
  if (isDestroyed.value) return
  saveLoading.value = true
  const clusterAtRequest = store.selectedCluster

  try {
    const celltypes = [store.subclusterCelltype1 ?? '', store.subclusterCelltype2 ?? '']
      .filter(Boolean)
      .sort((a, b) => a < b ? -1 : a > b ? 1 : 0)
    const typeStr = celltypes.join('__')

    await saveRefineToGlobal(store.taskId, store.selectedCluster, typeStr)
    // Guard: skip stale response if cluster changed or component destroyed
    if (isDestroyed.value || clusterAtRequest !== store.selectedCluster) return
    saved.value = true
    emit('saved')
  } catch (e) {
    if (isDestroyed.value) return
    error.value = `${t('report.subcluster.saveFailed')}: ${e?.message || ''}`
  } finally {
    if (!isDestroyed.value) saveLoading.value = false
  }
}

// Re-render UMAP when canvas becomes available (after nextTick)
watch(subclusterUmapDataLocal, (data) => {
  if (data) {
    nextTick(() => renderSubclusterUmap(data))
  }
})
</script>

<style scoped>
.subcluster-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0;
  width: 100%;
}

.subcluster-actions {
  display: flex;
  gap: 8px;
}

.subcluster-error {
  color: var(--color-danger);
  font-size: var(--font-size-sm);
  padding: 4px 0;
}

.subcluster-umap {
  width: 100%;
  height: 150px;
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-sm);
}

.subcluster-save {
  display: flex;
}
</style>
