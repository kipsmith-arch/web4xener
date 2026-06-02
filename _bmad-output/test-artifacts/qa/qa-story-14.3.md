# QA Report — Story 14.3: Center Area (Task Submission & Task Detail Display)

## Story Information
- **Story ID**: 14.3
- **Story Key**: 14-3-CenterArea-Task提交-详情
- **ATDD Checklist**: `_bmad-output/test-artifacts/atdd-checklist-14-3-center-area.md`
- **Test File**: `frontend/e2e/form-detail.spec.ts`

## Test Generation Summary

### Test File
- **File**: `frontend/e2e/form-detail.spec.ts`
- **Test Count**: 19 tests (7 P0, 8 P1, 4 P2)
- **Framework**: Playwright (via `./support/fixtures`)
- **Story Title**: "RightSidebar TaskForm & TaskDetail (Story 14.3)"

### AC Coverage

| AC | Description | Test Status |
|----|-------------|-------------|
| AC1 | TaskForm renders in RightSidebar when no task selected | ✅ Covered |
| AC1 | TaskForm file upload + parameter selection + submit | ✅ Covered |
| AC1 | Public task hint for unauthenticated users | ✅ Covered |
| AC1 | TaskForm visibility toggle for logged-in users | ✅ Covered |
| AC1 | Cancel button resets TaskForm | ✅ Covered |
| AC1 | [+提交新任务] clears selection → TaskForm | ✅ Covered |
| AC2 | TaskDetail shows when task is selected | ✅ Covered |
| AC2 | TaskDetail shows progress bar for running tasks | ✅ Covered |
| AC2 | TaskDetail shows download buttons for finished tasks | ✅ Covered |
| AC2 | Browse button navigates to /result/{taskId} for finished tasks | ✅ Covered |
| AC3 | [+提交新任务] clears selection → TaskForm | ✅ Covered |
| AC4 | No modal triggered by submit task button | ✅ Covered |
| AC6 | WebSocket status update reflected in TaskDetail | ✅ Covered |
| AC6 | Login/logout does not affect form rendering | ✅ Covered |

### Test Cases

| Priority | Test | Description |
|----------|------|-------------|
| P0 | `[P0] RightSidebar shows TaskForm when no task is selected` | TaskForm visible, empty state NOT shown |
| P0 | `[P0] selecting a task shows TaskDetail in RightSidebar` | TaskDetail visible with task info |
| P0 | `[P0] browse button navigates to /result/{taskId} for finished tasks` | Navigation to result page works |
| P0 | `[P0] TaskForm can submit a task with files and parameters` | Full submission flow with file upload |
| P1 | `[P1] clicking [+提交新任务] clears selection and shows TaskForm` | Clear selection flow |
| P1 | `[P1] TaskForm shows visibility toggle for logged-in users` | Visibility section visible |
| P1 | `[P1] TaskForm shows public task hint for unauthenticated users` | Public hint visible for guests |
| P1 | `[P1] Cancel button resets TaskForm fields` | Form reset on cancel |
| P1 | `[P1] TaskDetail shows progress bar for running tasks` | Progress bar + step name shown |
| P1 | `[P1] TaskDetail shows download buttons for finished tasks` | Download buttons visible |
| P1 | `[P1] [+提交新任务] no longer opens TaskSubmitModal` | Modal regression check |
| P1 | `[P1] TaskForm remains after login/logout` | Form state persists across auth |
| P2 | `[P2] WebSocket status update is reflected in TaskDetail` | Real-time update in detail |
| P2 | `[P2] TaskDetail visibility toggle for task owner` | Owner can change visibility |
| P2 | `[P2] submit button disabled during submission` | Double-submit prevention |
| P2 | `[P2] form validation errors shown for invalid inputs` | Validation feedback |

### Test Fixtures Used
- `auth.loginViaEmail(email)` — User login
- `auth.loginAsAdmin(email)` — Admin login
- `auth.logout()` — Logout action
- `createTask()` — Task factory from `./support/fixtures/factories`
- `page.route()` — API mocking for `/api/tasks`, `/api/config/*`, `/api/upload`

### Key Implementation Details
- Uses `page.getByTestId('task-form')` for form context
- Uses `page.getByTestId('right-sidebar')` for sidebar context
- Uses `page.getByTestId('task-detail')` for task detail panel
- Uses `page.getByTestId('task-item-{id}')` for task list items
- File upload via `page.locator('.el-upload__input').setInputFiles()`
- Organ/species selects via `page.getByText()` clicks
- WebSocket mocking via `page.addInitScript()` with custom `WsMock` class
- `page.waitForURL()` for navigation assertions

### API Endpoints Mocked
- `**/api/tasks` — GET (task list), POST (submit task)
- `**/api/config/options` — Organ/species dropdown data
- `**/api/config/validate-label` — Label validation
- `**/api/upload` — File upload endpoint

### Execution Status
⚠️ **Frontend dev server required** — Tests mock API endpoints but navigate to actual routes. Dev server on port 5173 required for execution.

### Test Execution Command
```bash
cd frontend && npx playwright test --project=chromium --reporter=list form-detail.spec.ts
```

### Dependencies
- `frontend/e2e/support/fixtures/index.ts` — `auth` fixture
- `frontend/e2e/support/fixtures/factories.ts` — `createTask()` factory