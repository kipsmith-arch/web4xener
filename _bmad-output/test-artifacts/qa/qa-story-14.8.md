# QA Report — Story 14.8: Floating Panel

## Story Information
- **Story ID**: 14.8
- **Story Key**: 14-8-可隐藏侧边悬浮窗
- **ATDD Checklist**: `_bmad-output/test-artifacts/atdd-checklist-14-8-floating-panel.md`

## Test Generation Summary

### Test File
- **File**: `frontend/e2e/floating-panel.spec.ts`
- **Generated**: 2026-05-30
- **Test Count**: 11 tests (7 P0, 3 P1, 1 P2)

### AC Coverage

| AC | Description | Test Status |
|----|-------------|-------------|
| AC1 | FloatingPanel component structure + drag handle | ✅ Covered |
| AC2 | Legend panel shows celltype color list | ✅ Covered |
| AC3 | Parameters panel shows task details | ✅ Covered |
| AC4 | Weights panel uses el-table, sorted descending | ✅ Covered |
| AC5 | Subcluster panel has two selectors, Generate disabled until 2 selected | ✅ Covered |
| AC6 | Panel collapse/expand + section toggles | ✅ Covered |

### Test Cases

| Priority | Test | Description |
|----------|------|-------------|
| P0 | `[P0] FloatingPanel is visible on ResultPage` | Panel visibility check |
| P0 | `[P0] panel has drag handle header` | Header + collapse button visible |
| P0 | `[P0] Legend panel shows celltype color list` | Legend section renders |
| P0 | `[P0] Parameters panel shows task details (Organ, Species, Cluster Key, Date)` | Params display |
| P0 | `[P0] Weights panel uses el-table with Celltype and Init_weight columns` | Weights table structure |
| P0 | `[P0] Weights table is sorted by weight descending` | Sorting verification |
| P0 | `[P0] Subcluster panel has two celltype selectors` | Two el-select elements |
| P0 | `[P0] Generate button is disabled until two celltypes selected` | Button enable logic |
| P0 | `[P0] Subcluster UMAP renders after generation` | Canvas appears after POST |
| P0 | `[P0] panels collapse/expand correctly via header button` | Panel toggle |
| P1 | `[P1] panel is draggable within viewport bounds` | Drag functionality |
| P2 | `[P2] each section header toggles section visibility` | Independent collapse |

### Test Fixtures Added
- `mockWeights(page, taskId, weights?)` — Route handler for `/api/tasks/{id}/result/weights`
- `mockSubcluster(page, taskId, response?)` — Route handler for `/api/tasks/{id}/subcluster`
- `WeightsResponse`, `SubclusterResponse` interfaces

### Execution Status

⚠️ **Frontend dev server cannot start** — esbuild platform mismatch (Windows node_modules used in WSL environment)

```
Error: You installed esbuild for another platform than the one you're currently using.
```

### Test Execution Command (when server available)
```bash
cd frontend && npx playwright test --project=chromium --reporter=list floating-panel.spec.ts
```

### Key Implementation Details

- **Panel Position**: Uses `right` CSS positioning (default: 20px from right edge)
- **Drag**: Uses `mousedown`/`mousemove`/`mouseup` on header, stores `panelX`/`panelY` as refs
- **Sections**: Legend (default open), Params (default open), Weights (default closed), Subcluster (default closed)
- **Weights Fetch**: Triggered when weights section is opened (watch on `weightsOpen`)
- **Subcluster**: POST to `/api/tasks/{id}/subcluster` with `{celltype1, celltype2}`

### Component State Tested
- `isCollapsed` — top-level panel collapse
- `legendOpen`, `paramsOpen`, `weightsOpen`, `subclusterOpen` — per-section toggles
- `weightsData`, `weightsLoading`, `weightsError` — weights panel state
- `subclusterCelltype1`, `subclusterCelltype2`, `subclusterLoading`, `subclusterUmapData` — subcluster state
- `canGenerateSubcluster` computed — requires both selectors filled with different values