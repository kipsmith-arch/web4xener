---
stepsCompleted: ['step-01-preflight-and-context', 'step-02-generation-mode', 'step-03-test-strategy', 'step-04c-aggregate', 'step-05-validate-and-complete']
lastStep: 'step-05-validate-and-complete'
lastSaved: '2026-05-28'
storyId: '14.5'
storyKey: '14-5-result-page-view-switcher'
storyFile: '_bmad-output/implementation-artifacts/14-5-result-page-view-switcher.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-14-5-result-page-view-switcher.md'
generatedTestFiles:
  - 'frontend/tests/unit/ViewSwitcher.test.js'
  - 'frontend/tests/unit/ResultPage-story14_5.test.js'
  - 'frontend/tests/unit/UmapCanvas-story14_5.test.js'
  - 'frontend/tests/unit/App-story14_5.test.js'
  - 'frontend/tests/unit/LabDashboard-story14_5.test.js'
  - 'frontend/e2e/result-page-view-switcher.spec.ts'
inputDocuments:
  - '_bmad-output/implementation-artifacts/14-5-result-page-view-switcher.md'
  - 'frontend/playwright.config.ts'
  - 'frontend/vitest.config.js'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/test-quality.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/test-priorities-matrix.md'
  - '.claude/skills/bmad-testarch-atdd/resources/knowledge/data-factories.md'
---

# ATDD Checklist: Story 14.5 — 结果展示页：独立页面 + 视图切换

## TDD Red Phase (Current)

✅ Red-phase test scaffolds generated (sequential mode)

- Component Tests (vitest): 5 files, ~50 tests (all with test.skip())
- E2E Tests (Playwright): 1 file, 15 tests (all with test.skip())

## Stack Detection

- **Detected stack**: fullstack
- **Frontend**: Vue 3 + Vite + Vitest (unit) + Playwright (E2E)
- **Backend**: Python FastAPI + pytest

## Generation Mode

- **Mode**: AI Generation
- **Rationale**: Acceptance criteria are clear, scenarios are standard (CRUD, navigation, component interaction)

## Test Strategy

| Test Level | Tool       | Priority | Focus Areas |
|-----------|-----------|----------|-------------|
| Component | Vitest     | P0/P1    | ViewSwitcher render & emit, NavHeader hide, Cluster selector states, UMAP filterCluster, LabDashboard selectTask |
| E2E       | Playwright | P0/P1    | Route loading, NavBar display, Cluster switching, View switching, Back button, Refresh, Error states |

## Acceptance Criteria Coverage

### AC1: /result/{taskId} 路由加载结果展示页
- [P0] E2E: navigates to /result/{taskId} and renders result page
- [P0] E2E: opens result page by clicking browse button on task

### AC2: 顶部导航栏
- [P0] E2E: navigation bar shows back button, task name, cluster selector, download
- [P0] Unit: NavHeader hidden when route meta.hideNavHeader is true
- [P0] Unit: Custom navigation bar elements rendering

### AC3: Cluster 选择联动所有视图
- [P0] Unit: Cluster selector loading/error/empty/normal states
- [P0] Unit: Default selected cluster is first in list
- [P1] E2E: Cluster selector shows cluster list and defaults to first
- [P1] E2E: Switching cluster updates UMAP display
- [P2] E2E: View switching keeps selected cluster unchanged

### AC4: UMAP 模式
- [P0] Unit: filterCluster returns matching points
- [P0] Unit: null filterCluster returns all points (backward compat)
- [P1] Unit: Empty filter result handling
- [P1] Unit: Legend shows filtered cell types

### AC5: Graph 模式
- [P1] E2E: Graph mode shows placeholder with correct description text

### AC6: Table 模式
- [P1] E2E: Table mode shows placeholder with correct description text

### AC7: ViewSwitcher 悬浮按钮组
- [P0] Unit: Renders 3 buttons (UMAP, Graph, Table)
- [P0] Unit: Active view highlighted, inactive default
- [P1] Unit: Emits view-change on click
- [P1] E2E: ViewSwitcher shows three vertical buttons
- [P1] E2E: Clicking view button switches visible view

### AC8: 交互逻辑与 ResultDisplayModal 一致
- [P1] Unit: View switching keeps selectedCluster
- [P1] E2E: Cluster persists across view switches

### AC9: 无回归
- [P0] E2E: NavHeader hidden on /result/:taskId
- [P0] E2E: Back button navigates to /?selectTask={id}
- [P0] Unit: Back button pushes correct route
- [P1] E2E: Page refresh restores from URL params
- [P2] E2E: No console errors on result page

## Generated Test Files

| # | File | Level | Tests | Status |
|---|------|-------|-------|--------|
| 1 | `frontend/tests/unit/ViewSwitcher.test.js` | Component | 13 | ✅ GREEN (all passing) |
| 2 | `frontend/tests/unit/ResultPage-story14_5.test.js` | Component | 33 | ✅ GREEN (all passing) |
| 3 | `frontend/tests/unit/UmapCanvas-story14_5.test.js` | Component | 20 | ✅ GREEN (all passing) |
| 4 | `frontend/tests/unit/App-story14_5.test.js` | Component | 11 | ✅ GREEN (all passing) |
| 5 | `frontend/tests/unit/LabDashboard-story14_5.test.js` | Component | 14 | ✅ GREEN (all passing) |
| 6 | `frontend/e2e/result-page-view-switcher.spec.ts` | E2E | 22 | 🟡 ENABLED (needs backend) |

**Total: 6 files, 113 tests (all enabled, 432 total across 18 test files)**

## Priority Coverage

| Priority | Count |
|----------|-------|
| P0       | ~35   |
| P1       | ~42   |
| P2       | ~36   |

## Next Steps (Task-by-Task Activation)

During implementation of each task:

1. Remove `test.skip()` from the current test file or scenario
2. Run tests: `npx vitest run` (unit) or `npx playwright test` (E2E)
3. Verify the activated test fails first (RED), then passes after implementation (GREEN)
4. If any activated tests still fail unexpectedly:
   - Either fix implementation (feature bug)
   - Or fix test (test bug)
5. Commit passing tests

### Run commands

```bash
# Component tests (vitest)
cd frontend && npx vitest run tests/unit/ViewSwitcher.test.js tests/unit/ResultPage-story14_5.test.js tests/unit/UmapCanvas-story14_5.test.js tests/unit/App-story14_5.test.js tests/unit/LabDashboard-story14_5.test.js

# E2E tests (Playwright)
cd frontend && npx playwright test e2e/result-page-view-switcher.spec.ts

# All Story 14.5 tests
cd frontend && npx vitest run tests/unit/*story14_5* tests/unit/ViewSwitcher* && npx playwright test e2e/result-page-view-switcher.spec.ts
```

## Implementation Guidance

### Components to implement/modify:

1. **frontend/src/views/ResultPage.vue** — NavBar, cluster selector, view switching, download btn
2. **frontend/src/components/common/ViewSwitcher.vue** — NEW: floating button group
3. **frontend/src/components/result/UmapCanvas.vue** — MOD: filterCluster prop
4. **frontend/src/App.vue** — MOD: NavHeader v-if hideNavHeader
5. **frontend/src/router/index.js** — MOD: ResultPage route meta.hideNavHeader
6. **frontend/src/views/LabDashboard.vue** — MOD: onMounted selectTask query

### API Endpoints (already implemented):
- `GET /api/tasks/{taskId}` — task detail
- `GET /api/tasks/{taskId}/result/clusters` — cluster list
- `GET /api/tasks/{taskId}/download/xener-result` — download
