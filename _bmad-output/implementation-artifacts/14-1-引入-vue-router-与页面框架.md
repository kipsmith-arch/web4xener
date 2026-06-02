# Story 14.1: 引入 vue-router 与页面框架

Status: done

## Story

As a 前端开发人员,
I want 引入 vue-router 并配置页面路由系统,
so that 用户可以通过 URL 导航到不同页面，为三栏布局和独立结果展示页奠定基础。

## Acceptance Criteria

1. **路由配置**: 创建 `frontend/src/router/index.js`，配置以下路由：
   - `/` → LabDashboard（主页面）
   - `/result/:taskId` → ResultPage（结果展示页）
   - `/admin` → AdminPage（管理员后台）
   - 未匹配路由重定向到 `/`

2. **App.vue 重构**: App.vue 拆分为 `<router-view />` + NavHeader 组件，移除现有 `showAdmin` 条件渲染逻辑
   - NavHeader.vue 包含现有头部内容：应用标题 + 用户状态区（登录/登出）
   - ResultPage 的 NavHeader 增加 `[← 返回]` 按钮

3. **视图组件创建**:
   - `LabDashboard.vue` — 从 App.vue 提取任务列表逻辑，保持现有功能完整
   - `ResultPage.vue` — 创建骨架页面，接收 `taskId` 路由参数，展示基本任务信息。完整结果展示（UMAP/Graph/Table等）在 Story 14.5 实现。View Results 按钮继续打开 ResultDisplayModal（不改为路由跳转，保持向后兼容）

4. **功能完整性（无回归）**: 所有现有功能在新路由架构下正常运行：
   - 任务列表加载、排序（public 在前 private 在后）
   - WebSocket 实时状态更新
   - 登录/登出流程（useAuth composable）
   - TaskSubmitModal 提交任务
   - ResultDisplayModal 查看结果（迁移前保留）
   - 可见性切换
   - 管理员登录后跳转 `/admin`
   - 管理员页面 AdminPage 功能正常
   - 登出后回到 `/`

5. **路由守卫**:
   - `/admin` 路由：前端检查 `isAdmin`，非管理员重定向到 `/`
   - 页面刷新后保留路由状态（token 有效时自动恢复）

## Tasks / Subtasks

- [ ] 创建 `frontend/src/router/index.js` 路由配置 (AC: 1)
  - [ ] import createRouter, createWebHistory
  - [ ] 定义 routes: `/`, `/result/:taskId`, `/admin`
  - [ ] 配置 scrollBehavior（返回时保持位置）
- [ ] 创建 `frontend/src/views/LabDashboard.vue` (AC: 2, 3, 4)
  - [ ] 从 App.vue 提取任务列表核心逻辑（loadTaskList, handleStatusUpdate, sortTaskList, handleVisibilityChange, isRunningStatus, getProgressStatus, getStatusType, getStatusText, formatTime, formatSpecies, formatOrgan, viewResult, handleTaskSubmit, isTaskOwner, toggleLoading）
    - [ ] 连带迁移常量 `ALLOWED_SPECIES`（`formatSpecies` 的闭包依赖）
  - [ ] 保持所有 template 内容（el-header → NavHeader, el-main 中的任务卡片网格）
  - [ ] 保持 WebSocket 生命周期（onMounted/onUnmounted 不变）
  - [ ] **不提取** handleLoginSuccess / handleLogout — 这两个是 App.vue 的 LoginModal/NavHeader 事件 handler，留在 App.vue
- [ ] 创建 `frontend/src/components/layout/NavHeader.vue` (AC: 2)
  - [ ] 从 App.vue 提取 `<el-header>` 内容
  - [ ] 内部使用 `useRoute()` 检测当前路由，`route.name === 'ResultPage'` 时显示返回按钮（详见 Dev Notes 代码示例）
  - [ ] Emits: login-click（点击登录按钮）, logout（点击登出按钮）
  - [ ] 使用 useAuth composable 获取 isLoggedIn / currentUser 等状态
- [ ] 重构 App.vue (AC: 2, 4)
  - [ ] 替换条件渲染为 `<router-view />`
  - [ ] 注册 router, 移除 showAdmin ref
  - [ ] 保持全局样式
  - [ ] Modal 组件（TaskSubmitModal, ResultDisplayModal, LoginModal）保持在 App.vue 层级
