---
title: 'Move View-Switcher into FloatingPanel Header'
type: 'bugfix'
created: '2026-06-25'
status: 'done'
route: 'one-shot'
---

## Intent

**Problem:** The standalone `ViewSwitcher` component (z-index: 200, absolutely positioned at page center-right) visually overlaps the `FloatingPanel` (z-index: 100), blocking access to panel content and controls.

**Approach:** Move the three view-switch buttons (UMAP / Graph / Table) into the `FloatingPanel` header row, right after the "Info Panel" title. Eliminate the standalone `ViewSwitcher` from `ResultPage` entirely, passing `activeView` and `@view-change` to `FloatingPanel` instead.

## Suggested Review Order

1. [`frontend/src/components/result/FloatingPanel.vue`](../../frontend/src/components/result/FloatingPanel.vue) — Core change: view-switch buttons in header, new `activeView` prop + `view-change` emit, CSS for primary-header button styling.
2. [`frontend/src/views/ResultPage.vue`](../../frontend/src/views/ResultPage.vue) — Removed `<ViewSwitcher>`, wired `:active-view` + `@view-change` to `<FloatingPanel>`.
3. [`frontend/tests/unit/FloatingPanel-story14_8.test.js`](../../frontend/tests/unit/FloatingPanel-story14_8.test.js) — Updated fragile `[data-testid="floating-panel-header"] button` selector → `[data-testid="floating-panel-collapse-btn"]`.
4. [`frontend/tests/unit/FloatingPanel-story16_1-mount.test.js`](../../frontend/tests/unit/FloatingPanel-story16_1-mount.test.js) — Same selector fix + `activeView` added to `FloatingPanelStub` props.
5. [`frontend/tests/unit/ResultPage.test.js`](../../frontend/tests/unit/ResultPage.test.js) — Removed unused `ViewSwitcher` stubs.
6. [`frontend/tests/unit/ResultPage-story16_1-mount.test.js`](../../frontend/tests/unit/ResultPage-story16_1-mount.test.js) — Removed `ViewSwitcherStub` (dead definition + usage).

## Verification

**Commands:**
- `cd frontend && npm run lint -- --quiet` — expected: no output (pass)
- `cd frontend && npm run build` — expected: `✓ built`
- `cd frontend && npx vitest run` — expected: 12 pre-existing failures unchanged, 0 new failures
