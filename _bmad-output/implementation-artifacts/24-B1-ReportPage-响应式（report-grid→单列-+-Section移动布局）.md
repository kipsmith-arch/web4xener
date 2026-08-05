---
baseline_commit: dd3a72c
---

# Story 24.B1: ReportPage 响应式（report-grid → 单列 + Section 移动布局）

Status: done

> **Track B（Report 域）**：本 story 仅依赖 24.0 hub 契约，**不依赖 24.B2**。
> 与 24.B2 的分层边界：本 story 只做**布局级**移动适配（网格 + Section 排版 + ReportHeader）；
> EvidenceTable/WeightTable 触摸（tooltip tap、横向滚动）与 CurtainDrawer 移动全屏归 24.B2。

## Story

As a 前端工程师,
I want ReportPage 在移动端将 2×2 报告网格切换为单列堆叠,
So that 用户在手机上可纵向阅读论文级结果报告。

**基础前置：** 24.0（Hub）——断点 token / `useBreakpoint` / UmapCanvas 触摸基础 / Playwright 移动 fixtures（均已完成，`docs/mobile-contract.md` 为契约源）。
**所属 Track：** B（Report 域）。
**并行解耦点：** 仅依赖 24.0 产出；桌面（`≥1024px`）布局保持现状。

---

## Acceptance Criteria

**Given** 移动视口（<768px，对照 `docs/mobile-contract.md` §1.1 三档定义）

**When** 访问 /result/:taskId

**Then**

1. **report-grid 单列堆叠（AC1）**
   - 解除 `frontend/src/assets/report-grid.css:20` 与 `frontend/src/views/ReportPage.vue:152` 的 `min-width: 1024px` 硬约束（改用断点规则，见下）
   - 移动断点（`<768px`，media query 用 `@media (max-width: 767px)` 移动优先，对照 mobile-contract §1.2）下 `.report-grid` 切换为**单列**：`grid-template-columns: 1fr`，4 个 Section 按 Row 顺序（Overview → Cluster → Evidence → Subcluster）纵向排列
   - `.report-grid` 在移动断点下 `overflow: auto`（纵向可滚动阅读长页面；桌面保持 `overflow: hidden` 视口内布局）
   - 行/列间距、padding 在移动断点收窄（移动端 padding 建议 `0 8px 8px`，不横向溢出）
2. **Section\* 组件移动布局（AC2）**
   - `SectionOverview.vue`：左（UmapCanvas）右（MetaInfo）横向布局 → 移动端纵向堆叠（UMAP 在上、MetaInfo 在下）
   - `SectionCluster.vue`：左（cluster UMAP）右（sub-grid: WeightTable + BestHomoloTable）→ 移动端纵向堆叠；sub-grid 在移动断点下也切换为单列
   - `SectionEvidence.vue`：`.evidence-grid`（EvidenceTable + GeneCelltypeGraph 1fr 1fr）→ 移动端单列堆叠
   - `SectionSubcluster.vue`：`.subcluster-body` 与 `.candidate-grid`（CandidateList×2 + SubclusterPanel）→ 移动端单列堆叠
   - `.report-row-inner` 移动断点下 `flex-direction: column`；`.umap-square` 移动断点下改用 `aspect-ratio: 1/1`（避免桌面 `height: 100%` 在单列容器中塌陷）
3. **ReportHeader 移动适配（AC3）**
   - 移动断点下 header 不横向溢出：标题省略号保留、按钮/返回触控目标 **≥44×44px**（WCAG 2.5.5，对照 mobile-contract §4.3）
   - `data-testid`（`report-header` / `report-back-btn` / `report-export-pdf-btn` / `report-header-title`）保持不变
4. **桌面回归（AC4）**
   - 桌面视口（`≥1024px`）布局与现状**完全一致**（2×2 网格、`min-width: 1024px` 行为、Section 内部 50:50 布局）
   - 现有 18 系列 ReportPage 单测与桌面 e2e 全部通过，无回归

**约束：** 纯前端，不修改后端 API 契约；**不触碰** EvidenceTable/WeightTable 内部触摸逻辑与 CurtainDrawer（归 24.B2）；**不新增 Pinia store**（复用 `useReportStore`，仅限 ReportPage）。

---

## Tasks / Subtasks

**执行顺序：Task 1 → Task 2 → Task 3/4（可并行）→ Task 5 → Task 6/7。**

