# Test Automation Summary — Story 15.9

## Story
**15-9 Results API 权限检查** — 后端 `results.py` 与 `refine.py` 10 个端点 (`/api/tasks/{task_id}/result/*` + `/api/tasks/{task_id}/refine` + `/api/tasks/{task_id}/download/*`) 强制执行身份验证和 private 任务权限检查。

## Generated Tests

### E2E Tests (Playwright)
- [x] `frontend/e2e/results-api-auth.spec.ts` — Story 15.9 UI-level 鉴权验证 (15 tests, 3 projects × 15 = 45 test instances)

#### 覆盖范围
| # | describe 块 | 测试数 | 覆盖 AC |
|---|-----------|--------|---------|
| 1 | Authorization Header Auto-Injection | 3 | AC4 / AC7 (apiClient 拦截器自动注入 JWT 到 results/refine/download 端点) |
| 2 | Anonymous + Private Task (401) | 2 | AC2 场景 7 (private + anon → 401 "请先登录") + refine-list 401 降级 |
| 3 | Non-Owner + Private Task (403) | 2 | AC2 场景 8 (private + non-owner + non-admin → 403 "无权查看此任务结果") + 文案不泄露 |
| 4 | Owner + Private Task (200) | 1 | AC2 场景 5 (private + owner → 200,全部 UI 区块渲染) |
| 5 | Admin + Private Task (200) | 1 | AC2 场景 6 (private + admin → 200) |
| 6 | Public Task (any user) | 2 | AC2 场景 3-4 (public + any user → 200) + JWT 自动注入不影响 |
| 7 | Refine Endpoint Auth | 2 | AC4 (refine.py 的 2 个端点鉴权) |
| 8 | Token Expiry / Invalid Token | 1 | AC2 + 前端错误态(401 bounce) |
| 9 | Admin cross-user access | 1 | AC2 场景 10 (admin 短路,admin_id != task.user_id 仍可访问) |
| | **总计** | **15** | |

### Backend Tests (已存在,本次未改)
- `backend/tests/test_results_api_auth.py` (44 tests, 30 核心 + 14 smoke)
- `backend/tests/test_results_api_auth_edge_cases.py`
- `backend/tests/test_results_api_auth_query_security.py`
- `backend/tests/_factories.py` (DRY 共享测试基础设施)

## 测试设计要点

### 1. 仅验证"集成层" — 业务逻辑由后端测试覆盖
- 后端 `require_result_access` 的 10 场景判定逻辑由 `backend/tests/test_results_api_auth.py` 44 测试覆盖
- E2E 测试聚焦**前端用户视角**:
  1. `apiClient` 拦截器是否自动携带 JWT 到所有 10 个端点
  2. 后端返回 401/403 时 UI 是否优雅降级(不卡在 loading、不泄露后端文案)
  3. 公开/私有 × 匿名/owner/admin 组合下访问结果页的行为

### 2. 不重复后端断言
- E2E **不**断言"后端按 user.role + task.visibility 决定 200/401/403"——这是 `require_result_access` 单元/集成测试的职责
- E2E **只**断言"前端**看到**什么"——这是 UI 测试的职责

### 3. 利用现有 fixtures/helpers
- 使用 `auth.loginViaEmail()` / `auth.loginAsAdmin()` 走真实登录流
- 使用 `mockResultPageApi` / `mockWeights` / `mockClusters` 复用结果页 API mock
- 自定义 helpers:
  - `captureResultApiRequests(page, taskId)` — 监控 result/refine/download 请求,用于断言 Authorization 头
  - `mockResultEndpointsStatus(page, taskId, status)` — 批量 mock result 端点返回 401/403
  - `mockTaskDetailWithStatus(page, status)` — mock 任务详情端点返回 401/403

### 4. 与已有 e2e 模式保持一致
- 同 import 风格 (`./support/fixtures`, `./support/fixtures/factories`, `./support/helpers/result-page`)
- 同 mock 模式 (`page.route()` + `route.fulfill()`)
- 同断言风格 (`getByTestId`, `getByText`, `expect.toBeVisible()`)
- 同 test naming 约定 (`[P0]/[P1]` 前缀 + AC 编号)

## 验证状态

| 项目 | 状态 |
|------|------|
| Playwright `--list` 语法检查 | ✅ PASS (15 tests × 3 projects = 45 instances) |
| 完整 e2e 跑通 (chromium) | ✅ **15 passed (16.5s)** — 2026-06-08 实跑 |
| 后端测试 (既有 44) | ✅ 68 passed, 0 failed (per story Completion Notes) |

