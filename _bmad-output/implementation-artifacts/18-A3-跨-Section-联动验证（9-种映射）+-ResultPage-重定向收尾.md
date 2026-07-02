---
baseline_commit: ba7fa17
---

# Story 18.A3: 跨 Section 联动验证（9 种映射）+ ResultPage 收尾

Status: ready-for-dev

> **Story 18.A3 创建 (2026-07-02) — 集成验证轮**
> - 基础前置: Story 18.A2 (ReportPage 网格) ✅ + Story 18.B4 (Section 组件就位) ⏳ + Story 18.C2 (联动钩子) ✅
> - **关键依赖:** 18.B3 (MetaInfo+WeightTable) `backlog`, 18.B4 (BestHomoloTable+SubclusterPanel+CandidateList) `backlog`
>   — 本 Story **需要先完成 18.B3 + 18.B4** 才能实施集成。如 B3/B4 未就绪，本 story 需同时产出这些组件。
> - 本 Story 产出: 4 个 Section 组件挂载 + 9 种联动验证 + FloatingPanel 删除 + ResultPage.vue 完全删除 + cross-section-linkage 测试套件

---

## Story

As a 用户,
I want 任意 Section 的操作可联动其他 Section 静默高亮,
So that 我在一个区域操作时其他区域同步反映状态。

**所属 Epic:** Epic 18 — 前端结果页重构（论文配图就绪）
**所属 Track:** A（Store+Page+联动）— 集成验证轮 (R4)
**基础前置:** Story 18.A2 + Story 18.B4 + Story 18.C2
**R4 轮次并行:** Dev A 做 18.A3，Dev B 做 18.B2 (ReportHeader 导出)

---

## Acceptance Criteria

**Given** 所有 Section 组件（18.B3/B4）、CurtainDrawer（18.C1/C2）、UmapCanvas（18.B1）已就位，store actions 已实现

**When** 端到端验证跨 Section 联动 + 清理旧 ResultPage

**Then**

### AC1: Section 组件挂载（B3/B4 组件集成 + 旧 ResultPage 迁移）

每个 Section 容器壳中的占位 slot 替换为真实组件：

#### SectionOverview.vue 更新
- 右栏替换为 `<MetaInfo />`（从 `@/components/report/MetaInfo.vue` 导入）
- MetaInfo 组件从 store 读取 `taskDetail`（不接收 props）
- 删除占位 `<div class="section-placeholder">`
- 删除注释 `<!-- MetaInfo.vue 由 18.B3 填充 -->`

#### SectionCluster.vue 更新
- 右栏替换为 `div.sub-grid` + 两列（50:50, gap: 12px）：
  - 左列：`<WeightTable />`（从 `@/components/report/WeightTable.vue` 导入）
  - 右列：`<BestHomoloTable />`（从 `@/components/report/BestHomoloTable.vue` 导入）
- 删除占位 `<div class="section-placeholder">`
- 删除注释

#### SectionSubcluster.vue 更新
- 左栏 `div.sub-grid` + 两列（50:50, gap: 8px）：
  - 左列：`<CandidateList :side="1" />`
  - 右列：`<CandidateList :side="2" />`
- 右栏替换为 `<SubclusterPanel />`
- 删除所有占位 div

#### SectionEvidence.vue 更新（核心迁移）
- 左栏替换为 `<EvidenceTable>` 组件（从 `@/components/result/EvidenceTable.vue` 导入）
- 右栏替换为 `<GeneCelltypeGraph>` 组件（从 `@/components/GeneCelltypeGraph.vue` 导入）
- 组件 Props 从旧 ResultPage.vue 迁移：
  - **EvidenceTable**: `:task-id`, `:filter-cluster`, `:evidence-data`, `:graph-upstream`, `:highlight-path`, `@celltype-click`
  - **GeneCelltypeGraph**: `:data`, `:show-all-upstream`, `:highlight-path`, `@node-click`
- Store 中增加 `filterEvidenceByCluster` 等证据数据过滤逻辑（如有必要）
- EvidenceTable stats from store: `evidenceData`, `graphUpstreamCelltype`, `highlightPath`
- GeneCelltypeGraph reads from store: `geneGraphXml`, `graphUpstreamCelltype`, `highlightPath`
- Events binding: `@celltype-click="store.handleCelltypeClick"`, `@node-click="store.handleGraphNodeClick"`
- 保留 `evidence-grid` CSS 类，`min-height: 400px`

### AC2: FloatingPanel.vue 完全删除

- `frontend/src/components/result/FloatingPanel.vue` 文件删除
- 所有对 FloatingPanel 的 import/引用必须清理：
  - `frontend/src/views/ResultPage.vue` — **整个文件删除**（AC5）
  - 搜索 `frontend/src/` 下所有 `import.*FloatingPanel` / `FloatingPanel` 引用
