---
baseline_commit: ee931ae
---

# Story 24.0: Hub 移动端公共支撑（断点token + useBreakpoint + TopNav汉堡 + Umap触摸 + Playwright移动fixtures）

Status: done

> **Hub Story（Epic 24 前置，不并行）**：本 story 是 Epic 24 的唯一前置依赖。
> 产出 A/B/C 三 track 按契约实现的公共支撑层；三个 track **禁止相互依赖**，仅依赖本 story 契约。

## Story

As a 前端架构师,
I want 建立移动端公共支撑层，让 A/B/C track 可按契约独立实现,
So that 三个 track 无需等待彼此即可并行开发。

**并行解耦点：** 本 story 产出断点 token / `useBreakpoint` / TopNav 汉堡 / UmapCanvas 触摸基础 / Playwright 移动 fixtures。后续 track 按契约实现，**禁止 track 间互相依赖**。

---

## Acceptance Criteria

**Given** 当前前端为桌面专用（`min-width: 1024px` 硬约束、无移动断点、UMAP tooltip 仅 `mousemove`）

**When** 完成 24.0 hub

**Then**

1. **断点 token（AC1）**
   - `frontend/src/assets/design-tokens.css` 的 `:root` 定义断点变量：`--bp-desktop: 1024px`、`--bp-tablet: 768px`
   - 新增 `frontend/src/composables/useBreakpoint.js` composable **模块级 `ref()` 单例**（非 Pinia），暴露 `isDesktop` / `isTablet` / `isMobile` 三个响应式布尔值 + `current`（`'mobile' | 'tablet' | 'desktop'`）
   - 断点阈值严格对齐 AD-36 / UX-DR24：桌面 `>1024px`、平板 `768-1024px`、移动 `<768px`
2. **TopNav / SiteFooter / LoginModal（AC2）**
   - `TopNav.vue`：移动断点（`<768px`）下导航链接收敛为**汉堡菜单**，可展开/收起；汉堡按钮触控目标 `≥44×44px`；带 `aria-expanded` / `aria-label`
   - `SiteFooter.vue`：移动断点下堆叠（`foot-main` / `foot-meta` 纵向排列）
   - `LoginModal.vue`：移动断点下模态框适配（宽度收窄、按钮/输入框触控目标 `≥44×44px`、不横向溢出）
   - 桌面视口（`>1024px`）表现与现状完全一致
3. **UmapCanvas 触摸基础（AC3）**
   - **tap 显示/隐藏 tooltip**：单指 tap 数据点显示 tooltip，tap 空白区域隐藏（替代 hover 交互；桌面 hover 行为保留）
   - **双指 pinch 缩放**：d3 zoom 多指触摸支持可用（需 `touch-action: none` 于 canvas）
   - **图例 touch 拖拽**：沿用现有 touch 基础（`onLegendDragStart` / `document.touchmove`），不得破坏
   - **触控目标 `≥44×44px`**：图例行、可点元素命中区域不小于 44px
   - 保留现有：图例 click 高亮 toggle、拖拽后 `suppressClick`、dblclick 重置视图、tooltip 挂载 `<body>` 不被裁剪
4. **Playwright 移动 fixtures（AC4）**
   - `playwright.config.ts` 新增移动视口项目（iPhone / Pixel 模拟，`hasTouch: true`）
   - 新增 `frontend/e2e/support/helpers/mobile.ts`：touch 断言工具（tap 辅助、`isMobile` 判定、视口尺寸断言）
   - 新增 `frontend/e2e/mobile-hub.spec.ts`：汉堡展开/收起、UmapCanvas tap tooltip、断点响应冒烟
5. **契约文档产出（AC5）**
   - 产出契约文档（建议 `docs/mobile-contract.md`）：**断点 class 命名规范** / **useBreakpoint API** / **UmapCanvas tap 行为**
   - 契约必须与实现完全一致（供 24.A1/A2、24.B1/B2、24.C1/C2 引用）

**约束：** 纯前端，不修改任何后端 API 契约。

---

