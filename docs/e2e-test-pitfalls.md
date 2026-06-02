# E2E 测试常见坑点与约定

> 基于 Epic 13 实际修复经验整理（2026-05-26）。
> 原始回顾文档：`_bmad-output/implementation-artifacts/epic-13-retro-supplement-2026-05-26.md`

---

## 1. API Client 约定

**问题：** `auth.js` 使用裸 `axios` 发送请求，导致 `getMe()` 和 `logout()` 不带 Bearer token。
页面 `reload()` 后 `checkAuth()` 调用 `getMe()` → 后端返回 401 → token 被清除 → 用户永久掉线。

**根因：** `tasks.js` 有 `apiClient`（axios 实例 + 请求拦截器自动注入 token），但 `auth.js` 重新 `import axios from 'axios'` 自建请求。

**规则：**
- 所有前端 API 模块**必须**使用共享的 `apiClient` 实例（定义在 `src/api/tasks.js`）
- 禁止直接 `import axios from 'axios'` 创建独立请求
- ESLint `no-restricted-imports` 规则已配置检查此问题

**例外：** E2E 测试文件（`frontend/e2e/`）可以直接使用 Playwright 的 `page.request`，
不受此限制。

**参考文件：**
- `frontend/src/api/auth.js` → 当前使用裸 axios（TODO: 迁移到 apiClient）
- `frontend/src/api/tasks.js` → `apiClient` 定义（含 token 拦截器）

---

## 2. Playwright `page.route()` 在 reload 后失效

**问题：** `page.route()` 注册的路由处理器在 `page.reload()` 后对 **非 GET 请求**
（PATCH、POST、DELETE）会失效。GET 请求不受影响。

**表现：** `waitForResponse('**/api/tasks/*/visibility')` 永久超时，
因为 PATCH 请求绕过了看似仍在生效的 route handler。

**原因：** Playwright 内部对非 GET 请求的 route 处理在页面导航后存在竞态——
local CDP 层面的响应可能在 JS 监听器注册之前就已经返回。

**修复模式：**

```typescript
// ❌ 错误：route 在 reload 后失效
await page.route('**/api/tasks/*/visibility', handler)
await page.reload()
await page.waitForResponse('**/api/tasks/*/visibility') // 超时！

// ✅ 正确：reload 后重新注册，并先等待响应再触发 reload
await page.unroute('**/api/tasks/*/visibility')
await page.route('**/api/tasks/*/visibility', handler)
await Promise.all([
  page.waitForResponse('**/api/tasks/*/visibility'),
  page.reload(),
])
await page.getByTestId('user-email').waitFor({ state: 'visible' })

// ✅ 正确：使用 Promise.all 确保监听器在 click 前注册
await Promise.all([
  page.waitForResponse('**/api/tasks/*/visibility'),
  page.getByTestId('visibility-switch').click(),
])
```

**注意：** `page.goto('/')` 不存在此问题。但 `page.reload()` 会触发非 GET 请求的路由失效——这是 `page.reload()` 的固有限制，并非 bfcache 问题。选用哪种方式取决于场景：如果需要绕过 bfcache 且无路由 mock，用 `page.reload()`；如果对非 GET 请求有路由 mock，必须在 reload 后重新注册。

---

## 3. Promise.all 与 waitForResponse 的注册时机

**问题：** 当 route handler 在本地 CDP 层面瞬间 fulfill 响应时，
`waitForResponse` 必须在触发动作**之前**注册。

```typescript
// ❌ 错误：响应可能在监听器注册前就已到达
await page.getByTestId('visibility-switch').click()
await page.waitForResponse('**/api/tasks/*/visibility')

// ✅ 正确：先注册监听器，再触发动作
await Promise.all([
  page.waitForResponse('**/api/tasks/*/visibility'),
  page.getByTestId('visibility-switch').click(),
])
```

**原因：** Playwright 测试与浏览器在同一进程（CDP），mock route handler
的 fulfill 是同步的——click → route handler → response 可以在同一微任务中完成。
`Promise.all` 保证两个 microtask 同时注册。

---

## 4. WebKit 网络层丢包

**问题：** 在并行测试负载（3 workers）下，WebKit 偶发丢失 localhost 的 HTTP 响应。
请求实际到达后端（验证码被消费），但响应未回到前端。

**关键约束：** 后端 `verify_code()` 使用 Redis `GETDEL`（原子 get-and-delete），
验证码即使登录失败也被消耗。重试不能只重发请求——**必须重新获取验证码**。

**修复模式：**

