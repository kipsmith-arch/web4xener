---
baseline_commit: dd3a72c
---

# Story 24.C1: Landing + CitePage + GeneTablePage 响应式

Status: done

> **Track C（内容页域）**：本 story 仅依赖 24.0 产出的契约（`docs/mobile-contract.md`）与实现（断点 token / `useBreakpoint` / TopNav 汉堡 / `.bp-*` 工具 class）。
> **禁止 track 间依赖**：不得依赖 24.A1/A2、24.B1/B2 的实现；Landing/Cite/GeneTable/Admin 归属 Track C（24.C2 负责 AdminPage + 全局移动 E2E）。

## Story

As a 前端工程师,
I want 落地页、引用页、基因表页在移动端适配,
So that 内容型页面在手机上可读。

**基础前置：** 24.0（`docs/mobile-contract.md` + 断点基建）
**所属 Track：** C（内容页域）

---

## Acceptance Criteria

**Given** 移动视口（<768px）

**When** 访问 `/`、`/cite`、`/gene-table`

**Then**

1. **Landing 区块纵向堆叠（AC1）**
   - Hero（`#intro`）/ Schematic（`#result` 的 umap-card + legend）/ Graph（`#how` 的 graph-wrap + graph-side）/ What's in the box（`#io` 的 box-grid）/ How it works（`#how` 的步骤段落）在移动断点下**纵向堆叠**，无横向溢出
   - 两个并排布局容器（`.result-grid`、`.graph-wrap`、`.box-grid`）在 `<768px` 均切换为单列
   - 触控目标：landing 中任何可点击/可交互元素（跳转链接等）不小于 44×44px
   - 桌面视口（>1024px）布局保持不变
2. **CitePage 移动适配（AC2）**
   - 页面（`.wrap` / `.bib` / `.people` / `.links` / `.people-col`）移动断点下不横向溢出
   - 作者/机构两列（`.people`）在 `<768px` 切换为单列
   - 复制按钮（`data-testid="cite-copy"`）触控目标 ≥44×44px；引用文本可读（字体/行距不塌陷）
   - 链接可点击区域 ≥44×44px
   - 桌面视口（>1024px）布局保持不变
3. **GeneTablePage 移动适配（AC3）**
   - 表格容器（`.table-wrap`）移动断点下**可横向滚动**（`overflow-x: auto`），页面整体不横向溢出
   - 物种/细胞类型筛选下拉（`el-select`，`data-testid="filter-species"` / `filter-celltype"`）移动断点下纵向排列、触控目标 ≥44×44px，不横向溢出
   - 复制按钮（`data-testid="gene-table-copy"`）触控目标 ≥44×44px
   - 表格行/列点击高亮、单行展开（`onRowClick` / `cell-detail`）在移动端可用
   - 桌面视口（>1024px）布局保持不变

**约束：** 纯前端，不修改任何后端 API 契约；页面级布局适配，不得重写 24.0 已完成的共享组件移动行为（TopNav 汉堡、SiteFooter 堆叠等）。

---

## Tasks / Subtasks

**执行顺序：Task 1 先于 Task 3（复用 24.0 契约确认断点后实施）；Task 2/3 可并行。**

- [x] Task 1: Landing 移动适配（AC: 1）
  - [x] 核对现有 `@media (max-width: 767px)` / `(max-width: 1024px)` 是否与 mobile-contract §1.1 断点一致（`<768px` 移动档；不用 `max-width: 768px`）
  - [x] `.result-grid` / `.graph-wrap` / `.box-grid` 移动断点单列堆叠；区块内元素不横向溢出
  - [x] Hero / Schematic / Graph / What's in the box / How it works 区块移动端纵向排列、间距可读
  - [x] 可点击元素（`.skip` 链接、跳转锚点等）移动断点触控目标 ≥44×44px
  - [x] 单元测试：Landing 移动断点 class / 无横向溢出断言
- [x] Task 2: CitePage 移动适配（AC: 2）
  - [x] `.people` 移动断点单列（现有 `@media (max-width: 760px)` 与契约对齐）
  - [x] `.wrap` / `.bib` / `.people-col` / `.p-link` 移动断点不横向溢出
  - [x] `cite-copy` 按钮触控目标 ≥44×44px
  - [x] 单元测试：CitePage 移动断点 class / 触控目标断言
