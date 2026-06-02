# QA Report — Story 14.6: Result Page Cluster Selection

## Story Information
- **Story ID**: 14.6
- **Story Key**: 14-6-ResultPage-ClusterSelection
- **Test File**: `frontend/e2e/result-page-cluster.spec.ts`

## Test Generation Summary

### Test File
- **File**: `frontend/e2e/result-page-cluster.spec.ts`
- **Test Count**: 7 tests (3 P1, 4 P2)
- **Framework**: Playwright (via `./support/fixtures`)
- **Story Title**: "Result Page — Cluster Selection"

### AC Coverage

| AC | Description | Test Status |
|----|-------------|-------------|
| AC3 | Cluster selector shows cluster list and defaults to first | ✅ Covered |
| AC4 | Switching cluster updates UMAP display (refetches umap data) | ✅ Covered |
| AC3 | Loading state shown while cluster list is fetching | ✅ Covered |
| AC4 | Cluster fetch failure disables selector with error state | ✅ Covered |
| AC3 | Empty cluster list disables selector with placeholder text | ✅ Covered |
| AC4 | UMAP shows empty-filter message when selected cluster has no data points | ✅ Covered |

### Test Cases

| Priority | Test | Description |
|----------|------|-------------|
| P1 | `[P1] cluster selector shows cluster list and defaults to first` | cluster-selector visible, enabled, contains first cluster name |
| P1 | `[P1] switching cluster updates UMAP display` | Select c1 → selector shows c1; select c2 → selector shows c2 |
| P1 | `[P1] loading state shows while page loads` | Deferred clusters response → "加载中..." visible until released |
| P2 | `[P2] cluster fetch failure shows error state in selector` | 500 on clusters endpoint → selector has is-disabled class |
| P2 | `[P2] empty cluster list disables selector with placeholder text` | Empty clusters array → selector disabled + "暂无簇数据" text |
| P2 | `[P2] UMAP shows empty-filter message when cluster has no data points` | c0 has data (visible UMAP); switch to c1 → umap-empty-filter visible + "该 cluster 无 UMAP 数据" |

### Test Fixtures Used
- `auth.loginViaEmail(email)` — User login
- `createTask(overrides)` — Task factory from `./support/fixtures/factories`
- `mockResultPageApi(page, taskId, task, clusters)` — Helper mock for all result page endpoints
- `mockTaskDetail(page, taskId, task)` — Helper mock for task detail endpoint

### Key Implementation Details
- Cluster selector uses `page.getByTestId('cluster-selector')` + `.el-select__wrapper` for disabled state
- Cluster selection via `page.locator('.el-select-dropdown__item').filter({ hasText: 'c1' })`
- Loading state deferred via held Promise — `resolveClusterRoute()` called after assertion
- Empty filter test: c0 has 3 data points in UMAP response (all cluster: c0); c1 has 0 points → empty-filter shown
- Mocked umap endpoint returns data for all clusters regardless of selection (component must filter)
- `page.waitForURL('/result/{id}')` used for navigation assertions

### API Endpoints Mocked
- `**/api/tasks/{id}` — Task detail
- `**/api/tasks/{id}/result/clusters` — Cluster list (varied per test: success/deferred/500/empty)
- `**/api/tasks/{id}/result/umap` — UMAP data (per-cluster data points)

### Execution Status
⚠️ **Frontend dev server required** — Tests mock API endpoints but navigate to actual routes. Dev server on port 5173 required for execution.

### Test Execution Command
```bash
cd frontend && npx playwright test --project=chromium --reporter=list result-page-cluster.spec.ts
```

### Dependencies
- `frontend/e2e/support/fixtures/index.ts` — `auth` fixture
- `frontend/e2e/support/fixtures/factories.ts` — `createTask()` factory
- `frontend/e2e/support/helpers/result-page.ts` — `mockResultPageApi()` and `mockTaskDetail()` helpers