---
title: 'Marker page: Workspace/Gene Table renames + row drill-down'
type: 'feature'
created: '2026-08-04'
status: 'done'
route: 'one-shot'
---

# Marker page: Workspace/Gene Table renames + row drill-down

## Intent

**Problem:** The gene-table page still carries the old naming ("Try", "Gene Table") and its full 16-column layout buries the marker-gene lists under numeric occurrence/count columns; there is no way to inspect one species×celltype combination in detail.

**Approach:** Rename the nav/page labels ("Try"→"Workspace", "Gene Table"/"基因表"→"Marker"/"标记"), drop the numeric columns from the table, and make clicking a row pin both the species and celltype filters at once — when the pair narrows to a single row that row grows **in place** (no separate expanded row): each gene-list cell switches from a truncated line to its full list in an independently scrollable box, with comma-separated genes wrapped line-by-line.

## Suggested Review Order

**In-place expansion & column filtering**

- Table renders only non-numeric columns; gene-list cells carry the in-place detail slot, other columns use default rendering.
  [`GeneTablePage.vue:166`](../../frontend/src/views/GeneTablePage.vue#L166)

- Cell slot: expanded row shows the full comma-wrapped list with a `—` placeholder for empty lists; otherwise a truncated line with a native hover tooltip.
  [`GeneTablePage.vue:71`](../../frontend/src/views/GeneTablePage.vue#L71)

- `isExpandedRow` keys the detail off the pinned single row; `rowClassName` adds the persistent `expanded-row` outline that makes the growth read as the row opening.
  [`GeneTablePage.vue:192`](../../frontend/src/views/GeneTablePage.vue#L192)

- `singleRow` derives from the filtered rows, so expansion is purely filter-driven (clear a filter to collapse).
  [`GeneTablePage.vue:190`](../../frontend/src/views/GeneTablePage.vue#L190)

- `geneList` splits on `,`, trims, drops empties — null-safe for d3 `autoType` empty fields.
  [`GeneTablePage.vue:210`](../../frontend/src/views/GeneTablePage.vue#L210)

- Expanded cells: each scrolls independently (max-height 260px) and the expanded row is outlined with the primary color to mirror the hover affordance.
  [`GeneTablePage.vue:343`](../../frontend/src/views/GeneTablePage.vue#L343)

**Row-click pin interaction**

- Row click pins species + celltype; the combination narrows the table to that single row, which then expands in place.
  [`GeneTablePage.vue:203`](../../frontend/src/views/GeneTablePage.vue#L203)

**Naming renames**

- EN: nav `Try`→`Workspace`, `Gene Table`→`Marker`, page title →`Marker`.
  [`en-US.js:30`](../../frontend/src/i18n/locales/en-US.js#L30)

- ZH: nav `试运行`→`工作区`, `基因表`→`标记`, page title →`标记`.
  [`zh-CN.js:28`](../../frontend/src/i18n/locales/zh-CN.js#L28)

**Tests**

- Real el-table mount covering hidden numeric columns, no expand caret, row-click pin + in-place expansion, comma-split lines, placeholders, and the single-row shape.
  [`GeneTablePage.test.js:148`](../../frontend/tests/unit/GeneTablePage.test.js#L148)
