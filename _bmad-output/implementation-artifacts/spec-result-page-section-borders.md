---
title: '为结果页 4 个 Section 添加细线边框（卡片化分组）'
type: 'feature'
created: '2026-07-03'
status: 'done'
baseline_commit: '39cde7f51a0f37ecb222f783a0d034fd946818ae'
context:
  - 'frontend/src/assets/report-grid.css'
  - 'frontend/src/assets/design-tokens.css'
  - 'frontend/src/views/ReportPage.vue'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 当前 `/result/:taskId` 报告页（ReportPage）的 4 个 Section（Overview / Cluster / Evidence / Subcluster）之间只有一条 `border-bottom` 行间分隔线，每个 Section 内部子面板（UMAP、表格、MetaInfo 等）完全无边界。在浅灰背景（`--color-bg: #F8FAFC`）下整体观感松散，论文配图也缺少清晰分块。

**Approach:** 把现有 `.report-row-inner` 的「单边下边框」升级为「四边 1px 边框 + 白色卡片背景 + 行间外边距」，使每个 Section 视觉上成为一个独立卡片，保留最后一节无下边框的规则不变。仅改全局 CSS，不动组件文件。

## Boundaries & Constraints

**Always:**
- 边框宽度 `1px solid`，颜色 `var(--color-border)`（与现有行间分隔线完全一致）
- 卡片背景 `var(--color-surface)`（白色），与页面背景 `#F8FAFC` 形成轻对比
- 最后一行 Section（`:last-child .report-row-inner`）仍不显示下边框（避免页面底部双线/封死感）
- 仅修改 `frontend/src/assets/report-grid.css` 一个文件
- 不影响 UmapCanvas 的 `aspect-ratio: 1 / 1`、表格列布局、组件事件
- `.report-row-inner` 必须使用 `box-sizing: border-box`，否则 1px border + 16px padding 会让每行超出 grid 列 34px（在 content-box 默认下）
- 行内 `padding` 水平方向 ≤ 12px，以保证子网格（`.sub-grid` 50:50）内 `WeightTable` / `CandidateList` / `BestHomoloTable` 仍有足够宽度容纳内容（celltype 长名称、`init_weight` 列等）

**Ask First:**
- 是否需要给卡片加圆角（`--radius-md`）或阴影（`--shadow-sm`）—— 当前规格默认**不加**以保持简洁论文风
- 是否需要调整现有 `gap: 0 16px` 或新增 `margin-bottom`—— 当前规格默认新增 `margin-bottom: 16px`

**Never:**
- 不修改 `SectionOverview` / `SectionCluster` / `SectionEvidence` / `SectionSubcluster` 任何 Vue 组件
- 不修改 `ReportPage.vue` 模板结构（HTML 不变）
- 不引入新的 CSS token（不新增 `--color-section-border` 之类）
- 不改变打印样式（`print.css`）与现有响应式断点
- 不影响 `Row 1/2/3` 之间已有的视觉分隔含义（行内分隔线由新的卡片外边距隐式承担）

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| HAPPY_PATH | 正常加载已 finished 任务的 ReportPage | 4 个 Section 各显示为白底带 1px 边框卡片，Section 间有 ~16px 间距，最后一节无下边框 | N/A |
| EDGE_LAST_ROW | 第 4 节（Subcluster）渲染 | 该卡片有上边框 + 左右边框，无下边框 | N/A |
| EDGE_LOADING | `store.loading === true` | 仍走 `<el-skeleton>` 分支，不渲染 `.report-row-inner`，不受影响 | N/A |
| EDGE_ERROR | `store.error` 非空 | 走 `<el-empty>` 分支，不渲染网格 | N/A |
| EDGE_PRINT | 用户触发打印（`@media print`） | 卡片样式在打印场景下保持可见、不溢出页面（依赖现有 `print.css`，本规格不重写） | N/A |

## Code Map

