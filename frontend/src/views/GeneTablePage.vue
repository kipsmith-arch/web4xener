<template>
  <div class="gene-table-page">
    <main>
      <div class="wrap">
        <div class="page-head">
          <h1>{{ $t('geneTable.title') }}</h1>
          <el-button
            size="small"
            :icon="CopyDocument"
            class="copy-btn"
            data-testid="gene-table-copy"
            @click="copyTableAsCsv"
          >
            {{ $t('geneTable.copy') }}
          </el-button>
        </div>

        <div class="filters">
          <el-select
            v-model="selectedSpecies"
            filterable
            clearable
            :placeholder="$t('geneTable.filterSpecies')"
            class="filter-select"
            data-testid="filter-species"
          >
            <el-option
              v-for="sp in speciesOptions"
              :key="sp"
              :label="sp"
              :value="sp"
            />
          </el-select>
          <el-select
            v-model="selectedCelltype"
            filterable
            clearable
            :placeholder="$t('geneTable.filterCelltype')"
            class="filter-select"
            data-testid="filter-celltype"
          >
            <el-option
              v-for="ct in celltypeOptions"
              :key="ct"
              :label="ct"
              :value="ct"
            />
          </el-select>
        </div>

        <div
          v-if="!error"
          class="table-wrap"
        >
          <el-table
            v-loading="loading"
            :data="filteredRows"
            border
            stripe
            style="width: 100%"
            max-height="max(180px, calc(100vh - 240px))"
          >
            <el-table-column
              v-for="col in columns"
              :key="col.prop"
              :prop="col.prop"
              :label="$t(`geneTable.${col.label}`)"
              :show-overflow-tooltip="col.tooltip"
              :align="col.numeric ? 'right' : 'left'"
              :min-width="col.tooltip ? 220 : 140"
            />
            <template #empty>
              {{ loading ? $t('geneTable.loading') : $t('geneTable.empty') }}
            </template>
          </el-table>
        </div>

        <p
          v-if="error"
          class="error"
          data-testid="gene-table-error"
        >
          {{ $t('geneTable.loadError') }}
        </p>
      </div>
    </main>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { csv, autoType, csvFormat } from 'd3'
import { CopyDocument } from '@element-plus/icons-vue'
import { ElNotification } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { copyText } from '@/utils/clipboard'

const { t } = useI18n()

// Toast below the sticky 60px TopNav so it never covers the nav tabs.
function toast(type, message) {
  ElNotification({ type, message, position: 'top-right', offset: 70, duration: 2000 })
}

const CSV_URL = '/species_celltype_Core_Broad_Narrow_Unique_gene_names.csv'

const columns = [
  { prop: 'Species', label: 'column.species' },
  { prop: 'Celltype', label: 'column.celltype' },
  { prop: 'Core_GeneNames', label: 'column.coreGenes', tooltip: true },
  { prop: 'Broad_GeneNames', label: 'column.broadGenes', tooltip: true },
  { prop: 'Narrow_GeneNames', label: 'column.narrowGenes', tooltip: true },
  { prop: 'Unique_GeneNames', label: 'column.uniqueGenes', tooltip: true },
  { prop: 'Core_MarkerOccurrenceCount', label: 'column.coreMarkerOccurrence', numeric: true },
  { prop: 'Broad_MarkerOccurrenceCount', label: 'column.broadMarkerOccurrence', numeric: true },
  { prop: 'Narrow_MarkerOccurrenceCount', label: 'column.narrowMarkerOccurrence', numeric: true },
  { prop: 'Unique_MarkerOccurrenceCount', label: 'column.uniqueMarkerOccurrence', numeric: true },
  { prop: 'Core_UniqueGeneCount', label: 'column.coreUniqueGene', numeric: true },
  { prop: 'Broad_UniqueGeneCount', label: 'column.broadUniqueGene', numeric: true },
  { prop: 'Narrow_UniqueGeneCount', label: 'column.narrowUniqueGene', numeric: true },
  { prop: 'Unique_UniqueGeneCount', label: 'column.uniqueUniqueGene', numeric: true },
  { prop: 'Total_MarkerOccurrenceCount', label: 'column.totalMarkerOccurrence', numeric: true },
  { prop: 'Total_UniqueGeneCount', label: 'column.totalUniqueGene', numeric: true },
]

