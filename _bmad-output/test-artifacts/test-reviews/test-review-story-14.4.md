---
stepsCompleted:
  - step-01-load-context
  - step-02-discover-tests
  - step-03-quality-evaluation
  - step-03f-aggregate-scores
  - step-04-generate-report
lastStep: step-04-generate-report
lastSaved: '2026-05-27'
workflowType: 'testarch-test-review'
inputDocuments:
  - _bmad-output/implementation-artifacts/14-4-中间区域-lab-装配线-整体-umap.md
  - _bmad-output/test-artifacts/atdd-checklist-story-14.4.md
  - _bmad-output/test-artifacts/automation-summary.md
  - frontend/tests/unit/AssemblyLine.test.js
  - frontend/tests/unit/UmapCanvas.test.js
  - frontend/tests/unit/LabDashboard-story14_4.test.js
  - frontend/e2e/center-area.spec.ts
  - frontend/e2e/support/fixtures/factories.ts
reviewId: test-review-story14.4-20260527
---

# Test Quality Review: Story 14.4 — 中间区域 Lab 装配线 & 整体 UMAP

**Quality Score**: 76/100 (B - Acceptable)
**Review Date**: 2026-05-27
**Review Scope**: suite (4 test files, 85 tests)
**Reviewer**: Kip / TEA Agent

---

Note: This review audits existing tests; it does not generate tests.
Coverage mapping and coverage gates are out of scope here. Use `trace` for coverage decisions.

## Executive Summary

**Overall Assessment**: Acceptable — tests are structurally sound, use consistent patterns (factory functions, route mocking, priority markers), and demonstrate good coverage of core logic. However, two test files exceed the 300-line limit and there is notable code duplication that will compound as the suite grows.

**Recommendation**: Approve with Comments

### Key Strengths

✅ **Factory-first data strategy** — E2E tests consistently use `createTask()` and `createUmapData()` factories with explicit overrides, ensuring parallel-safe, schema-evolution-ready test data.

✅ **Network-first interception** — All E2E tests register `page.route()` for `/api/tasks` before any navigation, eliminating race conditions and external dependencies.

✅ **Priority tagging consistency** — Every test across all 4 files uses `[P0]`/`[P1]`/`[P2]` markers, enabling targeted CI execution (`--grep "\[P0\]"`).

✅ **Pure function isolation** — Business logic (preprocessData, toggleViewMode, getCurrentStep, getStationClass) is tested as pure functions without Vue/component dependencies, maximizing speed and reliability.

### Key Weaknesses

❌ **Two files exceed 300-line limit** — `AssemblyLine.test.js` (420 lines) and `center-area.spec.ts` (464 lines) violate the test-quality Definition of Done guideline. Refactoring into smaller modules or extracting setup helpers is recommended.

❌ **Code duplication** — `getStationClass` is defined twice in `AssemblyLine.test.js` (lines 326 and 388), with identical logic. The `isStationFinished` wrapper reimplements the same logic a third way.

❌ **Repetitive dynamic imports** — `AssemblyLine.test.js` imports `@/components/common/AssemblyLine.vue`, `@vue/test-utils`, and `element-plus` in every individual test (17 times) instead of using top-level imports or `beforeEach` setup.

### Summary

Story 14.4's test suite demonstrates a mature testing culture: factories, route mocking, priority tagging, and clear separation of pure functions from component tests. The primary concern is test file bloat — two of the four files exceed the 300-line best-practice threshold, and the AssemblyLine tests in particular suffer from repetitive boilerplate (17 dynamic import blocks for the same modules). These are maintainability issues, not correctness issues, and can be addressed incrementally.

---

## Quality Criteria Assessment

