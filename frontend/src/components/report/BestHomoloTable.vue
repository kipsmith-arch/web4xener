<template>
  <div
    class="best-homolo-table"
    data-testid="best-homolo-table"
  >
    <el-skeleton
      v-if="store.loading"
      :rows="4"
      animated
    />
    <template v-else-if="!store.graphUpstreamCelltype">
      <el-empty :description="$t('report.bestHomolo.emptySelect')" />
    </template>
    <template v-else-if="homoloList.length === 0">
      <el-empty :description="$t('report.bestHomolo.emptyNoData')" />
    </template>
    <div
      v-else
      class="best-homolo-scroll"
      data-testid="best-homolo-scroll"
    >
      <el-table
        :data="homoloList"
        size="small"
        style="width: 100%"
        row-key="gene"
        :row-class-name="rowClassName"
        @row-click="handleRowClick"
      >
        <el-table-column
          :label="$t('report.bestHomolo.gene')"
          prop="gene"
        />
        <el-table-column
          :label="$t('report.bestHomolo.homolo')"
          prop="homolo"
        />
      </el-table>
    </div>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import { useReportStore } from '@/stores/report'

const store = useReportStore()

const homoloList = computed(() => store.bestHomoloList || [])

// Default activation: when bestHomoloList first arrives and no path is currently
// highlighted, activate the first VALID row (gene+homolo non-null). Mirrors
// WeightTable's default-first-row UX. Skip the row if either field is null —
// guard parity with handleRowClick so a degenerate first row never poisons the
// shared highlightPath.
watch(homoloList, (list) => {
  if (
    list && list.length > 0 &&
    !store.highlightPath &&
    store.graphUpstreamCelltype
  ) {
    const first = list.find(r => r?.gene && r?.homolo)
    if (!first) return
    store.setHighlightPath({
      gene: first.gene,
      homolo: first.homolo,
      celltype: store.graphUpstreamCelltype,
    })
  }
}, { immediate: true })

function handleRowClick(row) {
  if (!row?.gene || !row?.homolo) return
  store.setHighlightPath({ gene: row.gene, homolo: row.homolo, celltype: store.graphUpstreamCelltype })
}

function rowClassName({ row }) {
  const hp = store.highlightPath
  return hp && row?.gene && row?.homolo && row.gene === hp.gene && row.homolo === hp.homolo
    ? 'best-homolo-row-active'
    : ''
}
</script>

<style scoped>
.best-homolo-table {
  width: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  flex: 1;
}

/* Scrollable container: max-height caps the visible area; content overflows
   vertically. Left edge stays aligned to the parent (no horizontal scroll). */
.best-homolo-scroll {
  width: 100%;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
}

:deep(.el-table__body tr.best-homolo-row-active > td.el-table__cell) {
  background-color: var(--color-primary-light) !important;
}

:deep(.el-table__body tr.best-homolo-row-active:hover > td.el-table__cell) {
  background-color: var(--color-primary-lighter) !important;
}
</style>
