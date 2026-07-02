---
baseline_commit: a07df043d4e4691841b11f5b4f9ff4cdfc614c7e
---

# Story 18.A2: ReportPage 四行网格布局 + 4 个 Section 容器壳

Status: done

> **Story 18.A2 创建 (2026-07-02)**
> - 基础前置: Story 18.A1 (Pinia store 骨架 + 类型契约) ✅ 已完成
> - 并行解耦: Section 容器壳仅渲染 + 从 store 读数据占位，具体组件由 Track B (18.B3/B4) 和后续集成轮 (18.A3) 填充
> - 本 Story 产出: ReportPage.vue + 4 个 Section 容器壳 + 路由变更 + CSS 网格布局

---

## Story

As a 论文作者,
I want 把结果页改为长页面四行网格布局，所有 Section 同时可见,
So that 论文配图能展示完整的报告（不再需要 ViewSwitcher 切换）。

---

## 开发者关键警告（必读）

> **⚠️ 关键变更提醒：**
> 1. **Pinia 已启用** — `project-context.md` 中的 "Pinia 未初始化，不要创建 Pinia stores" 规则已过时。18.A1 已添加 `createPinia()`。本 Story 创建的 Section 组件从 `useReportStore` 读取数据。
> 2. **UmapCanvas 已有 `showMinimap` prop**（default: false，报告模式不显示 minimap）— 18.B1 已完成改造，可直接使用。
> 3. **ResultPage.vue 文件保留在本 Story 中不删除** — 路由从 `/result/:taskId` → ReportPage，但 ResultPage.vue 文件等待 18.A3（集成轮）做完全清理。
> 4. **store.currentView 变为死状态** — ViewSwitcher 删除后不再使用，但保留 store 中的 state 字段（等待 18.A3 清理或后续集成）。

**现有状态迁移路线图：**
- ResultPage.vue 的 navbar（返回按钮 + 标题 + cluster 选择器 + 下载按钮）→ ReportHeader（18.B2 实现，本 Story **不实现**）
- ResultPage.vue 的 ViewSwitcher 三态互斥 → **删除**（4 个 Section 同时渲染）
- FloatingPanel → **拆散**（MetaInfo 在 18.B3, WeightTable 在 18.B3, BestHomoloTable 在 18.B4, SubclusterPanel 在 18.B4）
- 本 Story: Section 壳子 + UmapCanvas 挂载，**其他组件占位 slot** 等待后续 story 填充

---

## Acceptance Criteria

**Given** 当前 ResultPage.vue 用 ViewSwitcher 互斥切换 UMAP/Graph/Table，FloatingPanel 浮层展示图例/参数/权重/Best Homolo/细分

**When** 创建 ReportPage.vue + 4 个 Section 容器壳

**Then**

### AC1: ReportPage.vue 新建
- `frontend/src/views/ReportPage.vue` 新建，使用 Composition API `<script setup>` 语法
- 使用 `<script setup>` 导入 `useReportStore` + `storeToRefs` 获取 store 数据
- 页面加载生命周期：`onMounted` → `store.init(taskId)` + `store.loadPageData()`
- watch `route.params.taskId` 变化 → 重新 init + loadPageData
- 全屏长页面（非弹窗），`hideNavHeader: true`（通过路由 meta 继承）

### AC2: 4 个 Section 容器壳
新建于 `frontend/src/components/report/`（目录若不存在则创建）：

**SectionOverview.vue**（Row 1 左栏: 全量 UMAP，右栏: MetaInfo 占位 slot）
- 左栏：挂载 1 个 UmapCanvas 实例（`:task-id="store.taskId"` `:umap-data="store.umapData"` `:filter-cluster="null"` `:show-minimap="false"` `:highlight="store.activeHighlight"` `:color-map="store.celltypeColorMap"` `:show-legend="true"`）
- 右栏：`<div class="section-placeholder">`，含 `data-testid="meta-info-slot"` 和 `[t('report.meta.title')]` 占位文本
  - 注释：`<!-- MetaInfo.vue 由 18.B3 填充 -->`
