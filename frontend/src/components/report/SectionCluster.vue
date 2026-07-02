<template>
  <div
    class="report-cell report-cell-left"
    data-testid="section-cluster"
  >
    <div class="umap-square">
      <UmapCanvas
        v-if="store.selectedCluster !== null && store.selectedCluster !== undefined"
        :task-id="store.taskId"
        :umap-data="store.umapData"
        :filter-cluster="store.selectedCluster"
        :show-minimap="false"
        :highlight="store.activeHighlight"
        :color-map="store.celltypeColorMap"
        :show-legend="true"
        @update:highlight="store.handleHighlightChange"
      />
      <el-empty
        v-else
        :description="$t('umap.emptyForCluster')"
      />
    </div>
  </div>
  <div class="report-cell report-cell-right">
    <div class="sub-grid">
      <div
        class="section-placeholder"
        data-testid="weight-table-slot"
      >
        {{ $t('report.section.cluster.title') }}
      </div>
      <div
        class="section-placeholder"
        data-testid="best-homolo-slot"
      >
        {{ $t('report.section.cluster.title') }}
      </div>
    </div>
    <!-- WeightTable.vue 由 18.B3 填充，BestHomoloTable.vue 由 18.B4 填充 -->
  </div>
</template>

<script setup>
import { useReportStore } from '@/stores/report'
import UmapCanvas from '@/components/result/UmapCanvas.vue'

const store = useReportStore()
</script>

<style scoped>
.report-cell-left {
  min-width: 0;
}

.report-cell-right {
  min-width: 0;
}
</style>
