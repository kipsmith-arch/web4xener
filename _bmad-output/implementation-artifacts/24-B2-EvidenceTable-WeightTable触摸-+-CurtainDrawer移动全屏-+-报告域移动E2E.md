---
baseline_commit: 8b5e88a
---

# Story 24.B2: EvidenceTable/WeightTable 触摸 + CurtainDrawer 移动全屏 + 报告域移动 E2E

Status: done

> **Track B（Report 域）**：本 story 仅依赖 24.0 hub 契约，**不依赖 24.A/C**。
> 与 24.B1 的分层边界：24.B1 已做完**布局级**移动适配（report-grid 单列 + Section* 排版 + ReportHeader 44px）。
> 本 story 只做 **Table 触摸（tap tooltip / 横向滚动）+ CurtainDrawer 移动全屏模式 + 报告域移动 E2E**，**不重做**任何布局改造。

## Story

As a 前端工程师,
I want 报告页表格与窗帘抽屉在移动端支持触摸交互,
So that 用户可在手机上操作证据表、权重表与 Agent 对话抽屉。

**基础前置：** 24.0（Hub）——断点 token / `useBreakpoint` / UmapCanvas 触摸基础 / Playwright 移动 fixtures（`docs/mobile-contract.md` 为契约源）。
**所属 Track：** B（Report 域）。
**并行解耦点：** 仅依赖 24.0 产出；桌面（`≥1024px`）布局与交互保持现状。

---

## Acceptance Criteria

**Given** 移动视口（<768px，对照 `docs/mobile-contract.md` §1.1 三档定义）

**When** 操作证据表/权重表/窗帘抽屉

**Then**

1. **EvidenceTable 触摸（AC1）**
   - 移动断点下表格容器改为**横向滚动容器**（`overflow-x: auto`），SVG 保留足够内容宽度使 3 列（gene/homolo/celltype，`COL_WIDTHS` 30/30/40%）不挤压重叠（建议内容最小宽 `~640px`，`@media (max-width: 767px)` 生效；桌面 `≥768px` 行为与现状完全一致）
   - **tooltip 支持 tap**：单指 tap 数据点显示 tooltip（复用 `createNodeTooltip` + `nodeTooltipHtml`，与 hover 同内容），tap 空白区域隐藏；双指 pinch/拖拽不误弹
   - **保留点击高亮**：tap 合成 click 后现有高亮逻辑（celltype → `celltype-click`、gene/homolo → 本地 `selectedNode`）不受影响
2. **WeightTable 移动（AC2）**
   - 移动断点下表格可横向滚动不裁剪（el-table 自带横向滚动），行触控目标 **≥44px**，`weight-bar-cell` 触控高度 ≥44px
   - **保留点击高亮**：tap 行仍触发 `handleWeightRowClick` → `store.expandCelltype`，`weight-row-active` 高亮不变
3. **CurtainDrawer 移动全屏（AC3）**
   - 移动断点下**默认收起为窄条**（右侧窄条可见，宽度 ≥44px，tap 目标），**点击展开全屏覆盖**（宽 = 视口宽）
   - 提供关闭/收起触控目标 **≥44×44px**（如 `curtain-close-btn`，`data-testid="curtain-close-btn"`）；输入框/发送按钮移动端触控目标 ≥44px
   - 全屏态下 `.curtain-content` 纵向可滚动、聊天交互（`curtain-input`/`curtain-send-btn`）与流式渲染不变
4. **报告域移动 E2E（AC4）**
   - 新增 `frontend/e2e/mobile-report-touch.spec.ts`（`mobile-` 前缀 → 自动归入 mobile-iphone/mobile-pixel，桌面 `testIgnore` 排除）：**证据表点击高亮 + 权重表行高亮 + 抽屉展开/收起** 通过
5. **桌面回归（AC5）**
   - 桌面视口（`≥1024px`）EvidenceTable/WeightTable/CurtainDrawer 交互与现状**完全一致**
   - 全量单测无新增失败（基线 10 个失败文件不变）；`npm run lint` / `npm run build` 通过

**约束：** 纯前端，不修改后端 API 契约；**不触碰** 24.B1 已完成的布局 CSS（report-grid/Section*）——**唯一例外**：`SectionCluster.vue` 的移动定高防护（`.report-cell-right{height:50vh;flex:none}` + `.report-cell-left{flex:none}`，`@media (max-width:767px)`），属 24.B1 缺口补完（否则 `.report-cell` 的 `flex-basis:0` 使 WeightTable 移动端塌缩为 0px 高，AC2/AC4 无法达成），镜像 24.B1 自身的 `.evidence-right/.panel-area height:50vh` 模式，仅移动档生效、未触碰 `report-grid.css`（2026-08-06 code review 决策，见 Review Findings D1）；**不新增 Pinia store**（复用 `useReportStore`，仅限 ReportPage 既有例外）；共享组件触摸（UmapCanvas tap/pinch）在 24.0 已完成，**不得重写**。

