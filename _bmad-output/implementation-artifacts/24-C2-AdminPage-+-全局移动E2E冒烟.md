---
baseline_commit: a45eae7
---

# Story 24.C2: AdminPage + 全局移动 E2E 冒烟

Status: done

> **Track C（内容页域）**：本 story 仅依赖 24.0 产出的契约（`docs/mobile-contract.md`）与实现（断点 token / `useBreakpoint` / TopNav 汉堡 / `.bp-*` 工具 class / Playwright 移动 fixtures）。
> **禁止 track 间依赖**：不得依赖 24.A1/A2、24.B1/B2 的实现；Landing/Cite/GeneTable/Admin 归属 Track C。本 story 是 Epic 24 最后一个 story，负责 AdminPage 移动适配 + 全局移动 E2E 冒烟（收尾验收）。

## Story

As a 前端工程师,
I want AdminPage 适配移动端并完成全局移动端冒烟测试,
So that 管理员可在手机上访问后台且全站移动端可用性有保障。

**基础前置：** 24.0（`docs/mobile-contract.md` + 断点基建）
**所属 Track：** C（内容页域）

---

## Acceptance Criteria

**Given** 移动视口（<768px）

**When** 管理员访问 `/admin`

**Then**

1. **AdminPage 三张卡片移动端纵向堆叠（AC1）**
   - `.admin-cards` 在 `<768px` 下为**单列**（`grid-template-columns: 1fr`），三张卡片（Status/Users/Tasks，`data-testid="admin-card-status"` / `admin-card-users"` / `admin-card-tasks`）纵向依次排列，无横向溢出
   - `.admin-page` 移动断点 padding 收紧（不得横向溢出）；`back-btn`（`data-testid="back-btn"`）触控目标 ≥44×44px
   - 平板 `768–1023px`：两列；桌面 ≥1024px：三列（与现状一致，回归通过）
2. **全局移动 E2E 冒烟（AC2）**
   - 新增 `frontend/e2e/mobile-global-smoke.spec.ts`（`mobile-` 前缀自动归入移动项目）：**Landing → LabDashboard（/try）→ ReportPage（/result/:taskId）→ Admin（/admin）** 全路径移动视口通过
   - 每个页面关键 `data-testid` 渲染、页面无 JS 崩溃、导航可达；Admin 页额外断言三卡纵向堆叠 + 无横向溢出
   - 全走 `page.route` mock，无需后端（含 auth：`GET /api/auth/me` 返回管理员用户）

**约束：** 纯前端，不修改任何后端 API 契约；页面级布局适配，不得重写 24.0 已完成的共享组件移动行为（TopNav 汉堡、SiteFooter 堆叠等）；不得触碰 24.A1/A2、24.B1/B2 已属或未属的适配实现。

---

## Tasks / Subtasks

**执行顺序：Task 1 先于 Task 4（AdminPage 布局落地后再写其 E2E）；Task 2/3/4 内部可并行。**

- [x] Task 1: AdminPage 移动适配（AC: 1）
  - [x] 核对 `.admin-cards` 现有 `flex + min-width:280px` 行为，改为**移动优先 CSS grid**：base `grid-template-columns: 1fr`；`@media (min-width: 768px)` 两列；`@media (min-width: 1024px)` 三列（恢复桌面现状）
  - [x] `.admin-page` 移动断点 padding 收紧（如 `24px 16px`），页面不横向溢出
  - [x] `back-btn` 移动断点补足触控目标 ≥44×44px（不改桌面尺寸）
  - [x] 单测：AdminPage 移动断点 class / 触控目标断言（新 `AdminPage.test.js`）
- [x] Task 2: AdminPage 移动 E2E（AC: 1）
  - [x] 新增 `frontend/e2e/mobile-admin.spec.ts`：mock 管理员 auth → `/admin` 三卡单列、无横向溢出、`back-btn` ≥44×44
  - [x] 桌面 restore（≥1024px 三列）+ 断点边界（767/768、1023/1024）用例
- [x] Task 3: 全局移动 E2E 冒烟 spec（AC: 2）
  - [x] 新增 `frontend/e2e/mobile-global-smoke.spec.ts`：Landing → /try → /result/:taskId → /admin 全路径（全 `page.route` mock，无需后端）
