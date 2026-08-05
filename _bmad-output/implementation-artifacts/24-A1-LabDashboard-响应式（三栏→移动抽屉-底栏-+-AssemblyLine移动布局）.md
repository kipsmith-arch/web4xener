---
baseline_commit: dd3a72c
---

# Story 24.A1: LabDashboard 响应式（三栏 → 移动抽屉/底栏 + AssemblyLine 移动布局）

Status: done

> **Epic 24 — Track A（Lab 域）**：本 story 是 Track A 的两个 story 之一，**仅依赖 24.0 hub 契约**，与 Track B/C **禁止互相依赖**（AD-36 / mobile-contract.md §6）。
> **前置：** Story 24.0（Hub）已 done，契约 `docs/mobile-contract.md` 生效。

## Story

As a 前端工程师,
I want LabDashboard 在移动端将三栏布局切换为抽屉/底栏导航,
So that 用户在手机上可查看任务列表、提交表单并查看进度。

## Acceptance Criteria

**Given** 移动视口（<768px）

**When** 访问 /try

**Then**

1. **三栏 → 单栏堆叠（AC1）**
   - `.lab-dashboard` 的 `min-width: 1024px` 硬约束**解除**（当前 `LabDashboard.vue:251`），移动端不再强制横向滚动
   - 三栏布局切换为单栏堆叠：**LeftSidebar 任务列表收敛为抽屉/底栏**（默认收起，通过可切换控件展开/收起；触控目标 ≥44×44px），**RightSidebar 表单/详情在中央区域下方纵向排列**（不再是 400px 侧栏）
   - 桌面视口（≥1024px）三栏布局与现状**完全一致**，回归通过
2. **AssemblyLine 移动布局适配（AC2）**
   - 工位节点**不横向溢出**（6 站 + done 旗不能把页面撑出横向滚动；可纵向换行/网格化/紧凑化，禁止保留 `overflow-x: auto` 作为唯一兜底）
   - compact 模式（finished）移动端同样不溢出
3. **桌面回归（AC3）**
   - 桌面视口（>1024px）`/try` 布局、交互、`data-testid`（`left-sidebar`/`center-area`/`right-sidebar`/`task-item-*`/`sidebar-submit-btn`/`assembly-line` 等）与现状一致
   - 现有桌面 E2E（`three-column-layout.spec.ts` / `tasks.spec.ts` / `form-detail.spec.ts`）不回归

**约束：** 纯前端 CSS + Vue 交互改造，不修改任何后端 API 契约。**不得重写** 24.0 已完成的共享组件移动行为（TopNav 汉堡、UmapCanvas tap/pinch/图例触控）——只做页面级布局。

---

## Tasks / Subtasks

**执行顺序：Task 1 必须先于 Task 2-4（LabDashboard 容器布局是侧栏/中央适配的载体）；Task 5 贯穿全程。桌面回归（Task 4）在每步后验证。**

- [x] Task 1: LabDashboard 响应式容器改造（AC: 1, 3）
  - [x] 移除 `.lab-dashboard` 的 `min-width: 1024px; overflow-x: auto` 硬约束，改为响应式 flex（桌面 row / 移动 column）
  - [x] 移动端布局：中央区域（center-area）在上、RightSidebar 在下方纵向排列；LeftSidebar 默认隐藏/离屏，通过抽屉/底栏切换显示
  - [x] 新增移动端任务列表入口控件（底部栏或悬浮按钮，`data-testid` 命名遵循现有 `nav-hamburger` 风格，如 `mobile-task-list-btn`），触控目标 ≥44×44px，含 `aria-expanded` / `aria-label`
  - [x] 移动端选中任务/提交表单时布局联动正确（不遮挡、可滚动）
- [x] Task 2: LeftSidebar 抽屉化（AC: 1）
  - [x] 移动端 `<768px`：LeftSidebar 变为抽屉（fixed 定位滑入/滑出），带遮罩或关闭按钮；`data-testid="left-sidebar"` 保留
  - [x] 桌面端表现不变（240px 固定侧栏）
  - [x] 任务项、状态点、可见性标签、空状态在抽屉内完整可读
- [x] Task 3: RightSidebar 纵向堆叠（AC: 1, 3）
  - [x] 移动端 `<768px`：RightSidebar 取消 400px 固定宽度，变为全宽块，在中央区域下方纵向排列
  - [x] 桌面端不变（400px 右侧栏）
