<template>
  <div
    class="umap-legend"
    data-testid="umap-legend"
  >
    <div class="legend-header">
      <span class="legend-title">{{ $t('report.legend.title') }}</span>
      <span
        v-if="activeCelltype"
        class="legend-clear"
        data-testid="legend-clear"
        @click="handleClear"
      >
        {{ $t('report.legend.clear') }}
      </span>
    </div>
    <el-empty
      v-if="celltypes.length === 0"
      :description="$t('report.legend.empty')"
      class="legend-empty"
    />
    <ul
      v-else
      class="legend-list"
      data-testid="legend-list"
    >
      <li
        v-for="ct in celltypes"
        :key="ct"
        class="legend-item"
        :class="{ 'legend-item-active': ct === activeCelltype }"
        :data-testid="`legend-item-${ct}`"
        @click="handleClick(ct)"
      >
        <span
          class="legend-dot"
          :style="{ backgroundColor: colorMap?.[ct] || '#999' }"
        />
        <span class="legend-name">{{ ct }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useReportStore } from '@/stores/report'

const store = useReportStore()

// Read shared state — single source of truth (per Epic 18)
const celltypes = computed(() => store.celltypes || [])
const colorMap = computed(() => store.celltypeColorMap || {})
const activeCelltype = computed(() => store.activeHighlight)

function handleClick(celltype) {
  // Toggle: clicking active celltype clears the highlight
  if (celltype === activeCelltype.value) {
    store.setHighlight(null)
  } else {
    store.setHighlight(celltype)
  }
}

function handleClear() {
  store.setHighlight(null)
}
</script>

<style scoped>
.umap-legend {
  width: 100%;
  padding: 8px 12px;
  border-top: 1px solid var(--color-border-light, #e5e7eb);
  background: var(--color-surface, #fff);
}

.legend-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 6px;
}

.legend-title {
  font-size: var(--font-size-sm, 13px);
  font-weight: var(--font-weight-semibold, 600);
  color: var(--color-text, #0f172a);
}

.legend-clear {
  font-size: var(--font-size-xs, 12px);
  color: var(--color-primary, #0d7377);
  cursor: pointer;
  user-select: none;
}

.legend-clear:hover {
  text-decoration: underline;
}

.legend-empty {
  padding: 8px 0;
}

.legend-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  max-height: 120px;
  overflow-y: auto;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border-radius: var(--radius-sm, 4px);
  cursor: pointer;
  font-size: var(--font-size-xs, 12px);
  color: var(--color-text-secondary, #475569);
  transition: background var(--transition-fast, 0.15s);
  user-select: none;
}

.legend-item:hover {
  background: var(--color-border-light, #e5e7eb);
}

.legend-item-active {
  background: var(--color-primary-light, rgba(13, 115, 119, 0.12));
  color: var(--color-primary, #0d7377);
  font-weight: var(--font-weight-medium, 500);
}

.legend-dot {
  display: inline-block;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
  border: 1px solid rgba(0, 0, 0, 0.08);
}

.legend-name {
  white-space: nowrap;
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
