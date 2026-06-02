---
storyId: '14.3'
storyKey: '14-3-右侧边栏-任务提交-任务详情'
stepsCompleted:
  - 'step-01-preflight-and-context'
  - 'step-02-identify-targets'
  - 'step-03-generate-tests'
  - 'step-04-validate-and-summarize'
lastStep: 'step-04-validate-and-summarize'
generatedTestFiles:
  - 'frontend/tests/unit/RightSidebar-story14_3.test.js'
  - 'frontend/tests/unit/TaskForm-story14_3.test.js'
inputDocuments:
  - '_bmad-output/test-artifacts/atdd-checklist-14-3-右侧边栏-任务提交-任务详情.md'
  - 'frontend/src/components/layout/RightSidebar.vue'
  - 'frontend/src/components/task/TaskForm.vue'
detectedStack: frontend
generationMode: create
---

# Story 14.3 — Automation Summary

## Execution Summary

| Metric | Value |
|--------|-------|
| Story | 14.3 — 右侧边栏-任务提交&任务详情 |
| Mode | Create |
| New Test Files | 2 |
| New Unit Tests | 31 (11 RightSidebar + 20 TaskForm) |
| Test Run | `npm test -- --run` (vitest run) |
| Result | ✅ All 31 new tests pass |

---

## Generated Test Files

### 1. `frontend/tests/unit/RightSidebar-story14_3.test.js`

Tests the `RightSidebar.vue` conditional rendering logic:
- **Conditional Rendering** (5 tests)
  - `should render TaskForm when selectedTask is null` — AC3
  - `should render TaskForm when selectedTask is undefined` — AC3
  - `should render TaskDetail when a task is selected` — AC2/AC3
  - `should switch from TaskForm to TaskDetail when task is selected` — AC3
  - `should switch back to TaskForm when selectedTask is cleared` — AC3
- **Props Passing** (2 tests)
  - `should pass isLoggedIn to TaskForm`
  - `should pass task, isLoggedIn, toggleLoading, isTaskOwner to TaskDetail`
- **Event Propagation** (2 tests)
  - `should emit submit-success when TaskForm emits submit-success`
  - `should emit visibility-change when TaskDetail emits visibility-change`
- **Structure** (2 tests)
  - `should have right-sidebar class`
  - `should have data-testid right-sidebar`

Uses `vi.hoisted()` for mock component co-location (avoids hoisting ReferenceError).

### 2. `frontend/tests/unit/TaskForm-story14_3.test.js`

Tests pure logic extracted from `TaskForm.vue`:
- **Visibility Toggle** (3 tests)
  - `should return private when confirming is true (cancel switch)` — AC1/P1
  - `should return public when newVal is "public" and not confirming` — AC1/P1
  - `should return private when newVal is "private"` — AC1/P1
- **Label Validation** (5 tests)
  - `should reject empty label` — AC1/P0
  - `should reject whitespace-only label`
  - `should reject label shorter than 3 characters` — AC1/P1
  - `should accept valid label` — AC1/P0
  - `should trim whitespace before validation` — AC1/P2
- **Form Reset** (2 tests)
  - `resetForm should restore all defaults` — AC1/P0
  - `initialVisible prop changes reset visibility default` — AC1/P2
- **Submit Validation** (6 tests)
  - `should reject when h5adFile is missing` — AC1/P0
  - `should reject when fastaFile is missing` — AC1/P0
  - `should reject when organ is not selected` — AC1/P1
  - `should reject when modelSpecies is empty` — AC1/P1
  - `should reject when label is empty` — AC1/P1
  - `should accept valid form` — AC1/P0
- **Visibility Section Display** (4 tests)
  - `visibility section should show for logged-in users` — AC1/P1
  - `visibility section should NOT show for unauthenticated users` — AC1/P1
  - `public hint should show for unauthenticated users` — AC1/P1
  - `public hint should NOT show for logged-in users` — AC1/P1

---

## ATDD Coverage Mapping

| AC | Scenario | Test Coverage |
|----|----------|---------------|
| AC1 | TaskForm renders in RightSidebar when no task selected | `RightSidebar conditional rendering — null` ✅ |
| AC1 | TaskForm submit (files + params + visibility toggle) | `Submit validation` + `Visibility toggle` ✅ |
| AC1 | TaskForm visibility toggle only for logged-in | `Visibility section display` ✅ |
| AC1 | TaskForm public hint for unauthenticated | `public hint should show` ✅ |
| AC1 | TaskForm cancel resets form | `resetForm defaults` ✅ |
| AC1 | TaskForm label async validation | `Label validation` ✅ |
| AC2 | TaskDetail renders when task selected | `should render TaskDetail when a task is selected` ✅ |
| AC2 | Browse button → /result/{id} | (E2E — covered in `form-detail.spec.ts`) |
| AC2 | Running task progress bar | (E2E — covered in `form-detail.spec.ts`) |
| AC2 | Finished task download buttons | (E2E — covered in `form-detail.spec.ts`) |
| AC3 | selectedTask null → TaskForm | `RightSidebar conditional rendering` ✅ |
| AC3 | selectedTask set → TaskDetail | `RightSidebar conditional rendering` ✅ |
| AC3 | [+提交新任务] clears selection | (E2E — covered in `form-detail.spec.ts`) |

---

## Test Execution

```
cd frontend && npm test -- --run
```

Results:
- `RightSidebar-story14_3.test.js`: **11 passed** ✅
- `TaskForm-story14_3.test.js`: **20 passed** ✅
- Full suite: **1 failed** (pre-existing `AssemblyLine.test.js` timeout), 481 passed, 40 skipped

Note: The 1 failed test (`AssemblyLine.test.js — renders 7 workstation elements in correct order`) and 7 unhandled errors (`FloatingPanel.vue` slot destructuring) are **pre-existing issues** unrelated to Story 14.3.

---

## Notes

1. **Mock strategy**: Used `vi.hoisted()` inside `RightSidebar-story14_3.test.js` to co-locate `MockTaskForm`/`MockTaskDetail` with `vi.mock()` calls, avoiding Vitest's module hoisting restriction.

2. **TaskDetail tests**: Component mounting tests for `TaskDetail` behavior (progress bar, error message, visibility toggle) are covered in E2E (`form-detail.spec.ts`) rather than unit tests, since `TaskDetail` was not in the original code files list for this story.

3. **File naming**: The ATDD checklist noted `TaskSubmitForm.vue` but the actual file is `TaskForm.vue` — tests target the actual implementation.

4. **Pure logic approach**: TaskForm tests extract and test pure functions (`handleVisibilityChange`, `validateLabelUnique`, `getResetForm`, `canSubmit`) rather than mounting the full component, keeping tests fast and deterministic.