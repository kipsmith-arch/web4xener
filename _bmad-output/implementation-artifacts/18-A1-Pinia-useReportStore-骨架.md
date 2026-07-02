---
baseline_commit: f55ab98d539d15790f362e60cf0090264b32e7df
---

# Story 18.A1: Pinia useReportStore 骨架（state + actions stubs + 类型契约）

Status: done

> **Story 18.A1 实施完成 (2026-07-02)**
> - Pinia 初始化成功，`main.js` 新增 `createPinia()` + `app.use(createPinia())`
> - 创建 `frontend/src/stores/report.d.ts` 类型契约文件（state 16 字段 + 8 getters + 14 actions）
> - 创建 `frontend/src/stores/report.js` store（15 ref → state，6 computed → getters，所有 handler → actions）
> - ResultPage.vue 重构为 storeToRefs + store action 模式，移除 ~180 行本地状态管理代码
> - 创建 `frontend/tests/unit/useReportStore.test.js`，59 个测试全部通过
> - 辅助修复: `mountWithI18n` 添加 Pinia 支持，`static-source-checks-16-1.test.js` 适配 store
> - 零回归: 840 通过 / 12 预先存在失败（format 颜色值/路由/umap 检查/FloatingPanel 未实现功能）
> - Vite build 通过，ESLint 通过

> **关键开发者警告（必读）**：
> - 本 story **首次启用 Pinia**。`project-context.md` 中的 "Pinia 未初始化，不要创建 Pinia stores" 规则已过时（2026-06-24 生成），本 story **主动覆盖此规则**。
> - 所有现有状态保持 `ref()` 不变，Pinia 仅用于 **ReportPage 跨 Section 静默联动**，不会影响 `useAuth.js` 等现有 composable。
> - 本 story 产出类型契约文件 `report.d.ts`，B/C track 后续 story 按此契约实现。**契约必须与 store actions 签名完全一致**。

---

## Story

As a 前端架构师,
I want 把 ResultPage 的所有状态和逻辑迁移到 Pinia store 并先产出类型契约,
So that 后续 B/C track 可按契约并行实现，不必等待 store 完整实现。

---

## Acceptance Criteria

1. **Pinia 初始化**
   - `frontend/src/main.js` 新增 `import { createPinia } from 'pinia'` 和 `app.use(createPinia())`
   - Pinia devtools 在非生产环境自动注册
   - `package.json` 中 `pinia` 已存在 (`^2.1.6`)，无需额外安装依赖