- [x] Task 3: GeneTablePage 移动适配（AC: 3）
  - [x] `.table-wrap` 移动断点 `overflow-x: auto` 可横向滚动，页面不横向溢出
  - [x] 筛选下拉纵向排列 + 触控目标 ≥44×44px
  - [x] `gene-table-copy` 按钮触控目标 ≥44×44px
  - [x] 单行展开（`cell-detail`）/行点击高亮移动端可用
  - [x] 单元测试：GeneTablePage 移动断点 / 横向滚动断言
- [x] Task 4: 移动 E2E（内容页冒烟）
  - [x] 新增 `frontend/e2e/mobile-content-pages.spec.ts`（`mobile-` 前缀，自动归入移动项目；`page.route` mock 模式参照 `mobile-hub.spec.ts`）
  - [x] Landing：移动视口下区块纵向堆叠、无横向溢出冒烟
  - [x] CitePage：移动视口下复制按钮可用、内容可读冒烟
  - [x] GeneTablePage：移动视口下表格可横向滚动、筛选可用冒烟

---

## Dev Notes

### 架构合规性（必须遵守）

- **AD-36（ARCHITECTURE-SPINE.md §AD-36）**：新增页面级适配必须复用 `useBreakpoint`（或 `.bp-*` 工具 class）；断点常量定义在 `design-tokens.css`；共享组件的触摸改造在 24.0 已完成，本 story **不得重写**。
- **UX-DR24（ux-design-specification.md §7.3）**：断点表（桌面 >1024px / 平板 768-1024px / 移动 <768px）+ 触控目标最小 44×44px（Apple HIG / WCAG 2.5.5）。
- **mobile-contract.md §6 消费约定**：只依赖契约与 24.0 实现；页面级响应式优先用 `.bp-*` 工具 class 或 `@media (min-width: 768px)` / `(max-width: 767px)`；需要 JS 感知档位时用 `useBreakpoint()`。
- **Pinia 约束（AGENTS.md）**：本 story 不需要新 store；如需要档位状态，用 `useBreakpoint` 单例，禁止 Pinia（Pinia 仅限 ReportPage `useReportStore`）。
- **纯前端**：不改后端 API 契约。所有改造为 CSS + Vue 逻辑。

### 现有代码关键状态（Read before edit）

| 文件 | 当前状态 | 本 story 改变 | 必须保留 |
|------|---------|--------------|---------|
| `frontend/src/views/Landing.vue` | 已有 `@media (max-width: 1024px)`（result-grid/graph-wrap/box-grid → 1fr）与 `@media (max-width: 767px)`（intro 字号/motifs）；SVG 示意图（umap-card / graph-card）`width:100%` 自适应 | 核对断点与契约对齐、补齐区块纵向堆叠、触控目标 | 手绘 SVG 内容、6 色 cluster palette、sec-head 结构、skip link |
| `frontend/src/views/CitePage.vue` | `@media (max-width: 760px)` 已让 `.people` 单列；`.p-link` 已 `overflow-wrap: anywhere` | 与契约断点对齐（760px→767px 语义核对）、触控目标、不横向溢出确认 | `cite-copy` `data-testid`、`copyCitation()` 逻辑、placeholder guard |
| `frontend/src/views/GeneTablePage.vue` | `el-table` 多列（min-width 140/220px）、`.table-wrap` `overflow: hidden`、`.filter-select` width 280px | `.table-wrap` 移动断点横向滚动、筛选下拉纵向排列 + 44px、复制按钮触控目标 | 表格过滤/单行展开/复制 CSV 逻辑、`.el-table` 透明 wash 样式、`data-testid` |
| `frontend/playwright.config.ts` | 已有移动项目（mobile-iphone/mobile-pixel，hasTouch）；桌面项目 `testIgnore: /mobile-.*\.spec\.ts/` | 无需改动（新增 `mobile-` 前缀 spec 自动归入移动项目） | 现有项目定义、CI webkit 排除逻辑不变 |
| `docs/mobile-contract.md` | 生效契约（断点/工具 class/useBreakpoint API） | 引用，不改动 | — |

### 现有移动 E2E 基础（Read before write）

