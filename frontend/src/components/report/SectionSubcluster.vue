<template>
  <div
    class="report-cell report-cell-left"
    data-testid="section-subcluster"
  >
    <div class="sub-grid">
      <CandidateList
        :celltypes="store.celltypes"
        :color-map="store.celltypeColorMap"
        :selected="store.subclusterCelltype1"
        :side="1"
        :weights-data="store.weightsData"
        :max-weight-val="store.maxWeight"
        @update:selected="handleCandidateSelect(1, $event)"
      />
      <CandidateList
        :celltypes="store.celltypes"
        :color-map="store.celltypeColorMap"
        :selected="store.subclusterCelltype2"
        :side="2"
        :weights-data="store.weightsData"
        :max-weight-val="store.maxWeight"
        @update:selected="handleCandidateSelect(2, $event)"
      />
    </div>
  </div>
  <div class="report-cell report-cell-right">
    <SubclusterPanel @saved="store.handleRefineSaved" />
  </div>
</template>

<script setup>
import { useReportStore } from '@/stores/report'
import CandidateList from '@/components/report/CandidateList.vue'
import SubclusterPanel from '@/components/report/SubclusterPanel.vue'

const store = useReportStore()

function handleCandidateSelect(side, celltype) {
  if (side === 1) {
    store.subclusterCelltype1 = celltype || null
  } else {
    store.subclusterCelltype2 = celltype || null
  }
}
</script>

<style scoped>
.report-cell-left {
  min-width: 0;
}

.report-cell-right {
  min-width: 0;
}
</style>