- FloatingPanel 的功能已全部分发到：
  - 图例 → SectionOverview (UmapCanvas legend) + MetaInfo
  - 参数 → MetaInfo
  - 权重表 → WeightTable (SectionCluster)
  - Best Homolo → BestHomoloTable (SectionCluster)
  - 细分 → CandidateList + SubclusterPanel (SectionSubcluster)

### AC3: 9 种跨 Section 联动映射验证

所有联动通过 Pinia `useReportStore` 驱动，不涉及 props/emit 跨组件通信：

| # | 操作 | Store Action | 联动效果 |
|---|------|-------------|---------|
| 1 | WeightTable 行点击 | `store.expandCelltype(celltype)` | EvidenceTable 列聚拢 → GeneCelltypeGraph 展开上游 → BestHomoloTable 更新 |
| 2 | EvidenceTable celltype 节点点击 | `store.expandCelltype(celltype)` | 同上（WeightTable 展开行高亮 + GeneCelltypeGraph 展开上游 + BestHomoloTable 更新） |
| 3 | GeneCelltypeGraph celltype 节点点击 | `store.handleGraphNodeClick` / `store.expandCelltype` | 同上（WeightTable 展开行高亮 + EvidenceTable 列聚拢 + BestHomoloTable 更新） |
| 4 | BestHomoloTable 行点击 | `store.setHighlightPath({gene, homolo, celltype})` | EvidenceTable 路径高亮 + GeneCelltypeGraph 路径高亮（toggle） |
| 5 | 全量 UMAP 图例点击 | `store.setHighlight(celltype)` | SectionCluster UMAP 同步高亮 + EvidenceTable 节点高亮 |
| 6 | Cluster 选择器切换 | `store.selectCluster(N)` | SectionCluster UMAP 刷新 + WeightTable 刷新 + GeneCelltypeGraph 刷新 + EvidenceTable 刷新 + BestHomoloTable 刷新 |
| 7 | CurtainDrawer `<<cluster:N>>` 标记 | `store.selectCluster(N)` + `store.setHighlight(celltype)` | 报告全部 Section 同步高亮（来自 18.C2 useChatStream） |
| 8 | 用户点击报告中对象 → CurtainDrawer 命令芯片 | `store.setHighlight(celltype)` | CurtainDrawer 命令芯片区域更新 → `userBrokeFocus=true` → 显示恢复聚焦按钮 |
| 9 | `store.setAgentFocus(target)` | Agent 聚焦 | UMAP 聚焦（zoom/pan 到 target cluster）→ `userBrokeFocus=false` |

**联动行为规则：**
- **静默联动**: 所有联动仅修改共享状态，不自动滚动到对应 Section
- **Toggle 行为**: 点击同一 celltype/行 → 折叠（null）；点击不同 → 切换
- **高亮路径 toggle**: `setHighlightPath` 已是 toggle（epics 文件 L633 确认）

### AC4: CurtainDrawer 联动集成

- CurtainDrawer 已由 18.C1/C2 完成 UI + useChatStream mock
- `<<cluster:N>>` 标记解析 → `store.selectCluster(N)` + 从 `umapData` 推断 celltype → `store.setHighlight(celltype)`
- `store.setAgentFocus` / `store.breakAgentFocus` — Agent 聚焦/中断状态
- CurtainDrawer 中的输入/发送/watcher 在 ReportPage 挂载时应正常工作
- ReportPage.vue 导入 `<CurtainDrawer>` 组件（已在 `report/` 目录）

### AC5: ResultPage.vue 完全删除

- `frontend/src/views/ResultPage.vue` — **文件删除**
- 路由文件 `frontend/src/router/index.js` — **确认**已从 `ResultPage` → `ReportPage`（18.A2 已完成变更）
- **清理所有残余引用**：
  - `frontend/src/views/LabDashboard.vue` — 检查 `ResultPage` 注释引用是否需删除
  - `frontend/src/components/result/EvidenceTable.vue` — 检查注释引用
  - `frontend/src/components/result/FloatingPanel.vue` — 整文件删除（AC2）
  - `frontend/src/components/GeneCelltypeGraph.vue` — 检查注释引用
  - `frontend/src/components/layout/NavHeader.vue` — 确认 `route.name === 'ReportPage'`（18.A2 已完成）
  - **搜索全项目**: `grep -rn "ResultPage" frontend/src/` — 确认无运行时引用残留
- `store.currentView` — 死状态，Vue 响应式但不影响任何渲染，**本 story 可以安全删除**或保留（删除更干净）

### AC6: ReportPage.vue 集成更新

- 添加 `<ReportHeader>` 组件（在网格上方，grid 容器外，高度 48px）
- 添加 `<CurtainDrawer>` 组件（`position: fixed`，不影响网格布局）
- ReportHeader 的 Props：
  - `:task-id="store.taskId"`
  - `:task-detail="store.taskDetail"`
  - `:umap-canvas-ref="umapCanvasRef"`（SectionOverview 的 UmapCanvas ref）
  - `:cluster-umap-canvas-ref="clusterUmapCanvasRef"`（SectionCluster 的 UmapCanvas ref）
  - `:graph-svg-ref="graphSvgRef"`（SectionEvidence 的 GeneCelltypeGraph SVG ref）
  - `:table-svg-ref="tableSvgRef"`（SectionEvidence 的 EvidenceTable SVG ref）
