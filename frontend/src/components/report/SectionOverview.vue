<template>
  <div
    class="report-cell report-cell-left"
    data-testid="section-overview"
  >
    <div class="section-header">
      <span class="section-title">{{ $t('report.overview.title') }}</span>
      <el-button
        size="small"
        :icon="Download"
        class="section-export-btn"
        data-testid="section-overview-export"
        @click="handleExportUmapFull"
      >
        {{ $t('report.exportUmapFull') }}
      </el-button>
    </div>
    <div class="umap-square">
      <UmapCanvas
        ref="umapCanvasRef"
        :task-id="store.taskId"
        :umap-data="store.umapData"
        :filter-cluster="null"
        :show-minimap="false"
        :show-legend="false"
        :color-by="store.legendMode"
        :color-map="store.legendMode === 'cluster' ? store.clusterColorMap : store.celltypeColorMap"
        :highlight-key="store.legendMode === 'cluster' ? store.legendClusterHighlight : store.activeHighlight"
        :global-extent="globalExtent"
        @update:highlight-key="onHighlightChange"
      />
    </div>
  </div>
  <div class="report-cell report-cell-right">
    <MetaInfo />
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { useReportStore } from '@/stores/report'
import UmapCanvas from '@/components/result/UmapCanvas.vue'
import MetaInfo from '@/components/report/MetaInfo.vue'
import { exportUmapSvg } from '@/utils/export-svg'
import { computeGlobalUmapExtent } from '@/utils/compute-global-umap-extent'

const { t } = useI18n()
const store = useReportStore()
const umapCanvasRef = ref(null)

// Shared UMAP extent — task-level metadata derived from the full umapData set
// (not the per-cluster filter), so all 3 canvases on ReportPage agree on the
// (xDomain, yDomain) pair and pixel-align the same cells.
const globalExtent = computed(() => computeGlobalUmapExtent(store.umapData))

defineExpose({ umapCanvasRef })

// Legend highlight dispatch — routes the click to whichever store slot is
// active based on the current legend mode (celltype vs cluster).
function onHighlightChange(key) {
  if (store.legendMode === 'cluster') {
    store.setClusterLegendHighlight(key)
  } else {
    store.setHighlight(key)
  }
}

// Per-module export: UMAP full (the entire UMAP, no cluster filter). Lifted
// out of the ReportHeader el-dropdown so it lives next to the visualization
// it actually exports.
function handleExportUmapFull() {
  try {
    exportUmapSvg(umapCanvasRef, `${store.taskId}_umap_full.svg`)
  } catch (e) {
    console.error('[SectionOverview] Export failed:', e)
    ElMessage.error(t('report.exportFailed'))
  }
}
</script>

<style scoped>
.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px;
  gap: 8px;
  flex-shrink: 0;
}

.section-title {
  font-size: var(--font-size-title, 17px);
  font-weight: var(--font-weight-semibold, 600);
  color: var(--color-text, #0f172a);
}

.section-export-btn {
  flex-shrink: 0;
}
</style>

<style scoped>
.report-cell-left {
  min-width: 0;
}

.report-cell-right {
  min-width: 0;
  overflow-y: auto;
  overflow-x: hidden;
  overscroll-behavior: contain;
}
</style>
