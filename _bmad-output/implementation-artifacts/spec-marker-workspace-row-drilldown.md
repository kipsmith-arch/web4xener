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

**Approach:** Rename the nav/page labels ("Try"→"Workspace", "Gene Table"/"基因表"→"Marker"/"标记"), drop the numeric columns from the table, and make clicking a row pin both the species and celltype filters at once — when the pair narrows to a single row it auto-expands into per-column detail boxes, each independently scrollable, with comma-separated gene lists wrapped line-by-line.

## Suggested Review Order

**Column filtering & detail model**

- Table now renders only non-numeric columns; detail boxes are the tooltip-marked gene-list columns.
  [`GeneTablePage.vue:173`](../../frontend/src/views/GeneTablePage.vue#L173)

- Expand column renders one scrollable box per gene column with a comma-split line per gene and a placeholder for empty lists.
  [`GeneTablePage.vue:66`](../../frontend/src/views/GeneTablePage.vue#L66)

- `geneList` splits on `,`, trims, drops empties — null-safe for d3 `autoType` empty fields.
  [`GeneTablePage.vue:239`](../../frontend/src/views/GeneTablePage.vue#L239)

**Row-click pin & auto-expand interaction**

- Row click pins species + celltype and forces the expansion open (re-click works after a manual collapse; the caret stops propagation).
  [`GeneTablePage.vue:219`](../../frontend/src/views/GeneTablePage.vue#L219)

- `singleRow` watcher auto-expands the lone filtered row and clears expansion otherwise.
  [`GeneTablePage.vue:227`](../../frontend/src/views/GeneTablePage.vue#L227)

- `Species||Celltype` is the expand row key, guarded against duplicates on load.
  [`GeneTablePage.vue:198`](../../frontend/src/views/GeneTablePage.vue#L198)

**Naming renames**

- EN: nav `Try`→`Workspace`, `Gene Table`→`Marker`, page title →`Marker`.
  [`en-US.js:30`](../../frontend/src/i18n/locales/en-US.js#L30)

- ZH: nav `试运行`→`工作区`, `基因表`→`标记`, page title →`标记`.
  [`zh-CN.js:28`](../../frontend/src/i18n/locales/zh-CN.js#L28)

**Tests**

- Real el-table mount covering hidden numeric columns, row-click pin + auto-expand detail, comma-split lines, placeholders, and re-expand after collapse.
  [`GeneTablePage.test.js:148`](../../frontend/tests/unit/GeneTablePage.test.js#L148)