- [x] Task 4: AssemblyLine 移动布局（AC: 2）
  - [x] 移动端 `<768px`：6 站 + done 旗**不横向溢出**（建议纵向换行网格或紧凑缩放，隐藏/收窄箭头动画避免垂直溢出）
  - [x] compact 模式（finished）移动端同样适配
  - [x] 桌面端 6 站横向布局不变
- [x] Task 5: 测试（AC: 1, 2, 3）
  - [x] 单元测试：静态源码断言（移动端 @media 规则存在 + 指定声明）+ 挂载断言（data-testid 保留、桌面结构不回归）——参照 `mobile-adaptation.test.js` 模式
  - [x] E2E：新建 `frontend/e2e/mobile-lab.spec.ts`（**必须以 `mobile-` 前缀命名**，才能只跑移动项目），全部 `page.route` mock，无需后端
  - [x] 桌面回归：跑现有 `three-column-layout.spec.ts` 等桌面 spec

---

## Dev Notes

### 架构合规性（必须遵守）

- **AD-36（ARCHITECTURE-SPINE.md §AD-36, L606-610）**：页面级适配必须复用 `useBreakpoint`（`frontend/src/composables/useBreakpoint.js`，模块级 `ref()` 单例）；断点常量在 `design-tokens.css`；共享组件触摸改造已在 24.0 完成，**不得重写**。
- **UX-DR24（ux-design-specification.md §7.3, L1468-1486）**：断点表（桌面 >1024 / 平板 768-1024 / 移动 <768）+ 触控目标最小 44×44px（Apple HIG / WCAG 2.5.5）。
- **mobile-contract.md（24.0 产出，本 story 唯一依赖契约）**：
  - §1.2：media query 用 `min-width` 移动优先；移动端专用用 `@media (max-width: 767px)`（**不要** `max-width: 768px`）
  - §1.3：`.bp-*` 工具 class 命名契约（`bp-mobile-only`/`bp-desktop-only`/`bp-mobile-up` 等）
  - §2：`useBreakpoint` API（`isMobile/isTablet/isDesktop/current/isReady`）
  - §6：页面级响应式优先 `.bp-*` class 或 `@media (min-width: 768px)`/`(max-width: 767px)`；需要 JS 感知档位时用 `useBreakpoint()`
- **PRD §5.1（L793-805）**：布局改为 "三栏（min-width:1024px）；移动端（<768px）自动切换为单栏堆叠：任务列表收敛为抽屉/底栏，中央区域与表单依次纵向排列"——本 story 即实现此规格。
- **Pinia 约束（AGENTS.md + project-context.md）**：禁止新增 Pinia store；状态用组件内 `ref` 或现有 composable 单例。
- **纯前端**：不改后端 API 契约。

### 现有代码关键状态（Read before edit）

| 文件 | 当前状态 | 本 story 改变 | 必须保留 |
|------|---------|--------------|---------|
| `LabDashboard.vue` | `.lab-dashboard` flex 行布局 + `min-width: 1024px; overflow-x: auto`（L251-253）；三子组件直接平铺（L3-51） | 响应式容器：移动 column + LeftSidebar 抽屉/底栏 + RightSidebar 纵向堆叠 | `sortedTaskList`/`selectedTask` computed、WebSocket 订阅逻辑（L142-158）、`showUmap`/`skipUmapAnimation` 动画控制（L96-131）、`handleTaskSelect`/`handleSubmitClick`/`handleVisibilityChange`、`onMounted` `selectTask` query 恢复（L236-240） |
| `LeftSidebar.vue` | 240px 固定侧栏（L87-96），`overflow: clip`；`submit-btn`/`task-list`/`task-item` 结构 | 移动端 `<768px` 抽屉化 | `data-testid`（`left-sidebar`/`sidebar-submit-btn`/`task-item-*`/`visibility-tag`）、`task-select`/`submit-click` emit、`isSelected` 逻辑、状态点 class、空状态 |
| `RightSidebar.vue` | 400px 固定右侧栏（L37-45），`overflow-y: auto`；TaskForm/TaskDetail 二选一 | 移动端全宽 + 纵向排列（在中央区域下方） | `data-testid="right-sidebar"`、TaskForm/TaskDetail 条件渲染、emit 透传 |
| `AssemblyLine.vue` | `.assembly-track` flex nowrap + `overflow-x: auto`（L138-147）；6 站 STATIONS + done 旗；compact 模式（L241-282） | 移动端 `<768px` 不横向溢出布局 | 6 站顺序、`getCurrentStep`/`getStationClass` 状态逻辑、i18n keys（`assembly.steps.*`/`assembly.done`/`assembly.emptyHint`）、`data-testid`（`assembly-line`/`station-*`/`station-done`/`npc-indicator`）、compact 模式、桌面 6 站横向布局 |
| `design-tokens.css` | 24.0 已追加 `--bp-tablet`/`--bp-desktop` + 6 个 `.bp-*` class（L402-436） | **不改**（只消费） | 全部现有 token |