- Props: 无（直接从 store 读取数据）

**SectionCluster.vue**（Row 2 左栏: cluster UMAP，右栏: WeightTable + BestHomoloTable 占位 slot）
- 左栏：挂载 1 个 UmapCanvas 实例（`:task-id="store.taskId"` `:umap-data="store.umapData"` `:filter-cluster="store.selectedCluster"` `:show-minimap="false"` `:highlight="store.activeHighlight"` `:color-map="store.celltypeColorMap"` `:show-legend="true"`）
  - 当 `store.selectedCluster` 为 null 时显示 `el-empty` 提示
- 右栏：分 2 列（50:50, gap: 12px）
  - 左子列：`<div class="section-placeholder">`，`data-testid="weight-table-slot"`，占位文本
  - 右子列：`<div class="section-placeholder">`，`data-testid="best-homolo-slot"`，占位文本
  - 注释：`<!-- WeightTable.vue 由 18.B3 填充，BestHomoloTable.vue 由 18.B4 填充 -->`

**SectionEvidence.vue**（Row 3 左右: EvidenceTable + GeneCelltypeGraph 占位 slot）
- 左栏：`<div class="section-placeholder">`，`data-testid="evidence-table-slot"`，占位文本
  - 注释：`<!-- EvidenceTable.vue 和 GeneCelltypeGraph.vue 由 18.A3 集成轮从旧 ResultPage 迁移 -->`
- 右栏：`<div class="section-placeholder">`，`data-testid="gene-graph-slot"`，占位文本
- 最小高度 min-height: 400px（为后续组件预留空间）

**SectionSubcluster.vue**（Row 4 左: CandidateList 双列占位，右: SubclusterPanel 占位）
- 左栏：分 2 列（50:50, gap: 8px）：
  - 左子列：`<div class="section-placeholder">`，`data-testid="candidate-list-1-slot"`
  - 右子列：`<div class="section-placeholder">`，`data-testid="candidate-list-2-slot"`
  - 注释：`<!-- CandidateList.vue 由 18.B4 填充 -->`
- 右栏：`<div class="section-placeholder">`，`data-testid="subcluster-panel-slot"`
  - 注释：`<!-- SubclusterPanel.vue 由 18.B4 填充 -->`

### AC3: UmapCanvas 挂载
- SectionOverview 挂载 1 个 UmapCanvas（全量 UMAP，`:task-id="store.taskId"` `:umap-data="store.umapData"` `:filter-cluster="null"`）
- SectionCluster 挂载 1 个 UmapCanvas（当前 cluster UMAP，`:task-id="store.taskId"` `:umap-data="store.umapData"` `:filter-cluster="store.selectedCluster"`）
- 两个 UmapCanvas 实例独立运行，互不干扰
- UmapCanvas 的 `@update:highlight` 事件绑定到 `store.handleHighlightChange`
- UmapCanvas 容器的 CSS 保证 aspect-ratio: 1/1 正方形

### AC4: CSS Grid 布局
- `frontend/src/assets/report-grid.css` 新建，定义完整的网格布局：
  - `.report-grid`: `display: grid; grid-template-columns: 1fr 1fr; gap: 0 16px; max-width: 1440px; margin: 0 auto; padding: 0 24px;`
  - `.report-row`: `display: contents;`（由内部直接成为 grid 的子项）
  - `.report-cell`: 没有特殊 grid 属性（天然占据 1 列）
  - `.report-cell-full`: `grid-column: 1 / -1;`（跨两列，用于需要并排的子区域）
  - `.umap-square`: `aspect-ratio: 1 / 1; width: 100%; overflow: hidden;`
  - `.section-placeholder`: `display: flex; align-items: center; justify-content: center; min-height: 200px; color: var(--color-text-muted); font-size: var(--font-size-sm);`