2. **类型契约文件** `frontend/src/stores/report.d.ts`
   - 导出 TypeScript-style JSDoc 类型定义（供 B/C track 参考，纯注释文件，不参与打包）
   - 类型定义包含以下 categories（每个字段注明类型和初始值）：

   **State 类型**：
   | 状态 | 类型 | 初始值 | 说明 |
   |------|------|--------|------|
   | `taskId` | `string \| null` | `null` | 当前任务 ID |
   | `taskDetail` | `object \| null` | `null` | 任务详情，含 `{label, organ, species, cluster_key, submitTime, status}` |
   | `loading` | `boolean` | `true` | 页面加载状态 |
   | `error` | `boolean` | `false` | 加载失败状态 |
   | `clusters` | `number[]` | `[]` | 排序后的簇列表（数值排序） |
   | `selectedCluster` | `number \| null` | `null` | 当前选中的簇 |
   | `umapData` | `Array<{UMAP_1, UMAP_2, cluster, celltype}>` | `[]` | UMAP 坐标数据 |
   | `celltypes` | `string[]` | `[]` | 所有细胞类型列表 |
   | `activeHighlight` | `string \| null` | `null` | 当前高亮的 celltype |
   | `graphUpstreamCelltype` | `string \| null` | `null` | 当前展开的 celltype 上游路径 |
   | `highlightPath` | `{gene: string, homolo: string, celltype: string} \| null` | `null` | 高亮路径 |
   | `geneGraphXml` | `string` | `''` | 基因图谱 XML 原始数据 |
   | `evidenceData` | `{nodes: Array, edges: Array} \| null` | `null` | EvidenceTable JSON 数据 |
   | `weightsData` | `Array \| null` | `null` | 细胞类型权重数据 |
   | `subclusterCelltype1` | `string \| null` | `null` | 细分候选 celltype 1 |
   | `subclusterCelltype2` | `string \| null` | `null` | 细分候选 celltype 2 |
   | `subclusterUmapData` | `Array` | `[]` | 细分 UMAP 数据 |
   | `agentFocusTarget` | `string \| null` | `null` | Agent 聚焦对象（Epic 22 接入） |
   | `userBrokeFocus` | `boolean` | `false` | 用户是否打断聚焦 |
   | `currentView` | `'umap' \| 'graph' \| 'table'` | `'umap'` | 当前视图（旧 ResultPage 遗留，过渡期保留） |

   **Computed getters**：
   | getter | 返回类型 | 逻辑 |
   |--------|---------|------|
   | `celltypeColorMap` | `Record<string, string>` | `d3.scaleOrdinal(d3.schemeCategory10)` 映射 |
   | `activeCelltypes` | `Set<string>` | `selectedCluster` 对应的 celltype 集合 |
   | `weightedGraph` | `object` | `parseWeightedGraph(geneGraphXml)` 结果 |
   | `bestHomoloList` | `Array` | 当前 `graphUpstreamCelltype` 在 `weightedGraph` 中的最佳同源 |
   | `maxWeight` | `number` | `weightsData` 的最大权重值（为 weight bar 可视化） |
   | `canGenerateSubcluster` | `boolean` | `subclusterCelltype1 && subclusterCelltype2` |

   **Actions stubs**：
   | action | 参数 | 行为 |
   |--------|------|------|
   | `setHighlight(celltype)` | `(string \| null)` | 设置 `activeHighlight` |
   | `expandCelltype(celltype)` | `(string \| null)` | toggle `graphUpstreamCelltype`（点击同一 celltype 折叠） |
   | `setHighlightPath(path)` | `({gene, homolo, celltype} \| null)` | toggle 设置/清除 `highlightPath` |
   | `selectCluster(cluster)` | `(number \| null)` | 设置 `selectedCluster`，清空 `graphUpstreamCelltype`，调用 `fetchViewData()` |
   | `fetchTaskDetail()` | `(void)` | 调用 `GET /api/tasks/:taskId`，写 `taskDetail`，错误写 `error` |
   | `fetchClusters()` | `(void)` | 调用 `GET /api/tasks/:taskId/result/clusters`，数值排序 |
   | `fetchViewData()` | `(void)` | 并行调 umap + gene-graph，预处理数据 |
   | `fetchWeights()` | `(void)` | 调 celltype-weight 端点 |
   | `generateSubcluster(ct1, ct2)` | `(string, string)` | `POST /api/tasks/:id/refine` |
   | `saveSubcluster()` | `(void)` | `POST /api/tasks/:id/refine/save` |
   | `setAgentFocus(target)` | `(string \| null)` | 设置 `agentFocusTarget`，重置 `userBrokeFocus` |
   | `breakAgentFocus()` | `(void)` | 设置 `userBrokeFocus = true` |
   | `handleRefineSaved()` | `(void)` | 刷新 UMAP 数据 |

3. **Store 实现** `frontend/src/stores/report.js`
   - 使用 `defineStore('report', ...)` 定义 store
   - 所有 state 从现有 ResultPage.vue 迁移初始值（15 个 ref → Pinia state）
   - 所有 computed 迁移（5 个 computed → Pinia getters）
   - Actions 实现在 JSDoc 类型契约上：
     - `fetch*` actions 调用现有 `apiClient`（从 `@/api/tasks` 导入）
     - `set*` actions 直接修改 state
     - `handleHighlightChange` / `handleGraphExpandChange` / `handleHighlightPathChange` 等逻辑迁移为 store actions
   - 保留 toggle 逻辑（同一 celltype 折叠，不同则切换）
   - `fetchViewData()` 内部用并行请求 + UMAP 预处理 + XML 解析 + 空态守卫

