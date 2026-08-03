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
      class="subcluster-empty"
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
    <div
      v-if="subclusterUmapDataLocal"
      class="subcluster-umap-wrap"
    >
      <canvas
        ref="subclusterCanvasRef"
        class="subcluster-umap"
        data-testid="subcluster-umap-canvas"
      />
      <el-tooltip
        :content="t('umap.resetView')"
        placement="left"
      >
        <el-button
          class="subcluster-umap-reset-btn"
          size="small"
          circle
          :icon="Aim"
          aria-label="Reset view"
          data-testid="subcluster-umap-reset"
          @click="resetSubclusterView"
        />
      </el-tooltip>
    </div>
  </div>
</template>

<script setup>
import { ref, nextTick, watch, onUnmounted } from 'vue'
import { useReportStore } from '@/stores/report'
import { useI18n } from 'vue-i18n'
import { Aim } from '@element-plus/icons-vue'
import { getRefineUmapData, saveRefineToGlobal } from '@/api/results'
import { scaleLinear, scaleOrdinal, schemeCategory10, mean, max, zoom, zoomIdentity, select } from 'd3'

const props = defineProps({})

const store = useReportStore()
const emit = defineEmits(['saved'])
const { t } = useI18n()

// Lifecycle guard — prevent state updates after unmount
const isDestroyed = ref(false)
onUnmounted(() => {
  isDestroyed.value = true
  if (subclusterResizeObserver) {
    subclusterResizeObserver.disconnect()
    subclusterResizeObserver = null
  }
})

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

// Mutable render state for the zoom handler closure (survives re-renders).
// Mirrors UmapCanvas's pattern so the subcluster canvas gets the same
// pan/zoom + reset-to-centroid behavior as the main UMAPs.
let subclusterZoomBehavior = null
let subclusterTransform = zoomIdentity
let subclusterCtx = null
let subclusterPoints = []
let subclusterXScale = null
let subclusterYScale = null
let subclusterLogicalW = 0
let subclusterLogicalH = 0
let subclusterResizeObserver = null
let subclusterLastCanvas = null
const subclusterColorScale = scaleOrdinal(schemeCategory10)

function drawSubcluster() {
  if (!subclusterCtx || subclusterPoints.length === 0) return
  subclusterCtx.clearRect(0, 0, subclusterLogicalW, subclusterLogicalH)
  subclusterCtx.save()
  subclusterCtx.translate(subclusterTransform.x, subclusterTransform.y)
  subclusterCtx.scale(subclusterTransform.k, subclusterTransform.k)
  subclusterPoints.forEach(p => {
    subclusterCtx.beginPath()
    subclusterCtx.arc(subclusterXScale(p.x), subclusterYScale(p.y), 2.6, 0, Math.PI * 2)
    subclusterCtx.fillStyle = subclusterColorScale(p.celltype)
    subclusterCtx.globalAlpha = 0.7
    subclusterCtx.fill()
  })
  subclusterCtx.globalAlpha = 1
  subclusterCtx.restore()
}

// Home view: data centroid (mean) at view center, zoom factor 1. The scale
// domain is already mean-centered so this usually collapses to identity, but
// computing it explicitly keeps the semantics unambiguous.
function computeSubclusterHomeTransform() {
  let t = zoomIdentity
  if (subclusterPoints.length > 0 && subclusterXScale && subclusterYScale && subclusterLogicalW > 0 && subclusterLogicalH > 0) {
    const meanX = mean(subclusterPoints, d => d.x)
    const meanY = mean(subclusterPoints, d => d.y)
    if (isFinite(meanX) && isFinite(meanY)) {
      const cx = subclusterXScale(meanX)
      const cy = subclusterYScale(meanY)
      t = zoomIdentity.translate(subclusterLogicalW / 2 - cx, subclusterLogicalH / 2 - cy)
    }
  }
  return t
}

function resetSubclusterView() {
  const canvas = subclusterCanvasRef.value
  if (!canvas || !subclusterZoomBehavior) return
  subclusterTransform = computeSubclusterHomeTransform()
  select(canvas).call(subclusterZoomBehavior.transform, subclusterTransform)
  drawSubcluster()
}