- [ ] 改造 `frontend/src/components/AdminPage.vue` (AC: 2, 4, 5)
  - [ ] 移除 `defineEmits(['go-home'])`，替换为 `useRouter().push('/')`
  - [ ] watch(isAdmin) 守卫改为 `router.push('/')` 方式
  - [ ] "返回主页"按钮改为 `@click="router.push('/')"`
- [ ] 更新 `frontend/src/main.js` (AC: 1)
  - [ ] import router from './router'
  - [ ] app.use(router)
- [ ] 创建 `frontend/src/views/ResultPage.vue` (AC: 3)
  - [ ] 创建骨架组件：接收 `route.params.taskId`，展示任务基本参数信息
  - [ ] 使用 NavHeader（`showBack=true`）+ 基本任务信息展示
  - [ ] 预留 UMAP/Graph/Table 视图插槽位置（后续 stories 填充）
  - [ ] `/result/:taskId` 加载任务详情 API（GET /api/tasks/{taskId}）
  - [ ] **不迁移 ResultDisplayModal 逻辑** — =View Results= 按钮继续打开 Modal，Story 14.5 才做路由跳转替换
- [ ] 验证无回归 (AC: 3, 4)
  - [ ] 任务列表正确加载和排序
  - [ ] WebSocket 连接建立和状态更新
  - [ ] 登录弹窗和流程正常
  - [ ] 提交任务正常
  - [ ] 查看结果正常
  - [ ] 管理员跳转正常
  - [ ] 前后端 API 路径不变

## Dev Notes

### Architecture Compliance