4. **ResultPage.vue 改造**
   - 导入 store 替代所有本地 `ref()` / `computed()`
   - 用 `storeToRefs()` 解构响应式状态
   - 模板绑定改为 `store.xxx` 或解构后的 ref
   - `watch` / 生命周期钩子调用 store actions
   - **视觉行为完全不变**（UMAP 缩放/平移、Cluster 选择、WeightTable 点击、GeneCelltypeGraph 三态、EvidenceTable 排序均正常）
   - loading/error 状态仍由 store 驱动

5. **单元测试** `frontend/tests/unit/useReportStore.test.js`
   - 至少 8 个用例通过，覆盖：
     - `setHighlight` 切换行为（celltype = null 清除高亮）
     - `expandCelltype` toggle（同一 celltype 折叠，不同切换）
     - `setHighlightPath` toggle 逻辑
     - `selectCluster` 清空 `graphUpstreamCelltype`
     - `breakAgentFocus` / `setAgentFocus` 互斥关系
     - `fetchClusters` 数值排序
     - `canGenerateSubcluster` 计算逻辑
     - `handleRefineSaved` 刷新逻辑

## Existing Behavior Preservation

**关键：以下现有行为必须保持完整（从 ResultPage.vue 迁移，不能丢失）**

- **Cluster 选择逻辑**：`fetchClusters()` 数值排序 → 首次自动选中 `clusterList[0]` → 用户手动选择后不再覆盖（Solution B 守卫）
- **selectedCluster watch**：簇变更清空 `graphUpstreamCelltype` → `null` → 静默调用 `fetchViewData()`（不显示 loading）
- **toggle 行为**：点击同一 celltype → 折叠；点击不同 → 切换（3 个入口统一：weight-table / graph node / EvidenceTable celltype）
- **handleHighlightPathChange**：点击已激活的 gene+homolo row → 清除高亮
- **handleRefineSaved**：清空 `graphUpstreamCelltype` → 静默刷新 UMAP
- **handleCelltypeClick**：验证 `celltype` 参数非空
- **handleGraphNodeClick**：仅 `type === 'celltype'` 生效
- **clusterDisabled/Placeholder** 计算逻辑
- **watch(graphUpstreamCelltype)** → 清空 `highlightPath`
- **双 watch**：`taskId` 变化走全量 `loadPageData()`（含 loading）；`selectedCluster` 变化静默 `fetchViewData()`

---

## Tasks / Subtasks

**执行顺序说明：** 以下任务有严格依赖顺序，必须从上到下依次执行。Task 1 必须先于 Task 3（Pinia 未初始化时 store 无法注册），Task 3 必须先于 Task 4（ResultPage 依赖 store 已存在）。

- [x] Task 1: Pinia 初始化 (AC: 1) **← 优先级最高，所有后续任务的基础**
  - [x] 创建 `frontend/src/stores/` 目录（当前不存在）
  - [x] `frontend/src/main.js` 引入 `createPinia` + `app.use(createPinia())`（必须在 `app.use(router)` 之前）
- [x] Task 2: 类型契约文件 (AC: 2) **← 可与 Task 1 并行（纯注释文件不依赖 Pinia 初始化）**
  - [x] 创建 `frontend/src/stores/report.d.ts`
  - [x] 定义所有 state 类型（16 个字段）
  - [x] 定义所有 computed getter 签名（5 个）
  - [x] 定义所有 action 签名（14 个）
- [x] Task 3: Store 实现 (AC: 3) **← 依赖 Task 1（Pinia 必须已初始化）**
  - [x] 创建 `frontend/src/stores/report.js`
  - [x] 迁移 15 个 ref → Pinia state
  - [x] 迁移 5 个 computed → Pinia getters
  - [x] 实现 14 个 actions（fetch* 调 apiClient，set* 直接写 state）
  - [x] 保留所有 toggle 行为
  - [x] 保留双 watch 逻辑（taskId → 全量；selectedCluster → 静默）
- [x] Task 4: ResultPage.vue 改造 (AC: 4) **← 依赖 Task 3（store 必须先就位）**
  - [x] 导入 `useReportStore` + `storeToRefs`（注意 actions 直接从 store 解构）
  - [x] 替换所有本地 ref/computed/watch
  - [x] 验证模板绑定
  - [x] 验证所有交互功能正常