- [x] Task 1: report-grid 断点改造（AC: 1）
  - [x] `report-grid.css` 移除 `.report-grid` / `.report-row-inner` 的 `min-width: 1024px` 硬约束，改为移动优先 + `@media (min-width: 768px)` 桌面规则
  - [x] 移动断点（`max-width: 767px`）：`.report-grid` 单列 + `overflow: auto` + 收窄 padding；`.report-row-inner` `flex-direction: column`；`.sub-grid` 单列；`.umap-square` 改用 `aspect-ratio: 1/1`
  - [x] 桌面（`min-width: 768px` 或 `1024px` 语义与 24.0 契约一致）：恢复现状 2×2 / flex 行布局
- [x] Task 2: ReportPage.vue 硬约束解除（AC: 1）
  - [x] `.report-page` 移除 `min-width: 1024px`（保留 `height: 100vh` + flex column 结构）
  - [x] 移动断点下确保页面纵向可滚动（report-grid `overflow: auto` 已覆盖，验证 loading/error 态移动端不溢出）
- [x] Task 3: SectionOverview / SectionCluster 移动布局（AC: 2）
  - [x] `SectionOverview.vue`：UMAP 与 MetaInfo 移动端纵向堆叠
  - [x] `SectionCluster.vue`：cluster UMAP 与 WeightTable/BestHomoloTable 移动端纵向堆叠；`.sub-grid` 移动端单列
  - [x] 单元测试：移动断点 class / 结构断言（参照 24.0 的源码级断言风格）
- [x] Task 4: SectionEvidence / SectionSubcluster 移动布局（AC: 2）
  - [x] `SectionEvidence.vue`：`.evidence-grid` 移动端单列堆叠（EvidenceTable 与 GeneCelltypeGraph 依次纵向）
  - [x] `SectionSubcluster.vue`：`.subcluster-body` / `.candidate-grid` 移动端单列堆叠
  - [x] 单元测试：移动断点 class / 结构断言
- [x] Task 5: ReportHeader 移动适配（AC: 3）
  - [x] 移动断点下 header 触控目标 ≥44×44px、标题省略号、不横向溢出
  - [x] 单元测试：移动断点 header 结构断言
- [x] Task 6: 单元测试 + 桌面回归（AC: 1-4）
  - [x] `frontend/tests/unit/ReportPage.test.js` 新增移动单列用例（或新增 `report-mobile-layout.test.js`）
  - [x] 全量 `npm test` 通过（桌面基线无新增失败）；`npm run lint` / `npm run build` 通过
  - [x] 桌面 e2e（`report-page*.spec.ts` / `result-page*.spec.ts` 等）不受影响
- [x] Task 7: 移动 E2E 冒烟（可选，AC: 4 辅助）
  - [x] 移动视口 Playwright 冒烟：`/result/:taskId` 单列渲染 + Section 顺序（全 `page.route` mock，参照 `mobile-hub.spec.ts` 模式）
  - [x] **注意：** 完整"报告域移动 E2E"（表格点击高亮 + 抽屉展开/收起）归 24.B2，本 story 不重复实现，只做单列布局冒烟

---

## Dev Notes

### 架构合规性（必须遵守）

- **AD-36（ARCHITECTURE-SPINE.md）**：断点常量定义在 `design-tokens.css`；页面级适配复用 `useBreakpoint`；共享组件触摸（UmapCanvas tap/pinch）已在 24.0 完成——本 story **不得重写** UmapCanvas 移动行为。
- **UX-DR24（ux-design-specification.md §7.3）**：移动 `<768px` 单栏堆叠 + 触控目标最小 44×44px；桌面 `≥1024px` 现状不变。
- **PRD §5.3（sprint-change-proposal 已更新）**：移动端 2×2 网格切换为单列堆叠，Section 按 Row 顺序纵向排列；CurtainDrawer 收起归 24.B2。
- **Pinia 约束（AGENTS.md + project-context.md）**：本 story 继续使用 `useReportStore`（仅限 ReportPage 的既有例外），**不新增**任何 Pinia store、不新增 composable 单例。
- **纯前端**：不改后端 API 契约；所有改造为 CSS + Vue 结构。

### 现有代码关键状态（Read before edit）