- `frontend/src/assets/report-grid.css` — **唯一改动文件**；当前定义 `.report-row-inner { border-bottom: 1px solid var(--color-border); }`，需扩展为四边卡片
- `frontend/src/views/ReportPage.vue` — `import '@/assets/report-grid.css'`，HTML 结构不变
- `frontend/src/assets/design-tokens.css` — `--color-border: #E2E8F0`、`--color-surface: #FFFFFF` 来源（只读，不改）
- `frontend/src/components/report/Section*.vue` — 4 个 Section 组件，本规格**不改**

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/assets/report-grid.css` -- 将 `.report-row-inner` 改为 `box-sizing: border-box` + `padding: 16px 12px`（16 垂直 / 12 水平）+ `border: 1px solid var(--color-border)` + `background: var(--color-surface)` + `margin-bottom: 16px` -- 形成四边卡片且不溢出 grid 列、不挤压子网格
- [x] `frontend/src/assets/report-grid.css` -- 将 `.report-row:last-child .report-row-inner` 改为 `border-bottom: 1px solid transparent;`（单一声明，避免对上方 shorthand 的 cascade 依赖） -- 防止最后一节底部双线
- [x] `frontend/src/assets/report-grid.css` -- 移除当前 `.report-row-inner` 上遗留的 `border-bottom` 规则（已被新 shorthand 取代） -- 避免重复分隔
- [x] `frontend/src/views/ReportPage.vue` -- 确认 `import '@/assets/report-grid.css'` 仍存在且唯一（不改代码，仅核验） -- 确保样式被加载

**Acceptance Criteria:**
- Given 已完成任务的 ReportPage 加载正常且 `store.loading === false && !store.error`，when 渲染 4 个 Section，then 每个 `.report-row-inner` 视觉上呈现为「白色卡片 + 1px `#E2E8F0` 四边边框」，Section 之间有约 16px 垂直间距
- Given 第 4 个 Section（Subcluster）渲染时，when 检查其 `.report-row-inner` 实际盒模型，then 上 / 左 / 右边框可见，下边框不可见（避免页面底部封闭感）
- Given 用户在 1024px 屏幕宽度下打开报告页（`min-width: 1024px` 设计基线），when 浏览器缩放至 100%，then 4 个卡片水平对齐，左右外边距与原 `.report-grid { padding: 0 24px }` 一致，无水平溢出
- Given `store.loading === true` 或 `store.error` 非空，when 渲染，then 报告页走 loading/error 分支，不渲染卡片网格，本规格样式不参与
- Given 任一 Section 子组件（UmapCanvas、EvidenceTable、CandidateList 等），when 检查其内部 DOM 与交互事件，then 行为与改动前一致（UMAP 1:1、表格可排序、点击高亮等不受影响）

## Spec Change Log

<!-- Append-only. Populated by step-04 during review loops. Do not modify or delete existing entries.
     Each entry records: what finding triggered the change, what was amended, what known-bad state
     the amendment avoids, and any KEEP instructions (what worked well and must survive re-derivation).
     Empty until the first bad_spec loopback. -->

### 2026-07-03 — loopback #1 (bad_spec: box-sizing + sub-grid width)