---

## Tasks / Subtasks

**执行顺序：Task 1 → Task 2 → Task 3（可并行）→ Task 4 → Task 5。**（Task 1-3 互不依赖，可并行实现。）

- [x] Task 1: EvidenceTable 触摸（AC: 1）
  - [x] 移动断点横向滚动：`@media (max-width: 767px)` 下 `.evidence-table-container` `overflow-x: auto`；`render()` 中按移动档用内容最小宽（建议 `MIN_CONTENT_WIDTH = 640`，`useBreakpoint()` 判定移动）计算 `width`（`getColumnX`/`positionNodes`/svg `width` 均用该有效宽），防 ResizeObserver 循环
  - [x] tap tooltip：节点绑定 `touchstart.tap`（单指，双指 `touches.length > 1` 排除），复用 `tooltip.show`/`nodeTooltipHtml` 定位到触摸点；与 d3.drag 的 `touchstart`（`nodeDrag`）区分：未进入拖拽（`draggedThisGesture` 未置位）才显示；tap 空白区域隐藏
  - [x] 保留 click 高亮：不改现有 `nodes.on('click')` 逻辑；tap 合成的 click 自然触发（对照 24.0 UmapCanvas `pendingTouchTap` 消费式 flag 防 tap/click 双触发，若有误弹再以同样手法防）
  - [x] 单元测试：静态源码断言（media query / `touchstart.tap` / min-width）+ 挂载回归
- [x] Task 2: WeightTable 移动（AC: 2）
  - [x] 移动断点：行触控 ≥44px（`:deep(.el-table__row)`/cell 内 min-height 44px）、`weight-bar-cell` `min-height: 44px`；确认横向滚动不被 `.weight-table { overflow: hidden }` 裁剪（移动断点放开 `overflow-x: auto` 或依赖 el-table 内部滚动）
  - [x] 保留 `row-click` → `expandCelltype` + `weight-row-active` 高亮；`data-testid`（`weight-table` / `celltype-name-*` / `weight-bar-row`）不变
  - [x] 单元测试：静态源码断言 + 行 tap 触发 `expandCelltype` 挂载测试（沿用 `WeightTable.test.js` 真实 store + `$patch` 模式）
- [x] Task 3: CurtainDrawer 移动全屏（AC: 3）
  - [x] 移动断点（`@media (max-width: 767px)`）：关闭态 `.curtain-edge-zone` 保持可见窄条（宽度 ≥44px，可点），绑定 tap/click → 打开全屏（`drawerWidth = window.innerWidth`）
  - [x] `getMaxWidth()` 移动档返回 `window.innerWidth`（全屏）；拖拽吸合逻辑移动档不产生部分宽度（若保留拖拽，需防 `minWidth: 320` 误吸合）；新增关闭按钮 `curtain-close-btn`（≥44×44px，`data-testid="curtain-close-btn"`）→ `drawerWidth = 0`
  - [x] 移动档输入框/发送按钮触控 ≥44px；`.curtain-content` 全屏纵向滚动正常；`curtain-drawer`/`curtain-input`/`curtain-send-btn` testid 不变
  - [x] i18n：若新增 aria-label 文案，补 `curtain.close` / `curtain.openFullscreen`（en-US + zh-CN，对照 24.0 的 `nav.menu` 先例）
  - [x] 单元测试：挂载（`window.innerWidth=390`）tap 窄条 → `drawerWidth === 390`；tap close → 0（沿用 `CurtainDrawer-story18_C1` 模式）
- [x] Task 4: 报告域移动 E2E（AC: 4）
  - [x] 新增 `frontend/e2e/mobile-report-touch.spec.ts`：全 `page.route` mock（`mockResultPageApi` + `mockWeights` + `createGeneGraphXml` 保证 EvidenceTable/WeightTable 有数据），`assertViewportIsMobile` 前置
  - [x] 场景：① WeightTable 行 tap → 该 celltype 行 `weight-row-active`；② EvidenceTable 节点 tap → tooltip `.node-display-tooltip` 可见，tap 空白区隐藏；③ CurtainDrawer 窄条 tap → `curtain-drawer` 可见且宽 ≈ 视口宽，`curtain-close-btn` tap → 收起
  - [x] **必须阅读 `docs/e2e-test-pitfalls.md`**（route reload 重注册、`Promise.all([waitForResponse, action])`、唯一 email、WebKit 排除逻辑不变）
