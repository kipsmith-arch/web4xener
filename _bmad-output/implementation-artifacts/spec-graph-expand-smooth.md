---
title: 'Graph 展开/收起平滑过渡（消除闪烁·瞬移·延迟）'
type: 'bugfix'
created: '2026-06-11'
status: 'done' # draft | ready-for-dev | in-progress | in-review | done
baseline_commit: 'aeff3c3'
context: ['{project-root}/_bmad-output/project-context.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 接回点击展开后（spec-graph-node-click-and-layout），点 celltype 节点切换展开态体验很差：①明显**闪一下**——`watch(showAllUpstream)`→`initGraph` 把节点重新 parse 成全新对象（无 x/y），`.join('circle')` 未设初始 `cx/cy`，首帧所有节点在 (0,0) 再跳到位；②**位置瞬移**——`simulation.on('end')→zoomToFit()` 在每次展开后做 500ms 缩放过渡；③**等一会才更新**——仿真从默认 alpha=1 整个重排，几秒才稳定（且 zoomToFit 要等稳定才触发）。

**Approach:** 让展开/收起成为**轻量更新**而非全量重排：重渲染前按 id 快照现有节点位置，重 parse 后回填到同 id 的新节点（新节点 seed 在中心），并在 `.join` 时即用 `d.x/d.y` 画初始位置（消除 (0,0) 闪烁）；展开重启用**低 alpha** 轻量收敛（已有节点几乎不动、仅新节点渐入）；展开/收起**不触发 zoomToFit**（消除瞬移）。`props.data` 变化（换簇/任务）仍走全量重建 + 初次 fit，保留默认布局收拢行为。

## Boundaries & Constraints

**Always:** 改动只触及 `GeneCelltypeGraph.vue`（加一个新单测）；区分两类重渲染——`data` 变化=全量重建+初始 fit；`showAllUpstream`/`highlightPath` 变化=保留位置+低 alpha+不 fit；保留既有 node-click(含 type) emit、forces（含向心引力/distanceMax）、drag、zoom、tooltip、resize、`downloadSvg`、State1/2/3、**初次加载/换簇的 fit-on-settle 行为**不回归。

**Ask First:** 若需改 ResultPage 接线或新增依赖。

**Never:** 不动 ResultPage（接线已正确，本次纯平滑）；不动后端 / `parse-gene-graph-xml.js`；不删 State3；不引入新依赖；不重构无关代码。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 点 celltype 展开 | showAllUpstream 由 null→celltype | 已有节点位置不变、新 homolo/gene 从中心渐入、低 alpha 收敛、**不重新 fit** | N/A |
| 再点收起 | showAllUpstream→null | 保留剩余 celltype 位置、低 alpha、不 fit、不闪 | N/A |
| 路径高亮变化 | highlightPath 变化 | 同展开：保留位置、不 fit | N/A |
| 换簇 / 换任务 | props.data 变化 | 全量重建 + 一次 fit（默认收拢不回归） | 空/解析失败→空态不崩 |
| 初次加载 | onMounted | 全量构建 + 一次 fit-on-settle | N/A |
| resize | ResizeObserver | zoomToFit 按既有行为触发 | N/A |
| 首帧绘制 | 任意重渲染 | 节点首帧即在正确位置（非 (0,0)），无空白闪 | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/components/GeneCelltypeGraph.vue` -- 唯一改动文件。`initGraph`(L213) 加 `{preserve, fit}` 选项：位置快照/回填、`.join` 初始 cx/cy、低 alpha、fit 门控；三个 watch(L632/645/658) 按类型传选项；`simulation.on('end')`(L366) 仅 `fit` 时注册。parse(L83)/forces(L284)/zoom/drag/tooltip/resize 不动逻辑。

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/components/GeneCelltypeGraph.vue` -- ①`initGraph(opts={})` 取 `preserve`/`fit`；②`preserve` 时：重 parse 前 `const prev = new Map(nodes.map(n=>[n.id,{x:n.x,y:n.y}]))`，parse 后 `nodes.forEach(n=>{const p=prev.get(n.id); n.x=p?p.x:cx; n.y=p?p.y:cy})`（cx/cy 提前到 parse 后计算）；③`.join('circle')`/`text` 增 `.attr('cx',d=>d.x).attr('cy',d=>d.y)`（及 text x/y）消除首帧 (0,0)；④`preserve` 时仿真低 alpha（如 `simulation.alpha(0.3)`），否则默认；⑤`simulation.on('end')` 仅当 `fit` 为真时注册（保留 hasFitted 一次性守卫）；⑥`watch(data)`→`initGraph()`（preserve:false,fit:true）；`watch(showAllUpstream)`/`watch(highlightPath)`→`initGraph({preserve:true,fit:false})` -- 展开/收起变轻量更新，消除闪烁/瞬移/延迟
- [x] `frontend/tests/unit/GeneCelltypeGraph-expand-smooth.test.js` -- 纯逻辑镜像：位置 merge（同 id 回填、新 id seed 中心）、重渲染选项语义（data→{preserve:false,fit:true}、expand→{preserve:true,fit:false}）-- 锁住平滑关键逻辑

**Acceptance Criteria:**
- Given graph 已渲染某布局，when 点 celltype 展开或收起，then 已存在节点位置保持（不重排、不瞬移），仅新节点渐入，视图不重新 fit。
- Given 任意重渲染，when 首帧绘制，then 节点即在正确位置，无 (0,0) 空白闪烁。
- Given 展开重启，then 仿真以低 alpha 轻量收敛，不从 alpha=1 炸开。
- Given props.data 变化（换簇/任务），then 仍全量重建 + 初始 fit，默认布局收拢与初次 fit 行为不回归。
- Given resize，then zoomToFit 仍按既有行为触发，无报错。

## Spec Change Log

### Iteration 1 — adversarial review (3 reviewers: blind hunter, edge-case hunter, acceptance auditor)

无 intent_gap / bad_spec → 不触发回环。acceptance auditor 判定 5 AC + 7 I/O 全 PASS（视觉无闪/无跳为运行时行为，自动化不可验，代码逻辑成立）；edge-case hunter 用 d3-force 源码确认位置快照/回填顺序、构造期同步 seed、`alpha(0.3)` 时序、'end' handler 生命周期均 sound，先验保 prior-spec 不回归。以下 2 项 **patch**（已直接修复）：

1. **位置快照 y 轴过滤缺失** — `snapshotPositions` 只 `Number.isFinite(n.x)`，y 非有限时会回填坏 y。改为 `Number.isFinite(n.x) && Number.isFinite(n.y)`（单测同步加用例）。
2. **forceCenter 刚性重心化在收起时平移整图** — `forceCenter`（strength 默认 1，非 alpha 阻尼）每 tick 把可见集质心拉到中心；收起时可见集缩小→质心变→整组 celltype 平移（可见跳动），违背"位置保持"。`preserve` 时 `simulation.force('center', null)`，仅靠 alpha 阻尼的 forceX/Y(0.05) 防漂移、不刚性平移。

**defer**（1 项，记入 deferred-work）：切簇时双 watcher 触发、`preserve` 折叠渲染跑在旧数据上被异步 data 渲染覆盖。双重渲染预存（非本次引入），修复点在 ResultPage 排序（本 spec 冻结边界外），宜与 #2 一并处理。

**reject**：新节点 seed 在正中心→coincident "爆炸"（d3 forceManyBody 对重合节点 jiggle，低 alpha 下即"从中心渐入"，正是所需；edge-case hunter 有源码亦未报）；alpha 时序竞态（确认 benign）；首帧 (0,0)（forceSimulation 构造期同步 seed，join 在其后，d.x 必有限）；link 跨次脏引用（每次重 parse 全新对象）。

边界说明：`deferred-work.md` 改动为 step-01 多目标拆分的工作流既定动作（登记 #2/#3 延后目标），非实现代码改动，不计边界违反。

KEEP（重新派生时必须保留）：①`preserve` 时 `force('center', null)` + `alpha(0.3)`；②快照 x&y 双 finite 过滤（load-bearing：剔除从未仿真的节点）；③重 parse 仍生成全新 node/link 对象，仅按 id 回填位置；④`.join` 即设 cx/cy/x/y（消除首帧 (0,0)）；⑤fit 仅 data/初次触发（`if (fit)` 门控 'end' handler）。

### Iteration 2 — post-ship defect (user feedback: 点击后整图瞬移到下方、拖动瞬移回来)

延迟已消除，但仍瞬移。根因与 Iteration 1 不同：`initGraph` 的 `selectAll('*').remove()` 销毁旧 `<g>`（连同其 zoom transform），而 `svg.call(zoomBehavior)` 会**保留** `svg.__zoom`（`zoomToFit` 经 `zoomBehavior.transform` 设过的变换）；新 `g = svg.append('g')` 却是 identity → 图按原始坐标渲染（瞬移到下方），首次 pan 时 d3.zoom 把 `__zoom` 应用到新 `g` → 瞬移回来。**fix**（已修，+4 行）：`g = svg.append('g')` 后立即 `g.attr('transform', d3.zoomTransform(svg.node()))`，使重建的 `<g>` 与 `svg.__zoom` 一致。`d3.zoomTransform` 已由 `import * as d3` 提供，构建/lint/28 单测全绿。属 #1「消除瞬移」目标的遗漏分支，非新目标。KEEP：重建 `<g>` 后必须回填 `d3.zoomTransform(svg.node())`。

## Design Notes

关键：重渲染时**重 parse 仍生成全新 node/link 对象**（避免 d3.forceLink 把 link.source/target 从 id 改写成 node 引用后跨次复用的脏引用问题），只把**位置**按 id 从快照回填到新节点 —— 既保留位置又规避 d3 原地变异陷阱。

```js
function initGraph({ preserve = false, fit = true } = {}) {
  const prev = preserve ? new Map(nodes.map(n => [n.id, { x: n.x, y: n.y }])) : null
  // ... parse → nodes/links 全新；算 cx/cy ...
  if (prev) nodes.forEach(n => { const p = prev.get(n.id); n.x = p ? p.x : cx; n.y = p ? p.y : cy })
  // node.join 增 .attr('cx', d => d.x).attr('cy', d => d.y)（首帧即到位）
  // simulation = d3.forceSimulation(...)...; if (preserve) simulation.alpha(0.3)
  if (fit) simulation.on('end', () => { if (hasFitted) return; hasFitted = true; zoomToFit() })
}
```

## Verification

**Commands:**
- `cd frontend && npm run lint` -- expected: 通过
- `cd frontend && npm run test -- --run GeneCelltypeGraph` -- expected: 新旧单测通过
- `cd frontend && npm run build` -- expected: 构建成功

**Manual checks:**
- 结果页 graph：点 celltype 展开——已有节点不跳、新 homolo/gene 平滑渐入、视图不缩放瞬移、无空白闪、无明显等待；再点收起同样平滑；换簇仍全量重排并 fit 入框。

## Suggested Review Order

**核心机制：轻量更新（先看签名理解两条路径）**

- 入口：`initGraph({preserve, fit})` 双路径 —— data/初次=全量+fit，展开/收起=保留+不 fit
  [`GeneCelltypeGraph.vue:221`](../../frontend/src/components/GeneCelltypeGraph.vue#L221)
- 触发分流：showAllUpstream/highlightPath watch 传 `{preserve:true, fit:false}`（data watch 保持默认）
  [`GeneCelltypeGraph.vue:688`](../../frontend/src/components/GeneCelltypeGraph.vue#L688)

**位置保留（消除瞬移/重排）**

- 重 parse 前按 id 快照位置（x&y 双 finite 过滤，剔除从未仿真的节点）
  [`GeneCelltypeGraph.vue:227`](../../frontend/src/components/GeneCelltypeGraph.vue#L227)
- 回填到同 id 新节点、其余 seed 中心；须在 forceSimulation 之前
  [`GeneCelltypeGraph.vue:300`](../../frontend/src/components/GeneCelltypeGraph.vue#L300)
- preserve 时丢弃刚性 forceCenter（否则收起会平移整图）+ 低 alpha 轻量收敛【review patch】
  [`GeneCelltypeGraph.vue:330`](../../frontend/src/components/GeneCelltypeGraph.vue#L330)

**消除首帧闪 / 瞬移**

- `.join` 即用 d.x/d.y 画初始位置（消除首帧 (0,0)）
  [`GeneCelltypeGraph.vue:352`](../../frontend/src/components/GeneCelltypeGraph.vue#L352)
- fit-on-settle 仅 `fit` 为真时注册（展开不重新缩放，消除瞬移）
  [`GeneCelltypeGraph.vue:400`](../../frontend/src/components/GeneCelltypeGraph.vue#L400)

**测试（最后看）**

- 纯逻辑镜像：位置快照(x&y finite)/回填(同 id 留、新 seed 中心)/force 策略(preserve 丢 center+低 alpha)/重渲染选项
  [`GeneCelltypeGraph-expand-smooth.test.js:1`](../../frontend/tests/unit/GeneCelltypeGraph-expand-smooth.test.js#L1)
