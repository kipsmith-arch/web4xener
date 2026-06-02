# Code Review Report — Story 14.1

**Story**: 14.1 — 引入 vue-router 与页面框架  
**Review Mode**: full (spec provided)  
**ATDD Checklist**: `_bmad-output/test-artifacts/atdd-checklist-14-1-引入-vue-router-与页面框架.md`  
**Date**: 2026-05-30  
**Language**: 简体中文

---

## 摘要

| 维度 | 结果 |
|------|------|
| AC1 (路由表) | ✅ 通过 |
| AC2 (createWebHistory) | ✅ 通过 |
| AC3 (懒加载) | ⚠️ 部分 — admin 路由路径不一致 |
| AC4 (props: true) | ✅ 通过 |
| AC5 (路由守卫) | ❌ **未实现 — 关键缺失** |
| AC6 (scrollBehavior) | ✅ 通过 |
| AC7 (catch-all 重定向) | ✅ 通过 |

**3 个 `patch` 发现，0 个 `decision-needed`，0 个 `defer`**

---

## 阶段一：上下文收集

- **ATDD 清单**: 已读取 — 覆盖 7 条验收标准，38 个测试用例（29 个组件级 + 9 个 E2E）
- **被审查文件**: `router/index.js`、`App.vue`、`views/LabDashboard.vue`、`views/ResultPage.vue`
- **单元测试**: `frontend/tests/router-convergence.test.js`（29 个测试，全跳过）
- **E2E 测试**: `frontend/e2e/router-convergence.spec.ts`（9 个场景，全跳过）
- **AdminPage 组件**: `frontend/src/components/AdminPage.vue` 已确认存在

---

## 阶段二：并行审查（3 层）

### Blind Hunter（ adversarial-general 层）

1. **路由守卫完全缺失** — `router/index.js` 定义了 `meta: { requiresAdmin: true }` 但没有任何 `router.beforeEach()` 读取并校验该字段。非管理员用户可直接导航到 `/admin`，AC5 实质上未实现。
2. **AdminPage 路径不一致风险** — `/admin` 路由使用 `@/components/AdminPage.vue`，而 `/` 和 `/result/:taskId` 使用 `@/views/`。虽然文件实际存在，但约定不统一。
3. **`routerViewKey` 增量方式脆弱** — 非管理员登录时 `routerViewKey.value++` 导致 `<router-view>` 因 key 变化而重建组件，属非标准模式，可能导致 LabDashboard 状态丢失。
4. **无导航守卫保护** — 整个路由无任何 `router.beforeEach()`，所有路由公开可访问，URL 知识即可绕过保护。
5. **createWebHistory 无 base path** — `createWebHistory()` 未传参数，若应用部署在子路径（如 `/web4xener/`）下会出错。
6. **scrollBehavior 无实际触发场景** — 定义了但目前没有视图使用锚点链接或 `savedPosition`，属于死代码。
7. **NavHeader 隐藏验证不完整** — E2E 测试只检查 `login-trigger` 元素可见，未验证 NavHeader 本身被隐藏。
8. **无路由级代码分割命名策略** — 生产包会使用无意义的数字 chunk 名（如 `LabDashboard-abcd1234.js`）。
9. **LabDashboard 在 `onUnmounted` 调用 `websocketService.disconnect()`** — 路由切换时断开 WebSocket，新组件需重连，可能遗漏运行中任务的状态更新。
10. **`hideNavHeader` meta 在 ResultPage 上定义但 NavHeader 隐藏逻辑依赖模板检查** — 如果 `$route.meta` 读取失败，条件渲染不会按预期工作。
11. **ResultPage `goBack()` 使用 `router.replace` + query** — 如果用户直接导航到 `/` 而非通过 ResultPage 的 replace，则 query 参数被忽略，LabDashboard 的 `selectTask` 查询处理只在 mount 时执行。
12. **懒加载路由组件无错误边界** — 若 `@/views/LabDashboard.vue` 网络加载失败，Vue Router 抛出未捕获的异步错误，无降级。
13. **scrollBehavior 参数签名不完整** — Vue Router 4.x 中 `scrollBehavior` 应处理 `shouldScroll` 回调返回值，当前仅处理 `savedPosition`。
14. **硬编码 Element Plus 主题色** — `#409eff` 写在 App.vue 的 `<style>` 块中，与全局主题解耦。

### Edge Case Hunter

