---
title: '结果展示窗口重新设计'
type: 'feature'
created: '2026-04-27'
status: 'done'
baseline_commit: 'a17805313e6f8ccb26a1afde4dd6b169d19a37c9'
context: []
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 当前结果展示窗口布局扁平，只显示 celltype 节点的关系图，无法看到 gene→homolo→celltype 的完整有向图路径。用户无法沿着 celltype→homolo→gene 的上游路径追踪每个基因的证据。

**Approach:** 重新设计结果展示窗口，引入顶部 Tab 导航（整体结果 / 各簇信息 / 细分功能），将"各簇信息"改造为两行布局：上行左为细胞类型权重表（点击激活 celltype 并刷新右表），上行右为 gene→best homolo 表格（由左表激活状态决定，每 gene 只保留 relation_confidence 最高的 homolo）。Graph 下行根据激活状态分三种展示模式：① 上下均未激活时只展示 celltype 之间的关系；② 左表激活时，展示 celltype 关系 + 该 celltype 的所有上游路径（全部 gene→homolo→celltype），该 celltype 居中；③ 左右均激活时，在状态②基础上将特定 gene→homolo→celltype 路径加粗并居中（三个节点相互吸引）。

## Boundaries & Constraints

**Always:**
- 弹窗宽度扩大至 1200px，高度不超过 80vh，可滚动
- 保持原有三个 Tab 的功能完整性和数据流不变
- GraphML XML 解析兼容现有 xener 生成的 `cluster_{id}_gene2celltype.xml`
- 后端不新增 API，右表数据由前端解析 GraphML 自行筛选 best homolo
- 右表内容完全依赖于左表激活状态：左表未激活时右表为空/禁用
- Graph 三态展示：① 无激活→只显示 celltype 关系；② 左激活→显示 celltype 关系 + 所有上游路径（该 celltype 居中）；③ 左右均激活→在状态②基础上加粗居中特定 gene→homolo→celltype 路径

**Ask First:**
- 右表 gene→homolo 表格的列设计（gene name、homolo name、relation_confidence 权重）？
- 左表激活时 Graph 展示"所有上游路径"时，gene→homolo 边是否也加粗，还是默认粗细？

**Never:**
- 不修改后端 annotation_workflow 和 xener 算法生成逻辑
- 不改动整体结果 Tab（UMAP + 参数展示）和细分功能 Tab 的现有实现
- 不改动细分化候选选择逻辑

</frozen-after-approval>

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| GRAPH_DEFAULT | 上下表均无激活 | Graph 只展示 celltype 节点及 celltype 间关系（现有逻辑不变） | 无 GraphML 时显示空状态 |
| CELLTYPE_ACTIVATE | 用户点击左表（权重表）某 celltype 行 | 该行高亮，右表刷新为该 celltype 的所有上游 gene→best homolo（每个 gene 只保留 rc 最高的 homolo）；Graph 展示 celltype 关系 + 该 celltype 的所有上游路径（gene→homolo→celltype 全部展示，不是 best），该 celltype 居中 | N/A |
| GENEHOMOLO_ACTIVATE | 用户点击右表（gene→homolo 表）某行，且左表已激活某 celltype | 该行高亮，Graph 将该 gene→homolo→celltype 路径加粗并居中（三个节点相互吸引视觉效果） | N/A |
| RIGHT_TABLE_DISABLED | 左表未激活任何 celltype | 右表为空或禁用状态，提示"请先选择一个 celltype" | N/A |
| RIGHT_TABLE_EMPTY | 用户激活某 celltype 但无上游基因 | 右表显示空状态提示"该 celltype 无上游基因数据"；Graph 保持 celltype 关系不变 | API 返回空列表时友好提示 |
| TAB_SWITCH | 用户切换 Tab | 卸载/挂载对应内容，不保存其他 Tab 状态 | N/A |
| EMPTY_GRAPH | gene2celltype.xml 不存在 | 显示空状态提示，不崩溃 | 404 时给出友好提示 |

## Code Map

