---
title: 'Move View-Switcher into FloatingPanel Header'
type: 'bugfix'
created: '2026-06-25'
status: 'done'
route: 'one-shot'
---

## Intent

**Problem:** The standalone `ViewSwitcher` component (z-index: 200, absolutely positioned at page center-right) visually overlaps the `FloatingPanel` (z-index: 100), blocking access to panel content and controls.

**Approach:** Move the three view-switch controls (UMAP / Graph / Table) into the `FloatingPanel` header row as interactive text (`UMAP | Graph | Table`), right after the "Info Panel" title. Active view distinguished by text color and weight — no buttons to save space. Eliminate the standalone `ViewSwitcher` from `ResultPage` entirely.

## Suggested Review Order

1. [`frontend/src/components/result/FloatingPanel.vue`](../../frontend/src/components/result/FloatingPanel.vue) — Core change: text-based view switch (`UMAP | Graph | Table`) in header with `activeView` prop + `view-change` emit. Added `data-testid="floating-panel-collapse-btn"` on collapse toggle. Used `<span v-for>` (not `<template v-for>`) to avoid breaking naive SFC template-extraction regexes.
2. [`frontend/src/views/ResultPage.vue`](../../frontend/src/views/ResultPage.vue) — Removed `<ViewSwitcher>` component and import; wired `:active-view` + `@view-change` to `<FloatingPanel>`.
3. [`frontend/tests/unit/FloatingPanel-story14_8.test.js`](../../frontend/tests/unit/FloatingPanel-story14_8.test.js) — Updated fragile `[data-testid="floating-panel-header"] button` selector → `[data-testid="floating-panel-collapse-btn"]`.
4. [`frontend/tests/unit/FloatingPanel-story16_1-mount.test.js`](../../frontend/tests/unit/FloatingPanel-story16_1-mount.test.js) — Same selector fix + `activeView` added to `FloatingPanelStub` props.
5. [`frontend/tests/unit/ResultPage.test.js`](../../frontend/tests/unit/ResultPage.test.js) — Removed unused `ViewSwitcher` stubs.
6. [`frontend/tests/unit/ResultPage-story16_1-mount.test.js`](../../frontend/tests/unit/ResultPage-story16_1-mount.test.js) — Removed `ViewSwitcherStub` (dead definition + usage).
7. `frontend/src/components/common/ViewSwitcher.vue` — **Deleted** (dead component, functionality moved to FloatingPanel).
8. `frontend/tests/unit/ViewSwitcher.test.js` — **Deleted** (tests for deleted component).
9. [`frontend/e2e/result-page-view-switcher.spec.ts`](../../frontend/e2e/result-page-view-switcher.spec.ts) — Updated class assertion: `el-button--primary` → `active` (text-based active state).

## Verification

**Commands:**
- `cd frontend && npm run lint -- --quiet` — expected: no output (pass)
- `cd frontend && npm run build` — expected: `✓ built`
- `cd frontend && npx vitest run` — expected: 12 pre-existing failures unchanged, 0 new failures