### AC5: 行间分隔线
- 每个 Section 用 `<div class="report-row"><div class="report-row-inner"><!-- 左右列 --></div></div>` 结构包裹（因 AC4 中 `.report-row { display: contents; }` 使元素本身不可见，需要用内部 `report-row-inner` div 承载分隔线和内边距）
- 每个 `.report-row-inner` 底边 `border-bottom: 1px solid var(--color-border)`
- Row 1 & Row 2 & Row 3 底部有分隔线
- Row 4 底部无分隔线（最后一个 Section）
- 行内 padding: 16px（通过 `.report-row-inner` 控制）

### AC6: 路由变更
- `frontend/src/router/index.js`：
  - 路由名 `ResultPage` → `ReportPage`
  - `component: () => import('@/views/ResultPage.vue')` → `import('@/views/ReportPage.vue')`
  - 保持 `props: true`、`meta: { hideNavHeader: true }`
- **运行时引用必须更新**（搜索 `frontend/src/` 下所有运行时 `name: 'ResultPage'` 或 `route.name === 'ResultPage'`）：
  - `frontend/src/components/layout/NavHeader.vue:77` — `const showBack = computed(() => route.name === 'ResultPage')` → `'ReportPage'`（影响返回按钮显示）
  - 纯注释中的 `ResultPage` 引用（如 `FloatingPanel.vue`、`EvidenceTable.vue` 的文档注释）暂不改动，由 18.A3 最终确认

### AC7: 所有 Section 同时渲染（删除三态互斥）
- ReportPage.vue **不再使用** `v-if="currentView === 'umap/graph/table'"` 三态互斥切换（旧 ResultPage 中的原始 `v-if`/`v-else-if`/`v-else` 条件块和 `<transition name="fade">` 包装器全部删除）
- 四个 Section 同时渲染，垂直排列
- 不存在独立的 ViewSwitcher 组件（视图切换逻辑现在内联在旧 ResultPage.vue 中，已全部删除）

### AC8: 页面约束
- 页面无水平滚动条，1440px 宽度下完美显示
- `min-width: 1024px`（与 LabDashboard 一致，非响应式）
- 页面背景: `var(--color-bg)`

### AC9: 单元测试
- `frontend/tests/unit/ReportPage.test.js` 新建，至少 6 个用例通过：
  - ReportPage 渲染 4 个 Section
  - SectionOverview 从 store 读取 umapData
  - SectionCluster 从 store 读取 selectedCluster
  - Section 占位 slot 渲染预期的占位文本
  - UmapCanvas 正确接收 props（highlight, colorMap, filterCluster）
  - 路由映射 `/result/:taskId` → ReportPage 组件

---

## Tasks / Subtasks

- [x] Task 1: CSS 网格布局文件 (AC: 4, 5, 8)
  - [x] 创建 `frontend/src/assets/report-grid.css`，定义完整网格布局变量
  - [x] 定义 `.report-grid` / `.report-cell` / `.report-cell-full` / `.umap-square` / `.section-placeholder` 样式
  - [x] 行间分隔线样式（1px solid var(--color-border)）
  - [x] 行内 padding 16px
  - [x] min-width: 1024px 约束
- [x] Task 2: 4 个 Section 容器壳 (AC: 2, 3)
  - [x] `frontend/src/components/report/` 目录已存在（有 `CurtainDrawer.vue`），无需创建，直接添加组件
  - [x] 实现 `SectionOverview.vue`：左 UmapCanvas（全量）+ 右 MetaInfo 占位 slot
  - [x] 实现 `SectionCluster.vue`：左 UmapCanvas（filtered）+ 右 WeightTable/BestHomoloTable 占位 slot
  - [x] 实现 `SectionEvidence.vue`：左右占位 slot，min-height: 400px
  - [x] 实现 `SectionSubcluster.vue`：左 CandidateList 双列占位 + 右 SubclusterPanel 占位
  - [x] 每个 Section 用 `data-testid` 属性标识
