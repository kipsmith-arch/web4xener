<template>
  <div
    class="report-cell"
    data-testid="section-evidence"
  >
    <div class="evidence-grid">
      <div class="evidence-left">
        <EvidenceTable
          ref="evidenceTableRef"
          :task-id="store.taskId"
          :filter-cluster="store.selectedCluster"
          :evidence-data="store.evidenceData"
          :graph-upstream="store.graphUpstreamCelltype"
          :highlight-path="store.highlightPath"
          @celltype-click="store.handleCelltypeClick"
        />
      </div>
      <div class="evidence-right">
        <GeneCelltypeGraph
          ref="geneGraphRef"
          :data="store.geneGraphXml"
          :show-all-upstream="store.graphUpstreamCelltype"
          :highlight-path="store.highlightPath"
          @node-click="store.handleGraphNodeClick"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useReportStore } from '@/stores/report'
import EvidenceTable from '@/components/result/EvidenceTable.vue'
import GeneCelltypeGraph from '@/components/GeneCelltypeGraph.vue'

const store = useReportStore()

// Refs for ReportHeader export functionality (exposed to parent)
const evidenceTableRef = ref(null)
const geneGraphRef = ref(null)

defineExpose({
  evidenceTableRef,
  geneGraphRef,
})
</script>

<style scoped>
.evidence-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  min-height: 400px;
}

.evidence-left,
.evidence-right {
  min-width: 0;
  min-height: 300px;
}
</style>