## Tasks / Subtasks

**执行顺序：Task 1 必须先于 Task 5（断点 token 是 useBreakpoint 的实现基础）；其余任务可并行。**

- [x] Task 1: 断点 token（AC: 1）
  - [x] 在 `design-tokens.css` `:root` 追加 `--bp-desktop: 1024px`、`--bp-tablet: 768px`（放 Token 区）
  - [x] 追加断点工具 class 到 `design-tokens.css`（供各 track 复用，命名见 AC5 契约）
  - [x] 单元测试：静态断言 token 存在
- [x] Task 2: useBreakpoint composable（AC: 1）
  - [x] 创建 `frontend/src/composables/useBreakpoint.js`
  - [x] 模块级 `ref()` 单例 + `window.matchMedia` 监听（`min-width: 768px` / `min-width: 1024px` 两路查询组合出三态）
  - [x] 处理 SSR/测试环境 `matchMedia` 缺失（降级为桌面）
  - [x] 单元测试：模拟 `matchMedia`，断言 `isMobile`/`isTablet`/`isDesktop` 三态与 `current` 值
- [x] Task 3: TopNav 汉堡菜单 + SiteFooter/LoginModal 移动适配（AC: 2）
  - [x] `TopNav.vue` 模板新增汉堡按钮（仅移动断点显示）+ 展开/收起状态 + `aria-expanded`
  - [x] `TopNav.vue` 移动断点下拉菜单样式；触控目标 `≥44×44px`
  - [x] `SiteFooter.vue` 移动断点堆叠样式
  - [x] `LoginModal.vue` 移动断点适配 + 触控目标
  - [x] 单元测试：TopNav 汉堡 toggle、SiteFooter/LoginModal 断点 class
- [x] Task 4: UmapCanvas 触摸基础（AC: 3）
  - [x] canvas 增加 `touch-action: none`，验证 d3 zoom pinch 可用
  - [x] 新增 tap tooltip 处理（`ontouchstart` 或 `pointerup` 分支），复用 `quadtree.find` + `createNodeTooltip`；tap 空白区隐藏
  - [x] 与现有 legend touch 拖拽（`onLegendDragStart`）不冲突
  - [x] 图例行触控命中区 `≥44px`
  - [x] 单元测试：tap 显示/隐藏 tooltip、pinch 不回归 legend drag
- [x] Task 5: Playwright 移动 fixtures + hub 冒烟（AC: 4）
  - [x] `playwright.config.ts` 新增移动项目（如 `devices['iPhone 13']`、`devices['Pixel 7']`，`hasTouch: true`）
  - [x] 创建 `frontend/e2e/support/helpers/mobile.ts`
  - [x] 创建 `frontend/e2e/mobile-hub.spec.ts`（参照 `report-page.spec.ts` 的 `page.route` mock 模式）
- [x] Task 6: 契约文档（AC: 5）
  - [x] 创建 `docs/mobile-contract.md`：断点 class 命名 / useBreakpoint API / UmapCanvas tap 行为
  - [x] 与实现逐项核对（防契约漂移）

---

## Dev Notes

### 架构合规性（必须遵守）

- **AD-36（ARCHITECTURE-SPINE.md §AD-36）**：断点常量定义在 `design-tokens.css`；新增页面级适配必须复用 `useBreakpoint`；共享组件的触摸改造在 Epic 24.0 hub 中一次性完成。
- **UX-DR24（ux-design-specification.md §7.3）**：断点表（桌面 >1024px / 平板 768-1024px / 移动 <768px）+ 移动交互规则 + 触控目标最小 44×44px（Apple HIG / WCAG 2.5.5）。
- **PRD §5.1 / §5.3**：移动端 `<768px` 三栏→单栏堆叠、2×2 网格→单列、CurtainDrawer 收起为窄条（Track B 实施，本 story 不实现）。
- **Pinia 约束（AGENTS.md + project-context.md）**：`useBreakpoint` **必须**是模块级 `ref()` 单例 composable（同 `useAuth.js` 模式），**禁止**使用 Pinia（Pinia 仅限 ReportPage `useReportStore`）。
- **纯前端**：不改后端 API 契约。所有交互改造为 CSS + Vue 逻辑。

