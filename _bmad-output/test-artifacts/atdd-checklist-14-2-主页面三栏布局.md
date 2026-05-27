---
stepsCompleted: ['step-01-preflight-and-context', 'step-02-generation-mode', 'step-03-test-strategy', 'step-04c-aggregate', 'step-05-validate-and-complete']
lastStep: 'step-05-validate-and-complete'
lastSaved: '2026-05-27'
workflowType: 'testarch-atdd'
storyId: '14.2'
storyKey: '14-2-主页面三栏布局'
storyFile: '_bmad-output/implementation-artifacts/14-2-主页面三栏布局.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-14-2-主页面三栏布局.md'
generatedTestFiles:
  - 'frontend/e2e/three-column-layout.spec.ts'
  - 'frontend/tests/unit/LeftSidebar.test.js'
inputDocuments:
  - '_bmad-output/implementation-artifacts/14-2-主页面三栏布局.md'
  - '_bmad-output/planning-artifacts/ux-design-specification.md'
  - '_bmad-output/planning-artifacts/epics.md'
  - 'frontend/playwright.config.ts'
  - 'frontend/e2e/support/fixtures/index.ts'
  - 'frontend/e2e/support/fixtures/factories.ts'
  - 'frontend/tests/unit/LabDashboard.test.js'
  - 'frontend/e2e/router-convergence.spec.ts'
  - 'frontend/e2e/tasks.spec.ts'
  - 'frontend/src/views/LabDashboard.vue'
  - 'frontend/src/App.vue'
---

# Step 1: Preflight & Context Loading

**Detected Stack:** fullstack (Vue 3 + Element Plus frontend, FastAPI backend)
**Test Framework:** Playwright (E2E) + Vitest (unit)
**Known Patterns:** `test.extend()` fixtures with auth/api helpers, faker factories, page.route intercept mocking
**Story 14.2:** Three-column layout refactor of LabDashboard — LeftSidebar (240px, task list), Center (flex-1, placeholder), RightSidebar (400px, placeholder)

---

# Step 3: Test Strategy

## Level Selection

| Level | Count | Rationale |
|-------|-------|-----------|
| **E2E** | 8 tests | Three-column layout is a browser-level concern — test real rendering, click interactions, route transitions |
| **Unit** | 8 tests | LeftSidebar/RightSidebar logic (selection state, status dot mapping, empty states) testable without browser |

## Priority Distribution

| Priority | E2E | Unit | Total | Criteria |
|----------|-----|------|-------|----------|
| P0 | 4 | 2 | 6 | Core layout, selection, regression (submit modal) |
| P1 | 3 | 4 | 7 | Status dots, empty state, [+提交] clears selection |
| P2 | 1 | 2 | 3 | Blink animation, edge cases, scroll |

## Avoid Duplicate Coverage

- E2E tests browser interactions and rendering (real Playwright browser)
- Unit tests pure logic and state transitions (fast, no browser overhead)
- Do NOT test the same scenario at both levels

## AC-to-Test Mapping

| AC | E2E Test | Unit Test | Priority |
|----|----------|-----------|----------|
| AC1: Three-column layout | Layout renders with correct widths | — | P0 |
| AC2: LeftSidebar content | Task list shows label + date + dot | Status dot color mapping | P0 |
| AC3: Status dot colors | Each status shows correct color | getStatusDotColor fn | P1 |
| AC4: Click interaction | Click task → right sidebar shows detail | selectedTask computed | P0 |
| AC4: [+提交] clears selection | Click submit → selection cleared | handleSubmitClick | P1 |
| AC5: No regression tasks | Task list loads after login | — | P0 |
| AC5: No regression modal | Submit button opens TaskSubmitModal | — | P0 |
| AC5: Empty state | "暂无任务" when no tasks | Empty state rendering | P1 |
| AC6: WebSocket sync | Status update reflected in sidebar | — | P2 |

---

# Step 4C: Aggregate ATDD Test Generation Results

## TDD Red Phase: Test Scaffolds Generated

| Dimension | Count |
|-----------|-------|
| E2E Tests (all test.skip) | 9 |
| Unit Tests (all tests) | 24 |
| API Tests | N/A (UI-only story) |

## Acceptance Criteria Coverage

| AC | E2E Coverage | Unit Coverage |
|----|-------------|---------------|
| AC1: Three-column layout | Layout renders with correct widths | — |
| AC2: LeftSidebar content | Task item shows label + date + dot | sortForSidebar, isItemSelected |
| AC3: Status dot colors | Each status shows correct dot color | getStatusDotColor, getDotClassName, shouldAnimate |
| AC4: Click interaction | Click task → right sidebar detail | computeSelectedTask |
| AC4: [+提交] clears selection | Submit click clears selection | handleSubmitClick |
| AC5: Regression task list | Task list loads after login | — |
| AC5: Regression modal | Submit opens TaskSubmitModal | — |
| AC5: Empty state | "暂无任务" when no tasks | sortForSidebar (edge cases) |
| AC6: WebSocket sync | Status update reflected in sidebar | computeSelectedTask (reactive update) |

## Generated Files

- **E2E:** `frontend/e2e/three-column-layout.spec.ts` — 9 tests, all with `test.skip()` (red phase)
- **Unit:** `frontend/tests/unit/LeftSidebar.test.js` — 24 tests, pure function tests (no component mounting)

## Next Steps (Task-by-Task Activation)

During implementation of each task:
1. Remove `test.skip()` from the relevant E2E test
2. Run tests: `npx playwright test` / `npx vitest run`
3. Verify the activated test fails first, then passes after implementation (green phase)
4. Commit passing tests

## Implementation Guidance

UI components to implement (from E2E tests):
- LabDashboard.vue (three-column flex layout)
- LeftSidebar.vue (task list + status dots + selection)
- RightSidebar.vue (task detail / empty placeholder)
