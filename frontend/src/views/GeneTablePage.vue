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
            :row-class-name="rowClassName"
            border
            stripe
            style="width: 100%"
            max-height="max(180px, calc(100vh - 240px))"
            @row-click="onRowClick"
          >
            <el-table-column
              v-for="col in tableColumns"
              :key="col.prop"
              :prop="col.prop"
              :label="$t(`geneTable.${col.label}`)"
              :min-width="col.tooltip ? 220 : 140"
            >
              <template #header>
                <span class="col-header">
                  {{ $t(`geneTable.${col.label}`) }}
                  <el-tooltip
                    v-if="col.hint"
                    :content="$t(`geneTable.${col.hint}`)"
                    placement="top"
                    :show-after="200"
                  >
                    <el-icon class="hint-icon">
                      <QuestionFilled />
                    </el-icon>
                  </el-tooltip>
                </span>
              </template>
              <template
                v-if="col.tooltip"
                #default="{ row }"
              >
                <div
                  v-if="isExpandedRow(row)"
                  class="cell-detail"
                  :data-testid="`marker-detail-${col.prop}`"
                >
                  <span
                    v-for="(gene, i) in geneList(row[col.prop])"
                    :key="`${gene}-${i}`"
                    class="gene-line"
                  >
                    {{ gene }}
                  </span>
                  <span
                    v-if="!geneList(row[col.prop]).length"
                    class="gene-line gene-empty"
                  >
                    —
                  </span>
                </div>
                <span
                  v-else
                  class="cell-truncate"
                  :title="row[col.prop] || ''"
                >
                  {{ row[col.prop] }}
                </span>
              </template>
            </el-table-column>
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
import { CopyDocument, QuestionFilled } from '@element-plus/icons-vue'
import { ElNotification } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { copyText } from '@/utils/clipboard'

const { t } = useI18n()

// Toast below the sticky 60px TopNav so it never covers the nav tabs.
function toast(type, message) {
  ElNotification({ type, message, position: 'top-right', offset: 70, duration: 2000 })
}

const CSV_URL = '/species_celltype_gene_names_with_evidence.csv'

// Column props mirror the source CSV header names exactly, so the copy-to-CSV
// output stays schema-identical to the served file for downstream re-use.
const columns = [
  { prop: 'Species', label: 'column.species' },
  { prop: 'Celltype', label: 'column.celltype' },
  { prop: 'Core GeneNames', label: 'column.coreGenes', tooltip: true, hint: 'column.coreGenesHint' },
  { prop: 'Broad GeneNames', label: 'column.broadGenes', tooltip: true, hint: 'column.broadGenesHint' },
  { prop: 'Narrow GeneNames', label: 'column.narrowGenes', tooltip: true, hint: 'column.narrowGenesHint' },
  { prop: 'Unique GeneNames', label: 'column.uniqueGenes', tooltip: true, hint: 'column.uniqueGenesHint' },
  { prop: 'Core MarkerOccurrenceCount', label: 'column.coreMarkerOccurrence', numeric: true },
  { prop: 'Broad MarkerOccurrenceCount', label: 'column.broadMarkerOccurrence', numeric: true },
  { prop: 'Narrow MarkerOccurrenceCount', label: 'column.narrowMarkerOccurrence', numeric: true },
  { prop: 'Unique MarkerOccurrenceCount', label: 'column.uniqueMarkerOccurrence', numeric: true },
  { prop: 'Core UniqueGeneCount', label: 'column.coreUniqueGene', numeric: true },
  { prop: 'Broad UniqueGeneCount', label: 'column.broadUniqueGene', numeric: true },
  { prop: 'Narrow UniqueGeneCount', label: 'column.narrowUniqueGene', numeric: true },
  { prop: 'Unique UniqueGeneCount', label: 'column.uniqueUniqueGene', numeric: true },
  { prop: 'Total MarkerOccurrenceCount', label: 'column.totalMarkerOccurrence', numeric: true },
  { prop: 'Total UniqueGeneCount', label: 'column.totalUniqueGene', numeric: true },
  { prop: 'EVIDENCE', label: 'column.evidence', tooltip: true },
]

const rows = ref([])
const loading = ref(true)
const error = ref(false)
const selectedSpecies = ref('')
const selectedCelltype = ref('')

