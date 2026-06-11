---
title: '权重表行点击驱动 graph 展开（恢复权重表↔graph 联动）'
type: 'bugfix'
created: '2026-06-11'
status: 'done' # draft | ready-for-dev | in-progress | in-review | done
baseline_commit: '418f1f8'
context: ['{project-root}/_bmad-output/project-context.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 结果页重构后，旧 `ResultDisplayModal` 里「Cell Type Weight 表行点击 → graph 展开该 celltype 上游」的联动丢失。新布局中权重表在 `FloatingPanel`（`weight-table`），目前是纯展示，点击无任何效果；只有直接点 graph 节点才能展开。用户需要恢复「点权重表行即展开对应 celltype」的交互。

**Approach:** 给 `FloatingPanel` 权重表加行点击，emit 一个新事件携带该行 celltype 名；`ResultPage` 复用已有的 `graphUpstreamCelltype` 单一真源（同一个 ref 也被 graph 节点点击驱动），按既有 toggle 语义设置它驱动 graph 展开。反向地，把 `graphUpstreamCelltype` 作为 prop 下传，让权重表把当前展开的 celltype 行显示为选中态——与「图例↔UMAP 高亮」(`highlight`/`highlight-change`) 完全相同的双向反映模式。权重表点击**只**驱动 graph，不碰 UMAP 高亮。

## Boundaries & Constraints

**Always:** 改动只触及 `FloatingPanel.vue`、`ResultPage.vue` 两个文件加一个新单测；复用 `ResultPage` 既有 `graphUpstreamCelltype` 作为单一真源（graph 节点点击与权重表点击都写它、都反映它）；toggle 语义与 `handleGraphNodeClick` 一致（同 celltype→收起 null，异值→切换）；权重表行点击通过新 prop/emit 与父级通信（镜像 `highlight`/`highlight-change` 模式），不在子组件内自存展开态；保留既有 `highlight-change`/`celltype-click` emit、图例↔UMAP 高亮通道、面板拖拽/折叠、权重拉取、细分功能不回归。

**Ask First:** 若权重表的 celltype 名与 graph celltype 节点名不一致（需要名称映射才能匹配展开），HALT 询问。

**Never:** 权重表点击**不**驱动 UMAP 高亮（已决策：仅展开 graph）；不动后端 / `parse-gene-graph-xml.js` / `GeneCelltypeGraph.vue` 内部逻辑；不修「切簇双 watcher 重渲染」（deferred-work 单列，另行处理）；不强制切换到 graph 视图；不引入新依赖；不重构无关代码。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 点权重表某行 | graphUpstreamCelltype=null，点 ct A | emit graph-expand-change(A)→父级置 graphUpstreamCelltype=A→graph 展开 A 上游、该行显选中 | N/A |
| 再点同一行 | graphUpstreamCelltype=A，点 A | 父级 toggle→null→graph 收起、行取消选中 | N/A |
| 点另一行 | graphUpstreamCelltype=A，点 B | 切到 B（A 收起、B 展开、B 行选中） | N/A |
| graph 节点点击 | 点图中 celltype C | graphUpstreamCelltype=C→权重表中 C 行反映为选中（若在表内） | N/A |
| 权重空/加载中 | weightsData=[] | 无行可点，不报错 | N/A |
| 换簇 | selectedCluster 变化 | graphUpstreamCelltype 既有重置=null→graph 回 State1、权重表无选中行 | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/components/result/FloatingPanel.vue` -- 权重表 `el-table`(L128) 加 `@row-click` 与 `:row-class-name`；新增 prop `graphUpstream`(String,默认 null) + emit `graph-expand-change`；新增 `handleWeightRowClick(row)` emit `row.celltype`（紧邻 `handleLegendClick` L348）；新增选中行 scoped 样式（`:deep` el-table row）。图例/高亮/拖拽/折叠/权重拉取/细分不动。
- `frontend/src/views/ResultPage.vue` -- `<FloatingPanel>`(L127) 绑 `:graph-upstream="graphUpstreamCelltype"` 与 `@graph-expand-change="handleGraphExpandChange"`；新增 `handleGraphExpandChange(celltype)` 按 toggle 写 `graphUpstreamCelltype`（紧邻 `handleGraphNodeClick` L210）。`graphUpstreamCelltype` ref(L188) 与切簇重置(L341) 复用，不改。
- `frontend/tests/unit/GeneCelltypeGraph-graph-interaction.test.js`(参考) -- 既有纯逻辑镜像测试约定。

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/components/result/FloatingPanel.vue` -- ①`defineProps` 加 `graphUpstream:{type:String,default:null}`；②`defineEmits` 加 `'graph-expand-change'`；③权重表 `el-table` 加 `@row-click="handleWeightRowClick"`（el-table row-click 签名 `(row, column, event)`，取 `row.celltype`）与 `:row-class-name` 返回 `'weight-row-active'`（当 `row.celltype === props.graphUpstream`）；④`handleWeightRowClick(row)` → `emit('graph-expand-change', row.celltype)`（不自存状态、不 toggle，由父级 toggle）；⑤加 `:deep(.weight-row-active)` 选中行底色样式 -- 恢复权重表行点击并反映选中态
- [x] `frontend/src/views/ResultPage.vue` -- 模板 `<FloatingPanel>` 加 `:graph-upstream="graphUpstreamCelltype"` 与 `@graph-expand-change="handleGraphExpandChange"`；新增 `handleGraphExpandChange(celltype)`：`graphUpstreamCelltype.value = graphUpstreamCelltype.value === celltype ? null : celltype`（与 `handleGraphNodeClick` 一致 toggle） -- 接回权重表→graph 展开，复用单一真源
- [x] `frontend/tests/unit/FloatingPanel-weight-graph-link.test.js` -- 纯逻辑镜像：toggle 决策（同值→null、异值→切换）、选中行判定（`row.celltype === graphUpstream`）、emit payload 为 `row.celltype` -- 锁住联动关键逻辑

**Acceptance Criteria:**
- Given graph 视图已渲染，when 点权重表某 celltype 行，then graph 展开该 celltype 的上游 homolo/gene（与点图节点等效）。
- Given 已展开某 celltype，when 再点权重表同一行，then 收起回到仅 celltype 的 State1；when 改点另一行，then 展开态切换。
- Given 点图中 celltype 节点触发展开，then 权重表中该 celltype 行显示为选中态（双向反映，若该 celltype 在当前簇权重表内）。
- Given 点权重表行，then UMAP 图例高亮状态不变（仅 graph 响应）。
- Given 切换簇，then graph 展开态与权重表选中态一并清空，无 console 报错。

## Spec Change Log

### Iteration 1 — adversarial review (3 reviewers: blind hunter, edge-case hunter, acceptance auditor)

无 intent_gap / bad_spec → 不触发回环。acceptance auditor 判定 5 AC + 6 I/O 全 PASS（代码审查）；edge-case hunter 用真实数据集证伪了最大风险。1 项 **patch**（已修），其余 reject。

**name-parity（最大不确定项）→ reject（已证伪）**：blind hunter / acceptance auditor 担心权重表 `row.celltype` 与 graph celltype 节点 `name` 可能不一致（"Ask First" 触发条件）。edge-case hunter **实测真实样本全部 13 个簇**：`celltype_weight.zip` CSV 的 celltype 集合与 GEXF `type=celltype` 节点名集合**逐一 1:1 相同**（如 `mesophyll`/`palisade mesophyll`/`phloem`），且 `GeneCelltypeGraph.getVisibleElements` 按 `name===target || id===target` 匹配。→ 名称契约成立，"Ask First" 触发条件（需名称映射）不满足，无需 HALT。

**patch（1 项，已修）**：
1. **选中行高亮被 el-table hover 规则覆盖** — 原 `:deep(.weight-row-active.el-table__row > td)`（特异度 0,2,1）低于 EP 的 `tr:hover>td.el-table__cell`（0,4,2），鼠标悬停在刚点击的那一行时选中底色被 hover 灰覆盖、选中线索消失（AC3 要求该行显示为选中态）。改为 `:deep(.el-table__body tr.weight-row-active > td.el-table__cell)` 提高特异度 + `!important`，并加 `:hover` 时略深的选中底色，保证悬停时仍可见。

**reject（噪声 / 设计内 / 已证伪）**：
- 跨视图点击（UMAP/Table 视图下点权重行只改 state、graph 未挂载无即时图变化）→ 冻结边界 `Never: 不强制切换视图` 明确不做；权重行仍高亮提供反馈、切到 graph 视图 `onMounted→initGraph` 按 `show-all-upstream` 正确渲染，状态自洽无崩溃。作为产品提示交给用户，非缺陷。
- 0.25s 行背景过渡（EP 默认 `enable-row-transition`，标准行为）；pointer-events 依赖 `.el-table` 类（预存、当前有效）；sortable 表头点击不触发 row-click（edge-case hunter 已确认安全）。
- 纯逻辑镜像测试不挂载组件 → 本项目既定测试约定（沿用 `GeneCelltypeGraph-graph-interaction.test.js`）；happy-dom 也无法验证 CSS 特异度/EP 渲染。

KEEP（重新派生时必须保留）：①复用 `ResultPage.graphUpstreamCelltype` 单一真源，graph 节点点击与权重行点击都写它、都反映它（子组件不自存展开态）；②`handleGraphExpandChange` 与 `handleGraphNodeClick` toggle 表达式逐字一致（同值→null、异值→切换）；③`handleWeightRowClick` 纯转发不 toggle（父级 toggle）；④权重行点击只 emit `graph-expand-change`，绝不碰 `highlight-change`（不驱动 UMAP）；⑤选中行 CSS 用高特异度 + `!important` 压过 el-table hover。

## Design Notes

复用 `ResultPage.graphUpstreamCelltype` 作单一真源是关键：graph 节点点击与权重表行点击都写它、都反映它，避免子组件内再存一份展开态导致两个来源不同步。模式完全对齐既有「图例↔UMAP 高亮」——`FloatingPanel` 收 `highlight` prop（外部真源）反映图例选中、点图例 emit `highlight-change`；本次新增的 `graphUpstream` prop / `graph-expand-change` emit 是同构的第二条通道，只是落点是 graph 而非 UMAP。

```js
// FloatingPanel: 不自存状态，纯转发，父级 toggle
function handleWeightRowClick(row) { emit('graph-expand-change', row.celltype) }
const weightRowClass = ({ row }) => row.celltype === props.graphUpstream ? 'weight-row-active' : ''
// ResultPage: 与 handleGraphNodeClick 同 toggle
function handleGraphExpandChange(ct) {
  graphUpstreamCelltype.value = graphUpstreamCelltype.value === ct ? null : ct
}
```

## Verification

**Commands:**
- `cd frontend && npm run lint` -- expected: 通过
- `cd frontend && npm run test -- --run FloatingPanel-weight-graph-link` -- expected: 新单测通过
- `cd frontend && npm run build` -- expected: 构建成功

**Manual checks:**
- 结果页 graph 视图：点权重表某行 → graph 展开该 celltype 上游、该行高亮；再点收起、点别行切换；点图节点 → 权重表对应行高亮；点权重表行时 UMAP 高亮不变；切簇后展开态与行选中一并复位。

## Suggested Review Order

**联动主链路（先看这里理解数据流）**

- 入口：父级 toggle handler，复用 graph 节点点击的同一真源（toggle 表达式逐字一致）
  [`ResultPage.vue:220`](../../frontend/src/views/ResultPage.vue#L220)
- 模板接线：权重表通道下传 `:graph-upstream` + 收 `@graph-expand-change`（镜像既有 `:highlight`/`@highlight-change`）
  [`ResultPage.vue:133`](../../frontend/src/views/ResultPage.vue#L133)
- 单一真源 ref，graph 节点点击与权重行点击共写、共反映；切簇重置同此 ref
  [`ResultPage.vue:190`](../../frontend/src/views/ResultPage.vue#L190)

**子组件出口（权重表 → 父级）**

- 行点击纯转发，不自存状态、不 toggle（父级 toggle）；只 emit `graph-expand-change`，不碰 UMAP 高亮
  [`FloatingPanel.vue:370`](../../frontend/src/components/result/FloatingPanel.vue#L370)
- 选中行反映：`row.celltype === props.graphUpstream`（双向——图节点点击也会点亮该行）
  [`FloatingPanel.vue:377`](../../frontend/src/components/result/FloatingPanel.vue#L377)
- 模板：el-table 加 `@row-click` + `:row-class-name`；新 prop `graphUpstream` + 新 emit
  [`FloatingPanel.vue:135`](../../frontend/src/components/result/FloatingPanel.vue#L135)

**选中行样式（review patch：压过 el-table hover）**

- 高特异度 + `!important`，悬停时选中底色仍可见（修复 hover 覆盖）
  [`FloatingPanel.vue:709`](../../frontend/src/components/result/FloatingPanel.vue#L709)

**测试（最后看）**

- 纯逻辑镜像：行点击 emit payload / 父级 toggle（含图节点 parity）/ 选中行判定（含双向）
  [`FloatingPanel-weight-graph-link.test.js:1`](../../frontend/tests/unit/FloatingPanel-weight-graph-link.test.js#L1)
