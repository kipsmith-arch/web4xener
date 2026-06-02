# QA Report — Story 14.1: Router Convergence

## Story Information
- **Story ID**: 14.1
- **Story Key**: 14-1-路由收敛
- **Test File**: `frontend/e2e/router-convergence.spec.ts`

## Test Generation Summary

### Test File
- **File**: `frontend/e2e/router-convergence.spec.ts`
- **Test Count**: 9 tests (5 P0, 3 P1, 1 P2)
- **Framework**: Playwright (via `./support/fixtures`)

### AC Coverage

| AC | Description | Test Status |
|----|-------------|-------------|
| AC1 | Admin login redirects to /admin + "返回主页" button works | ✅ Covered |
| AC2 | Non-admin stays on / after login (no redirect) | ✅ Covered |
| AC3 | Logout redirects to / | ✅ Covered |
| AC4 | /admin route guard redirects non-admin to / | ✅ Covered |
| AC5 | /result/:taskId loads correctly with task info + back btn | ✅ Covered |
| AC6 | ResultPage back button navigates to / | ✅ Covered |
| AC7 | NavHeader (login/logout controls) visible on every route | ✅ Covered |
| AC8 | Unknown/nonexistent route → redirect to / | ✅ Covered |
| AC9 | Task submission via inline TaskForm works after routing | ✅ Covered |

### Test Cases

| Priority | Test | Description |
|----------|------|-------------|
| P0 | `[P0] admin login redirects to /admin and home button works` | Admin user redirected to /admin, "返回主页" button navigates back to / |
| P0 | `[P0] non-admin stays on / after login` | Non-admin user remains on /, user email visible |
| P0 | `[P0] task submission via inline TaskForm works after routing` | TaskForm still renders in sidebar after login/routing |
| P1 | `[P1] logout redirects to /` | Logout returns to /, login trigger visible |
| P1 | `[P1] /admin route guard redirects non-admin` | Non-admin navigating to /admin gets redirected to / |
| P1 | `[P1] /result/:taskId loads and shows task info` | ResultPage renders task label and back button |
| P1 | `[P1] result page back button navigates home` | Back button click navigates to / |
| P1 | `[P1] NavHeader visible on all routes` | Login/logout controls visible on /, /result, /admin |
| P2 | `[P2] unknown route redirects to /` | Catch-all route redirects to / |

### Test Fixtures Used
- `auth.loginAsAdmin(email)` — Admin login via API mock
- `auth.loginViaEmail(email)` — Regular user login
- `auth.logout()` — Logout action
- `createTask()` — Task factory from `./support/fixtures/factories`
- `page.route()` — API mocking for `/api/tasks` and `/api/tasks/{id}`

### Key Implementation Details
- Tests use `page.waitForURL()` for route assertions
- Admin guard test mocks `**/api/tasks` with empty task list to allow LabDashboard to load cleanly
- Result page tests mock task detail API with `createTask()` factory
- `page.getByTestId()` used for semantic element selection
- NavHeader test checks `login-trigger`, `user-email`, `admin-page` testids

### Execution Status
⚠️ **Frontend dev server required** — Tests mock API endpoints but navigate to actual routes. Dev server on port 5173 required for execution.

### Test Execution Command
```bash
cd frontend && npx playwright test --project=chromium --reporter=list router-convergence.spec.ts
```

### Dependencies
- `frontend/e2e/support/fixtures/index.ts` — `auth` fixture with login/logout
- `frontend/e2e/support/fixtures/factories.ts` — `createTask()` factory