// Only the identifier + gene-list columns are shown in the table; numeric
// occurrence/count columns stay hidden.
const tableColumns = computed(() => columns.filter((c) => !c.numeric))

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

// When both filters are set there is theoretically exactly one row left.
// That lone row grows in place: each gene-list cell switches from the
// truncated single-line value to its full, individually scrollable list.
const singleRow = computed(() => (filteredRows.value.length === 1 ? filteredRows.value[0] : null))

function isExpandedRow(row) {
  return singleRow.value === row
}

// Highlight the expanded row so the in-place growth reads as intentional.
function rowClassName({ row }) {
  return isExpandedRow(row) ? 'expanded-row' : ''
}

// Clicking a row pins BOTH the species and celltype filters at once; the
// combination narrows the table to that single row, which then expands.
// Note (24-C1 AC3 wording): the story's "column-click highlight" path has no
// implementation — only this row path exists (the column headers have no
// click handler). Documented closure, not a regression.
function onRowClick(row) {
  selectedSpecies.value = row.Species
  selectedCelltype.value = row.Celltype
}

// Split a comma- or pipe-separated list into individual lines so the
// expanded cell content wraps after every delimiter (gene lists use commas,
// the EVIDENCE accession list uses pipes).
function geneList(value) {
  return String(value ?? '')
    .split(/[,|]/)
    .map((s) => s.trim())
    .filter(Boolean)
}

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

/* Clicking a row pins both filters — surface it with a pointer cursor. */
:deep(.el-table .el-table__row) {
  cursor: pointer;
}

/* The pinned single row grows in place: its gene-list cells switch from
   truncated single-line values to full scrollable lists. The persistent
   outline mirrors the hover affordance so it reads as an open row. */
:deep(.el-table .expanded-row > td.el-table__cell) {
  background-color: rgba(255, 255, 255, 0.78) !important;
  box-shadow: inset 0 2px 0 var(--color-primary), inset 0 -2px 0 var(--color-primary);
}
:deep(.el-table .expanded-row > td.el-table__cell:first-child) {
  box-shadow: inset 2px 0 0 var(--color-primary), inset 0 2px 0 var(--color-primary), inset 0 -2px 0 var(--color-primary);
}
:deep(.el-table .expanded-row > td.el-table__cell:last-child) {
  box-shadow: inset -2px 0 0 var(--color-primary), inset 0 2px 0 var(--color-primary), inset 0 -2px 0 var(--color-primary);
}

/* Collapsed state: single-line value with ellipsis + native hover tooltip. */
.cell-truncate {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.col-header {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.hint-icon {
  position: relative;
  font-size: 14px;
  color: var(--color-text-secondary);
  cursor: help;
}

/* 24.C1 review deferred: the 14px glyph sits below the 44px touch target
   (WCAG 2.5.5). The ::after overlay extends the hit area to 44×44 without
   inflating the header row height or the drawn icon size — pointer/tap
   events on the overlay hit the el-icon, so the el-tooltip trigger works. */
.hint-icon::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 44px;
  height: 44px;
  transform: translate(-50%, -50%);
}

/* Expanded state: the full gene list inside its own scrollable cell. */
.cell-detail {
  max-height: 260px;
  overflow-y: auto;
  padding: 4px 0;
  font-family: var(--font-mono);
  font-size: var(--font-size-sm);
}

.gene-line {
  display: block;
  line-height: 1.7;
  color: var(--color-text);
}

.gene-empty {
  color: var(--color-text-secondary);
}

.error {
  margin-top: 16px;
  color: var(--color-danger);
  font-size: var(--font-size-base);
}

/* Mobile tier (<768px — contract §1.1): the table scrolls horizontally
   INSIDE .table-wrap instead of clipping, filters stack vertically, and
   every control reaches ≥44×44px. Desktop behavior is untouched. */
@media (max-width: 767px) {
  .gene-table-page .wrap {
    padding: 16px 16px 32px;
  }

  .page-head .copy-btn {
    min-height: 44px;
    min-width: 44px;
  }

  .filters {
    flex-direction: column;
    align-items: stretch;
  }

  .filter-select {
    width: 100%;
  }

  :deep(.filter-select .el-select__wrapper) {
    min-height: 44px;
  }

  .table-wrap {
    max-width: 100%;
    overflow-x: auto;
    overflow-y: hidden;
  }
}
</style>
