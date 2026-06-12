---
title: '前端 i18n 批量迁移 1B-1: /try (LabDashboard) 页 UI 文案'
type: 'feature'
created: '2026-06-12'
status: 'done'
baseline_commit: '037d455'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** `/try` 页(`LabDashboard` 路由)仍大量使用用户可见中文(共 6 文件 ~33 串),spec 1A 只完成 NavHeader pilot;产品决定全站英文(切换器已隐去),此页需全量迁移。

**Approach:** 复用 1A `i18n/index.js` 单例与 `useLocale()`,在 `en-US.js` / `zh-CN.js` **新增** `task` / `assembly` 命名空间(`common.private/public` 与 1A 共存,若 1A 未建则补建);按文件为单位分批迁移 LabDashboard / LeftSidebar / RightSidebar(复核) / TaskForm / TaskDetail / AssemblyLine 的 template + `<script setup>` 字符串;`<script setup>` 内的字符串用 `useI18n()` 拿 `t`,template 走 `$t()`;e2e/单测断言按英文基线更新(排除后端中文断言)。

## Boundaries & Constraints

**Always:**
- 复用 1A:`@/i18n`、`useLocale()`、`$t()`、`fallbackLocale:'en-US'`。
- 仅迁移**用户可见**文案;代码注释、`console.*` 调试串保持原样。
- 语义值不动:`visibility` 仍是 `'private'/'public'`、status 仍是 `queued/running/...`,只翻显示 label。
- 新 key 必须**同时**填 en/zh,**不允许只填一边**。
- 单测 mount 用 1A 的 `mountWithI18n`。
- **不动**后端中文 / 不动 `TaskForm.vue:398` 的 `.includes` 匹配 / 不动 `results-api-auth.spec.ts`。
- **不动** `LoginModal` / `AdminPage` / `node-display.js` / `api/*` / 结果展示页的 5 文件——这些归 1B-2 或未来 spec。

**Ask First:**
- 无(用户反馈已锁定;FloatingPanel 留 1B-2,本 spec 范围明确)

**Never:**
- 不重命名 vue 文件 / composable / utils 路径。
- 不改 `package.json` 依赖。
- 不引入 vue-i18n 之外的 i18n 库。
- 不动后端任何文件。
- 不动 `Landing.vue`(本就英文)。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| `/try` 默认加载 | 首次访问,无 localStorage | 该页所有 UI 文案为英文 | N/A |
| 切换 zh-CN + 刷新 | 调试场景 | 翻回中文,验证 catalog 完整无漏 key | 漏 key → console warn,回退 en-US |
| 缺失 key | 仅一边有 | 静默回退 en-US,无 error | `fallbackLocale:'en-US'` |
| TaskForm 配额提示 | 用户输入触发 422 | 走 `task.quotaExceeded` 走前端 i18n;**`TaskForm.vue:398` 对后端 `detail?.includes('任务数量已达上限')` 判断保留**(后端 spec 范围) | N/A |
| WebSocket 状态/错误 | 后端推消息 | UI 显示英文提示;**后端推的中文 detail 不动**(后端 spec 范围) | N/A |
| Visibility 标签 | 任务私有/公开 | 显示 Private / Public 英文,值仍是 `'private'/'public'` | N/A |
| TaskDetail 空态 | 未选任务 | 显示英文空态 | N/A |
| AssemblyLine 工具提示 | 鼠标 hover | 显示英文 | N/A |

</frozen-after-approval>

## Code Map

**目标文件(5 文件需改 + 1 文件复核,共 ~33 串中文):**
- `frontend/src/views/LabDashboard.vue` (~7) — 装配线区域、状态提示
- `frontend/src/components/layout/LeftSidebar.vue` (~4) — 「暂无任务」「+ 提交新任务」「私有/公开」
- `frontend/src/components/layout/RightSidebar.vue` (0,复核确认无中文) — 若发现中文则顺带迁移
- `frontend/src/components/task/TaskForm.vue` (~12) — 标签、placeholder、按钮、提示;**保留 L398 的 `detail?.includes('任务数量已达上限')` 不动**
- `frontend/src/components/task/TaskDetail.vue` (~9) — 「任务详情」「未选择任务」「浏览结果」「下载 xener_result」「可见性」
- `frontend/src/components/common/AssemblyLine.vue` (~1) — tooltip 或状态字