### 现有代码关键状态（Read before edit）

| 文件 | 当前状态 | 本 story 改变 | 必须保留 |
|------|---------|--------------|---------|
| `design-tokens.css` | `:root` 全量 token；无断点变量 | 追加 `--bp-desktop`/`--bp-tablet` + 工具 class | 现有颜色/字号/间距 token 不动；零硬编码原则 |
| `TopNav.vue:213` | `@media (max-width: 768px)` 隐藏 `.nav-links`（无汉堡） | 新增汉堡按钮 + 展开/收起下拉 | 桌面 grid 布局、`data-testid`（`nav-home` 等）、登录/登出区 |
| `SiteFooter.vue` | `@media (max-width: 1024px)` 仅缩 padding | 移动断点堆叠 | `data-testid="site-footer"`、`top-btn`、品牌区 |
| `LoginModal.vue:477` | 已有一处 `height: 44px` | 移动断点宽度/触控目标全面适配 | 验证码/登录逻辑、`data-testid` |
| `UmapCanvas.vue` | legend 已有 touch 拖拽（`onLegendDragStart`，L366-409）；`onmousemove` hover tooltip（L557）；d3 zoom（L488-517） | tap tooltip + pinch 确认 + 触控目标 | 图例 click 高亮、`suppressClick`、dblclick reset、tooltip 挂 `<body>`（`createNodeTooltip`） |
| `playwright.config.ts` | 项目：chromium/firefox/webkit(本地)，均桌面 | 追加移动项目 | 现有项目不删（回归），CI 排除 webkit 逻辑不变 |
| `frontend/e2e/` | `support/fixtures` + `support/helpers`（auth/api-client/result-page）+ 多 spec | 新增 `helpers/mobile.ts` + `mobile-hub.spec.ts` | 现有 fixtures 契约不变 |

### UmapCanvas 触摸改造要点（防回归）

- **复用现有基础**：`getCanvasPoint()` 已处理 `touches/changedTouches`（L348-354）；`onLegendDragStart` 已绑定 `canvas.ontouchstart`（L566）。tap tooltip **不得替换**这个 handler——应在其中加分支：`onLegendDragStart` 判断命中 legend 才进入拖拽；未命中 legend 的 touchstart 才走 tap tooltip 逻辑。
- **d3 zoom 与触摸**：`zoom()` 默认监听 `touchstart/touchmove/touchend`，多指 pinch 由 d3 内部处理。确保 canvas 有 `touch-action: none`（否则浏览器手势抢先）。`.filter()`（L493-500）已阻止 legend 起点的手势，保留。
- **`suppressClick` 语义**：拖拽/平移后接随的 click 会被吞（L510-512），tap tooltip 若走 click 路径需与 `suppressClick` 配合，避免拖拽后误弹 tooltip。
- **tooltip 控制器**：`createNodeTooltip()` 返回 `{ show(event, html), move(event), hide() }`，tap 时用 `show` 定位到触摸点坐标。
- **触控目标 44px**：图例行命中区（`legendItems` 的 `w/h`）在移动断点下应扩展最小点击区域，但视觉保持现有宽度。

### 测试要求

- **单元（Vitest + happy-dom）**：`frontend/tests/unit/useBreakpoint.test.js`（mock `window.matchMedia`）；TopNav 汉堡 toggle；UmapCanvas tap tooltip。参考现有测试模式（`@vue/test-utils`、`mountWithI18n.js`，30s 超时）。
- **E2E（Playwright）**：移动项目视口下跑 `mobile-hub.spec.ts`。**必须阅读 `docs/e2e-test-pitfalls.md`**：
  - `page.route()` 在 `reload()` 后对非 GET 请求失效 → reload 后重新注册
  - 用 `Promise.all([waitForResponse, action])` 避免竞态
  - 唯一 email 保证并行安全（本 hub 多为无登录页面，受影响小）
  - WebKit 排除逻辑（`process.env.CI`）不变
