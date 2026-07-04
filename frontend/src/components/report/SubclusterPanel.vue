<template>
  <div
    class="subcluster-panel"
    data-testid="subcluster-panel"
  >
    <!-- Generate + Save buttons share the same flex row so they don't split
         into two lines. Save is rendered with v-show (not v-if) so it keeps a
         layout slot when hidden, preventing the row from collapsing when the
         subcluster UMAP data isn't loaded yet. -->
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
      <el-button
        v-show="subclusterUmapDataLocal"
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

    <!-- Empty state -->
    <div
      v-if="!store.canGenerateSubcluster && !subclusterUmapDataLocal && !error"
      data-testid="subcluster-empty"
    >
      <el-empty :description="$t('report.subcluster.empty')" />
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
  </div>
</template>

<script setup>
import { ref, nextTick, watch, onUnmounted } from 'vue'
import { useReportStore } from '@/stores/report'
import { useI18n } from 'vue-i18n'
import { getRefineUmapData, saveRefineToGlobal } from '@/api/results'
import { scaleLinear, extent, scaleOrdinal, schemeCategory10 } from 'd3'

const props = defineProps({
  // Shared UMAP extent metadata from SectionSubcluster. When provided, the
  // canvas uses it + square constraint so subcluster points pixel-align with
  // SectionOverview / SectionCluster. When null (rare; e.g. before page
  // loads), falls back to per-data extent.
  globalExtent: {
    type: Object,
    default: null,
  },
})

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
  // The canvas CSS uses aspect-ratio: 1/1 + max-height: 360px, so the actual
  // rendered height is min(width, 360px). Read it from CSS so the backing
  // store matches what the user sees.
  const cssHeight = Math.min(rect.width, 360)
  canvas.width = Math.round(rect.width * dpr)
  canvas.height = Math.round(cssHeight * dpr)
  canvas.style.width = rect.width + 'px'
  canvas.style.height = cssHeight + 'px'

  const ctx = canvas.getContext('2d')
  if (!ctx) {
    error.value = t('report.subcluster.canvasUnavailable')
    return
  }
  ctx.scale(dpr, dpr)

  const width = rect.width
  const height = cssHeight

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

  // Scale computation. When globalExtent is provided (ReportPage mode), use
  // the shared extent + square constraint so subcluster points pixel-align
  // with SectionOverview / SectionCluster. Otherwise fall back to per-data
  // extent (e.g. standalone usage).
  let xScale, yScale
  const padding = 10
  if (
    props.globalExtent
    && Array.isArray(props.globalExtent.xDomain)
    && Array.isArray(props.globalExtent.yDomain)
  ) {
    const [xMin, xMax] = props.globalExtent.xDomain
    const [yMin, yMax] = props.globalExtent.yDomain
    const xLen = xMax - xMin || 1
    const yLen = yMax - yMin || 1
    // Square constraint: longest axis sets the side length, so the data-space
    // mapping is consistent with the other ReportPage canvases.
    const sideLen = Math.max(xLen, yLen)
    const xCenter = (xMin + xMax) / 2
    const yCenter = (yMin + yMax) / 2
    xScale = scaleLinear()
      .domain([xCenter - sideLen / 2, xCenter + sideLen / 2])
      .range([padding, width - padding])
    yScale = scaleLinear()
      .domain([yCenter - sideLen / 2, yCenter + sideLen / 2])
      .range([height - padding, padding])
  } else {
    const xExtent = extent(points, d => d.x)
    const yExtent = extent(points, d => d.y)
    xScale = scaleLinear().domain(xExtent).range([padding, width - padding])
    yScale = scaleLinear().domain(yExtent).range([height - padding, padding])
  }
  const colorScale = scaleOrdinal(schemeCategory10)

  points.forEach(p => {
    ctx.beginPath()
    ctx.arc(xScale(p.x), yScale(p.y), 2.6, 0, Math.PI * 2)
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

/* Generate + Save share this row so they don't stack. Save keeps its DOM
   slot (v-show on the button) when data isn't loaded yet, which prevents
   the row from collapsing and avoids layout jump when the UMAP arrives. */
.subcluster-actions {
  display: flex;
  flex-direction: row;
  gap: 8px;
  align-items: center;
}

.subcluster-error {
  color: var(--color-danger);
  font-size: var(--font-size-sm);
  padding: 4px 0;
}

/* Square aspect ratio. Both axes capped at 360px so the canvas stays square
   even when the parent column is wider — without max-width, width: 100%
   would win at desktop widths and produce a 520x360 rectangle (aspect-ratio
   alone caps only the height). */
.subcluster-umap {
  width: 100%;
  max-width: 100%;
  aspect-ratio: 1 / 1;
  max-height: 100%;
  height: auto;
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-sm);
}
</style>
