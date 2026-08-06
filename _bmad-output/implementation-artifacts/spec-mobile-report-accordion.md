---
title: '移动端报告页 Accordion 折叠面板'
type: 'feature'
created: '2026-08-06'
status: 'done'
review_loop_iteration: 0
context: []
baseline_commit: c7f405f
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 移动端（<768px）报告页 `/result/:taskId` 将 4 个 Section（概览/簇分析/证据/细分优化）同时堆叠展示，且 `.report-grid` 以 `flex: 1` 填满视口高度（约 579px）而无显式行高 → 4 个 auto 行被拉伸成约 134px 的窄条，每个 Section 内部的左右两栏内容被压扁（实测：Overview 53px、Evidence 116px 高）。

**Approach:** 移动端改为 **Accordion 折叠面板**——只展示一个 Section 的内容，其余只保留可点击的标题栏；点击标题切换展开。每个展开的 Section 内部由"左右两栏"改为"上下堆叠"（已由 24.B1 的 flex-direction:column 承担，本故事通过修复行高让堆叠真正生效）。默认展开 **概览 Overview**。桌面端（≥768px）保持现状 2×2 不变。

## Boundaries & Constraints

**Always:**
- 纯前端，不改后端 API 契约；不新增 Pinia store（复用 `useReportStore`，仅限 ReportPage）。
- 断点字面量保持 mobile-contract §1.2：移动 `<768px` 用 `@media (max-width: 767px)` / 移动优先，桌面 `≥768px` 恢复。
- 触控目标 ≥44×44px（WCAG 2.5.5，mobile-contract §4.3）；标题栏带 `aria-expanded`。
- 桌面视口（≥768px）布局与现状完全一致（2×2 网格、Section 内部 50:50），零回归。
- `data-testid`（`section-overview` / `section-cluster` / `section-evidence` / `section-subcluster` / `report-header` 系列）保留；新增 accordion 标题栏 testid（见下）。

**Ask First:** 无。