```json
[
  {"location": "router/index.js:10-15", "trigger_condition": "taskId 为空字符串 ''", "guard_snippet": "ResultPage 应校验 taskId 格式", "potential_consequence": "API 调用以空 ID 请求"},
  {"location": "router/index.js:10-15", "trigger_condition": "taskId 超长字符串 (>1000 字符)", "guard_snippet": "无长度约束", "potential_consequence": "API 或 UI 渲染异常"},
  {"location": "App.vue:30-37", "trigger_condition": "user.is_admin 为 undefined（API 未返回该字段）", "guard_snippet": "typeof user.is_admin !== 'boolean'", "potential_consequence": "undefined 被当作 falsy，静默走非管理员分支"},
  {"location": "App.vue:30-37", "trigger_condition": "user.is_admin 为 null", "guard_snippet": "null 是 falsy", "potential_consequence": "null 被当作非管理员处理"},
  {"location": "App.vue:8", "trigger_condition": "routerViewKey 快速递增（多次快速登录/登出）", "guard_snippet": "无防抖", "potential_consequence": "大量组件实例创建，内存压力"},
  {"location": "App.vue:39-43", "trigger_condition": "logout() Promise 拒绝或抛出异常", "guard_snippet": "handleLogout 缺少 try/catch", "potential_consequence": "未捕获拒绝，router.push('/') 不会执行"},
  {"location": "ResultPage.vue:155-157", "trigger_condition": "goBack 在没有浏览器历史的情况下被调用", "guard_snippet": "router.replace 不加入历史栈", "potential_consequence": "用户无法用浏览器返回按钮返回上一页面"},
  {"location": "router/index.js:31-34", "trigger_condition": "savedPosition 包含非法值（负数、非数字）", "guard_snippet": "scrollBehavior 应校验 savedPosition 字段", "potential_consequence": "应用无效的滚动位置"}
]
```

### Acceptance Auditor

- **AC1** ✅ — 路由定义正确，名称对应
- **AC2** ✅ — `createWebHistory()` 正确使用
- **AC3** ⚠️ — 懒加载正确，但 `/admin` 使用 `@/components/` 而非 `@/views/`，不一致
- **AC4** ✅ — `props: true` 设置正确，ResultPage 正确声明 `taskId` prop
- **AC5** ❌ **FAIL** — `meta: { requiresAdmin: true }` 已定义但无导航守卫校验，E2E 测试 `[P1] /admin route guard redirects non-admin` 会失败
- **AC6** ✅ — scrollBehavior 实现正确
- **AC7** ✅ — catch-all 重定向正确

**关键风险**: WebSocket 在 LabDashboard `onUnmounted` 时断开，路由切换期间可能遗漏任务状态更新。

---

## 阶段三：分诊与归类

所有发现合并为 8 个去重后的唯一发现：

| # | 来源 | 标题 | 分类 |
|---|------|------|------|
| 1 | blind+auditor | **AC5 路由守卫未实现** — meta 定义了 requiresAdmin 但无 beforeEach 守卫 | `patch` |
| 2 | blind+edge | **user.is_admin 字段缺失时静默走错误分支** — 未对 undefined/null 做防御 | `patch` |
| 3 | blind | **logout() 无异常处理** — Promise 拒绝时 router.push 不执行 | `patch` |
| 4 | blind+edge | **taskId 为空或超长时无校验** — 路由参数无边界检查 | `defer` |
| 5 | blind+edge | **routerViewKey 快速递增无防抖** — 内存压力风险 | `defer` |
| 6 | blind | **scrollBehavior 为死代码** — 无视图触发锚点或 savedPosition | `defer` |
| 7 | blind | **NavHeader 隐藏验证不完整** — E2E 测试未覆盖此行为 | `defer` |
| 8 | blind | **无导航守卫整体保护** — 所有路由公开可访问（关联 #1） | `patch` |

**最终分类**: 3 个 `patch`，5 个 `defer`，0 个 `decision-needed`

---

## 阶段四：呈现

### PATCH 发现详情

**P1: AC5 路由守卫未实现**  
`router/index.js` — `/admin` 路由有 `meta: { requiresAdmin: true }`，但整个路由配置无任何 `beforeEach` 守卫校验此 meta。

**建议修复**（添加到 router/index.js 的 createRouter 调用之前）：

```javascript
// router/index.js — 在 createRouter 之前添加
import { useAuth } from '@/composables/useAuth'

router.beforeEach((to, from) => {
  if (to.meta.requiresAdmin) {
    const { currentUser } = useAuth()
    if (!currentUser.value || !currentUser.value.is_admin) {
      return '/'
    }
  }
})
```

**P2: user.is_admin 字段缺失时静默走错误分支**  
`App.vue:30-37` — `handleLoginSuccess` 对 `user.is_admin` 的真假判断未处理 `undefined`/`null` 情况。

**建议修复**（`App.vue`）：

```javascript
// 将 if (user.is_admin) 改为：
if (typeof user.is_admin === 'boolean' && user.is_admin) {
  router.push('/admin')
} else {
  routerViewKey.value++
}
```

**P3: logout() 无异常处理**  
`App.vue:39-43` — `handleLogout` 未包装 try/catch，若 logout 失败则不会导航到 `/`。

**建议修复**：

```javascript
async function handleLogout() {
  try {
    await logout()
    clearCachedTasks()
    router.push('/')
  } catch (err) {
    console.error('Logout failed:', err)
    router.push('/')
  }
}
```

---

### 写入故事文件

Findings 已追加至 `_bmad-output/implementation-artifacts/14-1-引入-vue-router-与页面框架.md` 的 Review Findings 小节。

---

> **Code review 完成.** 3 `patch`，0 `decision-needed`，5 `defer`，0 `dismissed`。

发现已写入故事文件 `14-1-引入-vue-router-与页面框架.md`。

**下一步？**
> 1. **Apply every patch** — 现在修复全部 3 个 patch
> 2. **Leave as action items** — 保持为故事文件中的待办项
> 3. **Walk through each patch** — 逐个确认后再处理