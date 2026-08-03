---
title: '全站视觉打磨 — 加大字号 + 丰富排版与质感'
type: 'feature'
created: '2026-08-03'
status: 'done'
baseline_commit: '4ab68ab8a1721bbd80d7d42edf505148a75d260e'
review_loop_iteration: 0
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 全站字体偏小（正文 14px、辅助文本 12px 甚至 10px，共 53 处硬编码 px 字号），且样式单一：卡片清一色"纯白 + 1px 细边框 + 无阴影"，teal 独占配色而 amber 点缀近乎隐形，报告页 section 标题与正文几乎同号，视觉层次弱。

**Approach:** 通过 design-tokens.css 统一放大字号 token 并驱动 Element Plus 变量同步放大；为卡片补 resting 阴影并启用已有的 `.hover-lift` 上浮效果；新增 `--color-surface-2` 内层浅灰面制造"白卡内浮雕"层次；把 amber/cyan 用作有限的强调色点缀打破单色。全站四个页面统一应用，不改变布局与组件逻辑。

## Boundaries & Constraints

**Always:**
- 所有改动必须通过 design-tokens.css 的 token 表达；被改动的组件不得新增硬编码 hex 色值或 px 字号（已有硬编码需收敛为 token 或合理提升）
- Element Plus 全局字号/边框/阴影只通过 `--el-*` CSS 变量在 :root 覆盖，不逐组件打补丁
- 保持对比度 ≥ 4.5:1；Landing 手绘 SVG 插图保留，仅 restyle
- 视觉改动禁止触碰组件逻辑、API 调用、数据流、布局结构（flex/grid 列宽/间距结构）
- 保持 scoped style 与 token 引用规范

**Ask First:**
- 调整 Landing hero 布局或标题结构（104px 主标题、区块排列）
- 修改页面列宽、栏宽、间距系统的结构
- 更换字体族（--font-sans / --font-mono）或新增字体文件

**Never:**
- 修改 D3 UMAP/Graph/Table 渲染逻辑；SVG 内的数据可视化文本字号仅做有限提升
- 升级 Element Plus / Vue 版本、新增 npm 依赖
- 改 HTML 结构、路由、Pinia store
- 引入深色模式或主题切换

## I/O & Edge-Case Matrix

<!-- 本变更以视觉呈现为主，无输入/输出边界场景；下述为需保证的呈现不变量。 -->

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 全局提号 | 修改 --font-size-* 与 --el-font-size-* | 所有引用 token 的组件字号同步放大，不产生溢出 | 容器高度写死的元素可能挤压 — 检查固定高容器（如 el-button、进度条、状态点） |
| 硬编码小字 | 组件内 10~12.5px 的正文/标签 | 上调至 ≥12px（token 引用优先），可读性达标 | 与固定尺寸容器冲突时保持容器尺寸，仅调字号 |
| 白卡加阴影 | 卡片获得 shadow-sm/hover-lift | 层次提升、hover 上浮 2px | 阴影不改变布局；避免对打印/导出（@media print）干扰，report 卡片阴影仅在屏幕显示 |

</frozen-after-approval>

## Code Map

