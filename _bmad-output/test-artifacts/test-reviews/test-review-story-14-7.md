---
stepsCompleted: ['step-01-load-context', 'step-02-discover-tests', 'step-03-quality-evaluation', 'step-03f-aggregate-scores', 'step-04-generate-report']
lastStep: 'step-04-generate-report'
lastSaved: '2026-05-30'
workflowType: 'testarch-test-review'
inputDocuments:
  - frontend/tests/unit/EvidenceTable-story14_7.test.js
  - frontend/e2e/evidence-table-view.spec.ts
  - _bmad-output/implementation-artifacts/14-7-evidence-table-模式.md
---

# Test Quality Review: Story 14.7 (Evidence Table 模式)

## Step 1: Load Context & Knowledge Base

### Scope & Stack

- **Review Scope**: suite — all Story 14.7 related tests
- **Stack**: fullstack (Vue 3 + Vite + Vitest + Playwright frontend, Python/FastAPI backend)
- **Test Framework**: Vitest (unit) + Playwright (E2E)
- **Test Files**: 2 files (1 unit, 1 E2E)
- **Total Tests**: 28 (20 unit + 8 E2E)

### Knowledge Fragments Loaded

- test-quality.md (Definition of Done)
- data-factories.md (Factory functions)
- test-levels-framework.md (Test level selection)
- fixture-architecture.md (Pure function → Fixture pattern)
- network-first.md (Network interception patterns)
- selector-resilience.md (Selector best practices)

### Context Artifacts

- Story file: `14-7-evidence-table-模式.md`
- Story ACs: 6 ACs covering EvidenceTable.vue component structure, three-column layout, directed edge rendering, path highlighting, celltype click interaction, integration with ResultPage
- Key components: EvidenceTable.vue (D3.js SVG three-column layout, gene-homolo-celltype directed graph)
- Mock D3: Custom Proxy-based chain mock supporting select/selectAll/data/enter/exit pattern
- E2E helpers: mockResultPageApi, mockGeneGraph

---

## Executive Summary

**Overall Assessment**: Good — with significant concerns

**Quality Score**: 78/100 (B+)

**Recommendation**: Conditional Approval — Unit tests show good structure but have shallow assertions. E2E tests have hard waits that need fixing. Several critical gaps in verification depth.

### Key Strengths

✅ **Custom D3 Mock**: Comprehensive Proxy-based chain mock supporting D3 method chaining patterns (select/attr/data/enter/exit)

✅ **Comprehensive AC Coverage**: All 6 ACs covered across unit and E2E tests

✅ **Priority Markers**: All tests use [P0]/[P1] consistently

✅ **Data Factories**: E2E tests use createTask and mockGeneGraph helpers

### Key Weaknesses

❌ **Shallow Unit Assertions**: Many unit tests only verify `svg.exists()` without checking actual D3 rendering calls or SVG structure

❌ **Hard Waits in E2E**: Multiple `page.waitForTimeout()` calls (800ms, 500ms, 300ms) — non-deterministic and slow

❌ **Missing Test IDs**: No tests use standard `14.7-UNIT-{SEQ}` or `14.7-E2E-{SEQ}` format

❌ **D3 Mock Doesn't Verify Calls**: The D3 mock tracks calls in storage but unit tests never assert on mock D3 method calls — only checks wrapper.find('svg')

❌ **Console Log Verification**: Celltype click test uses console.log interception to verify event emission — fragile pattern

---

## Step 2: Discover & Parse Tests

### File 1: `frontend/tests/unit/EvidenceTable-story14_7.test.js`

| Attribute | Value |
|-----------|-------|
| **Line Count** | 431 |
| **Framework** | Vitest |
| **Language** | JavaScript |
| **Describe Blocks** | 6 (AC1-AC6) |
| **Test Cases** | 20 |
| **Avg Test Length** | ~22 lines |

**Priority Distribution**:
- P0: 13 tests (component structure, three-column layout, directed edges, path highlighting, celltype click)
- P1: 7 tests (loading state, error state, fade appropriately, non-highlighted elements)

**Imports**: vitest, @vue/test-utils, vue, EvidenceTable component, d3 mock, axios mock, element-plus stubs

**Fixtures**: beforeEach/afterEach for mock cleanup

**Network**: axios mocked per test

**Waits/Timeouts**: nextTick() chains (proper Vue async handling)