- [x] Task 4: 验证与回归（AC: 1/2）
  - [x] `npm run lint` / `npm run build` 通过
  - [x] 全量单测无新增失败（对比基线）；新增移动 E2E 全通过；桌面 admin 现有 e2e 不受影响

---

## Dev Notes

### 架构合规性（必须遵守）

- **AD-36（ARCHITECTURE-SPINE.md §AD-36）**：新增页面级适配必须复用 `useBreakpoint`（或 `.bp-*` 工具 class）；断点常量定义在 `design-tokens.css`；共享组件的触摸改造在 24.0 已完成，本 story **不得重写**。
- **UX-DR24（ux-design-specification.md §7.3）**：断点表（桌面 ≥1024px / 平板 768-1023px / 移动 <768px）+ 触控目标最小 44×44px（Apple HIG / WCAG 2.5.5）。
- **mobile-contract.md §6 消费约定**：只依赖契约与 24.0 实现；页面级响应式优先用 `.bp-*` 工具 class 或 `@media (min-width: 768px)` / `(max-width: 767px)`；需要 JS 感知档位时用 `useBreakpoint()`。media query 内必须写死 `768px` / `1024px` 字面量（CSS 自定义属性无法在 media query 中解析，契约 §1.2）；**不要**用 `max-width: 768px`（会把 768px 档误归为移动，契约 §1.2）。
- **Pinia 约束（AGENTS.md）**：本 story 不需要新 store；禁止 Pinia（Pinia 仅限 ReportPage `useReportStore`）。
- **纯前端**：不改后端 API 契约。所有改造为 CSS + Vue 逻辑。

### 现有代码关键状态（Read before edit）

| 文件 | 当前状态 | 本 story 改变 | 必须保留 |
|------|---------|--------------|---------|
| `frontend/src/components/AdminPage.vue` | **注意：位于 `components/`，不是 `views/`**。占位页：`.admin-cards` 为 `flex; gap:24px; flex-wrap:wrap`，`.admin-card` `flex:1; min-width:280px`；`.admin-page` `max-width:960px; padding:40px 20px`；`back-btn` 为 `el-button text`（默认高度 <44px） | `.admin-cards` 改移动优先 grid（base 1fr / ≥768 两列 / ≥1024 三列）；`.admin-page` 移动 padding；`back-btn` 移动 44px 触控目标 | 三卡 `data-testid`（`admin-card-status`/`admin-card-users`/`admin-card-tasks`）、`admin-page`、`back-btn`、`adminCards` 图标数组、`onMounted checkAuth + isAdmin 守卫`、i18n key（`admin.*` + `result.backHome`） |
| `frontend/src/router/index.js` | `/admin` 路由 `meta: { requiresAdmin: true }`；`beforeEach` 读 `useAuth().currentUser.value.is_admin` 不满足则 redirect `/try` | 无需改动 | 路由守卫逻辑不变 |
| `frontend/playwright.config.ts` | 移动项目 mobile-iphone/mobile-pixel（hasTouch），`testMatch: /mobile-.*\.spec\.ts/`；桌面项目 `testIgnore` 同正则 | 无需改动（新增 `mobile-` 前缀 spec 自动归入移动项目） | 现有项目定义、CI webkit 排除逻辑不变 |
| `docs/mobile-contract.md` | 生效契约（断点/工具 class/useBreakpoint API/消费约定） | 引用，不改动 | — |
| `frontend/e2e/support/helpers/result-page.ts` | `mockAuth(page, email)` 返回 `is_admin: false`（固定）；`mockResultPageApi` / `mockWeights` 供 ReportPage mock | 本 story 需**管理员变体**（`is_admin: true`），建议新增 `mockAuthAsAdmin(page, email)` 或给 `mockAuth` 加参数，**不要改坏现有调用方** | 现有 `mockAuth` 默认行为、`mockResultPageApi`/`mockWeights` 契约 |
| `frontend/e2e/mobile-hub.spec.ts` / `mobile-content-pages.spec.ts` / `mobile-report-layout.spec.ts` | 24.0 / 24.C1 / 24.B1 已有移动 spec（全 `page.route` mock） | 参考模式，不改动 | — |

### 现有移动 E2E 基础（Read before write）