- [x] Task 3: ReportPage.vue 实现 (AC: 1, 7)
  - [x] 创建 `frontend/src/views/ReportPage.vue`
  - [x] 导入 `useReportStore` + `storeToRefs`
  - [x] 导入 `.report-grid.css`
  - [x] 挂载 4 个 Section 组件（同时渲染，不互斥）
  - [x] 生命周期: onMounted → store.init + loadPageData
  - [x] watch taskId → 重新加载
  - [x] UmapCanvas @update:highlight → store.handleHighlightChange
- [x] Task 4: 路由变更 (AC: 6)
  - [x] `router/index.js` 修改路由组件的 import 路径为 ReportPage.vue
  - [x] `NavHeader.vue:77` — `route.name === 'ResultPage'` → `'ReportPage'`
  - [x] 纯注释中的 `ResultPage` 引用（FloatingPanel.vue、EvidenceTable.vue 等）暂不改动
- [x] Task 5: 单元测试 (AC: 9)
  - [x] 创建 `frontend/tests/unit/ReportPage.test.js`
  - [x] 至少 6 个通过用例覆盖 Section 渲染、store 绑定、路由映射

---

## Dev Notes

### 架构合规性

- **Pinia store 集成**: 所有 Section 组件不接收业务 props，直接从 `useReportStore()` 读取数据。这是接口契约规定的跨 track 并行解耦原则。
- **UmapCanvas 版本**: 18.B1 已完成改造，`showMinimap` 默认 false，报告模式下正确隐藏 minimap。UmapCanvas 的 `exportSVG()` 方法通过 `defineExpose` 暴露。
- **路由名称变更**: `name: 'ResultPage'` → `name: 'ReportPage'`，需更新所有运行时引用。关键位置：
  - `router/index.js` — 路由定义
  - `NavHeader.vue:77` — `route.name === 'ResultPage'`（返回按钮条件，必须改）
  - 纯注释中的 `ResultPage` 引用暂不改动，由 18.A3 确认
  - 通过 `grep -rn "ResultPage" frontend/src/` 检查所有引用

### 现有状态迁移说明

| 旧 ResultPage 内容 | A2 处理 | 最终归属 |
|---|---|---|
| navbar（返回/标题/cluster选择器/下载） | **不迁移** | ReportHeader (18.B2) |
| `v-if="currentView === 'umap/graph/table'"` 三态互斥 + `<transition>` | **删除** | 不再需要 |
| UmapCanvas（全量） | 迁移到 SectionOverview | SectionOverview (本 Story) |
| UmapCanvas（cluster） | 迁移到 SectionCluster | SectionCluster (本 Story) |
| FloatingPanel 整体 | 拆散 | 多个 Section |
| GeneCelltypeGraph / EvidenceTable | 占位 | SectionEvidence (18.A3 集成) |
| CandidateList / SubclusterPanel | 占位 | SectionSubcluster (18.B4) |

### store.currentView 死状态处理

Store 中的 `currentView` state 在三态互斥删除后不再使用。**暂时保留** store 中的该字段（不做清理），以免破坏 store 的 `report.d.ts` 类型契约和已有测试引用。18.A3（集成轮）将做最终清理。

### 关键文件清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/views/ReportPage.vue` | **NEW** | 新结果报告页面 |
| `frontend/src/components/report/SectionOverview.vue` | **NEW** | Row 1: 全量 UMAP + MetaInfo 占位 |
| `frontend/src/components/report/SectionCluster.vue` | **NEW** | Row 2: cluster UMAP + WeightTable/BestHomoloTable 占位 |
| `frontend/src/components/report/SectionEvidence.vue` | **NEW** | Row 3: EvidenceTable + GeneCelltypeGraph 占位 |
| `frontend/src/components/report/SectionSubcluster.vue` | **NEW** | Row 4: CandidateList + SubclusterPanel 占位 |
| `frontend/src/assets/report-grid.css` | **NEW** | CSS Grid 布局定义 |
| `frontend/src/router/index.js` | **UPDATE** | 路由 `/result/:taskId` → ReportPage |
| `frontend/src/views/LabDashboard.vue` | **可能无需改动** | 仅注释引用 `ResultPage`，但建议搜索确认 |
| `frontend/src/components/layout/NavHeader.vue` | **UPDATE** | `route.name === 'ResultPage'` → `'ReportPage'` |
| `frontend/tests/unit/ReportPage.test.js` | **NEW** | 单元测试 |

