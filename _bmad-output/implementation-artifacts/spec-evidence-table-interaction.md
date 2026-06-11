---
title: 'Table 视图接入共享交互模型（celltype/path 高亮 + 基因点击）'
type: 'feature'
created: '2026-06-11'
status: 'done'
baseline_commit: '9d74f51'
context: ['{project-root}/_bmad-output/project-context.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 结果页 Table 视图（`EvidenceTable`）几乎没有交互：它的 `celltype-click` 接到 `ResultPage.handleCelltypeClick` 一个 **no-op 桩**（仅 `console.log`），唯一可见反馈是组件内的 **临时 hover 高亮**，不触碰任何共享状态。与此同时 graph 视图已通过 `graphUpstreamCelltype`（#2）与 `highlightPath`（#3）两条共享通道完成「展开某 celltype / 高亮单条路径」的交互。Table 与 graph 是同一份数据的两种组织形式，理应共享同一套交互逻辑。

**Approach:** 让 `EvidenceTable` 成为这两条共享通道的 **镜像 + 驱动者**：(1) 收 `:graph-upstream`/`:highlight-path` 两个新 prop，用新纯函数 util `computeTableHighlight` 算出「应高亮的节点/边集合」，render 时按集合做高亮+淡出（复用既有 0.3/0.2 视觉，不增减行）；(2) 点 celltype 节点 → 沿用既有 `celltype-click` emit，父级把 `handleCelltypeClick` 从桩改为与 graph 节点点击 / 权重行 **完全相同的 toggle**（写 `graphUpstreamCelltype`，双向联动）；(3) 点 gene 节点 → **表特有的本地** `selectedGene` 高亮其下游扇形（gene→homolo→celltype），不 emit、不碰共享状态、不影响 graph。对齐 #2/#3 的「单一真源 + prop 镜像」模式。

## Boundaries & Constraints

**Always:** 改动只触及 `EvidenceTable.vue`、`ResultPage.vue`、新 util `compute-table-highlight.js`、新单测 `compute-table-highlight.test.js`；celltype 真源复用 `graphUpstreamCelltype`、path 真源复用 `highlightPath`（均由 `ResultPage` 持有，graph/权重表/最佳同源表已写它们）；`handleCelltypeClick` toggle 语义与 `handleGraphExpandChange` **逐字一致**（同→null、异→切换）；节点匹配 **按 type 门控**（celltype/gene/homolo 各自要求 `type` 且 `label`===名，防自同源 gene/homolo 同名误命中，沿用 #3 KEEP）；高亮=不透明度淡出（复用既有 hover 的 0.3 节点 / 0.2 边视觉），**不增减行、不折叠**（用户已定「高亮+淡出」）；`selectedGene` 为本地 ref，在 taskId/evidenceData/`graphUpstream`/`highlightPath` 任一变化时清空；既有 hover 预览保留，但 `mouseleave` 改为恢复当前持久高亮而非硬复位；保留既有 `celltype-click` emit 契约与 `filterCluster !== undefined` 门控（story14_7 单测锁定）；保留权重↔graph、最佳同源↔graph、UMAP 高亮、面板拖拽/折叠不回归。

**Ask First:** 若 `evidenceData` 的节点缺 `label`/`type`，导致无法用 `graphUpstreamCelltype` 名字匹配 celltype（结构与 parse-gene-graph-xml.js 输出不符），HALT 询问。

**Never:** 不动后端 / `parse-gene-graph-xml.js`（直接用其 `{nodes:[{id,type,label}],edges:[{source,target}]}` 输出）/ `GeneCelltypeGraph.vue`（celltype 点击驱动的是它已读的同一真源，path 已接线）/ `FloatingPanel.vue` / 权重表 / 最佳同源表 / UMAP；gene 点击 **不**驱动 graph、**不**写共享状态、**不**emit；点 celltype/gene **不**强制切到 graph 视图（与 #2/#3 一致）；不引入折叠/增减行；不引入新依赖；不重构无关代码。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 反映 State2 | graphUpstream=A（任一来源驱动）, highlightPath=null, selectedGene=null | 高亮 A + 其上游扇形（homolo→A、gene→那些 homolo）的节点/边，其余淡出 | N/A |
| 反映 State3 | highlightPath={g,h,c} | 仅高亮 g→h→c 的 3 节点 + 2 边，其余全淡出 | N/A |
| 无激活 | 三者皆空 | 全部节点/边正常不透明度，无淡出 | N/A |
| 点 celltype 节点 | filterCluster 已设, 点 celltype A | emit celltype-click(A)→父 toggle graphUpstreamCelltype（none→A / A→null），表与 graph 同步反映 | N/A |
| 点 gene 节点 | selectedGene=null, 点 gene G | selectedGene=G→高亮 G 下游扇形；共享状态与 graph 不变 | N/A |
| 再点同一 gene | selectedGene=G | toggle→null→回落到 prop 驱动高亮（或无） | N/A |
| 选中 gene 期间共享态变化 | selectedGene=G, graphUpstream 或 highlightPath 变 | selectedGene 清空→表反映新的共享态 | N/A |
| 自同源 | gene 与 homolo 同 label（如 ATCG00490） | 按 type 门控，仅命中正确类型节点，无误高亮 | N/A |
| 换簇/换任务 | taskId/evidenceData 变 | selectedGene 清空，高亮随新数据；空/非法数据→高亮集为空、不报错 | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/utils/compute-table-highlight.js` (NEW) -- 纯函数 `computeTableHighlight(graph, {selectedGene, highlightPath, graphUpstream})` → `{nodes:Set<id>, links:Set<"src->tgt">}`，按优先级 selectedGene > highlightPath > graphUpstream 计算高亮集（type 门控）；含 `nextSelectedGene(cur,label)` toggle。空/非法 → 空集。
- `frontend/src/components/result/EvidenceTable.vue` -- 新 props `graphUpstream`/`highlightPath` + 本地 `selectedGene` ref；`render` L169 末尾按 `computeTableHighlight` 应用高亮+淡出；gene 点击 toggle `selectedGene`（扩展 L342 click）；hover L304-339 的 `mouseleave` 改为恢复持久高亮；`cleanup` L355 清 `selectedGene`；watch 新 props + evidenceData 清 `selectedGene` 并重渲染。
- `frontend/src/views/ResultPage.vue` -- `<EvidenceTable>` L113 下传 `:graph-upstream`/`:highlight-path`；`handleCelltypeClick` L234 由 no-op 改为 toggle `graphUpstreamCelltype`（语义同 `handleGraphExpandChange` L250）。
- `frontend/tests/unit/FloatingPanel-weight-graph-link.test.js` / `compute-best-homolo.test.js`（参考）-- #2/#3 纯逻辑镜像测试约定。

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/utils/compute-table-highlight.js` -- 新建纯函数：`computeTableHighlight`（三优先级、type 门控、扇形/单路径集合）+ `nextSelectedGene` toggle；空/非法兜底 -- 高亮决策独立可测
- [x] `frontend/src/components/result/EvidenceTable.vue` -- 加 `graphUpstream`/`highlightPath` props + 本地 `selectedGene`；render 应用高亮集（淡出非高亮）；gene 点击 toggle 本地高亮；celltype 点击保留 emit；hover mouseleave 恢复持久高亮；cleanup/watch 清 `selectedGene` -- 表反映+驱动共享态、新增基因点击
- [x] `frontend/src/views/ResultPage.vue` -- 下传两 prop；`handleCelltypeClick` 改为 toggle `graphUpstreamCelltype`（复用 #2 真源）-- 接回 celltype 点击驱动
- [x] `frontend/tests/unit/compute-table-highlight.test.js` -- 纯逻辑：三优先级、扇形/单路径节点边集、type 门控自同源、`nextSelectedGene` toggle、celltype toggle 与 graph 节点点击 parity -- 锁住计算与联动

**Acceptance Criteria:**
- Given 某 celltype 已展开（graph 节点 / 权重行 / Table celltype 点击任一驱动），when 查看 Table 视图，then 该 celltype 及其上游 gene/homolo 高亮、其余淡出。
- Given 最佳同源行已选（highlightPath 已设），when 查看 Table 视图，then 仅该 gene→homolo→celltype 路径高亮、其余淡出。
- Given Table 视图，when 点 celltype 节点，then `graphUpstreamCelltype` toggle（与 graph 节点点击一致）；切到 graph 视图显示对应 State2；再点收起。
- Given Table 视图，when 点 gene 节点，then 该 gene 下游扇形高亮（表本地），共享状态与 graph 不变；再点清除。
- Given 本地选中某 gene，when 共享 celltype/path 变化或换簇，then 本地选择清空、表反映共享态（或复位）。
- Given 无激活态，then 全部行正常不透明度、无 console 报错。

## Spec Change Log

### Iteration 1 — adversarial review (3 reviewers: blind hunter, edge-case hunter, acceptance auditor)

无 intent_gap / bad_spec → 不触发回环。acceptance auditor 判定 **6 AC 全 PASS、9 个 I/O 行全覆盖、无任何 Never 边界违反**（未碰后端 / parse-gene-graph-xml.js / GeneCelltypeGraph 内部 / FloatingPanel / 权重表 / 最佳同源 / UMAP；gene 点击不 emit、不写共享态、不影响 graph；不强制切视图；不增减行；无新依赖），所有 Always 不变量成立（`handleCelltypeClick` 与 `handleGraphExpandChange` toggle 逐字一致；全程 type 门控；既有 `celltype-click` emit + `filterCluster` 门控保留，story14_7 不回归；高亮纯不透明度）。**0 patch、0 defer，全部 reject。**

**reject（设计内 / 已证伪 / 预存）**：
- **F1 hover 与持久高亮冲突 / mouseleave 不触发时悬停态滞留**（blind+edge）→ 保留 hover 预览是用户既定；且旧实现 mouseleave 是硬复位、新实现改为恢复持久态，严格更优，无回归。
- **F2 `:graph-upstream` 类型 `String` 与同级 `[String,Number]` 不一致**（edge）→ 证伪：celltype 名来自 GEXF `for="0"`（恒为字符串，如 "mesophyll"），`graphUpstreamCelltype` 只存名字、绝不存 cluster id；即便放宽为 Number，`label` 仍是字符串，`===` 照样不命中——纯属无效路径。blind/auditor 均未列为真问题。
- **F3 表无 State1（仅 celltype）折叠基线，与 graph 不同**（edge）→ 正是用户 Q1 既定决策「高亮+淡出、不增减行」，已冻结。
- **F4 mount 与首次 render 之间 `applyHighlightRef` 为 null 的窗口**（edge）→ 自愈：`evidenceData` 的 `immediate:true` watcher 挂载时必触发一次 → render → applyHighlight 读实时 props，挂载即正确反映任一来源设置的共享态。edge-hunter 亦承认自愈。
- **F5 render 内 `currentLayout`/`nodeMap` 死代码**（edge）→ 预存（非本次引入）、lint 干净，不在范围内。

KEEP（重新派生时必须保留）：①`computeTableHighlight` 三优先级 selectedGene > highlightPath > graphUpstream，全程 type+label 双门控（防自同源 gene/homolo 同名误命中）；②扇形方向——selectedGene 取 gene 下游、graphUpstream 取 celltype 上游、singlePath 仅 3 节点 2 边逐字镜像 GeneCelltypeGraph State3；③gene 点击只写本地 `selectedGene`、绝不 emit/碰共享态/影响 graph；④`handleCelltypeClick` 与 `handleGraphExpandChange` toggle 逐字一致（同→null、异→切换）；⑤共享态/数据变化时清空 `selectedGene`，挂载靠 `evidenceData` immediate watcher 反映初始共享态；⑥保留既有 `celltype-click` emit + `filterCluster` 门控；⑦单测须含 type 门控自同源用例。

## Design Notes

**为何不写 `highlightPath`**：`highlightPath` 是 `{gene,homolo,celltype}` 单一三元组，而一个 gene 通常连多个 homolo/celltype，且 `parseGeneGraphXml` 的边无 confidence，无法定「最佳」一条。故 gene 点击是 **表本地扇形高亮**（与既有 hover 同视觉），不污染共享 path 通道、不影响 graph——正是用户要的「表特有」交互。

**优先级与清空**：`selectedGene > highlightPath > graphUpstream > 无`。`selectedGene` 在 taskId/evidenceData/两 prop 任一变化时清空，使「任何共享态或数据变化」都让位回共享/复位——故本地与 prop 实际互斥，优先级仅为防御。

```js
// compute-table-highlight.js — 三优先级，全程 type 门控（label 同名靠 type 区分）
export function computeTableHighlight(graph, { selectedGene, highlightPath, graphUpstream } = {}) {
  const empty = { nodes: new Set(), links: new Set() }
  if (!graph || !Array.isArray(graph.nodes) || !Array.isArray(graph.edges)) return empty
  if (selectedGene) return fanFromGene(graph, selectedGene)          // gene→homolo→celltype 下游
  const hp = highlightPath
  if (hp?.gene && hp?.homolo && hp?.celltype) return singlePath(graph, hp) // 仅 3 节点 2 边
  if (graphUpstream) return fanToCelltype(graph, graphUpstream)       // celltype 上游扇形
  return empty
}
export const nextSelectedGene = (cur, label) => (label && cur === label ? null : label || cur)
// ResultPage: 由 no-op 桩改为与 graph 节点点击同语义
function handleCelltypeClick(celltype) {
  if (!celltype) return
  graphUpstreamCelltype.value = graphUpstreamCelltype.value === celltype ? null : celltype
}
```

## Verification

**Commands:**
- `cd frontend && npm run lint` -- expected: 通过
- `cd frontend && npm run test -- --run compute-table-highlight` -- expected: 新单测通过
- `cd frontend && npm run test -- --run EvidenceTable` -- expected: 既有 story14_7 / 16-1 单测不回归
- `cd frontend && npm run build` -- expected: 构建成功

**Manual checks:**
- Table 视图：点权重行 / graph 节点 / Table 中 celltype 展开某 celltype → 该 celltype 上游 gene/homolo 高亮、其余淡出；点最佳同源行 → 仅单条路径���亮；点 gene 节点 → 其下游扇形高亮且 graph 不变、再点清除；切换 celltype / 换簇 → 高亮随之更新或复位、本地基因选择清空、无报错；点 celltype 后切到 graph 视图 → 显示对应 State2。

## Suggested Review Order

**数据计算（先看这里：高亮集怎么从拓扑算出来）**

- 主入口：三优先级 selectedGene > highlightPath > graphUpstream，决定走哪条计算
  [`compute-table-highlight.js:159`](../../frontend/src/utils/compute-table-highlight.js#L159)
- State3 单条路径：仅 gene→homolo→celltype 三节点 2 边，type+label 双门控（逐字镜像 GeneCelltypeGraph，防自同源同名误命中）
  [`compute-table-highlight.js:126`](../../frontend/src/utils/compute-table-highlight.js#L126)
- State2 celltype 上游扇形（反向遍历 homolo→gene）与表特有 gene 下游扇形
  [`compute-table-highlight.js:85`](../../frontend/src/utils/compute-table-highlight.js#L85)

**接线（ResultPage：单一真源，复用 #2/#3 通道）**

- `handleCelltypeClick` 由 no-op 桩 → 与 graph 节点点击 / 权重行逐字一致的 toggle
  [`ResultPage.vue:239`](../../frontend/src/views/ResultPage.vue#L239)
- 模板：`:graph-upstream` / `:highlight-path` 下传 EvidenceTable
  [`ResultPage.vue:113`](../../frontend/src/views/ResultPage.vue#L113)

**子组件（EvidenceTable：反映共享态 + 基因点击）**

- 持久高亮单一视觉真源：读 props + 本地 selectedGene → 高亮+淡出（空集=全正常）
  [`EvidenceTable.vue:331`](../../frontend/src/components/result/EvidenceTable.vue#L331)
- 点击分流：celltype → emit（门控 filterCluster）；gene → 本地 selectedGene toggle（不 emit、不碰 graph）
  [`EvidenceTable.vue:388`](../../frontend/src/components/result/EvidenceTable.vue#L388)
- 共享态变化 → 清空本地 selectedGene 并重渲高亮（让位共享态）
  [`EvidenceTable.vue:443`](../../frontend/src/components/result/EvidenceTable.vue#L443)

**测试（最后看）**

- 三优先级 + State2/State3/扇形节点边集
  [`compute-table-highlight.test.js:121`](../../frontend/tests/unit/compute-table-highlight.test.js#L121)
- type 门控自同源 + celltype toggle 与 graph 节点 parity
  [`compute-table-highlight.test.js:220`](../../frontend/tests/unit/compute-table-highlight.test.js#L220)
