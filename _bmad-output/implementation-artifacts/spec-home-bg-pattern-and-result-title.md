---
title: 'Home-only background pattern + centered result page title'
type: 'feature' # feature | bugfix | refactor | chore
created: '2026-08-10'
baseline_commit: 'cd0cfecfad2447553b751198796141d45cb1e654'
status: 'done' # draft | ready-for-dev | in-progress | in-review | done
review_loop_iteration: 0 # incremented by step-04 before each review loopback
context: [] # optional: `{project-root}/`-prefixed paths to project-wide standards/docs the implementation agent should load. Keep short — only what isn't already distilled into the spec body.
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 全局固定定位的细胞图案背景层 `.bg-cells` 在 App.vue 中对所有路由可见，导致 `/try`、`/cite`、`/gene-table`、`/result/:taskId` 等非首页也出现背景图案；同时结果页头部标题（`Results - sub_adata_TEST` 形式）位于返回按钮与导出按钮之间时文本左对齐，没有水平居中。

**Approach:** 将 `.bg-cells` 的渲染用路由守卫条件限制为仅 Landing（`/`）路由；将 ReportHeader 布局从 flex 改为三列等宽 grid，使标题在头部真正水平居中（不受左右按钮宽度差异影响），同时保留超长标题的省略号截断与移动端单行换行行为。

## Boundaries & Constraints

**Always:**
- 不改变图案本身的样式（SVG data URI、repeat、size、z-index、pointer-events 均保留）。
- `.bg-cells` 的可见性必须以 `useRoute()` 的 `name === 'Landing'` 判定，不能用本地存储或全局开关。
- ReportHeader 保留全部现有 data-testid（`report-header`、`report-back-btn`、`report-header-title`、`report-export-pdf-btn`）。
- 移动端（≤767px）行为保持：标题独占一行、左右按钮 ≥44×44px 触摸目标。
- 跟随仓库既有单元测试同步更新（`report-mobile-layout.test.js` 中针对 `.header-title` 基块的 CSS 断言）。
- 纯 CSS/模板改动，不触碰后端、i18n 文案或 Pinia store。

**Ask First:** 无（均为纯视觉调整，无需要人工决策的架构问题）。

**Never:**
- 不把图案搬进某个页面组件内（避免重复注入和布局耦合）。
- 不修改 GeneTablePage 的表格半透明 wash 数值——纯色背景下它们仍构成可读的斑马纹，只需更新失效的注释。
- 不引入新的依赖、不新增全局状态。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 首页渲染 | 路由 `/` (Landing) | `.bg-cells` 渲染，背景图案可见 | 无 |
| 非首页渲染 | 路由 `/try`、`/cite`、`/gene-table`、`/result/:taskId`、`/admin` | `.bg-cells` 不渲染，页面为纯色 `--color-bg` | 无 |
| 结果页桌面端 | 标题较短（如 `Results - sub_adata_TEST`） | 标题文本在头部水平居中，返回/导出按钮各占左右 | 无 |
| 结果页超长标题 | 标签很长 | 标题在中间列内以省略号截断，不挤压左右按钮 | 无 |
| 结果页移动端 ≤767px | 窄视口 | 标题独占一行并居中；按钮保持 44px 触摸目标 | 无 |

</frozen-after-approval>

## Code Map