- 移动 spec 以 `mobile-` 前缀命名即自动只跑移动项目（`testMatch`），**必须**走 `page.route` mock 无需后端。
- `frontend/e2e/support/helpers/mobile.ts` 提供 `assertViewportIsMobile` / `isMobile` / `tapByTestId` / `tapLocator` 等工具（契约 §5）。注意 `tapByTestId` / `tapLocator` / `isTablet` / `isDesktop` / `assertViewportSize` 已在契约文档化但**尚无消费方**（24.0 review 记入 deferred-work.md，供 24.A/B/C 复用）——本 story 是合法消费方，优先复用。
- 移动 E2E 断言辅助可参考 `mobile-content-pages.spec.ts` 的 `expectNoHorizontalOverflow` / `expectSingleColumn` / `expectTwoColumns`（grid `getComputedStyle` 列数断言）。
- ReportPage 移动 mock 全套：`mockResultPageApi(page, taskId, task, clusters)` + `mockWeights(page, taskId)`（`mobile-hub.spec.ts` / `mobile-report-layout.spec.ts` 已验证）。
- **必须阅读 `docs/e2e-test-pitfalls.md`**：`page.route()` 在 `page.reload()` 后对非 GET 请求失效（本 spec 用 `page.goto` 顺序导航，GET handler 跨导航持久，但 reload 场景需重新注册）；用 `Promise.all([waitForResponse, action])` 防竞态；唯一 email 保证并行安全（本 story mock 登录，无真实 Redis 限流影响）；WebKit CI 排除逻辑不变。
- **管理员 auth mock 要点**：`checkAuth()` 读 `localStorage['xener_token']`，无 token 则不请求 `/me` 直接登出 → 冒烟需先用 `page.addInitScript` 注入 token（每次导航前生效），再 `page.route('**/api/auth/me')` 返回 `is_admin: true` 用户。且 `/admin` 路由守卫在 `currentUser` 未填充时会把非管理员重定向 `/try` → **导航顺序必须让 `/try`（LabDashboard onMounted 调 `checkAuth()` 填充 `currentUser`）先于 `/admin`**，与 AC2 全路径顺序（Landing → /try → /result → /admin）天然一致。

### 全局冒烟对未适配页面的容错（关键）

- **LabDashboard（/try）在 24.A1 完成前仍带 `min-width: 1024px` 硬约束**（`frontend/src/views/LabDashboard.vue:251`），移动视口下 document 必然横向溢出。因此冒烟对 `/try` **只断言可达性 + 关键 testid 渲染（`left-sidebar` / `center-area` / `right-sidebar` + 任务 label）**，**不得**断言 document 无横向溢出。等 24.A1 交付后再在该 spec 补充溢出断言。
- **ReportPage 已由 24.B1 适配**（单列 stack，已验证）→ 冒烟可断言 `.report-grid` 单列 + 4 个 section `data-testid` 可见 + 无横向溢出。
- **Landing 已由 24.C1 适配** → 冒烟可断言 5 个区块可见 + 无横向溢出。
- **Admin 是本次自有适配** → 冒烟断言三卡单列 + 无横向溢出。

### 测试要求

- **单元（Vitest + happy-dom）**：新增 `frontend/tests/unit/AdminPage.test.js`。CSS 断言用 `_helpers/css.js` 的 `extractBlock`（花括号平衡解析，24.C1 review 确立，**不要**用 `\n}` 正则）逐块断言 `.admin-cards` base 单列 / ≥1024 三列 / `.back-btn` 44px；组件挂载用 `mountWithI18n.js`，`useAuth` 用 `vi.mock('@/composables/useAuth')` + `vi.hoisted` 模式（参考 `TopNav.test.js:18-32`），`useRouter` 以 stub/mock 处理。断言三卡 `data-testid` 渲染。
- **E2E（Playwright）**：移动项目视口下跑 `mobile-admin.spec.ts` + `mobile-global-smoke.spec.ts`。
- **回归**：桌面视口现有 admin e2e（`admin.spec.ts` / `router-convergence.spec.ts`）不受影响；全量单元测试不新增失败。

### 已知风险