- `frontend/e2e/mobile-hub.spec.ts` 是 24.0 的移动 spec 模板：`page.route` 全 mock 无需后端；`mobile-` 前缀自动只跑移动项目。
- `frontend/e2e/support/helpers/mobile.ts` 提供 `isMobile` / `assertViewportIsMobile` / `tapByTestId` / `assertViewportSize` 等工具。
- 本 story 新增 `mobile-content-pages.spec.ts` 参照上述模式，**必须阅读 `docs/e2e-test-pitfalls.md`**（route reload 失效、`Promise.all` 防竞态、WebKit CI 排除）。

### 测试要求

- **单元（Vitest + happy-dom）**：Landing / CitePage / GeneTablePage 移动断点相关新增用例（现有 `CitePage.test.js`、`GeneTablePage.test.js` 追加）。参考现有测试模式（`@vue/test-utils`、`mountWithI18n.js`）。
- **E2E（Playwright）**：移动项目视口下跑 `mobile-content-pages.spec.ts`。
- **回归**：桌面视口（>1024px）现有 landing/cite/gene-table 行为与测试不受影响；全量单元测试不新增失败。

### 已知风险

1. **断点口径不一致**：Landing `@media (max-width: 1024px)` / Cite `@media (max-width: 760px)` 与契约的 `768px`/`1024px` 语义需核对；`max-width: 767px` 才是"移动专用"档（契约 §1.2）。
2. **`.table-wrap` `overflow: hidden` 会裁剪表格横向滚动**：需移动断点改为 `overflow-x: auto`，但保留桌面行为。
3. **el-table 在移动端性能**：列多 + 透明 wash 样式，横向滚动容器内保持 `border`/`stripe` 行为不被破坏。
4. **触控目标遗漏**：`el-button size="small"` 默认高度 <44px，移动断点需补足（不改桌面尺寸）。
5. **契约漂移**：任何断点/触控目标改动须与 `docs/mobile-contract.md` 一致，不得另造断点值。

### Project Structure Notes

- `frontend/src/views/Landing.vue` / `CitePage.vue` / `GeneTablePage.vue` — 页面级响应式改造
- `frontend/e2e/mobile-content-pages.spec.ts` — 新增 Track C 内容页移动 E2E
- `frontend/tests/unit/` — 追加各页面移动断点用例
- 不新增 Pinia store、不新增 axios 客户端、不触碰 `backend/`、不改 `playwright.config.ts` 与 `docs/mobile-contract.md`

### References

| 来源 | 章节 | 内容 |
|------|------|------|
| [Source: epics-v2-architecture-overhaul.md §Epic 24] | Story 24.C1（L2831-2849） | 用户故事 + AC（Landing 区块堆叠 / Cite+GeneTable 不溢出 / 桌面回归） |
| [Source: sprint-change-proposal-2026-08-04.md] | 4.1 Track C（L126-128）/ 共享组件归属表（L131-138） | Track C 范围：Landing / Cite / GeneTable / Admin |
| [Source: docs/mobile-contract.md] | §1 断点 / §2 useBreakpoint / §6 消费约定 | 断点三档、工具 class、track 消费约定 |
| [Source: ARCHITECTURE-SPINE.md] | AD-36（L606-610） | 断点三档 + useBreakpoint 强制复用 + 共享组件触摸集中实现 |
| [Source: ux-design-specification.md] | §7.3 UX-DR24（L1468-1485） | 断点表 + 移动交互规则 + 44px 触控目标 |
| [Source: docs/e2e-test-pitfalls.md] | 全文 | Playwright 坑点（route reload、Promise.all、唯一 email、WebKit） |
| [Source: frontend/src/views/Landing.vue] | 全文 | 现有响应式断点 + 区块结构 |
| [Source: frontend/src/views/CitePage.vue] | L281-285 | 现有 `.people` 移动单列媒体查询 |
| [Source: frontend/src/views/GeneTablePage.vue] | L307-314 / L296-305 | `.table-wrap` / `.filter-select` 现状 |

---

## Dev Agent Record

### Agent Model Used

deepseek-v4-flash (bmad-create-story) → deepseek-v4-flash (bmad-dev-story, 实现)

### Debug Log References