- [x] Task 5: 桌面回归 + 全量验证（AC: 5）
  - [x] 桌面（`≥1024px`）三个组件现有 e2e/单测不回归（`result-page-view-switcher.spec.ts` 等）
  - [x] 全量 `npm test`（建议 `--maxWorkers=4`）通过（基线 10 失败文件不变）；`npm run lint` / `npm run build` 通过
  - [x] 移动 E2E `npm run test:e2e -- --project=mobile-iphone --project=mobile-pixel` 通过

---

## Dev Notes

### 架构合规性（必须遵守）

- **AD-36（ARCHITECTURE-SPINE.md §AD-36）**：断点常量在 `design-tokens.css`；页面级适配复用 `useBreakpoint`；共享组件触摸（UmapCanvas）已在 24.0 完成，本 story **不得重写** UmapCanvas。
- **UX-DR24（ux-design-specification.md §7.3）**：表格改横向滚动容器、CurtainDrawer 移动默认收起窄条点击全屏覆盖、触控目标最小 44×44px（Apple HIG / WCAG 2.5.5）。
- **PRD §5.3（sprint-change-proposal-2026-08-04 已更新）**：移动端 2×2→单列（24.B1 完成）；CurtainDrawer 默认收起为窄条（全屏拖拽）。
- **mobile-contract.md（docs/，契约源）**：§1.2 断点字面量 `768px/1024px` 与 CSS 同步；§1.3 `.bp-*` 工具 class；§2 `useBreakpoint` API；§6 消费约定——media query 用 `@media (max-width: 767px)` 表示移动专用，勿自创断点。
- **Pinia 约束（AGENTS.md + project-context.md）**：本 story 继续用 `useReportStore`（ReportPage 既有例外），**不新增** Pinia store；`useBreakpoint` 是模块级 `ref()` 单例 composable（非 Pinia），可直接复用。
- **纯前端**：不改后端 API 契约；所有改造为 CSS + Vue 逻辑。

### 现有代码关键状态（Read before edit）

| 文件 | 当前状态 | 本 story 改变 | 必须保留 |
|------|---------|--------------|---------|
| `frontend/src/components/result/EvidenceTable.vue` | `.evidence-table-container { overflow: auto }`；`render()` 用 `container.getBoundingClientRect().width` 定 SVG 宽；节点 hover tooltip（`mouseover/mousemove/mouseout`）；`nodes.call(nodeDrag())`（d3.drag 绑 mousedown+touchstart）；click 高亮（celltype 发射 / gene/homolo 本地 `selectedNode`）；`defineExpose({ svgRef, render })` 供导出 | 移动档横向滚动（内容最小宽）+ `touchstart.tap` tooltip | `data-testid`（`evidence-table` / `evidence-loading` / `evidence-empty` / `evidence-search-*`）、`filterCompletePaths` 预处理、点击高亮、`resizeObserver` + debounce、导出接口、d3 keyed join 动画 |
| `frontend/src/components/report/WeightTable.vue` | el-table `height="100%"`；`.weight-table { overflow: hidden }`；`.weight-bar-cell { min-height: 20px }`；`handleWeightRowClick` → `store.expandCelltype`；`weightRowClassName` 高亮 | 移动断点行/触控目标 ≥44px、横向滚动不裁剪 | `data-testid`（`weight-table` / `celltype-name-*` / `weight-bar-row` / `weight-bar-fill`）、sortable init_weight 列、空态/骨架、`maxWeight` 归一 |
| `frontend/src/components/report/CurtainDrawer.vue` | 关闭态 `.curtain-edge-zone`（20px，hover 显示手柄）；`drawerWidth` 0 或按拖拽；`minWidth: 320` / `maxWidth: 60%`；`handleDocumentPointerDown` 点外关闭；`getMaxWidth() = min(maxWidth, innerWidth*0.6)` | 移动档窄条 tap 打开全屏 + 关闭按钮 + 44px 触控 | `curtain-drawer` / `curtain-input` / `curtain-send-btn` / 手柄拖拽（桌面）、`useChatStream` 流式、`pushMessage`/`MAX_MESSAGES`、滚动跳底、键盘 a11y |
| `frontend/src/components/report/SectionEvidence.vue` | `.evidence-grid` 移动单列（24.B1）；EvidenceTable 经 `:evidence-data`/`:highlight-path`/`:graph-upstream` props 喂数据；导出按钮 | **基本不改**（仅在需要时确认 header 不溢出） | `section-evidence` testid、导出 table/graph、`handleSearchMiss/Hit` |
| `frontend/src/stores/report.js` | `weightsData` / `celltypeColorMap` / `graphUpstreamCelltype` / `highlightPath` / `evidenceData` / `geneGraphXml`；`expandCelltype` / `setHighlightPath` / `handleCelltypeClick` | **不修改**（CurtainDrawer 无 store 状态，聊天消息在组件本地 + `useChatStream`） | 全部现有 store 契约 |
| `frontend/src/composables/useBreakpoint.js` | 模块级 `ref()` 单例（24.0）：`isMobile`/`isTablet`/`isDesktop`/`current` | EvidenceTable 可复用判移动档 | 不改 |
| `frontend/playwright.config.ts` | mobile-iphone/mobile-pixel（`testMatch: /mobile-.*\.spec\.ts/`）；桌面三项目 `testIgnore` 同正则；`mobile-iphone` 钉 chromium | 新 spec 以 `mobile-` 前缀命名即自动归入 | 现有项目与 CI 排除逻辑 |
| `frontend/e2e/support/helpers/result-page.ts` | `mockResultPageApi` / `mockWeights` / `mockGeneGraph` / `createGeneGraphXml` | 直接复用；如需更富证据数据可扩 mock（可选） | 现有导出 |
| `frontend/e2e/support/helpers/mobile.ts` | `assertViewportIsMobile` / `tapByTestId` / `tapLocator` / `isMobile` 等 | 复用 | 现有导出 |
| `docs/mobile-contract.md` | 生效契约 | 引用依据，不修改 | 与实现一致防漂移 |