const rows = ref([])
const loading = ref(true)
const error = ref(false)
const selectedSpecies = ref('')
const selectedCelltype = ref('')

const speciesOptions = computed(() =>
  [...new Set(rows.value
    .filter((r) => r.Species && (!selectedCelltype.value || r.Celltype === selectedCelltype.value))
    .map((r) => r.Species))].sort(),
)
const celltypeOptions = computed(() =>
  [...new Set(rows.value
    .filter((r) => r.Celltype && (!selectedSpecies.value || r.Species === selectedSpecies.value))
    .map((r) => r.Celltype))].sort(),
)

const filteredRows = computed(() =>
  rows.value.filter((r) => {
    const matchSp = !selectedSpecies.value || r.Species === selectedSpecies.value
    const matchCt = !selectedCelltype.value || r.Celltype === selectedCelltype.value
    return matchSp && matchCt
  }),
)

// Copy the currently displayed (filtered) rows as RFC-4180 CSV. Uses d3's
// csvFormat with the column prop order so fields containing commas (gene
// name lists) are quoted correctly. Headers are the raw prop names, matching
// the source CSV schema for downstream re-use.
async function copyTableAsCsv() {
  if (!filteredRows.value.length) {
    toast('warning', t('geneTable.copyEmpty'))
    return
  }
  const text = csvFormat(filteredRows.value, columns.map((c) => c.prop))
  const ok = await copyText(text)
  ok ? toast('success', t('geneTable.copySuccess')) : toast('error', t('geneTable.copyFailed'))
}

onMounted(async () => {
  try {
    const data = await csv(CSV_URL, autoType)
    rows.value = data
  } catch (err) {
    console.error('Gene table load failed:', err)
    error.value = true
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.gene-table-page {
  background: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
  min-height: calc(100vh - 60px);
}

.gene-table-page .wrap {
  max-width: 1400px;
  margin: 0 auto;
  padding: 24px 24px 40px;
}

.page-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.page-head h1 {
  margin: 0;
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-semibold);
}

.page-head .copy-btn {
  flex-shrink: 0;
}

.filters {
  display: flex;
  gap: 16px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.filter-select {
  width: 280px;
}

.table-wrap {
  position: relative;
  z-index: 2;
  background: transparent;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

/* Pull el-table internals above the global cell-pattern overlay and make
   their surfaces transparent, so the background motif reads through the
   semi-transparent rows instead of being covered. */
:deep(.el-table),
:deep(.el-table tr),
:deep(.el-table__body-wrapper),
:deep(.el-table__header-wrapper) {
  background: transparent;
}
:deep(.el-table th.el-table__cell) {
  background: rgba(255, 255, 255, 0.85);
}
/* Adjacent rows distinguished by different wash levels — the background
   pattern shows through both, more muted on the denser row. */
:deep(.el-table .el-table__row > td.el-table__cell) {
  background-color: rgba(255, 255, 255, 0.42) !important;
}
:deep(.el-table .el-table__row--striped > td.el-table__cell) {
  background-color: rgba(255, 255, 255, 0.7) !important;
}
/* Hover: drop the wash so the motif shows clearly. The row outline is
   drawn with INSET box-shadow on each cell — inset stays inside the cell,
   so it is NOT painted over by the next row's background (which is what
   killed the <tr> outline). Vertical cell borders are zeroed on hover so
   neighbouring cells butt flush and the horizontal lines join seamlessly. */
:deep(.el-table .el-table__row:hover > td.el-table__cell) {
  background-color: rgba(255, 255, 255, 0.08) !important;
  border-left-width: 0 !important;
  border-right-width: 0 !important;
  box-shadow: inset 0 2px 0 var(--color-primary), inset 0 -2px 0 var(--color-primary);
}
:deep(.el-table .el-table__row:hover > td.el-table__cell:first-child) {
  box-shadow: inset 2px 0 0 var(--color-primary), inset 0 2px 0 var(--color-primary), inset 0 -2px 0 var(--color-primary);
}
:deep(.el-table .el-table__row:hover > td.el-table__cell:last-child) {
  box-shadow: inset -2px 0 0 var(--color-primary), inset 0 2px 0 var(--color-primary), inset 0 -2px 0 var(--color-primary);
}

.error {
  margin-top: 16px;
  color: var(--color-danger);
  font-size: var(--font-size-base);
}
</style>