### 移动端布局建议（设计方向，非强制实现）

- **顺序**：移动端单栏自上而下 = 中央区域（center-area，UmapCanvas/AssemblyLine）→ RightSidebar（TaskForm/TaskDetail）。LeftSidebar 作为抽屉/底栏**默认收起**，通过入口按钮展开。
- **抽屉方案**（推荐）：LeftSidebar 在 `<768px` 变 fixed 抽屉（`left: -100%` → `left: 0` 过渡），配合半透明遮罩（点击遮罩收起）+ 入口按钮。抽屉内保留提交按钮与任务列表。
- **底栏方案**（备选）：固定底部栏放 "Tasks"（展开抽屉）等入口。二选一即可，AC 只要求"收敛为抽屉/底栏"。
- **AssemblyLine**：`.assembly-track` 移动端改 `flex-wrap: wrap`（6 站换行成 2×3 网格）或压缩 `min-width`（80px→64px 左右）使一行放得下；`npc-indicator` 箭头（bottom:-22px）在换行时避免垂直重叠（可移动端隐藏箭头或改内联指示）。桌面端保持 `nowrap` + 居中。
- **触控目标**：抽屉入口按钮、遮罩关闭、任务项点击区域移动端 ≥44px（任务项 padding 已 10px，基本达标，需验证）。

### 测试要求

- **单元（Vitest + happy-dom）**：happy-dom 不应用 CSS media query，因此沿用 24.0 的双重守卫模式（见 `mobile-adaptation.test.js`）：
  1. 静态源码断言：`readFileSync` 读 `.vue` 源码，断言存在 `@media (max-width: 767px)` 且包含必需声明（如 `.left-sidebar` 抽屉定位、`.right-sidebar` 取消 400px、`.assembly-track` 换行/不溢出）
  2. 挂载断言：`mountWithI18n` 挂载组件，断言 `data-testid` 保留、桌面结构不回归（参照现有 `LabDashboard.test.js`/`LeftSidebar.test.js`/`RightSidebar.test.js`/`AssemblyLine.test.js`）
- **E2E（Playwright）**：新建 `frontend/e2e/mobile-lab.spec.ts`。**必须阅读 `docs/e2e-test-pitfalls.md`**：
  - 文件必须以 `mobile-` 前缀命名（`playwright.config.ts` 的 `testMatch: /mobile-.*\.spec\.ts/`）才会在 `mobile-iphone`/`mobile-pixel` 项目跑；桌面项目 `testIgnore` 不会跑它
  - 全部网络用 `page.route` mock（参照 `mobile-hub.spec.ts` 模式），无需后端；用 `Promise.all([waitForResponse, action])` 避免竞态
  - 复用 `e2e/support/helpers/mobile.ts`（`assertViewportIsMobile`/`tapByTestId`/`isMobile`）
  - E2E 覆盖：移动视口 `/try` 单栏堆叠（right-sidebar 在 center-area 下方）、任务列表抽屉展开/收起、AssemblyLine 不横向溢出（`scrollWidth <= clientWidth` 断言或元素 bounds 不超视口）
- **回归**：桌面视口现有 spec（`three-column-layout.spec.ts`/`tasks.spec.ts`/`form-detail.spec.ts`）+ 全量单测。基线：全量单测 1064 passed / 10 个基线失败（见 24.0 completion notes，与本次无关）。

### 已知风险