- **架构 §12.8 / §14.2** 指定路由配置在 `frontend/src/router/index.js`（[Source: architecture.md#L757-L767]）
- **架构 §14.2** 指定视图文件在 `frontend/src/views/`：`LabDashboard.vue`, `ResultPage.vue`（[Source: architecture.md#L1283-L1286]）
- **架构 §14.2** 指定 NavHeader 在 `frontend/src/components/layout/NavHeader.vue`（[Source: architecture.md#L1293]）
- **UX §5.1.2** 描述了 NavHeader 设计：左侧应用名，右侧用户状态区；结果页增加 `[← 返回]` 按钮（[Source: ux-design-specification.md#L331-L341]）
- **UX §5.3** 描述了 ResultPage 的完整布局：顶部控制栏 + 主展示区 + 悬浮按钮组 + 可隐藏侧边悬浮窗（[Source: ux-design-specification.md#L591-L680]）

### Current State

- **vue-router ^4.2.4 已安装** (`frontend/package.json`)，但未在代码中使用。对应 epics.md AC「安装 vue-router 依赖」已预满足，无需额外安装
- **不存在** `router/` 或 `views/` 目录 — 需要从零创建
- **App.vue 是单体**（570行），通过 `showAdmin` ref 条件渲染 `AdminPage` vs 任务列表
- **main.js** 未注册 router
- **@ 别名**已配置（`frontend/vite.config.js`），导入可用 `@/router`、`@/views/` 等
- 所有 Modal 组件（TaskSubmitModal / ResultDisplayModal / LoginModal）保持全局注册，不迁移到视图层

### Key Migration Pattern

App.vue `showAdmin` 控制逻辑迁移：

```javascript
// Before (App.vue)
const showAdmin = ref(false)
// AdminPage v-if="showAdmin && isAdmin"
// template v-else → 任务列表

// After (Router)
// 路由定义
{ path: '/admin', component: AdminPage, meta: { requiresAdmin: true } }
// 登录成功 → router.push('/admin')
// 登出成功 → router.push('/')
```

### Critical Architecture Rules

1. **认证中间件降级规则**: `get_current_user` 永远不对未认证请求返回 401（[Source: architecture.md#L672-L674]）
2. **前端路由守卫**: 仅前端检查，后端 `/admin` 仍做后端验证（[Source: architecture.md#L762-L766]）
3. **认证状态模块作用域响应式单例**: useAuth composable 所有组件共享（[Source: architecture.md#L951-L988]）
4. **API 路径不变**: 所有 `/api/*` 端点路径不变，仅 URL 导航方式改变

### Libraries & Dependencies

| Library | Version | Status | Notes |
|---------|---------|--------|-------|
| vue-router | ^4.2.4 | ✅ 已安装 | 已在 package.json |
| vue | ^3.3.4 | ✅ 已安装 | 依赖自带 |

### Testing Requirements

- 路由切换后组件正确渲染（手动验证）
- 刷新页面后路由状态保持（需 token 有效）
- AdminPage 前端守卫：非管理员访问 `/admin` 重定向到 `/`
- 所有现有 E2E 测试不因路由引入而失败（选择器不变）

### File Structure

```
frontend/src/
├── router/
│   └── index.js              # ★ NEW — 路由配置
├── views/
│   ├── LabDashboard.vue      # ★ NEW — 主页面视图
│   └── ResultPage.vue        # ★ NEW — 结果展示页
├── components/
│   └── layout/
│       └── NavHeader.vue     # ★ NEW — 导航头部组件
├── App.vue                   # [MOD] 简化为 router-view + NavHeader + Modals
├── main.js                   # [MOD] app.use(router)
├── components/               # [KEEP] 所有组件保持
│   ├── TaskSubmitModal.vue
│   ├── ResultDisplayModal.vue (保留)
│   ├── LoginModal.vue
│   ├── AdminPage.vue
│   └── ...
├── composables/useAuth.js    # [KEEP]
└── api/                      # [KEEP]
```

### Vue Router Config

```javascript
// frontend/src/router/index.js
import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'LabDashboard',
    component: () => import('@/views/LabDashboard.vue'),
  },
  {
    path: '/result/:taskId',
    name: 'ResultPage',
    component: () => import('@/views/ResultPage.vue'),
    props: true,
  },
  {
    path: '/admin',
    name: 'AdminPage',
    component: () => import('@/components/AdminPage.vue'),
    meta: { requiresAdmin: true },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    return { top: 0 }
  },
})

// 前端路由守卫说明：
// /admin 的访问控制不能在 beforeEach 中实现，因为 useAuth 依赖
// Vue 组件上下文。实际检查在 AdminPage 组件内部完成：
// - AdminPage onMounted 调用 /api/auth/me 后端验证
// - AdminPage watch(isAdmin) 在 isAdmin 变为 false 时 router.push('/')
// 详见 Dev Notes 中 AdminPage 迁移部分

export default router
```

### App.vue 迁移指南

保留在 App.vue 的：
- `<router-view />` — 内容由路由控制
- `<NavHeader />` — 始终显示（所有路由上方），通过 emit 与 App.vue 通信
- **handleLoginSuccess(user)** — LoginModal 的 `@login-success` handler，执行 `clearCachedTasks()` + `router.push(user.is_admin ? '/admin' : '/')`
- **handleLogout()** — NavHeader 的 `@logout` handler，执行 `await logout()` + `clearCachedTasks()` + `router.push('/')`
- **handleTaskSubmit()** — TaskSubmitModal 的 `@submit` handler，轻量中继：触发 LabDashboard 重新加载任务列表（见下方 `router-view` key 模式）
- Modals（TaskSubmitModal, ResultDisplayModal, LoginModal）— 保持全局层级
- 全局样式

布局结构（App.vue → NavHeader / router-view）：
```html
<div id="app">
  <NavHeader @login-click="showLoginModal = true" @logout="handleLogout" />
  <router-view :key="routerViewKey" />
  <TaskSubmitModal v-model:visible="showTaskModal" :is-logged-in="isLoggedIn" @submit="handleTaskSubmit" />
  <ResultDisplayModal v-model:visible="showResultModal" :task-info="currentTaskInfo" />
  <LoginModal v-model:visible="showLoginModal" @login-success="handleLoginSuccess" />
</div>
```
- `<el-container>` 取消，NavHeader 自带 `<el-header>`，各视图内含 `<el-main>`
- `routerViewKey` ref 在 `handleTaskSubmit` 中 `routerViewKey.value++`，强制 LabDashboard 重新挂载并调用 `loadTaskList`

迁移到 LabDashboard.vue 的：
- 任务列表核心逻辑（`taskList`, `loadTaskList`, `handleStatusUpdate`, `sortTaskList`, `handleVisibilityChange`, `isRunningStatus`, `getProgressStatus`, `getStatusType`, `getStatusText`, `formatTime`, `formatSpecies`, `formatOrgan`, `viewResult`, `isTaskOwner`, `toggleLoading`）
- 常量 `ALLOWED_SPECIES`（`formatSpecies` 的闭包依赖）
- **不迁移** handleLoginSuccess / handleLogout — 它们是 App.vue 的事件 handler
- **handleTaskSubmit 保持轻量中继在 App.vue**：TaskSubmitModal 在 App.vue 层级 emit `@submit`，故 handler 需在 App.vue。迁移后简化为触发 LabDashboard 重新加载（通过 `<router-view :key="routerViewKey">` 或 provide/inject）
- WebSocket 生命周期（`onMounted`/`onUnmounted`）
- 任务卡片模板（el-card 网格）

### AdminPage 迁移（emit → router）

AdminPage 由路由渲染时，`emit('go-home')` 不会被捕获，需改为 router 导航：

```javascript
// AdminPage.vue — 修改前
<script setup>
import { watch } from 'vue'
import { useAuth } from '../composables/useAuth'
const emit = defineEmits(['go-home'])           // ❌ 删除
const { isAdmin } = useAuth()
watch(isAdmin, (val) => {
  if (!val) emit('go-home')                     // ❌ 改为 router.push('/')
}, { immediate: true })
</script>
<template>
  <el-button text @click="emit('go-home')">    // ❌ 改为 router.push('/')
</template>

// AdminPage.vue — 修改后
<script setup>
import { watch } from 'vue'
import { useRouter } from 'vue-router'           // ✅ 新增
import { useAuth } from '../composables/useAuth'
const router = useRouter()                       // ✅ 新增
const { isAdmin } = useAuth()
watch(isAdmin, (val) => {
  if (!val) router.push('/')                     // ✅ 修复
}, { immediate: true })
</script>
<template>
  <el-button text @click="router.push('/')">    // ✅ 修复
</template>
```

### Auto-Admin Navigation Pattern

管理员登录后导航到 `/admin` 的逻辑可以在两个位置实现：

**方案 A（推荐）— App.vue handleLoginSuccess 中处理：**

路由注册后 App.vue 可通过 `useRouter()` 访问 router，不改动 useAuth：

```javascript
// App.vue
import { useRouter } from 'vue-router'
const router = useRouter()

function handleLoginSuccess(user) {
  clearCachedTasks()
  if (user.is_admin) {
    router.push('/admin')      // ✅ App.vue 处理导航
  }
  // else: LabDashboard onMounted 会自动调用 loadTaskList
}

async function handleLogout() {
  await logout()
  clearCachedTasks()
  router.push('/')             // ✅ 登出回主页
}
```

**方案 B — useAuth.js 直接 import router（范围更大，耦合更高）：**

```javascript
// useAuth.js — 修改前
import { ref, computed } from 'vue'
// useAuth.js — 修改后
import { ref, computed } from 'vue'
import router from '@/router'               // ✅ 新增

async function login(email, code) {
  const response = await authApi.login(email, code)
  const { token, user } = response.data
  localStorage.setItem('xener_token', token)
  currentUser.value = user
  if (user.is_admin) router.push('/admin')  // ✅ 或在此跳转
  return user
}
```

推荐方案 A（保持 useAuth 纯数据层，导航逻辑在 App.vue 的 handler 中）。

### NavHeader Back Button Detection

NavHeader 放在 App.vue（所有路由之上），推荐内部使用 `useRoute()` 自动检测是否需要显示返回按钮：

```javascript
// frontend/src/components/layout/NavHeader.vue
<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'

const emit = defineEmits(['login-click', 'logout'])
const route = useRoute()
const router = useRouter()
const { currentUser, isLoggedIn } = useAuth()

// ResultPage 时显示返回按钮
const showBack = computed(() => route.name === 'ResultPage')

function goBack() {
  router.push('/')
}
</script>

<template>
  <el-header>
    <div class="header-content">
      <div class="header-left">
        <el-button v-if="showBack" text @click="goBack" class="back-btn">← 返回</el-button>
        <h1>Xenologous Evidence-based Network Resolver</h1>
      </div>
      <div class="user-area">
        <template v-if="isLoggedIn">
          <span class="user-email" data-testid="user-email">{{ currentUser.email }}</span>
          <button class="logout-btn" data-testid="logout-btn" @click="emit('logout')">登出</button>
        </template>
        <template v-else>
          <button class="login-btn" data-testid="login-trigger" @click="emit('login-click')">登录</button>
        </template>
      </div>
    </div>
  </el-header>
</template>
```

使用 emit 方式而不是 props 方式的原因是 NavHeader 在 App.vue 层级（所有路由之上），`useRoute()` 内部检测比从父组件传递 props 更简洁。emit 让 App.vue 统一处理导航逻辑（如登出后 router.push('/')）。

### Nginx SPA 配置

路由使用 `createWebHistory()`，生产部署需要 Nginx 将所有路径指向 `index.html`：

```nginx
# nginx.conf — 在 server block 中添加
location / {
    try_files $uri $uri/ /index.html;
}
```

不配置此项会导致非 `/` 路径刷新时返回 404。

### ResultPage 数据加载骨架

```javascript
// frontend/src/views/ResultPage.vue
<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'

const route = useRoute()
const router = useRouter()
const taskId = route.params.taskId
const taskDetail = ref(null)
const loading = ref(true)

onMounted(async () => {
  try {
    const res = await axios.get(`/api/tasks/${taskId}`)
    taskDetail.value = res.data
  } catch (err) {
    // 任务不存在则回到首页
    router.push('/')
  } finally {
    loading.value = false
  }
})
</script>
```

### Risk Mitigation

| Risk | Mitigation |
|------|-----------|
| 路由引入后 WebSocket 断连 | onUnmounted 只断开当前组件 WebSocket；路由切换时 LabDashboard unmount → WebSocket 断开 → remount 重新连接 |
| `showAdmin` → router 切换时模态框状态丢失 | Modal 保持在 App.vue 层级，不受路由切换影响 |
| 非管理员访问 `/admin` | AdminPage 内部 watch(isAdmin) + router.push('/') 守卫，配合后端 `/api/auth/me` 验证 |
| 页面刷新后路由丢失 | createWebHistory 依赖服务端配置；开发环境 Vite 默认支持，生产需 Nginx `try_files $uri $uri/ /index.html` |
| E2E 选择器变更 | 保留所有 `data-testid` 属性不变 |

### References

- [Source: architecture.md#L757-L767] — 前端路由表定义（/ /result/:taskId /admin）
- [Source: architecture.md#L1283-L1286] — 视图文件目录结构
- [Source: architecture.md#L1293] — NavHeader 组件位置
- [Source: architecture.md#L762-L766] — 管理员路由条件渲染 + 后端验证
- [Source: architecture.md#L951-L988] — useAuth 响应式单例模式
- [Source: ux-design-specification.md#L331-L341] — NavHeader UX 设计
- [Source: ux-design-specification.md#L591-L680] — ResultPage 布局设计（5.3.1）
- [Source: ux-design-specification.md#L876-L881] — `/admin` 路由说明（SPA 条件渲染迁移到 vue-router）
- [Source: epics.md#L1871-L1879] — Story 14.1 AC 清单

### ATDD Artifacts

- **ATDD Checklist**: `_bmad-output/test-artifacts/atdd-checklist-14-1-引入-vue-router-与页面框架.md`
- **Router Convergence Tests** (Vitest, 29 cases, RED): `frontend/tests/router-convergence.test.js`
- **E2E Convergence Tests** (Playwright, 9 scenarios, RED): `frontend/e2e/router-convergence.spec.ts`

所有测试均为 TDD RED 阶段 scaffolds — 实现前全部 `test.skip()`，实现后删除 `.skip` 即可激活验证。

### Previous Story Intelligence

Epic 14 是全新 Epic（UI v2 重构），此前无 13.x 的前端故事。Epic 12 前端工作（LoginModal, useAuth, 可见性控制）已建立模式：

- useAuth 是模块作用域响应式单例，所有组件共享（`frontend/src/composables/useAuth.js`）
- WebSocket 在 App.vue onMounted 中连接，管理 `handleStatusUpdate` 回调（`frontend/src/services/websocketService.js`）
- API 客户端使用 `BASE_URL = '/api'`（`frontend/src/api/auth.js`）
- 组件命名 PascalCase，放在 `frontend/src/components/` 扁平目录

### Post-Implementation Verification Checklist

- [ ] `npm run dev` 启动 Vite，路由 `/` `/result/test123` `/admin` 正常渲染且无 404
- [ ] 任务列表加载，状态更新（WebSocket）
- [ ] 登录→登出流程
- [ ] 管理员登录自动跳转 `/admin`
- [ ] 非管理员手动访问 `/admin` → AdminPage 内部守卫重定向 `/`
- [ ] 管理员页面 "← 返回主页" 按钮回到 `/`
- [ ] 刷新页面后，token 有效时保持登录状态和路由
- [ ] TaskSubmitModal 提交任务
- [ ] ResultDisplayModal 查看结果（保持原有功能）
- [ ] `View Results` 按钮从卡片触发结果查看（ResultDisplayModal 弹出，不跳转路由）
- [ ] 可见性切换正常
- [ ] 无控制台错误或 API 路径变更

## Dev Agent Record

### Agent Model Used

DeepSeek V4 Flash (BMad create-story skill)

### Completion Notes

- Story 14.1 创建于 Epic 14 (UI v2 全面重构) 启动时
- vue-router 已在 package.json 中但未使用 — 只需配置不须安装
- 当前 App.vue 单体模式通过 showAdmin 切换 AdminPage vs 任务列表
- 保持 Modal 组件在 App.vue 层级，LabDashboard 只负责任务列表
- 结果展示页 `/result/:taskId` 在此 story 只创建骨架，核心可视化（UmapCanvas/EvidenceTable）在后续 stories 实现

## Senior Developer Review (AI)

**Review Date**: 2026-05-27
**Review Outcome**: Changes Fixed
**Overall Assessment**: Good — implementation covers all ACs correctly. 4 patch findings address timing, fragility, and polish issues.

### Review Findings

#### Patch (4 items — fixable without ambiguity)

- [x] [Review][Patch] AdminPage 路由守卫在 auth 初始化前错误重定向 `frontend/src/components/AdminPage.vue:17-19` — `watch(isAdmin)` 在 `currentUser` 为 null 时触发 `immediate: true`，导致合法管理员直接导航到 `/admin` 时被错误重定向到 `/`。修复方案：增加守卫就绪检查，确保 auth 已加载后再执行重定向逻辑。

- [x] [Review][Patch] provide/inject 缺乏默认值保护 `frontend/src/views/LabDashboard.vue:115` — `inject('resultDisplay')` 未提供默认值，若 App.vue 移除 provide 则解构抛出运行时错误。修复方案：添加 `inject('resultDisplay', { showResultModal: ..., currentTaskInfo: ... })` 默认值。

- [x] [Review][Patch] 生产代码残留 console.log `frontend/src/App.vue:45` — `handleTaskSubmit` 中包含 `console.log('Task submitted successfully')` 调试语句。

- [x] [Review][Patch] ResultPage required prop 与路由参数回退冲突 `frontend/src/views/ResultPage.vue:47,55` — `taskId` 声明为 `required: true` 但同时提供 `route.params.taskId` 作为回退。两者始终一致（路由配置了 `props: true`），矛盾声明增加维护困惑。

#### Deferred (7 items — pre-existing or known constraints)

- [x] [Review][Defer] routerViewKey 递增强制所有路由组件重新挂载 `frontend/src/App.vue:45` — 在 `/result/:taskId` 页面提交任务时，`routerViewKey++` 会卸载/重挂 ResultPage。已知设计取舍，当前使用场景下不影响功能。deferred, known design tradeoff
- [x] [Review][Defer] 并发多任务 WebSocket 仅跟踪一个任务 `frontend/src/views/LabDashboard.vue:162` — `loadTaskList` 使用 `.find()` 仅订阅第一个运行任务。预存问题，非本变更引入。deferred, pre-existing
- [x] [Review][Defer] createWebHistory 需 Nginx SPA 回退配置 — 已知需求，已在 Dev Notes 和 nginx.conf 中记录。deferred, documented
- [x] [Review][Defer] AdminPage 组件在 @/components/ 而非 @/views/ — 路径不一致但 AdminPage 一直在此位置。deferred, pre-existing
- [x] [Review][Defer] 直接 axios 调用未携带认证 token — 缺少 axios 拦截器，但属预存模式。deferred, pre-existing
- [x] [Review][Defer] el-main 缺少 el-container 包裹 — 预存模板模式，Element Plus 未强制执行。deferred, pre-existing
- [x] [Review][Defer] task_id 松散比较（==） — WebSocket 回调中的预存模式，非本变更引入。deferred, pre-existing