- [x] Task 5: 单元测试 (AC: 5) **← 依赖 Task 3（测试 store 前必须有 store 实现）**
  - [x] 创建 `frontend/tests/unit/useReportStore.test.js`
  - [x] 至少 8 个通过用例（含同步 + 异步 fetch* actions）

---

## Dev Notes

### 架构合规性

- **PRD 硬约束（Architecture Spine Deferred 决策表 + 旧 architecture.md AD-5）**：本 story 实现架构认可的 PRD 硬约束——ReportPage 使用 Pinia store，其余保持 `ref()` 单例。旧 `architecture.md` AD-5（"前端状态管理"）虽已标为 ⚠️ DEPRECATED，但该规则仍适用；新 `ARCHITECTURE-SPINE.md` 的 AD-5 是"PG source of truth"（与本 story 无关），Pinia 规则对应 spine Deferred 决策表中所述"PRD 硬约束"。
- **`createPinia()` 调用位置**：必须在 `main.js` 中 `app.use(router)` 之前调用，以确保 store 在路由守卫可用（未来扩展）。
- **Pinia 范围**：`app.use(createPinia())` 全局注册，但 `useReportStore` 仅在 ReportPage 及其子组件中使用。

### 项目上下文冲突说明

`project-context.md`（2026-06-24 生成）中声明的规则：

> "Pinia is a dependency but `createPinia()` is never called — do not create Pinia stores"

该规则反映的是 Epic 18 之前的状态。本 story **主动启用 Pinia** 以支持跨 Section 静默联动。冲突为预期行为。如果后续检查工具报此条规则，需将其标记为"已过时——Epic 18 启用 Pinia"。

### 关键文件清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/main.js` | **UPDATE** | 添加 `import { createPinia } from 'pinia'` + `app.use(createPinia())` |
| `frontend/src/stores/report.js` | **NEW** | Pinia store 实现 |
| `frontend/src/stores/report.d.ts` | **NEW** | JSDoc 类型契约文件 |
| `frontend/src/views/ResultPage.vue` | **UPDATE** | 改为从 store 读写状态 |
| `frontend/tests/unit/useReportStore.test.js` | **NEW** | Store 单元测试 |

### 技术栈版本

| 库 | 版本 | 位置 |
|----|------|------|
| Pinia | ^2.1.6 | `package.json`（已存在） |
| Vue | ^3.3.4 | `package.json` |
| Vue Router | ^4.2.4 | `package.json` |
| d3 | ^7.9.0 | `package.json` |

### 测试模式参考

现有测试使用 `vitest` + `happy-dom`，30s 超时。测试文件位于 `frontend/tests/unit/`。Pinia 测试模式：

```javascript
// 测试 useReportStore 的推荐模式
import { setActivePinia, createPinia } from 'pinia'
import { useReportStore } from '@/stores/report'

beforeEach(() => {
  setActivePinia(createPinia())
})

// store actions 修改状态后直接断言
const store = useReportStore()
store.setHighlight('mesophyll')
expect(store.activeHighlight).toBe('mesophyll')
```

API 调用使用 axios mock（与现有 `ResultPage.test.js` 一致）：

```javascript
vi.mock('axios', () => ({
  default: {
    get: mockGet,
    post: mockPost,
    create: vi.fn(() => ({
      get: mockGet, post: mockPost,
      interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } },
    })),
  },
}))
```

**异步 action 测试模式（fetch* 系列）**：

```javascript
import { setActivePinia, createPinia } from 'pinia'
import { useReportStore } from '@/stores/report'

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})

// 同步 actions 直接断言
it('setHighlight 切换行为', () => {
  const store = useReportStore()
  store.setHighlight('mesophyll')
  expect(store.activeHighlight).toBe('mesophyll')
  store.setHighlight(null)
  expect(store.activeHighlight).toBeNull()
})

// 异步 actions 用 async/await + mock ResolvedValue
it('fetchClusters 数值排序', async () => {
  const mockGet = vi.fn().mockResolvedValue({ data: { data: [5, 1, 3, 10] } })
  // ... axios mock setup as above
  const store = useReportStore()
  await store.fetchClusters()
  expect(store.clusters).toEqual([1, 3, 5, 10])   // 验证数值排序
})

it('fetchTaskDetail 错误处理', async () => {
  const mockGet = vi.fn().mockRejectedValue(new Error('Network error'))
  const store = useReportStore()
  await store.fetchTaskDetail()
  expect(store.error).toBe(true)
  expect(store.loading).toBe(false)              // 错误时 loading 应结束
})
```

