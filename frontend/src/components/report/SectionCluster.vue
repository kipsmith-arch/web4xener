<template>
  <div
    class="report-cell report-cell-left"
    data-testid="section-cluster"
  >
    <div class="umap-square">
      <UmapCanvas
        v-if="store.selectedCluster !== null && store.selectedCluster !== undefined"
        ref="clusterUmapCanvasRef"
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
      <WeightTable />
      <BestHomoloTable />
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useReportStore } from '@/stores/report'
import UmapCanvas from '@/components/result/UmapCanvas.vue'
import WeightTable from '@/components/report/WeightTable.vue'
import BestHomoloTable from '@/components/report/BestHomoloTable.vue'

const store = useReportStore()
const clusterUmapCanvasRef = ref(null)

defineExpose({ clusterUmapCanvasRef })
</script>

<style scoped>
.report-cell-left {
  min-width: 0;
}

.report-cell-right {
  min-width: 0;
}
</style>
