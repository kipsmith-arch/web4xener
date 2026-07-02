<template>
  <div
    class="report-cell report-cell-left"
    data-testid="section-overview"
  >
    <div class="umap-square">
      <UmapCanvas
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
    <div
      class="section-placeholder"
      data-testid="meta-info-slot"
    >
      {{ $t('report.section.meta.title') }}
    </div>
    <!-- MetaInfo.vue 由 18.B3 填充 -->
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