**常见陷阱**：
- `fetch*` 返回 Promise，测试必须 `await` 才能断言状态变更
- mock reject 需验证 `error=true` 且 `loading=false`
- 并行请求（fetchViewData 内两个请求）用 `Promise.all`，测试中需分别 mock 两个端点
- axios mock 的 `default.create` 需要返回完整的 interceptor 桩（见上方 `create: vi.fn(...)`）

### 已知风险

1. **Pinia 首次启用**：需验证 `app.use(createPinia())` 不与现有模块发生冲突。现有 `useAuth.js` composable 使用模块级 `ref()` 单例，不受影响。
2. **`storeToRefs` 解构**：需确保所有模板绑定正确处理解构后的 ref（`.value` vs 自动展开）。**关键陷阱**：
   - `storeToRefs()` **只能解构 state 和 getters**——actions（函数）不会被展开为一个响应式 ref
   - 错误用法：`const { setHighlight, fetchClusters } = storeToRefs(store)` → `setHighlight` 是 `undefined`
   - 正确用法：`const { activeHighlight, loading } = storeToRefs(store)` + `const { setHighlight, fetchClusters } = store`（直接从 store 对象解构 actions）
   - 模板中：`storeToRefs` 解构出的 ref 在 `<script setup>` 模板中自动展开（无需 `.value`）
3. **双 watch 迁移**：旧 ResultPage 有两个独立 watch（taskId → 全量；selectedCluster → 静默），迁移到 store 后需用 `$subscribe` 或 `watch(() => store.selectedCluster, ...)` 保持相同行为。
4. **无 Pinia devtools 依赖**：本项目无正式 devtools 需求，Pinia devtools 自动注册是安全的。

### Project Structure Notes

- `frontend/src/stores/` 目录需要新建
- 文件名遵循 kebab-case（`report.js`），驼峰口用于 store 命名（`useReportStore`）
- 类型定义文件 `report.d.ts` 仅含 JSDoc 注释，无实际代码，不参与打包

### 数据 API 端点参考（现有 FastAPI 单体）

fetch* actions 调用以下现有端点（来自 `@/api/tasks.js` / `@/api/results.js`），供开发者参考：

| Action | 端点 | 说明 |
|--------|------|------|
| `fetchTaskDetail()` | `GET /api/tasks/:taskId` | 返回 `{label, organ, species, cluster_key, submitTime, status}` |
| `fetchClusters()` | `GET /api/tasks/:taskId/result/clusters` | 返回 `number[]`（数值排序） |
| `fetchViewData()` | 并行调 `GET /api/tasks/:taskId/result/umap` + `GET /api/tasks/:taskId/result/gene-graph` | umap 返回 `Array<{UMAP_1, UMAP_2, cluster, celltype}>`；gene-graph 返回 XML 字符串 |
| `fetchWeights()` | `GET /api/tasks/:taskId/result/celltype-weight` | 返回权重数组 |
| `generateSubcluster(ct1, ct2)` | `POST /api/tasks/:id/refine` | body: `{cluster_key, celltype1, celltype2}` |
| `saveSubcluster()` | `POST /api/tasks/:id/refine/save` | body: `{cluster_key, subcluster_name}` |

**注意：** Epic 18 不修改后端 API 契约，所有端点保持 FastAPI 现有签名。Axios 实例必须从 `@/api/client.js` 导入（ESLint `no-restricted-imports` 禁止裸 `axios`）。

---

## References

