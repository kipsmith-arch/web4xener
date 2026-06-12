---
title: '前端 i18n 基础设施 + 中英切换器 (vue-i18n)'
type: 'feature'
created: '2026-06-12'
status: 'done'
baseline_commit: '7c6af30'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 前端 ~90 条用户可见中文硬编码,无任何 i18n 机制;产品要英文版同时保留中文、运行时可切换。

**Approach:** 接入 `vue-i18n`(Composition,`legacy:false`),搭 `en-US`/`zh-CN` 骨架与命名空间 catalog;`NavHeader` 挂中英切换器,选择持久化到 `localStorage`,默认 `en-US`;Element Plus locale 随之联动;`node-display.js` 等纯 JS 模块走 `i18n.global.t()`;**本 spec 只建基础设施 + NavHeader 一个 pilot 验证端到端可用**,其余 15 文件的批量迁移留给 spec 1B。

## Boundaries & Constraints

**Always:**
- 仅迁移**用户可见**文案;代码注释/`console.*` 调试串保持原样。
- 默认 `en-US`;切换后写 `localStorage`,启动时从 `localStorage` 读初值。
- 纯 JS 模块(`node-display.js`、`api/client.js|upload.js`)统一 `import i18n from '@/i18n'; i18n.global.t()`。
- 单测挂载组件用 `global.plugins:[i18n]` 注入,否则 `$t` 告警/挂载失败。
- `fallbackLocale: 'en-US'`,缺失 key 不报错。
- Element Plus locale 与 app locale 同源,切换时即时生效(date-picker/分页等)。

**Ask First:**
- 切换器位置:仅 `NavHeader.vue`;若想在 `Landing.vue` 也放,需扩范围。
- 单测迁移策略(本 spec 1A 不批量改断言,只保证基础设施能挂载;1B 再统一改)。

**Never:**
- 不引入后端 i18n / 不改后端中文 / 不动 `TaskForm.vue:398` 对后端中文串的 `.includes` 匹配(留给后端 spec)。
- 不改 `results-api-auth.spec.ts` 等断言**后端**中文文本的 e2e 用例。
- 不做按路由懒加载 locale、不引入第三方翻译服务。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 首次访问无偏好 | `localStorage` 无 locale | 渲染 en-US;EP 组件英文 | N/A |
| 切换到中文 | 点切换器选 zh-CN | 全站即时变中文、EP locale 变 zhCn、写 localStorage | N/A |
| 刷新后 | localStorage=zh-CN | 启动即 zh-CN | N/A |
| 缺失 key | 某 key 仅一种语言存在 | fallback 到 en-US,无控制台 error | `fallbackLocale: 'en-US'` |
| JS 模块取译文 | node-display 生成 tooltip | `i18n.global.t()` 返回当前 locale 文案 | key 缺失走 fallback |
| 切换器挂载点 | NavHeader 用户未登录 | 切换器仍可见可用 | N/A |

</frozen-after-approval>

## Code Map

- `frontend/package.json` -- 加 `vue-i18n` 依赖
- `frontend/src/i18n/index.js` (新) -- 单例 i18n 实例(`createI18n`,`legacy:false`,`fallbackLocale:'en-US'`,initial locale from `localStorage.locale`)
- `frontend/src/i18n/locales/en-US.js`,`zh-CN.js` (新) -- 按命名空间 `common/nav/auth` 的**空骨架**(每个文件导出命名空间对象;`nav` 至少含 `login`/`logout`/`back` 真实 key 与英文值 + 中文占位,以便 pilot 验证)
- `frontend/src/i18n/useLocale.js` (新) -- `useLocale()` composable:`locale` ref + `setLocale(l)`(写 localStorage + i18n.global.locale + 同步 `el-config-provider` 的 locale prop)
- `frontend/src/main.js` -- `app.use(i18n)`;**导出** `i18n` 单例供纯模块 import;`ElConfigProvider` 在 App.vue 中包裹,绑 computed locale
- `frontend/src/App.vue` -- 用 `<el-config-provider :locale="elLocale">` 包裹 `<router-view>`;按当前 `i18n.global.locale` 选 `zhCn` 或 `en`(从 `element-plus/es/locale/lang/en` 引入)
- `frontend/src/components/common/LanguageSwitcher.vue` (新) -- 两个按钮 EN / 中文(或 el-select);emit/不 emit,由 NavHeader 调 `setLocale`
- `frontend/src/components/layout/NavHeader.vue` -- 引入 `useLocale()` 与 `LanguageSwitcher`,把它放在 user-area 之前;**仅 pilot**:把 "返回/登出/登录" 三个按钮的中文改 `$t('nav.back'|'nav.logout'|'nav.login')`,作为完整链路验证
- `frontend/tests/unit/_helpers/mountWithI18n.js` (新) -- `mount(component, options)` 自动 `global.plugins:[i18n]`,供后续 1B 复用
- `frontend/src/i18n/locales/{en-US,zh-CN}.js` 里的 `nav` 命名空间(仅):`back`/`logout`/`login` 三 key

## Tasks & Acceptance

