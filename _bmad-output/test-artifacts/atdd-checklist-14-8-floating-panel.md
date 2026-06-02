---
stepsCompleted: ['step-01-preflight-and-context', 'step-02-generation-mode', 'step-03-test-strategy', 'step-04c-aggregate', 'step-05-validate-and-complete']
lastStep: 'step-05-validate-and-complete'
lastSaved: '2026-05-30'
storyId: '14.8'
storyKey: '14-8-可隐藏侧边悬浮窗'
storyFile: '_bmad-output/implementation-artifacts/14-8-可隐藏侧边悬浮窗.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-14-8-floating-panel.md'
generatedTestFiles: []
inputDocuments:
  - '_bmad-output/implementation-artifacts/14-8-可隐藏侧边悬浮窗.md'
  - 'frontend/src/views/ResultPage.vue'
  - 'frontend/src/components/result/UmapCanvas.vue'
  - 'frontend/src/components/result/FloatingPanel.vue'  # to be created
---

# ATDD Checklist: Story 14.8 — 可隐藏侧边悬浮窗

## TDD Red Phase (Current)

✅ Red-phase test scaffolds generated (sequential mode)

- Component Tests (vitest): 1 file, ~25 tests (all with test.skip())
- E2E Tests (Playwright): 1 file, ~20 tests (all with test.skip())

## Stack Detection

- **Detected stack**: fullstack
- **Frontend**: Vue 3 + Vite + Vitest (unit) + Playwright (E2E)
- **Backend**: Python FastAPI + pytest

## Generation Mode

- **Mode**: AI Generation
- **Rationale**: Acceptance criteria are clear, scenarios are standard (panel interactions, drag, API calls)

## Test Strategy

| Test Level | Tool       | Priority | Focus Areas |
|------------|------------|----------|-------------|
| Component  | Vitest     | P0/P1    | Panel states, drag logic, API calls |
| E2E        | Playwright | P0/P1    | Panel toggle, drag, collapse/expand, subcluster flow |

## Acceptance Criteria Coverage

### AC1: FloatingPanel.vue 组件结构
- [P0] Unit: Component renders with four panel sections
- [P0] Unit: Receives taskId and selectedCelltype props
- [P0] Unit: Draggable via mouse drag events
- [P0] Unit: Panel positions persist during session

### AC2: 图例面板
- [P0] Unit: Legend panel shows celltype color list
- [P0] Unit: Legend updates when selectedCluster changes
- [P1] Unit: Clicking legend item highlights corresponding points

### AC3: 参数面板
- [P0] Unit: Parameters panel shows task details (Organ, Species, Cluster Key, Date)
- [P0] Unit: Parameters display correctly from taskDetail prop
- [P1] Unit: Parameters panel handles missing data gracefully

### AC4: 权重面板
- [P0] Unit: Weights panel uses el-table with Celltype and Init_weight columns
- [P0] Unit: Table is sorted by weight descending
- [P0] Unit: Fetches data from correct API endpoint
- [P1] Unit: Loading and error states handled

### AC5: 细分面板
- [P0] Unit: Subcluster panel has two celltype selectors
- [P0] Unit: Generate button is disabled until two celltypes selected
- [P0] Unit: Subcluster UMAP renders after generation
- [P1] Unit: Subcluster API is called with correct parameters

### AC6: 集成到 ResultPage
- [P0] E2E: FloatingPanel is visible on ResultPage
- [P0] E2E: Panels collapse/expand correctly
- [P1] E2E: Panel position persists across view switches
- [P1] E2E: Draggable functionality works within viewport

## Generated Test Files

### Component Tests (Vitest)
- `frontend/tests/unit/FloatingPanel-story14_8.test.js` - ~25 test cases

### E2E Tests (Playwright)
- `frontend/e2e/floating-panel.spec.ts` - ~20 test cases

## Test Implementation Notes

### Mock Data Strategy
```javascript
const mockWeightsData = {
  weights: [
    { celltype: 'Leaf', weight: 0.95 },
    { celltype: 'Root', weight: 0.87 },
    { celltype: 'Stem', weight: 0.72 }
  ]
}

const mockTaskDetail = {
  label: 'Test Task',
  organ: 'Leaf',
  species: 'Oryza_sativa',
  cluster_key: 'leiden',
  created_at: '2026-05-26T10:00:00Z'
}
```

### Key Test Selectors
- `[data-testid="floating-panel"]` - Main panel container
- `[data-testid="floating-panel-header"]` - Drag handle
- `[data-testid="panel-legend"]` - Legend panel
- `[data-testid="panel-params"]` - Parameters panel
- `[data-testid="panel-weights"]` - Weights panel
- `[data-testid="panel-subcluster"]` - Subcluster panel
- `[data-testid="weight-table"]` - Weights el-table
- `[data-testid="subcluster-umap"]` - Subcluster result canvas