**Never:**
- 不触碰 EvidenceTable/WeightTable 触摸逻辑、CurtainDrawer（归 24.B2）。
- 不重写 UmapCanvas 移动行为（24.0 已交付）；不新增 composable 单例。
- 不在桌面端引入任何 accordion 外观（标题栏、折叠态、展开态都只属于移动端）。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| HAPPY_PATH | 移动端打开 `/result/:taskId` | 仅 Overview 展开，其余 3 个标题栏收起；每个标题栏显示 i18n 标题 + 展开指示 | N/A |
| SWITCH_SECTION | 点击"簇分析"标题栏 | Overview 收起，簇分析展开；簇分析内部 UMAP 在上、WeightTable/BestHomolo 在下 | N/A |
| COLLAPSE_ACTIVE | 点击当前已展开的标题栏 | 该 Section 收起（无内容区），仅剩 4 个标题栏 | N/A |
| RE_EXPAND_AFTER_HIDDEN | 收起后再点同一标题栏 | Section 重新展开；内部 UmapCanvas 经 ResizeObserver 重新渲染，不空白 | 若 canvas 0 尺寸不渲染（24.B1 deferred 风险），回退 `aspect-ratio: 1/1` 已兜底 |
| DESKTOP | 视口 ≥768px（含平板 768–1023） | 与现状一致：4 个 Section 全量可见、2×2 网格、标题栏隐藏 | N/A |
| RESIZE_MID_SESSION | 桌面→移动 或 移动→桌面 动态切换 | CSS 断点切换即时生效；`activeSection` 状态保留但仅移动端消费 | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/views/ReportPage.vue` -- 主改造点：为每个 Section 包一层 accordion 结构（标题栏 button + 内容体 div），并读取/切换 store 的 `activeSection`
- `frontend/src/assets/report-grid.css` -- 移动优先规则：修复 `.report-grid` 行高拉伸（改 `flex: none; height: auto; overflow: visible`，桌面恢复 `flex: 1`）；新增 `.report-accordion-header` / `.report-accordion-body` 移动/桌面规则
- `frontend/src/stores/report.js` -- 新增 `activeSection` ref（默认 `'overview'`）+ `setActiveSection(key)` action + 暴露；`init()` 时重置为 `'overview'`
- `frontend/src/i18n/locales/zh-CN.js` / `en-US.js` -- 新增 aria 标签 key（展开/收起），标题复用现有 `report.{overview|cluster|evidence|subcluster}.title`
- `frontend/tests/unit/report-mobile-layout.test.js` -- 更新：`.report-grid` 移动行高断言、新增 accordion 标题栏/内容体 CSS 断言、store `activeSection` 断言
- `frontend/tests/unit/ReportPage.test.js` -- 更新 mock store 工厂：补 `activeSection` / `setActiveSection`
- `frontend/e2e/mobile-report-layout.spec.ts` -- 重写为 accordion 冒烟：仅 Overview 可见、标题栏切换
- `frontend/e2e/mobile-report-touch.spec.ts` -- 交互前先展开对应 Section（tap 标题栏）
- `frontend/e2e/mobile-global-smoke.spec.ts` -- 更新 `/result` 段断言（Overview 可见 + 4 个标题栏存在，替代"4 个 Section 全可见"）

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/stores/report.js` -- 加 `activeSection`（默认 `'overview'`）+ `setActiveSection(key)`；`init()` 重置为 `'overview'` -- accordion 独占状态需落在 Pinia store（ReportPage 既有例外），非 composable
- [x] `frontend/src/views/ReportPage.vue` -- 4 个 `.report-row-inner` 内各插入 `<button class="report-accordion-header" :class="{ 'is-active': ... }" :aria-expanded="..." @click="store.setActiveSection('...')">`（标题 + chevron）+ `<div class="report-accordion-body" :class="{ 'is-active': ... }">` 包裹原 Section -- 独占展开 + 桌面隐藏标题栏靠 CSS 类，不用 v-if/v-show（避免断点 JS 逻辑）
- [x] `frontend/src/assets/report-grid.css` -- 移动 base：`.report-grid { flex: none; height: auto; overflow: visible; }`（修复窄条拉伸，`.report-page` 已有 `overflow-y: auto` 承担滚动）；`.report-accordion-header { display: flex; min-height: 44px; }`；`.report-accordion-body { display: none; }` / `.is-active { display: block; }`；桌面 `@media (min-width: 768px)`：恢复 `.report-grid { flex: 1; }`，`.report-accordion-header { display: none; }`，`.report-accordion-body { display: contents; }`（保留 50:50 flex 子项） -- 纯 CSS 移动优先，无需 useBreakpoint
- [x] `frontend/src/i18n/locales/zh-CN.js` + `en-US.js` -- 新增 `report.accordionExpand` / `report.accordionCollapse` aria-label -- 屏幕阅读器语义
- [x] `frontend/tests/unit/report-mobile-layout.test.js` -- 更新网格断言（`flex: none` / `height: auto`）+ 新增 accordion 断言（标题栏 44px、body 默认 none/is-active block、桌面 contents/标题栏 none）+ store 断言 -- 锁行为防回归
- [x] `frontend/tests/unit/ReportPage.test.js` -- mock 工厂补 `activeSection: 'overview'` + `setActiveSection: vi.fn()` -- 防止模板访问 undefined
- [x] `frontend/e2e/mobile-report-layout.spec.ts` -- 断言初始仅 `section-overview` 可见；点击 `report-accordion-header-cluster` → 簇分析可见、Overview 隐藏；标题栏 44px -- 验证独占展开
- [x] `frontend/e2e/mobile-report-touch.spec.ts` -- 两个用例开头各加一步：tap 对应标题栏展开 `section-cluster` / `section-evidence` 后再交互 -- 否则隐藏的 Section 无法 tap
- [x] `frontend/e2e/mobile-global-smoke.spec.ts` -- `/result` 段改为断言 Overview 可见 + 4 个标题栏存在 -- 与 accordion 行为一致