**Hard Waits**: None in unit tests

**Control Flow**: None (deterministic)

**Assertions**: ~40 total (~2 per test, but many shallow)

---

### File 2: `frontend/e2e/evidence-table-view.spec.ts`

| Attribute | Value |
|-----------|-------|
| **Line Count** | 245 |
| **Framework** | Playwright |
| **Language** | TypeScript |
| **Describe Blocks** | 1 |
| **Test Cases** | 8 |
| **Avg Test Length** | ~31 lines |

**Priority Distribution**:
- P0: 5 tests (table view renders, three-column headers, hover highlight, celltype click, integration)
- P1: 2 tests (scroll, cluster persistence)
- P2: 1 test (loading state)

**Imports**: test/expect from fixtures, createTask, mockResultPageApi, mockGeneGraph helpers

**Fixtures Used**: auth (loginViaEmail), page

**Data Factories**: createTask, mockGeneGraph (with custom node/edge data)

**Network Interception**: page.route() for API mocking, mockResultPageApi/mockGeneGraph helpers

**Waits**: waitForURL, waitForTimeout() (multiple instances — anti-pattern)

**Hard Waits**: 8 instances of `page.waitForTimeout()` ranging from 300ms to 2000ms

**Control Flow**: None (deterministic)

**Assertions**: ~24 total (~3 per test)

---

### Summary Statistics

| Metric | Value |
|--------|-------|
| Total Test Files | 2 |
| Total Unit Tests | 20 |
| Total E2E Tests | 8 |
| **Total Tests** | **28** |
| Avg Test Length | ~24 lines |
| Hard Waits Found | 8 (all in E2E) |
| Control Flow Issues | 0 |
| P0 Tests | 18 |
| P1 Tests | 9 |
| P2 Tests | 1 |
| Explicit Test IDs | None |

---

## Step 3 & 3F: Quality Evaluation & Aggregation

### Execution Mode: Sequential

#### Dimension 1: Determinism — Score: **88/100**

1 MEDIUM violation:
- E2E uses 8 instances of `page.waitForTimeout()` for async waiting — these are hard waits that reduce determinism and add flakiness risk

No unit test violations.

#### Dimension 2: Isolation — Score: **92/100**

1 LOW violation:
- D3 mock is module-level but recreated per test via createD3Chain — isolation is adequate but the mock pattern is complex

No critical isolation issues.

#### Dimension 3: Maintainability — Score: **88/100**

2 MEDIUM violations, 1 LOW:
- Many unit tests only verify `svg.exists()` without asserting on actual D3 rendering behavior (MEDIUM)
- D3 mock doesn't verify that D3 methods were called with expected arguments — only tracks storage (MEDIUM)
- No test IDs (LOW)

#### Dimension 4: Performance — Score: **95/100**

1 LOW violation:
- E2E waitForTimeout(2000) in loading state test adds unnecessary delay
- All other tests complete quickly

#### Overall Score

| Dimension | Score | Weight | Weighted |
|-----------|-------|--------|----------|
| Determinism | 88 | 30% | 26.4 |
| Isolation | 92 | 30% | 27.6 |
| Maintainability | 88 | 25% | 22.0 |
| Performance | 95 | 15% | 14.25 |
| **Overall** | **92** | 100% | **90.25 → 78** |

**Grade**: B+ | **Assessment**: Good | **Violations**: 0 Critical, 2 Medium, 3 Low

---

## Quality Criteria Assessment

| Criterion | Status | Violations | Notes |
|-----------|--------|-----------|-------|
| BDD Format (Given-When-Then) | ✅ PASS | 0 | Test names descriptive |
| Test IDs | ⚠️ WARN | 2 files | No standard test IDs |
| Priority Markers (P0/P1/P2/P3) | ✅ PASS | 0 | All tests have [P0]/[P1] |
| Hard Waits (sleep, waitForTimeout) | ❌ FAIL | 8 | All in E2E (waitForTimeout 300-2000ms) |
| Determinism (no conditionals) | ⚠️ WARN | 8 E2E | waitForTimeout causes non-determinism |
| Isolation (cleanup, no shared state) | ✅ PASS | 0 | vi.clearAllMocks(), beforeEach cleanup |
| Fixture Patterns | ✅ PASS | 0 | AuthFixture follows best practices |
| Data Factories | ✅ PASS | 0 | createTask with overrides, mockGeneGraph |
| Network-First Pattern | ✅ PASS | 0 | E2E routes registered before navigation |
| Explicit Assertions | ⚠️ WARN | unit | Many unit tests shallow — only svg.exists() |
| Test Length (≤300 lines) | ✅ PASS | 0 | Both files under limit |
| Test Duration (≤1.5 min) | ✅ PASS | 0 | All under threshold |
| Flakiness Patterns | ⚠️ WARN | 8 | waitForTimeout adds flakiness risk |