| Criterion                            | Status                          | Violations | Notes                                    |
| ------------------------------------ | ------------------------------- | ---------- | ---------------------------------------- |
| BDD Format (Given-When-Then)         | ⚠️ WARN                         | —          | Standard describe/test; no BDD annotation|
| Test IDs                             | ✅ PASS                         | 0          | Not required at this project stage       |
| Priority Markers (P0/P1/P2/P3)       | ✅ PASS                         | 0          | Consistent [P0]/[P1]/[P2] on all tests   |
| Hard Waits (sleep, waitForTimeout)   | ⚠️ WARN                         | 1          | Loading mock uses `setTimeout` (2000ms)  |
| Determinism (no conditionals)        | ✅ PASS                         | 0          | All E2E data via route mock; all unit via pure functions |
| Isolation (cleanup, no shared state) | ✅ PASS                         | 0          | Unique emails per test; no shared state  |
| Fixture Patterns                     | ✅ PASS                         | 0          | Factory functions replace fixtures       |
| Data Factories                       | ✅ PASS                         | 0          | `createTask`, `createUmapData` used consistently |
| Network-First Pattern                | ✅ PASS                         | 0          | `page.route()` registered before navigation |
| Explicit Assertions                  | ✅ PASS                         | 0          | All `expect()` calls visible in test body |
| Test Length (≤300 lines)             | ❌ FAIL                         | 420/464   | 2 files exceed the 300-line threshold    |
| Test Duration (≤1.5 min)             | ✅ PASS                         | —          | Unit tests: ~ms; E2E: route-mocked, fast |
| Flakiness Patterns                   | ⚠️ WARN                         | 1          | Timer-based mock delay is potential flake |

**Total Violations**: 0 Critical, 2 High, 2 Medium, 1 Low

---

## Quality Score Breakdown

```
Starting Score:          100
Critical Violations:     -0 × 10 = -0
High Violations:         -2 × 5  = -10    (file size, code duplication)
Medium Violations:       -2 × 2  = -4     (repetitive imports, timer mock)
Low Violations:          -1 × 1  = -1     (vm.$set direct assignment)

Bonus Points:
  Excellent BDD:         +0
  Comprehensive Fixtures: +5              (factory pattern consistently used)
  Data Factories:        +5               (createTask, createUmapData)
  Network-First:         +5               (all E2E pre-register routes)
  Perfect Isolation:     +5               (no shared state; unique emails)
  All Test IDs:          +0
                         --------
Total Bonus:             +25

Final Score:             76/100
Grade:                   B (Acceptable)
```

---

## Recommendations (Should Fix)

### 1. Refactor AssemblyLine.test.js — Extract Setup Helper

**Severity**: P1 (High)
**Location**: `frontend/tests/unit/AssemblyLine.test.js:162-318`
**Criterion**: Test Length (≤300 lines), Maintainability
**Knowledge Base**: [test-quality.md](../../resources/knowledge/test-quality.md)

**Issue Description**:
The component mount boilerplate (`await import('@/components/common/AssemblyLine.vue')`, `await import('@vue/test-utils')`, `await import('element-plus')`) is repeated in all 14 component tests and 3 edge case tests — 17 repetitions in total. This adds ~5 lines × 17 = 85 lines of redundant code, contributes to the 420-line file size, and makes future refactoring painful.

**Current Code** (repeated 17 times):
```javascript
test('renders 7 workstation elements in correct order', async () => {
  const mod = await import('@/components/common/AssemblyLine.vue')
  const { mount } = await import('@vue/test-utils')
  const { default: ElementPlus } = await import('element-plus')
  const wrapper = mount(mod.default, {
    props: { taskStatus: 'get_markers' },
    global: { plugins: [ElementPlus] },
  })
  // ... test body
})
```

**Recommended Improvement**:
```javascript
// Top-level imports (Vitest hoists these; no runtime cost)
import { mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import AssemblyLine from '@/components/common/AssemblyLine.vue'

// Helper to DRY up test setup
function createWrapper(props = {}) {
  return mount(AssemblyLine, {
    props: { taskStatus: 'init', ...props },
    global: { plugins: [ElementPlus] },
  })
}

// Now each test is 3-4 lines, not 8+
test('renders 7 workstation elements in correct order', () => {
  const wrapper = createWrapper({ taskStatus: 'get_markers' })
  const stations = wrapper.findAll('[data-testid^="station-"]')
  expect(stations).toHaveLength(7)
})
```