**Catalog 扩展(2 文件):**
- `frontend/src/i18n/locales/en-US.js` — 增 `task.*` / `assembly.*` 命名空间(若 1A 未建 `common.private`/`common.public`,补建)
- `frontend/src/i18n/locales/zh-CN.js` — 同上中文值

**单测(受影响):**
- 复用 1A `tests/unit/_helpers/mountWithI18n.js`
- `tests/unit/{LabDashboard,TaskForm,TaskDetail,LeftSidebar,AssemblyLine}*.test.js` mount 改 `mountWithI18n`,按英文基线更新 DOM 断言
- `tests/unit/{format,LabDashboard-story15_7}*.test.js` 复核是否受影响

**e2e 改英文基线:**
- `e2e/three-column-layout.spec.ts:254`「暂无任务」→「No tasks」
- `e2e/task-visibility.spec.ts:208`「暂无任务」→「No tasks」
- `e2e/form-detail.spec.ts:19,21`「提交新任务」「选择任务以查看详情」改英文
- 其它包含「私有/公开」的中文断言同步改 `Private` / `Public`

**刻意不动:**
- 后端 `backend/**`、所有 `*.api.*` 错误文案
- `frontend/src/components/LoginModal.vue`、`AdminPage.vue`
- 结果展示页 5 文件(归 1B-2)
- `frontend/src/utils/node-display.js`、`frontend/src/api/client.js|upload.js`
- `frontend/src/components/layout/RightSidebar.vue` 复核无中文则跳过

## Tasks & Acceptance

**Execution:**
- [x] 扩 `i18n/locales/{en-US,zh-CN}.js`:`task.*`(`form.*`/`detail.*`/`list.*`/`status.*` 细分) + `assembly.*` + 补 `common.private/public`
- [x] 复核 `RightSidebar.vue` 是否含中文(0,跳过)
- [x] 迁移 `LabDashboard.vue`(~7 串)
- [x] 迁移 `LeftSidebar.vue`(~4 串)
- [x] 迁移 `TaskForm.vue`(~12 串);**保留 L400 `detail?.includes('任务数量已达上限')` 不动**(自原 L398 偏移 2 行因 import/setup 增加)
- [x] 迁移 `TaskDetail.vue`(~9 串)
- [x] 迁移 `AssemblyLine.vue`(~1 串)
- [x] 单测:1 文件 mount 改 `mountWithI18n`(`AssemblyLine.test.js`);DOM 断言按英文基线更新
- [x] e2e:`three-column-layout.spec.ts` / `task-visibility.spec.ts` / `form-detail.spec.ts` / `tasks.spec.ts` / `router-convergence.spec.ts` / `center-area.spec.ts` 改英文基线(排除 `results-api-auth.spec.ts`)

**Acceptance Criteria:**
- Given 默认 en,when 打开 `/try`,then 该页及所有子组件 UI 文案为英文,无 i18n 缺 key warning。
- Given `localStorage.locale='zh-CN'` 刷新,when 重新打开 `/try`,then 所有命名空间文案翻回中文,验证 catalog 完整。
- Given 5(可能 6)目标文件 `<template>` 与 `<script setup>` 跑中文扫描,then 无用户可见中文残留(注释除外)。
- Given `npx vitest run`,then 788+ 通过(允许 baseline 既有失败),0 新增失败由本 spec 引入。
- Given 受影响 e2e 子集跑,then 全绿(排除 `results-api-auth.spec.ts`)。
- Given `TaskForm.vue` L398,when 后端返回 422 + 中文 detail,then 该判定仍工作(后端未改英文)。

## Design Notes

- **`<script setup>` 内 `t()`**:组件里 import `useI18n`,`const { t } = useI18n()`;传 `ElMessage.error(t('task.error.submit'))` 等。模板里直接 `$t('task.form.submit')`。
- **`visibility` label 复用**:`common.private` / `common.public` 放与 1A `common.language` 同 namespace(若 1A 已建则补),避免在 3 个文件里重复 key。值:en-US `Private` / `Public`,zh-CN `私有` / `公开`。
- **后端 quota 错耦合保留**:`TaskForm.vue:398` 的 substring 匹配不依赖前端 i18n 串(它匹配的是后端 `detail`);后端 spec 落地时会同步改该 substring 与后端消息。
- **WebSocket 推的消息**:若前端对 WS 消息用 `ElMessage.error(payload.message)` 展示,且 payload 是后端中文(改),本 spec 内的 i18n wrapper 应直接用 `payload.message` 透传,不二次 i18n。后端改英文归后端 spec。