### EvidenceTable 触摸改造要点（防回归）

- **d3.drag 与 tap 的 touchstart 冲突（关键风险）**：`nodes.call(nodeDrag())` 的 `drag()` 会绑定 `touchstart.drag`——移动端 touchstart 会被 d3.drag 抢先，4px 阈值内置 `draggedThisGesture`。tap tooltip 需在 `drag` 事件之前或经 `draggedThisGesture` 守卫：tap 只显示 tooltip，不进入拖拽；一旦 `draggedThisGesture` 置位（拖动 >4px）则不应弹 tooltip。参照 24.0 UmapCanvas 的 `pendingTouchTap` 消费式 flag + 100ms 防抖先例。
- **tap/click 双触发**：tap 会合成 click。tooltip 走 `touchstart`，高亮走 click，两者天然共存；但 tooltip 需在下次 render（高亮重建 SVG）后正确处理（`applyFocus` 只重排不重建；render 全量重建会清掉 tooltip → 若高亮后 tooltip 消失可接受，或按 UmapCanvas 先例保持 tooltip 挂 `<body>` 不随 SVG 清除）。
- **横向滚动 + ResizeObserver 循环**：`render()` 读容器宽度；若移动档把 SVG 设为内容最小宽（> 容器宽），容器 `overflow-x: auto` 不改变容器自身宽度 → 不会触发 RO 循环（对照 24.B1 报告注释：contentHeight 由节点数驱动同理）。`resizeObserver` 已有 150ms debounce。
- **导出接口**：`defineExpose({ svgRef, render })` 被 SectionEvidence 导出表用；改动 `render()` 内 width 计算不得破坏导出（`inst.render()` 前置调用）。

### 测试要求

- **单元（Vitest + happy-dom）**：happy-dom 不应用 media query → 采用 24.B1 的**静态源码断言**风格（`readFileSync` + regex 抽取 `.vue`/CSS 源码块，断言 `@media (max-width: 767px)` 规则、`touchstart.tap`、`overflow-x: auto`、`min-height: 44px` 等）+ 挂载回归：
  - EvidenceTable：沿用 `EvidenceTable-story14_7` 挂载模式（`mountWithI18n` + `vi.mock('d3')` 链式代理 + `el-skeleton`/`el-empty` stubs）；`UmapCanvas-touch-basics.test.js` 的纯逻辑镜像 + 静态断言风格
  - WeightTable：沿用 `WeightTable.test.js`（`setActivePinia(createPinia())` + `store.$patch` + `store.expandCelltype = vi.fn()`，`mountWithI18n` 传同一 pinia）
  - CurtainDrawer：沿用 `CurtainDrawer-story18_C1.test.js`（`mountWithI18n(..., { attachTo: document.body })`，真实 store + `Object.defineProperty(window, 'innerWidth', { value: 390 })`，`trigger('touchstart'/'touchstart')` + `document.dispatchEvent`）；断点类断言用静态源码检查
  - 推荐新文件：`frontend/tests/unit/mobile-report-touch.test.js`（集中 24.B2 静态断言 + 挂载）
- **E2E（Playwright）**：新增 `frontend/e2e/mobile-report-touch.spec.ts`（`mobile-` 前缀 → 自动归入移动项目）。**必须阅读 `docs/e2e-test-pitfalls.md`**：
  - `page.route()` 在 `reload()` 后对非 GET 请求失效 → reload 后重新注册
  - 用 `Promise.all([waitForResponse, action])` 避免竞态
  - 唯一 email 保证并行安全；WebKit 排除逻辑不变
  - mock：`mockResultPageApi(page, taskId, task, clusters)` + `mockWeights(page, taskId)` + `createGeneGraphXml()`（保证 `filterEvidenceData`/`computeBestHomolo` 有匹配 celltype 的节点，evidence 由 gene-graph XML 派生——无独立 evidence 网络 mock，见 `result-page.ts`）