function renderSubclusterUmap(data) {
  const canvas = subclusterCanvasRef.value
  if (!canvas || !data) return

  const rect = canvas.getBoundingClientRect()
  // Guard: zero-size canvas (hidden or not yet laid out)
  if (rect.width === 0 || rect.height === 0) return

  const dpr = window.devicePixelRatio || 1
  // The canvas fills .subcluster-umap-wrap (which fills panel-area), so the
  // rendered height matches the visible rect — read it from the layout. The
  // zero-size guard above guarantees rect.height > 0.
  const cssHeight = rect.height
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
  subclusterLogicalW = width
  subclusterLogicalH = height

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

  // Scale computation: mean-centering on displayed points so the center
  // of gravity sits at canvas center (mitigates outlier influence).
  // Subcluster data has its own coordinate space (independent of the main
  // UMAP), so we always use local spread — never globalExtent.
  const padding = 10
  const meanX = mean(points, d => d.x) ?? 0
  const meanY = mean(points, d => d.y) ?? 0
  const xSpread = max(points, d => Math.abs(d.x - meanX)) * 1.2 || 1
  const ySpread = max(points, d => Math.abs(d.y - meanY)) * 1.2 || 1
  subclusterXScale = scaleLinear()
    .domain([meanX - xSpread, meanX + xSpread])
    .range([padding, width - padding])
  subclusterYScale = scaleLinear()
    .domain([meanY - ySpread, meanY + ySpread])
    .range([height - padding, padding])

  subclusterCtx = ctx
  subclusterPoints = points

  // Pan/zoom — mirrors UmapCanvas. The canvas element is recreated by the
  // v-if toggle on data change, so re-attach the behavior on every render
  // (d3-zoom's .on() overwrites same-name listeners, making it idempotent).
  if (!subclusterZoomBehavior) {
    subclusterZoomBehavior = zoom()
      .scaleExtent([0.2, 10])
      .on('zoom', (event) => {
        subclusterTransform = event.transform
        drawSubcluster()
      })
  }
  select(canvas).call(subclusterZoomBehavior)
  // Replace native double-click-to-zoom with a view reset (matches UmapCanvas).
  select(canvas).on('dblclick.zoom', null)
  canvas.ondblclick = () => resetSubclusterView()

  // A re-render is either a fresh dataset (new canvas element → start from the
  // home view) or a resize re-render (same canvas → preserve the user's
  // pan/zoom; only the backing store + scales are rebuilt against the new box).
  if (canvas !== subclusterLastCanvas) {
    subclusterLastCanvas = canvas
    subclusterTransform = computeSubclusterHomeTransform()
  }
  select(canvas).call(subclusterZoomBehavior.transform, subclusterTransform)
  drawSubcluster()

  // Keep the backing store + scales in sync with the visible box on resize.
  // The canvas fills panel-area, so window reflows change its size — without
  // this the bitmap and the zoom coordinate space would go stale (and a
  // zero-size render would never retry).
  if (subclusterResizeObserver) subclusterResizeObserver.disconnect()
  subclusterResizeObserver = new ResizeObserver((entries) => {
    const entry = entries && entries[0]
    if (!entry || !subclusterUmapDataLocal.value) return
    const w = entry.contentRect.width
    const h = entry.contentRect.height
    if (w === subclusterLogicalW && h === subclusterLogicalH) return
    renderSubclusterUmap(subclusterUmapDataLocal.value)
  })
  subclusterResizeObserver.observe(canvas)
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
  height: 100%;
  min-height: 0;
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

/* Empty state fills the remaining panel-area height so el-empty centers
   vertically, matching the canvas when data is present. */
.subcluster-empty {
  flex: 1;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Wrapper fills the remaining panel-area height; the canvas fills the
   wrapper (no fixed square aspect-ratio — the UMAP adapts to panel-area). */
.subcluster-umap-wrap {
  position: relative;
  flex: 1;
  min-height: 0;
  width: 100%;
  border: 1px solid var(--color-border-light);
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.subcluster-umap {
  display: block;
  width: 100%;
  height: 100%;
  cursor: grab;
}

.subcluster-umap:active {
  cursor: grabbing;
}

/* Floating "reset view" control — re-centers the data centroid and resets the
   zoom factor to 1. Sibling of the canvas, so clicks don't leak into it. */
.subcluster-umap-reset-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 20;
  background: rgba(255, 255, 255, 0.9);
  border: 1px solid var(--color-border, #e5e7eb);
  box-shadow: var(--shadow-sm);
}
</style>