- `frontend/src/App.vue` -- 全局 `.bg-cells` 背景层定义与渲染；需按路由条件显隐
- `frontend/src/router/index.js` -- 路由定义，`/` 的 `name: 'Landing'` 作为判定依据（只读参考）
- `frontend/src/components/report/ReportHeader.vue` -- 结果页头部；`.header-title` 居中与布局改造
- `frontend/tests/unit/report-mobile-layout.test.js` -- 针对 `.header-title` 基块 CSS 的静态断言，需同步更新
- `frontend/src/views/GeneTablePage.vue` -- 含引用背景图案的失效注释，需轻量清理（不改 CSS 值）

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/App.vue` -- 引入 `useRoute()`，给 `.bg-cells` div 加 `v-if="route.name === 'Landing'"` -- 使图案仅首页可见
- [x] `frontend/src/components/report/ReportHeader.vue` -- `.report-header` 改为 `display: grid; grid-template-columns: 1fr 1fr 1fr;`，`.header-title` 加 `text-align: center;` 并保留 `min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;`，左右侧 `justify-self: start/end`；移动端 media query 改为 `display: flex; flex-wrap: wrap; justify-content: space-between;` 且标题 `order: 2; flex-basis: 100%; text-align: center;` -- 标题真正水平居中且不回归移动端布局
- [x] `frontend/tests/unit/report-mobile-layout.test.js` -- 更新 "title keeps ellipsis..." 断言：基块改为断言 grid 布局 + `text-align: center` + 省略号规则；保留移动端 44px 按钮断言 -- 测试与新的居中布局保持一致
- [x] `frontend/src/views/GeneTablePage.vue` -- 更新表体透明背景相关注释（不再有全局背景图案）-- 避免失效注释误导后续维护

**Acceptance Criteria:**
- Given 打开 `/`（Landing），when 查看页面背景，then 细胞图案可见。
- Given 打开 `/try`、`/cite`、`/gene-table` 或任意 `/result/:taskId`，when 查看页面背景，then 无图案，为纯色 `--color-bg`。
- Given 结果页桌面端，when 查看头部，then `Results - <label>` 标题文本相对整个头部水平居中（左右按钮宽度差异不影响居中）。
- Given 结果页移动端（≤767px），when 查看头部，then 标题独占一行且居中，返回/导出按钮 ≥44×44px。
- Given `npm test`，when 运行单元测试，then 全部通过（含更新后的 ReportHeader 断言）。

## Spec Change Log

## Design Notes

选型理由：原布局为 `display: flex; justify-content: space-between`，标题 `flex: 1` 会吃掉左右按钮之间的全部剩余空间，文本左对齐紧贴返回按钮，视觉上明显偏左。若仅加 `text-align: center`，由于左右按钮宽度不同（返回按钮较窄、导出按钮较宽），标题会相对头部中心偏移约 20px，仍不够"正中"。三列等宽 grid（`1fr 1fr 1fr`）把标题放在正中间的轨道里，左右各占 1fr，标题始终相对整个头部精确居中；超长标题在中间轨道内由 `min-width: 0` + `overflow: hidden` + `text-overflow: ellipsis` 截断。移动端改回 flex-wrap 让标题换行独占一行，避免 grid 在窄屏下挤压按钮。

## Verification

**Commands:**
- `npm test` -- expected: 全部单元测试通过（含更新后的 report-mobile-layout 断言）
- `npm run lint` -- expected: 无新增 lint 错误
- `npm run build` -- expected: 构建成功

**Manual checks (if no CLI):**
- `npm run dev` 后访问 `/`（图案可见）、`/try`、`/cite`、`/gene-table`、`/result/:taskId`（纯色背景）。
- 结果页桌面与移动宽度下检查标题居中、省略号与按钮布局。

## Suggested Review Order

**背景图案仅首页显示**

- 入口：图案层按 Landing 路由条件显隐，其余页面为纯色背景
  [`App.vue:5`](../../frontend/src/App.vue#L5)

- useRoute 接线，模板判定与 script 一致
  [`App.vue:61`](../../frontend/src/App.vue#L61)

**结果页标题水平居中**

- 三列等宽 grid 让标题轨道恒居中，不受左右按钮宽度差影响
  [`ReportHeader.vue:68`](../../frontend/src/components/report/ReportHeader.vue#L68)

- 标题文本居中对齐，保留省略号截断规则
  [`ReportHeader.vue:87`](../../frontend/src/components/report/ReportHeader.vue#L87)

- 移动端回退 flex-wrap：标题独占一行并居中，按钮保持 44px 触摸目标
  [`ReportHeader.vue:116`](../../frontend/src/components/report/ReportHeader.vue#L116)

**测试与注释同步**

- 基块断言改为 grid 布局 + 居中 + 省略号
  [`report-mobile-layout.test.js:228`](../../frontend/tests/unit/report-mobile-layout.test.js#L228)

- 新增移动端标题换行居中断言
  [`report-mobile-layout.test.js:241`](../../frontend/tests/unit/report-mobile-layout.test.js#L241)

- 清理引用已移除背景图案的失效注释（未改 CSS 值）
  [`GeneTablePage.vue:319`](../../frontend/src/views/GeneTablePage.vue#L319)