- **回归**：桌面视口（`≥1024px`）现有 1083+ 单元测试（基线 10 失败：LabDashboard-story15_7 / LabDashboard-ws-crash-fix / SubclusterPanel / story15_8）与桌面 e2e（result-page 32 个预先存在陈旧 spec 失败）不变，零新增失败。

### 已知风险

1. **d3.drag 吞 touchstart**：EvidenceTable tap tooltip 若不加守卫，会在 touchstart 即被拖拽分支接管 → 必须区分 tap/drag（`draggedThisGesture` + 消费式 flag）。
2. **横向滚动与节点位置**：若只加 CSS `min-width` 而 render() 仍用容器宽算 `getColumnX`，节点会集中在可视区左侧、右侧空荡 → 必须让 render() 使用有效内容宽（Task 1 已要求）。
3. **CurtainDrawer 全屏吸合**：`minWidth: 320` 的 `watch(drawerWidth)` 吸合逻辑在移动全屏下若被拖拽触发会把全屏误吸合为 0 → 移动档应固定全屏或禁用部分宽度拖拽。
4. **`100dvh` 与 URL 栏**：`height: 100vh` 移动端折叠工具栏可能遮挡底部（24.B1 已 defer 的既存问题）；本 story 全屏抽屉建议一并加 `100dvh` 回退（`height: 100dvh;` 前加 `100vh` 兜底），不改其它组件。
5. **与 24.B1 边界漂移**：若顺手改了 report-grid/Section* 布局会与 24.B1 冲突 → 本 story 严格只动 EvidenceTable/WeightTable/CurtainDrawer。
6. **契约漂移**：media query 断点值必须与 mobile-contract §1.2（`768px`/`1024px` 字面量）一致，勿自创断点。

### Project Structure Notes

- 修改既有文件：`frontend/src/components/result/EvidenceTable.vue`、`frontend/src/components/report/WeightTable.vue`、`frontend/src/components/report/CurtainDrawer.vue`。
- 新增单元测试（如需）：`frontend/tests/unit/mobile-report-touch.test.js`（集中静态断言 + 挂载回归）。
- 新增 e2e：`frontend/e2e/mobile-report-touch.spec.ts`。
- 可能更新：`frontend/src/i18n/locales/en-US.js` / `zh-CN.js`（仅当新增 `curtain.*` 文案）。
- 不新增 Pinia store、不新增 axios 客户端、不触碰 `backend/`、不触碰 UmapCanvas/报告域布局 CSS。

### References