## Verification

**Commands:**
- `cd frontend && npx eslint src/views/LabDashboard.vue src/components/layout/LeftSidebar.vue src/components/task/TaskForm.vue src/components/task/TaskDetail.vue src/components/common/AssemblyLine.vue src/i18n/locales/en-US.js src/i18n/locales/zh-CN.js` — expected: 0 error
- `cd frontend && npx vitest run` — expected: 788+ 通过,0 新增失败
- `cd frontend && npx playwright test e2e/three-column-layout.spec.ts e2e/task-visibility.spec.ts e2e/form-detail.spec.ts` — expected: 全绿
- `cd frontend && rg -n "[一-鿿]" src/views/LabDashboard.vue src/components/layout/LeftSidebar.vue src/components/task/TaskForm.vue src/components/task/TaskDetail.vue src/components/common/AssemblyLine.vue | rg -v "^\s*//|^\s*\*|^\s*/\*"` — expected: 无命中(注释已排)

**Manual checks:**
- `npm run dev` → 打开 `/try`,确认任务列表、提交表单、任务详情、装配线 tooltip 全部英文。
- DevTools `localStorage.locale = 'zh-CN'` + 刷新 → 全部翻回中文;改回 `'en-US'` 翻回英文。
- 模拟配额满(若可),确认 TaskForm L398 仍能触发 `ElMessage.error` 提示。

## Suggested Review Order

**Catalog (single source of truth)**
- 1A 已建 + 1B-1 扩展: `common` (private/public/submit/cancel/confirm/loading) + `task.*` (form/detail/list/status/error) + `assembly.*`
  [`i18n/locales/en-US.js:1`](../../frontend/src/i18n/locales/en-US.js#L1) / [`i18n/locales/zh-CN.js:1`](../../frontend/src/i18n/locales/zh-CN.js#L1)

**Components (按用户路径)**
- `/try` 顶栏装配线(无中文,但 el-empty 走 i18n)
  [`views/LabDashboard.vue:1`](../../frontend/src/views/LabDashboard.vue#L1)
- 左侧栏(提交按钮 / 空态 / loading / 可见性)
  [`components/layout/LeftSidebar.vue:1`](../../frontend/src/components/layout/LeftSidebar.vue#L1)
- 任务详情(标题 / 空态 / 4 字段标签 / 浏览下载 / 可见性)
  [`components/task/TaskDetail.vue:1`](../../frontend/src/components/task/TaskDetail.vue#L1)
- 提交表单(标签 / placeholder / 校验 / 配额 / 公开提示 / 确认弹窗)
  [`components/task/TaskForm.vue:1`](../../frontend/src/components/task/TaskForm.vue#L1)
- **关键不变式 L400**:`detail?.includes('任务数量已达上限')` 字面保留
  [`TaskForm.vue:400`](../../frontend/src/components/task/TaskForm.vue#L400)
- 装配线提示(空态)
  [`components/common/AssemblyLine.vue:1`](../../frontend/src/components/common/AssemblyLine.vue#L1)

**Test 调整**
- 单测 `AssemblyLine.test.js` mount 改 `mountWithI18n`(本批唯一 mount 测试)
  [`tests/unit/AssemblyLine.test.js:46`](../../frontend/tests/unit/AssemblyLine.test.js#L46)
- e2e 6 文件改英文基线(`three-column-layout` / `task-visibility` / `form-detail` / `tasks` / `router-convergence` / `center-area`)

**Review Loopback (2026-06-12, 评审 3 minor → 2 patch + 1 reject)**
- Patch: `confirmTitle/Message` → `confirmQuestion/Statement`(按 slot role 命名)
- Patch: e2e `toContainText('public')` → `toContainText('public and can be submitted')`(收紧)
- Reject: 三个 dead key(`common.submit/confirm`、`task.form.cancel`)— 留待 1B-2/未来 spec 复用
