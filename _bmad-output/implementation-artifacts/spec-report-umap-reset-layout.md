---
title: 'ReportPage UMAP 重置视图 + 各模块布局自适应修复'
type: 'feature'
created: '2026-08-03'
status: 'done'
review_loop_iteration: 0
context: []
baseline_commit: '6ce32f2035386c0e86698fbf1a4730d122865edc'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** ReportPage 上多个可视化组件存在布局与交互缺陷：① 所有 UMAP 无法通过显式按钮一键恢复初始视图（把数据重心移回视图中心、缩放系数归 1）；② subcluster-umap 未填满 panel-area 的高度；③ WeightTable / BestHomoloTable 未等分 report-cell-right 的宽度，且 el-table 内部 el-scrollbar 展示内容未填满 report-cell-right 的高度；④ graph-svg 未填满 evidence-right 的高度；⑤ EvidenceTable 未填满 evidence-left 的高度。

**Approach:** 在 UmapCanvas（全量/簇 UMAP）上增加浮动"重置视图"按钮并强化 `resetView()`（计算数据重心 translate 至视图中心、缩放 k=1）；给 SubclusterPanel 的 canvas 补上与 UmapCanvas 一致的 zoom/pan 能力并加同款重置按钮，使其同样满足"重心居中 + 重置缩放"；同时修正各组件 CSS 百分比高度/宽度链（`height:100%` + `min-height:0` + `min-width:0`），让 el-table（内部 el-scrollbar）、graph-svg、evidence-table 填满各自容器，并让 subcluster-umap 自适应 panel-area 高度。

## Boundaries & Constraints

**Always:**
- 新增文案必须走 i18n（新增 `umap.resetView` 键，en-US + zh-CN 双写），图标用 `@element-plus/icons-vue` 的 `Aim`。
- UmapCanvas 既有缩放/平移/图例/导出逻辑不得回归；`resetView` 仅改变视图变换，不销毁渲染状态。
- 表格填满容器通过 el-table 的 `height="100%"` 与父链 `min-height:0` 实现，不修改 Element Plus 源码。
- 遵循 AGENTS.md：不引入新 Pinia store、不新增注释、复用 `apiClient`（本次无网络调用）。
- subcluster-umap 保持"数据自身坐标空间 + 均值居中"的渲染语义，仅新增交互与尺寸适配。

**Ask First:**
- 无。若实现中发现必须重构 el-table 尺寸计算（而非 CSS 链修复）才能达成③，则 HALT 征询。

**Never:**
- 不引入第三方布局/可视化库。
- 不改变 SectionOverview / SectionCluster / SectionEvidence 的组件层级与数据流。
- 不给 subcluster-umap 引入共享全局状态（保持组件局部状态）。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| UMAP 已加载，点击重置 | displayPoints > 0，用户已平移/缩放 | 数据重心回到视图中心，缩放系数归 1 | zoom 未挂载时静默 no-op |
| UMAP 为空 / 加载中 / 出错 | displayPoints 为空或 loading/error | 重置按钮隐藏（与 canvas v-show 条件一致） | — |
| 簇切换（filterCluster 变化） | 新 filter，画布重建 | 视图回到初始 fit，重置按钮随新数据出现 | 复用既有 resetZoom/cleanup 流程 |
| 重新生成 subcluster UMAP | 新 data 到达，canvas 重建 | 视图回到初始居中（identity），zoom 归 1 | zoomBehavior 对新建 canvas 重新 attach |
| 行高小于内容最小高度 | 容器高度受限 | 内部滚动出现，容器不被内容撑大（无 ResizeObserver 死循环） | — |

</frozen-after-approval>

## Code Map