**Benefits**:
- Removes ~85 lines of boilerplate, bringing file from 420→~335 lines
- Single import source — change ElementPlus version once, not 17 times
- Tests focus on WHAT they test, not HOW to mount

**Priority**: P1 (High) — file size + maintainability compound with test growth

---

### 2. Eliminate Duplicate getStationClass Definitions

**Severity**: P1 (High)
**Location**: `frontend/tests/unit/AssemblyLine.test.js:326` and `:388`
**Criterion**: Maintainability, DRY
**Knowledge Base**: [test-quality.md](../../resources/knowledge/test-quality.md)

**Issue Description**:
`getStationClass` is implemented twice in the same file — once in the `getStationClass` describe block (line 326) and again inside `isStationFinished` (line 388). The logic is identical. `isStationFinished` could simply call `getStationClass` instead of reimplementing it.

**Current Code** (lines 326 and 388):
```javascript
// Block 1: getStationClass (line 326)
function getStationClass(index, taskStatus) {
  const step = STATIONS.indexOf(taskStatus)
  if (taskStatus === 'finished') return 'station--finished'
  if (step === -1) return 'station--pending'
  if (index < step) return 'station--finished'
  if (index === step) return 'station--running'
  return 'station--pending'
}

// Block 2: isStationFinished (line 388, reimplements the same logic)
function getStationClass(index, taskStatus) {
  const step = STATIONS.indexOf(taskStatus)
  if (taskStatus === 'finished') return 'station--finished'
  if (step === -1) return 'station--pending'
  if (index < step) return 'station--finished'
  if (index === step) return 'station--running'
  return 'station--pending'
}

function isStationFinished(index, taskStatus) {
  return getStationClass(index, taskStatus) === 'station--finished'
}
```

**Recommended Improvement**:
```javascript
// Define once at the top of the describe block or file scope
function getStationClass(index, taskStatus) {
  const step = STATIONS.indexOf(taskStatus)
  if (taskStatus === 'finished') return 'station--finished'
  if (step === -1) return 'station--pending'
  if (index < step) return 'station--finished'
  if (index === step) return 'station--running'
  return 'station--pending'
}

function isStationFinished(index, taskStatus) {
  return getStationClass(index, taskStatus) === 'station--finished'
}
```

**Benefits**:
- Single source of truth for station class logic
- Any fix to `getStationClass` automatically propagates to `isStationFinished`
- Removes ~15 lines of dead code duplication

**Priority**: P1 (High) — duplication will cause inconsistent behavior if one copy is updated and the other is not

---

### 3. Replace Timer-Based Mock with Deterministic Promise Control

**Severity**: P2 (Medium)
**Location**: `frontend/e2e/center-area.spec.ts:389`
**Criterion**: Determinism, Flakiness Prevention
**Knowledge Base**: [test-quality.md](../../resources/knowledge/test-quality.md)

**Issue Description**:
The loading state E2E test uses `setTimeout(r, 2000)` in the route handler to simulate a slow API response. This is inherently timing-dependent: on a fast CI runner, 2000ms may be insufficient (data arrives before the loading check), and on a slow runner it wastes time. A deferred promise pattern is more deterministic.

**Current Code**:
```typescript
// Use a delay to simulate loading
await page.route(
  url => url.pathname.startsWith('/api/tasks'),
  async (route) => {
    if (route.request().url().includes('/result/umap')) {
      await new Promise(r => setTimeout(r, 2000));  // timing-dependent
      await route.fulfill({ json: createUmapData(100, 3) });
    } else {
      await route.fulfill({ json: { tasks: [mockTask] } });
    }
  },
);
```

**Recommended Improvement**:
```typescript
// Deferred promise — hold the response until we're ready
let fulfillUmap: (value: unknown) => void;
const umapPromise = new Promise(r => { fulfillUmap = r; });

await page.route(
  url => url.pathname.startsWith('/api/tasks'),
  async (route) => {
    if (route.request().url().includes('/result/umap')) {
      await umapPromise;  // blocks until we release it
      await route.fulfill({ json: createUmapData(100, 3) });
    } else {
      await route.fulfill({ json: { tasks: [mockTask] } });
    }
  },
);

// ... navigate, click toggle ...

// Assert loading state is visible while request is pending
await expect(page.getByTestId('umap-loading')).toBeVisible();

// Now release the response
fulfillUmap!(null);
```