**Execution:**
- [x] `frontend/package.json` + `npm i vue-i18n@^9` -- 装依赖
- [x] `frontend/src/i18n/{index.js,useLocale.js,locales/en-US.js,locales/zh-CN.js}` -- 搭骨架;`nav` 命名空间含 `back/logout/login` 三 key(中英双值)
- [x] `frontend/src/main.js` -- `app.use(i18n)` 并 export 单例
- [x] `frontend/src/App.vue` -- 用 `<el-config-provider :locale>` 包裹 router-view;locale 按 `i18n.global.locale` 切
- [x] `frontend/src/components/common/LanguageSwitcher.vue` + 挂到 `NavHeader.vue` -- 切换器
- [x] `frontend/src/components/layout/NavHeader.vue` -- `setLocale` 接入;`返回/登出/登录` 按钮文案改 `$t('nav.*')` 作 pilot
- [x] `frontend/tests/unit/_helpers/mountWithI18n.js` -- 测试 mount helper

**Acceptance Criteria:**
- Given 默认无偏好,when 启动,then NavHeader 三按钮是英文 "Back/Logout/Login"(用 `data-testid` 验证),无 i18n 缺 key warning。
- Given 英文界面,when 点切换器选中文,then NavHeader 三按钮即时变"返回/登出/登录",刷新后保持中文。
- Given 当前 locale 改变,when 任何 EP 组件(如时间/分页)渲染,then 文案跟随(en↔zh)。
- Given NavHeader 三按钮用 `$t`,when 用 `mountWithI18n` 挂载,then 无 plugin 缺失错误。
- Given `localStorage.locale='zh-CN'`,when 重新加载,then 首屏即中文。

## Design Notes

- **JS 模块用全局 i18n**:`node-display.js`/API 拦截器在 `setup()` 之外,`useI18n()` 不可用 → 统一 `import i18n from '@/i18n'; i18n.global.t()`。要求 `i18n/index.js` 单例导出。
- **EP locale 联动**:把 `app.use(ElementPlus,{locale:zhCn})` 的静态 locale 改在 `<el-config-provider :locale="elLocale">` 上,值随 i18n 变化(`zhCn` ↔ `en` from `element-plus/dist/locale/en.mjs`)。
- **切换器 UI**:两按钮 EN / 中文(单选感);不引入 el-dropdown 复杂态;持久化 key 用 `locale`。
- **测试 helper 形态**:`export function mountWithI18n(component, options={}) { return mount(component, { global:{plugins:[i18n]}, ...options }) }`,**不**自动读 localStorage(测试期望确定性)。

## Verification

**Commands:**
- `cd frontend && npx eslint src/i18n src/components/common/LanguageSwitcher.vue src/components/layout/NavHeader.vue src/App.vue src/main.js tests/unit/_helpers/mountWithI18n.js` -- expected: 0 error
- `cd frontend && npx vitest run tests/unit/NavHeader*.test.js tests/unit/LabDashboard-story15_7.test.js tests/unit/format.test.js`(受影响子集或最近通过子集,验证 helper 不会破坏既有挂载) -- expected: 全绿
- `cd frontend && node -e "import('./src/i18n/locales/en-US.js').then(m=>console.log(Object.keys(m.default||m)))"` -- 验证 namespace 导出(quick smoke)

**Manual checks:**
- `npm run dev` → 默认英文;NavHeader 三按钮英文化;切换到中文→三按钮即时变"返回/登出/登录",刷新保持;切回英文同样。
- 任意含 EP 组件(分页/时间选择)页面,切换 locale → EP 文案跟随。

## Suggested Review Order

**i18n 基础设施 (entry point)**
- 单例 i18n 实例 + `readInitialLocale` try/catch + 导出 `SUPPORTED_LOCALES` 列表(EP locale 不在此 import,避免污染单测)
  [`i18n/index.js:1`](../../frontend/src/i18n/index.js#L1)
- `useLocale` 只读 `locale` + `setLocale` 校验+持久化+异常吞噬
  [`i18n/useLocale.js:1`](../../frontend/src/i18n/useLocale.js#L1)
- Locale 目录骨架:命名空间起手 `common` + `nav`,en-US/zh-CN 双值
  [`i18n/locales/en-US.js:1`](../../frontend/src/i18n/locales/en-US.js#L1) / [`i18n/locales/zh-CN.js:1`](../../frontend/src/i18n/locales/zh-CN.js#L1)

**Element Plus locale 联动**
- 卸载 `app.use(ElementPlus,{locale:zhCn})` 静态 locale,改为 `app.use(ElementPlus)` 仅做组件注册
  [`main.js:1`](../../frontend/src/main.js#L1)
- `App.vue` 用 `<el-config-provider :locale="elLocale">` 包裹 router-view,EP locale 查表
  [`App.vue:1`](../../frontend/src/App.vue#L1)

**Pilot: NavHeader 接入 i18n**
- `<LanguageSwitcher />` 挂到 NavHeader 的 `.user-area` 之前
  [`NavHeader.vue:1`](../../frontend/src/components/layout/NavHeader.vue#L1)
- 三按钮 `返回/登出/登录` → `{{ $t('nav.*') }}`;切换器 aria-label → `$t('common.language')`
  [`LanguageSwitcher.vue:1`](../../frontend/src/components/common/LanguageSwitcher.vue#L1)

**Test 基础设施**
- 共享 `mountWithI18n` helper(不读 localStorage,确定性)
  [`tests/unit/_helpers/mountWithI18n.js:1`](../../frontend/tests/unit/_helpers/mountWithI18n.js#L1)
- NavHeader.test.js: 改用 helper + 顺手修 baseline 的 `router.push('/')` → `'/try'` 断言
  [`tests/unit/NavHeader.test.js:46`](../../frontend/tests/unit/NavHeader.test.js#L46)

**Dep / Lock**
- `vue-i18n@^9.14.4` 装入 dependencies
  [`package.json:25`](../../frontend/package.json#L25)