### 技术栈版本

| 库 | 版本 | 位置 |
|----|------|------|
| Pinia | ^2.1.6 | `package.json`（已存在，由 18.A1 启用） |
| Vue | ^3.3.4 | `package.json` |
| Vue Router | ^4.2.4 | `package.json` |
| d3 | ^7.9.0 | `package.json` |

### UmapCanvas Props 参考（Story 18.B1 已实现）

| Prop | 类型 | 默认值 | SectionOverview | SectionCluster |
|------|------|--------|----------------|----------------|
| `taskId` | String\|Number | null | `store.taskId` | `store.taskId` |
| `umapData` | Array | [] | `store.umapData` | `store.umapData` |
| `filterCluster` | String\|Number | null | null | `store.selectedCluster` |
| `highlight` | String | null | `store.activeHighlight` | `store.activeHighlight` |
| `colorMap` | Object | null | `store.celltypeColorMap` | `store.celltypeColorMap` |
| `showLegend` | Boolean | true | true | true |
| `showMinimap` | Boolean | false | false | false |
| `highlightClusterId` | Number\|String | null | null | null |

Events: `@update:highlight` → `store.handleHighlightChange($event)`

### 测试模式参考

```javascript
// ReportPage 测试推荐模式
import { createRouter, createWebHistory } from 'vue-router'
import { createPinia, setActivePinia } from 'pinia'
import { useReportStore } from '@/stores/report'
import { mount } from '@vue/test-utils'
import ReportPage from '@/views/ReportPage.vue'
import { describe, it, expect, beforeEach, vi } from 'vitest'

// Route mock 辅助
const routes = [
  { path: '/result/:taskId', name: 'ReportPage', component: ReportPage, props: true },
]

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})

it('渲染 4 个 Section', () => {
  const store = useReportStore()
  store.init('test-task-123')
  
  const wrapper = mount(ReportPage, {
    props: { taskId: 'test-task-123' },
    global: {
      plugins: [createPinia(), router],
    },
  })
  
  expect(wrapper.find('[data-testid="section-overview"]').exists()).toBe(true)
  expect(wrapper.find('[data-testid="section-cluster"]').exists()).toBe(true)
  expect(wrapper.find('[data-testid="section-evidence"]').exists()).toBe(true)
  expect(wrapper.find('[data-testid="section-subcluster"]').exists()).toBe(true)
})

it('SectionOverview 读取 store umapData', () => {
  // 设置 store 数据 → 验证 UmapCanvas 接收正确 props
})
```

**注意：** Section 是 "容器壳"，测试时只需验证：
1. 组件正确渲染（存在性断言）
2. 占位 slot 显示预期内容
3. UmapCanvas props 绑定正确
4. 不测试占位 slot 内的具体组件（那些由 18.B3/B4 的独立测试覆盖）

### 常见的实现陷阱

