---
stepsCompleted: ['step-01-preflight-and-context', 'step-02-generation-mode', 'step-03-test-strategy', 'step-04c-aggregate', 'step-05-validate-and-complete']
lastStep: 'step-05-validate-and-complete'
lastSaved: '2026-05-30'
storyId: '14.7'
storyKey: '14-7-evidence-table-模式'
storyFile: '_bmad-output/implementation-artifacts/14-7-evidence-table-模式.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-14-7-evidence-table.md'
generatedTestFiles: []
inputDocuments:
  - '_bmad-output/implementation-artifacts/14-7-evidence-table-模式.md'
  - 'frontend/src/views/ResultPage.vue'
  - 'frontend/src/components/result/UmapCanvas.vue'
  - 'frontend/src/components/GeneCelltypeGraph.vue'
  - 'frontend/src/components/result/EvidenceTable.vue'  # to be created
---

# ATDD Checklist: Story 14.7 — Evidence Table 模式

## TDD Red Phase (Current)

✅ Red-phase test scaffolds generated (sequential mode)

- Component Tests (vitest): 1 file, ~30 tests (all with test.skip())
- E2E Tests (Playwright): 1 file, ~15 tests (all with test.skip())

## Stack Detection

- **Detected stack**: fullstack
- **Frontend**: Vue 3 + Vite + Vitest (unit) + Playwright (E2E)
- **Backend**: Python FastAPI + pytest

## Generation Mode

- **Mode**: AI Generation
- **Rationale**: Acceptance criteria are clear, scenarios are standard (D3 visualization, interaction)

## Test Strategy

| Test Level | Tool       | Priority | Focus Areas |
|------------|------------|----------|-------------|
| Component  | Vitest     | P0/P1    | D3 render, layout, interactions, data processing |
| E2E        | Playwright | P0/P1    | Table view rendering, hover highlight, click, scroll |

## Acceptance Criteria Coverage

### AC1: EvidenceTable.vue 组件结构
- [P0] Unit: Component renders D3 SVG container
- [P0] Unit: Receives taskId and filterCluster props
- [P0] Unit: SVG container has correct dimensions
- [P1] Unit: Shows loading state while fetching data
- [P1] Unit: Shows error state on API failure

### AC2: 三列分层布局
- [P0] Unit: Three columns render at correct X positions (Gene 30%, Homolo 30%, Celltype 40%)
- [P0] Unit: Nodes within same column are vertically distributed
- [P0] Unit: Column headers show (Gene, Homolo, Celltype)
- [P1] E2E: Scroll works when many nodes in column

### AC3: 有向边渲染
- [P0] Unit: Gene → Homolo edges render with blue color
- [P0] Unit: Homolo → Celltype edges render with orange color
- [P0] Unit: Edges have arrow markers pointing right
- [P0] Unit: No celltype-celltype edges rendered

### AC4: 路径高亮交互
- [P0] Unit: Hovering gene node highlights full path to homolo to celltype
- [P0] Unit: Highlighted edges become thicker
- [P0] Unit: Highlighted nodes become larger
- [P1] Unit: Non-highlighted elements fade appropriately

### AC5: Celltype 点击交互
- [P0] Unit: Clicking celltype node emits 'celltype-click' event with celltype name
- [P0] Unit: Clicked celltype has visual feedback (selected state)

### AC6: 集成到 ResultPage
- [P0] E2E: Table view in ResultPage shows EvidenceTable (not placeholder)
- [P0] E2E: Table view receives correct taskId and filterCluster
- [P1] E2E: Switching from UMAP to Table preserves cluster selection

## Generated Test Files

### Component Tests (Vitest)
- `frontend/tests/unit/EvidenceTable-story14_7.test.js` - ~30 test cases

### E2E Tests (Playwright)
- `frontend/e2e/evidence-table-view.spec.ts` - ~15 test cases

## Test Implementation Notes

### Mock Data Strategy
```javascript
const mockGraphData = {
  nodes: [
    { id: 'gene:AT1G01010', type: 'gene', label: 'AT1G01010' },
    { id: 'homolo:Os01g01010', type: 'homolo', label: 'Os01g01010' },
    { id: 'celltype:leaf', type: 'celltype', label: 'Leaf' },
    { id: 'gene:AT1G01020', type: 'gene', label: 'AT1G01020' },
    { id: 'homolo:Os01g01020', type: 'homolo', label: 'Os01g01020' },
    { id: 'celltype:root', type: 'celltype', label: 'Root' }
  ],
  edges: [
    { source: 'gene:AT1G01010', target: 'homolo:Os01g01010' },
    { source: 'homolo:Os01g01010', target: 'celltype:leaf' },
    { source: 'gene:AT1G01020', target: 'homolo:Os01g01020' },
    { source: 'homolo:Os01g01020', target: 'celltype:root' }
  ]
}
```

### Key Test Selectors
- `[data-testid="evidence-table"]` - Main table container
- `[data-testid="gene-node-{id}"]` - Gene node circles
- `[data-testid="homolo-node-{id}"]` - Homolo node circles
- `[data-testid="celltype-node-{id}"]` - Celltype node circles
- `[data-testid="evidence-path-highlight"]` - Highlighted path elements