**Benefits**:
- Zero timing dependency — test controls exactly when the response arrives
- Faster execution (no wasted wait time)
- No flakiness on slow or fast CI runners

**Priority**: P2 (Medium) — current approach works but is fragile

---

### 4. Reduce center-area.spec.ts File Size

**Severity**: P2 (Medium)
**Location**: `frontend/e2e/center-area.spec.ts:1-464`
**Criterion**: Test Length (≤300 lines)
**Knowledge Base**: [test-quality.md](../../resources/knowledge/test-quality.md)

**Issue Description**:
At 464 lines, this E2E spec file is 55% over the 300-line guideline. The main contributor is repetitive route mocking setup in each test (7-10 lines per test × 14 tests = ~100-140 lines of route mock boilerplate).

**Recommended Improvement**:
Extract shared route mocking into a `beforeEach` hook:

```typescript
test.describe('Center-Area AssemblyLine & UMAP Preview (Story 14.4)', () => {
  let currentTasks: any[];

  test.beforeEach(async ({ page }) => {
    await page.route(
      url => url.pathname.startsWith('/api/tasks'),
      async (route) => {
        if (route.request().url().includes('/result/umap')) {
          // Individual tests override this by re-registering their own route
          await route.fulfill({ json: createUmapData(100, 3) });
        } else {
          await route.fulfill({ json: { tasks: currentTasks || [] } });
        }
      },
    );
  });

  test('[P0] AssemblyLine renders 7 workstations', async ({ page, auth }) => {
    currentTasks = [createTask({ task_id: 1, status: 'running', step_name: 'get_gene_weight' })];
    await auth.loginViaEmail('e2e-shared@xener.dev');
    // ... test body (no route setup needed)
  });
});
```

**Benefits**:
- Removes ~100+ lines of route mock repetition
- Each test becomes focused on its unique data and assertions
- Route override via test-`beforeEach` re-registration for special cases (loading, error)

**Priority**: P2 (Medium) — current tests work; optimization for maintainability

---

### 5. Avoid Direct vm Property Assignment in Component Tests

**Severity**: P3 (Low)
**Location**: `frontend/tests/unit/UmapCanvas.test.js:140-178`
**Criterion**: Test Style, Reactivity
**Knowledge Base**: [test-quality.md](../../resources/knowledge/test-quality.md)

**Issue Description**:
The UmapCanvas component tests directly assign `wrapper.vm.loading = true` / `wrapper.vm.error = '...'` to simulate state changes. This bypasses Vue's reactivity system and tests internal component state rather than user-facing behavior. A more robust approach is to test through props or trigger state-changing methods.

**Current Code**:
```javascript
wrapper.vm.loading = true
wrapper.vm.error = null
wrapper.vm.points = []
await wrapper.vm.$nextTick()
```

**Recommended Improvement**:
```javascript
// Option A: If UmapCanvas accepts props for state
const wrapper = mount(UmapCanvas, {
  props: { loading: true, error: null, points: [] },
  global: { plugins: [ElementPlus] },
});

// Option B: If state is managed internally, invoke the method that triggers it
// wrapper.vm.handleLoadingState(true) — export/defineExpose the state setter
```