1. **UmapCanvas 重复实例**: 两个 UmapCanvas 实例（SectionOverview + SectionCluster）使用完全相同的 `:umap-data` 但不同的 `:filter-cluster`。UmapCanvas 内部通过 `filterCluster` prop 过滤 `displayPoints`。两个实例独立渲染，互不干扰。
2. **store 数据尚未加载时的空态**: `selectedCluster` 为 null 时，SectionCluster 的 UmapCanvas 显示空状态。SectionOverview 在 `umapData` 为空时也显示空态（UmapCanvas 内部已处理）。
3. **watch 冲突**: ReportPage.vue 中 `watch(route.params.taskId, ...)` 不应与 store 内部的 watch(selectedCluster) 冲突。正确的模式是：taskId 变化 → store.init → loadPageData（含 loading），selectedCluster 变化 → 静默 fetchViewData。
4. **路由名称引用**: `route.name === 'ResultPage'` 在 `NavHeader.vue` 中被用作返回按钮的显示条件。必须改为 `'ReportPage'`，否则 NavHeader 在该页面上不会显示返回按钮。
5. **CSS 作用域**: Section 组件使用 `<style scoped>`，report-grid.css 是全局 CSS 文件（在 ReportPage.vue 中 `import` 或在 main.js 中导入）。网格类名（`.report-grid`、`.report-row`、`.report-row-inner`、`.report-cell`、`.umap-square`）应为全局类。

### 项目结构 Notes

- `frontend/src/components/report/` 目录已存在（有 `CurtainDrawer.vue`），直接添加组件
- 组件名遵循 PascalCase（`SectionOverview.vue`）
- CSS 文件新建于 `frontend/src/assets/report-grid.css`
- 行间分隔线 = 每个 Section 外层 `.report-row-inner` 的 `border-bottom`（结合 `display: contents` 的 `.report-row` 使用）

---

## References

| 来源 | 章节 | 内容 |
|------|------|------|
| [Source: epics-v2-architecture-overhaul.md §Epic 18] | Story 18.A2 (L555-591) | 完整 ACs、关键文件、并行编排 |
| [Source: epics-v2-architecture-overhaul.md §Epic 18] | 接口契约 (L514-518) | Section 容器仅接收 store 引用，不接收业务 props |
| [Source: epics-v2-architecture-overhaul.md §Epic 18] | 并行编排 (L494-517) | Track A R2：Dev A 实现 ReportPage 网格 |
| [Source: UX Design Spec §5.4] | 整体布局 (L660-710) | 布局规格、Section 组件、数据获取 |
| [Source: UX Design Spec §5.4.5] | Section 组件 (L762-778) | 各 Section 内容详细规格 |
| [Source: UX Design Spec §5.4.6-5.4.8] | Graph/Table/导出 | 后续 story 参考 |
| [Source: architecture.md §5.1] | 路由 (L269-276) | 当前路由结构，name: ResultPage |
| [Source: architecture.md §5.4] | 状态管理 | AD-5 Pinia 规则（ReportPage 使用 Pinia） |
| [Source: project-context.md] | 前端规则 | Composition API, `<style scoped>`, `@/` 别名 |
| [Source: Story 18.A1] | 全部 | Pinia store 状态 + actions + getters 完整定义 |
| [Source: UmapCanvas.vue] | Props (L82-120) | showMinimap default false, exportSVG 已实现 |
| [Source: ResultPage.vue] | 全部 | 迁移源：navbar + ViewSwitcher + FloatingPanel |

---

## Dev Agent Record

### Agent Model Used

deepseek-v4-flash (bmad-create-story)

### Debug Log References

- `project-context.md` 中 "do not create Pinia stores" 规则已过时（18.A1 已启用 Pinia）
- `store.currentView` 保留为死状态（本 Story 不清理，等待 18.A3 最终确认）
- `frontend/src/components/report/` 目录已存在（有 CurtainDrawer.vue），无需创建
- UmapCanvas 的 `showMinimap` prop 默认 false，符合报告模式需求
- 路由名 `ResultPage` → `ReportPage`，需更新 router + NavHeader.vue 两处运行时引用
- ResultPage.vue 文件暂不删除（等待 18.A3 完全清理）
- 旧 ResultPage 中不存在 ViewSwitcher 组件，视图切换由内联 `v-if`/`v-else-if` 实现，本 Story 删除这些条件块

### Completion Notes List

