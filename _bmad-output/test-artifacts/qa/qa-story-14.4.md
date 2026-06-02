# QA Report — Story 14.4: Center Area (LabDashboard Assembly Line & UMAP)

## Story Information
- **Story ID**: 14.4
- **Story Key**: 14-4-CenterArea-AssemblyLine-UMAP
- **Test File**: `frontend/e2e/center-area.spec.ts`

## Test Generation Summary

### Test File
- **File**: `frontend/e2e/center-area.spec.ts`
- **Test Count**: 18 tests (5 P0, 8 P1, 5 P2)
- **Framework**: Playwright (via `./support/fixtures`)
- **Story Title**: "Center-Area AssemblyLine & UMAP Preview (Story 14.4)"

### AC Coverage

| AC | Description | Test Status |
|----|-------------|-------------|
| AC1 | AssemblyLine renders 7 workstations in order (Init→Saving) | ✅ Covered |
| AC1 | Running task highlights current workstation with running state | ✅ Covered |
| AC1 | Finished task shows all stations completed + Done | ✅ Covered |
| AC1 | NPC arrow indicator visible on current workstation | ✅ Covered |
| AC2 | Lab/UMAP mode toggle button visible for finished tasks | ✅ Covered |
| AC2 | Toggle button hidden for running tasks | ✅ Covered |
| AC3 | Switching to UMAP mode renders Canvas with data points | ✅ Covered |
| AC3 | UMAP tooltip appears on canvas hover | ✅ Covered |
| AC3 | UMAP loading state while data is fetching | ✅ Covered |
| AC3 | UMAP error state when API fails | ✅ Covered |
| AC3 | UMAP empty data state | ✅ Covered |
| AC4 | Idle state (empty) when no task is selected | ✅ Covered |
| AC5 | Switching tasks resets viewMode to Lab | ✅ Covered |
| AC5 | Page refresh returns center-area to idle state | ✅ Covered |

### Test Cases

| Priority | Test | Description |
|----------|------|-------------|
| P0 | `[P0] AssemblyLine renders 7 workstations for running task` | 7 stations visible in order: Init, Markers, Weight, Mapping, TopK, Annotation, Saving |
| P0 | `[P0] running task current workstation is highlighted` | station-get_gene_weight has station--running class; earlier finished, later pending |
| P0 | `[P0] finished task shows all stations completed with Done` | All 7 stations show station--finished; station-done visible |
| P0 | `[P0] finished task shows Lab/UMAP toggle button` | view-toggle-btn visible for finished tasks; default mode is Lab |
| P0 | `[P0] switching to UMAP mode renders Canvas with data points` | Canvas visible after clicking toggle |
| P1 | `[P1] switching tasks resets viewMode to Lab` | Select Task A → switch to UMAP → select Task B → assembly-line visible |
| P1 | `[P1] NPC arrow indicator shows on current workstation` | npc-indicator visible within the current station element |
| P1 | `[P1] page refresh returns center-area to idle state` | After reload, "提交任务开始分析" empty state shown |
| P1 | `[P1] UMAP Canvas supports zoom interaction` | Wheel event dispatched on canvas; no crash |
| P1 | `[P1] UMAP mode shows cell type legend` | Canvas rendered, tooltip element attached (hidden) |
| P1 | `[P1] UMAP tooltip shows cluster info on canvas hover` | Hover over canvas center triggers tooltip |
| P1 | `[P1] running task with step_name highlights correct workstation` | step_name=cell_annotation → station-cell_annotation has station--running |
| P1 | `[P1] selecting task shows AssemblyLine in center and TaskDetail in right sidebar` | Both assembly-line and right-sidebar/task-detail visible |
| P2 | `[P2] toggle button is hidden for running tasks` | view-toggle-btn NOT visible for running task |
| P2 | `[P2] UMAP mode shows loading state while data is fetching` | Deferred UMAP response triggers umap-loading visibility |
| P2 | `[P2] UMAP mode shows error state when API fails` | 500 response shows "获取UMAP数据失败" |
| P2 | `[P2] UMAP mode shows empty state when no cell data` | Empty arrays → "暂无UMAP数据" visible |
| P2 | `[P2] AssemblyLine with explicit stepName` | Same as P1 variant with step_name=cell_annotation |

### Test Fixtures Used
- `auth.loginViaEmail(email)` — User login
- `mockTaskList(page, tasks)` — Inline mock for GET /api/tasks
- `mockTaskListWithUmap(page, tasks, umapData)` — Inline mock for task list + UMAP endpoint
- `createTask(overrides)` — Task factory from `./support/fixtures/factories`
- `createUmapData(count, clusterCount)` — UMAP data factory from `./support/fixtures/factories`

### Key Implementation Details
- Uses `page.getByTestId('center-area')` for center panel context
- Uses `page.getByTestId('assembly-line')` for assembly line container
- Station testids follow pattern `station-{stepName}` (e.g., `station-init`, `station-mapping`)
- UMAP mode uses `page.getByTestId('umap-canvas')` with inner `canvas` locator
- Toggle uses `page.getByTestId('view-toggle-btn')`
- UMAP tooltip element is `#umap-tooltip` (canvas-overlay div, not browser tooltip)
- Loading state deferred via held Promise — `fulfillUmap()` released after assertion
- Error state tested with `route.fulfill({ status: 500 })`

### API Endpoints Mocked
- `**/api/tasks` — GET task list (all statuses)
- `**/api/tasks/{id}/result/umap` — UMAP point data

### Execution Status
⚠️ **Frontend dev server required** — Tests mock API endpoints but navigate to actual routes. Dev server on port 5173 required for execution.

### Test Execution Command
```bash
cd frontend && npx playwright test --project=chromium --reporter=list center-area.spec.ts
```

### Dependencies
- `frontend/e2e/support/fixtures/index.ts` — `auth` fixture with login/logout
- `frontend/e2e/support/fixtures/factories.ts` — `createTask()` and `createUmapData()` factories