- SectionOverview 的 UmapCanvas 添加 `ref` → expose 供 ReportHeader 导出使用
- SectionCluster 的 UmapCanvas 添加 `ref` → expose
- SectionEvidence 的子组件添加 ref → expose SVG 元素供 ReportHeader 导出
- **注意**: `print.css` 已由 18.B2 创建并在 `main.js` 中 import

### AC7: i18n 命名空间合并与新增

**修复当前重复 `report` 命名空间 Bug**（两个 `report` 对象互相覆盖）：
- `en-US.js` 中第二个 `report`（L221, ReportHeader keys）覆盖第一个 `report`（L197, section placeholder keys）
- `zh-CN.js` 同样的结构问题
- **修复方案**: 合并为一个 `report` 命名空间，包含所有 section placeholder keys + ReportHeader keys + 新增组件 keys

**新增 i18n 键**（在两个 locale 文件中同步添加）：

| Key | en-US | zh-CN |
|-----|-------|-------|
| `report.meta.title` | "Meta Information" | "元信息" |
| `report.cluster.title` | "Cluster Analysis" | "簇分析" |
| `report.evidence.title` | "Evidence & Gene Graph" | "证据与基因图谱" |
| `report.subcluster.title` | "Subcluster Refinement" | "细分优化" |
| `report.title` | "Results - {label}" | "结果 - {label}" |
| `report.clusterPlaceholder` | "Select cluster" | "选择簇" |
| `report.export` | "Export" | "导出" |
| `report.exportUmapFull` | "Export UMAP SVG" | "导出 UMAP SVG" |
| `report.exportUmapCluster` | "Export Cluster UMAP SVG" | "导出 Cluster UMAP SVG" |
| `report.exportGraph` | "Export Graph SVG" | "导出 Graph SVG" |
| `report.exportTable` | "Export Table SVG" | "导出 Table SVG" |
| `report.exportPDF` | "Export Full PDF" | "导出整页 PDF" |

### AC8: 单元测试

- `frontend/tests/unit/cross-section-linkage.test.js` 新建，至少 **12 个用例通过**：
  1. WeightTable 行点击 → expandCelltype → EvidenceTable 列聚拢
  2. EvidenceTable celltype 点击 → expandCelltype → WeightTable 展开行高亮
  3. GeneCelltypeGraph 节点点击 → expandCelltype → BestHomoloTable 更新
  4. BestHomoloTable 行点击 → setHighlightPath toggle
  5. UMAP 图例点击 → setHighlight → 同步高亮
  6. Cluster 选择器切换 → selectCluster → fetchViewData 被调用
  7. CurtainDrawer `<<cluster:3>>` → selectCluster(3) + setHighlight
  8. setAgentFocus → UMAP 聚焦状态更新
  9. breakAgentFocus → userBrokeFocus=true
  10. 9 种映射的 store action 调用链路验证（mock store，验证调用顺序和参数）
  11. FloatingPanel 确认已从所有 import/require 中移除
  12. ResultPage.vue 文件不存在（验证删除）
- 回归测试：所有现有 500+ 测试继续通过
- **Note for test architecture**: 联动测试应 mock store actions，验证调用链而非视觉效果

### AC9: E2E 测试

- 使用现有 Playwright 框架
- `frontend/tests/e2e/report-page.spec.ts` 新建或复用现有 smoke test：
  - 访问已完成任务 → 报告页渲染 4 个 Section + ReportHeader + CurtainDrawer
  - SectionOverview 显示 UMAP + MetaInfo
  - SectionCluster 显示 cluster UMAP + WeightTable + BestHomoloTable
  - SectionEvidence 显示 EvidenceTable + GeneCelltypeGraph
  - SectionSubcluster 显示 CandidateList + SubclusterPanel
  - Cluster 选择器切换 → 所有 Section 联动更新
  - CurtainDrawer 输入框 → 发送 → mock 流式渲染
  - 导出 UMAP SVG 触发下载（验证下载流程不报错）
  - FloatingPanel 不存在（旧浮层已删除）
  - 返回按钮导航至 `/try`
- 标记 `@smoke`：至少核心渲染 + cluster 切换通过

### AC10: 无回归

- `npm run lint` 通过
- `npm run build` 通过 (Vite production build)
- 所有旧测试通过（无预存失败增加）
- 无新的 `ResultPage` 引用（grep 确认）

---

## Tasks / Subtasks

### Task 1: 检查并补全缺失组件（依赖 18.B3 + 18.B4）
**如果 18.B3 / 18.B4 尚未完成，本 Task 需产出以下组件：**

