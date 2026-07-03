<template>
  <div
    class="section-subcluster"
    data-testid="section-subcluster"
  >
    <div class="section-header">
      <span class="section-title">{{ $t('report.subcluster.title') }}</span>
    </div>
    <div class="subcluster-body">
      <div class="candidate-grid">
        <CandidateList
          :celltypes="candidateCelltypesForSide1"
          :color-map="store.celltypeColorMap"
          :selected="store.subclusterCelltype1"
          :side="1"
          :weights-data="store.weightsData"
          :max-weight-val="store.maxWeight"
          @update:selected="handleCandidateSelect(1, $event)"
        />
        <CandidateList
          :celltypes="candidateCelltypesForSide2"
          :color-map="store.celltypeColorMap"
          :selected="store.subclusterCelltype2"
          :side="2"
          :weights-data="store.weightsData"
          :max-weight-val="store.maxWeight"
          @update:selected="handleCandidateSelect(2, $event)"
        />
      </div>
      <div class="panel-area">
        <SubclusterPanel
          :global-extent="globalExtent"
          @saved="store.handleRefineSaved"
        />
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useReportStore } from '@/stores/report'
import CandidateList from '@/components/report/CandidateList.vue'
import SubclusterPanel from '@/components/report/SubclusterPanel.vue'
import { computeGlobalUmapExtent } from '@/utils/compute-global-umap-extent'

const store = useReportStore()

// Shared UMAP extent for pixel alignment with SectionOverview / SectionCluster.
const globalExtent = computed(() => computeGlobalUmapExtent(store.umapData))

// Per spec impl-6 (revised per user feedback):
//   "候选类型" = celltype-weight 里的 celltype 集合 (store.weightsData.map
//   (w => w.celltype)) — this is xener's source-of-truth for what celltypes
//   participated in the celltype-weight calculation for the current cluster.
//
//   Side semantics (user-confirmed UX):
//     - When the user clicks a row on THIS side, the celltype stays visible
//       in THIS side's list (CandidateList hoists `selected` to the top —
//       see CandidateList.vue's `hoistSelected` computed) so the user can
//       see at a glance what's chosen.
//     - The celltype DISAPPEARS from the OTHER side's list so the user
//       can't pick the same celltype for both celltype1 AND celltype2.
//
// Why two separate computed properties: each side needs the OTHER side's
// selected value filtered out, not its own. We can't just exclude
// `subclusterCelltype1 || subclusterCelltype2` (which would also remove the
// active selection from the list the user is interacting with).
//
// Note: store.weightsData is preferred over store.celltypes (global task-
// wide) and store.activeCelltypes (cluster-local from UMAP points) because
// it's the explicit input set the celltype-weight step operated on.
const baseCandidates = computed(() => {
  const raw = Array.isArray(store.weightsData) ? store.weightsData : []
  const set = new Set(
    raw
      .map(w => w?.celltype)
      .filter(ct => typeof ct === 'string' && ct.length > 0)
  )
  return Array.from(set)
})

const candidateCelltypesForSide1 = computed(() => {
  // Side 1 hides side 2's selected (don't let the user double-pick).
  const exclude = store.subclusterCelltype2
  return exclude ? baseCandidates.value.filter(ct => ct !== exclude) : baseCandidates.value
})

const candidateCelltypesForSide2 = computed(() => {
  // Side 2 hides side 1's selected.
  const exclude = store.subclusterCelltype1
  return exclude ? baseCandidates.value.filter(ct => ct !== exclude) : baseCandidates.value
})

function handleCandidateSelect(side, celltype) {
  if (side === 1) {
    store.subclusterCelltype1 = celltype || null
  } else {
    store.subclusterCelltype2 = celltype || null
  }
}
</script>

<style scoped>
.section-subcluster {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px;
  gap: 8px;
  flex-shrink: 0;
}

.section-title {
  font-size: var(--font-size-sm, 13px);
  font-weight: var(--font-weight-semibold, 600);
  color: var(--color-text, #0f172a);
}

.subcluster-body {
  flex: 1;
  display: flex;
  flex-direction: row;
  gap: 8px;
  min-height: 0;
  padding: 0 8px 8px;
}

.candidate-grid {
  flex: 1;
  min-width: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 8px;
}

.panel-area {
  flex: 1;
  min-width: 0;
}
</style>