| 文件 | 当前状态 | 本 story 改变 | 必须保留 |
|------|---------|--------------|---------|
| `frontend/src/views/ReportPage.vue:152` | `.report-page { min-width: 1024px }`（`height: 100vh` flex column） | 移除 `min-width` 硬约束 | `data-testid="report-page"` / loading（`report-loading`）/ error（`report-error`）态、fetchSeq 防竞态、`onMounted`/route watch 逻辑 |
| `frontend/src/assets/report-grid.css:20` | `.report-grid { grid-template-columns: 1fr 1fr; min-width: 1024px; overflow: hidden }` | 移动断点单列 + `overflow: auto` | 桌面 2×2 布局、`.report-row { display: contents }`、`.report-cell-full` / `.sub-grid` 结构 |
| `frontend/src/components/report/SectionOverview.vue` | 模板两个 `.report-cell`（UMAP + MetaInfo）并排 | 移动端纵向堆叠 | `section-overview` testid、`handleExportUmapFull`、UmapCanvas props 契约 |
| `frontend/src/components/report/SectionCluster.vue` | 左 UMAP + 右 `.sub-grid`（WeightTable+BestHomoloTable 1fr 1fr） | 移动端纵向堆叠 + sub-grid 单列 | `section-cluster` testid、cluster selector、`handleExportUmapCluster`、UmapCanvas props 契约 |
| `frontend/src/components/report/SectionEvidence.vue` | `.evidence-grid` 1fr 1fr（EvidenceTable + GeneCelltypeGraph） | 移动端单列堆叠 | `section-evidence` testid、export table/graph、EvidenceTable/GeneCelltypeGraph props 契约（**触摸改造归 24.B2**） |
| `frontend/src/components/report/SectionSubcluster.vue` | `.subcluster-body` 行布局 + `.candidate-grid` 2 列 | 移动端单列堆叠 | `section-subcluster` testid、CandidateList/SubclusterPanel props 契约、side 过滤逻辑 |
| `frontend/src/components/report/ReportHeader.vue` | 48px 高，back + 标题（省略号）+ 导出 PDF | 移动断点触控目标 ≥44px、不溢出 | `report-header` / `report-back-btn` / `report-export-pdf-btn` / `report-header-title` testid、`handleExport` PDF 逻辑 |
| `frontend/src/components/result/UmapCanvas.vue` | tap tooltip / pinch / 44px 图例命中已由 24.0 完成 | **不修改** | 24.0 全部触摸行为 |
| `frontend/playwright.config.ts` | 已含 mobile-iphone/mobile-pixel 项目 + 桌面 `testIgnore: /mobile-.*/` | 若加移动 spec 需以 `mobile-` 前缀命名 | 现有项目与 CI 排除逻辑 |
| `docs/mobile-contract.md` | 生效契约（断点 class / useBreakpoint / UmapCanvas tap） | 引用依据，不修改 | 与实现一致，防漂移 |

### 测试要求

- **单元（Vitest + happy-dom）**：参照 `frontend/tests/unit/ReportPage.test.js` / `ReportHeader.test.js` 现有模式与 24.0 的源码级 CSS 断言风格（`breakpoint-tokens.test.js` / `mobile-adaptation.test.js`）。断言移动断点 media query 存在、Section 结构顺序、ReportHeader 触控目标。
- **E2E（Playwright）**：若写移动冒烟，命名 `mobile-report-*.spec.ts`（自动归入移动项目），全 `page.route` mock（参照 `mobile-hub.spec.ts` 与 `report-page.spec.ts`）。**必须阅读 `docs/e2e-test-pitfalls.md`**：
  - `page.route()` 在 `reload()` 后对非 GET 请求失效 → reload 后重新注册
  - 用 `Promise.all([waitForResponse, action])` 避免竞态
  - 唯一 email 保证并行安全；WebKit 排除逻辑不变
- **回归**：桌面视口（`≥1024px`）现有 1064+ 单元测试与桌面 e2e 不受影响；`report-grid` 桌面 2×2 视觉不变。

### 已知风险

1. **`.umap-square` 高度塌陷**：桌面用 `height: 100%` 依赖行高；移动单列容器高度不定 → 移动断点必须改用 `aspect-ratio: 1/1`，否则 UMAP canvas 渲染异常（ResizeObserver 拿不到高度）。
2. **滚动容器归属**：桌面 `overflow: hidden` 靠视口内网格滚动；移动单列必须把滚动放到 `.report-grid`（`overflow-y: auto`），否则 `height: 100vh` 下内容被裁剪无法滚动。
3. **Section 内部二级网格**：`sub-grid` / `evidence-grid` / `candidate-grid` 各自有 1fr 1fr 布局，移动断点需逐层切换单列，容易漏掉某一层 → Task 3/4 逐组件核对。
4. **与 24.B2 边界漂移**：若顺手改了 EvidenceTable/WeightTable 触摸或 CurtainDrawer 会与 24.B2 冲突 → 本 story 严格只动布局 CSS/结构。
5. **契约漂移**：media query 断点值必须与 mobile-contract §1.2（`768px`/`1024px` 字面量）保持一致，勿自创断点。