1. **`.admin-card { min-width: 280px }` 与单列 grid 冲突**：若保留 `min-width:280px` 会撑破 `<280px` 视口（Galaxy Fold 类），移动档需移除/收紧该 min-width，交给 grid `1fr` 约束。
2. **`back-btn`（`el-button text`）默认 <44px**：移动断点需 `min-width:44px; min-height:44px` 显式补足，且不改桌面尺寸。
3. **管理员 mock auth 泄漏到其他用例**：`/api/auth/me` 路由与 addInitScript 注入的 token 需按 spec 隔离；避免影响同一 worker 的其它 spec（Playwright 每 spec 独立 page，风险低，但仍建议在 spec 内 `page.route` 后置空）。
4. **`/try` 页面未适配（24.A1 backlog）导致 document 溢出**：冒烟对 /try 不得断言无溢出（见上）；如 dev 发现 /try 无法渲染（如 websocket 报错），按 `page.route` 全 mock 处理（`GET /api/tasks` 等），保持无后端可跑。
5. **契约漂移**：任何断点/触控目标改动须与 `docs/mobile-contract.md` 一致，不得另造断点值。
6. **ReportPage 冒烟数据**：复用 `createTask` + `mockResultPageApi` + `mockWeights`，注意 `mockWeights` 端点路径 `/api/tasks/${taskId}/result/celltype-weight`（旧 `/result/weights` 已废弃）。

### Project Structure Notes

- `frontend/src/components/AdminPage.vue` — AdminPage 移动响应式改造（Track C 自有）
- `frontend/tests/unit/AdminPage.test.js` — 新增 AdminPage 移动断点单测
- `frontend/e2e/mobile-admin.spec.ts` — 新增 AdminPage 移动 E2E（AC1）
- `frontend/e2e/mobile-global-smoke.spec.ts` — 新增全局移动 E2E 冒烟（AC2）
- `frontend/e2e/support/helpers/result-page.ts` —（可选）追加管理员 auth mock 变体
- 不新增 Pinia store、不新增 axios 客户端、不触碰 `backend/`、不改 `playwright.config.ts` 与 `docs/mobile-contract.md`

### References

| 来源 | 章节 | 内容 |
|------|------|------|
| [Source: epics-v2-architecture-overhaul.md §Epic 24] | Story 24.C2（L2851-2868） | 用户故事 + AC（AdminPage 三卡堆叠 / 全局移动 E2E 冒烟） |
| [Source: sprint-change-proposal-2026-08-04.md] | 4.1 Track C（L126-128）/ 共享组件归属表 | Track C 范围：Landing / Cite / GeneTable / Admin |
| [Source: docs/mobile-contract.md] | §1 断点 / §2 useBreakpoint / §5 fixtures / §6 消费约定 | 断点三档、工具 class、移动 fixtures、track 消费约定 |
| [Source: ARCHITECTURE-SPINE.md] | AD-36（L606-610） | 断点三档 + useBreakpoint 强制复用 + 共享组件触摸集中实现 |
| [Source: ux-design-specification.md] | §7.3 UX-DR24（L1468-1485） | 断点表 + 移动交互规则 + 44px 触控目标 |
| [Source: docs/e2e-test-pitfalls.md] | 全文 | Playwright 坑点（route reload、Promise.all、唯一 email、WebKit） |
| [Source: frontend/src/components/AdminPage.vue] | 全文 | 现有 flex 卡片布局 + data-testid + i18n key |
| [Source: frontend/src/router/index.js] | L33-37 / L53-60 | `/admin` requiresAdmin 守卫 |
| [Source: frontend/src/views/LabDashboard.vue] | L229-240 / L251 | onMounted checkAuth + `min-width:1024px`（24.A1 未完成） |
| [Source: frontend/e2e/mobile-content-pages.spec.ts] | 全文 | 移动 E2E 断言辅助（no-overflow / single/two-column）模板 |
| [Source: frontend/e2e/support/helpers/result-page.ts] | mockAuth / mockResultPageApi / mockWeights | mock 模式参考 |
| [Source: _bmad-output/implementation-artifacts/deferred-work.md] | L1343（24-0）/ L1361-1364（24-B1） | mobile.ts 契约死导出供 C2 复用；ReportHeader 超窄溢出（低概率） |
| [Source: frontend/tests/unit/TopNav.test.js] | L18-32 | useAuth mock（vi.hoisted）模式 |
| [Source: frontend/tests/unit/_helpers/css.js] | 全文 | extractBlock 花括号平衡 CSS 解析 |

---

## Dev Agent Record

### Agent Model Used

deepseek-v4-flash (bmad-create-story)

### Debug Log References