- [ ] `frontend/src/components/report/MetaInfo.vue` — key-value 纵向列表（organ/species/cluster_key/submitTime/clusters数/celltypes数/下载ZIP按钮）
  - 从 store 读取 `taskDetail`，不接收 props
  - 下载 ZIP 按钮调用 `store.handleDownload()`
  - Props: 无（直接从 `useReportStore()` 读取）
- [ ] `frontend/src/components/report/WeightTable.vue` — 从 store 读取 `weightsData` + `celltypeColorMap`
  - 行点击触发 `store.expandCelltype(celltype)`
  - 当前展开行高亮 `var(--color-primary-light)`
  - 权重值条形可视化（与原 FloatingPanel 一致）
- [ ] `frontend/src/components/report/BestHomoloTable.vue` — 从 store 读取 `bestHomoloList`
  - 行点击触发 `store.setHighlightPath({gene, homolo})`
  - 路径高亮行视觉标记
- [ ] `frontend/src/components/report/SubclusterPanel.vue` — 从 store 读取 `subclusterCelltype1/2` + `subclusterUmapData`
  - 含 Generate / Save to Global 按钮 + 空态提示
  - Generate 按钮 disabled until `store.canGenerateSubcluster`
- [ ] `frontend/src/components/report/CandidateList.vue` — 两列 celltype 列表
  - Props: `celltypes`, `colorMap`, `selected`, `side`（1 或 2）
  - 点击 → 设置 `store.subclusterCelltype1` 或 `store.subclusterCelltype2`
  - 排除另一列已选的 celltype
  - 每行：色标点 + celltype 名 + weight bar（可选）
  - 选中行高亮 `var(--color-primary-light)`

### Task 2: Section 组件挂载真实组件（AC: 1）
- [ ] `SectionOverview.vue` — 右栏占位 slot → `<MetaInfo />`
- [ ] `SectionCluster.vue` — 右栏占位 slot → `<WeightTable />` + `<BestHomoloTable />`（50:50 gap 12px）
- [ ] `SectionEvidence.vue` — 左栏占位 → `<EvidenceTable>`，右栏占位 → `<GeneCelltypeGraph>`
  - 迁移所有 props 绑定（from ResultPage.vue 现有结构）
  - 迁移 events（@celltype-click, @node-click）
- [ ] `SectionSubcluster.vue` — 左栏占位 → `<CandidateList>` x2，右栏占位 → `<SubclusterPanel>`
- [ ] 删除所有 `data-testid="*-slot"` 占位 div 和注释占位文字

### Task 3: ReportPage.vue 集成（AC: 6）
- [ ] 添加 `<ReportHeader>` 组件（在网格上方）
- [ ] 添加 `<CurtainDrawer>` 组件（position: fixed）
- [ ] 添加 ref 引用供 ReportHeader 导出使用：
  - `umapCanvasRef` — SectionOverview 的 UmapCanvas ref
  - `clusterUmapCanvasRef` — SectionCluster 的 UmapCanvas ref
  - `graphSvgRef` — GeneCelltypeGraph 的 SVG DOM ref
  - `tableSvgRef` — EvidenceTable 的 SVG DOM ref
- [ ] ReportHeader props 绑定 store 数据

### Task 4: 删除 FloatingPanel + ResultPage（AC: 2, 5）
- [ ] 删除 `frontend/src/components/result/FloatingPanel.vue`
- [ ] 删除 `frontend/src/views/ResultPage.vue`
- [ ] 搜索全项目 `import.*FloatingPanel|import.*ResultPage` 确认无残留
- [ ] 更新 `LabDashboard.vue` 等文件中的注释引用（如有运行时引用）

### Task 5: i18n 命名空间修复 + 新增（AC: 7）
- [ ] 检查 `en-US.js` 和 `zh-CN.js` 的 `report` 命名空间
- [ ] **合并重复 `report` 对象**：当前两个 `report` 键互相覆盖
- [ ] 确认所有必用 key 存在（section placeholder + ReportHeader + 新组件）

### Task 6: 9 种联动验证（AC: 3, 4）
- [ ] 验证映射 1: WeightTable → EvidenceTable + Graph + BestHomolo
- [ ] 验证映射 2: EvidenceTable → WeightTable + Graph + BestHomolo
- [ ] 验证映射 3: GeneCelltypeGraph → WeightTable + EvidenceTable + BestHomolo
- [ ] 验证映射 4: BestHomoloTable → EvidenceTable + Graph 路径高亮
- [ ] 验证映射 5: UMAP 图例 → SectionCluster + EvidenceTable 高亮
- [ ] 验证映射 6: Cluster 选择器 → 全部刷新
- [ ] 验证映射 7: CurtainDrawer <<cluster:N>> → selectCluster + setHighlight
- [ ] 验证映射 8: 报告对象点击 → CurtainDrawer 命令芯片更新
- [ ] 验证映射 9: setAgentFocus → UMAP 聚焦

