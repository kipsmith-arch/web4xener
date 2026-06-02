# QA Report — Story 14.2: Three-Column Layout

## Story Information
- **Story ID**: 14.2
- **Story Key**: 14-2-三栏布局
- **Test File**: `frontend/e2e/three-column-layout.spec.ts`

## ⚠️ File Name Collision Warning

The file `frontend/e2e/three-column-layout.spec.ts` currently contains **Story 14.9 tests** ("Old Components Cleanup") — not Story 14.2 tests.

The correct Story 14.2 test content (sidebar visibility, task list, three-column layout) needs to be either:
1. **Renamed**: Rename the current `three-column-layout.spec.ts` → `old-components-cleanup.spec.ts` and create a new `three-column-layout.spec.ts` for Story 14.2
2. **Inlined**: Move Story 14.9 content into a new file and replace `three-column-layout.spec.ts` with Story 14.2 tests

---

## Test Generation Summary

### Expected Test File (Story 14.2)
- **File**: `frontend/e2e/three-column-layout.spec.ts`
- **Test Count**: ~8 tests (estimated P0/P1)
- **Framework**: Playwright (via `./support/fixtures`)

### Expected AC Coverage (Story 14.2)

| AC | Description | Expected Test Status |
|----|-------------|---------------------|
| AC1 | Three-column layout renders (left sidebar, center area, right sidebar) | Pending |
| AC2 | Left sidebar shows task list with task items | Pending |
| AC3 | Right sidebar shows TaskDetail when task selected | Pending |
| AC4 | Left sidebar submit button triggers TaskForm | Pending |
| AC5 | Layout persists across route navigation | Pending |

### Expected Test Cases (Story 14.2)

| Priority | Test | Description |
|----------|------|-------------|
| P0 | `[P0] three-column layout renders with left/center/right areas` | Verify all three panel areas are visible |
| P0 | `[P0] left sidebar shows task list items` | Verify task cards/tasks visible in sidebar |
| P0 | `[P0] right sidebar shows TaskForm when no task selected` | Empty state shows task submission form |
| P1 | `[P1] clicking task item selects it and shows TaskDetail` | Task selection triggers right panel update |
| P1 | `[P1] sidebar submit button shows TaskForm` | Clicking submit button renders form |
| P1 | `[P1] layout persists when navigating to /result/:taskId` | Three-column layout maintained |

### Fixtures Used
- `auth.loginViaEmail(email)` — User login
- `createTask()` — Task factory
- `page.route()` — API mocking for `/api/tasks`

### Key Implementation Details
- Tests use `page.getByTestId('left-sidebar')`, `page.getByTestId('center-area')`, `page.getByTestId('right-sidebar')` for layout verification
- Task items identified by `page.getByTestId('task-item-{id}')`
- TaskForm shown via `page.getByTestId('task-form')`
- TaskDetail shown via `page.getByTestId('task-detail')`

### Current File Status
The current `three-column-layout.spec.ts` contains **Story 14.9** tests — this is a file name collision that should be resolved.

### Recommended Fix
```bash
# Rename old file
mv frontend/e2e/three-column-layout.spec.ts frontend/e2e/old-components-cleanup.spec.ts
# Story 14.2 tests need to be created in the correctly named file
```

### Dependencies
- `frontend/e2e/support/fixtures/index.ts` — `auth` fixture
- `frontend/e2e/support/fixtures/factories.ts` — `createTask()` factory