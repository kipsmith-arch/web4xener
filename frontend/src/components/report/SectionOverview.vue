<template>
  <div
    class="report-cell report-cell-left"
    data-testid="section-overview"
  >
    <div class="umap-square">
      <UmapCanvas
        ref="umapCanvasRef"
        :task-id="store.taskId"
        :umap-data="store.umapData"
        :filter-cluster="null"
        :show-minimap="false"
        :highlight="store.activeHighlight"
        :color-map="store.celltypeColorMap"
        :show-legend="true"
        @update:highlight="store.handleHighlightChange"
      />
    </div>
  </div>
  <div class="report-cell report-cell-right">
    <MetaInfo />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useReportStore } from '@/stores/report'
import UmapCanvas from '@/components/result/UmapCanvas.vue'
import MetaInfo from '@/components/report/MetaInfo.vue'

const store = useReportStore()
const umapCanvasRef = ref(null)

defineExpose({ umapCanvasRef })
</script>

<style scoped>
.report-cell-left {
  min-width: 0;
}

.report-cell-right {
  min-width: 0;
}
</style>