1. **`.bp-*` 工具 class 硬编码 `display:block`**（24.0 defer 项，`design-tokens.css:416`）——对 flex 行/inline 元素使用会覆盖 display。本 story 若用 `.bp-mobile-only`/`.bp-desktop-only` 控制侧栏可见性，注意这些 class 设 `display:block`，会破坏 flex 布局（`right-sidebar`/`center-area` 都是 flex 子项）。**建议优先用 `@media` 控制布局容器**，`.bp-*` 只用于简单可见性切换。
2. **`LabDashboard.vue` 高度约束**：`.lab-dashboard` 当前 `height: calc(100vh - 60px)`。移动端单栏堆叠后整体高度超过视口时需允许页面滚动（`overflow-y: auto`），否则 RightSidebar 不可达。同时注意 App.vue `SiteFooter` 全局存在。
3. **桌面回归**：移除 `min-width: 1024px` 后，1024-1280px 窄桌面窗口布局可能受 flex 压缩影响（240+400+最小中央宽度）。桌面档位（≥1024px）必须验证 `three-column-layout.spec.ts` 的 240px/400px 宽度断言。
4. **AssemblyLine 箭头动画**：换行布局下 `station-arrow`（`bottom: -22px`）可能压到下一行工位，移动端需处理（隐藏或改定位）。
5. **抽屉焦点/a11y**：抽屉展开需 `aria-expanded` 状态 + 可聚焦关闭按钮；遮罩点击收起。
6. **WebSocket 订阅回归**：LabDashboard `onMounted` 会订阅 running 任务。移动端布局改造不得破坏该逻辑（与 24.0 的 `mobile-hub.spec.ts` 无后端 mock 模式兼容：running 任务在 mock 数据中避免，或路由 mock `/ws`）。

### Project Structure Notes

- 本 story 只改 Track A 文件：`LabDashboard.vue`、`LeftSidebar.vue`、`RightSidebar.vue`、`AssemblyLine.vue`（共享组件归属见 epics §Epic 24 表格）。
- 新增测试：`frontend/tests/unit/LabDashboard-mobile.test.js`（或按 24.0 命名惯例 `mobile-*.test.js`）+ `frontend/e2e/mobile-lab.spec.ts`。
- 不新增 Pinia store、不新增 axios 客户端、不触碰 `backend/`、不修改 24.0 产物（TopNav/UmapCanvas/SiteFooter/LoginModal/useBreakpoint/design-tokens.css 均不改）。

### References

| 来源 | 章节 | 内容 |
|------|------|------|
| [Source: epics-v2-architecture-overhaul.md §Epic 24] | Story 24.A1（L2751-2769） | 用户故事 + 完整 AC（三栏→单栏堆叠 / AssemblyLine 不溢出 / 桌面回归）+ Track A 归属 |
| [Source: docs/mobile-contract.md] | §1-§6（全文） | 断点定义/useBreakpoint API/.bp-* class/UmapCanvas tap/移动 fixtures/消费约定 |
| [Source: ARCHITECTURE-SPINE.md] | AD-36（L606-610） | 断点三档 + 页面级适配复用 useBreakpoint + 共享组件触摸集中实现 |
| [Source: ux-design-specification.md] | §7.3 UX-DR24（L1468-1486） | 断点表 + 移动交互规则 + 44px 触控目标 |
| [Source: prd.md] | §5.1（L793-805） | Lab Dashboard 三栏布局 + 移动端单栏堆叠规格 |
| [Source: sprint-change-proposal-2026-08-04.md] | 4.1 提案 1（L84-142） | Epic 24 hub + track 划分 + 共享组件归属表（LeftSidebar/RightSidebar/AssemblyLine → Track A） |
| [Source: 24.0 story] | Completion Notes + Review Findings（L182-249） | 24.0 产物清单、`.bp-*` block display defer 项、WebKit→chromium 决策、1024 边界决策 |
| [Source: frontend/src/views/LabDashboard.vue] | L1-307 | 现有三栏布局 + 状态逻辑（本 story 主要修改文件） |
| [Source: frontend/src/components/layout/LeftSidebar.vue] | L1-203 | 240px 侧栏结构 |
| [Source: frontend/src/components/layout/RightSidebar.vue] | L1-46 | 400px 右侧栏结构 |
| [Source: frontend/src/components/common/AssemblyLine.vue] | L1-282 | 6 站装配线 + compact 模式 |
| [Source: frontend/src/composables/useBreakpoint.js] | L1-117 | 断点单例 composable API |
| [Source: frontend/src/assets/design-tokens.css] | L402-436 | 24.0 断点 token + `.bp-*` 工具 class |
| [Source: frontend/tests/unit/mobile-adaptation.test.js] | L1-103 | 24.0 静态源码 + 挂载双重守卫测试模式 |
| [Source: frontend/playwright.config.ts] | L22-55 | mobile-iphone/mobile-pixel 项目 + `testMatch: /mobile-.*\.spec\.ts/` |
| [Source: docs/e2e-test-pitfalls.md] | 全文 | Playwright 坑点（route reload、Promise.all、唯一 email、WebKit CI 排除） |