- **回归**：桌面视口（`>1024px`）现有 500+ 单元测试 + 现有 e2e 不受影响；TopNav 的 `nav-home`/`nav-try` 等 `data-testid` 桌面仍可见。

### 已知风险

1. **`matchMedia` 在 happy-dom 缺省**：`useBreakpoint` 需兜底（未定义时 `isDesktop = true`），否则单测崩。
2. **tap 与 click 双触发**：移动端 tap 可能同时触发 `touchstart` + `click`，需防 tooltip 闪开/闪关（可用时间戳/`suppressClick` 防护）。
3. **`touch-action: none` 影响桌面滚轮**：仅作用于 canvas 元素，不全局应用；验证桌面滚轮缩放（wheel）仍正常。
4. **Pinia 误用**：`useBreakpoint` 若被实现成 Pinia store 会违反 AGENTS.md 硬约束 → 必须 `ref()` 单例。
5. **契约漂移**：`docs/mobile-contract.md` 与实现不一致会导致 A/B/C track 误用 → Task 6 必须逐项核对。

### Project Structure Notes

- `frontend/src/composables/` — 新增 `useBreakpoint.js`（与 `useAuth.js` 并列，模块级 `ref()` 单例模式）
- `frontend/e2e/support/helpers/` — 新增 `mobile.ts`（与 `auth.ts` / `result-page.ts` 并列）
- `docs/` — 新增 `mobile-contract.md`
- 不新增 Pinia store、不新增 axios 客户端、不触碰 `backend/`

### References

| 来源 | 章节 | 内容 |
|------|------|------|
| [Source: epics-v2-architecture-overhaul.md §Epic 24] | Story 24.0（L2730-2749） | 用户故事 + 完整 AC（断点 token / useBreakpoint / TopNav 汉堡 / Umap 触摸 / Playwright fixtures / 契约文档） |
| [Source: ARCHITECTURE-SPINE.md] | AD-36（L606-610） | 断点三档 + 共享组件触摸集中实现 + useBreakpoint 强制复用 |
| [Source: ux-design-specification.md] | §7.3 UX-DR24（L1468-1485） | 断点表 + 移动交互规则 + 44px 触控目标 |
| [Source: prd.md] | §5.1（L795）/ §5.3（L881） | 移动端三栏→单栏、2×2→单列、CurtainDrawer 收起（track B 实施） |
| [Source: sprint-change-proposal-2026-08-04.md] | 4.1 提案 1（L84-142） | Epic 24 hub + track 划分 + 共享组件归属表 |
| [Source: AGENTS.md] | Critical Constraints | Pinia 仅限 ReportPage；无裸 axios；composable 单例模式 |
| [Source: project-context.md] | 已知问题 | Pinia 约束（L288）；`useAuth.js` 单例模式参考 |
| [Source: docs/e2e-test-pitfalls.md] | 全文 | Playwright 坑点（route reload、Promise.all、唯一 email、WebKit） |
| [Source: frontend/src/components/result/UmapCanvas.vue] | L347-596 | 触摸/zoom/tooltip 现有实现 |
| [Source: frontend/playwright.config.ts] | 全文 | 现有项目定义 + `devices` 导入 |

---

## Dev Agent Record

### Agent Model Used

deepseek-v4-flash (bmad-create-story) → deepseek-v4-flash (bmad-dev-story, 实现)

### Debug Log References

- `playwright.config.ts` 目前仅有桌面项目；移动项目需追加，`devices['iPhone 13']` / `devices['Pixel 7']` 均带 `hasTouch: true`
- `TopNav.vue:213` 已有 `@media (max-width: 768px)` 隐藏 nav-links 雏形（无汉堡），改造范围明确
- `UmapCanvas.vue` legend touch 拖拽已存在（`onLegendDragStart` L398-409），tap tooltip 需复用而非重写
- 当前分支 `dev`，工作树干净
- **实现期间排查**：桌面项目若不加 `testIgnore` 会误跑 mobile-hub.spec（首次配置发现）；全量单测在 `--maxWorkers=4` 下稳定，高并行会偶发 mount 超时（环境资源问题，非本 story 引入）

