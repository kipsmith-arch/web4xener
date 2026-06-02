---
stepsCompleted:
  - 'step-01-preflight-and-context'
  - 'step-02-generation-mode'
  - 'step-03-test-strategy'
  - 'step-04c-aggregate'
  - 'step-05-validate-and-complete'
lastStep: 'step-05-validate-and-complete'
lastSaved: '2026-05-26'
storyId: '14.1'
storyKey: '14-1-引入-vue-router-与页面框架'
storyFile: '_bmad-output/implementation-artifacts/14-1-引入-vue-router-与页面框架.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-14-1-引入-vue-router-与页面框架.md'
generatedTestFiles:
  - 'frontend/tests/router-convergence.test.js'
  - 'frontend/e2e/router-convergence.spec.ts'
inputDocuments:
  - '_bmad-output/implementation-artifacts/14-1-引入-vue-router-与页面框架.md'
  - 'frontend/playwright.config.ts'
  - 'frontend/e2e/support/fixtures/index.ts'
  - 'frontend/e2e/support/fixtures/factories.ts'
  - 'frontend/e2e/support/helpers/auth.ts'
  - 'frontend/e2e/tasks.spec.ts'
---

# Step 1: Preflight & Context

## Stack Detection
- Detected stack: **fullstack** (Vue 3 + Vite frontend, Python backend)
- Test framework: Playwright (E2E) + Vitest (unit)
- playwright-utils: enabled
- Browser automation: auto

## Prerequisites
- Story approved with clear acceptance criteria ✅
- Playwright config exists: `frontend/playwright.config.ts` ✅
- E2E test structure exists: `frontend/e2e/` with fixtures, page objects, helpers ✅

## Story Context
- Story: 14.1 引入 vue-router 与页面框架
- Key ACs: 路由配置, App.vue 重构, 视图组件创建, 功能完整性, 路由守卫
- Risk: 路由引入后需确保无回归，WebSocket 断连重连，AdminPage 守卫

# Step 2: Generation Mode
- **Mode**: AI Generation
- **Reason**: AC 清晰明确，场景标准（导航、路由守卫、登录登出流程），无需浏览器录制

# Step 3: Test Strategy

## Test Scenarios & Prioritization

| ID | Scenario | Level | Priority | AC Coverage |
|----|----------|-------|----------|-------------|
| ROUTE-01 | `/` 渲染 LabDashboard | E2E | P1 | AC1, AC3 |
| ROUTE-02 | `/result/:taskId` 渲染 ResultPage | E2E | P1 | AC1, AC3 |
| ROUTE-03 | `/admin` 渲染 AdminPage | E2E | P1 | AC1, AC3 |
| ROUTE-04 | 未知路径重定向到 `/` | E2E | P2 | AC1 |
| NAV-01 | NavHeader 在所有路由显示 | E2E | P1 | AC2 |
| NAV-02 | ResultPage NavHeader 显示返回按钮 | E2E | P2 | AC2 |
| REG-01 | 管理员登录成功跳转 `/admin` | E2E | P0 | AC4, AC5 |
| REG-02 | 登出后回到 `/` | E2E | P1 | AC4, AC5 |
| REG-03 | 非管理员访问 `/admin` 被重定向 | E2E | P1 | AC5 |
| REG-04 | 刷新页面后路由状态保持 | E2E | P1 | AC5 |
| REG-05 | 任务提交流程正常（无回归） | E2E | P0 | AC4 |
| REG-06 | 路由配置正确（路由表/组件映射） | Component | P1 | AC1 |
| REG-07 | 路由参数 `taskId` 正确解析 | Component | P2 | AC1 |

## Red Phase Requirements
- All tests designed to **fail before implementation** (TDD red phase)
- `test.skip()` on all scaffold tests
- Assertions written for EXPECTED behavior, not placeholder

# Step 4: Test Generation (Subagent Dispatch)

## Execution Mode
- Requested: `auto` → Resolved: `subagent`
- Both Worker A (router) and Worker B (E2E) dispatched in parallel

## TDD Red Phase Validation
- ✅ All tests use `test.skip()`
- ✅ All tests assert EXPECTED behavior (no placeholders)
- ✅ All tests marked as `expected_to_fail`
- ✅ No `expect(true).toBe(true)` found
- ✅ Valid JSON outputs from both subagents

## Generated Test Files

### File 1: Component-Level Router Convergence Tests
- **Path**: `frontend/tests/router-convergence.test.js`
- **Framework**: Vitest
- **Tests**: 29 cases (all `test.skip()`)
- **Coverage**: 8 describe blocks
  - Route table structure (3 tests)
  - Route definitions (4 tests)
  - Lazy-loaded component factories (6 tests)
  - Route params & props (4 tests)
  - Route meta (3 tests)
  - Redirect behavior (3 tests)
  - History mode (2 tests)
  - scrollBehavior (4 tests)
- **ACs Covered**: AC1–AC7 (router config, history mode, lazy-loading, props, meta, redirect, scrollBehavior)

### File 2: E2E Convergence Tests
- **Path**: `frontend/e2e/router-convergence.spec.ts`
- **Framework**: Playwright
- **Tests**: 9 scenarios (all `test.skip()`)
- **Scenarios**:
  | Priority | Scenario |
  |----------|----------|
  | P0 | Admin login redirects to /admin and home button works |
  | P0 | Non-admin stays on / after login |
  | P0 | Task submission still works after routing (regression) |
  | P1 | Logout redirects to / |
  | P1 | /admin route guard redirects non-admin |
  | P1 | /result/:taskId loads and shows task info |
  | P1 | Result page back button navigates home |
  | P1 | NavHeader visible on all routes |
  | P2 | Unknown route redirects to / |
- **Selectors**: Resilient (getByTestId, getByRole, getByText)
- **Waits**: Deterministic (waitForURL, waitForResponse)

### Fixture Needs
- `authFixture` — already exists in `frontend/e2e/support/helpers/auth.ts`
- No new fixtures required

## Summary Statistics
| Metric | Value |
|--------|-------|
| TDD Phase | RED |
| Total Tests | 38 (all skipped) |
| Router (Vitest) | 29 tests |
| E2E (Playwright) | 9 tests |
| All Skipped | ✅ |
| Expected to Fail | ✅ |
| Fixtures Needed | 0 (authFixture exists) |

# Step 5: Validation & Complete

## Validation Checklist
- ✅ Story 14.1 ACs mapped to test scenarios
- ✅ Test files created correctly
- ✅ All tests use `test.skip()` (TDD red phase)
- ✅ No placeholder assertions
- ✅ Resilient selectors used (E2E)
- ✅ Deterministic waits (E2E)
- ✅ Existing test patterns followed
- ✅ No new fixtures needed
- ✅ Story metadata captured in frontmatter

## Handoff Information
- **Story File**: `_bmad-output/implementation-artifacts/14-1-引入-vue-router-与页面框架.md`
- **Router Convergence Tests**: `frontend/tests/router-convergence.test.js`
- **E2E Convergence Tests**: `frontend/e2e/router-convergence.spec.ts`
- **ATDD Checklist**: `_bmad-output/test-artifacts/atdd-checklist-14-1-引入-vue-router-与页面框架.md`

## Next Steps
1. Run `dev-story` to implement Story 14.1
2. After implementation, activate tests by removing `test.skip()`
3. Run vitest: `npm test` — verify router convergence tests pass
4. Run Playwright: `npx playwright test --grep "Router convergence"` — verify E2E tests pass
5. Run full E2E suite to confirm no regression
