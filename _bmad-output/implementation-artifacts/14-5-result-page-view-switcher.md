# Story 14.5: 结果展示页 — 独立页面 + 视图切换

Status: done

## Story

As a 用户,
I want 在独立页面查看任务结果，并通过悬浮按钮在 UMAP / Graph / Table 视图间切换,
so that 我可以专注于结果分析，并获得比弹窗更完整、更沉浸的可视化体验。

## Acceptance Criteria

1. **/result/{taskId} 路由加载结果展示页**: 点击浏览结果按钮或直接访问 URL 均正确加载
2. **顶部导航栏**: [← 返回（保留选中任务）] + 任务名 + Cluster 选择器 + 下载结果.zip 按钮
3. **Cluster 选择联动所有视图**: 切换 cluster 时 UMAP/Graph/Table 全部基于同一 cluster 刷新，默认选中第一个
4. **UMAP 模式**: UmapCanvas.vue + filterCluster prop，仅渲染选中 cluster 的细胞点，保持 zoom/pan/hover
5. **Graph 模式**: 占位容器（Story 14.6/14.7 实现 GeneCelltypeGraph/EvidenceTable）
6. **Table 模式**: 占位容器（Story 14.7 实现 EvidenceTable.vue）
7. **ViewSwitcher 悬浮按钮组**: 主展示区右侧中央纵向排列 UMAP / Graph / Table，当前选中高亮
8. **交互逻辑与 ResultDisplayModal 一致**: Cluster 切换联动权重/图/表、CellType 高亮、tooltip
9. **无回归**: NavHeader 正确处理、页面刷新加载、返回保留选中任务、LabDashboard 不受影响

## Tasks

### ResultPage.vue 全面改造

- [x] 改造 `frontend/src/views/ResultPage.vue` (AC: 1-4, 8, 9)
  - [x] **NavHeader 冲突解决**: 在 `/result/:taskId` 路由添加 `meta: { hideNavHeader: true }`，App.vue 中 `v-if="!$route.meta.hideNavHeader"` 控制 NavHeader 显隐。ResultPage 内部导航栏完全接管头部区域
  - [x] **导航栏三栏布局**:
    ```
    [← 返回任务列表]  |  结果展示 - {label}  |  [Cluster v] [下载结果.zip]
    ```
  - [x] **并行 API 调用**:
    - `GET /api/tasks/{taskId}` → taskDetail（label, organ, model_species, cluster_key, submit_time, status）
    - `GET /api/tasks/{taskId}/result/clusters` → clusters 列表
  - [x] **Cluster 选择器**:
    - 加载中: `:loading="loadingClusters"` + `:disabled="true"`，显示 "加载簇列表中..."
    - 空数据: `:disabled="true"`，显示 "暂无簇数据"
    - 错误: `:disabled="true"`，显示 "获取簇列表失败"
    - 正常: `watch(clusters)` 设置 `selectedCluster = clusters[0]`
  - [x] **下载按钮**: `window.open('/api/tasks/${taskId}/download/xener-result', '_blank')`
  - [x] **任务参数预备**: 从 taskDetail 提取 organ、model_species、cluster_key、submit_time 等字段，准备传递给后续 FloatingPanel(14.8)
  - [x] **返回保留选中任务**: 使用 `router.push({ path: '/', query: { selectTask: taskId } })` + LabDashboard 在 `onMounted` 中检查 `$route.query.selectTask`
  - [x] **主展示区**: flex-1, position: relative, min-height: 500px
  - [x] **视图切换**: `<component :is="currentViewComponent" />` + `<transition name="fade" mode="out-in">`
  - [x] **data-testid**: `result-page`(已有), `navbar-back-btn`, `cluster-selector`, `download-btn`

### ViewSwitcher.vue 创建

- [x] 创建 `frontend/src/components/common/ViewSwitcher.vue` (AC: 7)
  - [x] Props: `activeView: String`, `views: { type: Array, default: () => ['umap', 'graph', 'table'] }`
  - [x] Emits: `view-change`
  - [x] 视图标签映射: `{ umap: 'UMAP', graph: 'Graph', table: 'Table' }`
  - [x] 纵向排列（flex-direction: column），gap: 8px
  - [x] CSS: `position: absolute; right: 16px; top: 50%; transform: translateY(-50%); z-index: 10;`
  - [x] 当前选中: `el-button type="primary"`，非选中: `type="default"`
  - [x] data-testid: `view-switcher`, `view-btn-umap`, `view-btn-graph`, `view-btn-table`