### Completion Notes List

- 本 story 是 Epic 24 唯一前置（hub），产出契约供 24.A1/A2 + 24.B1/B2 + 24.C1/C2 并行消费
- 纯前端 CSS + 交互改造，零后端变更
- **AC1**：`design-tokens.css` `:root` 追加 `--bp-tablet: 768px` / `--bp-desktop: 1024px` + 6 个 `.bp-*` 可见性工具 class；`useBreakpoint.js` 模块级 `ref()` 单例（两路 matchMedia 组合三态，缺失时降级桌面），经 `breakpoint-tokens.test.js`(7) + `useBreakpoint.test.js`(11) 守护
- **AC2**：TopNav 汉堡（`data-testid="nav-hamburger"`，44×44px，aria-expanded/aria-label，`@media (max-width: 767px)` 下拉），点击链接自动收起；SiteFooter foot-main/foot-meta 移动堆叠；LoginModal 移动宽度 calc(100vw-32px)、输入/按钮 ≥44px。经 `TopNav.test.js`(5 new) + `mobile-adaptation.test.js`(9) 守护
- **AC3**：UmapCanvas canvas `touch-action: none`；`onLegendDragStart` 先判图例拖拽、非图例单指触摸才进 `handleTap`（quadtree.find + createNodeTooltip，空白区隐藏，双指排除）；zoom 'zoom' 移动时隐藏 tooltip；图例行触摸命中区 20px→44px（pad 12px，仅触摸来源扩展）。经 `UmapCanvas-touch-basics.test.js`(17) 守护
- **AC4**：playwright.config 追加 mobile-iphone/mobile-pixel（hasTouch:true）；桌面项目 `testIgnore: /mobile-.*\.spec\.ts/`、移动项目 `testMatch` 同正则；`e2e/support/helpers/mobile.ts` + `e2e/mobile-hub.spec.ts`（全 page.route mock，无需后端）。本地实测 **8/8 通过**（iPhone+Pixel 各 4）
- **AC5**：`docs/mobile-contract.md` 产出并经 `contract-drift.test.js`(9) 逐项核对防漂移
- **验证**：`npm run lint` 通过；`npm run build` 通过；全量单测 `--maxWorkers=4`：**1054 passed / 10 failed / 17 skipped**，10 个失败为基线已存在的 4 个文件（story15_8 find 命令、LabDashboard-story15_7 引用已删 FloatingPanel/ResultPage、LabDashboard-ws-crash-fix CRLF 路径、SubclusterPanel axios mock），与本次改动无关（基线对比确认零新增失败）；桌面 landing E2E 冒烟通过
- i18n 新增 `nav.menu` / `nav.closeMenu`（en-US + zh-CN）

### File List