| 来源 | 章节 | 内容 |
|------|------|------|
| [Source: epics-v2-architecture-overhaul.md §Epic 24] | Story 24.B2（L2811-2829） | 用户故事 + 完整 AC（EvidenceTable/WeightTable 触摸 + CurtainDrawer 移动全屏 + 报告域移动 E2E） |
| [Source: sprint-change-proposal-2026-08-04.md] | 4.1 提案 1（L121-124）+ 4.2（PRD §5.3）+ 4.3（UX-DR24） | Track B 划分、CurtainDrawer 窄条全屏规格、移动交互规则（表格横向滚动 + 抽屉全屏覆盖） |
| [Source: docs/mobile-contract.md] | §1 断点 / §2 useBreakpoint / §4 触摸先例 / §5 fixtures / §6 消费约定 | 断点字面量、`max-width: 767px` 写法、tap 先例、`mobile-` 前缀命名 |
| [Source: ux-design-specification.md] | §5.7 CurtainDrawer + §7.3 UX-DR24 | 抽屉规格（拖拽手柄/吸合/尺寸）+ 移动交互规则 + 44px |
| [Source: ARCHITECTURE-SPINE.md] | AD-36（L606-610） | 断点三档 + useBreakpoint 强制复用 + 共享组件触摸 24.0 完成 |
| [Source: prd.md] | §5.3 | 结果报告页布局 + 移动单列 + CurtainDrawer 窄条 |
| [Source: frontend/src/components/result/EvidenceTable.vue] | L230-260 / L350-438 / L540-566 | `COL_WIDTHS`/`getColumnX`、`render()` width 计算、hover tooltip、`nodeDrag` |
| [Source: frontend/src/components/report/CurtainDrawer.vue] | L130-145 / L284-295 / L442-671 | `minWidth/maxWidth` props、`getMaxWidth`、edge-zone/样式 |
| [Source: frontend/src/components/report/WeightTable.vue] | L15-52 / L85-110 | el-table 结构、`.weight-table` overflow、高亮样式 |
| [Source: frontend/tests/unit/*] | EvidenceTable-story14_7 / WeightTable / CurtainDrawer-story18_C1 / report-mobile-layout / UmapCanvas-touch-basics | 挂载模式、真实 store `$patch`、TouchEvent 派发、静态源码断言 |
| [Source: frontend/e2e/support/helpers/result-page.ts + mobile.ts] | 全文 | `mockResultPageApi`/`mockWeights`/`mockGeneGraph`/`createGeneGraphXml`；`assertViewportIsMobile`/`tapByTestId`/`tapLocator` |
| [Source: frontend/e2e/mobile-report-layout.spec.ts + mobile-hub.spec.ts] | 全文 | 移动报告页 mock/断言先例（`createTask` + `mockResultPageApi`） |
| [Source: AGENTS.md] | Critical Constraints | Pinia 仅限 ReportPage；无裸 axios；composable 单例模式 |
| [Source: docs/e2e-test-pitfalls.md] | 全文 | Playwright 坑点（route reload、Promise.all、唯一 email、WebKit） |

---

## Dev Agent Record

### Agent Model Used

deepseek-v4-flash (bmad-create-story) → deepseek-v4-flash (bmad-dev-story, 实现)

### Debug Log References

- 当前分支 `workerB`，HEAD `8b5e88a`（finish story24.B1），`baseline_commit` 已存在（8b5e88a，保留）
- 24.B1 已完成：report-grid 移动单列 + Section* 布局 + ReportHeader 44px；本 story 不重复
- EvidenceTable 现无任何 touch 处理：`mouseover/mousemove/mouseout` hover tooltip（L540-543），`nodes.call(nodeDrag())`（L627）的 d3.drag 绑定 touchstart——移动 tap 需处理冲突
- CurtainDrawer `getMaxWidth()`（L293-295）移动档返回 `min(maxWidth, 0.6*innerWidth)` → 需改为全屏；edge-zone（L3-15）仅 hover 显示，移动需 tap 打开
- WeightTable `.weight-table { overflow: hidden }`（L93）——移动横向滚动需确认不被裁剪

### Completion Notes List

- **AC1 EvidenceTable 触摸**：`MIN_CONTENT_WIDTH = 640` + `useBreakpoint().isMobile` 驱动 render 有效宽（`Math.max(rect.width, MIN_CONTENT_WIDTH)`），`@media (max-width: 767px)` 把容器改为 `overflow-x: auto`、`.evidence-svg` 固定 `640px`；节点 `touchstart.tap`（单指、`touches.length > 1` 取消、`stopPropagation`）→ 复用 `nodeTooltipHtml`+`tooltip.show`，100ms 防抖（`TAP_TOOLTIP_DELAY`）+ `draggedThisGesture` 守卫区分拖拽；svg 根 `touchstart.tap` 空白区隐藏；`cleanup()` 清定时器；click 高亮逻辑未动（tap 合成 click 自然触发）。
- **AC2 WeightTable 移动**：移动断点行/cell `min-height/height: 44px`（`:deep(.el-table__row)`）、`.weight-table { overflow-x: auto }` 放开横向滚动、`.weight-bar-cell` `min-height: 44px`（全局共享样式，FloatingPanel 同步受益）；`row-click → expandCelltype` + `weight-row-active` 高亮与 testid 全部保留。
- **AC3 CurtainDrawer 移动全屏**：`useBreakpoint().isMobile` → `getMaxWidth()` 返回 `window.innerWidth`；关闭态 `.curtain-edge-zone` 移动宽 `44px` 且 `@click="handleEdgeOpen"` 打开全屏；新增 `curtain-close-btn`（44×44，`data-testid="curtain-close-btn"`，CSS 移动档 `display:flex`/桌面 `display:none`）→ `handleKeyboardClose` 收起；`snapDrawer`/`drawerWidth` watch 移动档免 `minWidth:320` 误吸合（释放仅 全屏/收起 二态）；输入框/发送按钮移动 `min-height: 44px`；抽屉高度加 `100dvh` 兜底；新增 i18n `curtain.close`/`curtain.openFullscreen`（en-US+zh-CN）。
- **AC4 报告域移动 E2E**：新增 `frontend/e2e/mobile-report-touch.spec.ts`（`mobile-` 前缀自动归入 mobile-iphone/mobile-pixel），全 `page.route` mock（`mockResultPageApi`+`mockWeights`+`createGeneGraphXml`），`assertViewportIsMobile` 前置；三场景 ① 权重表行 tap → `weight-row-active` ② 证据表节点 tap → `.node-display-tooltip` visible + 空白 tap hidden ③ 抽屉窄条 tap → 全屏（宽≈视口）+ `curtain-close-btn` tap → 收起；两 project 共 6/6 通过。
- **AC5 桌面回归 + 全量验证**：全量单测 `--maxWorkers=4` → 1104 passed / 10 基线失败文件不变（LabDashboard-story15_7 / LabDashboard-ws-crash-fix / SubclusterPanel / story15_8）/ 17 skipped，零新增失败；`npm run lint` 通过；`npm run build` 通过；移动 E2E 全量 16/16（24.0/24.B1/24.B2）；桌面 result-page 相关 spec 34 failed 与基线 stash 对照完全一致（0 新增）。
- **实现中发现的 24.B1 边界缺口**：SectionCluster（SectionCluster.vue）在移动端两 cell 因 `.report-cell { flex:1 }`（flex-basis 0）在 auto-height 列内塌缩为 ~58px，WeightTable 容器被裁剪为 0px 高、UMAP square 同样塌缩——24.B1 只给 SectionEvidence/Subcluster 加了定高防护，漏了 Cluster。本 story 按同模式补 `.report-cell-right { height: 50vh; flex: none }` + `.report-cell-left { flex: none }`（AC2/AC4 必需，E2E 之前无法触达权重表）。属补完而非改写 24.B1 布局。

### File List

```
UPDATE frontend/src/components/result/EvidenceTable.vue
UPDATE frontend/src/components/report/WeightTable.vue
UPDATE frontend/src/components/report/CurtainDrawer.vue
UPDATE frontend/src/components/report/SectionCluster.vue        (移动定高防护，24.B1 缺口补完)
UPDATE frontend/src/i18n/locales/en-US.js                       (curtain.close / curtain.openFullscreen)
UPDATE frontend/src/i18n/locales/zh-CN.js                       (curtain.close / curtain.openFullscreen)
NEW   frontend/tests/unit/mobile-report-touch.test.js           (19 tests：AC1-3 静态断言 + 挂载)
NEW   frontend/e2e/mobile-report-touch.spec.ts                  (3 场景 × mobile-iphone/pixel = 6/6)
UPDATE _bmad-output/implementation-artifacts/sprint-status.yaml (24-B2 → in-progress → review)
```

## Change Log

- **2026-08-06 (Story 24.B2 创建)**
  - 创建 story：Track B（Report 域），仅依赖 24.0 契约；边界 = 24.B1 布局之外的表触摸 + 抽屉全屏 + 报告域移动 E2E
  - 契约来源：epics-v2-architecture-overhaul §Story 24.B2 + sprint-change-proposal 4.1/4.2/4.3 + docs/mobile-contract.md + UX-DR24
  - 基线：全量单测 1083 passed / 10 基线失败 / 17 skipped；移动 e2e 10/10（24.B1 末态）
- **2026-08-06 (Story 24.B2 实现)**
  - EvidenceTable：移动横向滚动容器（MIN_CONTENT_WIDTH=640）+ 单指 tap tooltip（100ms 防抖、drag/pinch 守卫、空白隐藏）；click 高亮保留
  - WeightTable：移动行/bar ≥44px + 横向滚动不裁剪；row-click→expandCelltype + weight-row-active 保留
  - CurtainDrawer：移动全屏（getMaxWidth=innerWidth）、edge-zone 44px tap 打开、新增 curtain-close-btn 44×44、输入/发送 ≥44px、100dvh 兜底、i18n close/openFullscreen
  - SectionCluster：补 24.B1 移动定高防护缺口（report-cell-right 50vh / left flex:none），否则 WeightTable 移动端 0 高不可用（AC4 必需）
  - 新增 `frontend/tests/unit/mobile-report-touch.test.js`（19 tests，AC1-3）+ `frontend/e2e/mobile-report-touch.spec.ts`（3 场景）
  - 验证：全量单测 1104 passed / 10 基线失败不变 / 17 skipped；lint clean；build ok；移动 E2E 16/16（含新 6/6）；桌面 result-page spec 34 failed 与基线 stash 一致（0 新增）
- **2026-08-06 (Story 24.B2 code review → done)**
  - 并行 adversarial 审查（Blind Hunter / Edge Case Hunter / Acceptance Auditor）：无 BLOCKER；1 decision + 11 patch + 3 defer + 8 dismissed
  - Decision：接受 SectionCluster 移动定高防护并写入 spec 约束例外（缺它 WeightTable 移动端 0px 高，AC2/AC4 不可达）
  - 11 patch 全部应用并验证：nodeDrag 降为桌面专用（修复 d3 `touch-action:none` 阻断横向滚动）；resize 重吸合移动全屏；搜索头 `min-width:640px`；`touchmove.tap` 取消 tooltip；edge-zone 点击打开仅移动档；E2E 新增 tap→高亮断言（两条路径节点隐藏）；挂载回归测试 stub rect 真实验证 3 节点 join；移动档统一 MIN_CONTENT_WIDTH=640；WeightTable td 去纵向 padding；handlePointerDown preventDefault 仅 mousedown；edge-zone 加 tabindex+keydown
  - 验证：全量单测 1104 passed / 10 基线失败不变（零新增）；lint clean；build ok；移动 E2E 16/16 通过（含新增高亮断言）；story 状态 review → done

### Review Findings

- [x] [Review][Decision] SectionCluster 改动超出「不触碰 Section* 布局 CSS」约束 — **已接受（2026-08-06）**：保留改动，spec 约束已显式记载该缺口补完例外。

- [x] [Review][Patch] EvidenceTable 移动端节点上横向滚动失效且水平滑动误弹 tooltip [frontend/src/components/result/EvidenceTable.vue:688] — **已修复**：`if (!isMobile.value) nodes.call(nodeDrag())`（d3-drag 的 `touch-action:none` 阻断 AC1 横向滚动；拖拽重排降为桌面专用）
- [x] [Review][Patch] CurtainDrawer 移动全屏在旋转/窗口 resize 后不恢复（残留部分宽度）[frontend/src/components/report/CurtainDrawer.vue:343] — **已修复**：`handleWindowResize` 移动档开启时重吸合到新视口宽
- [x] [Review][Patch] EvidenceTable 移动滚动容器内 sticky 搜索头横向滚走且与 640px 列不对齐 [frontend/src/components/result/EvidenceTable.vue:796] — **已修复**：移动档 `.evidence-header-bar { min-width: 640px }`
- [x] [Review][Patch] EvidenceTable tap tooltip 在防抖窗口后开始的拖拽/滑动中不取消 [frontend/src/components/result/EvidenceTable.vue:611] — **已修复**：svg 根 `touchmove.tap` → `clearPendingNodeTap()` + `tooltip.hide()`（镜像 UmapCanvas touchmove-cancel）
- [x] [Review][Patch] CurtainDrawer 桌面点击 edge-zone 现会打开抽屉，违反 AC5 桌面行为一致 [frontend/src/components/report/CurtainDrawer.vue:223] — **已修复**：`handleEdgeOpen` 加 `if (!isMobile.value) return`（strip 点击打开仅移动档）
- [x] [Review][Patch] E2E 未断言 tap→点击高亮（AC1「保留点击高亮」/AC4 措辞未覆盖）[frontend/e2e/mobile-report-touch.spec.ts:24] — **已修复**：AC1 场景新增断言——tap 后第二条路径节点 `gene-node-gene:AT1G01020`/`homolo-node-homolo:Os01g01020` 隐藏、被点节点保持可见
- [x] [Review][Patch] EvidenceTable 挂载回归测试因 happy-dom getBoundingClientRect=0 空跑（render 提前 return）[frontend/tests/unit/mobile-report-touch.test.js:239] — **已修复**：stub `getBoundingClientRect` 非零 rect，断言 3 个 `.node` 真正 join 进 SVG
- [x] [Review][Patch] MIN_CONTENT_WIDTH(640) 与 CSS `width:640px` 在 641-767px 视口不一致 [frontend/src/components/result/EvidenceTable.vue:383] — **已修复**：移动档统一用 `MIN_CONTENT_WIDTH`（640），消除 JS/CSS 双字面量分歧
- [x] [Review][Patch] WeightTable 移动 td 固定 height:44+padding 与 weight-bar-cell min-height:44 溢出 8px [frontend/src/components/report/WeightTable.vue:125] — **已修复**：td `padding-top/bottom: 0`，44px bar 精确适配 44px 内容盒
- [x] [Review][Patch] CurtainDrawer edge-zone 内手柄 tap 死区（touchstart preventDefault 抑制 click）[frontend/src/components/report/CurtainDrawer.vue:243] — **已修复**：`preventDefault` 仅 mousedown（touch 由 `touch-action:none` 抑制滚动，不再吞掉合成 click）
- [x] [Review][Patch] CurtainDrawer edge-zone `role="button"` 无 tabindex/键盘处理（inert ARIA）[frontend/src/components/report/CurtainDrawer.vue:6] — **已修复**：加 `tabindex="0"` + `@keydown.enter/.space.prevent`

- [x] [Review][Defer] CurtainDrawer 未处理 touchcancel → isDragging 卡死 [frontend/src/components/report/CurtainDrawer.vue:264] — deferred, pre-existing
- [x] [Review][Defer] 平板档 768-1023px EvidenceTable 三列挤压（24.B1 已接受平板沿用桌面 2×2，超出本 story 移动档范围）[frontend/src/components/result/EvidenceTable.vue:383] — deferred, pre-existing
- [x] [Review][Defer] CurtainDrawer 拖拽无多指 pinch 守卫（读取 touches[0]）[frontend/src/components/report/CurtainDrawer.vue:274] — deferred, pre-existing