### UmapCanvas.vue cluster 过滤适配

- [x] 添加 `filterCluster` prop (AC: 4)
  - [x] `filterCluster: { type: [String, Number], default: null }`
  - [x] `displayPoints = computed(() => filterCluster ? points.value.filter(p => String(p.cluster) === String(filterCluster)) : points.value)`
  - [x] 所有渲染逻辑使用 `displayPoints` 而非 `points`
  - [x] 图例: 显示过滤后的细胞类型
  - [x] filterCluster 变化时: 重建 quadtree + 重新渲染（不重新请求 API）
  - [x] 空过滤结果: 显示 "该 cluster 无 UMAP 数据"（而非空的全部数据状态）
  - [x] data-testid: `umap-empty-filter`

### 交互逻辑一致性

- [x] 确保与 ResultDisplayModal 一致的行为 (AC: 8)
  - [x] Cluster 选择变化 → UMAP 重新过滤渲染
  - [x] 视图切换保持当前 selectedCluster 不变
  - [x] UMAP 悬停 tooltip: "Cluster: {cluster}, Cell Type: {celltype}"（UmapCanvas 已实现）
  - [x] CellType 颜色映射与图例一致（UmapCanvas colorScale 保持 d3.schemeCategory10）
  - [x] 下载按钮行为一致（直接下载 xener_result.zip）

### 验证无回归

- [x] NavHeader 在 /result/{taskId} 下隐藏，全局导航不重复
- [x] TaskDetail 浏览按钮 -> /result/{taskId}
- [x] 返回按钮 -> /?selectTask={taskId}，任务被选中
- [x] Cluster 选择器加载/空/错误状态
- [x] Cluster 切换联动 UMAP 重新过滤
- [x] 视图切换保持当前 cluster
- [x] 页面刷新重新加载
- [x] LabDashboard 不受影响（filterCluster=null 时 UmapCanvas 行为不变）
- [x] data-testid 全部就位
- [x] 无控制台错误

## Dev Notes

### Architecture Compliance