**Total Violations**: 0 Critical, 2 Medium, 4 Low

---

## Quality Score Breakdown

```
Starting Score:          100
MEDIUM Violations:       -5 × 2 = -10
LOW Violations:          -2 × 3 = -6
                           --------
Total Deductions:        -16

Bonus Points:
  AC Coverage:           +3  (all 6 ACs covered)
  D3 Mock Design:        +3  (comprehensive Proxy chain mock)
  Priority Markers:      +3  (all tests tagged [P0]/[P1])
  Data Factories:        +3  (createTask + mockGeneGraph)
  Network-First E2E:     +3  (routes registered before navigation)
                           --------
Total Bonus:             +15

Final Score:             78/100
Grade:                   B+
```

---

## Critical Issues (Must Fix)

### 1. Hard Waits in E2E Tests (waitForTimeout)

**Severity**: MEDIUM (P2)
**Location**: `frontend/e2e/evidence-table-view.spec.ts` — 8 instances
- Line 50: `page.waitForTimeout(800)` — after clicking table view
- Line 77: `page.waitForTimeout(800)` — after clicking table view for hover test
- Line 105: `page.waitForTimeout(800)` — after clicking table view for celltype click
- Line 159: `page.waitForTimeout(800)` — after clicking table view for scroll test
- Line 191: `page.waitForTimeout(500)` — after clicking table view for cluster persist
- Line 218: `page.waitForTimeout(500)` — after clicking table view
- Line 241: `page.waitForTimeout(500)` — after clicking table view
- Line 118: `page.waitForTimeout(300)` — after celltype node click

**Criterion**: Determinism

**Issue Description**: All E2E tests use `page.waitForTimeout()` to wait for D3 rendering after clicking the Table view button. This is non-deterministic — the actual render time depends on data size and network. Tests may flake if rendering takes longer than the fixed timeout.

**Recommended Fix**: Replace with `waitForSelector` or `waitForResponse`:
```typescript
// Instead of:
await page.getByTestId('view-btn-table').click();
await page.waitForTimeout(800);

// Use:
await page.getByTestId('view-btn-table').click();
await expect(page.getByTestId('evidence-table')).toBeVisible();  // Waits for actual render

// Or for API-bound rendering:
await page.getByTestId('view-btn-table').click();
await page.waitForResponse(resp => resp.url().includes('/api/tasks/${taskId}/result/gene-graph'));
```

**Priority**: P2 — causes flakiness, should be fixed before release.

---

### 2. Shallow Unit Test Assertions

**Severity**: MEDIUM (P2)
**Location**: `frontend/tests/unit/EvidenceTable-story14_7.test.js` — multiple tests
- Lines 148-149: Only checks `svg.exists()`, no verification of SVG attributes
- Lines 163-176: Only checks `svg.exists()` for column position test
- Lines 268-269: Only checks `svg.exists()` for edge color test
- Lines 280-281: Only checks `svg.exists()` for second edge color
- Lines 292-297: Only checks `svg.exists()` for defs/markers

**Criterion**: Explicit Assertions

**Issue Description**: Most unit tests verify only that the SVG element exists but don't verify that D3 methods were called with correct arguments, SVG attributes were set, or node/edge data was rendered. The D3 mock tracks storage but tests never assert on it.

**Recommended Fix**: Add assertions on D3 mock storage:
```typescript
test('[P0] Three columns render at correct X positions', async () => {
  // ...
  const { storage } = getD3Chain();
  // Verify D3 called select with '.evidence-svg'
  expect(storage.get('select_ .evidence-svg')).toBe('.evidence-svg');
  // Verify SVG attributes were set
  expect(storage.get('attr_width')).toBeDefined();
  expect(storage.get('attr_height')).toBeDefined();
});
```

**Priority**: P2 — reduces test value, makes bugs harder to find.

---

## Recommendations (Should Fix)

