<template>
  <div
    class="report-cell report-cell-left"
    data-testid="section-cluster"
  >
    <div class="section-header">
      <span class="section-title">{{ $t('report.cluster.title') }}</span>
      <div class="cluster-selector">
        <el-select
          v-model="currentCluster"
          size="small"
          :disabled="store.clusters.length === 0"
          @change="onClusterChange"
        >
          <el-option
            v-for="c in store.clusters"
            :key="c"
            :label="c"
            :value="c"
          />
        </el-select>
      </div>
      <el-button
        v-if="store.selectedCluster !== null && store.selectedCluster !== undefined"
        size="small"
        :icon="Download"
        class="section-export-btn"
        data-testid="section-cluster-export"
        @click="handleExportUmapCluster"
      >
        {{ $t('report.exportUmapCluster') }}
      </el-button>
    </div>
    <div class="umap-square">
      <UmapCanvas
        v-if="store.selectedCluster !== null && store.selectedCluster !== undefined"
        ref="clusterUmapCanvasRef"
        :task-id="store.taskId"
        :umap-data="store.umapData"
        :filter-cluster="store.selectedCluster"
        :show-minimap="false"
        :show-legend="false"
        :color-by="store.legendMode"
        :color-map="store.legendMode === 'cluster' ? store.clusterColorMap : store.celltypeColorMap"
        :highlight-key="store.legendMode === 'cluster' ? store.legendClusterHighlight : store.activeHighlight"
        :global-extent="globalExtent"
        @update:highlight-key="onHighlightChange"
      />
      <el-empty
        v-else
        :description="$t('umap.emptyForCluster')"
      />
    </div>
  </div>
  <div class="report-cell report-cell-right">
    <div class="sub-grid">
      <WeightTable />
      <BestHomoloTable />
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { useReportStore } from '@/stores/report'
import UmapCanvas from '@/components/result/UmapCanvas.vue'
import WeightTable from '@/components/report/WeightTable.vue'
import BestHomoloTable from '@/components/report/BestHomoloTable.vue'
import { exportUmapSvg } from '@/utils/export-svg'
import { computeGlobalUmapExtent } from '@/utils/compute-global-umap-extent'

const { t } = useI18n()
const store = useReportStore()
const clusterUmapCanvasRef = ref(null)

const currentCluster = ref(null)

watch(() => store.selectedCluster, (val) => {
  currentCluster.value = val
}, { immediate: true })

function onClusterChange(val) {
  store.setClusterLegendHighlight(val)
}

// Shared UMAP extent for pixel alignment with SectionOverview / SectionSubcluster.
const globalExtent = computed(() => computeGlobalUmapExtent(store.umapData))

defineExpose({ clusterUmapCanvasRef })

// Legend highlight dispatch — routes the click to whichever store slot is
// active based on the current legend mode (celltype vs cluster).
function onHighlightChange(key) {
  if (store.legendMode === 'cluster') {
    store.setClusterLegendHighlight(key)
  } else {
    store.setHighlight(key)
  }
}

// Per-module export: cluster-filtered UMAP. Filename includes the cluster key
// so multi-cluster exports don't overwrite each other on download.
function handleExportUmapCluster() {
  try {
    const safeCluster = String(store.selectedCluster ?? 'unknown').replace(/[^\w.-]/g, '_')
    exportUmapSvg(clusterUmapCanvasRef, `${store.taskId}_umap_cluster_${safeCluster}.svg`)
  } catch (e) {
    console.error('[SectionCluster] Export failed:', e)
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

.cluster-selector {
  flex-shrink: 0;
  min-width: 100px;
}
</style>

<style scoped>
.report-cell-left {
  min-width: 0;
}

.report-cell-right {
  min-width: 0;
}

/* Story 24.B2 (AC2/AC4): mobile defensive-height guard for the SectionCluster
   cells, mirroring 24.B1's .evidence-right / .panel-area height:50vh pattern.
   Without a definite height, .report-cell's flex-basis:0 collapses both cells
   to ~58px inside the auto-height column and clips the WeightTable to 0px,
   making the weight table unusable on mobile. */
@media (max-width: 767px) {
  .report-cell-left {
    flex: none;
  }

  .report-cell-right {
    height: 50vh;
    flex: none;
  }
}
</style>