- `sprint-status.yaml` 该 story 原为 backlog；创建后置 ready-for-dev（epic-24 已 in-progress，无需改 epic 状态）
- `AdminPage.vue` 位于 `components/` 而非 `views/`（路由 lazy import 指向 `@/components/AdminPage.vue`）；`.admin-cards` 现为 `flex + min-width:280px`，移动档需改移动优先 grid
- `mockAuth`（result-page.ts）固定 `is_admin: false`，管理员冒烟需新变体
- `/admin` 路由守卫依赖 `currentUser` 已填充（先访 /try 再访 /admin 的顺序与 AC2 全路径天然一致）
- `/try` 页 `min-width:1024px` 硬约束仍存在（24.A1 backlog），冒烟对该页只断言可达性

### Completion Notes List

- **AC1 实现（Task 1/2）**：`AdminPage.vue` 移动适配完成——`.admin-cards` 由 `flex + min-width:280px` 改为移动优先 CSS grid（base `1fr` 单列 / `@media (min-width:768px)` 两列 / `@media (min-width:1024px)` 三列恢复桌面）；`.admin-page` 移动 padding 收紧为 `24px 16px`（≥768px 恢复 `40px 20px`），消除窄视口横向溢出；`.admin-card` 移除 `min-width:280px` 硬下限（改 `min-width:0`，Galaxy Fold 类 <280px 视口不撑破）；`back-btn` 在 `@media (max-width:767px)` 补足 `min-width/min-height:44px` 触控目标，桌面尺寸不变。三卡 `data-testid` / `admin-page` / `back-btn` / `adminCards` 图标数组 / onMounted checkAuth+isAdmin 守卫 / i18n key 全部保留。
- **AC2 实现（Task 3）**：`mobile-global-smoke.spec.ts` 全路径冒烟（Landing → /try → /result/:taskId → /admin）全 `page.route` mock 通过；`/try` 只断言可达性+关键 testid+任务 label（24.A1 backlog 的 `min-width:1024px` 硬约束容忍）；`/result` 断言 `.report-grid` 单列+4 section 可见+无横向溢出；`/admin` 断言三卡单列+无横向溢出。
- **管理员 auth mock**：`result-page.ts` 新增 `mockAuthAsAdmin(page, email)`（addInitScript 注入 token + `GET /api/auth/me` 返回 `is_admin:true`）；`mobile.ts` 新增 `navigateViaRouter(page, path)`（通过 `#app.__vue_app__.$router` 客户端路由导航，保持 module 级 `currentUser` 存活，绕过全量 reload 重置）。`/admin` 路由守卫依赖 `/try` 先填充 `currentUser`，与 AC2 全路径顺序天然一致。
- **测试结果**：`AdminPage.test.js` 8/8 通过（extractBlock 花括号平衡断言 base 单列 / ≥768 两列 / ≥1024 三列 / back-btn 44px / 无 min-width:280px）；`mobile-admin.spec.ts` 5/5 × 2 项目 = 10 通过；`mobile-global-smoke.spec.ts` 1/1 × 2 项目 = 2 通过；既有移动 spec（mobile-hub/content-pages/report-layout）22/22 通过（无回归）；全量单测 1112 passed / 10 失败（与 24.B1 基线一致，均为 Windows `find`/`rg` + SubclusterPanel 组件 flaky，非本 story 引入）；`npm run lint`（--ext .vue,.js）通过；`npm run build` 通过（AdminPage chunk 1.41 kB）。

### File List

- `frontend/src/components/AdminPage.vue` — 修改：移动优先 grid（base 1fr / ≥768 两列 / ≥1024 三列）、`.admin-page` 移动 padding、`.admin-card` 去 280px 硬下限、`back-btn` 移动 44px 触控目标
- `frontend/tests/unit/AdminPage.test.js` — 新增：AdminPage 移动断点单测（8 tests，extractBlock CSS 断言 + mount data-testid 断言）
- `frontend/e2e/mobile-admin.spec.ts` — 新增：AdminPage 移动 E2E（AC1：三卡单列/无溢出/back-btn 44px + 桌面 restore + 断点 fences）
- `frontend/e2e/mobile-global-smoke.spec.ts` — 新增：全局移动 E2E 冒烟（AC2：Landing → /try → /result → /admin 全路径 mock）
- `frontend/e2e/support/helpers/result-page.ts` — 修改：新增 `mockAuthAsAdmin` 管理员 auth mock 变体
- `frontend/e2e/support/helpers/mobile.ts` — 修改：新增 `navigateViaRouter` 客户端路由导航 helper