**Triggering findings (from edge case hunter):**
- MAJOR-1: `.report-row-inner` lacks `box-sizing: border-box`; default `content-box` + new `border: 1px` + `padding: 16px` causes each row to overflow its grid column by 34px horizontally.
- MAJOR-2: `padding: 16px` all sides squeezes `.sub-grid` (50:50) cells by ~32px combined, pushing `WeightTable.init_weight` to wrap and long `CandidateList` celltype names into ellipsis at 1024px baseline.
- MINOR-1 (blind hunter #3): `border-bottom-color: transparent` is fragile (depends on cascade order with the shorthand above).

**Amendment:**
- Added `box-sizing: border-box` to `.report-row-inner` Always-rule (line under `## Boundaries & Constraints`).
- Changed `padding: 16px` to `padding: 16px 12px` (preserves card breathing room while restoring ~24px per sub-cell vs full 16px all-sides; 8px reduction vs zero-horizontal-padding baseline).
- Changed `:last-child .report-row-inner` rule to explicit `border-bottom: 1px solid transparent;` (single declaration, no cascade-order dependency).
- Updated Tasks to reflect `box-sizing: border-box` addition and 12px horizontal padding.

**Known-bad state avoided:**
- Horizontal overflow of every `.report-row-inner` by 34px on 1024px viewport baseline.
- Sub-grid child components losing readability (wrap/ellipsis) under the new card chrome.
- Last-row `transparent` override silently regressing if any future selector increases specificity above `.report-row:last-child .report-row-inner`.

**KEEP instructions (must survive re-derivation):**
- Keep `var(--color-border)` (not `--color-border-light`/`--color-border-strong`) — consistency with existing row separator.
- Keep `var(--color-surface)` for card background — intentional light contrast vs `--color-bg`.
- Keep `margin-bottom: 16px` (not changing to `row-gap` on `.report-grid`) — preserves design rationale of explicit per-card spacing.
- Keep 12px horizontal padding as the upper bound (don't increase to 16px without re-checking sub-grid width impact).

## Design Notes

**为什么用 `border` 而非 `outline`：** `outline` 不占据盒模型空间，会与现有 `padding: 16px 0` 冲突；`border` 自然参与盒模型，与子组件宽度计算一致。

**为什么最后一行用 `transparent` 而非 `border-bottom: none`：** 保持盒模型 4 边对称，便于未来插入「折叠/展开最后一节」等交互时直接切色；`border: 1px solid` 与 `border-bottom: none` 混用会令某些 Flex 子项对齐偏移。

**卡片外边距 `margin-bottom: 16px` 的依据：** 与现有 `.report-grid { gap: 0 16px }`（列间距）与 `.report-row-inner { padding: 16px 0 }`（行内 padding）数值对齐，形成视觉节奏统一。

## Verification

**Commands:**
- `cd frontend && npm run lint` -- expected: 无新增 error；已有 warning 数量不变
- `cd frontend && npm run build` -- expected: 构建成功，无 CSS 报错
- `cd frontend && npx vitest run tests/unit/` -- expected: 现有单元测试通过（本次未改组件，测试应零回归）

**Manual checks (if no CLI):**
- 启动 dev server，访问任一已 finished 任务的 `/result/:taskId`
- 截图比对：4 个 Section 应呈现为独立卡片，最后一节无下边框
- 检查 Section 子面板（UMAP、WeightTable、CandidateList 等）交互正常：拖动、点击、排序、矢量导出按钮等
- DevTools 检查任一 `.report-row-inner`：computed `border` 应为 `1px solid rgb(226, 232, 240)`，最后一行 `border-bottom-color` 为 `rgba(0, 0, 0, 0)`

## Suggested Review Order

**卡片化核心规则（reviewer 起点）**
- 唯一改动文件：`.report-row-inner` 的盒模型四要素（box-sizing + padding + border + bg + margin）。
  [`report-grid.css:26`](../../frontend/src/assets/report-grid.css#L26)
- 最后一节的盒模型对称下边框，避免底部封死。
  [`report-grid.css:39`](../../frontend/src/assets/report-grid.css#L39)

**子网格宽度保留（loopback 后调整）**
- 水平 padding 12px 替代 16px，给 WeightTable/CandidateList/BestHomoloTable 留出可读宽度。
  [`report-grid.css:31`](../../frontend/src/assets/report-grid.css#L31)

**未触碰（核验项）**
- 容器层 `.report-grid` 与父行 `.report-row` 保持原状；CSS import 在 ReportPage.vue 第 97 行。
  [`report-grid.css:10`](../../frontend/src/assets/report-grid.css#L10)