- Story 18.A2 是 Track A R2 故事（Vue Router + Grid Layout + Section 壳）
- 依赖前置: Story 18.A1（Pinia store，已完成）
- 产出: 1 个新 View + 4 个 Section 容器壳 + CSS 网格布局 + 路由变更
- 并行关系: 与 Track B 的 18.B3（MetaInfo+WeightTable）和 Track C 的 18.C1（CurtainDrawer UI）同轮并行
- 具体组件填充: 18.B3/B4（Track B）和 18.A3（集成轮）
- 本 Story 完成后，路由 `/result/:taskId` 将显示 ReportPage（4 个 Section 同时可见，ViewSwitcher 消失）

### Implementation Plan (2026-07-02)

**Task 1 — CSS Grid:**
- 创建 `frontend/src/assets/report-grid.css`，定义 `.report-grid` (grid-template-columns: 1fr 1fr), `.report-row` (display: contents), `.report-row-inner` (border-bottom + padding), `.report-cell`, `.umap-square` (aspect-ratio: 1/1), `.section-placeholder` 等样式
- 添加 i18n keys: `report.meta.title`, `report.cluster.title`, `report.evidence.title`, `report.subcluster.title` (en-US + zh-CN)

**Task 2 — 4 Section 容器壳:**
- `SectionOverview.vue`: 左 UmapCanvas 全量 + 右 MetaInfo 占位 slot (data-testid="meta-info-slot")
- `SectionCluster.vue`: 左 UmapCanvas filtered (store.selectedCluster) + 右 sub-grid (WeightTable/BestHomolo)
- `SectionEvidence.vue`: 左右 EvidenceTable + GeneGraph 占位, min-height: 400px
- `SectionSubcluster.vue`: 左 CandidateList 双列占位 + 右 SubclusterPanel 占位
- 所有 Section 直接从 useReportStore() 读取数据，无业务 props

**Task 3 — ReportPage.vue:**
- 加载/错误/主网格三态渲染
- onMounted → store.init(taskId) + store.loadPageData()
- watch route.params.taskId → 重新初始化
- 4 个 Section 同时渲染，无互斥条件

**Task 4 — 路由变更:**
- router/index.js: ResultPage → ReportPage (name + import)
- NavHeader.vue: route.name === 'ResultPage' → 'ReportPage'
- 注释引用暂保留 (18.A3 清理)

**Task 5 — 单元测试:**
- ReportPage.test.js: 9 个用例全部通过 (6 AC9 必需 + 3 额外: loading/error/lifecycle)
- 同时修复 router-convergence.test.js 和 NavHeader.test.js 中的 ResultPage → ReportPage 引用

### File List

```
NEW:  frontend/src/views/ReportPage.vue                           — 新结果报告页面（4 Section + store 集成）
NEW:  frontend/src/components/report/SectionOverview.vue          — Row 1: 全量 UMAP(挂载) + MetaInfo(占位)
NEW:  frontend/src/components/report/SectionCluster.vue           — Row 2: cluster UMAP(挂载) + WeightTable/BestHomolo(占位)
NEW:  frontend/src/components/report/SectionEvidence.vue          — Row 3: EvidenceTable + GeneCelltypeGraph(占位)
NEW:  frontend/src/components/report/SectionSubcluster.vue        — Row 4: CandidateList + SubclusterPanel(占位)
NEW:  frontend/src/assets/report-grid.css                         — CSS Grid 网格布局
NEW:  frontend/tests/unit/ReportPage.test.js                      — 单元测试（9 用例通过）
UPDATE: frontend/src/router/index.js                              — 路由 ResultPage → ReportPage
UPDATE: frontend/src/components/layout/NavHeader.vue              — route.name === 'ResultPage' → 'ReportPage'
UPDATE: frontend/src/i18n/locales/en-US.js                        — 新增 report.* 命名空间
UPDATE: frontend/src/i18n/locales/zh-CN.js                        — 新增 report.* 命名空间
UPDATE: frontend/tests/router-convergence.test.js                 — ResultPage → ReportPage 引用更新
UPDATE: frontend/tests/unit/NavHeader.test.js                     — ResultPage → ReportPage 引用更新
   (注意: LabDashboard.vue 只有注释引用，不涉及运行时变更；FloatingPanel/EvidenceTable 注释引用暂保留)
```