### Task 7: 单元测试（AC: 8）
- [ ] 新建 `frontend/tests/unit/cross-section-linkage.test.js`（12 用例）
- [ ] 回归测试全部通过
- [ ] 修复 i18n locale 测试（如有）

### Task 8: E2E 测试（AC: 9）
- [ ] 新建/更新 `frontend/tests/e2e/report-page.spec.ts`
- [ ] 至少 8 个核心流程覆盖
- [ ] 标记 `@smoke`

---

## Dev Notes

### 🚨 关键依赖警告：18.B3 + 18.B4 是硬前置

```
sprint-status.yaml:
  18-B3-MetaInfo-+-WeightTable-组件: backlog  ← 尚未创建！
  18-B4-BestHomoloTable-+-SubclusterPanel-+-CandidateList-组件: backlog  ← 尚未创建！
```

**本 Story 的 Section 组件挂载依赖 B3/B4 产出。** 实施策略：

1. **推荐策略（串行）**：先完成 18.B3 + 18.B4，再开始 18.A3
2. **备选策略（并行）**：如果时间紧迫，A3 可直接产出 MetaInfo/WeightTable/BestHomoloTable/SubclusterPanel/CandidateList 组件（代码已在 Task 1 中定义），然后直接做集成验证

如选择策略 1，确保在 `sprint-status.yaml` 中先更新 B3/B4 状态。
如选择策略 2，删除所有 "B3/B4 填充" 注释并直接在本 story 创建这些组件。

### 📂 关键文件清单

| 文件 | 操作 | 说明 |
|------|------|------|
| `frontend/src/components/report/SectionOverview.vue` | **UPDATE** | 右栏 MetaInfo 挂载 |
| `frontend/src/components/report/SectionCluster.vue` | **UPDATE** | 右栏 WeightTable + BestHomoloTable 挂载 |
| `frontend/src/components/report/SectionEvidence.vue` | **UPDATE** | EvidenceTable + GeneCelltypeGraph 挂载 |
| `frontend/src/components/report/SectionSubcluster.vue` | **UPDATE** | CandidateList x2 + SubclusterPanel 挂载 |
| `frontend/src/views/ReportPage.vue` | **UPDATE** | 添加 ReportHeader + CurtainDrawer + refs |
| `frontend/src/components/result/FloatingPanel.vue` | **DELETE** | 功能已被新组件替代 |
| `frontend/src/views/ResultPage.vue` | **DELETE** | 完全删除（路由已指向 ReportPage） |
| `frontend/src/i18n/locales/en-US.js` | **UPDATE** | 合并 report 命名空间 + 新增 keys |
| `frontend/src/i18n/locales/zh-CN.js` | **UPDATE** | 合并 report 命名空间 + 新增 keys |
| `frontend/tests/unit/cross-section-linkage.test.js` | **NEW** | 12 个联动测试用例 |
| `frontend/tests/e2e/report-page.spec.ts` | **NEW** | E2E 报告页测试 |
| `frontend/src/components/report/MetaInfo.vue` | **NEW(备选)** | 如 B3 未完成则本 story 创建 |
| `frontend/src/components/report/WeightTable.vue` | **NEW(备选)** | 如 B3 未完成则本 story 创建 |
| `frontend/src/components/report/BestHomoloTable.vue` | **NEW(备选)** | 如 B4 未完成则本 story 创建 |
| `frontend/src/components/report/SubclusterPanel.vue` | **NEW(备选)** | 如 B4 未完成则本 story 创建 |
| `frontend/src/components/report/CandidateList.vue` | **NEW(备选)** | 如 B4 未完成则本 story 创建 |

### 🔄 迁移路线图（旧 ResultPage → 新 ReportPage）

| 旧 ResultPage 内容 | 迁移目标 | 本 Story 处理 |
|---|---|---|
| navbar（返回按钮/标题/cluster选择器/下载按钮） | ReportHeader（18.B2 ✅） | 挂载到 ReportPage 顶部 |
| `v-if="currentView === 'umap/graph/table'"` 三态互斥 | 4 个 Section 同时渲染 ✅（18.A2） | 保留 |
| UmapCanvas（full） | SectionOverview ✅（18.A2） | 保留 |
| UmapCanvas（cluster） | SectionCluster ✅（18.A2） | 保留 |
| EvidenceTable | SectionEvidence | **迁移（左栏）** |
| GeneCelltypeGraph | SectionEvidence | **迁移（右栏）** |
| FloatingPanel 整体 | 拆散 → 多个 Section | **删除 FloatingPanel.vue** |
| 整个 ResultPage.vue | 不再使用 | **删除 ResultPage.vue** |
| 路由 `name: 'ResultPage'` | 路由 `name: 'ReportPage'` ✅（18.A2） | 保留 |
| `store.currentView` | 死状态 | **可安全删除**（三态互斥已删除） |

