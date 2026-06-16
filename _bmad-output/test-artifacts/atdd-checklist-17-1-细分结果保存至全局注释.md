---
stepsCompleted: ['step-01-preflight-and-context', 'step-02-generation-mode', 'step-03-test-strategy', 'step-04-generate-tests', 'step-04c-aggregate']
lastStep: 'step-04c-aggregate'
lastSaved: '2026-06-16'
storyId: '17.1'
storyKey: '17-1-细分结果保存至全局注释'
storyFile: '_bmad-output/implementation-artifacts/stories/story-17.1.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-17-1-细分结果保存至全局注释.md'
generatedTestFiles:
  - backend/tests/test_refine_api.py
  - frontend/tests/unit/FloatingPanel-story17_1-save-to-global.test.js
  - frontend/e2e/story-17-1-save-to-global.spec.ts
  - frontend/e2e/support/helpers/result-page.ts
---

# Step 1: Preflight & Context Loading

## Detected Stack
- **fullstack** — Vue 3 + FastAPI + PostgreSQL + Redis
- Frontend test: Vitest + vue-test-utils + happy-dom
- Backend test: pytest + TestClient + monkeypatch
- E2E: Playwright (Chromium)

## Test Patterns Identified

### Backend (test_refine_api.py)
- Uses `temp_workspace` fixture: creates temp dirs, xener_result.zip, data_info.yaml
- Uses `client_with_temp_workspace`: monkeypatches settings.get_user_data_dir
- `TestRefineAPI` class with TestClient for API integration tests
- `TestRefineService` class for direct service-level testing

### Frontend (FloatingPanel-story14_8.test.js)
- Hoisted mocks for `@/api/results` (getCelltypeWeight, getRefineUmapData)
- Axios mocked at module level
- `mountFloatingPanel()` helper with ElementPlus + i18n
- Story 16.1: Uses API module methods instead of raw axios

## Key Observations for Test Design
1. Save API is `POST /api/tasks/{task_id}/refine/save` with `{cluster_id, type_str}` body
2. RefineService.save_refine_to_global() needs to read/write xener_result.zip
3. FloatingPanel needs save button + state management
4. ResultPage needs refine-saved event handler for UMAP refresh

# Step 2: Generation Mode Selection

## Mode: AI Generation
Story 17.1 的 AC 清晰、场景标准（API CRUD + 前端按钮状态切换）。后端逻辑为主，前端交互清晰。无需录制。

# Step 3: Test Strategy

## AC-to-Test-Level Mapping

| AC | 测试类型 | 优先级 | 说明 |
|----|---------|--------|------|
| AC1 (Happy path) | Backend Unit + API | P0 | 核心业务逻辑 |
| AC1 (404 refine not found) | Backend API | P0 | 关键错误路径 |
| AC1 (400 invalid params) | Backend API | P1 | 输入验证 |
| AC1 (403 unauthorized) | Backend API | P1 | 权限检查 |
| AC2 (按钮显示逻辑) | Frontend Component | P0 | 核心 UI 行为 |
| AC2 (loading/disabled) | Frontend Component | P0 | 状态管理 |
| AC2 (success/error) | Frontend Component | P1 | 用户反馈 |
| AC3 (UMAP刷新) | Frontend Component | P1 | 视图联动 |
| AC4 (多次保存幂等) | Backend Unit | P1 | 数据完整性 |
| AC4 (簇切换重置) | Frontend Component | P1 | 状态重置 |
| AC4 (重新细分重置) | Frontend Component | P2 | 边缘场景 |

## File Organization

### Backend tests → `backend/tests/test_refine_api.py`
追加到现有 `TestRefineAPI` 和 `TestRefineService` 类中

### Frontend tests → `frontend/tests/unit/FloatingPanel-story17_1-save-to-global.test.js`
新建文件，沿用现有 FloatingPanel mock 模式

# Step 4: Red-Phase Test Scaffolds Generated

## Test Files Generated

### Backend API Tests (pytest)
- **File**: `backend/tests/test_refine_api.py` (追加)
- **Class**: `TestRefineSaveAPI` — 4 tests
- **Class**: `TestRefineSaveService` — 4 tests
- **Total**: 8 tests, all marked `@pytest.mark.skip` (TDD red phase)
- **Status**: RED — will fail until implementation

### Frontend Component Tests (Vitest)
- **File**: `frontend/tests/unit/FloatingPanel-story17_1-save-to-global.test.js`
- **Total**: 10 tests, all use `test.skip()` (TDD red phase)
- **Status**: RED — will fail until implementation

### E2E Tests (Playwright)
- **File**: `frontend/e2e/story-17-1-save-to-global.spec.ts`
- **Total**: 4 tests, all use `test.skip()` (TDD red phase)
- **Helper added**: `mockRefineSaveToGlobal` in `result-page.ts`
- **Status**: RED — will fail until implementation

## Coverage Summary

| AC | Backend Unit | Backend API | Frontend Comp | E2E | Priority |
|----|-------------|-------------|---------------|-----|----------|
| AC1: Save API happy path | ✅ | ✅ | — | — | P0 |
| AC1: 404 refine not found | — | ✅ | — | — | P0 |
| AC1: 400 invalid params | — | ✅ | — | — | P1 |
| AC1: 403 unauthorized | — | ✅ | — | — | P1 |
| AC2: Save button appears | — | — | ✅ | ✅ | P0 |
| AC2: Loading / success / error | — | — | ✅ | ✅ | P0/P1 |
| AC3: UMAP refresh after save | — | — | ✅ | ✅ | P1 |
| AC4: Idempotent save | ✅ | — | — | — | P1 |
| AC4: Cluster switch reset | — | — | ✅ | ✅ | P1 |
| AC4: New refine resets state | — | — | ✅ | — | P2 |

## Red Phase Compliance

All tests are marked with `test.skip()` (Vitest/Playwright) or `@pytest.mark.skip` (pytest).
All tests assert EXPECTED behavior — no placeholder assertions.
Activating any test will cause RED (fail) until the feature is implemented.

## Fixture Needs

- Backend: `_create_refine_save_fixture()` helper added inline
- Frontend: `saveRefineToGlobal` mock in `@/api/results`
- E2E: `mockRefineSaveToGlobal` added to `result-page.ts` helpers
