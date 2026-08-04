---
title: 'Marker page: switch to evidence CSV and show EVIDENCE column'
type: 'feature'
created: '2026-08-04'
status: 'done'
route: 'one-shot'
---

# Marker page: switch to evidence CSV and show EVIDENCE column

## Intent

**Problem:** The Marker page (GeneTablePage) displays marker-gene data from `species_celltype_Core_Broad_Narrow_Unique_gene_names.csv`, but the authoritative dataset is now `species_celltype_gene_names_with_evidence.csv`, which carries an extra `EVIDENCE` column (pipe-separated dataset accessions, e.g. `SRP338044|SRP398011`) that users need to see.

**Approach:** Point the page at the new CSV, mirror its space-named headers as table column props (so copy-to-CSV stays schema-identical), add an `EVIDENCE` column that truncates collapsed and expands line-by-line in the pinned-row drill-down, and update i18n + unit tests.

## Suggested Review Order

**Data-source switch & column schema**

- The one-line swap that pulls the new CSV with its evidence column into the page
  [`GeneTablePage.vue:137`](../../frontend/src/views/GeneTablePage.vue#L137)

- 17 columns now mirror the served CSV headers exactly; `EVIDENCE` (tooltip/expandable) sits last to match schema order
  [`GeneTablePage.vue:141`](../../frontend/src/views/GeneTablePage.vue#L141)

**Display behavior**

- Evidence is pipe-separated, so the expanded-cell splitter now handles both commas and pipes
  [`GeneTablePage.vue:214`](../../frontend/src/views/GeneTablePage.vue#L214)

**i18n**

- New `geneTable.column.evidence` key added to both locales
  [`en-US.js:364`](../../frontend/src/i18n/locales/en-US.js#L364)
  [`zh-CN.js:356`](../../frontend/src/i18n/locales/zh-CN.js#L356)

**Tests**

- Header order (17 cols, EVIDENCE last), visible column count (7), and pipe-split expansion are asserted
  [`GeneTablePage.test.js:105`](../../frontend/tests/unit/GeneTablePage.test.js#L105)
  [`GeneTablePage.test.js:175`](../../frontend/tests/unit/GeneTablePage.test.js#L175)
  [`GeneTablePage.test.js:207`](../../frontend/tests/unit/GeneTablePage.test.js#L207)