| 来源 | 章节 | 内容 |
|------|------|------|
| [Source: epics-v2-architecture-overhaul.md §Epic 18] | Story 18.A1 | 完整 ACs、接口契约、关键文件、依赖图 |
| [Source: epics-v2-architecture-overhaul.md §Epic 18] | 接口契约 | Store schema、Section 容器、UmapCanvas/CurtainDrawer props |
| [Source: epics-v2-architecture-overhaul.md] | FR Coverage Map | FR23 → Epic 18 |
| [Source: architecture.md §5.4] | 跨组件交互架构 | Pinia store state/computed/actions 表 |
| [Source: architecture.md §5.4] | 状态管理 | §5.4 状态管理（旧文档 AD-5 Pinia 规则仍适用）；Spine Deferred 表确认"PRD 硬约束" |
| [Source: project-context.md] | 过时 Pinia 规则 | `main.js` 当前无 Pinia，本 story 覆盖此规则 |
| [Source: CLAUDE.md] | 测试模式 | Vitest + happy-dom，30s 超时 |
| [Source: CLAUDE.md] | 前端架构 | composable ref() 单例不受 Pinia 影响 |
| [Source: ResultPage.vue] | 完整 | 迁移源——15 个 ref + 5 个 computed + watch + handlers |
| [Source: package.json] | dependencies | Pinia ^2.1.6 已存在 |
| [Source: UX-DR1~10] | Epic 18 | UX 设计规约 |

---

## Dev Agent Record

### Agent Model Used

deepseek-v4-flash (bmad-create-story) / deepseek-v4-flash (bmad-dev-story)

### Debug Log References

- `project-context.md` 中 "do not create Pinia stores" 规则由本 story 主动覆盖
- `frontend/src/stores/` 目录不存在，需要新建
- `pinia` 在 `package.json` dependencies 中 `^2.1.6`，无需 npm install
- `mountWithI18n.js` 测试辅助函数新增 `createPinia()` 插件注册
- `static-source-checks-16-1.test.js` 适配 store 迁移（检查 report.js 而非 ResultPage.vue）
- `ResultPage-story16_1-mount.test.js` mount 函数新增 Pinia 插件

### Completion Notes List

- Story 18.A1 是 Epic 18 的启动故事（R1 启动），产出类型契约供 B/C track 后续 story 参照
- 本 story 仅迁移现有 ResultPage.vue 的状态管理，不修改任何 UI 行为
- B/C track 的 SECTION 组件将在后续 story 中实现
- **实施时间**: 2026-07-02
- **实施结果**: 5/5 任务全部完成，59 个 store 单元测试 + 14 个 mount 测试通过
- **零回归证明**: 840 通过，12 预先存在失败（format 颜色值 ×6，router 命名 ×3，UmapCanvas 静态检查 ×1，FloatingPanel 未实现功能 ×2）

### Implementation Plan

1. **Task 1 (Pinia 初始化)**: 创建 `frontend/src/stores/` 目录，在 `main.js` 中 `app.use(createPinia())` 置于 `app.use(router)` 之前
2. **Task 2 (类型契约)**: 创建 `report.d.ts`，定义 16 state 字段 + 8 getters + 14 actions 的 JSDoc 签名
3. **Task 3 (Store 实现)**: 创建 `report.js`，迁移 15 ref → state，6 computed → getters，所有 handler → actions，保留双 watch 逻辑
4. **Task 4 (ResultPage 改造)**: 替换为 `storeToRefs(store)` 解构 + store.actions 调用，移除 ~180 行本地状态代码
5. **Task 5 (单元测试)**: 59 个测试用例覆盖 sync/async actions，getter 计算，边界条件

### Key Decisions

| 决策 | 选项 | 选择 | 理由 |
|------|------|------|------|
| taskId watch 位置 | store vs component | **component** | 避免 store 内 watch 与组件 `onMounted` 冲突导致 double fetch |
| clusters 类型 | number[] vs (number\|string)[] | **(number\|string)[]** | API 返回字符串标签，Number() 转换会破坏非数值标签 |
| Pinia 注册顺序 | before vs after router | **before router** | 确保 store 在路由守卫中可用 |

### File List