**Acceptance Criteria:**
- Given 移动视口 <768px，when 访问 `/result/:taskId`，then 仅 `section-overview` 可见，`section-cluster/evidence/subcluster` 收起，页面纵向可滚动、无横向溢出
- Given 移动视口，when 点击任意收起标题栏，then 该 Section 展开且其它全部收起；点击当前展开标题栏则全部收起
- Given 移动视口，when 展开含 UMAP 的 Section，then 画布正常渲染（非空白细条），左右两栏呈上下堆叠
- Given 视口 ≥768px，when 访问报告页，then 布局与现状完全一致（2×2、50:50、无 accordion 外观），桌面既有 e2e 与 18 系列单测无回归
- Given 全量验证，then `npm run lint` / `npm run build` 通过；全量单测较基线零新增失败

## Spec Change Log

- **2026-08-06 (Review 1, patch cascade)** — 无 bad_spec/intent_gap，全部走 patch + defer。7 个 patch 已应用：
  - BH1 aria-label 吞掉区域名 → 改为 `"展开/收起区域: {区域名}"`；BH2 补 `aria-controls`/`id`（`report-panel-{key}`）；BH3 补 `type="button"`。
  - BH4 `.report-accordion-header` 补 `font-family: inherit`（UA button 字体不一致）。
  - BH5 `.report-accordion-body.is-active` 改 `display: flex; flex-direction: column; gap: 8px`（block 下 cells 间 8px 间隙丢失）。
  - BH6+EC1 移动 `.report-grid`/`.report-row-inner` 改 `overflow-x: hidden`（防止展开区宽内容逃逸出卡导致页面横向滚动）；单测同步断言 flex column。
  - BH7 新增 `report-accordion-desktop.spec.ts` 桌面真浏览器回归（2×2 + 50:50 + accordion 隐藏）。
  - BH8 移动堆叠 e2e 补 cell 高度下限断言（>30% 视口高），防"窄条"回归漏检。
  - BH9 global-smoke 先断言 4 个标题栏（强制 grid 渲染）再断言收起区 hidden。
  - 2 项 defer（跨 768px 全折叠无默认展开；setActiveSection 白名单硬编码）写入 `deferred-work.md`。
  - 1 项 reject：`activeSection` 放 report store 与既有 `currentView`/`legendMode` UI 状态模式一致，ReportPage 为 Pinia 例外。

## Design Notes

**为什么用 CSS 类而不是 v-if/v-show 控制折叠：** accordion 折叠态只作用于移动端，桌面端必须永远全量可见。用 `is-active` class + CSS 断点（桌面 `.report-accordion-body { display: contents }`）可在不引入 JS 断点逻辑的前提下同时满足移动折叠与桌面 50:50 布局——`display: contents` 让 Section 的 `.report-cell` 子项直接参与 `.report-row-inner` flex，桌面布局完全不变。

**窄条根因修复：** 移动 base 将 `.report-grid` 从 `flex: 1` 改为 `flex: none; height: auto; overflow: visible`，行高由内容决定（折叠=标题栏高度，展开=内容高度）；页面滚动交给 `.report-page`（已有 `overflow-y: auto`）。桌面 `@media` 恢复 `flex: 1` + 现有 2×2/overflow:hidden。

**示例结构（ReportPage 内每个 Section）：**
```html
<div class="report-row-inner">
  <button class="report-accordion-header" data-testid="report-accordion-header-cluster"
          :class="{ 'is-active': store.activeSection === 'cluster' }"
          :aria-expanded="store.activeSection === 'cluster'"
          :aria-label="$t('report.accordionExpand')"
          @click="store.setActiveSection('cluster')">
    <span class="report-accordion-title">{{ $t('report.cluster.title') }}</span>
    <span class="report-accordion-chevron" aria-hidden="true">▾</span>
  </button>
  <div class="report-accordion-body" :class="{ 'is-active': store.activeSection === 'cluster' }">
    <SectionCluster />
  </div>
</div>
```

