---
title: '前端 i18n 批量迁移 1C: LoginModal + 节点信息 + AdminPage'
type: 'feature'
created: '2026-06-12'
status: 'done'
baseline_commit: 'c80d30d'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 用户实测反馈 /login 弹窗 + 节点 tooltip / /admin 页面仍硬编码中文。`LoginModal.vue` ~15 串(步骤标签 / 按钮 / 倒计时 / 错误 / 成功消息 / aria);`utils/node-display.js` ~8 串(节点类型名 + tooltip 字段名 + 占位符);`AdminPage.vue` ~6 串(4 卡片标题 + 标题 + 占位描述)。这 3 文件 1B-1/1B-2 边界刻意留给未来 spec,本 spec 一并清完。

**Approach:** 复用 1A `i18n/index.js` + 1B-1/1B-2 既有 catalog 模式,en-US/zh-CN **新增** `login.*` / `nodeDisplay.*` / `admin.*` 命名空间;`LoginModal.vue` / `AdminPage.vue` 走 `$t()` / `useI18n().t()`;`node-display.js` 改为接受 `t` 函数注入或从 i18n 实例读,避免 utils 直接依赖 vue-i18n;e2e/单测按英文基线更新。复用既有 `result.backHome` key(AdminPage 返回主页用)。

## Boundaries & Constraints

**Always:**
- 复用 1A/1B-1/1B-2:`@/i18n`、`useLocale()`、`$t()`、`fallbackLocale:'en-US'`、`mountWithI18n` 测试辅助。
- 仅迁移**用户可见**文案;代码注释、`console.*` 调试串、WebSocket 推的 detail 保持原样。
- 语义值不动:`visibility` 仍是 `'private'/'public'`、节点 `type` 仍是 `'gene'/'homolo'/'celltype'`,只翻显示 label。
- 新 key **必须同时**填 en/zh,**不允许只填一边**。
- AdminPage「返回主页」**复用** `result.backHome`(`Back to Home` / `返回主页`),不新建 `admin.backHome`。
- 死 key 复用(1B-1 留作复用):按需用 `common.submit/cancel/loading` 等,**不新增**未使用 key。

**Ask First:**
- 无(用户已锁定:登录弹窗 / 节点信息 / 隐含 AdminPage 一起做)

**Never:**
- 不重命名 vue 文件 / composable / utils 路径。
- 不改 `package.json` 依赖。
- 不引入 vue-i18n 之外的 i18n 库。
- 不动后端任何文件。
- 不动 `frontend/src/api/*` / `frontend/src/views/Landing.vue` / `LabDashboard.vue` / 结果展示页 5 文件 / 任务相关组件(均 1B-1/1B-2 已迁)。
- 不动 `frontend/e2e/results-api-auth.spec.ts`(断言后端中文)。
- 不动 `TaskForm.vue:400` 后端耦合 substring。
- 不改 `node-display.js` 颜色 / 半径 / tooltip 控制器(createNodeTooltip)的 API 行为,只翻 tooltip 内文案 + TYPE_LABEL 字段名。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 打开 LoginModal(步骤 1) | 默认首次访问 | 标题 / 副标题 / 标签 / 按钮 / aria 全英文 | N/A |
| 输入邮箱点击「发送验证码」 | 邮箱格式错 | `error = 'Invalid email format'` 走 i18n | 前端校验 |
| 后端 422 返 detail 数组 | 422 错误 | `getErrorMessage` 走 `login.error.badRequest` | 后端错不动 |
| 网络异常 | 离线 / 后端 500 | `login.error.networkError` | N/A |
| 步骤 2 倒计时 | 60s → 0 | `login.resendCountdown` 模板插值,实时更新 | N/A |
| 节点 tooltip(Graph / Table) | hover gene / homolo / celltype | `typeLabel.gene` / `homolo` / `celltype` 走 i18n | N/A |
| 节点无相连 | 孤立节点 | `nodeDisplay.noRelated` | N/A |
| 节点有权重 | 数值 weight | `nodeDisplay.weightLabel` + `weight.toFixed(3)` | N/A |
| AdminPage 4 卡片 | `/admin` 访问 | 4 卡片标题 + 主标题 + 占位描述全英文 | N/A |
| 切换 zh-CN + 刷新 | 调试 | 翻回中文,验证 catalog 完整无漏 key | 漏 key → console warn,回退 en-US |
| 缺失 key | 仅一边有 | 静默回退 en-US | `fallbackLocale:'en-US'` |