```
NEW:  frontend/src/composables/useBreakpoint.js                — 断点单例 composable (isDesktop/isTablet/isMobile + current)
NEW:  frontend/tests/unit/useBreakpoint.test.js                — matchMedia mock 三态测试 (11)
NEW:  frontend/tests/unit/breakpoint-tokens.test.js            — 断点 token/工具 class 静态断言 (7)
NEW:  frontend/tests/unit/mobile-adaptation.test.js            — SiteFooter/LoginModal 移动断点 + 挂载 (9)
NEW:  frontend/tests/unit/UmapCanvas-touch-basics.test.js      — tap/pinch/44px 命中纯逻辑 + 源码断言 (17)
NEW:  frontend/tests/unit/contract-drift.test.js               — docs/mobile-contract.md 与实现防漂移 (9)
NEW:  frontend/e2e/support/helpers/mobile.ts                   — tap 辅助 + isMobile/视口断言工具
NEW:  frontend/e2e/mobile-hub.spec.ts                          — 汉堡 + Umap tap + 断点响应移动冒烟 (4, ×2 项目)
NEW:  docs/mobile-contract.md                                  — 契约文档 (断点 class / useBreakpoint API / UmapCanvas tap 行为)
UPDATE: frontend/src/assets/design-tokens.css                  — 追加 --bp-desktop / --bp-tablet + 6 个 bp-* 工具 class
UPDATE: frontend/src/components/layout/TopNav.vue              — 汉堡菜单 + aria + 移动断点下拉样式
UPDATE: frontend/src/components/layout/SiteFooter.vue          — 移动断点堆叠
UPDATE: frontend/src/components/LoginModal.vue                 — 移动断点适配 + 44px 触控目标
UPDATE: frontend/src/components/result/UmapCanvas.vue          — tap tooltip + touch-action:none + 图例行 44px 命中区
UPDATE: frontend/playwright.config.ts                          — 追加移动项目 (iPhone/Pixel) + 桌面 testIgnore
UPDATE: frontend/src/i18n/locales/en-US.js                     — nav.menu / nav.closeMenu
UPDATE: frontend/src/i18n/locales/zh-CN.js                     — nav.menu / nav.closeMenu
UPDATE: frontend/tests/unit/TopNav.test.js                     — 汉堡 toggle 5 个新用例
```

## Change Log

- **2026-08-04 (Story 24.0 实现)**
  - AC1：断点 token（`--bp-tablet/--bp-desktop`）+ 6 个 `.bp-*` 工具 class；新增 `useBreakpoint.js` 模块级 `ref()` 单例 composable（matchMedia 三态 + 桌面降级）
  - AC2：TopNav 汉堡菜单（移动 `<768px`，44px 触控目标，aria 全量）；SiteFooter / LoginModal 移动断点适配
  - AC3：UmapCanvas `touch-action: none` + 单指 tap tooltip（图例拖拽优先、双指排除、空白区隐藏）+ 图例行 44px 触摸命中区
  - AC4：Playwright 移动项目（mobile-iphone/mobile-pixel，hasTouch）+ `mobile.ts` 工具 + `mobile-hub.spec.ts`（8/8 通过）
  - AC5：`docs/mobile-contract.md` 契约文档 + 防漂移测试
  - 验证：lint ✓ / build ✓ / 全量单测 1054 passed（10 个为基线既有失败）/ 移动 e2e 8/8 ✓
  - **2026-08-04 (Code Review)**
    - 8 patches 全部应用：`mobile-iphone` 改 chromium 引擎（保留 iPhone 视口/触屏，CI 无需 webkit）；`.bp-*` 工具 class 改移动优先写法与契约 §1.3 逐项对齐（修 `mobile-up`/`tablet-up` 移动端泄漏、`desktop-down` 平板消失）；UmapCanvas tap 逻辑重构（`pendingTouchTap` 消费式 flag 替代 1s 时间窗 + 图例 44px 命中区对直接点图例行生效 + 扩展带 tap 归类图例交互 + 100ms 防抖抑制 pinch 首指误弹 tooltip）
    - 2 decisions 解决：WebKit→chromium（契约 §5 已注明）；1024px 边界保持 ≥1024（mobile-contract.md 增加对齐说明）
    - 5 defer 写入 deferred-work.md；验证：新增/加强 22 个单测（75 相关测试全通过）、全量单测 1064 passed + 10 基线失败不变、lint ✓、build ✓、移动 e2e 8/8 ✓

### Review Findings

**Decision needed (2)** — 需人工决策：