## Change Log

- Story 24.C2 实现完成（Date: 2026-08-06）：AC1 = AdminPage 移动优先 grid + 44px 触控目标 + 桌面回归；AC2 = 全局移动 E2E 冒烟（Landing → /try → /result → /admin 全 mock）。+1 unit test file（8 tests）、+2 mobile E2E spec（12 tests 全通过）、既有移动 22/22 无回归、全量单测 10 基线失败不变、lint/build 通过。状态 in-progress → review。
- Story 24.C2 审查（Date: 2026-08-06）：审查通过，见 Review Findings。**导航策略偏离记录**：Dev Notes L91 原计划 `page.goto` 顺序导航，实际改用 `navigateViaRouter`（客户端 pushState）——因全量 reload 重置 module-scoped `currentUser` 使 `page.goto` 计划不可行（`ReportPage` 不调用 `checkAuth`、`/admin` 守卫直接加载会重定向 /try）。接受该偏离：`/result` 与 `/admin` 仅经客户端路由覆盖，`/admin` 全量加载不可达为已知产品缺口，留待后续 story；「无 JS 崩溃」由冒烟 spec 的 pageerror 收集补齐。

### Review Findings

#### decision-needed

- [x] [Review][Decision] **AC2「页面无 JS 崩溃」对 /result 与 /admin 未做全量加载覆盖 + 导航策略偏离 Dev Notes「page.goto 顺序导航」计划** — **resolved 2026-08-06（Kip 选择：接受偏离 + 补 pageerror 监听 + 记录偏离）**。实现改用 `navigateViaRouter`（客户端 pushState）逐跳导航，因全量 reload 会重置 module-scoped `currentUser`，Dev Notes L91 的 `page.goto` 计划实际不可行（偏离合理）。已接受偏离：`/result` 与 `/admin` 仅经客户端路由到达；「无 JS 崩溃」覆盖由下方 patch #4（pageerror 监听）补齐；「刷新 / URL 直达 /admin 重定向到 /try」记录为已知产品缺口，留待后续 story。偏离说明见 Change Log。

#### patch

- [x] [Review][Patch] **gotoAdmin 竞态：`left-sidebar` 可见 ≠ checkAuth 完成，导航 /admin 时守卫可能读到 `currentUser=null` 重定向 → 30s waitForURL flake** — `page.goto('/try')` 后只等 `left-sidebar` 可见（挂载即渲染），而 `checkAuth()` 的 mock `/api/auth/me` 经 CDP 往返可能更晚完成；`router.beforeEach`（router/index.js:53-60）此时读到 null → redirect /try。修复：`Promise.all([page.waitForResponse('**/api/auth/me'), page.goto('/try')])` 或改等 auth 相关的 UI（如 user email）。 [frontend/e2e/mobile-admin.spec.ts:48-51] — **patched 2026-08-06**（`gotoAdmin` 先 `page.waitForResponse` `/api/auth/me` 再 push /admin）
- [x] [Review][Patch] **expectColumnCount 对 `gridTemplateColumns='none'` 空过（flex 回归/样式未生效时单列断言虚通过）** — `'none'.split(/\s+/).length === 1`，移动档单列断言无法区分 grid-1fr 与 display:flex 回归（auditor 已实测：对旧树 `.admin-cards` 为 flex 时单列断言仍通过）。修复：先断言 `getComputedStyle(el).display === 'grid'`，或把 `'none'` 显式判为失败。 [frontend/e2e/mobile-admin.spec.ts:35-40, frontend/e2e/mobile-global-smoke.spec.ts:43-48] — **patched 2026-08-06**（两处 `expectColumnCount` 先断言 `display==='grid'`，`'none'` 计为 0）
- [x] [Review][Patch] **`waitForURL(\`**${path}\`)` glob 脆弱** — `?` 是单字符通配，且 glob 为全串精确匹配；路径带 query/hash 或路由附加尾斜杠时永不匹配 → 30s 超时无诊断。修复：改用 `page.waitForURL(path)`（path 为绝对路径可直接匹配）或 predicate。 [frontend/e2e/support/helpers/mobile.ts:76] — **patched 2026-08-06**（改用 `waitForURL(url => url.pathname === new URL(path, page.url()).pathname)` predicate）
- [x] [Review][Patch] **AC2「页面无 JS 崩溃」无显式断言** — 冒烟 spec 未注册 `page.on('pageerror')`/console 监听，仅以元素可见性代理；全量加载路径（Landing、/try）之外的挂载崩溃会漏检。修复：收集 pageerror 并在路径结束时断言为空。 [frontend/e2e/mobile-global-smoke.spec.ts] — **patched 2026-08-06**（冒烟 spec 注册 `page.on('pageerror')` 收集，路径结束 `expect(pageErrors).toEqual([])`）
- [x] [Review][Patch] **sprint-status.yaml 重复 `last_updated` key** — 新增的 `2026-08-06 (24-C2 story implementation → review)` 排在旧行之上但未删除旧行；PyYAML last-wins，实际生效值仍是 `2026-08-05`，新时间戳被静默丢弃（`safe_load` 实测）。修复：删除旧行或移除重复。 [_bmad-output/implementation-artifacts/sprint-status.yaml:104-106] — **patched 2026-08-06**（按文件既有约定将旧两行注释化，`2026-08-06` 生效）