### 🚨 i18n 重复 `report` 命名空间 Bug（18-B2 引入）

当前 `en-US.js` 有两个 `report` 对象（L197 + L221）：
```js
// 第一个（18.A2 Section 占位）— 被覆盖
report: { meta: {...}, cluster: {...}, evidence: {...}, subcluster: {...} }
// 第二个（18.B2 ReportHeader）— 覆盖第一个
report: { title: '...', clusterPlaceholder: '...', export*: '...' }
```

**问题**：JavaScript 对象重复 key 时后面的覆盖前面的。`report.meta.title` 等 key 在运行时不存在。
**修复**：合并为一个 `report` 对象，包含所有子键。

### ⚙️ SectionEvidence 组件 Props 参考

**EvidenceTable.vue**（来自 `frontend/src/components/result/EvidenceTable.vue`）：
| Prop/Event | 类型 | 绑定 |
|---|---|---|
| `taskId` | String | `store.taskId` |
| `filterCluster` | String\|Number | `store.selectedCluster` |
| `evidenceData` | Object | `store.evidenceData` |
| `graphUpstream` | String\|null | `store.graphUpstreamCelltype` |
| `highlightPath` | Object\|null | `store.highlightPath` |
| `@celltype-click` | emit(celltype) | `store.handleCelltypeClick($event)` |

**GeneCelltypeGraph.vue**（来自 `frontend/src/components/GeneCelltypeGraph.vue`）：
| Prop/Event | 类型 | 绑定 |
|---|---|---|
| `data` | String(XML) | `store.geneGraphXml` |
| `showAllUpstream` | String\|null | `store.graphUpstreamCelltype` |
| `highlightPath` | Object\|null | `store.highlightPath` |
| `@node-click` | emit(node) | `store.handleGraphNodeClick($event)` |

### 📐 布局约束

- SectionEvidence 保持 `.evidence-grid`（`display: grid; grid-template-columns: 1fr 1fr; gap: 16px; min-height: 400px`）
- 每个 Section 左右列 50:50（由 `report-grid.css` 的 `grid-template-columns: 1fr 1fr` 控制）
- ReportHeader: 高度 48px，report-grid 上方，不再有 navbar bottom border
- CurtainDrawer: `position: fixed; right: 0; z-index: 200`（不影响网格 flow）
- `print.css` 中 CurtainDrawer display:none 规则已存在（18.B2）

### 🔗 联动架构原理

```
用户操作某 Section
  → 操作处理函数（如 handleCelltypeClick）
  → store action 修改 state（如 graphUpstreamCelltype）
  → Vue 响应式系统自动传播
  → 所有绑定了该 state 的 Section 组件重新渲染
  → 静默联动（不自动滚动）
```

**关键要求**：
- 不通过 props/emit 链跨组件通信（所有联动经 store）
- 不修改 store 中的联动逻辑（已在 18.A1 中定义）
- 不添加 watch 监听 store 变更（Vue 响应式自动传播）

### 🧪 测试策略

**单元测试（cross-section-linkage.test.js）**：
```js
// 推荐模式：mock store actions，验证调用链
import { setActivePinia, createPinia } from 'pinia'
import { useReportStore } from '@/stores/report'

beforeEach(() => {
  setActivePinia(createPinia())
  vi.clearAllMocks()
})

it('映射 1: WeightTable 行点击 → expandCelltype', async () => {
  const store = useReportStore()
  const wrapper = mount(WeightTable, {
    global: { plugins: [createPinia()] }
  })
  // 模拟行点击
  await wrapper.find('[data-testid="weight-row-0"]').trigger('click')
  expect(store.expandCelltype).toHaveBeenCalled()
})
```

**E2E 测试（report-page.spec.ts）**：
- 需要真实后端或 mock API（建议 mock）
- 核心流量覆盖：渲染 → cluster 切换 → 联动 → 导出
- 跳过 `<<cluster:N>>` 联动测试（依赖 CurtainDrawer 输入框交互）

### 📦 ATDD Artifacts
- 检查清单: `_bmad-output/test-artifacts/atdd-checklist-18-A3-跨-Section-联动验证（9-种映射）+-ResultPage-重定向收尾.md`
- 单元测试: `frontend/tests/unit/cross-section-linkage.test.js` (21 个用例，全部 `test.skip()`)
- E2E 测试: `frontend/tests/e2e/report-page.spec.ts` (12 个用例，全部 `test.skip()`)

### ⚡ 风险清单