- `frontend/src/assets/design-tokens.css` -- 字号 token、EP 变量覆盖、阴影、新增 --color-surface-2、卡片阴影/徽标强调色 token
- `frontend/src/views/Landing.vue` -- 24 处硬编码 px 字号收敛、卡片加阴影+hover-lift、编号/强调用 amber
- `frontend/src/assets/report-grid.css` -- .report-row-inner resting 阴影、section 标题字号
- `frontend/src/views/ReportPage.vue` + `frontend/src/components/report/*` -- 各 section 标题（.section-title 13px）提级
- `frontend/src/components/layout/LeftSidebar.vue` -- 任务行字号（12/11/10px）上调、选中态保持、卡片上浮
- `frontend/src/components/layout/RightSidebar.vue` + `TopNav.vue` -- 侧栏阴影、品牌/nav 字号、激活强调
- `frontend/src/components/task/TaskForm.vue` / `TaskDetail.vue` -- 表单与详情区块标题提级、内层面板用 surface-2
- `frontend/src/components/AdminPage.vue` -- 占位卡加阴影+hover-lift、字号微调
- `frontend/src/components/common/AssemblyLine.vue` -- 紧凑模式 10-11px 字号上调
- `frontend/src/views/CitePage.vue` / `GeneTablePage.vue` -- 12.5px 等小字上调、与全局提号一致

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/assets/design-tokens.css` -- 字号 token 上调（xs 11→12、sm 12→13、base 14→15，lg/xl/2xl 保持 16/18/24）；EP 变量 --el-font-size-base/small/large 同步 15/13/17；新增 `--color-surface-2`（#F1F5F9 系浅灰）；新增 `--shadow-card` resting 阴影 token；定义 amber/cyan 强调 token 复用 --color-accent / --color-accent-secondary
- [x] `frontend/src/views/Landing.vue` -- 24 处硬编码 px 字号收敛为 token 或上调至 ≥12px（hero 大标题与 SVG 内 9-11px 数据文本除外）；四类卡片（umap-card/legend/graph-card/box-col）补 `box-shadow: var(--shadow-sm)` + `hover-lift`；`.sec-head .num` 与 tag 改用 amber 强调
- [x] `frontend/src/assets/report-grid.css` -- `.report-row-inner` 补 resting 阴影；`.section-title` 用新 token `--font-size-title`（17px）以保持与正文(15px) ≥2px 的层级差
- [x] `frontend/src/components/report/Section*.vue` -- section-title 统一改用 `--font-size-title`（17px，保持正文 +2px 层级）
- [x] `frontend/src/components/report/ReportHeader.vue` -- 标题 14px → 16px，加强与正文的对比
- [x] `frontend/src/components/layout/LeftSidebar.vue` -- 任务行 label 12→13px、时间 11→12px、可见性 10px 上调至 12px；整体补右侧 1px 分隔 + 轻微 shadow-sm
- [x] `frontend/src/components/layout/TopNav.vue` -- nav 链接 14px 保持、品牌字号微调；激活项用 teal、hover 用 cyan 或 amber 作次要强调
- [x] `frontend/src/components/task/TaskForm.vue` / `TaskDetail.vue` -- 区块标题 16px→17px；`.info-section`/`.status-section` 等内层面板背景改 `--color-surface-2`（替代纯白），形成浮雕层次
- [x] `frontend/src/components/AdminPage.vue` -- 占位卡加 shadow-sm + hover-lift
- [x] `frontend/src/components/common/AssemblyLine.vue` -- 紧凑模式 10/11px 工位名上调至 12px
- [x] `frontend/src/views/CitePage.vue` / `GeneTablePage.vue` -- 12.5px 等小字上调至 ≥13px，与全站 token 一致
- [x] `frontend/src/App.vue` -- 核对全局 .bg-cells 纹理与 body 字号，无需结构改动

**Acceptance Criteria:**
- Given 全站任意页面，when 打开，then 正文基准字号 ≥15px，Element Plus 组件（按钮/表格/下拉/输入）字号同步放大，无文本溢出或挤压
- Given 任意 Landing/Report/Admin 卡片，when 查看，then 卡片有 resting 阴影且 hover 时上浮（hover-lift 生效，不再零使用）
- Given 报告中 section 标题与正文，when 对比，then 标题 ≥14px semibold，标题/正文字号差 ≥2px
- Given 全站正文区域，when 检查，then 不再存在 ≤11px 的正文/标签字号（SVG 数据可视化内部文本除外）
- Given 页面背景层次，when 查看内嵌面板（TaskDetail 信息区等），then 呈现浅灰 surface-2 与白卡的浮雕区分
- Given 强调色分布，when 全站扫视，then amber/cyan 出现在编号、状态、激活强调等有限位置，teal 不再独占
- Given `npm run build` + `npm run lint`，then 构建通过、无 lint 错误；`npm test` 通过

## Spec Change Log

<!-- Empty until first review loopback -->

## Design Notes

**提号策略**：仅上调 base/sm/xs 与 EP 对应变量，lg 以上标题不动，避免大标题夸张化；已引用 token 的 46 处自动放大，硬编码 53 处逐一收敛。固定高度容器（按钮、tag、进度条）在提号后逐一目检防挤压。

**层次策略**：白卡 resting 阴影 `0 1px 2px rgba(...) + 0 4px 12px rgba(...)`（复用 --shadow-sm/md 组合），hover 上浮交给已有的 `.hover-lift`（translateY(-2px)+shadow-md）。内层面板用 surface-2 浅灰替代纯白，形成"白卡套灰面"的立体感，配合 App.vue 全局圆点纹理。

**点缀策略**：amber 用于编号、运行状态、强调标签（有限 5-6 处），cyan 用于次级链接/激活 hover；主按钮与选中态保持 teal 不稀释品牌。

## Verification

**Commands:**
- `cd frontend && npm run build` -- expected: 构建成功，无 lint 错误
- `cd frontend && npm run lint` -- expected: 通过
- `cd frontend && npm test` -- expected: 单元测试通过

**Manual checks:**
- 打开 /（Landing）：卡片有阴影 + hover 上浮，区块编号 amber，小字可读
- 打开 /try（LabDashboard）：任务列表字号可读，侧栏层次分明，TaskForm/TaskDetail 内层灰面浮雕可见
- 打开 /result/:taskId（ReportPage）：section 标题明显大于正文，行卡片有阴影
- 打开 /admin：占位卡有阴影与 hover 效果
- 对比度抽查：amber 文字处保持 ≥4.5:1（必要时加深 amber 文本色）

## Suggested Review Order

**字号体系（设计入口）**

- 全局字号/EP 变量/新 token 单点放大，46 处 token 引用自动跟随
  [`design-tokens.css:69`](../../frontend/src/assets/design-tokens.css#L69)

- 新增 title/surface-2/shadow-card/cyan-text 四个 token，语义与对比度自洽
  [`design-tokens.css:31`](../../frontend/src/assets/design-tokens.css#L31)

**排版层级**

- Report section 标题 13→17px（正文+2px），报头 16px
  [`SectionCluster.vue:128`](../../frontend/src/components/report/SectionCluster.vue#L128)

- ReportHeader 标题 14→16px 加强主视觉
  [`ReportHeader.vue:78`](../../frontend/src/components/report/ReportHeader.vue#L78)

- Task 详情/表单标题统一 17px，内层面板换 surface-2 浅灰浮雕
  [`TaskDetail.vue:169`](../../frontend/src/components/task/TaskDetail.vue#L169)

**层次/质感**

- 报告行卡片补 resting 阴影（屏幕专属）
  [`report-grid.css:39`](../../frontend/src/assets/report-grid.css#L39)

- Landing 四类卡片阴影 + hover 上浮（scoped 覆盖修正全局 hover 级联）
  [`Landing.vue:1434`](../../frontend/src/views/Landing.vue#L1434)

- Admin 占位卡阴影 + hover 上浮
  [`AdminPage.vue:93`](../../frontend/src/components/AdminPage.vue#L93)

- 打印/PDF 导出剥离卡片阴影，避免泄露
  [`print.css:14`](../../frontend/src/assets/print.css#L14)

**色彩点缀与对比度**

- amber 编号与强调走文字安全色 #B45309（≥4.5:1）
  [`Landing.vue:1402`](../../frontend/src/views/Landing.vue#L1402)

- cyan hover 用 #0E7490 文字安全色，替代原始 #0891B2（3.7:1 不足）
  [`TopNav.vue:150`](../../frontend/src/components/layout/TopNav.vue#L150)

- 运行/超时状态文字改 amber-text，Candidate 表头同步
  [`TaskDetail.vue:245`](../../frontend/src/components/task/TaskDetail.vue#L245)

**辅助**

- 报告组件/侧栏/组装线小字 token 化与最小字号约束
  [`CurtainDrawer.vue:610`](../../frontend/src/components/report/CurtainDrawer.vue#L610)