- `frontend/src/components/ResultDisplayModal.vue` -- 弹窗主体，重构为 Tab 布局（主要修改）
- `frontend/src/components/GeneCelltypeGraph.vue` -- 图鉴组件，改造为支持三种节点类型、单路径高亮、节点居中；并暴露解析后的完整图数据供 ResultDisplayModal 使用（主要修改）
- `frontend/src/api/results.js` -- 不变，继续使用现有 `getGeneGraph` API 获取 GraphML XML
- `backend/api/routes/results.py` -- 不变，无新增端点
- `backend/services/refine_service.py` -- 不参考，GraphML 解析逻辑由前端自行实现

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/components/ResultDisplayModal.vue` -- 重构为三 Tab 布局（Overall Results / Cluster Info / Refinement），扩大弹窗宽度至 1200px；Cluster Info Tab 实现左右布局：左侧（340px 宽）从上到下为簇选择下拉栏、细胞类型权重表（点击激活 celltype）、gene→best homolo 表格（随 celltype 激活被动刷新，前端从 GeneCelltypeGraph 解析的图数据中筛选 best homolo）；右侧为完整 GraphML 有向图，两侧高度对齐
- [x] `frontend/src/components/GeneCelltypeGraph.vue` -- 改造 `parseXmlToGraph` 支持解析 gene/homolo/celltype 三种 type 属性节点，并保留完整的边数据（含 relation_confidence）；改造 Graph 支持三态展示（默认 celltype 关系、左激活展示所有上游路径、左右激活加粗特定路径）和节点居中；暴露 `getGraphData()` 方法供父组件获取解析后的完整图数据
- [x] `frontend/src/components/ResultDisplayModal.vue` -- 实现右表 best homolo 筛选逻辑：解析 GeneCelltypeGraph 暴露的图数据，按 celltype 过滤上游路径，按 relation_confidence 保留每个 gene 的最佳 homolo

**Acceptance Criteria:**
- Given 结果展示窗口打开，当 用户选择"各簇信息" Tab，则 显示两行布局：上行左为细胞类型权重表，上行右为 gene→best homolo 表格（初始为空或禁用），下行为有向图
- Given 上下表均无激活，当 Graph 渲染时，则 只展示 celltype 节点及 celltype 间关系（与当前行为一致）
- Given 用户点击权重表（左表）中的某一 celltype 行，当 点击生效，则 该行高亮，右表刷新显示该 celltype 的所有上游 gene→best homolo（每个 gene 只对应一个 relation_confidence 最高的 homolo）；Graph 展示 celltype 关系 + 该 celltype 的所有上游路径，该 celltype 节点居中
- Given 用户点击右表（gene→homolo）中某一 gene→homolo 行，当 点击生效（且左表已有激活 celltype），则 该行高亮，Graph 将该 gene→homolo→celltype 路径加粗并居中（三个节点相互吸引）
- Given 左表激活后右表也激活，当 Graph 高亮时，则 特定 gene→homolo→celltype 路径加粗且居中，其他上游路径保持普通粗细
- Given 图鉴渲染时，当 XML 包含 gene/homolo/celltype 三类节点，则 gene 节点用颜色 A、homolo 用颜色 B、celltype 用颜色 C，所有边均显示
- Given 弹窗打开时，当 屏幕宽度>1200px，则 弹窗宽度 1200px，高度 80vh，内容区域可滚动

## Spec Change Log

<!-- Append-only -->

### 2026-04-27 — 簇信息展示布局调整

**修改内容：**
- Cluster Info Tab 布局从"上下布局"改为"左右布局"
  - 左侧（340px 宽）：簇选择下拉栏 + 权重表 + gene→homolo表，三者从上到下排列
  - 右侧：gene→homolo→celltype 有向图
- 簇选择下拉栏移至左侧区域，与两个表左对齐
- 两个表高度固定为 345px，底部对齐
- 左右两侧使用 `align-items: stretch` 实现高度对齐
- Homolo 表的 "Best Homolo" 列标题右对齐，不换行

## Design Notes

**簇信息左右布局实现细节：**
- 左侧宽度固定 340px，使用 `flex-shrink: 0` 防止被压缩
- 右侧使用 `flex: 1; min-width: 0` 占据剩余空间
- 两列使用 `align-items: stretch` 实现高度对齐
- 左侧容器高度由右侧决定（通过 stretch 对齐），内部表高度固定 345px
- 簇选择下拉栏宽度 200px，与表右对齐（float: right 或 flex justify-end）

**GraphML 节点类型映射（基于 xener 算法生成的 XML）:**
- `type="gene"` — 非模型物种的基因节点
- `type="homolo"` — 同源基因节点（映射自 gene）
- `type="celltype"` — 细胞类型节点
- 边方向: gene → homolo → celltype

**颜色方案建议:**
- gene: `#A8DADC`（浅青）
- homolo: `#F4A261`（橙色）
- celltype: `#E63946`（红色）
- 高亮路径: 完整 gene→homolo→celltype 路径描边加粗，非路径节点淡化（opacity 降低）

