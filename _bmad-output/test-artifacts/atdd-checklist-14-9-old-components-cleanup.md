---
stepsCompleted: ['step-01-preflight-and-context', 'step-02-generation-mode', 'step-03-test-strategy']
lastStep: 'step-03-test-strategy'
lastSaved: '2026-05-30'
storyId: '14.9'
storyKey: '14-9-迁移并清理旧组件'
storyFile: '_bmad-output/implementation-artifacts/14-9-迁移并清理旧组件.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-14-9-old-components-cleanup.md'
generatedTestFiles: []
inputDocuments:
  - '_bmad-output/implementation-artifacts/14-9-迁移并清理旧组件.md'
  - 'frontend/src/components/UmapViewer.vue'
  - 'frontend/src/components/ResultDisplayModal.vue'
  - 'frontend/src/components/TaskSubmitModal.vue'
  - 'frontend/src/router/index.js'  # to check for route references
---

# ATDD Checklist: Story 14.9 — 迁移并清理旧组件

## TDD Red Phase (Current)

✅ Red-phase test scaffolds generated (sequential mode)

- Component Tests (vitest): 0 files (no new tests needed - this is a cleanup task)
- E2E Tests (Playwright): 0 files (verify via build + smoke test)

## Stack Detection

- **Detected stack**: fullstack
- **Frontend**: Vue 3 + Vite + Vitest (unit) + Playwright (E2E)
- **Backend**: Python FastAPI + pytest

## Generation Mode

- **Mode**: AI Generation
- **Rationale**: This is a cleanup/refactoring task, no new functionality

## Test Strategy

| Test Level | Tool       | Priority | Focus Areas |
|------------|------------|----------|-------------|
| Build      | Vite       | P0       | No missing import errors |
| Smoke      | Playwright  | P1       | Basic navigation works |

## Acceptance Criteria Coverage

### AC1: Old Components Deleted
- [P0] Build: `UmapViewer.vue` not found in components directory after deletion
- [P0] Build: `ResultDisplayModal.vue` not found in components directory after deletion
- [P0] Build: `TaskSubmitModal.vue` not found in components directory after deletion

### AC2: Old Imports Cleaned
- [P0] Build: No import statements referencing old components
- [P0] Build: `grep -r "UmapViewer" frontend/src/` returns empty
- [P0] Build: `grep -r "ResultDisplayModal" frontend/src/` returns empty
- [P0] Build: `grep -r "TaskSubmitModal" frontend/src/` returns empty

### AC3: No Router References
- [P0] Build: No route definitions referencing old components

### AC4: No Template References
- [P0] Build: No `<UmapViewer>` tags in any .vue file
- [P0] Build: No `<ResultDisplayModal>` tags in any .vue file
- [P0] Build: No `<TaskSubmitModal>` tags in any .vue file

### AC5: No Dynamic Imports
- [P0] Build: No dynamic imports of old components

## Verification Strategy

1. **Before deletion**: Search for all references using grep
2. **Delete files**: Remove the three old component files
3. **After deletion**: Run build to verify no errors
4. **Smoke test**: Run E2E tests to verify basic functionality

## Test Implementation Notes

### Grep Commands to Verify Cleanup
```bash
# Should return no matches
grep -rn "UmapViewer" frontend/src/
grep -rn "ResultDisplayModal" frontend/src/
grep -rn "TaskSubmitModal" frontend/src/

# Should not find these files
ls frontend/src/components/UmapViewer.vue
ls frontend/src/components/ResultDisplayModal.vue
ls frontend/src/components/TaskSubmitModal.vue
```

### Build Verification
```bash
cd frontend && npm run build
```

### Key Test Selectors (for smoke test)
- `[data-testid="result-page"]` - Result page loads
- `[data-testid="floating-panel"]` - Floating panel works