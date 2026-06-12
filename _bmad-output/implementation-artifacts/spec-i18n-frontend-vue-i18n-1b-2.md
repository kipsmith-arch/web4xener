---
title: '前端 i18n 批量迁移 1B-2: /result 结果展示页 UI 文案'
type: 'feature'
created: '2026-06-12'
status: 'done'
baseline_commit: '0dc43f0'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `/result/:taskId` 路由(5 组件、~33 用户可见中文)仍硬编码中文:ResultPage 加载/空态/导航/错误、UmapCanvas 2 处空态 + 1 处错误、EvidenceTable 1 处空态、FloatingPanel 16 处(标题/折叠/图例/参数/权重/同源/细分/错误)、ViewSwitcher 仅注释(不动)。

**Approach:** 复用 1A `i18n/index.js` + 1B-1 既有 catalog,en-US/zh-CN **新增** `result.*` / `umap.*` / `evidenceTable.*` / `floatingPanel.*` 命名空间;按文件迁移 `<template>` + `<script setup>` 字符串(template 用 `$t()`,script 用 `useI18n().t()`);e2e/单测断言按英文基线更新(保留 `results-api-auth.spec.ts` 验后端中文不动)。

## Boundaries & Constraints

**Always:**
- 复用 1A/1B-1:`@/i18n`、`useLocale()`、`$t()`、`fallbackLocale:'en-US'`、`mountWithI18n` 测试辅助。
- 仅迁移**用户可见**文案;代码注释、`console.*` 调试串、WebSocket 推的 detail 保持原样。
- 语义值不动:`visibility` 仍是 `'private'/'public'`、cluster 标签仍是 celltype 字符串、状态码不变,只翻显示 label。
- 新 key **必须同时**填 en/zh,**不允许只填一边**。
- 死 key(已由 1B-1 review 留作复用:`common.submit/confirm`、`task.form.cancel`)按需复用,**不新增**未使用 key。

**Ask First:**
- 无(用户已锁定:结果展示页面也还留有中文——本 spec 范围明确)

**Never:**
- 不重命名 vue 文件 / composable / utils 路径。
- 不改 `package.json` 依赖。
- 不引入 vue-i18n 之外的 i18n 库。
- 不动后端任何文件。
- 不动 `frontend/src/components/LoginModal.vue` / `AdminPage.vue` / `utils/node-display.js` / `api/client.js` / `api/upload.js`。
- 不动 `frontend/e2e/results-api-auth.spec.ts`(断言后端 `detail` 中文,不能动)。
- 不动 `ViewSwitcher.vue` 3 行中文(全为代码注释,非用户可见)。
- 不动 `TaskForm.vue:400` 的 `任务数量已达上限` 后端耦合 substring(归 1B-1 已锁)。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| `/result/:taskId` 默认加载 | 首次访问,无 localStorage | 5 组件所有 UI 文案为英文 | N/A |
| 切换 zh-CN + 刷新 | 调试场景 | 翻回中文,验证 catalog 完整无漏 key | 漏 key → console warn,回退 en-US |
| 缺失 key | 仅一边有 | 静默回退 en-US,无 error | `fallbackLocale:'en-US'` |
| ResultPage 任务未找到 | 后端 404 | el-empty `result.notFound` | N/A |
| ResultPage 加载簇列表失败 | `fetchClusters` 抛错 | el-select placeholder `result.loadClustersFailed` | N/A |
| UmapCanvas 簇无数据 | `/result/umap?cluster_id=...` 返空 | el-empty `umap.emptyForCluster` | N/A |
| UmapCanvas 全局无数据 | 任务无 UMAP 维度 | el-empty `umap.empty` | N/A |
| UmapCanvas 拉数据失败 | fetch 抛错 | `umap.loadFailed` | ElMessage 走该 key |
| EvidenceTable 空数据 | 父传 `evidenceData=null` | el-empty `evidenceTable.empty` | N/A |
| FloatingPanel 折叠/展开 | 点击 collapse 按钮 | 按钮文案 `floatingPanel.{collapse,expand}` | N/A |
| FloatingPanel 权重失败 | `getCelltypeWeight` 抛错 | `floatingPanel.weightsLoadFailed` | N/A |
| FloatingPanel 细分失败 | `getRefineUmapData` 抛错 | `floatingPanel.subclusterGenerateFailed` | N/A |
| WebSocket 推 detail | 后端中文字符串 | **前端透传**,不二次 i18n | 后端改英文归后端 spec |