## Verification

**Commands:**
- `cd frontend && npm run lint` -- expected: 0 errors
- `cd frontend && npm run build` -- expected: build 成功
- `cd frontend && npm test` -- expected: 全量单测通过，较基线（10 平台性失败）零新增失败
- `cd frontend && npm run test:e2e -- --project=mobile-iphone --project=mobile-pixel mobile-report mobile-global-smoke` -- expected: 移动 accordion/触摸/冒烟通过
- 桌面 result-page e2e（`--project=chromium`）-- expected: 与基线一致（32 个既存陈旧 spec 失败不变，零新增）

## Dev Agent Record

### Agent Model Used

deepseek-v4-flash (bmad-quick-dev，规划 + 实现)

### Implementation Notes

- **窄条根因确认（实测）**：移动视口（iPhone 13，390×664）下 `.report-grid` 以 `flex: 1` 填满 579px 视口高度，4 个 auto 行被拉伸为 ~134px 各；Overview 区仅 53.9px 高、Evidence 区仅 115.8px 高，内部内容横向压扁。桌面媒体查询未命中（`media768: false`）但行高仍被 `flex: 1` 拉伸 → 与 24.B1 的"单列堆叠"并存但不生效。
- **修复**：移动 base `.report-grid` 改 `flex: none; height: auto; overflow: visible`（行高由内容决定），滚动交还 `.report-page`（已有 `overflow-y: auto`）；桌面 `@media (min-width: 768px)` 恢复 `flex: 1` + 2×2。
- **Accordion**：4 个 Section 外包 `.report-accordion-header`（44px 触控目标 + chevron 旋转 + `aria-expanded`/`aria-label`）+ `.report-accordion-body.is-active`。移动端独占展开（`activeSection` 默认 `'overview'`，点当前标题栏收起为全折叠）；桌面 `.report-accordion-body` 用 `display: contents` 让 Section 的 `.report-cell` 子项重新参与 `.report-row-inner` flex，50:50 布局零变化。
- **排查发现（桌面 50:50 回归）**：桌面媒体查询里 `.report-accordion-body { display: contents }`（特异性 0,1,0）会被移动 base 的 `.report-accordion-body.is-active { display: block }`（0,2,0）覆盖 → 桌面 Overview 两栏仍纵向堆叠。修复：桌面规则改为 `.report-accordion-body, .report-accordion-body.is-active { display: contents }`。实测桌面恢复 side-by-side（x=21 / x=367）。
- **Playwright 实测**：
  - 移动：初始仅 Overview 可见，其余 3 个收起；点 cluster 标题栏 → cluster 展开、overview 收起；再点 cluster → 全折叠；grid 高 988.5px（内容驱动，非 579px 拉伸）；展开区内部纵向堆叠（UMAP cell 在 tables cell 上方，同 x 不同 y）。
  - 桌面（1440×900）：grid 702px×702px 2 列 2 行，4 个 Section 全可见，accordion 标题栏 `display: none`，Overview 两栏并排。
- **验证**：全量单测 1186 passed / 10 failed（与基线完全一致：story15_8 find+rg Windows、LabDashboard rg 守卫、LabDashboard-ws-crash、SubclusterPanel canvas flaky）/ 17 skipped；lint ✓；build ✓；移动 e2e（mobile-iphone + mobile-pixel）12/12 通过（accordion layout 2×2 + touch 3×2 + global-smoke 2）；桌面 result-page e2e 17 failed / 8 passed 与基线（stash 对比）完全一致，零新增。
- **Review 1 后补验**：7 个 patch 应用后 lint ✓ / build ✓ / 全量单测 1186+10 基线不变；移动 + 桌面 e2e 13/13 通过（含新增 `report-accordion-desktop.spec.ts` 桌面回归 1，chromium）。
- **未触碰**：EvidenceTable/WeightTable 触摸、CurtainDrawer、UmapCanvas、后端、非 ReportPage 的 Pinia/composable。

