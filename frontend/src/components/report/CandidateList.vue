<template>
  <div
    class="candidate-list"
    data-testid="candidate-list"
  >
    <div class="candidate-list-header">
      {{ side === 1 ? $t('report.candidate.side1') : $t('report.candidate.side2') }}
    </div>
    <el-input
      v-model="searchTerm"
      :placeholder="$t('report.candidate.search')"
      size="small"
      clearable
      class="candidate-search"
      data-testid="candidate-search"
    />
    <el-empty
      v-if="filteredCelltypes.length === 0"
      :description="$t('report.candidate.empty')"
    />
    <div
      v-else
      class="candidate-items"
    >
      <div
        v-for="ct in filteredCelltypes"
        :key="ct"
        class="candidate-item"
        :class="{ 'candidate-item-active': ct === selected }"
        @click="handleClick(ct)"
      >
        <span
          class="candidate-dot"
          :style="{ backgroundColor: colorMap?.[ct] || '#999' }"
        />
        <span class="candidate-name">{{ ct }}</span>
        <div
          class="weight-bar-option"
          :style="{ '--bar-pct': `${safeBarPct(weightMap[ct] || 0)}%` }"
        >
          <span class="weight-bar-fill" />
          <span class="weight-bar-value">{{ (weightMap[ct] || 0).toFixed(4) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'

const props = defineProps({
  celltypes: { type: Array, default: () => [] },
  colorMap: { type: Object, default: () => ({}) },
  selected: { type: String, default: null },
  side: { type: Number, default: 1 },
  weightsData: { type: Array, default: () => [] },
  maxWeightVal: { type: Number, default: 0.0001 },
})

const emit = defineEmits(['update:selected'])

// Filterable search (AC3)
const searchTerm = ref('')

const filteredCelltypes = computed(() => {
  if (!searchTerm.value) return props.celltypes
  const q = searchTerm.value.toLowerCase()
  return props.celltypes.filter(ct => ct.toLowerCase().includes(q))
})

const weightMap = computed(() => {
  const map = {}
  if (!props.weightsData) return map
  props.weightsData.forEach(w => { map[w.celltype] = Math.max(w.init_weight ?? 0, 0) })
  return map
})

function safeBarPct(weight) {
  const divisor = Math.max(props.maxWeightVal || 0.0001, 0.0001)
  return ((weight || 0) / divisor * 100).toFixed(2)
}

function handleClick(celltype) {
  emit('update:selected', celltype)
}
</script>

<style scoped>
.candidate-list {
  width: 100%;
}
.candidate-list-header {
  font-weight: var(--font-weight-semibold);
  font-size: var(--font-size-sm);
  padding: 8px 0;
  color: var(--color-accent);
}
.candidate-search {
  margin-bottom: 4px;
}
.candidate-items {
  max-height: 240px;
  overflow-y: auto;
}
.candidate-item {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 8px;
  cursor: pointer;
  border-radius: var(--radius-sm);
  transition: background var(--transition-fast);
}
.candidate-item:hover {
  background: var(--color-border-light);
}
.candidate-item-active {
  background: var(--color-primary-light) !important;
}
.candidate-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  flex-shrink: 0;
}
.candidate-name {
  flex: 1;
  min-width: 60px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: var(--font-size-sm);
}
</style>

<!-- Global style: weight bar (shared with FloatingPanel) -->
<style>
.weight-bar-option {
  position: relative;
  display: flex;
  align-items: center;
  width: 80px;
  min-height: 18px;
  padding: 0 4px;
  overflow: hidden;
  border-radius: 2px;
  flex-shrink: 0;
}
.weight-bar-fill {
  position: absolute;
  inset: 0;
  width: var(--bar-pct);
  background: var(--color-primary-light);
  border-radius: 0 2px 2px 0;
  pointer-events: none;
}
.weight-bar-value {
  position: relative;
  z-index: 1;
  font-size: var(--font-size-xs);
  color: var(--color-text-secondary);
  font-variant-numeric: tabular-nums;
}
</style>