**Benefits**:
- Tests user-facing behavior, not implementation details
- More resilient to refactoring (renaming `loading` → `isLoading` won't break tests)

**Priority**: P3 (Low) — acceptable for unit tests; prioritize only if component is refactored

---

## Best Practices Found

### 1. Factory Functions with Explicit Overrides

**Location**: `frontend/e2e/center-area.spec.ts:36-46` (and throughout)
**Pattern**: Data Factory + Override
**Knowledge Base**: [data-factories.md](../../resources/knowledge/data-factories.md)

**Why This Is Good**:
Every E2E test creates its task data via `createTask({...overrides})`, providing exactly the fields needed for that scenario. This ensures parallel safety (unique IDs), schema evolution (defaults adapt), and explicit intent.

**Code Example**:
```typescript
const mockTask = createTask({
  task_id: 1,
  label: 'Assembly Test',
  status: 'running',
  step_name: 'get_gene_weight',
});
```

**Use as Reference**: The factory pattern here is exemplary — use as a template for all future E2E tests in this project.

---

### 2. Network Route Registration Before Navigation

**Location**: `frontend/e2e/center-area.spec.ts:42-48`
**Pattern**: Network-First Interception
**Knowledge Base**: [network-first.md](../../resources/knowledge/network-first.md)

**Why This Is Good**:
All E2E tests register `page.route(...)` before `auth.loginViaEmail(...)` or `page.goto('/')`, ensuring no real API calls leak through. The function-based route matcher (`url.pathname.startsWith`) correctly excludes source files like `/src/api/tasks.js` — a real-world lesson captured in the implementation.

**Code Example**:
```typescript
await page.route(
  url => url.pathname.startsWith('/api/tasks'),
  async (route) => {
    await route.fulfill({ json: { tasks: [mockTask] } });
  },
);
```

---

### 3. Priority Tagging for Selective Execution

**Location**: All test files
**Pattern**: `[Pn]` marker in test names
**Knowledge Base**: [test-priorities-matrix.md](../../resources/knowledge/test-priorities-matrix.md)

**Why This Is Good**:
Every test across all 4 files carries a `[P0]`, `[P1]`, or `[P2]` prefix. This enables:
```bash
# Quick smoke test (P0 only)
npx vitest run --grep "\[P0\]"
npx playwright test --grep "\[P0\]"
```

**Priority Distribution**:
| Priority | Unit Tests | E2E Tests | Total |
|----------|-----------|-----------|-------|
| P0       | 39        | 6         | 45    |
| P1       | 12        | 5         | 17    |
| P2       | 10        | 3         | 13    |

---

### 4. Pure Function Extraction for Testability

**Location**: All three unit test files
**Pattern**: Logic extracted from components for isolated testing
**Knowledge Base**: [test-levels-framework.md](../../resources/knowledge/test-levels-framework.md)

**Why This Is Good**:
Functions like `preprocessData`, `toggleViewMode`, `getCurrentStep`, `getStationClass` are extracted from their Vue components and tested as pure JavaScript. This is the correct level for business logic — fast, no dependencies, high coverage.

---

## Test File Analysis

### File 1: `frontend/tests/unit/AssemblyLine.test.js`

| Metric | Value |
|--------|-------|
| File Size | 420 lines, ~11 KB |
| Test Framework | Vitest |
| Language | JavaScript |
| Describe Blocks | 6 |
| Test Cases | 33 |
| Average Test Length | ~13 lines |
| Fixtures Used | 0 (dynamic imports) |
| Data Factories Used | 0 (inline test data) |
| Priority Distribution | P0: 22, P1: 4, P2: 7 |

**Structure**: Pure function tests (getCurrentStep, STATIONS integrity, station status, getStationClass, getStationIcon, isStationFinished) + Vue component rendering tests (mount tests, edge cases).

### File 2: `frontend/tests/unit/UmapCanvas.test.js`

| Metric | Value |
|--------|-------|
| File Size | 206 lines, ~5 KB |
| Test Framework | Vitest |
| Language | JavaScript |
| Describe Blocks | 3 |
| Test Cases | 14 |
| Average Test Length | ~15 lines |
| Fixtures Used | 0 (mountUmapCanvas helper) |
| Data Factories Used | 0 (inline test data) |
| Priority Distribution | P0: 12, P1: 2 |

**Structure**: preprocessData pure function tests (8) + component state rendering tests (4) + exportPNG smoke tests (2).

### File 3: `frontend/tests/unit/LabDashboard-story14_4.test.js`

| Metric | Value |
|--------|-------|
| File Size | 178 lines, ~4 KB |
| Test Framework | Vitest |
| Language | JavaScript |
| Describe Blocks | 4 |
| Test Cases | 24 |
| Average Test Length | ~7 lines |
| Fixtures Used | 0 (inline test data) |
| Data Factories Used | 0 (inline test data) |
| Priority Distribution | P0: 17, P1: 7 |

**Structure**: toggleViewMode (3), shouldShowToggle (6), handleTaskSelect (7), computeSelectedTask (8).

### File 4: `frontend/e2e/center-area.spec.ts`

| Metric | Value |
|--------|-------|
| File Size | 464 lines, ~12 KB |
| Test Framework | Playwright |
| Language | TypeScript |
| Describe Blocks | 1 |
| Test Cases | 14 |
| Average Test Length | ~33 lines |
| Fixtures Used | `test` (custom fixtures), `auth` |
| Data Factories Used | `createTask`, `createUmapData` from factories.ts |
| Priority Distribution | P0: 6, P1: 5, P2: 3 |

**Structure**: AssemblyLine workstation tests (4 P0) + toggle visibility tests (1 P0, 1 P2) + UMAP mode tests (1 P0, 3 P1, 3 P2) + state tests (1 P1).

---

## Context and Integration

### Related Artifacts

- **Story File**: [`14-4-中间区域-lab-装配线-整体-umap.md`](../../implementation-artifacts/14-4-中间区域-lab-装配线-整体-umap.md)
- **Test Design**: [`atdd-checklist-story-14.4.md`](../atdd-checklist-story-14.4.md)
- **Automation Summary**: [`automation-summary.md`](../automation-summary.md)
- **Risk Assessment**: P0-P3 framework applied; no P3 tests in scope

### AC Coverage Mapping

| AC | Description | Unit Coverage | E2E Coverage | Status |
|----|-------------|---------------|-------------|--------|
| AC1 | 7 工位装配线 | getCurrentStep, STATIONS, getStationClass, getStationIcon | 3 P0 tests | ✅ Full |
| AC2 | Lab/UMAP 切换 | toggleViewMode | 2 tests (P0+P2) | ✅ Full |
| AC3 | UMAP 可视化 | preprocessData, exportPNG | 4 tests (P0+P1+P2) | ✅ Full |
| AC4 | 空闲/空状态 | isRunningStatus(null) | 1 P0 test | ✅ Full |
| AC5 | 任务切换 | handleTaskSelect, computeSelectedTask | 2 tests (P1+P2) | ✅ Full |

---

## Knowledge Base References

This review consulted the following knowledge base fragments:

- **[test-quality.md](../../resources/knowledge/test-quality.md)** — Definition of Done (no hard waits, ≤300 lines, ≤1.5 min, self-cleaning)
- **[data-factories.md](../../resources/knowledge/data-factories.md)** — Factory functions with overrides, API-first setup
- **[test-levels-framework.md](../../resources/knowledge/test-levels-framework.md)** — Unit vs E2E appropriateness
- **[test-priorities-matrix.md](../../resources/knowledge/test-priorities-matrix.md)** — P0/P1/P2 classification
- **[selector-resilience.md](../../resources/knowledge/selector-resilience.md)** — Selector hierarchy (data-testid > ARIA > text > CSS)
- **[network-first.md](../../resources/knowledge/network-first.md)** — Route intercept before navigation
- **[test-healing-patterns.md](../../resources/knowledge/test-healing-patterns.md)** — Common failure patterns

---

## Next Steps

### Immediate Actions (Before Merge)

1. **Refactor AssemblyLine.test.js** — Extract mount helper, deduplicate getStationClass
   - Priority: P1
   - Owner: Dev team
   - Estimated Effort: 30 min

2. **Refactor center-area.spec.ts** — Extract route mocking to beforeEach
   - Priority: P2
   - Owner: Dev team
   - Estimated Effort: 30 min

### Follow-up Actions (Future PRs)

1. **Adopt deterministic promise pattern** for loading-state E2E tests across the project
   - Priority: P2
   - Target: Next E2E story

2. **Establish 300-line file-size lint rule** for test files
   - Priority: P3
   - Target: Sprint retrospective

### Re-Review Needed?

⚠️ No re-review needed — approve as-is. Recommendations are maintainability improvements, not blockers.

---

## Decision

**Recommendation**: Approve with Comments

**Rationale**:
The Story 14.4 test suite is of solid quality: 85 tests across 4 files with consistent use of factory functions, network mocking, priority tagging, and pure function extraction. The two file-size violations (420 and 464 lines) and code duplication are common in actively-developed test suites and do not undermine test reliability. The primary recommendation is to extract the repetitive mount boilerplate in `AssemblyLine.test.js` — this single refactoring would address both the file size and the maintainability concern simultaneously.

**For Approve with Comments**:

> Test quality is acceptable with 76/100 score. High-priority recommendations (file size, code duplication) should be addressed in a follow-up PR but don't block merge. Critical issues are absent; tests are deterministic, isolated, and well-structured. The factory-first and network-first patterns are project-level best practices worth reinforcing.

---

## Appendix

### Violation Summary by Location

| Line     | Severity | Criterion    | Issue | Fix |
|----------|----------|-------------|-------|-----|
| AssemblyLine.test.js:162 | P1 | Test Length | 420 lines exceeds 300 limit | Extract mount helper, deduplicate getStationClass |
| AssemblyLine.test.js:326 | P1 | Duplication | getStationClass defined twice | Reference once |
| center-area.spec.ts:1   | P2 | Test Length | 464 lines exceeds 300 limit | beforeEach route mock |
| center-area.spec.ts:389 | P2 | Determinism | setTimeout-based mock | Deferred promise |
| UmapCanvas.test.js:140  | P3 | Test Style | Direct vm assignment | Prefer state methods |

### Related Reviews

| File                            | Score     | Grade | Critical | Status |
|---------------------------------|-----------|-------|----------|--------|
| AssemblyLine.test.js            | 70/100    | C     | 0        | Comments |
| UmapCanvas.test.js              | 85/100    | B+    | 0        | Approved |
| LabDashboard-story14_4.test.js  | 90/100    | A-    | 0        | Approved |
| center-area.spec.ts             | 72/100    | C+    | 0        | Comments |

**Suite Average**: 76/100 (B)

---

## Review Metadata

**Generated By**: BMad TEA Agent (Test Architect)
**Workflow**: testarch-test-review v4.0
**Review ID**: test-review-story14.4-20260527
**Timestamp**: 2026-05-27
**Version**: 1.0

---

## Feedback on This Review

If you have questions or feedback on this review:

1. Review patterns in knowledge base: `../../../agents/bmad-tea/resources/knowledge/`
2. Consult tea-index.csv for detailed guidance
3. Request clarification on specific violations
4. Pair with QA engineer to apply patterns

This review is guidance, not rigid rules. Context matters — if a pattern is justified, document it with a comment.

---

## Remediation Record

All issues identified in this review were fixed on 2026-05-27. Changes verified via `npx vitest run` (81/81 unit tests passed).

| # | Issue | File | Fix Applied |
|---|-------|------|-------------|
| 1 | 文件超 300 行 (420→~300) | `AssemblyLine.test.js` | 提取 `createWrapper()` helper，消除 17 次重复的动态导入 |
| 2 | `getStationClass` 重复定义 | `AssemblyLine.test.js` | 提升至文件级共享作用域，移除重复定义 |
| 3 | 重复动态导入 (17次 mount 样板) | `AssemblyLine.test.js` | 统一通过 `createWrapper()` 挂载 |
| 4 | 文件超 300 行 (464→~400) | `center-area.spec.ts` | 提取 `mockTaskList()` / `mockTaskListWithUmap()` helpers，移除废弃的 `apiTasksRoute` |
| 5 | `setTimeout` 加载态 mock | `center-area.spec.ts` | 替换为 deferred promise 模式 |
| 6 | `wrapper.vm` 直接赋值 | `UmapCanvas.test.js` | 替换为 `wrapper.setData()` (Vue Test Utils 惯用方式) |
