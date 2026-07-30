---
title: '统一顶部导航栏 + 独立 Cite 页 + 基因表过滤页'
type: 'refactor'
created: '2026-07-30'
status: 'done'
baseline_commit: 'd77cd98fb6543452009f3c01c3cdf6a07e665029'
review_loop_iteration: 0
context:
  - '{project-root}/_bmad-output/implementation-artifacts/spec-landing-homepage.md'
  - '{project-root}/_bmad-output/implementation-artifacts/spec-landing-header-footer-polish.md'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 首页(`/`)与试运行(`/try`)各自带不同顶栏——Landing 自带浅色固定栏、`/try` 等用绿色 Element Plus `el-header`(NavHeader)——视觉与导航割裂；cite 仅是 Landing 内一个锚点段；`species_celltype_..._gene_names.csv` 无页面入口。另外 `Xenologous Evidence-based Network Resolver` 描述需删除。

**Approach:** 新建一个共享混合顶栏 `TopNav.vue`(浅色、60px、全局 token、4 个路由链接 + 登录/登出区)在所有非结果页渲染，退役 Landing 自带 nav 与 NavHeader；新增 `/cite` 页(从 Landing 抽离)与 `/gene-table` 页(d3.csv 拉取静态 CSV + species/celltype 过滤)；全程 i18n。

## Boundaries & Constraints