### File List

```
UPDATE: frontend/src/stores/report.js                — activeSection ref + setActiveSection + init 重置
UPDATE: frontend/src/views/ReportPage.vue            — 4 个 Section 外包 accordion header/body + a11y (aria-controls/type=button/aria-label 含标题)
UPDATE: frontend/src/assets/report-grid.css          — 修复 flex:1 窄条；accordion 移动/桌面规则 + overflow-x 横向收敛 + font-family
UPDATE: frontend/src/i18n/locales/zh-CN.js           — report.accordionExpand / accordionCollapse
UPDATE: frontend/src/i18n/locales/en-US.js           — report.accordionExpand / accordionCollapse
UPDATE: frontend/tests/unit/report-mobile-layout.test.js — 网格断言更新 + 新增 6 个 accordion 断言（含 flex column body）
UPDATE: frontend/tests/unit/ReportPage.test.js       — mock 工厂补 activeSection/setActiveSection
UPDATE: frontend/e2e/mobile-report-layout.spec.ts    — 重写为 accordion 冒烟（独占展开 + 堆叠 + 高度下限断言）
UPDATE: frontend/e2e/mobile-report-touch.spec.ts     — 交互前先展开对应 Section
UPDATE: frontend/e2e/mobile-global-smoke.spec.ts     — /result 段改断言 Overview 可见 + 4 标题栏
NEW:   frontend/e2e/report-accordion-desktop.spec.ts — 桌面 2×2 + 50:50 真浏览器回归 (BH7)
```

## Suggested Review Order

**Accordion 设计意图（入口）**

- 4 个 Section 外包独占折叠头/体，状态放 report store，默认 Overview
  [`ReportPage.vue:63`](../../frontend/src/views/ReportPage.vue#L63)

**Store 状态与动作**

- `activeSection` 默认 overview，`setActiveSection` 独占切换/全折叠，`init` 重置
  [`report.js:82`](../../frontend/src/stores/report.js#L82)
- 点击当前标题栏可收起为全折叠（exclusive toggle）
  [`report.js:486`](../../frontend/src/stores/report.js#L486)

**移动 CSS（窄条根因 + 折叠外观）**

- `.report-grid` 改 flex:none + content-height，修复 134px 窄条拉伸
  [`report-grid.css:19`](../../frontend/src/assets/report-grid.css#L19)
- 标题栏 44px 触控目标 + chevron 旋转
  [`report-grid.css:55`](../../frontend/src/assets/report-grid.css#L55)
- 展开体 flex column 保留 8px 间隙
  [`report-grid.css:99`](../../frontend/src/assets/report-grid.css#L99)

**桌面恢复（高风险：display:contents）**

- 桌面隐藏标题栏 + body `display: contents` 让 cells 重新参与 50:50 flex
  [`report-grid.css:158`](../../frontend/src/assets/report-grid.css#L158)

**无障碍**

- aria-expanded / aria-controls / id / type=button / aria-label 含区域名
  [`ReportPage.vue:77`](../../frontend/src/views/ReportPage.vue#L77)

**回归防护（测试）**

- 移动独占展开 + 堆叠高度下限断言（防"窄条"复发）
  [`mobile-report-layout.spec.ts:24`](../../frontend/e2e/mobile-report-layout.spec.ts#L24)
- 桌面 2×2 + 50:50 真浏览器回归（BH7）
  [`report-accordion-desktop.spec.ts:18`](../../frontend/e2e/report-accordion-desktop.spec.ts#L18)
- touch/global-smoke 已适配 accordion 展开前置
  [`mobile-report-touch.spec.ts:34`](../../frontend/e2e/mobile-report-touch.spec.ts#L34)
- 单测：网格断言更新 + 6 个 accordion 静态断言
  [`report-mobile-layout.test.js:163`](../../frontend/tests/unit/report-mobile-layout.test.js#L163)
