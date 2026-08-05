<template>
  <div
    class="report-cell"
    data-testid="section-evidence"
  >
    <div class="section-header">
      <span class="section-title">{{ $t('report.evidence.title') }}</span>
      <div class="section-header-actions">
        <el-button
          size="small"
          :icon="Download"
          class="section-export-btn"
          data-testid="section-evidence-export-table"
          @click="handleExportTable"
        >
          {{ $t('report.exportTable') }}
        </el-button>
        <el-button
          size="small"
          :icon="Download"
          class="section-export-btn"
          data-testid="section-evidence-export-graph"
          @click="handleExportGraph"
        >
          {{ $t('report.exportGraph') }}
        </el-button>
      </div>
    </div>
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
          @search-miss="handleSearchMiss"
          @search-hit="handleSearchHit"
        />
      </div>
      <div class="evidence-right">
        <GeneCelltypeGraph
          ref="geneGraphRef"
          :data="store.geneGraphXml"
          :show-all-upstream="store.graphUpstreamCelltype"
          :highlight-path="store.highlightPath"
          :celltype-filter="store.topCelltypeLabels"
          @node-click="store.handleGraphNodeClick"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { useReportStore } from '@/stores/report'
import EvidenceTable from '@/components/result/EvidenceTable.vue'
import GeneCelltypeGraph from '@/components/GeneCelltypeGraph.vue'
import { exportSvgOuterHTML } from '@/utils/export-svg'

const { t } = useI18n()
const store = useReportStore()

// Refs for ReportHeader export functionality (exposed to parent)
const evidenceTableRef = ref(null)
const geneGraphRef = ref(null)

// Search-miss from EvidenceTable header-bar: any of Gene/Homolo/Celltype
// inputs failed to find a node → clear all activation (per spec: "若找不到
// 则取消激活所有路径"). This propagates to the graph via the same shared
// highlightPath ref both components watch.
function handleSearchMiss() {
  store.setHighlightPath(null)
}

// Search-hit (all 3 inputs provided and resolved): set the SHARED highlightPath
// so the graph (GeneCelltypeGraph) also activates the exact gene→homolo→celltype
// path, not just the table's local neighborhood.
function handleSearchHit({ gene, homolo, celltype }) {
  // setHighlightPath has toggle semantics; clear first to avoid the no-op
  // case where the user re-submits the same path.
  if (store.highlightPath) store.setHighlightPath(null)
  store.setHighlightPath({ gene, homolo, celltype })
}

// Per-module export: gene→homolo→celltype graph SVG. The graph component
// exposes its DOM svg via geneGraphRef.value.svgRef.
function handleExportGraph() {
  try {
    const svgEl = geneGraphRef.value?.svgRef
    if (!svgEl) {
      ElMessage.warning(t('report.exportUnavailable'))
      return
    }
    exportSvgOuterHTML(svgEl, `${store.taskId}_gene_graph.svg`)
  } catch (e) {
    console.error('[SectionEvidence] Graph export failed:', e)
    ElMessage.error(t('report.exportFailed'))
  }
}

// Per-module export: evidence table SVG. Uses outerHTML export which
// avoids cloneNode/CSS injection issues that can produce empty output.
function handleExportTable() {
  try {
    const inst = evidenceTableRef.value
    if (!inst) {
      ElMessage.warning(t('report.exportUnavailable'))
      return
    }
    if (typeof inst.render === 'function') {
      inst.render()
    }
    const svgEl = inst.svgRef
    if (!svgEl) {
      ElMessage.warning(t('report.exportUnavailable'))
      return
    }
    exportSvgOuterHTML(svgEl, `${store.taskId}_evidence_table.svg`)
  } catch (e) {
    console.error('[SectionEvidence] Table export failed:', e)
    ElMessage.error(t('report.exportFailed'))
  }
}

defineExpose({
  evidenceTableRef,
  geneGraphRef,
})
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

.section-header-actions {
  display: flex;
  gap: 6px;
  flex-shrink: 0;
}

.section-export-btn {
  flex-shrink: 0;
}
</style>

<style scoped>
.evidence-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  min-height: 0;
  height: 100%;
}

.evidence-left,
.evidence-right {
  min-width: 0;
  min-height: 0;
  overflow: auto;
}

@media (max-width: 767px) {
  .evidence-grid {
    grid-template-columns: 1fr;
    height: auto;
  }

  .evidence-right {
    height: 50vh;
  }
}
</style>