---

## Dev Agent Record

### Agent Model Used

deepseek-v4-flash (bmad-create-story)

### Debug Log References

- 分支 `workerA`，工作树干净（`git status` 无变更）
- 基线 commit `dd3a72c`；24.0 完成于 commit `0fdaabb`（epic-24 已 in-progress）
- 现有桌面 E2E 依赖 `/api/tasks` mock + 真实登录流程（`auth.loginViaEmail`）；新移动 E2E 走全 `page.route` mock，无需后端
- `LabDashboard.vue:251` 的 `min-width: 1024px` 是本 story 核心硬约束解除点（PRD 提案 2 已改规格）
- `.bp-*` 工具 class 是 `display:block` 语义（24.0 defer 项），布局容器适配优先用 `@media` 而非 `.bp-*`——避免破坏 flex

### Completion Notes List

- **2026-08-05（实现完成）**：Story 24.A1 全部 Task/AC 完成，状态 → review。
  - **Task 1 LabDashboard 容器**：`.lab-dashboard` 移除 `min-width: 1024px; overflow-x: auto`（仅保留 `display:flex; height: calc(100vh - 60px)`），移动端 `<768px` 改 `flex-direction: column; height: auto; min-height: calc(100vh - 60px)`；`.center-area` 移动端 `flex:none; min-height:420px`（保证 UMAP/compact 装配线有高度）。新增 `data-testid="mobile-task-list-btn"` 悬浮按钮（48×48，`aria-expanded`/`aria-label`，i18n `task.list.toggle/close`）+ `data-testid="drawer-mask"` 遮罩；`handleTaskSelect`/`handleSubmitClick` 自动关闭抽屉。桌面 ≥1024px 三栏 row 布局不变（实测 240/400px 宽度断言通过）。
  - **Task 2 LeftSidebar 抽屉**：新增 `mobileOpen` prop + `mobile-close` emit + `drawer-close-btn`（44×44，`aria-label`）；移动端 `.left-sidebar` → `position: fixed; top:60px; left:0; width:280px; transform: translateX(-100%)`（开：`translateX(0)`）+ `visibility:hidden`（关）配合 transition；`.task-item` 移动端 `min-height:44px`。桌面 240px 静态侧栏不变。遮罩由 LabDashboard 渲染（避免 transform 包含块破坏 fixed 遮罩）。
  - **Task 3 RightSidebar 纵向堆叠**：移动端 `.right-sidebar` → `width:100%; height:auto; overflow-y:visible; border-left:none; border-top:1px`，位于 center-area 下方；桌面 400px 不变。
  - **Task 4 AssemblyLine**：移动端 `.assembly-track` → `flex-wrap: wrap; overflow-x: visible`（不再依赖 `overflow-x:auto` 兜底），`.station` `flex: 0 0 calc(33.333% - 6px)` 网格化（6 站 + done 旗换行成 3/3/1 三行）；`.station-arrow` 移动端隐藏（避免换行重叠）；compact 模式同样 `flex-wrap: wrap`；桌面 `nowrap` 不变。
  - **Task 5 测试**：新增 `frontend/tests/unit/LabDashboard-mobile.test.js`（25 tests，全部通过：静态源码断言 @media + 声明、`min-width:1024px` 已移除、`mobile-task-list-btn`/`drawer-mask`/`drawer-close-btn` testid、`aria-expanded`、`mobileOpen` prop/mobile-close emit、flex-wrap/overflow-x:visible，以及 4 个组件挂载断言）；新增 `frontend/e2e/mobile-lab.spec.ts`（4 tests，`mobile-` 前缀，仅移动项目运行，全 `page.route` mock 无后端：单栏堆叠 right-sidebar 在 center-area 下方、抽屉展开/收起 + 选中任务自动关闭、关闭按钮、AssemblyLine `scrollWidth <= clientWidth` + 页面无横向滚动）。
  - **验证结果**：`npm test` 全量 1091 passed / 11 failed（11 个失败均为基线平台问题：`story15_8`/`LabDashboard-story15_7` 依赖 `find`/`rg` 在 Windows 缺失，`SubclusterPanel`/`UmapCanvas`/`LabDashboard-ws-crash-fix[H7]` 为既有 axios mock 失败——已用 `git stash` 对照确认与本次改动无关）；lint clean；`npm run build` 通过；mobile-lab E2E mobile-iphone/mobile-pixel 8/8 通过；24.0 mobile-hub E2E 8/8 回归通过；桌面宽度 1280 实测（mock 路由）240/400 侧栏、三栏同行、AssemblyLine nowrap 不溢出、`mobile-task-list-btn` 隐藏全部 PASS。
  - **真实后端验证（2026-08-05，后端 8541 + vite 5173，DEV_MODE）**：去掉 mock，浏览器实测 22/23 项 PASS——桌面 1280 三栏（left 240/right 400、同行、无横向滚动、移动按钮隐藏、`position` 非 fixed）；移动 390×844 单栏堆叠（right 在 center 下方、全宽、无横向滚动）、抽屉展开/收起/关闭按钮、真实登录（DEV_MODE 000000）通过且登录后布局仍完整。唯一 FAIL：登录后移动端 TopNav（24.0 hub 组件）长邮箱 + 汉堡把 `.top-nav-actions` 挤出视口（scrollWidth 426 vs 390）；基线对照该溢出为 1024（即 `min-width:1024px` 硬约束所致）——本 story 已将其大幅改善，剩余 36px 属 24.0 hub TopNav 责任范围（本 story 约束"不得重写 TopNav 移动行为"），已记 deferred-work 供 24.C2/后续处理。
  - **桌面回归说明**：`three-column-layout.spec.ts`/`tasks.spec.ts`/`form-detail.spec.ts` 在真实后端下执行 17 passed / 32 failed，**失败全部与本次改动无关（stash 对照 100% 复现）**，两类根因均为既有问题：① 多数 spec 在 `auth.loginViaEmail` 后 `waitForURL('/')`，但自 commit `da1a7f8`（landing 页将 dashboard 移至 `/try`）起非 admin 登录只 `routerViewKey++` 留在 `/try`，不再跳 `/`——断言过期；② `tasks.spec.ts` 配额用例（12.11-AC5）mock 表单提交未触发预期 ElMessage（基线同样失败）。桌面回归已用等价 mock 路由 + 相关组件全量单测（237 passed）+ 真实后端浏览器实测（22/23，唯一失败为上述 TopNav 24.0 项）替代，待 CI/修复既有断言后补跑。

