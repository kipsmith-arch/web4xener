# QA Report — Story 14.5: Result Page View Switcher

## Story Information
- **Story ID**: 14.5
- **Story Key**: 14-5-ResultPage-ViewSwitcher
- **Test File**: `frontend/e2e/result-page-view-switcher.spec.ts`

## Test Generation Summary

### Test File
- **File**: `frontend/e2e/result-page-view-switcher.spec.ts`
- **Test Count**: 9 tests (3 P1, 6 P2)
- **Framework**: Playwright (via `./support/fixtures`)
- **Story Title**: "Result Page — View Switcher"

### AC Coverage

| AC | Description | Test Status |
|----|-------------|-------------|
| AC5 | ViewSwitcher shows three vertical buttons (UMAP / Graph / Table) | ✅ Covered |
| AC6 | Clicking Graph button switches view to Graph placeholder | ✅ Covered |
| AC7 | Clicking Table button switches view to Table placeholder | ✅ Covered |
| AC8 | Cluster selection persists across view switches (UMAP → Graph → UMAP) | ✅ Covered |
| AC9 | Download button visible and triggers file download request | ✅ Covered |

### Test Cases

| Priority | Test | Description |
|----------|------|-------------|
| P1 | `[P1] ViewSwitcher shows three vertical buttons` | view-switcher, view-btn-umap, view-btn-graph, view-btn-table all visible |
| P1 | `[P1] clicking view button switches visible view` | Click graph button → view-btn-graph gets el-button--primary class + graph placeholder visible |
| P1 | `[P1] UMAP fetch failure shows error message` | Mock 500 on umap endpoint → "获取UMAP数据失败" visible |
| P2 | `[P2] Graph mode shows placeholder` | Click graph → "关系图视图将在后续迭代中实现" visible |
| P2 | `[P2] Table mode shows placeholder` | Click table → "证据表视图将在后续迭代中实现" visible |
| P2 | `[P2] view switching keeps selected cluster unchanged` | Select c1 → switch to graph → switch back → cluster-selector still shows c1 |
| P2 | `[P2] download button triggers file download` | Intercept `/api/tasks/{id}/download/xener-result`; click triggers route request |
| P2 | `[P2] page navigation elements render within acceptable time` | Elapsed time < 5000ms for mocked API page load |
| P2 | `[P2] result page loads without console errors` | No console errors emitted after page fully renders |

### Test Fixtures Used
- `auth.loginViaEmail(email)` — User login
- `createTask(overrides)` — Task factory from `./support/fixtures/factories`
- `mockResultPageApi(page, taskId, task, clusters)` — Helper mock for all result page endpoints
- `mockTaskDetail(page, taskId, task)` — Helper mock for task detail endpoint

### Key Implementation Details
- View switcher buttons use `page.getByTestId('view-btn-umap/graph/table')`
- Active button state via `toHaveClass(/el-button--primary/)`
- Cluster persistence uses `page.locator('.el-select-dropdown__item').filter({ hasText: 'c1' })`
- Download test intercepts `/api/tasks/{id}/download/xener-result` and sets `downloadRequested` flag
- Console error test uses `page.on('console', ...)` to capture error messages
- Timing test uses `Date.now()` delta with 5000ms threshold (NFR)
- WaitForTimeout replaced with `expect.poll()` for download check and `expect().toBeVisible()` implicit waits

### API Endpoints Mocked
- `**/api/tasks/{id}` — Task detail
- `**/api/tasks/{id}/result/clusters` — Cluster list
- `**/api/tasks/{id}/result/umap` — UMAP data
- `**/api/tasks/{id}/download/xener-result` — Download trigger (aborted in test)

### Execution Status
⚠️ **Frontend dev server required** — Tests mock API endpoints but navigate to actual routes. Dev server on port 5173 required for execution.

### Test Execution Command
```bash
cd frontend && npx playwright test --project=chromium --reporter=list result-page-view-switcher.spec.ts
```

### Dependencies
- `frontend/e2e/support/fixtures/index.ts` — `auth` fixture
- `frontend/e2e/support/fixtures/factories.ts` — `createTask()` factory
- `frontend/e2e/support/helpers/result-page.ts` — `mockResultPageApi()` and `mockTaskDetail()` helpers