<template>
  <div
    class="weight-table"
    data-testid="weight-table"
  >
    <el-skeleton
      v-if="store.loading"
      :rows="5"
      animated
    />
    <el-empty
      v-else-if="!weightsData || weightsData.length === 0"
      :description="$t('report.weight.empty')"
    />
    <el-table
      v-else
      :key="`cluster-${store.selectedCluster ?? 'none'}`"
      :data="weightsData"
      size="small"
      style="width: 100%"
      height="100%"
      :row-class-name="weightRowClassName"
      @row-click="handleWeightRowClick"
    >
      <el-table-column :label="$t('report.weight.celltype')">
        <template #default="{ row }">
          <span
            class="celltype-dot"
            :style="{ backgroundColor: (colorMap ?? {})[row.celltype] || '#999' }"
          />
          <span :data-testid="`celltype-name-${row.celltype}`">{{ row.celltype }}</span>
        </template>
      </el-table-column>
      <el-table-column
        :label="$t('report.weight.initWeight')"
        sortable
      >
        <template #default="{ row }">
          <div
            class="weight-bar-cell"
            data-testid="weight-bar-row"
            :style="{ '--bar-pct': `${((row.init_weight || 0) / maxWeight) * 100}%` }"
          >
            <span
              class="weight-bar-fill"
              data-testid="weight-bar-fill"
            />
            <span class="weight-bar-text">{{ (row.init_weight || 0).toFixed(1) }}</span>
          </div>
        </template>
      </el-table-column>
    </el-table>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import { useReportStore } from '@/stores/report'

const store = useReportStore()

const weightsData = computed(() => store.weightsData)
const colorMap = computed(() => store.celltypeColorMap)
const maxWeight = computed(() => store.maxWeight || 0.0001)

// Default activation: when weightsData first arrives and no celltype is currently
// expanded, activate the first row (the highest init_weight, since fetchWeights
// sorts descending). This is the "default active first row" UX from the spec.
watch(weightsData, (data) => {
  if (data && data.length > 0 && !store.graphUpstreamCelltype) {
    store.expandCelltype(data[0].celltype)
  }
}, { immediate: true })

function handleWeightRowClick(row) {
  if (!row?.celltype) return
  store.expandCelltype(row.celltype)
}

function weightRowClassName({ row }) {
  return row && row.celltype === store.graphUpstreamCelltype ? 'weight-row-active' : ''
}
</script>

<style scoped>
.weight-table {
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.celltype-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  margin-right: 6px;
  vertical-align: middle;
}
/* Active row highlight — :deep() + !important, matching FloatingPanel pattern */
:deep(.el-table__body tr.weight-row-active > td.el-table__cell) {
  background-color: var(--color-primary-light) !important;
}
:deep(.el-table__body tr.weight-row-active:hover > td.el-table__cell) {
  background-color: var(--color-primary-lighter) !important;
}

/* Story 24.B2 (AC2): mobile — rows are ≥44px touch targets (WCAG 2.5.5) and
   the table may scroll horizontally instead of being clipped by
   .weight-table's overflow:hidden (el-table's own internal scrollbar handles
   wide content). Desktop (≥768px) keeps the pre-existing layout exactly. */
@media (max-width: 767px) {
  .weight-table {
    overflow-x: auto;
  }

  :deep(.el-table__row) {
    min-height: 44px;
  }

  :deep(.el-table__row td.el-table__cell) {
    height: 44px;
    min-height: 44px;
    /* Patch P9: no vertical padding so the 44px weight-bar-cell fits the
       44px border-box content area exactly (padding would shrink the content
       box to 36px and overflow the bar by 8px). */
    padding-top: 0;
    padding-bottom: 0;
  }
}
</style>

<!-- 权重条形可视化样式 (与 FloatingPanel 共用) -->
<style>
.weight-bar-cell {
  position: relative;
  display: flex;
  align-items: center;
  width: 100%;
  min-height: 20px;
  padding: 0 4px;
  overflow: hidden;
  border-radius: 2px;
}
@media (max-width: 767px) {
  /* Story 24.B2 (AC2): ≥44px touch target on mobile (shared with FloatingPanel). */
  .weight-bar-cell {
    min-height: 44px;
  }
}
.weight-bar-fill {
  position: absolute;
  inset: 0;
  width: var(--bar-pct);
  background: var(--color-primary-light);
  border-radius: 0 2px 2px 0;
  pointer-events: none;
}
.weight-bar-text {
  position: relative;
  z-index: 1;
  font-variant-numeric: tabular-nums;
  color: var(--color-text);
}
</style>