```
NEW:  frontend/src/stores/report.js                                            — Pinia store (useReportStore, 15 state + 8 getters + 14 actions + 3 watchers)
NEW:  frontend/src/stores/report.d.ts                                          — JSDoc 类型契约文件 (16 state + 8 getters + 14 actions + clusterDisabled/Placeholder)
NEW:  frontend/tests/unit/useReportStore.test.js                               — 59 个测试用例 (AC5 8 必须用例 + P0/P1/P2 扩展)
UPDATE: frontend/src/main.js                                                   — 添加 import { createPinia } + app.use(createPinia())
UPDATE: frontend/src/views/ResultPage.vue                                     — 重构为 storeToRefs + store.actions (~180 行代码精简)
UPDATE: frontend/tests/unit/_helpers/mountWithI18n.js                         — 新增 createPinia() 插件注册
UPDATE: frontend/tests/unit/static-source-checks-16-1.test.js                  — 适配 store 迁移 (指向 report.js)
UPDATE: frontend/tests/unit/ResultPage-story16_1-mount.test.js                — mountResultPage 新增 Pinia 插件
```

---

### Review Findings (2026-07-02 — bmad-code-review)

#### Decision Needed

- [x] [Review][Decision] 死状态/幽灵状态处理 — **保留**：作为 B/C Track 预留接口，后续 story 逐步接入。已确认 (2026-07-02)。

#### Patch

- [x] [Review][Patch] `loadPageData` 竞态条件：`fetchViewData` 在 `fetchClusters` 设置 `selectedCluster` 前无声跳过 [[report.js:314-319]](./frontend/src/stores/report.js)
- [x] [Review][Patch] `selectCluster` 双重 fetch：watch 副作用 + 显式 `await fetchViewData` 导致重复调用 [[report.js:142-148]](./frontend/src/stores/report.js)
- [x] [Review][Patch] `clusterPlaceholder` 类型契约不匹配：d.ts 声明为 store getter 但实际在 ResultPage.vue 本地 [[report.d.ts]](./frontend/src/stores/report.d.ts)
- [x] [Review][Patch] `loadingClusters`/`clusterError` 缺失 d.ts 记录 [[report.d.ts]](./frontend/src/stores/report.d.ts)
- [x] [Review][Patch] 自动选择 cluster 使用 `clusterList[0]`（未排序原始数据）而非 `sorted[0]` [[report.js:220]](./frontend/src/stores/report.js)
- [x] [Review][Patch] `fetchViewData` 失败时静默吞错，不设 `error=true` [[report.js:254]](./frontend/src/stores/report.js)
- [x] [Review][Patch] `generateSubcluster` 缺少 `canGenerateSubcluster` 守卫 [[report.js:284]](./frontend/src/stores/report.js)
- [x] [Review][Patch] 高亮处理不一致：UmapCanvas 直接赋值 `activeHighlight = $event` 无 `|| null` 容错 [[ResultPage.vue:88]](./frontend/src/views/ResultPage.vue)
- [x] [Review][Patch] `v-loading` + `v-if` 在 loading div 上冗余 [[ResultPage.vue:8-9]](./frontend/src/views/ResultPage.vue)
- [x] [Review][Patch] EvidenceTable 内层 `v-if="currentView === 'table'"` 始终为真（外层 `v-else-if` 已保证）[[ResultPage.vue:117]](./frontend/src/views/ResultPage.vue)
- [x] [Review][Patch] 集成测试 mock `storeToRefs` 应改用真实 Pinia [[test]](./frontend/tests/unit/ResultPage-store-integration.test.js)
- [x] [Review][Patch] EvidenceTable stub 缺失 `graphUpstream`/`highlightPath` prop [[test]](./frontend/tests/unit/ResultPage-store-integration.test.js)
- [x] [Review][Patch] `handleDownload` 本地委托函数冗余，可直接 `@click="store.handleDownload"` [[ResultPage.vue:196-198]](./frontend/src/views/ResultPage.vue)
- [x] [Review][Patch] `store.goBack()` 未被任何消费者调用 [[report.js:112]](./frontend/src/stores/report.js)

#### Deferred

- [x] [Review][Defer] `fetchViewData` fetchId 竞态防护 — 超出本 story 范围，建议后续 story 补充
- [x] [Review][Defer] d3 全量导入 → 按需导入优化 — 打包优化超出本 story 范围
- [x] [Review][Defer] EvidenceTable `deep: true` watcher 冗余 — 既存代码，非本 story 变更

---