## Code Map

**目标文件(3 文件 ~29 用户可见串):**
- `frontend/src/components/LoginModal.vue` (~15) — `aria-label="关闭"` / 步骤 1 标题「登录」+ 副标题 + 邮箱 label / 按钮 loading/默认两态 / 步骤 2 标题「输入验证码」+ 修改按钮 / 倒计时/重新发送两态 / `getErrorMessage` 2 错误 / `handleSendCode` 邮箱格式错误 / 2 处成功消息
- `frontend/src/utils/node-display.js` (~8) — `TYPE_LABEL` 三项 gene/homolo/celltype + `nodeTooltipHtml` 内 `类型:` / `权重:` / `相连(${count}):` / `无相连节点` / `—` 占位
- `frontend/src/components/AdminPage.vue` (~6) — 4 卡片标题(系统状态/用户管理/任务管理/未命名第 4) + 主标题「管理后台」+ 占位描述 + 返回主页(复用 `result.backHome`)

**Catalog 扩展(2 文件):**
- `frontend/src/i18n/locales/en-US.js` — 增 `login.*` / `nodeDisplay.*` / `admin.*` 命名空间
- `frontend/src/i18n/locales/zh-CN.js` — 同上中文值

**`utils/node-display.js` 改造策略(关键决策):**
- 现状:`TYPE_LABEL` 是模块顶层 const,`nodeTooltipHtml(node, type, weight, related, shown)` 是纯函数(返回 HTML string),无 vue 依赖。
- 改造:把 `TYPE_LABEL` 替换为函数 `getTypeLabel(type)`,从 `i18n` 单例读(`import i18n from '@/i18n'`,`i18n.global.t('nodeDisplay.typeLabels.' + type)`);`nodeTooltipHtml` 同样注入 `t` 函数 / 或从 i18n 单例读。
- 副作用:2 个调用方(`GeneCelltypeGraph.vue` + `EvidenceTable.vue`)**无需改**,因为它们调的是 `nodeTooltipHtml(...)`,内部读 i18n 即可。
- 测试:`tests/unit/node-display.test.js`(若有)按英文基线更新断言。

**单测(受影响):**
- 复用 1A `tests/unit/_helpers/mountWithI18n.js`
- `LoginModal.test.js` / `AdminPage.test.js`(若有)mount 改 `mountWithI18n`,DOM 断言按英文基线更新
- `node-display.test.js`(若有)改 `nodeTooltipHtml` 输出为英文

**e2e 改英文基线:**
- `frontend/e2e/login.spec.ts` — 弹窗步骤 1/2 按钮 / 错误 / 倒计时中文字符串改英文
- 其它包含「登录」/「邮箱」/「验证码」/「系统状态」/「用户管理」/「任务管理」的中文断言同步改
- **保留** `frontend/e2e/results-api-auth.spec.ts`(断言后端中文,不动)

**刻意不动:**
- 后端 `backend/**`、所有 `*.api.*` 错误文案
- `frontend/src/views/Landing.vue` / `LabDashboard.vue` / 任务相关 / 结果展示页 5 文件(均 1B-1/1B-2 已迁)
- `frontend/src/api/*` / `frontend/src/utils/format.js` / `frontend/src/utils/compute-*.js`
- `frontend/e2e/results-api-auth.spec.ts`

## Tasks & Acceptance

**Execution:**
- [ ] 扩 `i18n/locales/{en-US,zh-CN}.js`:`login.*` / `nodeDisplay.*` / `admin.*` 命名空间
- [ ] 改造 `utils/node-display.js`:`TYPE_LABEL` 改 `getTypeLabel(type)` 从 i18n 读;`nodeTooltipHtml` 内文案走 i18n
- [ ] 迁移 `LoginModal.vue`(~15 串);`getErrorMessage` 错误文案走 i18n
- [ ] 迁移 `AdminPage.vue`(~6 串);返回主页按钮复用 `result.backHome`
- [ ] 单测 mount 改 `mountWithI18n`(若受影响);DOM 断言按英文基线更新
- [ ] e2e `login.spec.ts` 等改英文基线(**排除** `results-api-auth.spec.ts`)