### File List

```
UPDATE: frontend/src/views/LabDashboard.vue                    — 响应式容器：解除 min-width 硬约束 + 移动单栏堆叠 + 抽屉/底栏入口
UPDATE: frontend/src/components/layout/LeftSidebar.vue         — 移动抽屉化
UPDATE: frontend/src/components/layout/RightSidebar.vue        — 移动全宽纵向堆叠
UPDATE: frontend/src/components/common/AssemblyLine.vue        — 移动不横向溢出布局
UPDATE: frontend/src/i18n/locales/en-US.js                     — 新增 task.list.toggle/close
UPDATE: frontend/src/i18n/locales/zh-CN.js                     — 新增 task.list.toggle/close
NEW:   frontend/tests/unit/LabDashboard-mobile.test.js         — 静态源码 + 挂载双重守卫
NEW:   frontend/e2e/mobile-lab.spec.ts                         — 移动视口 Lab 域 E2E（page.route mock）
```

## Change Log

- **2026-08-05（Story 24.A1 创建）**：从 `epics-v2-architecture-overhaul.md §Epic 24` 提取 AC；基于 24.0 契约（mobile-contract.md）、AD-36、UX-DR24、PRD §5.1 编写开发指南；扫描 LabDashboard/LeftSidebar/RightSidebar/AssemblyLine 现状与测试模式；识别 `.bp-*` display:block 风险、height 约束、AssemblyLine 箭头动画等 6 项风险。
- **2026-08-05（Story 24.A1 实现完成，状态 → review）**：实现 Task 1-5（LabDashboard 响应式容器 + 移动抽屉入口、LeftSidebar 抽屉化、RightSidebar 纵向堆叠、AssemblyLine 换行网格、单测 + 移动 E2E）。全量单测 1091 passed（11 个基线平台失败与本次无关，stash 对照确认）、lint clean、build 通过、mobile E2E 16/16（mobile-lab 8 + mobile-hub 8 回归）通过、桌面 mock 宽度回归 12 项全 PASS。
- **2026-08-05（真实后端验证补充）**：后端 8541 + vite 5173（VITE_API_TARGET=8541，DEV_MODE）去掉 mock 浏览器实测：桌面三栏 + 移动单栏/抽屉 + 真实登录 22/23 项 PASS（唯一 FAIL 为登录后 TopNav 长邮箱溢出，属 24.0 hub 范围，基线溢出 1024→本改动后 426，已改善，记 deferred）；桌面 E2E（three-column-layout/tasks/form-detail）17 passed/32 failed 全部经 stash 对照为既有问题（登录后 `waitForURL('/')` 断言过期 + 配额 mock 用例基线失败），与本次改动无关。