- [x] [Review][Decision] **CI 中 `mobile-iphone` 项目运行 WebKit 引擎，与"CI 排除 WebKit"项目铁律冲突** — `frontend/playwright.config.ts:42-46` 无条件注册 `devices['iPhone 13']`（`defaultBrowserType: 'webkit'`）；CI 仅 `npx playwright install --with-deps chromium`（`.github/workflows/test.yml:126,243`）。冷缓存 CI 首次运行必失败；热缓存运行则静默违反 e2e-test-pitfalls.md §4 "WebKit 仅在本地运行，CI 中移除"。选项：(a) 将 `mobile-iphone` 改用 chromium 引擎（保留 iPhone 视口/触屏，覆盖 Android 侧即可）；(b) CI 安装 webkit；(c) `mobile-iphone` 也受 CI 排除。dev notes "CI 排除 webkit 逻辑不变" 的说法不成立。**→ 已决：改用 chromium 引擎（`browserName: 'chromium'`），保留 iPhone 视口/触屏。**
- [x] [Review][Decision] **1024px 边界与 AD-36 措辞冲突（实现/契约用 `≥1024`，AD-36 用 `>1024`）** — `useBreakpoint.js:83` 用 `(min-width: 1024px)`，恰在 1024px 时 `isDesktop=true`/`isTablet=false`；而 `ARCHITECTURE-SPINE.md §AD-36`（L608）与 `ux-design-specification.md §7.3`（UX-DR24, L1476-1478）定义桌面为严格 `>1024px`、平板 `768-1024px`。`docs/mobile-contract.md:15` 也写 `≥1024px`，与它引用的 AD-36 矛盾。需决策：保持 `≥1024`（CSS `min-width` 惯例，契约/实现/测试已一致）还是严格 `>1024`（对齐 AD-36 原文，需改用 `1025px`）。**→ 已决：保持 `≥1024px`；修正 mobile-contract.md 的对齐措辞（去掉"严格对齐 AD-36"表述，改为"参考 AD-36，桌面断点取 1024px（≥）"）。**

**Patch (6)** — 修复方向明确：

- [x] [Review][Patch] **`.bp-mobile-up`/`.bp-tablet-up`/`.bp-desktop-down` 三个工具 class 行为与契约相反** [frontend/src/assets/design-tokens.css:415-437] — 契约（mobile-contract.md §1.3）与 CSS 注释（L406-412）一致声明：`mobile-up ≥768`、`tablet-up ≥1024`、`desktop-down <1024`。但实际 media query：base 规则（L419）把三者全部设 `display:block` → `<768px` 时 `mobile-up`/`tablet-up` 错误可见；`min-width:768px` 块（L424）错误隐藏 `desktop-down`（应可见到 1024）并错误显示 `tablet-up`（应 1024 才显示）。结果：`mobile-up`/`tablet-up` 在移动端泄漏、`desktop-down` 在平板消失。24.A/B/C track 全部会继承错误可见性。**→ 已修：改为移动优先写法，base = mobile 档、min-width 块逐级放宽，与契约逐项对齐。**
- [x] [Review][Patch] **直接点击图例行时 44px 触摸命中区不生效（`lastTouchTime` 未设置）** [frontend/src/components/result/UmapCanvas.vue:399-421,628-629] — tap 落在 `legendRect` 内走拖拽分支并 `return`（L411），早于 `lastTouchTime = Date.now()`（L419）。随后的 click 计算 `isTouchClick = Date.now() - lastTouchTime < 1000` 为 false → `findLegendRowAt(x, y, false)` pad=0 → 仅命中精确 20px 行。图例框内 8px 顶部/2px 底部 padding 成死区，违反 AC3 / mobile-contract.md §4.3（WCAG 2.5.5）。最普通的首次手势（直接点图例行）恰好失效。**→ 已修：`pendingTouchTap` 在 legend 分支之前置位，click 消费该 flag 决定扩展命中区。**
- [x] [Review][Patch] **图例框外 44px 扩展带内的 tap 同时触发 tooltip 和行高亮 toggle** [frontend/src/components/result/UmapCanvas.vue:417-420,621-640] — 第 0 行上方（`legendY-4`）与末行下方的扩展带在 `legendRect` 外，走 tap 分支：`handleTap()` 显示/隐藏点位 tooltip，尾随 click 又通过扩展命中 toggle 行高亮。一次 tap 两个互相矛盾的动作。**→ 已修：tap 分支先查 `findLegendRowAt(p, true)`，命中扩展带则归类为图例交互，不弹点位 tooltip。**
- [x] [Review][Patch] **pinch 首指 touchstart 误触发 tap tooltip** [frontend/src/components/result/UmapCanvas.vue:417-421,550-556] — `touches.length > 1` 守卫在第二指 touchstart 才生效；pinch 起始时首指 `touches.length===1` 已调用 `handleTap` 显示 tooltip。`zoom` 事件（L554）仅在手势真正移动后才隐藏。违反 mobile-contract.md §4.1 "双指 pinch → 不触发 tap tooltip"。**→ 已修：tap tooltip 改 100ms 防抖（`scheduleTap`），第二指落地/手势移动即取消。**
- [x] [Review][Patch] **`isTouchClick` 是 1 秒手势历史窗口，非当前事件来源判断** [frontend/src/components/result/UmapCanvas.vue:419,628] — 真实鼠标 click 落在任意 touch tap 后 1 秒内会被误判为触摸（图例行应用扩展命中区）；反之图例 tap 距上次 touch tap 超过 1 秒则丢失扩展区。行为取决于"上一秒发生过什么"，与当前输入无关。**→ 已修：改用消费式 `pendingTouchTap` flag，仅当 click 前确有 touch 手势时置为 true 并被消费。**
- [x] [Review][Patch] **契约防漂移测试无法捕获真实漂移** [frontend/tests/unit/breakpoint-tokens.test.js:42-73, contract-drift.test.js:35-48] — 两个测试只断言子串存在与 `min-width:1024px` 块内的 `display:block/none`，从不 pin base 规则与 `min-width:768px` 规则——恰是 `.bp-mobile-up`/`.bp-tablet-up`/`.bp-desktop-down` 违规所在。声称"防漂移"的守卫对真实的契约背离是盲的。**→ 已修：`breakpoint-tokens.test.js` 补 base/768px 断言；`contract-drift.test.js` 补语义级逐条核对；`UmapCanvas-touch-basics.test.js` 补防抖/pendingTouchTap/图例带归类断言。**