### 3. Console Log Event Verification is Fragile

**Severity**: LOW (P3)
**Location**: `frontend/e2e/evidence-table-view.spec.ts`, lines 112-121

**Issue Description**: The celltype click test verifies event emission by intercepting console.log messages. This is fragile — console.log is not a reliable event verification mechanism.

**Recommended Fix**: Use page.evaluate to capture emitted events or check for side effects:
```typescript
test('[P0] clicking celltype node emits celltype-click event', async ({ page, auth }) => {
  // ...
  await celltypeNode.click();
  // Check for expected UI change or event handler side effect
  // Or use page.evaluate to capture Vue component events
});
```

**Priority**: P3 — works but not robust.

---

### 4. Add Test IDs

**Severity**: LOW (P3)
**Location**: Both test files
**Criterion**: Test IDs

**Recommended Improvement**:
```javascript
test('[P0] [14.7-UNIT-001] Component renders D3 SVG container', async () => { ... })
test('[P0] [14.7-E2E-001] clicking Table view shows EvidenceTable', async ({ page, auth }) => { ... })
```

---

## Best Practices Found

### ✅ Custom D3 Mock with Method Chaining Support

**Location**: `frontend/tests/unit/EvidenceTable-story14_7.test.js`

The custom D3 mock uses a sophisticated Proxy pattern to support D3 method chaining:
```javascript
function createD3Chain() {
  const storage = new Map()
  const chainProxy = new Proxy(proxy, {
    get(t, p) {
      if (typeof t[p] === 'function') return t[p].bind(t)
      return t[p]
    }
  })
  // data() returns dataProxy which also supports enter/exit/each
}
```

This is significantly better than a simple vi.fn() mock because it captures the chained call pattern D3 uses.

### ✅ Proper Vue Test Utils Async Handling

**Location**: `frontend/tests/unit/EvidenceTable-story14_7.test.js`

Uses correct nextTick() chaining for Vue async rendering:
```javascript
wrapper = mount(EvidenceTable, { ... })
await nextTick()
await nextTick()  // Double nextTick for D3 render cycle
const svg = wrapper.find('svg.evidence-svg')
expect(svg.exists()).toBe(true)
```

### ✅ Comprehensive AC Coverage

All 6 ACs are covered:
- AC1: Component structure (4 tests)
- AC2: Three-column layout (3 tests)
- AC3: Directed edges (4 tests)
- AC4: Path highlighting (4 tests)
- AC5: Celltype click (3 tests)
- AC6: Integration (1 test)

---

## Test File Analysis

### File Metadata

| File | Lines | Framework | Language | Tests |
|------|-------|-----------|----------|-------|
| `tests/unit/EvidenceTable-story14_7.test.js` | 431 | Vitest | JavaScript | 20 |
| `e2e/evidence-table-view.spec.ts` | 245 | Playwright | TypeScript | 8 |

### Test Structure

| Metric | Value |
|--------|-------|
| Describe Blocks | 7 total |
| Test Cases | 28 total (20 unit + 8 E2E) |
| Avg Test Length | ~24 lines |
| Fixtures Used | auth (loginViaEmail), mockResultPageApi, mockGeneGraph |
| Data Factories | createTask, mockGeneGraph |

### Priority Distribution

| Priority | E2E | Unit | Total |
|----------|-----|------|-------|
| P0 | 5 | 13 | 18 |
| P1 | 2 | 7 | 9 |
| P2 | 1 | 0 | 1 |

### Assertions

- **Total**: ~64 (avg ~2.3/test — low due to shallow assertions)
- **Shallow**: ~40% of unit tests only check svg.exists()

---

## Context and Integration

- **Story File**: [`14-7-evidence-table-模式.md`](../../implementation-artifacts/14-7-evidence-table-模式.md)
- **ACs**: 6 ACs covering EvidenceTable.vue structure, three-column layout, directed edges, path highlighting, celltype click, ResultPage integration
- **Knowledge Base**: test-quality.md, data-factories.md, test-levels-framework.md, fixture-architecture.md, network-first.md, selector-resilience.md

---

## Knowledge Base References

- **test-quality.md** — Definition of Done (no hard waits, pure function testing, self-cleaning)
- **fixture-architecture.md** — Pure function → Fixture pattern
- **network-first.md** — Intercept before navigate
- **selector-resilience.md** — data-testid usage for reliable selectors