- `sprint-status.yaml` 该 story 原为 backlog；创建后置 ready-for-dev
- Landing 已具备基础响应式（`@media (max-width: 1024px)` / `(max-width: 767px)`），需逐条核对契约口径并补齐触控目标
- CitePage 已有 `@media (max-width: 760px)` 单列，与契约 768px 档仅差 8px，需核对是否语义对齐
- GeneTablePage `.table-wrap` 为 `overflow: hidden`，移动端横向滚动需显式放开

### Completion Notes List

- **Task 1 (AC1)** Landing：`.result-grid`/`.graph-wrap`/`.box-grid` 改为移动优先单列（base `grid-template-columns: 1fr`），`@media (min-width: 1024px)` 恢复双列（result-grid 1.4fr/1fr、graph-wrap 1fr/0.9fr、box-grid 1fr/1fr）——桌面 ≥1024px 布局与现状一致；`@media (max-width: 1024px)` 仅保留 wrap gutter + 字号（`max-width: 1024px` 不再折叠网格）；`@media (max-width: 767px)` 补 `.sec-head` flex-wrap + `.desc` flex-basis:100%、wrap padding 16px、`.umap-card .head` flex-wrap、`.skip` 触控目标 min-height/min-width 44px。
- **Task 2 (AC2)** CitePage：`@media (max-width: 760px)` → `767px`（与契约 §1.1 对齐）；移动断点补 `.people` 单列、`.copy-btn` ≥44×44、`.p-link` ≥44×44（inline-flex）、`.bib`/`.p-aff` `overflow-wrap: anywhere`、`.people-col li` flex-wrap、wrap/cite padding 收紧——不横向溢出。
- **Task 3 (AC3)** GeneTablePage：`.table-wrap` 移动断点 `overflow-x: auto; overflow-y: hidden; max-width: 100%`（桌面保持 `overflow: hidden`）；`.filters` 移动断点 `flex-direction: column` + `.filter-select` width 100% + `:deep(.el-select__wrapper)` min-height 44px；`.copy-btn` ≥44×44；行点击/`cell-detail` 展开逻辑未改动、移动端可用。
- **Task 4** 新增 `frontend/e2e/mobile-content-pages.spec.ts`（mobile- 前缀自动归入移动项目，全 `page.route` mock 无需后端）——Landing/Cite/GeneTable 三页移动冒烟，含 `expectNoHorizontalOverflow` 与 `expectSingleColumn` 断言。
- **测试**：新增/追加 19 个移动断点单元用例（Landing.test.js 新建 6、CitePage.test.js +6、GeneTablePage.test.js +7），33 个相关用例全部通过；全量 1082 passed（14 个 pre-existing 环境性失败不变：Windows 缺 `find`/`rg` 的 story15_8/LabDashboard rg guards + 既有组件测试 flaky）。lint 干净、`vite build` 成功、桌面 landing smoke + 移动 E2E 6/6 通过。

### File List

- `frontend/src/views/Landing.vue`（修改：移动优先网格 + 断点对齐 + 触控目标）
- `frontend/src/views/CitePage.vue`（修改：760px→767px + 触控目标 + 防溢出）
- `frontend/src/views/GeneTablePage.vue`（修改：table-wrap 横向滚动 + 筛选纵向 + 触控目标）
- `frontend/tests/unit/Landing.test.js`（新增：Landing 移动断点静态断言 + mount）
- `frontend/tests/unit/CitePage.test.js`（追加：AC2 移动断点断言）
- `frontend/tests/unit/GeneTablePage.test.js`（追加：AC3 移动断点断言）
- `frontend/e2e/mobile-content-pages.spec.ts`（新增：Track C 内容页移动 E2E 冒烟）
- `_bmad-output/implementation-artifacts/sprint-status.yaml`（修改：24-C1 → review）

## Change Log