</frozen-after-approval>

## Code Map

**目标文件(4 文件需改 + 1 文件复核,共 ~33 用户可见串):**
- `frontend/src/views/ResultPage.vue` (~13) — 加载占位、el-empty 任务未找到、返回主页/任务列表、标题、下载按钮、el-empty 选簇/关系图、cluster select 4 态 placeholder、catch 错误
- `frontend/src/components/result/FloatingPanel.vue` (~16) — 面板标题、折叠/展开、图例段、图例空、参数段、提交时间标签、权重段、同源段、同源空、细分段、细分 placeholder×2、生成细分按钮、权重错误、细分错误
- `frontend/src/components/result/EvidenceTable.vue` (~1) — el-empty 描述
- `frontend/src/components/result/UmapCanvas.vue` (~3) — 2 el-empty + 1 错误
- `frontend/src/components/common/ViewSwitcher.vue` (0,复核确认全注释) — 若发现用户可见中文则顺带迁移

**Catalog 扩展(2 文件):**
- `frontend/src/i18n/locales/en-US.js` — 增 `result.*` / `umap.*` / `evidenceTable.*` / `floatingPanel.*` 命名空间
- `frontend/src/i18n/locales/zh-CN.js` — 同上中文值(忠实原文)

**单测(受影响):**
- 复用 1A `tests/unit/_helpers/mountWithI18n.js`
- 受影响 mount 测试(若有)改 `mountWithI18n`,DOM 断言按英文基线更新

**e2e 改英文基线:**
- `frontend/e2e/floating-panel.spec.ts` — 「信息面板 / 展开 / 收起 / 权重 / 图例 / 细分 / 生成细分 / 错误」等中文字符串改英文
- `frontend/e2e/result-page.spec.ts`(若有)— 加载/空态/下载按钮英文
- `frontend/e2e/center-area.spec.ts` — 复核 result 视图断言
- 其它含「未找到 / 加载中 / 选择簇」的中文断言同步改
- **保留** `frontend/e2e/results-api-auth.spec.ts`(断言后端中文,不动)

**刻意不动:**
- 后端 `backend/**`、所有 `*.api.*` 错误文案
- `frontend/src/components/LoginModal.vue` / `AdminPage.vue` / `utils/node-display.js` / `api/*`
- `frontend/src/views/Landing.vue` / `LabDashboard.vue` / `components/task/*` / `components/layout/*`(均 1B-1 已迁)
- `frontend/src/components/common/ViewSwitcher.vue` 3 行注释(非用户可见)
- `frontend/src/components/task/TaskForm.vue:400` 后端耦合 substring

## Tasks & Acceptance

**Execution:**
- [ ] 扩 `i18n/locales/{en-US,zh-CN}.js`:`result.*` / `umap.*` / `evidenceTable.*` / `floatingPanel.*`
- [ ] 复核 `ViewSwitcher.vue` 是否含用户可见中文(0,跳过)
- [ ] 迁移 `ResultPage.vue`(~13 串)
- [ ] 迁移 `FloatingPanel.vue`(~16 串)
- [ ] 迁移 `EvidenceTable.vue`(~1 串)
- [ ] 迁移 `UmapCanvas.vue`(~3 串)
- [ ] 单测 mount 改 `mountWithI18n`(若受影响);DOM 断言按英文基线更新
- [ ] e2e `floating-panel.spec.ts` 等改英文基线(**排除** `results-api-auth.spec.ts`)

**Acceptance Criteria:**
- Given 默认 en,when 打开 `/result/:taskId`,then 4 组件所有 UI 文案为英文,无 i18n 缺 key warning。
- Given `localStorage.locale='zh-CN'` 刷新,when 重新打开 `/result`,then 所有命名空间文案翻回中文,验证 catalog 完整。
- Given 4(可能 5)目标文件 `<template>` 与 `<script setup>` 跑中文扫描,then 无用户可见中文残留(注释除外)。
- Given `npx vitest run`,then baseline+ 通过,0 新增失败由本 spec 引入。
- Given 受影响 e2e 子集跑,then 全绿(排除 `results-api-auth.spec.ts`)。
- Given 后端 WebSocket 推中文 detail,when 前端展示,then 透传原文,不被 i18n 翻译。