### 实跑结果 (chromium)
```
$ cd frontend && npx playwright test e2e/results-api-auth.spec.ts --project=chromium

✓  [P0] all result endpoints receive Bearer token after login (2.8s)
✓  [P1] refine POST endpoint receives Bearer token (apiClient direct) (2.8s)
✓  [P1] download button opens URL to correct endpoint (popup navigation) (3.1s)
✓  [P0] anonymous user on private task sees graceful error state (2.8s)
✓  [P1] 401 on refine-list endpoint does not crash the result page (2.6s)
✓  [P0] non-owner user on private task shows error state (2.6s)
✓  [P1] 403 detail message "无权查看此任务结果" does not leak to UI (2.4s)
✓  [P0] owner can access their own private task and all sections render (2.8s)
✓  [P0] admin user can access any private task (2.6s)
✓  [P0] public task accessible by any authenticated user including non-owner (2.7s)
✓  [P0] public task detail endpoint receives Bearer token but returns 200 (2.4s)
✓  [P1] POST /refine on private task as non-owner is rejected with 403 (2.6s)
✓  [P1] GET /refine-list returns 401 to unauthenticated (no-token) request (1.9s)
✓  [P1] expired token results in 401 → user is bounced to error state (2.7s)
✓  [P0] admin sees private task belonging to another user (2.9s)

15 passed (16.5s)
```

### 跑 e2e 命令
```bash
# 终端 1: 启动后端
cd backend && uvicorn main:app --reload --port 8000

# 终端 2: 启动前端
cd frontend && npm run dev

# 终端 3: 跑测试
cd frontend && npx playwright test e2e/results-api-auth.spec.ts --project=chromium
```

## Coverage

- **后端鉴权逻辑**: 10/10 endpoints 覆盖 (由 `test_results_api_auth.py` 完成)
- **后端鉴权场景**: 10/10 scenarios 覆盖 (yaml_only × 2 + public × 2 + private × 4 + 边界 × 2)
- **前端鉴权 UI 行为**:
  - 401 错误态渲染: ✅ 覆盖
  - 403 错误态渲染: ✅ 覆盖
  - 文案防泄露: ✅ 覆盖
  - Authorization 头自动注入: ✅ 覆盖 (results/refine/download 各 1 测试)
  - Owner 访问自己 private 任务: ✅ 覆盖
  - Admin 访问任意 private 任务: ✅ 覆盖
  - Public 任务全员可访问: ✅ 覆盖
  - Token 过期/无效降级: ✅ 覆盖

## 实现过程中的关键发现 & 修复

### Fix 1: Playwright route 优先级
- **问题**: `captureResultApiRequests` (注册 `**/api/tasks/**`) 之后,如果再为同一 URL 注册更具体的 mock (`**/api/tasks/1591/refine`),具体 mock 会**优先匹配**而 capture handler 永远收不到请求
- **修复**: 把 capture + mock 合并到单一 handler,捕获后用 `route.fulfill()` 返回 200

### Fix 2: `page.evaluate(fetch())` 绕过 apiClient 拦截器
- **问题**: 直接在 `page.evaluate` 里调用 `fetch()` **不会**经过 Axios 的 `apiClient`,所以 Authorization 拦截器**不生效**
- **修复**: 用 Vite 动态 import `await import('/src/api/client.js')` 拿到真实 `apiClient` 再调用

### Fix 3: 下载按钮 `target="_blank"` 开新标签
- **问题**: `<a target="_blank">` 触发的新标签请求不经过 `page.route`,需要监听 `context.waitForEvent('page')`
- **修复**: 用 popup 事件捕获新 page,验证其 URL 包含正确 endpoint

### Fix 4: yaml-only 任务对已登录用户返回 200(非 401)
- **问题**: AC2 场景 1-2 "yaml_only_*" → 视为 public → 已登录用户 200,无法测 401
- **修复**: 显式 `page.route('**/refine-list', ...)` mock 为 401,验证 detail 文案

### Fix 5: refine UI 触发实际是 /subcluster
- **发现**: `FloatingPanel.vue` 的 "生成细分" 按钮调用的是 `apiClient.post('/api/tasks/{id}/subcluster', ...)`,**不是** `/refine`
- **影响**: /refine 端点在 story 15.9 范围内但**当前前端无 UI 直接触发**,只能用 `apiClient` 直接调用来测试 Authorization 头
- **结论**: 这不影响 story 15.9(后端鉴权逻辑覆盖),但说明 /refine UI 集成是 P1 follow-up

## Next Steps

1. ~~**运行 E2E 套件**~~ ✅ **已完成 (15/15 passed in 16.5s on chromium)**
2. **CI 集成**: 把 e2e 加入 CI 流程(`test:e2e:chromium` 单浏览器跑,降低 CI 资源消耗)
3. **多浏览器回归**: 跑 `--project=firefox --project=webkit` 验证跨浏览器一致性
4. **P1 follow-up (后端)**: 10 个端点 403 → 404 统一(对齐 `tasks.py:get_task_detail` 模式),需协调 frontend 错误提示
5. **P1 follow-up (前端)**: /refine 端点无 UI 直接触发,后续 story 可加"细化分析"按钮
6. **15-10+ 故事复用**: 后续鉴权相关 story 可直接复用本 spec 的 mock 模式 + 命名约定

---

_Generated by bmad-qa-generate-e2e-tests workflow for story 15.9 (2026-06-08, real-run validated)_