- `frontend/src/components/result/UmapCanvas.vue` -- 全量/簇 UMAP：加重置按钮、强化 resetView、defineExpose 暴露
- `frontend/src/components/report/SubclusterPanel.vue` -- subcluster canvas：d3 zoom/pan + 重置按钮 + 渲染高度改用 rect.height
- `frontend/src/components/report/SectionSubcluster.vue` -- `.panel-area` 高度链（.subcluster-panel 填满）
- `frontend/src/components/report/WeightTable.vue` -- el-table `height="100%"` + 包装器高度/宽度链
- `frontend/src/components/report/BestHomoloTable.vue` -- 同上
- `frontend/src/assets/report-grid.css` -- `.sub-grid` 等分宽度 + `min-width:0/min-height:0`
- `frontend/src/components/GeneCelltypeGraph.vue` -- `.gene-celltype-graph` 去掉 aspect-ratio，填满 evidence-right
- `frontend/src/components/result/EvidenceTable.vue` -- 移除 `max-height: 500px`，填满 evidence-left
- `frontend/src/i18n/locales/en-US.js` / `frontend/src/i18n/locales/zh-CN.js` -- 新增 `umap.resetView`

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/components/result/UmapCanvas.vue` -- 加浮动重置按钮 + 强化 `resetView()`（重心居中、k=1）+ `defineExpose({ resetView })`
- [x] `frontend/src/components/report/SubclusterPanel.vue` -- canvas 加 d3 zoom/pan（含 dblclick 重置）、浮动重置按钮、`renderSubclusterUmap` 高度改用 rect.height、新增 `.subcluster-umap-wrap` 容器
- [x] `frontend/src/components/report/SectionSubcluster.vue` -- `.subcluster-body`/`.panel-area` 增加 min-height:0，`.subcluster-panel` 填满 panel-area
- [x] `frontend/src/components/report/WeightTable.vue` + `BestHomoloTable.vue` -- el-table `max-height="100%"` → `height="100%"`；包装器 `height:100%; min-width:0; overflow:hidden`
- [x] `frontend/src/assets/report-grid.css` -- `.sub-grid` 加 `grid-template-rows: minmax(0,1fr)` 与 `.sub-grid > * { min-width:0; min-height:0 }`
- [x] `frontend/src/components/GeneCelltypeGraph.vue` -- `.gene-celltype-graph` 改为 `width:100%; height:100%`（移除 aspect-ratio 1/1）
- [x] `frontend/src/components/result/EvidenceTable.vue` -- `.evidence-table-container` 移除 `max-height:500px`
- [x] `frontend/src/i18n/locales/en-US.js` + `zh-CN.js` -- 新增 `umap.resetView`（"Reset View"/"重置视图"）

**Acceptance Criteria:**
- Given 任一 UMAP 有数据，when 用户点击重置按钮，then 数据重心（均值点）位于视图中心且缩放系数为 1；无数据/加载/出错态下按钮不渲染。
- Given subcluster UMAP 生成成功，when 调整窗口大小，then canvas 铺满 panel-area 高度（backing store 与显示尺寸一致，不拉伸变形）。
- Given ReportPage 加载完成，when 查看 Row2，then WeightTable 与 BestHomoloTable 在 report-cell-right 内等宽各占 50%，且各自表格内容区（el-scrollbar）填满所在半区高度、超出可滚动。
- Given Row3 加载完成，when 查看，then graph-svg 填满 evidence-right 高度、EvidenceTable 填满 evidence-left 高度。
- Given 用户对任一 UMAP 平移/缩放后，when 点击重置按钮，then 回到重心居中 + 缩放 1（幂等，重复点击无副作用）。

## Spec Change Log

- 2026-08-03 — step-04 review（Blind Hunter + Edge Case Hunter）。触发补丁（patch，无 spec 回环）：
  - BH#1/E2: SubclusterPanel 画布改为 height:100% 后无 ResizeObserver，重排时 backing store/scale 过期且零尺寸渲染无重试 → 新增 ResizeObserver 观察 canvas，尺寸变化时重渲染；onUnmounted 断开。
  - BH#2: resetView 不再恢复 zoomIdentity 单例，导致 reset 后 resize 不再自动重心居中 → 引入 `homeTransform` 追踪（render() 中当前 transform 等于上次 home 时重新居中；filterCluster watcher 与 cleanup() 重置为 null）。
  - BH#4: `cssHeight = rect.height || Math.min(rect.width, 360)` 兜底为死代码 → 简化为 `rect.height`。
  - 附带：SubclusterPanel 重渲染仅在 canvas 元素重建时重置 home transform，resize 重渲染保留用户 pan/zoom。
  - defer: SubclusterPanel 缺 UMAP_1/UMAP_2 长度守卫、每次生成双渲染 → 记入 deferred-work.md。
  - 其余发现（height 链脆弱、pre-render 空窗、模块级状态、global .sub-grid 规则、短视口嵌套滚动等）经核对为误读或非实际路径，reject。
- 2026-08-03 — 用户反馈跟进：`subcluster-empty` 空态未填满 panel-area 高度 → 给空态 div 加 `flex:1; min-height:0; display:flex` 居中 el-empty，与画布有数据时占用一致。

## Design Notes

Element Plus el-table 的 `.el-table__inner-wrapper` 为 `height:100%` 的 flex 列、`.el-table__body-wrapper` 为 `flex:1`，内部 `.el-scrollbar` 的高度由 `scrollbarStyle` 计算。当只传 `max-height="100%"` 时 EP 计算 `calc(100% - 0px)` 但父链高度为 fit-content（非 definite），滚动区坍缩为内容高度 → 表格下方留白。改为 `height="100%"` 后 EP 对根元素设 `height:100%`、滚动区设 `height:100%`，配合父链 definite 高度即可填满。因此所有父级（report-cell-right → sub-grid → weight-table/best-homolo-table）必须形成 `height:100% + min-height:0` 链。

UmapCanvas `resetView()` 现仅设 identity：非 globalExtent 模式下 scale 域已均值居中，identity 等价于重心居中；但 ReportPage 使用 globalExtent（域为全局 extent，非均值居中），identity 会把"全局中心"而非"数据重心"置于中心。故强化为：用 `_renderXScale/_renderYScale` 计算当前数据均值的像素坐标，构造 `translate(W/2 - x(mean), H/2 - y(mean))`（k=1）再应用。

SubclusterPanel 原 canvas 无交互，直接新增 d3.zoom（scaleExtent [0.2,10]）并在每次渲染时 `select(canvas).call(zoomBehavior)` 重新 attach（canvas 因 v-if 可能重建）；dblclick 置为 reset（与 UmapCanvas 一致）。渲染存储尺寸改用 `rect.height`（替换原 `Math.min(rect.width,360)` 硬编码），配合 CSS `flex:1; min-height:0` 填满 panel-area。

## Verification

**Commands:**
- `npm run lint` -- expected: 无新增 error（--fix 后通过）
- `npx vitest run tests/unit/UmapCanvas.test.js tests/unit/SubclusterPanel.test.js tests/unit/WeightTable.test.js tests/unit/BestHomoloTable.test.js` -- expected: 全绿
- `npm run build` -- expected: 构建成功
- `npx playwright test tests/e2e/report-page.spec.ts --project=chromium` -- expected: 报告页 E2E 通过

**Manual checks (if no CLI):**
- `npm run dev` 打开 `/result/:taskId`：确认 3 个 UMAP 右上角均有重置按钮，拖动/滚轮缩放后点击可恢复"重心居中 + 缩放 1"；Row2 两表等宽且内容区填满；Row3 图谱与证据表填满各自半区；subcluster 画布铺满 panel-area。

## Suggested Review Order

**UMAP 重置视图（重心居中 + 缩放归 1）**

- 设计意图入口：重置时用当前 scale 把数据均值放到视图中心，缩放 k=1
  [`UmapCanvas.vue:884`](../../frontend/src/components/result/UmapCanvas.vue#L884)

- home transform 计算（scales 未就绪时回退 identity）
  [`UmapCanvas.vue:864`](../../frontend/src/components/result/UmapCanvas.vue#L864)

- render() 中"仍在 home"时跨 resize 保持重心居中（修复 reset 后重排回归）
  [`UmapCanvas.vue:461`](../../frontend/src/components/result/UmapCanvas.vue#L461)

- 簇切换重置 homeTransform，避免新簇不居中
  [`UmapCanvas.vue:948`](../../frontend/src/components/result/UmapCanvas.vue#L948)

- 浮动重置按钮（仅数据存在时渲染）
  [`UmapCanvas.vue:52`](../../frontend/src/components/result/UmapCanvas.vue#L52)

- subcluster canvas 新增 d3 zoom/pan 与重置（同 UmapCanvas 语义）
  [`SubclusterPanel.vue:210`](../../frontend/src/components/report/SubclusterPanel.vue#L210)

**subcluster 高度自适应 panel-area**

- backing store 高度改读 rect.height，画布铺满 wrap
  [`SubclusterPanel.vue:219`](../../frontend/src/components/report/SubclusterPanel.vue#L219)

- ResizeObserver：尺寸变化重渲染且保留用户视角（修复重排后画布陈旧）
  [`SubclusterPanel.vue:302`](../../frontend/src/components/report/SubclusterPanel.vue#L302)

- panel-area 高度链补 min-height:0
  [`SectionSubcluster.vue:143`](../../frontend/src/components/report/SectionSubcluster.vue#L143)

**Row2 表格等分宽度 + el-scrollbar 填满高度**

- sub-grid 等分 + min-width:0/min-height:0（grid 项默认 min-width:auto 会撑破 1fr）
  [`report-grid.css:75`](../../frontend/src/assets/report-grid.css#L75)

- el-table height="100%"（EP 内部滚动区随之填满），包装器 overflow:hidden
  [`WeightTable.vue:21`](../../frontend/src/components/report/WeightTable.vue#L21)

- BestHomoloTable 同款处理
  [`BestHomoloTable.vue:22`](../../frontend/src/components/report/BestHomoloTable.vue#L22)

**Row3 图谱 / 证据表填满各自半区**

- 去掉 aspect-ratio:1/1，改为 height:100% 填满 evidence-right
  [`GeneCelltypeGraph.vue:728`](../../frontend/src/components/GeneCelltypeGraph.vue#L728)

- 移除 max-height:500px 上限，填满 evidence-left
  [`EvidenceTable.vue:709`](../../frontend/src/components/result/EvidenceTable.vue#L709)

**i18n**

- resetView 双语文案
  [`en-US.js:145`](../../frontend/src/i18n/locales/en-US.js#L145) ·
  [`zh-CN.js:138`](../../frontend/src/i18n/locales/zh-CN.js#L138)