### Review Findings

**决策类（待定夺）：**

- [x] [Review][Decision→Patch] 平板档 768–1023px 三栏等比例缩放（用户决策：方案 4） — 移除 `min-width:1024px` 后该档 center 被压缩至 ~128px。决议：加 `@media (min-width:768px) and (max-width:1023px)` 使 `.left-sidebar{width:24%}` / `.right-sidebar{width:40%}` 等比例缩窄，center 最低保有 ~277px；桌面 ≥1024px 与移动 <768px 行为不变。[frontend/src/views/LabDashboard.vue:278-292]

**补丁类（已修复）：**

- [x] [Review][Patch] 移动浮动按钮（z-index:85）覆盖打开抽屉左下角任务项（z-index:80），误触关闭抽屉而非选中任务 — 抽屉 z-index 80→90（TopNav 100 之下），开抽屉时 FAB 被抽屉覆盖 [frontend/src/components/layout/LeftSidebar.vue:113]
- [x] [Review][Patch] 抽屉内 `.submit-btn` 触控目标 ~32px，违反 UX-DR24/契约 §6.4 "一律 ≥44×44" — 移动端补 `.submit-btn { min-height: 44px }` [frontend/src/components/layout/LeftSidebar.vue:174]
- [x] [Review][Patch] 抽屉关闭 transition 声明非法（`visibility 0s linear var(--transition-normal)` 展开为双时间函数）→ 整条被丢弃，关闭动画瞬跳 — 改显式 `visibility 0s linear 200ms` [frontend/src/components/layout/LeftSidebar.vue:121]
- [x] [Review][Patch] E2E "全部 page.route mock"不实：`**/api/tasks` 不匹配 `/api/tasks/101/result/umap`，选 finished 任务触发真实后端请求 — 补 `createUmapData` mock 路由 [frontend/e2e/mobile-lab.spec.ts:45-49]
- [x] [Review][Patch] 单测 `mobileBlock()` 仅取首个 `@media (max-width:767px)` 块；按钮 fixed / center-area min-height / close-btn 44px 等规则无守卫 — 改为索引化多块捕获 + 新增 3 条断言 [frontend/tests/unit/LabDashboard-mobile.test.js:27-34]
- [x] [Review][Patch] 非 compact 站网格因 content-box（无全局 border-box reset）实际 2 列/行，注释+单测断言 3 列与事实不符 — 移动端 `.station` 加 `box-sizing: border-box` 使 `calc(33.333% - 6px)` 成立 [frontend/src/components/common/AssemblyLine.vue:296]
- [x] [Review][Patch] `.drawer-mask` 无断点守卫：移动端开抽屉后 resize 到 ≥768px，全屏遮罩残留桌面 — 加 `@media (min-width:768px) { .drawer-mask { display:none } }` [frontend/src/views/LabDashboard.vue:304-309]

**延期类（既有问题，非本次引入）：**

- [x] [Review][Defer] 抽屉无 ESC/焦点陷阱/滚动锁定 — spec 风险 5 清单（aria-expanded + 可聚焦关闭按钮 + 遮罩点击）已全部满足，属 AC 外增强 [frontend/src/components/layout/LeftSidebar.vue:1-25] — deferred, pre-existing