**Always:**
- `TopNav.vue` 在 `App.vue` 经 `v-if="!$route.meta.hideNavHeader"` 渲染；高度恰好 60px(保 LabDashboard `calc(100vh - 60px)` 与 Landing `padding-top:60px` 不破)。
- TopNav 用全局 `design-tokens.css` token(`--color-primary` #0D7377 / `--color-surface` #FFF / `--color-text`)，不引入 Landing 的 `.landing-page` scoped token，不用 Element Plus `el-header`。
- TopNav 保留 NavHeader 既有 testid：`login-trigger`、`user-email`、`logout-btn`；Try 链接保留 `data-testid="nav-try"` 且 `to="/try"`；根元素 `data-testid="top-nav"`；logo + brand "xener" 可点回 `/`。
- 4 个导航链接用 `<router-link>`：Home `/`、Try `/try`、Cite `/cite`、Gene Table `/gene-table`；active 态用 `router-link-exact-active`。
- 所有新增可见文案走 i18n(en-US + zh-CN)，`$t()` 引用；brand "xener" 硬编码。
- Cite 页内容沿用 Landing 原 `#cite` 占位(under review)，改用全局 token 配色。
- 基因表 CSV 放 `frontend/public/species_celltype_Core_Broad_Narrow_Unique_gene_names.csv`，用 `d3.csv()` 拉取(d3 v7 已装，含 d3-dsv，处理引号逗号)；无新依赖。
- 基因表用 Element Plus `el-table`(全站既有)，species/celltype 两个 `el-select`(filterable + clearable)客户端 computed 过滤；基因名列 `show-overflow-tooltip` 截断。
- ReportPage(`/result/:taskId`)保持 `hideNavHeader: true`，沿用自有 `ReportHeader` + `report-back-btn`，不渲染 TopNav。

**Ask First:**
- 若删除 `NavHeader.vue` 影响到除 `App.vue` 与 `NavHeader.test.js` 外的引用点。
- 若基因表 180 行在低性能设备渲染卡顿需分页。

**Never:**
- 不改 LabDashboard/ResultPage/AdminPage 内部 UX(仅路由 meta 与顶栏来源切换)。
- 不引入新依赖；不用 papaparse/csv-parse。
- 不在 TopNav 加 LanguageSwitcher(维持 English-only UI 决策，见 NavHeader.vue 注释)。
- 不改后端；CSV 纯前端静态。
- 不保留 Landing 顶部 `<nav class="top">` 与 `#cite` 段(整段移除)。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 访客点 Home | 顶栏 Home 链接 | 路由 `/` 渲染 Landing(无自带 nav，TopNav 在上) | N/A |
| 顶栏切 Try | 点 Try | `/try` LabDashboard(TopNav 在上，60px) | N/A |
| 访客点 Cite | 顶栏 Cite | `/cite` 渲染引用占位块 | N/A |
| 访客点 Gene Table | 顶栏 Gene Table | `/gene-table` 表+过滤渲染；CSV fetch 中显 loading | fetch 失败显错误态 |
| 过滤 species+celltype | 选两个下拉 | 表仅显匹配行；清空回全量 | N/A |
| 已登录用户在 /try | 顶栏右侧 | 显 email + logout(testid 不变) | N/A |
| 结果页返回 | /result 点 back | 回 `/try`(ReportHeader 自有，不受 TopNav 影响) | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/components/layout/TopNav.vue` -- 新建；共享混合顶栏
- `frontend/src/components/layout/NavHeader.vue` -- 删除(退役)
- `frontend/src/views/CitePage.vue` -- 新建；从 Landing 抽离的引用页
- `frontend/src/views/GeneTablePage.vue` -- 新建；d3.csv + el-table + 双下拉过滤
- `frontend/public/species_celltype_Core_Broad_Narrow_Unique_gene_names.csv` -- 新建；根 CSV 副本
- `frontend/src/router/index.js` -- 加 `/cite`、`/gene-table`；`/` 去掉 hideNavHeader；`/result` 保留
- `frontend/src/App.vue` -- NavHeader→TopNav；删 `.el-header` 全局死规则
- `frontend/src/views/Landing.vue` -- 删顶部 nav(8-48)+ `#cite` 段(1284-1335)+ 对应 CSS(1510-1591、2057-2095)；删 "Xenologous..." 短语(64-67)；footer cite 锚点(1360)改 router-link `/cite`；删 `.landing-page{padding-top:60px}`(sticky 在流内无需偏移)
- `frontend/src/views/LabDashboard.vue` -- 不改(顶栏仍 60px)
- `frontend/src/i18n/locales/{en-US,zh-CN}.js` -- 删 `nav.title`；加 `nav.home/try/cite/geneTable` + `citePage.*` + `geneTable.*`
- `frontend/tests/router-convergence.test.js` -- 路由数 5→7，顺序/名称更新
- `frontend/tests/unit/NavHeader.test.js` -- 删除；新增 `TopNav.test.js`
- `frontend/e2e/landing.spec.ts` -- 断言 TopNav 在 `/` 可见 + nav-try href=/try
- `frontend/e2e/router-convergence.spec.ts` -- `.el-header` 可见断言换 `[data-testid=top-nav]`；`/result` 断言无 top-nav
- `frontend/e2e/{auth,login,form-detail,task-visibility,old-components-cleanup}.spec.ts` -- 无需改(testid 保留)，仅核对

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/components/layout/TopNav.vue` -- 新建：logo+brand(→/)+4 router-link(含 nav-try testid)+登录/登出区(login-trigger/user-email/logout-btn testid)；60px **sticky**(在流内占位)；全局 token；`router-link-exact-active` 高亮；`aria-label="Primary"` -- 共享顶栏
- [x] `frontend/src/views/CitePage.vue` -- 新建：移植 Landing `#cite` 内容(sec-head/bib/links 占位)，全局 token 配色，`<main>` landmark -- 独立引用页
- [x] `frontend/src/views/GeneTablePage.vue` -- 新建：d3.csv 拉 `/species_celltype_Core_Broad_Narrow_Unique_gene_names.csv`；el-table 16 列(基因名列 show-overflow-tooltip，计数值右对齐)；species+celltype 两个 el-select filterable+clearable 客户端 computed 过滤；loading/error 态；全 i18n -- 基因表过滤页
- [x] `frontend/public/species_celltype_Core_Broad_Narrow_Unique_gene_names.csv` -- 复制根 CSV -- 静态数据
- [x] `frontend/src/router/index.js` -- 加 `/cite`→CitePage、`/gene-table`→GeneTablePage；`/` 去 hideNavHeader；`/result` 保留 hideNavHeader；catch-all 仍 redirect `/` -- 路由扩展
- [x] `frontend/src/App.vue` -- import TopNav 替换 NavHeader；删 `.el-header` 全局规则(死代码)；LoginModal/handleLogout 不变 -- 顶栏来源切换
- [x] `frontend/src/views/Landing.vue` -- 删 `<header><nav class="top">`(8-48)+ `#cite` section(1284-1335)+ nav CSS(1510-1591)+ cite CSS(2057-2095)+ footer `#cite` 锚点(1360)改 router-link `/cite`；tagline 删 "Xenologous Evidence-based Network Resolver. " 前缀(64-67)；删 `.landing-page{padding-top:60px}`(sticky 在流内无需偏移) -- 移除自带 nav 与 cite
- [x] `frontend/src/i18n/locales/en-US.js` + `zh-CN.js` -- 删 `nav.title`；加 `nav.home/try/cite/geneTable`；加 `citePage.title`；加 `geneTable.{title,filterSpecies,filterCelltype,all,empty,loadError,column.*}` -- i18n
- [x] `frontend/tests/router-convergence.test.js` -- 路由数 7；断言 `/cite`、`/gene-table` 存在 -- 单测对齐
- [x] 删 `frontend/tests/unit/NavHeader.test.js`；新建 `frontend/tests/unit/TopNav.test.js` -- 挂载 TopNav 断言 nav-try/login-trigger/logout-btn/user-email 与 active class -- 单测
- [x] `frontend/e2e/landing.spec.ts` -- 断言 `[data-testid=top-nav]` 在 `/` 可见 + nav-try href=/try -- 冒烟对齐
- [x] `frontend/e2e/router-convergence.spec.ts` -- `.el-header` 可见断言换 `[data-testid=top-nav]`；`/result` 断言无 top-nav；nav-try 未知路由收敛保留 -- 收敛对齐

**Acceptance Criteria:**
- Given 访客在任意非结果页，when 看顶栏，then 见 logo+xener+4 链接(Home/Try/Cite/Gene Table)+登录区，高度 60px，配色 #0D7377/#FFF。
- Given 当前路由，when 看顶栏，then 对应链接为 active 高亮(router-link-exact-active)。
- Given Landing `/`，when 渲染，then 无自带 `<nav class="top">`、无 `#cite` 段、无 "Xenologous Evidence-based Network Resolver"；footer cite 指向 `/cite`。
- Given `/cite`，when 访问，then 见引用占位块(TopNav 在上)。
- Given `/gene-table`，when 访问，then 16 列表渲染，species/celltype 下拉过滤生效，CSV 来自 `/species...csv`。
- Given 已登录用户在 `/try`，when 看顶栏右侧，then 见 email + logout(testid: user-email/logout-btn)；登录/登出不破。
- Given `npm run build` + `npm run lint`，when 执行，then 通过。
- Given `npx playwright test --grep @smoke --project=chromium`，when 执行，then 冒烟通过。

## Design Notes

- **配色统一**：Landing 的 `--accent` 与 app 的 `--color-primary` 同为 #0D7377，TopNav 直接用全局 token 即可与 Landing 视觉一致，无需搬 `.landing-page` scoped token。
- **sticky 而非 fixed**：TopNav 用 `position: sticky; top:0`，在正常流内占 60px 高度，故 Landing 不再需要 `padding-top:60px`，LabDashboard `calc(100vh - 60px)` 仍成立(顶栏在视口顶吸住，下方剩余 100vh-60px)。比原 fixed 方案少一处偏移耦合点。
- **testid 保留是关键**：`login-trigger/user-email/logout-btn/nav-try` 保留可让 auth/login/form-detail/task-visibility 等 e2e 无需改动。
- **d3.csv** 自动处理引号逗号字段(RFC-4180)，基因名列安全；无需 papaparse。
- **预存失败非回归**：`SubclusterPanel.test.js`(连 :3000 后端，无服务器) 与 `story15_8-no-tmp-files.test.js`(Unix `find` 在 Windows 缺失) 在 baseline `d77cd98` 上即已失败，与本次改动无关。

## Verification

**Commands:**
- `cd frontend && npm run build` -- expected: 构建成功无报错
- `cd frontend && npm run lint` -- expected: 通过或仅自动可修复项
- `cd frontend && npx vitest run` -- expected: 单测通过(router-convergence + TopNav)
- `cd frontend && npx playwright test --grep @smoke --project=chromium` -- expected: 冒烟通过

**Manual checks:**
- `/` 见 TopNav、无自带 nav、无 cite 段、无 "Xenologous" 描述；`/cite`、`/gene-table` 可达且过滤生效；`/try` 登录/登出正常；`/result` 仍用 ReportHeader 返回。

## Suggested Review Order

**统一顶栏（核心入口）**

- 路由表扩展：`/cite`、`/gene-table` 就位，`/` 去掉 hideNavHeader、`/result` 保留
  [`index.js:16`](../../frontend/src/router/index.js#L16)

- 共享混合顶栏：sticky 60px、全局 token、4 个 router-link、testid 保留（emit 修正）
  [`TopNav.vue:87`](../../frontend/src/components/layout/TopNav.vue#L87)

- sticky 定位 + 全局配色，在流内占位（无需各页 padding-top/calc 适配）
  [`TopNav.vue:94`](../../frontend/src/components/layout/TopNav.vue#L94)

- App 切换 NavHeader→TopNav，并删 `.el-header` 全局死规则
  [`App.vue:4`](../../frontend/src/App.vue#L4)

**Landing 瘦身**

- 删自带 nav + `#cite` 段 + "Xenologous" 短语；footer cite 改 router-link `/cite`
  [`Landing.vue:22`](../../frontend/src/views/Landing.vue#L22)

**新页面**

- Cite 引用页：从 Landing `#cite` 抽离，全局 token 配色，占位链接 `@click.prevent`
  [`CitePage.vue:13`](../../frontend/src/views/CitePage.vue#L13)

- GeneTable：d3.csv + autoType 拉静态 CSV，解析引号逗号字段并自动转数值类型
  [`GeneTablePage.vue:129`](../../frontend/src/views/GeneTablePage.vue#L129)

- species/celltype 双下拉 computed 过滤；fetch 失败仅显错误态、不显空表
  [`GeneTablePage.vue:119`](../../frontend/src/views/GeneTablePage.vue#L119)

**i18n**

- 删 `nav.title`，加 `nav.home/try/cite/geneTable` + `citePage` + `geneTable` 命名空间
  [`en-US.js:24`](../../frontend/src/i18n/locales/en-US.js#L24)

**测试**

- 路由数 7、顺序与 `/cite`/`/gene-table` 断言
  [`router-convergence.test.js:102`](../../frontend/tests/router-convergence.test.js#L102)

- TopNav 单测：4 链接 + login/logout 事件
  [`TopNav.test.js:58`](../../frontend/tests/unit/TopNav.test.js#L58)

- e2e 冒烟：`/` 见 top-nav + nav-try→/try
  [`landing.spec.ts:9`](../../frontend/e2e/landing.spec.ts#L9)

- e2e 收敛：`.el-header` 断言换 `[data-testid=top-nav]`，`/result` 断言无 top-nav
  [`router-convergence.spec.ts:112`](../../frontend/e2e/router-convergence.spec.ts#L112)
