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
    <el-table
      v-else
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
</template>

<script setup>
import { computed } from 'vue'
import { useReportStore } from '@/stores/report'

const store = useReportStore()

const homoloList = computed(() => store.bestHomoloList || [])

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
}

:deep(.el-table__body tr.best-homolo-row-active > td.el-table__cell) {
  background-color: var(--color-primary-light) !important;
}

:deep(.el-table__body tr.best-homolo-row-active:hover > td.el-table__cell) {
  background-color: var(--color-primary-lighter) !important;
}
</style>