### Project Structure Notes

- 仅修改既有文件：`report-grid.css`、`ReportPage.vue`、`SectionOverview.vue`、`SectionCluster.vue`、`SectionEvidence.vue`、`SectionSubcluster.vue`、`ReportHeader.vue`。
- 新增测试文件（如需）：`frontend/tests/unit/report-mobile-layout.test.js`；新增 e2e（可选）：`frontend/e2e/mobile-report-layout.spec.ts`。
- 不新增 Pinia store、不新增 composable、不触碰 `backend/`、不修改 EvidenceTable/WeightTable/CurtainDrawer。

### References

| 来源 | 章节 | 内容 |
|------|------|------|
| [Source: epics-v2-architecture-overhaul.md §Epic 24] | Story 24.B1（L2791-2809） | 用户故事 + 完整 AC（report-grid 单列 + Section 移动布局 + 桌面回归） |
| [Source: sprint-change-proposal-2026-08-04.md] | 4.1 提案 1（L121-124）+ 4.2 提案 2（PRD §5.3） | Track B 划分 + 移动单列堆叠规格 + 共享组件归属表（report-grid/Section 归 Track B） |
| [Source: docs/mobile-contract.md] | §1 断点 / §4 触摸 / §6 消费约定 | 断点 token 字面量、`max-width: 767px` 移动专用写法、消费方仅依赖契约 |
| [Source: ux-design-specification.md] | §5.4（L658-837）+ §7.3 UX-DR24 | ReportPage 四行网格规格（Row 顺序、50:50、aspect-ratio 1/1）+ 断点表与 44px 触控目标 |
| [Source: prd.md] | §5.3 | 结果报告页布局规格（2×2 → 移动单列） |
| [Source: frontend/src/views/ReportPage.vue] | L146-167 | `.report-page` 当前 `min-width: 1024px` 硬约束 |
| [Source: frontend/src/assets/report-grid.css] | L10-42 | `.report-grid` / `.report-row-inner` 当前布局 |
| [Source: frontend/src/components/report/*.vue] | 4 个 Section + ReportHeader | 各 Section 内部 1fr 1fr 二级布局与 testid |
| [Source: AGENTS.md] | Critical Constraints | Pinia 仅限 ReportPage；无裸 axios；composable 单例模式 |
| [Source: docs/e2e-test-pitfalls.md] | 全文 | Playwright 坑点（route reload、Promise.all、唯一 email、WebKit） |

---

## Dev Agent Record

### Agent Model Used

deepseek-v4-flash (bmad-create-story) → deepseek-v4-flash (bmad-dev-story, 实现)

### Debug Log References

- 当前分支 `workerB`，HEAD `dd3a72c`，`baseline_commit` 已存在（dd3a72c，保留）
- `report-grid.css:20` / `ReportPage.vue:152` 两处 `min-width: 1024px` 硬约束已定位并移除
- 4 个 Section（Overview/Cluster/Evidence/Subcluster）内部各有一层 `1fr 1fr` 二级 grid 需移动单列化
- `ReportPage.vue` 模板已有 `.report-row`（`display: contents`）→ 移动单列下子项直接进 grid，改单列即可
- 24.0 已完成：断点 token / useBreakpoint / UmapCanvas 触摸 / Playwright 移动 fixtures / `docs/mobile-contract.md`（契约源，本 story 消费方）
- **实现期间排查**：
  - `report-grid.css` 采用移动优先（base = 移动单列）+ `@media (min-width: 768px)` 恢复桌面 2×2，与 mobile-contract §1.2 的字面量保持一致（768px / 1024px），未自创断点
  - SectionOverview/SectionCluster 顶层双 cell 堆叠由 `.report-row-inner { flex-direction: column }`（共享 grid css）承担，组件本身无需结构改动；`.sub-grid` / `.umap-square` 单列/纵横比由共享 css 承担
  - SectionEvidence / SectionSubcluster 的二级 grid 各自在组件 scoped 样式补 `@media (max-width: 767px)` 单列块（因这两处的 grid 定义在组件内而非共享 css）
  - ReportHeader `.header-title` 补 `flex: 1; min-width: 0`（flex 子项默认 `min-width:auto` 会阻止省略号收缩）；移动断点 `min-width/min-height: 44px`
  - 移动端滚动归属 `.report-grid { overflow: auto }`（桌面保持 `overflow: hidden`）；`.report-page` 另加 `overflow-y: auto` 兜底 loading/error 态
  - 全量单测在 `--maxWorkers=4` 下稳定；高并行下 UmapCanvas/AssemblyLine/EvidenceTable/ReportPage 偶发 mount 超时（环境资源问题，非本 story 引入）
  - 桌面 result-page E2E（result-page-routing/view-switcher/cluster/story16-1）32 个失败经 stash 基线对比确认为**预先存在**（针对已移除的旧 ResultPage 视图切换器/头部 cluster selector 的陈旧 spec），本 story 零新增失败

### Completion Notes List

- Story 24.B1 实现完成，纯前端 CSS + 结构改造，零后端变更；未触碰 EvidenceTable/WeightTable 触摸逻辑与 CurtainDrawer（归 24.B2）
- **AC1**：`report-grid.css` 重写为移动优先——base 单列（`grid-template-columns: 1fr` + `overflow: auto` + `padding: 0 8px 8px`），`@media (min-width: 768px)` 恢复 2×2（`1fr 1fr` + `overflow: hidden`）；`.report-row-inner` 移动 `flex-direction: column` / 桌面 `row`；`.sub-grid` 移动单列 / 桌面双列；`.umap-square` 移动 `aspect-ratio: 1/1`（防高度塌陷）/ 桌面 `height: 100%`；`ReportPage.vue` 移除 `min-width: 1024px` 并加 `overflow-y: auto` 兜底
- **AC2**：SectionOverview/SectionCluster 顶层双 cell 经共享 `.report-row-inner` 纵向堆叠；SectionEvidence `.evidence-grid` 与 SectionSubcluster `.subcluster-body`/`.candidate-grid` 各自补 `@media (max-width: 767px)` 单列块
- **AC3**：ReportHeader 移动断点按钮 `min-width/min-height: 44px`（WCAG 2.5.5），`.header-title` 补 `flex: 1; min-width: 0` 保证省略号且不横向溢出；4 个 testid 保留
- **AC4**：桌面 `≥768px` 恢复规则与现状一致；全量单测 `--maxWorkers=4`：**1083 passed / 10 failed（均为基线既有的 4 个文件：LabDashboard-story15_7、LabDashboard-ws-crash-fix、SubclusterPanel、story15_8）/ 17 skipped**，零新增失败；桌面 result-page E2E 32 个失败经基线对比为预先存在；lint ✓ / build ✓；移动 E2E 10/10 通过（含本 story 新 spec 2/2）
- 新增 `report-mobile-layout.test.js`（16 用例：report-grid 移动/桌面规则、Section 组件移动块、ReportHeader 44px、testid 完整性、Section 挂载回归）
- 新增 `mobile-report-layout.spec.ts`（移动视口 `/result/:taskId` 单列渲染 + Section 纵向顺序 + ReportHeader 完整性，全 page.route mock，mobile-iphone/mobile-pixel 各 1）

### File List

```
NEW:  frontend/tests/unit/report-mobile-layout.test.js      — 24.B1 移动断点/桌面规则 + 挂载回归静态断言 (16)
NEW:  frontend/e2e/mobile-report-layout.spec.ts             — 移动 ReportPage 单列布局冒烟 (1, ×2 项目)
UPDATE: frontend/src/assets/report-grid.css                 — 移除 min-width:1024px；移动优先单列 + ≥768px 恢复 2×2
UPDATE: frontend/src/views/ReportPage.vue                   — 移除 .report-page min-width:1024px；overflow-y auto 兜底
UPDATE: frontend/src/components/report/SectionEvidence.vue  — .evidence-grid 移动单列 (@media max-width:767px)
UPDATE: frontend/src/components/report/SectionSubcluster.vue — .subcluster-body/.candidate-grid 移动单列 (@media max-width:767px)
UPDATE: frontend/src/components/report/ReportHeader.vue     — 移动 44px 触控目标 + 标题 flex:1/min-width:0 省略号
```

## Change Log

- **2026-08-05 (Story 24.B1 实现)**
  - AC1：report-grid.css 移动优先重写（base 单列 + overflow auto + `padding: 0 8px 8px`；`@media (min-width: 768px)` 恢复 2×2/hidden）；ReportPage.vue 移除 `min-width: 1024px`
  - AC2：SectionEvidence evidence-grid、SectionSubcluster subcluster-body/candidate-grid 移动单列；SectionOverview/Cluster 经共享 row-inner 纵向堆叠
  - AC3：ReportHeader 移动触控目标 ≥44×44px + 标题省略号收缩
  - AC4：桌面 2×2 恢复规则与现状一致；全量单测 1083 passed（10 基线失败不变）；lint ✓ / build ✓
  - 验证：新增 16 个单测全过；移动 E2E 10/10（含新 mobile-report-layout 2/2）；桌面 result-page E2E 32 个失败为预先存在的陈旧 spec（基线一致，零新增）
  - 未触碰：EvidenceTable/WeightTable 触摸、CurtainDrawer、后端、Pinia、24.0 UmapCanvas 行为

### Review Findings

- [x] [Review][Decision] 平板档（768–1023px）行为变更未定义：实现把桌面 2×2 恢复点设在 `min-width: 768px`，导致 768–1023px 平板得到压缩版 2×2（列宽 ~370px、sub-grid 子列 ~170px、各 cell `overflow: hidden` 内部滚动）而非单列。此区间在 AC1（<768px）与 AC4（≥1024px）之外，无任何测试覆盖；需确认平板应沿用桌面 2×2 还是按单列处理。 — 已接受（2026-08-05）：平板沿用桌面 2×2，符合 mobile-contract §1.2 `min-width:768px` 移动优先写法，无需改动。
- [x] [Review][Patch] SectionEvidence 移动端 GeneCelltypeGraph 高度塌陷（~150px 细条）[frontend/src/components/report/SectionEvidence.vue:181-186]：`@media (max-width:767px)` 里 `.evidence-grid { height: auto }` 打断定高链，`.gene-celltype-graph { height:100% }`（GeneCelltypeGraph.vue:728）落到 auto 容器 → SVG 回退到替换元素默认 ~150px；`initGraph` 在 `containerHeight` 为 0 时直接 return（GeneCelltypeGraph.vue:310），若初始即塌陷则整图不渲染。UMAP 已用 `aspect-ratio:1/1` 防护，基因图未防护。 — 已修复（2026-08-05）：移动断点补 `.evidence-right { height: 50vh }` 恢复定高链；+1 单测。
- [x] [Review][Patch] SectionSubcluster 移动端子簇 UMAP 高度塌陷（~150px）[frontend/src/components/report/SectionSubcluster.vue:146-154]：`.subcluster-body { flex-direction: column }` 使 `.panel-area`（flex:1, min-height:0）变 auto 高度，`.subcluster-panel { height:100% }`（SubclusterPanel.vue:355）→ auto，`.subcluster-umap-wrap { flex:1, min-height:0 }` 塌到 canvas 固有 150px；`renderSubclusterUmap` 对 `rect.height===0` 直接 return（SubclusterPanel.vue:217），子簇 UMAP 是 Section 核心交互。 — 已修复（2026-08-05）：移动断点补 `.panel-area { height: 50vh; flex: none }` 恢复定高；+1 单测。
- [x] [Review][Defer] `.report-page { height:100vh }` 移动端 URL 栏遮挡 [frontend/src/views/ReportPage.vue:149] — deferred, pre-existing：iOS Safari/Chrome 折叠工具栏时视口 <100vh，底部（含 safe-area）可能被遮挡，建议后续补 `100dvh` 回退。本 story 前已存在，但使移动成为一等公民后暴露。
- [x] [Review][Defer] UmapCanvas `min-height:300px` 与 `.umap-square` aspect-ratio 冲突（<332px 视口）[frontend/src/assets/report-grid.css:59-65] — deferred, pre-existing：Galaxy Fold（280px）等超窄设备上方形 <300px，canvas 容器强制 300px 且 `overflow:hidden` 裁剪 UMAP 底部；e2e 仅覆盖 iPhone13/Pixel7（≥390px），未见于目标设备。
- [x] [Review][Defer] ReportHeader 超窄/大字号/长 i18n 文案下可能横向溢出 [frontend/src/components/report/ReportHeader.vue:73-93] — deferred, pre-existing：`.header-left`/`.header-actions` 均 `flex-shrink:0`，标题可省略号收缩，但按钮不收缩/不换行；约 320px 以下或字体缩放 ~200% 时可能溢出页边。低概率边角。