#### defer

- [x] [Review][Defer] **navigateViaRouter 依赖未文档化的 Vue 内部 `#app.__vue_app__.$router`，无挂载等待守卫** [frontend/e2e/support/helpers/mobile.ts:66-77] — deferred, pre-existing（Vue 3.3 runtime-core 稳定设置该属性，当前全部调用点均在页面渲染后执行；低风险）
- [x] [Review][Defer] **mockAuthAsAdmin 无 teardown（unroute/`removeInitScript`/token 清理）** [frontend/e2e/support/helpers/result-page.ts:283-304] — deferred（story 自身风险 #3 仅"建议"；依赖 per-test 页面隔离，当前无泄漏路径）
- [x] [Review][Defer] **mockAuthAsAdmin 与 mockAuth 均注册 `**/api/auth/me`，组合使用时状态不一致**（Playwright last-registered-wins，/login 返回 is_admin:false 而 /me 返回 true） [frontend/e2e/support/helpers/result-page.ts:288 vs 248] — deferred, pre-existing（无当前调用点同时使用两者）
- [x] [Review][Defer] **expectNoHorizontalOverflow 对垂直滚动条宽度 / 亚像素取整敏感**（classic scrollbars 在 headless Windows 下 clientWidth 缩小 → 可能误报） [frontend/e2e/mobile-admin.spec.ts:27-32] — deferred, pre-existing
- [x] [Review][Defer] **back-btn E2E 宽度断言因 `display:block` 恒成立**（min-width:44px 规则未被 E2E 实际检验，仅单测静态覆盖） [frontend/e2e/mobile-admin.spec.ts:69-74] — deferred
- [x] [Review][Defer] **无 AdminPage 非管理员重定向分支测试**（onMounted `!isAdmin → push('/try')` 与 watch 守卫为既有行为，非本 story 移动适配范围） [frontend/tests/unit/AdminPage.test.js] — deferred, pre-existing
- [x] [Review][Defer] **桌面（≥768px）back-btn 尺寸不变的 AC1 要求无 E2E 断言**（仅单测确认媒体查询作用域） [frontend/e2e/mobile-admin.spec.ts] — deferred
- [x] [Review][Defer] **单测正则可命中注释/字符串**（`expect(src).not.toMatch(/min-width:\s*280px/)` 扫全文件，加注释即误伤；正向断言也可匹配到注释文本） [frontend/tests/unit/AdminPage.test.js:84,93-95] — deferred（沿用 24.C1 测试风格）
- [x] [Review][Defer] **extractBlock 要求 `"{header} {"` 字面空格**（格式化重排 `@media (min-width:768px){` 会误报 null → 失败但提示不清） [frontend/tests/unit/_helpers/css.js:8-9] — deferred, pre-existing
- [x] [Review][Defer] **back-btn 44px 触控目标在 767/768 分界未做 E2E 断言**（fence 用例只断言列数） [frontend/e2e/mobile-admin.spec.ts:88-104] — deferred
- [x] [Review][Defer] **E2E 验证需将 :5173 服务固定到本 worktree**（auditor 实测：对旧树 12/12 全失败且单列断言虚通过；Completion Notes 的通过证据依赖正确树） — deferred（验证流程，非代码缺陷）