| 风险 | 影响 | 缓解措施 |
|------|------|---------|
| 18.B3/B4 未完成 | 缺少 MetaInfo/WeightTable/BestHomoloTable/CandidateList/SubclusterPanel 组件 | Task 1 备选方案 |
| EvidenceTable/GeneCelltypeGraph Props 变化 | SectionEvidence 渲染异常 | 从 ResultPage.vue 现有代码精确复制 props + events |
| i18n 重复命名空间 | 部分 key 不生效 | Task 5 必须在其他改动前修复 |
| FloatingPanel/ResultPage 的 import 引用遗漏 | 构建失败 | `grep -rn` 全项目搜索 + 构建验证 |
| 联动争用（快速连续操作） | 状态不一致 | store actions 同步修改，Vue 批处理响应（无异步联动链） |
| `store.currentView` 删除后外部引用 | undefined 引用 | 全项目搜索 `currentView` 确认无运行时引用 |
| `@media print` CSS 中类名尚未创建 | print.css 引用不存在的类 | 18.B2 defer 项，确认 `.curtain-drawer` 等 class 是否存在 |

### 🧩 项目结构 Note

```
frontend/src/components/report/        ← 目录已存在
├── CurtainDrawer.vue                  ← 18.C1 ✅ (已有)
├── ReportHeader.vue                   ← 18.B2 ✅ (已有)
├── SectionOverview.vue                ← 18.A2 ✅ (本 story 更新)
├── SectionCluster.vue                 ← 18.A2 ✅ (本 story 更新)
├── SectionEvidence.vue                ← 18.A2 ✅ (本 story 更新)
├── SectionSubcluster.vue              ← 18.A2 ✅ (本 story 更新)
├── MetaInfo.vue                       ← ⏳ 18.B3 (或本 story 创建)
├── WeightTable.vue                    ← ⏳ 18.B3 (或本 story 创建)
├── BestHomoloTable.vue               ← ⏳ 18.B4 (或本 story 创建)
├── SubclusterPanel.vue               ← ⏳ 18.B4 (或本 story 创建)
└── CandidateList.vue                  ← ⏳ 18.B4 (或本 story 创建)
```

---

## 架构合规性

### AD-5 Pinia 使用范围
- 仅 ReportPage 及其子组件使用 Pinia store
- 联动逻辑全部在 `useReportStore` 中定义（18.A1）
- 不创建新的 Pinia stores
- `createPinia()` 已在 `main.js` 中启用（18.A1）

### 前端规则
- 所有新代码使用 Composition API + `<script setup>`
- 所有组件使用 `<style scoped>`
- 禁止裸 `axios` 导入（使用 `@/api/client.js`）
- 使用 `@/` 别名引用路径

### CSS 架构
- `.report-grid` CSS 在 `frontend/src/assets/report-grid.css`（18.A2）
- `@media print` 在 `frontend/src/assets/print.css`（18.B2，已 `main.js` 导入）
- SectionEvidence 使用 `.evidence-grid`（局部 scoped 或全局，保持与现有一致）
- 行间分隔线由 `.report-row-inner` 的 `border-bottom` 控制

### 删除文件规范
- FloatingPanel.vue 和 ResultPage.vue 删除后，必须搜索全项目清理 import
- 路由中的 import 已由 18.A2 改为 `ReportPage.vue`

---

## 已有 Story 集成状态

| 故事 | 状态 | 产出物 | A3 集成要求 |
|------|------|--------|------------|
| 18.A1 (Pinia Store) | ✅ done | `stores/report.js` + `main.js` Pinia 启用 | store actions 已可用 |
| 18.A2 (ReportPage 网格) | ✅ done | `ReportPage.vue` + 4 Section 容器壳 | 挂载真实组件到占位 slot |
| 18.B1 (UmapCanvas 改造) | ✅ done | `UmapCanvas.vue` exportSVG + showMinimap | 两个 UmapCanvas 实例已在 Section |
| 18.B2 (矢量导出) | ✅ done | `export-svg.js` + `ReportHeader.vue` + `print.css` | ReportHeader 挂载到 ReportPage |
| 18.B3 (MetaInfo+WeightTable) | ⏳ backlog | 待创建 | SectionOverview+SectionCluster 挂载 |
| 18.B4 (BestHomolo+Subcluster+Candidate) | ⏳ backlog | 待创建 | SectionCluster+SectionSubcluster 挂载 |
| 18.C1 (CurtainDrawer UI) | ✅ done | `CurtainDrawer.vue` 拖拽+毛玻璃+parseMarkers | 挂载到 ReportPage |
| 18.C2 (useChatStream mock) | ✅ done | `useChatStream.js` mock 流式 + 联动钩子 | <<cluster:N>> 联动验证 |
| 18.C3 (AssemblyLine 6站 + i18n) | ✅ done | `AssemblyLine.vue` 6站 + i18n en-US/zh-CN | i18n 命名空间需修复合并 |

---

## Previous Story Intelligence (18.A2)

### 关键上下文

1. **ReportPage 当前状态**：
   - 4 个 Section 容器壳已存在，均使用占位 slot + `data-testid`
   - UmapCanvas 已挂载在 SectionOverview + SectionCluster
   - CSS Grid 布局已就位：`report-grid.css`，`min-width: 1024px`
   - 路由已指向 ReportPage（`name: 'ReportPage'`）