- **架构 §4.2**: ResultPage.vue → `frontend/src/views/ResultPage` (architecture.md#L1285)
- **架构 §4.2**: ViewSwitcher.vue → `frontend/src/components/common/ViewSwitcher` (architecture.md#L1303)
- **UX §5.3.1**: 结果展示页布局: 导航栏 + Cluster 选择器 + 主展示区 + 悬浮按钮组 (ux-design-specification.md#L595-L642)
- **UX §5.3.2**: 导航栏: 左侧返回（保留选中）、中部标题、右侧 Cluster+下载 (ux-design-specification.md#L646-L649)
- **UX §5.3.2**: Cluster 选择器: xener_result[cluster_key].unique()、默认第一个 (ux-design-specification.md#L651-L654)
- **UX §5.3.2**: 悬浮按钮组: 纵向排列、3按钮、当前高亮、保持 cluster 不变 (ux-design-specification.md#L679-L683)
- **UX §5.1.2**: 导航头部说明 — 结果展示页导航头增加 [← 返回] (ux-design-specification.md#L339)
- **Epics.md §Story 14.5**: 验收标准 + 交互逻辑与 ResultDisplayModal 一致 (epics.md#L1917-L1926)
- 后端 API: `results.py` 已实现 `/api/tasks/{task_id}/result/umap`、`/api/tasks/{task_id}/result/clusters`、`/api/tasks/{task_id}/download/xener-result`

### Current State

- **App.vue**: 全局 `<NavHeader />` 先于 `<router-view />` 渲染 — 结果页需要隐藏 NavHeader 避免导航栏冲突
- **ResultPage.vue**: 现有 stub — 用 `<el-main>` 包裹、加载 task detail、显示 "可视化视图将在后续迭代中实现"
- **ViewSwitcher.vue**: 不存在
- **UmapCanvas.vue**: 已实现 (14.4) — D3.js Canvas、zoom/pan/hover、全量渲染、需添加 filterCluster prop
- **Router**: `/result/:taskId` → ResultPage (props: true) 已配置
- **TaskDetail.vue**: "浏览结果" → `router.push('/result/${taskId}')` 已实现
- **LabDashboard**: `viewResult()` 使用 provide/inject `showResultModal` 打开旧弹窗 — 14.5 后旧弹窗仍然存在但不再通过浏览按钮触发
- **ResultDisplayModal.vue**: 现有的弹窗结果展示 — 交互模式参考（Cluster 联动、权重/图/表切换、CellType 高亮）

### Key Implementation Rules

1. **NavHeader 隐藏**: `router/index.js` 中 ResultPage 路由添加 `meta: { hideNavHeader: true }` → App.vue 中 `v-if="!$route.meta.hideNavHeader"`。ResultPage 内部实现独立导航栏（包含 [← 返回]），与 UX 设计一致

2. **返回保留选中任务**: 返回时传 query 参数，LabDashboard 在 onMounted 中检查并选中对应任务:
   ```javascript
   // ResultPage
   function goBack() {
     router.push({ path: '/', query: { selectTask: props.taskId } })
   }
   // LabDashboard
   onMounted(() => {
     const selectTask = route.query.selectTask
     if (selectTask) {
       selectedTaskId.value = selectTask
     }
   })
   ```

3. **交互逻辑一致性**: 从 ResultDisplayModal 继承以下行为:
   - Cluster 选择 → 联动所有视图刷新（UMAP 过滤、Graph/Table 数据更新）
   - 选中 cluster 清空/变化 → 视图重置
   - UMAP tooltip 格式: "Cluster: {id}, Cell Type: {type}"（UmapCanvas 已实现）
   - 颜色映射: d3.scaleOrdinal(d3.schemeCategory10) by celltype

4. **Cluster 选择器状态机**:
   ```
   loading=true  → disabled + spinner + "加载簇列表中..."
   error!=null   → disabled + "获取簇列表失败"
   clusters=[]   → disabled + "暂无簇数据"
   clusters>0    → enabled, 默认选中 clusters[0]
   ```

5. **UmapCanvas filterCluster**:
   ```javascript
   const displayPoints = computed(() => {
     if (!props.filterCluster) return points.value
     return points.value.filter(p => String(p.cluster) === String(props.filterCluster))
   })
   ```
   所有渲染函数使用 `displayPoints.value`。filterCluster 变化时重建 quadtree 并重绘（不重新请求 UMAP API）。空过滤结果显示 "该 cluster 无 UMAP 数据"。

6. **重复 API 调用最小化**: `GET /api/tasks/{taskId}/result/clusters` 和 `GET /api/tasks/{taskId}/result/umap` 是不同的端点，无法合并。UmapCanvas 内部通过 watch(taskId) 自行获取 UMAP 数据是独立行为，ResultPage 不拦截。

7. **视图切换动画**: 使用 Vue `<transition>` 避免闪烁:
   ```html
   <transition name="fade" mode="out-in">
     <UmapCanvas v-if="currentView === 'umap'" key="umap" ... />
     <div v-else-if="currentView === 'graph'" key="graph" class="view-pane">...</div>
     <div v-else key="table" class="view-pane">...</div>
   </transition>
   ```

8. **ViewSwitcher CSS 定位层级**: ViewSwitcher 在 ResultPage 的 `.result-main` 中 `position: absolute`，父容器必须 `position: relative`。各 view-pane 同样 `position: absolute; inset: 0`，ViewSwitcher 通过 z-index 悬浮在上层。

### Running Story 14.5 vs Future Stories

| 视图 | Story 14.5 | 后续 Story |
|------|-----------|-----------|
| UMAP | UmapCanvas.vue + filterCluster | 14.6 D3.js 迁移（已由 14.4 完成） |
| Graph | el-empty 占位 | 14.6 GeneCelltypeGraph + 14.7 EvidenceTable |
| Table | el-empty 占位 | 14.7 EvidenceTable.vue |
| 悬浮窗 | 不涉及 | 14.8 FloatingPanel（图例/参数/权重/细分） |
| 旧弹窗清理 | 不涉及 | 14.9 迁移并删除 ResultDisplayModal |

### File Changes

```
frontend/src/
├── App.vue                                    # MOD — NavHeader v-if hideNavHeader
├── router/index.js                            # MOD — ResultPage 路由加 meta.hideNavHeader
├── views/
│   ├── ResultPage.vue                         # MOD — 完全重写
│   └── LabDashboard.vue                       # MOD — onMounted 检查 selectTask query
├── components/
│   ├── common/
│   │   └── ViewSwitcher.vue                   # NEW
│   └── result/
│       └── UmapCanvas.vue                     # MOD — 添加 filterCluster prop
```

### References

- [Source: epics.md#L1917-L1926] Story 14.5 AC
- [Source: architecture.md#L1283-L1285] Router + ResultPage location
- [Source: architecture.md#L1303] ViewSwitcher location
- [Source: ux-design-specification.md#L595-L683] UX specs for result page
- [Source: ux-design-specification.md#L339] NavHeader [← 返回]
- [Source: backend/api/routes/results.py] Backend API endpoints
- [Source: frontend/src/views/ResultPage.vue] Current stub
- [Source: frontend/src/App.vue] NavHeader layout context
- [Source: frontend/src/components/ResultDisplayModal.vue] Reference interaction patterns
- [Source: story 14-4] UmapCanvas.vue implementation

### ATDD Artifacts

- Checklist: `_bmad-output/test-artifacts/atdd-checklist-14-5-result-page-view-switcher.md`
- Component tests (GREEN — all 432 unit tests passing):
  - `frontend/tests/unit/ViewSwitcher.test.js`
  - `frontend/tests/unit/ResultPage-story14_5.test.js`
  - `frontend/tests/unit/UmapCanvas-story14_5.test.js`
  - `frontend/tests/unit/App-story14_5.test.js`
  - `frontend/tests/unit/LabDashboard-story14_5.test.js`
- E2E tests (ENABLED): `frontend/e2e/result-page-view-switcher.spec.ts`
- All tests enabled and passing (432/432, 18 test files)

## Dev Agent Record

### Implementation Plan

采用逐步实现策略，按以下顺序完成各组件修改：

1. **App.vue + router**: 添加 NavHeader 隐藏逻辑（`v-if="!$route.meta.hideNavHeader"` + ResultPage 路由 `meta.hideNavHeader: true`）
2. **ViewSwitcher.vue**: 新建悬浮按钮组组件，支持纵向排列、active 高亮、data-testid
3. **UmapCanvas.vue**: 添加 filterCluster prop + displayPoints computed + 空过滤状态
4. **ResultPage.vue**: 完全重写 — 导航栏（三栏布局）、Cluster 选择器（四状态机）、视图切换（transition + dynamic component）、并行 API 调用
5. **LabDashboard.vue**: 添加 onMounted 中 selectTask query 检查，保持返回后任务选中
6. **测试启用**: 移除所有 test.skip()，更新旧 ResultPage.test.js 适配新模板，验证 394 全部通过

### Completion Notes

- 所有 9 个 Acceptance Criteria 已满足
- 5 个 RED 阶段测试文件全部启用并通过
- 旧 ResultPage.test.js 已更新以匹配新模板结构
- 18 个测试文件共 432 个测试全部通过（前端）
- E2E 测试已启用（需要后端 + Playwright 环境运行）
- **NFR 修复 (2026-05-28)**: 修复 UI-SEC-001 — 后端 `GET /api/tasks/{task_id}` 增加可见性过滤（private 任务对非所有者返回 404），新增 6 个后端 API 测试（TC-14.5-B01/B02/B03 及 3 个补充场景）

### Debug Log

- 初始运行发现旧 ResultPage.test.js 6 个测试因模板重写而失败 — 已更新测试适配新结构
- UmapCanvas filterCluster 监听器最初包含重复的 quadtree 重建逻辑 — 已简化为仅调用 render()（render 内部已包含完整重建逻辑）

## Change Log

- 2026-05-28: Story 14.5 实现完成，全部任务完成，状态更新为 review
- 2026-05-28 NFR 修复: 后端 `GET /api/tasks/{task_id}` 增加可见性过滤 + 6 个后端 API 测试

### File List

- `backend/api/routes/tasks.py` — `get_task_detail` 增加 `user` 依赖和可见性校验
- `backend/tests/test_tasks_api.py` — 新增 `TestGetTaskDetailVisibility` 测试类（6 个测试）
- `_bmad-output/test-artifacts/nfr-assessment.md` — NFR 报告（UI-SEC-001 状态待更新）

### Testing Requirements

- ResultPage: NavHeader 在 /result/{taskId} 下隐藏
- ResultPage: 导航栏渲染（返回 data-testid、标题、Cluster 选择器、下载按钮）
- ResultPage: loading/error/empty states for both task detail and clusters
- ResultPage: Cluster 选择器默认选中 clusters[0]
- ResultPage: 切换 cluster → UMAP 重新过滤渲染
- ResultPage: 返回按钮传 selectTask query
- ResultPage: 刷新页面从 URL 参数恢复
- ViewSwitcher: 3 按钮渲染 + active 高亮 + view-change emit
- UmapCanvas filterCluster: 仅渲染匹配 cluster 的点
- UmapCanvas filterCluster: null 时渲染所有点（LabDashboard 兼容）
- UmapCanvas filterCluster: 空过滤结果显示空状态
- LabDashboard: onMounted 检查 selectTask query 选中任务
- Regression: 无控制台错误
- NFR Security: 后端 GET /api/tasks/{id} 可见性校验（private 任务非所有者返回 404）
- TC-14.5-B01: 未登录用户访问 private 任务 → 404
- TC-14.5-B02: 所有者访问自己 private 任务 → 通过
- TC-14.5-B03: admin 访问任意任务 → 通过
- NFR 补充: public 任务未登录可访问、YAML-only 旧任务向后兼容、非所有者/wrong user 返回 404

### Review Findings (Group 2 — Tests)

#### Patch

- [x] [Review][Patch] 移除同义反复测试：断言 `true === true` 和固定数组长度 [App-story14_5.test.js, ResultPage-story14_5.test.js]
- [x] [Review][Patch] Router mock 添加 `replace` 方法 [ResultPage-story14_5.test.js]
- [x] [Review][Patch] `filterPointsByCluster` 统一使用 `== null` 替代 `!filterCluster` [UmapCanvas-story14_5.test.js]
- [x] [Review][Patch] 新增 `filterCluster = 0` 测试覆盖 [UmapCanvas-story14_5.test.js]
- [x] [Review][Patch] `clusterDisabled` / `clusterPlaceholder` 增加 null 保护 [ResultPage.vue]

#### Deferred
- [x] [Review][Defer] 其余测试覆盖缺口（集成测试、CSS 布局、API mock） — deferred, unit test scope

- [x] [Review][Patch] `filterCluster = 0` 因 falsy 判断绕过过滤 [UmapCanvas.vue:57]
- [x] [Review][Patch] d3 zoom 事件处理器使用过期闭包，切换 cluster 后缩放/平移渲染未过滤数据 [UmapCanvas.vue:170-177]
- [x] [Review][Patch] `goBack()` 使用 `router.push` 导致浏览器返回按钮循环 [ResultPage.vue:114]
- [x] [Review][Patch] ResultPage 未监听 `taskId` prop 变化，SPA 导航间展示过期数据 [ResultPage.vue:167-171]
- [x] [Review][Patch] `handleClusterChange` 与 `v-model` 重复，死代码 [ResultPage.vue:117-119]
- [x] [Review][Patch] `window.open()` 下载无错误处理且可能被弹窗拦截器阻止 [ResultPage.vue:114]
- [x] [Review][Patch] `selectTask` 查询参数持久化在 URL 中，可选择过期/已删除任务 [LabDashboard.vue:296-300]
- [x] [Review][Patch] d3 zoom 内部状态切换 cluster 后未重置 [UmapCanvas.vue:286-289]
- [x] [Review][Patch] `fetchAndRender` 请求取消不完整，filterCluster 未协调 `fetchId` [UmapCanvas.vue]
- [x] [Review][Patch] `loading.value = true` 在 `onMounted` 中冗余 [ResultPage.vue:171]
- [x] [Review][Patch] `fetchClusters` 失败后 `selectedCluster` 未重置为 null [ResultPage.vue]

### Review Findings (Group 3 — E2E)

#### Patch

- [x] [Review][Patch] 浏览按钮条件判断替换为硬断言，修复静默通过问题 [result-page-routing.spec.ts:44]
- [x] [Review][Patch] 错误状态测试增加 UMAP 端点 mock（401/403/404/cluster error/empty cluster） [result-page-routing.spec.ts, result-page-cluster.spec.ts]
- [x] [Review][Patch] 下载测试改用 route intercept 替代 `window.open` override [result-page-view-switcher.spec.ts]

#### Deferred
- [x] [Review][Defer] 其他 minor 问题（选择器、布局等） — deferred, acceptable for E2E scope

#### Deferred (Group 1 — Core Views)

- [x] [Review][Defer] UMAP 在 cluster 过滤前渲染所有点（短暂闪烁） — deferred, minor UX issue
- [x] [Review][Defer] Cluster 列表获取无重试机制，失败后永久禁用 — deferred, enhancement, not blocker
- [x] [Review][Defer] 全局 tooltip ID 在多 UmapCanvas 实例时冲突 — deferred, pre-existing pattern
- [x] [Review][Defer] ViewSwitcher 在 transition 外允许快速切换导致闪烁 — deferred, minor UX polish
- [x] [Review][Defer] `el-option` 使用原始值作为 `:key` 可能重复 — deferred, backend concern
- [x] [Review][Defer] 硬编码路径 `'/'` 应使用命名路由 — deferred, low priority