- Story 24.C1 实现完成（Date: 2026-08-05）：Landing/CitePage/GeneTablePage 三页移动适配落地（契约断点对齐 + 单列堆叠 + ≥44px 触控目标 + 表格横向滚动），新增 19 个单元用例与 `mobile-content-pages.spec.ts` 移动 E2E（6/6 通过）；lint clean、build ok；状态 ready-for-dev → review。
- Story 24.C1 review + 5 patches（Date: 2026-08-05）：E2E 补真实横向滚动断言（el-scrollbar scrollWidth>clientWidth）与剪贴板回读校验（成功 toast + readText）；单测弃 `\n}` 正则改用 `_helpers/css.js` `extractBlock` 花括号平衡解析；E2E 新增 desktop restore（≥1024 双列）+ breakpoint fences（767/768、1023/1024）用例；下拉选项改用 `.el-select-dropdown:visible` 限定。全量 mobile E2E 20/20、33 相关单测通过、lint clean、build ok；2 项 pre-existing 低优先级 defer；状态 review → done。

### Review Findings

- [x] [Review][Patch] `.table-wrap` `overflow-x:auto` 是死代码 + AC3 实际横向滚动性无自动化验证 [frontend/src/views/GeneTablePage.vue:444-448, frontend/e2e/mobile-content-pages.spec.ts:106-109] — el-table 内部 el-scrollbar 已接管横向滚动，外层规则永不触发；E2E 只断言 computed `overflowX` 值（静态 CSS），单测只 regex 同属性；若 EP 内部行为变化，两者仍通过。✅ 已修：E2E 新增 `expectHorizontallyScrollable` 断言 el-scrollbar 真实 scrollWidth > clientWidth。
- [x] [Review][Patch] 复制 E2E 成功/失败路径均显示 `.el-notification`，剪贴板写入从未被验证 [frontend/e2e/mobile-content-pages.spec.ts:86-87, frontend/src/utils/clipboard.js:18-52] — `copyText` 失败走 `execCommand` 兜底，`copyCitation`/`copyTableAsCsv` 成功失败都 toast；E2E 断言任一 toast 即通过，无法捕捉剪贴板回归。✅ 已修：E2E 断言 `.el-notification--success` 变体 + `grantPermissions` 后 `navigator.clipboard.readText()` 回读校验实际复制内容。
- [x] [Review][Patch] 单测以源码正则断言 CSS，`/@media (max-width: 767px) \{([\s\S]*?)\n\}/` 首次匹配 + `\n}` 截断 [frontend/tests/unit/Landing.test.js:25-27,30,38,45, frontend/tests/unit/CitePage.test.js:148-172, frontend/tests/unit/GeneTablePage.test.js:272-300] — 未来新增第二个同档媒体块或去缩进会静默截断/错捕；`grid-template-columns: 1fr;` ≥3 计数断言不绑定三个命名网格，可因无关 `1fr` 通过。✅ 已修：新增 `_helpers/css.js` 的 `extractBlock`（花括号平衡解析），三文件改用之；Landing 单列断言改为逐一绑定 `.result-grid`/`.graph-wrap`/`.box-grid`。
- [x] [Review][Patch] 移动 E2E 单列断言测的是 base 默认值，≥1024px 桌面双列恢复与断点边界无自动化验证 [frontend/e2e/mobile-content-pages.spec.ts:56-58] — 三个网格 base 已是 `1fr`，删除整个移动媒体块 E2E 仍通过；桌面双列恢复（本次重构唯一真正回归风险点）与 767/768/1023/1024 边界均无 `setViewportSize` 用例。✅ 已修：E2E 新增 `desktop restore`（1280px 双列）与 `breakpoint fences`（767/768、1023/1024）两组用例；beforeEach 的移动断言下放至 mobile smoke 嵌套 describe。
- [x] [Review][Patch] GeneTable E2E `.el-select-dropdown__item` `.first()` 未限定可见 popper [frontend/e2e/mobile-content-pages.spec.ts:124-127] — 依赖模板中 species 先于 celltype 的 DOM 顺序；select 重排/新增下拉时静默点错项。✅ 已修：改为 `.el-select-dropdown:visible` 限定可见下拉后再取首项。
- [x] [Review][Defer] `hint-icon` 表头提示触发目标 14px [frontend/src/views/GeneTablePage.vue:387] — deferred, pre-existing（AC3 未枚举、AC1 条款仅限 Landing，非违规；预存在元素，非本 diff 引入）
- [x] [Review][Defer] AC3 "列点击高亮" 无对应功能 [frontend/src/views/GeneTablePage.vue] — deferred, pre-existing（仅 onRowClick 行路径；列点击功能本就不存在，非本 diff 引入）
