# Test Automation Summary

## Story 14.5 - Result Page View Switcher E2E Tests

### Generated Tests

#### E2E Tests (Playwright)
- [x] `frontend/e2e/result-page-view-switcher.spec.ts` — 21 tests, all passing

### Coverage by Acceptance Criteria

| AC | Description | Tests | Priority |
|----|-------------|-------|----------|
| AC1 | /result/{taskId} 路由加载 | 2 | P0 |
| AC2 | 顶部导航栏 | 1 | P0 |
| AC3 | Cluster选择联动 | 4 | P0/P1 |
| AC4 | UMAP模式 | 3 | P1/P2 |
| AC5 | Graph模式占位符 | 1 | P1 |
| AC6 | Table模式占位符 | 1 | P1 |
| AC7 | ViewSwitcher悬浮按钮组 | 2 | P1 |
| AC8 | 交互逻辑(视图切换保持cluster) | 1 | P2 |
| AC9 | 无回归 | 4 | P0/P1/P2 |
| - | 下载按钮 | 1 | P2 |
| - | UMAP错误/空状态 | 2 | P1/P2 |
| - | Cluster加载/空列表/错误 | 3 | P1/P2 |

### Tests Added in This Session

**New tests (added to existing file):**

1. **[P1] UMAP fetch failure shows error message** — 验证UMAP API返回500时显示"获取UMAP数据失败"
2. **[P2] empty cluster list disables selector with placeholder text** — 验证空簇列表时selector禁用并显示"暂无簇数据"
3. **[P2] UMAP shows empty-filter message when cluster has no data points** — 验证切换到无数据的cluster时显示"该 cluster 无 UMAP 数据"

**Fixed tests (Element-Plus兼容性修复):**

- `selectOption()` → el-select点击+下拉选项点击 (Element-Plus的`<el-select>`渲染为`<div>`)
- `toBeDisabled()` → `.el-select__wrapper` CSS class `is-disabled` 检查
- Download测试: `page.route()` → `page.evaluate()` 重写`window.open`

### Run Command

```bash
cd frontend && BASE_URL=http://localhost:5175 npx playwright test e2e/result-page-view-switcher.spec.ts --project=chromium
```

### Test Environment
- Frontend: Vue 3 + Vite (port 5174)
- Backend: FastAPI (port 8541, DEV_MODE=true)
- Test Framework: Playwright + Chromium

---

## Story 17.1 — Subcluster Save to Global E2E Tests

### Generated Tests

#### E2E Tests (Playwright)
- [x] `frontend/e2e/story-17-1-save-to-global.spec.ts` — 5 tests, all passing

### Coverage by Acceptance Criteria

| AC | Description | Tests | Priority |
|----|-------------|-------|----------|
| AC2 | Save to Global button visible after subcluster generation | 1 | P0 |
| AC2 | Save button loading state during API call | 1 | P0 |
| AC2+AC3 | Save success → success message + UMAP refresh | 1 | P1 |
| AC2 | Save failure → error message + button re-enabled | 1 | P1 |
| AC4 | Cluster switch resets save state | 1 | P1 |

### Changes Made for Activation

| Issue | Fix |
|-------|-----|
| Auth API not available without backend | Added `mockAuth()` helper — intercepts `/api/auth/send-code`, `/api/auth/login`, `/api/auth/me` |
| Element Plus select dropdown items hidden | Replaced `.el-select-dropdown__item` CSS selector with `page.getByRole('option', { name })` |
| Save button removed from DOM after save (v-if) | Changed assertion from `toBeDisabled()` to `not.toBeVisible()` |
| Error text matcher caught task label "Error" | Used `.el-message__content` locator for error messages |

### Run Command

```bash
cd frontend && BASE_URL=http://localhost:5174 npx playwright test e2e/story-17-1-save-to-global.spec.ts --project=chromium
```

### Results

```
5 passed (15.7s)
```

