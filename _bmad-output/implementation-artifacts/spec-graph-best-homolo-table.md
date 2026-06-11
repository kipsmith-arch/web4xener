---
title: '恢复「基因 → 最佳同源」表 + graph State3 路径高亮'
type: 'feature'
created: '2026-06-11'
status: 'done' # draft | ready-for-dev | in-progress | in-review | done
baseline_commit: 'ba4d101'
context: ['{project-root}/_bmad-output/project-context.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 结果页重构后，旧 `ResultDisplayModal` 的「Gene → Best Homolo」表丢失：旧版激活某 celltype 后会在下方列出每个 gene 的最佳同源（到该 celltype 的 `relation_confidence` 最高的 homolo），点其中一行驱动 graph 进入 State3 路径高亮（高亮 gene→homolo→celltype、其余淡出）。新布局完全无此表（`src/` grep 确认），且 `GeneCelltypeGraph` 的 `:highlight-path`（State3，已实现且有单测）从未被 `ResultPage` 接线。

**Approach:** 在 `FloatingPanel` 新增「基因 → 最佳同源」折叠区（默认展开）；`ResultPage` 复用已有 `geneGraphXml`（含 relation_confidence 的原始 XML）+ `graphUpstreamCelltype` 单一真源，用新纯函数 util 算出当前展开 celltype 的 best-homolo 列表下传；行点击 emit 新事件，父级写新 `highlightPath` ref（按 toggle 语义）下传给 `GeneCelltypeGraph` 接回 State3。完全对齐 #2 已建立的「单一真源 + prop/emit 镜像」模式。

## Boundaries & Constraints

**Always:** 改动只触及 `FloatingPanel.vue`、`ResultPage.vue`、新 util `compute-best-homolo.js` 加一个新单测；best-homolo **在 `ResultPage` 从 `geneGraphXml` 计算**（不经后端、不依赖 `GeneCelltypeGraph` 实例 / `getGraphData`，因为 graph 只在 graph 视图挂载）；celltype 真源复用 `graphUpstreamCelltype`（权重行点击与 graph 节点点击都已写它）；`highlightPath` 由 `ResultPage` 持有并 toggle（同 gene+homolo+celltype→null、异→切换），镜像 #2 的 `graphUpstream`/`graph-expand-change` 通道；`relation_confidence` 取 GEXF 边 `for="5"`（已对真实样本核验：19 celltype / 30 gene / 53 homolo、179 边全含 for=5）；best-homolo 行点击**只**驱动 graph State3；保留既有图例↔UMAP 高亮、权重↔graph 联动、面板拖拽/折叠、权重拉取、细分功能不回归。

**Ask First:** 若某簇 XML 的边缺 `for="5"`，或节点 `for="0"`(name)/`for="2"`(type) 与样本结构不符，导致 best-homolo 算不出，HALT 询问。

**Never:** 不动后端 / `parse-gene-graph-xml.js`（EvidenceTable 契约，扩展会破坏其 `toEqual` 单测）/ `GeneCelltypeGraph.vue` 内部 State3 逻辑（已实现，仅接线）/ `EvidenceTable.vue` / Table 视图；点 best-homolo 行**不**强制切到 graph 视图（与 #2 一致）；best-homolo 行点击**不**碰 UMAP 高亮、**不**碰 `graphUpstreamCelltype`；不修「切簇双 watcher 重渲染」（deferred 另办）；不引入新依赖；不重构无关代码。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 展开某 celltype | graphUpstreamCelltype=A（权重行或图节点驱动）| best-homolo 表填充 A 的每 gene 最佳同源、按 relation_confidence 降序 | N/A |
| 未展开 | graphUpstreamCelltype=null | best-homolo 区显空态「请先选择细胞类型」、无 highlightPath | N/A |
| 点 best-homolo 某行 | highlightPath=null，点行 (g,h) | emit highlight-path-change(g,h)→父置 highlightPath={gene:g,homolo:h,celltype:A}→graph State3 高亮该路径、该行选中 | N/A |
| 再点同一行 | highlightPath={g,h,A} | 父 toggle→null→graph 回 State2 全展开、行取消选中 | N/A |
| 切换展开的 celltype | graphUpstreamCelltype A→B | best-homolo 重算为 B、highlightPath 清空 | N/A |
| 换簇 | selectedCluster 变化 | graphUpstreamCelltype 既有重置=null→best-homolo 清空、highlightPath 清空 | N/A |
| XML 空/加载中 | geneGraphXml='' | best-homolo=[]，空态不报错 | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/utils/compute-best-homolo.js` (NEW) -- 纯函数：`parseWeightedGraph(xml)`（GEXF→`{nodes,links}`，边带 `relationConfidence`=for5，与共享 parser 分离以免污染 EvidenceTable 契约）+ `computeBestHomolo(graph, celltype)`（镜像旧 `ResultDisplayModal.computeBestHomoloList`）。namespace 用 `getElementsByTagName`。
- `frontend/src/views/ResultPage.vue` -- 单一真源所在；`graphUpstreamCelltype` ref L190、`<FloatingPanel>` L127、`<GeneCelltypeGraph>` L92、`handleGraphExpandChange` L220、切簇重置 L350 是接线锚点。
- `frontend/src/components/result/FloatingPanel.vue` -- 「权重」折叠区 `panel-weights` L103 是新「基因→最佳同源」区的样板；`#2` 的 `weight-row-active` 选中行样式 L709 是新选中行样式样板；`handleWeightRowClick` L370 是行点击纯转发样板。
- `frontend/tests/unit/FloatingPanel-weight-graph-link.test.js`(参考) -- `#2` 既有纯逻辑镜像测试约定。

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/utils/compute-best-homolo.js` -- 新建纯函数 util：`parseWeightedGraph(xml)` + `computeBestHomolo(graph, celltype)`（每 gene 最高 relation_confidence 同源、降序）；空/非法 XML → 空数组兜底 -- best-homolo 数据计算独立可测
- [x] `frontend/src/views/ResultPage.vue` -- 加 `highlightPath` ref + `weightedGraph`/`bestHomoloList` computed；`<FloatingPanel>` 下传 `:best-homolo-list`/`:highlight-path` + 收 `@highlight-path-change`；`<GeneCelltypeGraph>` 接 `:highlight-path`；`handleHighlightPathChange` toggle(celltype 取 `graphUpstreamCelltype.value`)；watch `graphUpstreamCelltype` 清 `highlightPath` -- 接回 State3、复用单一真源
- [x] `frontend/src/components/result/FloatingPanel.vue` -- 新「基因 → 最佳同源」折叠区 + el-table + row-click 纯转发 + 选中行反映 `highlightPath` + 空态 + 选中行样式；新 props/emit -- 还原表 UI 与行点击反馈
- [x] `frontend/tests/unit/compute-best-homolo.test.js` -- 纯逻辑：`parseWeightedGraph`(for=5 提取/缺失兜底)、`computeBestHomolo`(每 gene 取最高、降序、celltype 无匹配→[])、行点击 emit payload `{gene,homolo}`、父级 toggle(同三元组→null/异→切换)、选中行判定(row 匹配 highlightPath) -- 锁住计算与联动关键逻辑

**Acceptance Criteria:**
- Given 已选簇且展开某 celltype（点权重行或 graph 节点），when 查看「基因 → 最佳同源」区，then 列出该 celltype 每个 gene 的最佳同源（relation_confidence 最高那个），按 confidence 降序。
- Given best-homolo 表有行且在 graph 视图，when 点某行，then graph 进入 State3 高亮该 gene→homolo→celltype 路径、其余淡出，该行显选中；when 再点同一行，then 收起回 State2（仅该 celltype 全上游展开）。
- Given 已选某行高亮，when 切换展开的 celltype（点另一权重行 / 图节点），then best-homolo 重算、highlightPath 清空、graph 回 State2。
- Given 点 best-homolo 行，then UMAP 图例高亮与 `graphUpstreamCelltype` 均不变（仅 highlightPath 响应）。
- Given 换簇，then best-homolo 表与 highlightPath 一并清空，无 console 报错。

## Spec Change Log

### Iteration 1 — adversarial review (3 reviewers: blind hunter, edge-case hunter, acceptance auditor)

无 intent_gap / bad_spec → 不触发回环。acceptance auditor 判定 5 AC + 7 I/O 全 PASS、所有冻结边界遵守（未碰后端 / parse-gene-graph-xml.js / GeneCelltypeGraph 内部 / EvidenceTable，未驱动 UMAP、未强制切视图、既有 emit/通道无回归）。1 项 **patch**（已加），其余 reject。

**F1（edge-case hunter 报 CRITICAL）→ reject（已证伪）+ 衍生 1 patch**：真实数据里 gene 与其自身 homolo 同名（`gene_ATCG00490` 与 `homolo_ATCG00490` 的 `for="0"` 都是 `ATCG00490`），故 `computeBestHomolo` 会产出 `{gene:"X", homolo:"X"}`。逐行追查 `GeneCelltypeGraph` State3：路径查找循环受拓扑+命名约束**不产生伪匹配**（只命中正确的 gene→homolo 与 homolo→celltype 两条边），且可视判定 `isHighlightedNode`/`isHighlightedLink` 全部**按 type 门控**，故路径高亮正确。`X→X` 是自同源的正确领域语义；旧 modal 的同一条 computeBestHomoloList→highlightPath→State3 链曾在生产工作，且 GeneCelltypeGraph 逐字未改。→ 非缺陷。但 hunter 正确指出原单测用区分名、从不覆盖这一主流真实场景 → **patch：新增 self-homolo 测试**（gene 名 === best homolo 名 → 断言 `{gene:"X",homolo:"X"}`），锁住该行为。

**reject（噪声 / 设计内 / 已证伪）**：
- **F2 跨 id 同名 homolo 混并 confidence**（homoloMax 按 name 键）→ homolo 名 = id 去前缀，type 内唯一，不会撞；且逐字镜像旧 modal 逻辑，非本次引入。
- **F4 跨视图死点击**（非 graph 视图点 best-homolo 行只改 state、graph 未挂载无即时图变化）→ 冻结边界 `Never: 不强制切换视图` 明确不做；与 #2 已接受的跨视图行为一致；切到 graph 视图 `onMounted→initGraph` 按 highlightPath 正确渲染，状态自洽。作产品提示交用户，非缺陷。
- **排序无次级 tie-break / 名键 vs id 键 / row-class 不含 celltype** → 均 cosmetic 或按构造安全（watch 保证 `highlightPath.celltype` 恒等于当前展开 celltype；best-homolo 行无 celltype 字段）；排序顺序与旧 modal 一致。

KEEP（重新派生时必须保留）：①best-homolo 在 ResultPage 从 `geneGraphXml` 计算（不依赖 graph 实例 / getGraphData，跨视图可用）；②`highlightPath` 由 ResultPage 持有并 toggle（同 gene+homolo+celltype→null）、`watch(graphUpstreamCelltype)→highlightPath=null` 清理；③`handleBestHomoloRowClick` 纯转发 `{gene,homolo}`，celltype 由父级补；④独立 util（不扩展 parse-gene-graph-xml.js）；⑤选中行 CSS 高特异度 + `!important`（沿用 #2 weight-row-active）；⑥单测须含 self-homolo（gene 名===homolo 名）用例。

## Design Notes

**为何在 ResultPage 计算（而非旧版的 graph 实例 `getGraphData()`）**：新布局里 `GeneCelltypeGraph` 只在 graph 视图挂载，UMAP/Table 视图无实例可取数；但 `ResultPage.geneGraphXml` 在所有视图都持有原始 XML。故 best-homolo 改为父级从 XML 算，天然支持跨视图、并与 #2 的单一真源同构。`graphUpstreamCelltype` 由权重行点击与 graph 节点点击共写，best-homolo 表随之自动填充，无论触发来源。

**为何新建 util 而非扩展 parse-gene-graph-xml.js**：后者是 EvidenceTable 契约，其单测 `toEqual({source,target})` 锁死了边形状，加 weight 字段会破坏测试（冻结边界 Never）。新 util 携带 `relationConfidence` 互不干扰。

```js
// compute-best-homolo.js — 每 gene 取到 celltype 的最高 relation_confidence 同源
function computeBestHomolo({ nodes, links }, celltype) {
  const byId = new Map(nodes.map(n => [n.id, n]))
  const homoloMax = new Map()          // homoloName -> 到该 celltype 的最高 confidence
  for (const l of links) {
    const s = byId.get(l.source), t = byId.get(l.target)
    if (s?.type === 'homolo' && t?.type === 'celltype' && (t.name === celltype || t.id === celltype))
      homoloMax.set(s.name, Math.max(homoloMax.get(s.name) ?? -Infinity, l.relationConfidence))
  }
  const best = {}                       // geneName -> {gene, homolo, relationConfidence}
  for (const l of links) {
    const s = byId.get(l.source), t = byId.get(l.target)
    if (s?.type === 'gene' && t?.type === 'homolo' && homoloMax.has(t.name)) {
      const rc = homoloMax.get(t.name)
      if (!best[s.name] || rc > best[s.name].relationConfidence)
        best[s.name] = { gene: s.name, homolo: t.name, relationConfidence: rc }
    }
  }
  return Object.values(best).sort((a, b) => b.relationConfidence - a.relationConfidence)
}
// ResultPage: 与 #2 同构 toggle（同三元组→null、异→切换）
function handleHighlightPathChange({ gene, homolo }) {
  const ct = graphUpstreamCelltype.value
  const p = highlightPath.value
  highlightPath.value = (p && p.gene === gene && p.homolo === homolo && p.celltype === ct)
    ? null : { gene, homolo, celltype: ct }
}
// FloatingPanel: 纯转发，父级 toggle
function handleBestHomoloRowClick(row) { if (row?.gene) emit('highlight-path-change', { gene: row.gene, homolo: row.homolo }) }
```

## Verification

**Commands:**
- `cd frontend && npm run lint` -- expected: 通过
- `cd frontend && npm run test -- --run compute-best-homolo` -- expected: 新单测通过
- `cd frontend && npm run build` -- expected: 构建成功

**Manual checks:**
- graph 视图：点权重表某行展开 celltype → 「基因→最佳同源」区列出每 gene 最佳同源（降序）；点某行 → graph 高亮 gene→homolo→celltype 路径、其余淡出、该行选中；再点收起回全上游；切换 celltype → 表重算且高亮清空；点 best-homolo 行时 UMAP 高亮不变；切簇后表与高亮一并复位、无报错。

## Suggested Review Order

**数据计算（先看这里：best-homolo 怎么从 XML 算出来）**

- 核心算法：对每个 gene 取「到该 celltype 的 relation_confidence 最高」的 homolo，降序。逐字镜像旧 modal
  [`compute-best-homolo.js:79`](../../frontend/src/utils/compute-best-homolo.js#L79)
- GEXF 解析（独立于 parse-gene-graph-xml.js，边带 relationConfidence=for5），namespace 用 getElementsByTagName
  [`compute-best-homolo.js:31`](../../frontend/src/utils/compute-best-homolo.js#L31)

**接线（ResultPage：单一真源 + State3 接回）**

- 父级 toggle handler，镜像 #2 的 handleGraphExpandChange（同 gene+homolo+celltype→null）；celltype 取 graphUpstreamCelltype
  [`ResultPage.vue:258`](../../frontend/src/views/ResultPage.vue#L258)
- 新 highlightPath ref + 两段 computed（weightedGraph→bestHomoloList）+ 清理 watch（切换/收起/换簇都清 highlightPath）
  [`ResultPage.vue:200`](../../frontend/src/views/ResultPage.vue#L200)
- 模板：`:highlight-path` 接回 GeneCelltypeGraph（State3，原本从未接线）
  [`ResultPage.vue:96`](../../frontend/src/views/ResultPage.vue#L96)
- 模板：best-homolo 列表与 highlightPath 下传 FloatingPanel + 收 `@highlight-path-change`
  [`ResultPage.vue:135`](../../frontend/src/views/ResultPage.vue#L135)

**子组件 UI（FloatingPanel：新折叠区 + 行点击）**

- 行点击纯转发 `{gene,homolo}`（不 toggle、不碰 UMAP/graphUpstream），父级 toggle
  [`FloatingPanel.vue:447`](../../frontend/src/components/result/FloatingPanel.vue#L447)
- 新「基因 → 最佳同源」折叠区（默认 open）+ 空态分流 + el-table
  [`FloatingPanel.vue:155`](../../frontend/src/components/result/FloatingPanel.vue#L155)
- 选中行反映 highlightPath（gene+homolo 匹配）+ 高特异度 `:deep` 选中行样式（压过 el-table hover）
  [`FloatingPanel.vue:454`](../../frontend/src/components/result/FloatingPanel.vue#L454)

**测试（最后看）**

- computeBestHomolo：每 gene 取最高、降序、celltype 无匹配→[]、**self-homolo（gene 名===homolo 名）**（review patch）
  [`compute-best-homolo.test.js:79`](../../frontend/tests/unit/compute-best-homolo.test.js#L79)
- 交互镜像：行点击 emit payload / 父级 toggle / 选中行判定
  [`compute-best-homolo.test.js:177`](../../frontend/tests/unit/compute-best-homolo.test.js#L177)
