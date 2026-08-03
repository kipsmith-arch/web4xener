<template>
  <div
    class="candidate-list"
    data-testid="candidate-list"
  >
    <div class="candidate-list-header">
      {{ side === 1 ? $t('report.candidate.side1') : $t('report.candidate.side2') }}
    </div>
    <!-- Top input: doubles as a live prefix-match sorter AND a display of the
         currently-selected celltype for THIS side. When the user clicks a row
         we mirror that celltype into the input (one-way: store remains the
         source of truth, the input is just a visible confirmation + editable
         affordance). Empty input = no preference, the rows fall back to
         store order. Typing = prefix-match sorting (NOT filtering); the
         candidate set stays full so the user can still see what didn't match
         while typing. -->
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
          <span class="weight-bar-value">{{ (weightMap[ct] || 0).toFixed(1) }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'

const props = defineProps({
  celltypes: { type: Array, default: () => [] },
  colorMap: { type: Object, default: () => ({}) },
  selected: { type: String, default: null },
  side: { type: Number, default: 1 },
  weightsData: { type: Array, default: () => [] },
  maxWeightVal: { type: Number, default: 0.0001 },
})

const emit = defineEmits(['update:selected'])

// The input doubles as a search-and-display surface.
//
//   * When the user types: we SORT the candidates by case-insensitive
//     prefix-match (matches come first, in original order; non-matches
//     after). The full set stays visible so users see context while typing.
//   * When the user picks a row: we mirror the celltype name into the input
//     so the selected celltype is always visible at the top (the row itself
//     disappears from THIS side because the parent filters it out; the
//     OTHER side hides it because that side's candidateCelltypes computed
//     excludes subclusterCelltype1/2).
//   * When the user clicks the clearable × icon on the input: the search
//     term becomes '' AND we emit update:selected=null so the active
//     top-hoist is undone and the list returns to its original order.
//   * When the parent's `selected` is cleared (e.g. cluster switch, or the
//     user clears the input): the input also clears — store is the source
//     of truth.
//
// `searchTerm` is a local edit buffer. We sync FROM `selected` into the
// input via a watcher so external deselect clears the input too, and we
// guard against the user-driven edit from re-triggering the watcher
// (compare to the previous emitted value).
const searchTerm = ref('')
// Track the last value we wrote into the input from `selected`, so the
// searchTerm watcher can tell "user typed" (incl. clear-icon) apart from
// "prop synced" (e.g. cluster switch, handleClick self-mirror, store reset).
let lastSyncedFromSelected = null

// Sync `selected` → input. When the parent sets a selected celltype, mirror
// it into the input box (so the user sees what's chosen). When the parent
// clears selection (e.g. cluster switch / save / refine reset), also clear
// the input. Skip the sync if the user is mid-typing — detect by comparing
// the input's current value to the previous sync target.
watch(() => props.selected, (newVal) => {
  const desired = newVal || ''
  if (searchTerm.value !== desired) {
    searchTerm.value = desired
    lastSyncedFromSelected = desired
  }
}, { immediate: true })

// React to the LOCAL search term being cleared (typed empty, or hit the ×
// icon on the clearable input). If a celltype is currently selected for
// this side, cancelling the search also cancels the selection — that way
// the candidate list returns to its original order with no active top-hoist.
//
// We must NOT emit when the watcher above just synced the prop into the
// input (lastSyncedFromSelected tracks that). The watcher sets
// lastSyncedFromSelected BEFORE this watcher can fire (Vue runs watchers in
// registration order, the prop watcher was registered first; when the prop
// changes we update lastSyncedFromSelected synchronously, so this watcher
// sees the same value and bails).
watch(searchTerm, (newVal) => {
  if (newVal !== '' || !props.selected) return
  if (lastSyncedFromSelected === '') {
    // This empty string was just synced FROM props.selected = null.
    // Don't echo it back as a user-initiated clear.
    lastSyncedFromSelected = null
    return
  }
  // User-cleared the input (typed empty or hit the clearable ×) while a
  // celltype was still selected → deselect.
  emit('update:selected', null)
  // We don't reset lastSyncedFromSelected here; the prop watcher will
  // overwrite it with '' on the next tick when the store clears selected.
})

// Click handler: emit update:selected with the celltype name AND mirror it
// into the local input box immediately. We can't wait for the parent to
// round-trip the change via props — the emit is the only channel to the
// store, and props.selected only changes AFTER the parent updates the
// store (which is async / next-tick). The user expects the input to reflect
// the click INSTANTLY. The watcher above will then re-sync from props once
// the parent re-renders, but it will land on the same value so no flicker.
//
// The parent (SectionSubcluster) updates store.subclusterCelltype{1,2},
// which removes this celltype from BOTH CandidateList panels: this side
// because the row no longer exists in `celltypes` (the parent pre-filters),
// and the other side for the same reason (parent excludes the other's
// selected from `candidateCelltypes`).
function handleClick(celltype) {
  emit('update:selected', celltype)
  searchTerm.value = celltype
  lastSyncedFromSelected = celltype
}

// Prefix-match sort + selected-hoist: items whose name starts with `q`
// (case-insensitive) come first, in original order; non-matches come after,
// also in original order. The currently-selected celltype (for THIS side)
// is always hoisted to position 0 so the user can see at a glance what's
// chosen — even when typing a different search prefix. Selection is the
// store of record; this ordering is a local view.
//
// If `selected` is also a prefix-match it would already be first; the hoist
// is a no-op in that case (we dedup so it only appears once).
//
// Order of priority (highest first):
//   1. `selected` (if present in celltypes — i.e. the current side still
//      shows its own selection, the OTHER side hides it via the parent's
//      pre-filter)
//   2. Prefix matches (in original order)
//   3. Non-prefix matches (in original order)
const filteredCelltypes = computed(() => {
  const q = (searchTerm.value || '').trim().toLowerCase()
  const selected = props.selected
  const list = props.celltypes
  const seen = new Set()

  const ordered = []
  // 1. hoist selected
  if (selected && list.includes(selected) && !seen.has(selected)) {
    ordered.push(selected)
    seen.add(selected)
  }
  // 2. prefix matches (skip already-seen)
  if (q) {
    for (const ct of list) {
      if (seen.has(ct)) continue
      if (String(ct).toLowerCase().startsWith(q)) {
        ordered.push(ct)
        seen.add(ct)
      }
    }
    // 3. non-prefix matches
    for (const ct of list) {
      if (seen.has(ct)) continue
      ordered.push(ct)
    }
  } else {
    // No query: just original order minus the already-hoisted selected.
    for (const ct of list) {
      if (seen.has(ct)) continue
      ordered.push(ct)
    }
  }
  return ordered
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
</script>

<style scoped>
.candidate-list {
  width: 100%;
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  flex: 1;
}
.candidate-list-header {
  font-weight: var(--font-weight-semibold);
  font-size: var(--font-size-sm);
  padding: 8px 0;
  color: var(--color-accent-text);
}
.candidate-search {
  margin-bottom: 4px;
}
.candidate-items {
  flex: 1;
  min-height: 0;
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
  cursor: pointer;
}
.candidate-name:hover {
  color: var(--color-primary);
}
</style>

<!-- Global style: weight bar (shared with FloatingPanel) -->
<style>
.weight-bar-option {
  position: relative;
  display: flex;
  align-items: center;
  width: 25%;
  min-width: 40px;
  max-width: 90px;
  min-height: 18px;
  padding: 0 4px;
  overflow: hidden;
  border-radius: 2px;
}
.weight-bar-fill {
  position: absolute;
  inset: 0;
  width: var(--bar-pct);
  background: var(--color-primary-light);
  border-radius: 2px 0 0 2px;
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