**Defer (5)** — 预存或非本次引入：

- [x] [Review][Defer] **`mobile-iphone` 在 CI 无 WebKit 时失败（上述 Decision 1 若选 chromium 方案即自解）** — deferred, 待决策
- [x] [Review][Defer] **tap tooltip 不视口钳制，移动屏右侧溢出** [frontend/src/components/result/UmapCanvas.vue:438, utils/node-display.js:126-127] — `left: pageX+12` 无边缘钳制，390px iPhone 中心 tap 时 tooltip 跨度 ~207-467px 被裁。E2E 只断言 visibility 不查几何。低影响，可后续统一在 `createNodeTooltip` 加钳制。
- [x] [Review][Defer] **`.bp-*` 工具 class 硬编码 `display:block`，破坏 flex/inline 消费者** [design-tokens.css:415-420] — 对 flex 行/inline 元素应用 `bp-*` 会覆盖 display。契约文档示例是 badge（block），track 使用时需注意。
- [x] [Review][Defer] **`touch-action: none` 使整个 canvas 成为移动端滚动陷阱** [frontend/src/components/result/UmapCanvas.vue:1071] — d3 pinch 必需，但结果页 canvas 占满视口时页面滚动无法从 canvas 起始，无替代手势提示。需产品决策。
- [x] [Review][Defer] **`mobile.ts` 契约死导出（`isTablet`/`isDesktop`/`tapByTestId`/`tapLocator`/`assertViewportSize`）** [e2e/support/helpers/mobile.ts:24-57] — 已文档化（契约 §5）但无 spec 使用；供 24.A/B/C 复用，非死代码。

**Dismissed (3)**：

- LoginModal 移动宽度溢出 → 已证伪（Element Plus 全局 `*{box-sizing:border-box}`，`calc(100vw-32px)` 含 padding，无横向溢出）
- `__resetBreakpoint` 保留 `bound` → 仅测试钩子，当前测试用 `vi.resetModules()`，未触发
- `init()` 中 `matchMedia` 在 try/catch 外 → 防御性，happy-dom/真实浏览器均安全