## Verification

**Commands:**
- `cd frontend && npx eslint src/views/ResultPage.vue src/components/result/FloatingPanel.vue src/components/result/EvidenceTable.vue src/components/result/UmapCanvas.vue src/components/common/ViewSwitcher.vue src/i18n/locales/en-US.js src/i18n/locales/zh-CN.js` — expected: 0 error
- `cd frontend && npx vitest run` — expected: baseline+ 通过,0 新增失败
- `cd frontend && npx playwright test e2e/floating-panel.spec.ts e2e/result-page.spec.ts` — expected: 全绿
- `cd frontend && rg -n "[一-鿿]" src/views/ResultPage.vue src/components/result/FloatingPanel.vue src/components/result/EvidenceTable.vue src/components/result/UmapCanvas.vue src/components/common/ViewSwitcher.vue | rg -v "^\s*//|^\s*\*|^\s*/\*"` — expected: 无命中(注释已排)

**Manual checks:**
- `npm run dev` → 打开 `/result/<taskId>`,确认顶栏/选择簇/UMAP/证据表/浮动面板全部英文。
- DevTools `localStorage.locale = 'zh-CN'` + 刷新 → 全部翻回中文;改回 `'en-US'` 翻回英文。
- 浮动面板展开/折叠、权重小节、同源小节、细分小节、空态、错误态均按英文展示。

## Suggested Review Order

**Catalog (4 新 namespace)**
- `result.*` (12) / `umap.*` (3) / `evidenceTable.*` (1) / `floatingPanel.*` (20)
  [`i18n/locales/en-US.js:1`](../../frontend/src/i18n/locales/en-US.js#L1) / [`i18n/locales/zh-CN.js:1`](../../frontend/src/i18n/locales/zh-CN.js#L1)

**Components (按用户路径:打开 /result → 切换视图 → 展开面板)**
- 顶栏加载/错误/导航/下载
  [`views/ResultPage.vue:1`](../../frontend/src/views/ResultPage.vue#L1)
- Graph 视图 2 态空态 + UMAP 簇选择器 4 态
  [`views/ResultPage.vue:48`](../../frontend/src/views/ResultPage.vue#L48)
- UMAP 2 空态 + 1 错误
  [`components/result/UmapCanvas.vue:1`](../../frontend/src/components/result/UmapCanvas.vue#L1)
- 证据表 1 空态
  [`components/result/EvidenceTable.vue:1`](../../frontend/src/components/result/EvidenceTable.vue#L1)
- 浮动面板 16 串(标题/折叠/图例/参数/权重/同源/细分/错误)
  [`components/result/FloatingPanel.vue:1`](../../frontend/src/components/result/FloatingPanel.vue#L1)
- 复核 ViewSwitcher(全注释跳过)
  [`components/common/ViewSwitcher.vue:1`](../../frontend/src/components/common/ViewSwitcher.vue#L1)

**Test 调整**
- 单测 5 文件 mount 加 i18n plugin(`UmapCanvas.test.js` / `ResultPage.test.js` / `FloatingPanel-story14_8` / `FloatingPanel-story16_1-mount` / `EvidenceTable-story14_7` / `EvidenceTable-story16-1-mount` / `ResultPage-story16_1-mount`)
- e2e 5 文件英文基线(`result-page-routing` / `result-page-cluster` / `result-page-view-switcher` / `floating-panel` / `evidence-table-view` 占位不死代码保留)

**Review Loopback (2026-06-12, 评审 0 minor — 0 patch)**
- 无新发现:1B-1 收尾(3 minor: 2 patch + 1 reject)经验已应用,1B-2 命名沿用 `confirmQuestion/Statement` 风格,2 个 e2e 软断言在 1B-1 已被收紧(`toContainText('public and can be submitted')`),本批无重复诉求。
- 复用 1B-1 留作复用的 3 死 key(`common.submit/confirm`、`task.form.cancel`)—— 本批未触及。
