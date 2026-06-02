# QA Report — Story 14.7: Evidence Table View

## Story Information
- **Story ID**: 14.7
- **Story Key**: 14-7-evidence-table-模式
- **ATDD Checklist**: `_bmad-output/test-artifacts/atdd-checklist-14-7-evidence-table.md`

## Test Generation Summary

### Test File
- **File**: `frontend/e2e/evidence-table-view.spec.ts`
- **Generated**: 2026-05-30
- **Test Count**: 8 tests (4 P0, 3 P1, 1 integration)

### AC Coverage

| AC | Description | Test Status |
|----|-------------|-------------|
| AC2 | Three-column layout (Gene, Homolo, Celltype) | ✅ Covered |
| AC4 | Path highlighting on gene hover | ✅ Covered |
| AC5 | Celltype click interaction | ✅ Covered |
| AC6 | Integration with ResultPage | ✅ Covered |

### Test Cases

| Priority | Test | Description |
|----------|------|-------------|
| P0 | `[P0] clicking Table view shows EvidenceTable (not placeholder)` | Verifies EvidenceTable component renders instead of placeholder |
| P0 | `[P0] three column headers render (Gene, Homolo, Celltype)` | Verifies D3 SVG contains column header text |
| P0 | `[P0] hovering gene node highlights connected path` | Verifies hover interaction on gene nodes |
| P0 | `[P0] clicking celltype node emits celltype-click event` | Verifies celltype click emits event |
| P1 | `[P1] evidence table container is scrollable when content overflows` | Verifies scroll behavior |
| P1 | `[P1] switching from UMAP to Table preserves cluster selection` | Cluster persistence test |
| P1 | `[P1] shows loading state while gene-graph data is being fetched` | Loading state verification |
| P0 | `[P0] ResultPage with Table view shows EvidenceTable component` | Integration smoke test |

### Test Fixtures Added
- `createGeneGraphData()` — Factory for mock gene-graph data
- `mockGeneGraph(page, taskId, data?)` — Route handler for `/api/tasks/{id}/result/gene-graph`

### Execution Status

⚠️ **Frontend dev server cannot start** — esbuild platform mismatch (Windows node_modules used in WSL environment)

```
Error: You installed esbuild for another platform than the one you're currently using.
Specifically the "@esbuild/win32-x64" package is present but this platform needs the 
"@esbuild/linux-x64" package instead.
```

**Workaround**: Run `npm install` inside WSL to reinstall esbuild for Linux.

### Test Execution Command (when server available)
```bash
cd frontend && npx playwright test --project=chromium --reporter=list evidence-table-view.spec.ts
```

### Dependencies
- `frontend/e2e/support/helpers/result-page.ts` — Extended with `mockGeneGraph()`, `createGeneGraphData()`
- `frontend/e2e/support/fixtures/factories.ts` — Uses `createTask()`

### Notes
- Tests use `auth.loginViaEmail()` for authentication
- Mock API routes are set up in `beforeEach` via `mockResultPageApi` + `mockGeneGraph`
- All tests use `.skip` originally in scaffold; fully implemented now
- Column positions: Gene (15%), Homolo (50%), Celltype (82%) per EvidenceTable.vue
- Path highlighting uses D3 attribute changes (stroke-width, opacity, r)
- Celltype click emits `celltype-click` event with node label