**交互模型（Graph 三态）：**
- **无激活**：只显示 celltype 关系（现有行为）
- **左表激活**：显示 celltype 关系 + 该 celltype 的所有上游路径（gene→homolo→celltype 全部展示），该 celltype 居中；右表刷新
- **左右均激活**：在状态②基础上，将特定 gene→homolo→celltype 路径加粗 + 居中（三个节点相互吸引）

**右表数据（gene→best homolo）vs Graph 上游路径（all homolo）的区别：**
- 右表展示：每个 gene 只保留 relation_confidence 最高的 homolo（用于用户选择）
- Graph 展示：左表激活时显示该 celltype 的所有上游路径（全部 gene→homolo 边），让用户看到完整的上游关系
- Best homolo 筛选由前端实现，不依赖后端

**GraphML 解析修改点（GeneCelltypeGraph.vue）:**
- 当前 `parseXmlToGraph` 只保留 `type === 'celltype'` 的节点，需改为保留所有三种类型
- 需保留完整边数据：解析每条边的 `attvalue` 中的 `relation_confidence`（用于前端筛选 best homolo）
- 新增 `highlightPath` prop：传入 `{gene: string, homolo: string, celltype: string}` 或 null，控制加粗居中路径
- 新增 `showAllUpstream` prop：传入 celltype_id（string），控制是否展示该 celltype 的所有上游路径
- 暴露 `getGraphData()` 方法：返回 `{nodes, links}`，供父组件做 best homolo 筛选

## Suggested Review Order

**ResultDisplayModal.vue - Tab 结构和布局入口**

- Dialog 宽度扩大至 1200px，添加 el-tabs 实现三 Tab 导航
  [`ResultDisplayModal.vue:3`](../../../frontend/src/components/ResultDisplayModal.vue#L3)

- Cluster Info Tab 容器结构：左右布局（左侧 selector + 权重表 + gene-homolo表，右侧Graph）
  [`ResultDisplayModal.vue:78`](../../../frontend/src/components/ResultDisplayModal.vue#L78)

**Cluster Info 交互逻辑**

- 左表 celltype 行点击：激活 celltype，计算 best-homolo 列表，更新 Graph 显示
  [`ResultDisplayModal.vue:1143`](../../../frontend/src/components/ResultDisplayModal.vue#L1143)

- 右表 gene-homolo 行点击：设置 highlightPath 高亮特定路径
  [`ResultDisplayModal.vue:1206`](../../../frontend/src/components/ResultDisplayModal.vue#L1206)

- computeBestHomoloList：从 Graph 数据中筛选每个 gene 的最佳 homolo（relation_confidence 最高）
  [`ResultDisplayModal.vue:1165`](../../../frontend/src/components/ResultDisplayModal.vue#L1165)

**GeneCelltypeGraph.vue - 三态图显示逻辑**

- parseXmlToGraph：解析所有三种 node 类型（gene/homolo/celltype）和完整边数据
  [`GeneCelltypeGraph.vue:76`](../../../frontend/src/components/GeneCelltypeGraph.vue#L76)

- getVisibleElements：实现三态显示逻辑（默认 celltype 关系 / 左激活显示全部上游 / 左右激活高亮特定路径）
  [`GeneCelltypeGraph.vue:329`](../../../frontend/src/components/GeneCelltypeGraph.vue#L329)

- 新增 showAllUpstream/highlightPath props 及对应 watcher
  [`GeneCelltypeGraph.vue:38`](../../../frontend/src/components/GeneCelltypeGraph.vue#L38)

- getGraphData：暴露解析后的完整图数据供父组件使用
  [`GeneCelltypeGraph.vue:609`](../../../frontend/src/components/GeneCelltypeGraph.vue#L609)

**新增样式**

- Cluster Info 左右布局样式（lr-layout, left-tables, right-graph）、节点类型颜色标识、选中行高亮效果
  [`ResultDisplayModal.vue:1761`](../../../frontend/src/components/ResultDisplayModal.vue#L1761)
