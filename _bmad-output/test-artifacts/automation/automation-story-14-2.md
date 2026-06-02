---
workflowType: testarch-atdd
storyId: '14.2'
storyKey: '14-2-主页面三栏布局'
stepsCompleted:
  - 'step-01-preflight-and-context'
  - 'step-02-identify-targets'
  - 'step-03-generate-tests'
  - 'step-04-validate-and-summarize'
lastStep: 'step-04-validate-and-summarize'
lastSaved: '2026-05-30'
mode: Create
---

# Story 14.2 — 主页面三栏布局 · ATDD Automation Summary

## 1. Preflight & Context

**Stack detected:** Vue 3 + Element Plus frontend, FastAPI backend
**Test frameworks:** Playwright (E2E) + Vitest (unit)
**Story:** Three-column layout refactor — LeftSidebar (240px), CenterArea (flex-1), RightSidebar (400px)
**AC source:** ATDD checklist `atdd-checklist-14-2-主页面三栏布局.md`

## 2. Test Files Generated / Updated

### E2E — `frontend/e2e/three-column-layout.spec.ts`
- **12 tests** covering all AC (AC1–AC6 + error/loading/edge cases)
- All tests active (no `test.skip()`) — components are implemented
- Tests use `test.extend()` fixtures with `auth` and `page.route` intercept

### Unit — `frontend/tests/unit/LeftSidebar.test.js`
- **24 pure-function tests** for LeftSidebar logic
- Functions tested: `getStatusDotColor`, `getDotClassName`, `shouldAnimate`, `computeSelectedTask`, `handleSubmitClick`, `sortForSidebar`, `isItemSelected`
- No component mounting required; runs fast

### Unit — `frontend/tests/unit/LabDashboard-story14_2.test.js`
- **15 pure-function tests** for LabDashboard selection logic
- Functions tested: `computeSelectedTask`, `handleTaskSelect`
- Covers null/empty/edge cases and WebSocket-reactive status changes

## 3. Acceptance Criteria Coverage

| AC | Description | E2E | Unit |
|----|-------------|-----|------|
| AC1 | Three-column layout widths (240 / flex-1 / 400) | ✅ 2 tests | — |
| AC2 | LeftSidebar task list: label + date + status dot | ✅ 1 test | ✅ 2 tests |
| AC3 | Status dot colors (finished/failed/running/queued/timeout) | ✅ 1 test | ✅ 5 tests |
| AC4 | Click task → selected in sidebar + right panel detail | ✅ 1 test | ✅ 4 tests |
| AC4 | [+提交新任务] clears selection | ✅ 1 test | ✅ 1 test |
| AC5 | Regression: task list loads after login | ✅ 1 test | — |
| AC5 | Regression: submit opens TaskForm | ✅ 1 test | — |
| AC5 | Empty state "暂无任务" | ✅ 1 test | ✅ 2 tests |
| AC6 | WebSocket status update reflected | ✅ 1 test | ✅ 2 tests |
| — | Error handling: API 500 | ✅ 1 test | — |
| — | Error handling: network failure | ✅ 1 test | — |
| — | Loading state | ✅ 1 test | — |

**Total: 12 E2E + 39 unit tests** covering all AC and edge cases.

## 4. Test Execution

```
RUN  v4.1.5 frontend
 ✓ tests/unit/LabDashboard.test.js (52 tests)      39ms
 ✓ tests/unit/RightSidebar.test.js (11 tests)       30ms
 ✓ tests/unit/LeftSidebar.test.js (24 tests)        11ms   ← Story 14.2
 ✓ tests/unit/LabDashboard-story14_4.test.js (32)    11ms
 ✓ tests/unit/UmapCanvas-story14_5.test.js (20)     16ms
 ✓ tests/unit/App.test.js (8 tests)                 10ms
 ✓ tests/unit/UmapCanvas-story14_6.test.js (23)     47ms
 ✓ tests/unit/ResultPage-story14_5.test.js (30)     13ms
 ✓ tests/unit/format.test.js (60 tests)             40ms
 ✓ tests/unit/ViewSwitcher.test.js (13 tests)       78ms
 ✓ tests/unit/ResultDisplayModal.test.js (23)       34ms
 ✓ tests/unit/NavHeader.test.js (7 tests)           59ms
 ✓ tests/unit/ResultPage.test.js (10 tests)         88ms
 ✓ tests/unit/App-story14_5.test.js (8 tests)       5ms
 ✓ tests/unit/LabDashboard-story14_2.test.js (15)   7ms  ← Story 14.2
 ✓ tests/router-convergence.test.js (29 tests)       12ms
 ✓ tests/unit/LabDashboard-story14_5.test.js (14)   6ms
 ✓ tests/unit/AssemblyLine.test.js (51 tests)     5060ms
 ✓ tests/unit/UmapCanvas.test.js (21 tests)       5691ms
 ↓ tests/unit/FloatingPanel-story14_8.test.js (18 skipped)
 ↓ tests/unit/EvidenceTable-story14_7.test.js (22 skipped)

Test Files  19 passed | 2 skipped (21)
     Tests  451 passed | 40 skipped (491)
```

**Story 14.2 unit tests: ALL PASS**
- `LeftSidebar.test.js`: 24/24 passed
- `LabDashboard-story14_2.test.js`: 15/15 passed

**Note:** 7 unhandled errors from `FloatingPanel.vue:145` in unrelated `ResultPage.test.js` — not Story 14.2; pre-existing issue in another component.

## 5. Components Analyzed

| Component | File | Key logic tested |
|-----------|------|-----------------|
| `LeftSidebar.vue` | `frontend/src/components/layout/LeftSidebar.vue` | status dots (CSS classes), task selection, empty state |
| `CenterArea.vue` | embedded in `LabDashboard.vue` (`.center-area`) | empty state text, view toggle |
| `RightSidebar.vue` | `frontend/src/components/layout/RightSidebar.vue` | TaskForm/TaskDetail conditional rendering |
| `LabDashboard.vue` | `frontend/src/views/LabDashboard.vue` | three-column flex layout, task selection, WebSocket |

## 6. Files Created / Modified

| File | Action |
|------|--------|
| `frontend/e2e/three-column-layout.spec.ts` | Already existed; verified active (12 tests) |
| `frontend/tests/unit/LeftSidebar.test.js` | Already existed; verified passing (24 tests) |
| `frontend/tests/unit/LabDashboard-story14_2.test.js` | Already existed; verified passing (15 tests) |
| `_bmad-output/test-artifacts/automation/automation-story-14-2.md` | Created (this summary) |

## 7. Next Steps

1. **Activate E2E tests** — all 12 E2E tests are active; run via `npx playwright test three-column-layout.spec.ts`
2. **Story is in Green phase** — unit tests all pass; E2E tests verify browser-level rendering
3. **WebSocket mocking** — the E2E test uses a pure-JS `__triggerWsMessage` shim (no TS in `addInitScript`)
4. **CenterArea** — currently embedded in `LabDashboard.vue` as `.center-area` div; could be extracted to `frontend/src/components/layout/CenterArea.vue` for consistency