**Acceptance Criteria:**
- Given 默认 en,when 打开 LoginModal / 悬停节点 / 打开 AdminPage,then 3 文件所有 UI 文案为英文,无 i18n 缺 key warning。
- Given `localStorage.locale='zh-CN'` 刷新,when 重新打开以上 3 个界面,then 所有命名空间文案翻回中文,验证 catalog 完整。
- Given 3 目标文件跑中文扫描,then 无用户可见中文残留(注释除外)。
- Given `npx vitest run`,then baseline+ 通过,0 新增失败由本 spec 引入。
- Given 受影响 e2e 子集跑,then 全绿(排除 `results-api-auth.spec.ts`)。
- Given 节点 tooltip,when hover gene/homolo/celltype,then 三类型名走 i18n,两视图(Graph + Table)展示一致。

## Verification

**Commands:**
- `cd frontend && npx eslint src/components/LoginModal.vue src/components/AdminPage.vue src/utils/node-display.js src/i18n/locales/en-US.js src/i18n/locales/zh-CN.js` — expected: 0 error
- `cd frontend && npx vitest run` — expected: baseline+ 通过,0 新增失败
- `cd frontend && npx playwright test e2e/login.spec.ts` — expected: 全绿
- `cd frontend && rg -n "[一-鿿]" src/components/LoginModal.vue src/components/AdminPage.vue src/utils/node-display.js | rg -v "^\s*//|^\s*\*|^\s*/\*"` — expected: 无命中(注释已排)

**Manual checks:**
- `npm run dev` → 打开 LoginModal(可从 NavHeader login 按钮),确认步骤 1/2 全部英文。
- 任一 `/result/<taskId>` 页面 → 鼠标悬停 UMAP / Graph / Table 节点,确认 tooltip 字段名(类型/权重/相连)英文。
- 访问 `/admin`(若路由可达),确认卡片标题 + 主标题 + 占位描述全英文;返回主页按钮英文。
- DevTools `localStorage.locale = 'zh-CN'` + 刷新 → 全部翻回中文;改回 `'en-US'` 翻回英文。

## Suggested Review Order

**Catalog (3 新 namespace)**
- `login.*` (16) / `nodeDisplay.*` (8 + 3 typeLabels) / `admin.*` (5)
  [`i18n/locales/en-US.js:1`](../../frontend/src/i18n/locales/en-US.js#L1) / [`i18n/locales/zh-CN.js:1`](../../frontend/src/i18n/locales/zh-CN.js#L1)

**Components (按用户路径)**
- 节点 tooltip(Graph + Table 共享入口)
  [`utils/node-display.js:1`](../../frontend/src/utils/node-display.js#L1)
  关键不变式:`nodeTooltipHtml` 入口签名 + `createNodeTooltip` API + `getNodeColor`/`getNodeRadius` 行为不变
- 登录弹窗(步骤 1 邮箱 → 步骤 2 验证码)
  [`components/LoginModal.vue:1`](../../frontend/src/components/LoginModal.vue#L1)
- 管理员着陆页(主标题 + 3 卡片 + 返回主页)
  [`components/AdminPage.vue:1`](../../frontend/src/components/AdminPage.vue#L1)
  复用 `result.backHome`(spec 显式,无 admin.backHome 死 key)

**Test 调整**
- 单测 `node-display.test.js` 翻 7 断言 + 移除 `TYPE_LABEL` import + 加 `getTypeLabel` 测试 2 个
- e2e `login.spec.ts` 翻 9 断言 + 4 mock 响应 detail 字符串同步

**Review Loopback (2026-06-13, 评审 0 minor — 0 patch)**
- 无新发现:1B-1/1B-2 留作复用的 3 死 key(`common.submit/confirm`、`task.form.cancel`)本批未新增/未引用——保持原样。
- `node-display.js` 从 const map 改函数 + utils 层 i18n 依赖,沿用 1B-1 App.vue 的"app-level provider 边界"模式:utils 调 i18n 单例,与 component 调 `useI18n()` 两条路径等价。
- 后端 `getErrorMessage` 透传 detail 字符串属 spec 边界(后端 spec 范围),1C 不修——`tests/unit/node-display.test.js` + 1C 实施均不依赖透传行为。
- vue-i18n miss-key 返回 key path 字符串属库既有行为,`getTypeLabel` 已加 miss-key 检测回退到 raw type。