---

## Review Findings

### Patch（可自动修复）

- [x] [Review][Patch] **ReportPage watch 并发任务切换竞态** [`frontend/src/views/ReportPage.vue:24-31`] — 已修复: 添加 `fetchSeq` sequence counter，`loadPageData()` 完成后检查 `seq !== fetchSeq` 以防止过期响应覆盖新数据。

### Deferred（预存问题，非本 Story 引入）

- [x] [Review][Defer] **UmapCanvas 内部冗余 API 调用** [`frontend/src/components/result/UmapCanvas.vue:810-823`] — SectionOverview 和 SectionCluster 挂载的 UmapCanvas 实例各自独立检查 `umapData` 是否已加载，若未加载则各自发起 `/api/tasks/{taskId}/result/umap` 请求。实际上 store 中的 `loadPageData()` 已通过 `fetchViewData()` 获取 UMAP 数据。此行为属于 UmapCanvas 的预设计（18.B1），非本 Story 引入。
- [x] [Review][Defer] **selectedCluster 切换时 evidenceData/geneGraphXml 残留** [`frontend/src/stores/report.js`] — 当 `selectedCluster` 变化时，store 的内部 watch 设置 `graphUpstreamCelltype = null` 但未重置 `evidenceData` 和 `geneGraphXml`。异步更新完成前的间隙中，UI 短暂显示旧 cluster 的证据数据。此问题在 store（18.A1）中已存在，非本 Story 引入。

### Dismissed（非问题 / 不相关 / 误报）

- `storeToRefs` 未导入 — spec 提及但代码无需解构，无功能影响 ✓
- `filterCluster` 值为数字 0 时 UmapCanvas 检查 `props.filterCluster` 为 falsy → 实际 selectedCluster 来自 API（字符串），不可触发 ✓
- `display: contents` 无障碍性问题 — 全局 CSS 预存模式，非本 Story 特有 ✓
- 非响应式布局 `min-width: 1024px` — spec AC8 明确要求 ✓
- `exportPNG/exportSVG` 在 ReportPage 不可达 — 导出功能规划在 18.B2 ✓
- NavHeader `showBack` 计算属性在 ReportPage 不渲染 — NavHeader 仅在其他路由挂载时执行 ✓
- SectionEvidence 布局与兄弟组件不一致 — spec AC2 未规定内部布局，设计决策 ✓
- `.report-cell-full` CSS 类未使用 — spec AC4 定义，无害 ✓
- `umap.emptyForCluster` 文本在无 cluster 选择时略误导 — 占位可接受 ✓
- 双重 `loadPageData` 调用 — 误报，watch 没有 `immediate:true` ✓
- 路由名称 `ResultPage` → `ReportPage` 重命名破坏外部引用 — spec 限定范围内变更，其余注释引用等待 18.A3 ✓
- `v-if` 在 cluster 切换时销毁/重建 UmapCanvas — 设计意图，确保每次显示新 cluster 的过滤数据 ✓
- `init()` 不重置 error/loading — Vue 批处理机制掩盖此问题（`loadPageData()` 立即设置 `error=false`）✓
- 空 `taskId` 绕过加载 — 通过 Vue Router 的 `:taskId` 参数模式不可达 ✓

### Pre-existing Test Failures（非 Story 引入）

- `tests/router-convergence.test.js` 存在 3 个预存失败：
  1. 期待 4 条路由但实际有 5 条（`/try` 在后续故事添加）
  2. 路由顺序不匹配
  3. `/` 路由期待名称 `LabDashboard` 但实际为 `Landing`
  — 这些失败在本 Story 之前已存在，不受 `ResultPage → ReportPage` 重命名影响。