```typescript
// auth.ts — loginViaEmail 重试循环
for (let attempt = 0; attempt < 3; attempt++) {
  if (attempt > 0) {
    // 重新发送验证码（前一次被 GETDEL 消费了）
    await page.getByTestId('send-code-btn').click()
    await page.waitForResponse('**/api/auth/send-code')
  }
  try {
    await Promise.all([
      page.waitForResponse('**/api/auth/login', { timeout: 15_000 }),
      page.getByTestId('login-btn').click(),
    ])
  } catch {
    if (attempt === 2) throw new Error('Login request timed out')
    continue
  }
  if (await page.getByTestId('user-email').isVisible())
    return this._extractToken()
}
```

**最终策略（2026-06-02）：** 采用选项 B — WebKit 仅在本地运行，CI 中移除（选项 A）。

**决策理由：**
- WebKit 在并行负载下的丢包问题根因难以短期解决（Playwright 层面无法修复）
- CI 稳定性优先于 WebKit 覆盖率
- 本地开发者仍可验证 WebKit/Safari 行为

**风险说明（AC2）：** WebKit 在 CI 并行测试负载下偶发 localhost HTTP 响应丢失（请求已到达后端，但响应未回到前端）。此为 WebKit 网络层问题，Playwright 层面无法修复，已通过 `loginViaEmail` 重试循环缓解（见 §3）。CI 中移除 WebKit 可消除此稳定性风险。

**实现：** `playwright.config.ts` 中 WebKit 项目通过 `process.env.CI` 环境变量控制，
`.github/workflows/test.yml` 已设置 `CI: "true"`，CI 环境下不包含 WebKit 项目。

---

## 5. bfcache 与页面导航

**问题：** Firefox 和 WebKit 的 bfcache（back-forward cache）在 `page.goto('/')`
回到同一 URL 时会恢复旧页面状态，导致 mock 数据不刷新。

**修复模式：** 使用 `page.reload()` 替代 `page.goto('/')` 来绕过 bfcache：

```typescript
// ❌ 可能从 bfcache 恢复旧状态
await page.goto('/')

// ✅ 绕过 bfcache
await page.reload()
```

**例外：** 如果测试使用了 `Promise.all([waitForResponse, action])` 模式（如 `loginViaEmail`），
响应监听器在导航开始前就已注册，bfcache 问题会被该模式隐式规避。此时 `page.goto('/')` 可以安全使用。
查看 `frontend/e2e/support/helpers/auth.ts` 中的 `loginViaEmail` 实现作为参考。

---

## 6. 测试间隔离

**问题：** Playwright 并行 worker 共享 Redis 验证码限流（同一 email 60s 内只能发一次），
导致并行测试互相阻塞。

**规则：**
- 每个测试必须使用**唯一邮箱**（如 `e2e-${testName}-${suffix}@xener.dev`）
- `beforeEach` 中不宜做登录——登录放入每个测试独立执行
- 管理员测试（必须匹配配置的管理员邮箱）使用 `describe.serial` 串行化

```typescript
// ✅ 唯一邮箱
await auth.loginViaEmail('e2e-visibility-2@xener.dev')

// ✅ 管理员测试串行
test.describe.serial('Admin', () => { ... })
```

---

## 7. DEV_MODE 加速开发

项目支持 `DEV_MODE=true`（`.env` 中配置），开启后：
- 不发送真实 SMTP 邮件（仅日志记录）
- 验证码固定为 `000000`
- 跳过所有 IP 并发限制

E2E 测试在本地运行时可以利用 DEV_MODE 减少测试等待时间。
DEV_MODE 下验证码固定为 `000000`，但测试代码应使用通用的多次输入模式（如 `fill('0')` 循环6次），而非硬编码字符串比较。

**参考文件：**
- `backend/core/config.py` — `settings.dev_mode` 字段定义
- `backend/middleware/rate_limit.py` — 限流跳过逻辑
- `backend/services/user_service.py` — 验证码固定逻辑
- `backend/services/email_service.py` — SMTP 跳过逻辑
- `backend/tests/test_dev_mode.py` — 237 行全面测试

---

## 8. CI/CD Pipeline 验证

**当前状态：** GitHub Actions workflow 已由 TEA 生成（`.github/workflows/test.yml`，278 行），
k6 性能测试脚本已添加（`backend/tests/nfr/performance.k6.js`），**但未实际运行验证**。

**未来启动时需要确认：**
1. GitHub Secrets 配置（参考 `docs/ci-secrets-checklist.md`）
2. Runner 环境是否满足依赖（PostgreSQL、Redis、Xener 算法环境）
3. 测试并行度与资源限制匹配
4. WebKit 浏览器是否在 CI runner 中可用

**参考文件：**
- `.github/workflows/test.yml`
- `docs/ci.md`
- `docs/ci-secrets-checklist.md`
- `scripts/ci-local.sh`