2. **A2 遗留给 A3 的项目**：
   - **`store.currentView` 死状态** — 三态互斥删除后不再使用，A2 特意保留留待 A3 清理
   - **注释中的 `ResultPage` 引用** — A2 仅更新运行时引用，纯注释引用（FloatingPanel.vue、EvidenceTable.vue 等）暂保留
   - **FloatingPanel 删除** — 所有功能已被 Section 组件替代
   - **EvidenceTable + GeneCelltypeGraph 从旧 ResultPage 迁移** — A2 仅在 SectionEvidence 中放占位
   - **Section 组件填充** — MetaInfo/WeightTable/BestHomoloTable/CandidateList/SubclusterPanel

3. **A2 Review 中与本 story 相关的 defer**：
   - **UmapCanvas 内部冗余 API 调用** — SectionOverview 和 SectionCluster 的 UmapCanvas 各自独立检查 `umapData`，各自可能发出 `/api/tasks/{taskId}/result/umap` 请求（18.B1 的设计）。实际上 `loadPageData()` 已获取。本 story **不处理**此冗余。
   - **`selectedCluster` 切换时 `evidenceData`/`geneGraphXml` 残留** — store 内部 watcher 设置 `graphUpstreamCelltype = null` 但不重置 `evidenceData` 和 `geneGraphXml`。异步更新完成前的间隙中 UI 短暂显示旧 cluster 数据。**不影响本 story 的联动验证**。

### 文件引用变更确认

- `NavHeader.vue:77` — 已改为 `route.name === 'ReportPage'`（18.A2 已改）
- `router/index.js` — 已改为 `import('@/views/ReportPage.vue')`（18.A2 已改）

---

## Git Intelligence

### 最近完成顺序

```
ba7fa17 Merge branch 'workerC' into dev_agent     ← C2 合入
2d3fd9b finish story18-C2                          ← useChatStream mock 流式
cb90776 Merge branch 'workerB' into dev_agent     ← B2 合入
cf8554e finish story18-B2                          ← ReportHeader + 矢量导出
9a3ed51 finish story18-A2                          ← ReportPage 网格 + 4 Section 容器壳
c3b5080 Merge branch 'wrokerC' story18-C1 ...
db03a12 Merge branch 'wrokerB' story18-B1 ...
16e13f8 finish story18-A1                          ← Pinia store
```

### 代码模式洞察
- **分支策略**: 每个 Dev 在自己的 worker branch 开发（workerA/workerB/wrokerC），合并到 `dev_agent`
- **完成模式**: Track A→B→C 交替完成，A2 在 B1+C1 之后完成
- **工作流**: 每个故事独立完成 → Merge → 继续下一个

---

## References

| 来源 | 章节/行 | 内容 |
|------|---------|------|
| [epics-v2-architecture-overhaul.md] | Story 18.A3 (L595-637) | 完整 AC 定义、基础前置、关键文件 |
| [epics-v2-architecture-overhaul.md] | Epic 18 R4 (L505-510) | 并行编排：A3+B2，A3 待 B4 |
| [epics-v2-architecture-overhaul.md] | 9 种联动映射 (L619-628) | 完整联动协议 |
| [Story 18.A2] | 全部 | Section 容器壳状态、A3 承接项 |
| [Story 18.B2] | ReportHeader + export-svg.js | ReportHeader props 参考 |
| [Story 18.C2] | useChatStream + 联动钩子 | <<cluster:N>> 联动协议 |
| [frontend/src/stores/report.js] | 全部 | 所有可用 state + actions |
| [frontend/src/views/ResultPage.vue] | 全部 | EvidenceTable / GeneCelltypeGraph props 参考 |
| [frontend/src/components/result/EvidenceTable.vue] | Props | taskId, filterCluster, evidenceData, graphUpstream, highlightPath |
| [frontend/src/components/GeneCelltypeGraph.vue] | Props | data, showAllUpstream, highlightPath |
| [architecture.md §5.1] | 路由 (已过期) | 旧路由结构参考，当前已更新 |
| [project-context.md] | 前端规则 | Composition API, `<style scoped>`, Pinia 已启用 |

---

## Dev Agent Record

### Agent Model Used

deepseek-v4-flash (bmad-create-story)

### Completion Notes List

- Story 18.A3 是 Epic 18 的集成验证轮（R4），需要 B3/B4/C2 组件就位
- B3/B4 当前为 backlog — 本 story 提供 Task 1 备选方案
- 9 种联动映射全部由 `useReportStore` 驱动
- 旧 ResultPage.vue 和 FloatingPanel.vue 完全删除
- i18n 合并 Bug 需要在其他改动前修复
- SectionEvidence 的 EvidenceTable/GeneCelltypeGraph 是唯一需要从旧页面迁移的组件

### Sprint Status Update

创建完成后更新 `sprint-status.yaml`：
- `18-A3-跨-Section-联动验证（9-种映射）+-ResultPage-重定向收尾: backlog` → `ready-for-dev`
