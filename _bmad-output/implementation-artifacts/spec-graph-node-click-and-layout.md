---
title: 'Graph 视图节点点击展开与默认布局收拢'
type: 'bugfix'
created: '2026-06-11'
status: 'done' # draft | ready-for-dev | in-progress | in-review | done
baseline_commit: '2e7e516'
context: ['{project-root}/_bmad-output/project-context.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 结果页 graph 视图交互回归：①点击 celltype 节点不再展开其上游 homolo/gene、也不高亮——`GeneCelltypeGraph` 在 `ResultPage.vue` 里只绑了 `:data`，组件内已有的三态展开/高亮机制（`getVisibleElements` State1→2、`isHighlightedNode`、`node-click` emit）完全没被父级接线（旧宿主 `ResultDisplayModal.vue` 在结果页重构时被移除，接线随之丢失）；②默认状态下无连接的 celltype 节点被强斥力甩到边缘，`forceCenter` 用的是 prop 默认尺寸(600/400)而非容器实际尺寸，且 State1 无定位引力、初始布局后从不 `zoomToFit`。

**Approach:** 在 `ResultPage` 接回 `@node-click` + `:show-all-upstream`，点击 celltype 节点切换其展开态（再点收起、点别的切换）；`node-click` emit 补 `type` 以便父级只对 celltype 响应。布局上：`forceCenter` 改用容器实际尺寸、常驻加一组弱 `forceX/forceY` 向心引力收拢离散节点、给 `forceManyBody` 设 `distanceMax` 限制斥力作用域，并在仿真稳定后 `zoomToFit` 让全图入框。

## Boundaries & Constraints

**Always:** 改动只触及 `GeneCelltypeGraph.vue`、`ResultPage.vue` 两个文件加一个新单测；`node-click` emit 保持向后兼容（只新增 `type` 字段，不删既有 `id/name/weight`）；组件在父级不绑 `show-all-upstream` 时仍默认 State1（LabDashboard 等其它用法不回归）；保留既有 drag、zoom、tooltip、resize、`downloadSvg`、State3 `highlightPath` 机制不回归。

**Ask First:** 若发现需改后端 GEXF XML 结构 / 接口，或需引入新依赖。

**Never:** 不动后端；不动 `parse-gene-graph-xml.js`（那是 EvidenceTable 的解析器，另一关注点，且用户当前能看到 celltype 节点说明解析正常）；不删 State3 `highlightPath` 机制；不引入新依赖（d3 已够用）；不重构无关代码。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 默认渲染 | 进入 graph 视图，无选中 | 仅 celltype 节点+其互连；离散节点向中心收拢、全图入框，不甩到边缘 | 空/解析失败→沿用既有空态，不崩 |
| 点击 celltype 节点 | State1 下点某 celltype | 展开其上游 homolo+gene，该 celltype 高亮（半径×1.3、深描边） | N/A |
| 再点同一 celltype | 已展开项被再点 | 收起，回到仅 celltype 的 State1 | N/A |
| 点击另一 celltype | 已展开 A，点 B | 展开态切到 B（A 收起） | N/A |
| 点击 gene/homolo 节点 | State2 下点非 celltype 节点 | 展开态不变（父级按 type 忽略），无报错 | N/A |
| 切换簇 | selectedCluster 变化 | graph 展开态清空、回 State1，与重新进入一致 | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/components/GeneCelltypeGraph.vue` -- 图组件。`handleClick`(L563) emit 补 `type`；`initGraph` 力学配置(L271-285)改容器尺寸居中+常驻向心引力+限制斥力作用域；仿真稳定后 `zoomToFit`(L683)。三态 `getVisibleElements`(L346)/`isHighlightedNode`(L487) 已就绪，无需改逻辑。
- `frontend/src/views/ResultPage.vue` -- 父级。`<GeneCelltypeGraph>`(L92) 只绑了 `:data`，需补 `:show-all-upstream` 与 `@node-click`；新增 `graphUpstreamCelltype` ref + 切换 handler；簇变更处(L295/L328 附近)一并重置该 ref。
- `frontend/src/components/ResultDisplayModal.vue`(git 历史 9428cd9) -- 仅参考旧接线语义，不改动（文件或已不在）。

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/components/GeneCelltypeGraph.vue` -- ①`handleClick` 的 emit payload 补 `type: d.type`（保留 id/name/weight）；②`initGraph` 力学：`forceCenter` 改用容器实际尺寸 `cx/cy`，常驻追加弱 `forceX(cx)/forceY(cy)`（如 strength≈0.05）收拢离散节点，`forceManyBody` 追加 `distanceMax` 限制斥力作用域；③在仿真稳定后（如 `simulation.on('end')` 或固定 tick 数后）调一次 `zoomToFit()` 使全图入框 -- 修复点击无 type + 默认布局甩散
- [x] `frontend/src/views/ResultPage.vue` -- 新增 `graphUpstreamCelltype` ref；模板 `<GeneCelltypeGraph>` 绑 `:show-all-upstream="graphUpstreamCelltype"` 与 `@node-click`；handler：`type==='celltype'` 时按 name 切换该 ref（同值→null 收起，异值→切换），非 celltype 忽略；簇变更/清空处重置 `graphUpstreamCelltype=null` -- 接回点击展开/高亮联动
- [x] `frontend/tests/unit/GeneCelltypeGraph-graph-interaction.test.js` -- 纯逻辑镜像单测（沿用 story14_6 / umap-interaction-polish 约定）：celltype 点击切换决策（同值→null、异值→切换、gene/homolo→不变）、force 配置常量、State1 仅 celltype 过滤 -- 锁住交互与布局关键逻辑

**Acceptance Criteria:**
- Given 进入 graph 视图默认态，when 渲染完成，then celltype 节点（含无连接者）向中心收拢并全图入框，不被甩到边缘。
- Given graph 视图，when 点击某 celltype 节点，then 其上游 homolo+gene 展开且该 celltype 被高亮强调。
- Given 已展开某 celltype，when 再次点击它，then 收起回到仅 celltype 的默认态；when 改点另一 celltype，then 展开态切换到新节点。
- Given gene 或 homolo 节点，when 点击，then 展开态不变且无 console 报错。
- Given 切换簇后重新进入 graph，then 展开态已清空、回到默认态。

## Spec Change Log

### Iteration 1 — adversarial review (3 reviewers: blind hunter, edge-case hunter, acceptance auditor)

无 intent_gap / bad_spec / patch → 不触发回环。acceptance auditor 判定 5 条 AC + 6 行 I/O 矩阵全部 PASS（视觉"入框/收拢"为 d3-force 运行时行为，自动化不可验，靠 manual checks）；edge-case hunter 用真实后端 GEXF + d3-force 源码验证核心交互对生产数据 sound（celltype `id==name` 且簇内唯一；`simulation.stop()` 确实取消排队的 `end`，无 stale-closure 重 fit）。

**defer**（1 项，记入 deferred-work）：首帧零尺寸容器 → 图永久空白（ResizeObserver 不重跑 initGraph）。预存问题，触发窄。

**reject**（噪声 / 误解 / 已被有上下文的 reviewer 推翻）：
- `zoomToFit` 除零 — L726 `if (width===0||height===0) return` 守卫早于除法；`fullWidth=viewWidth||props.width≥600>0`。守卫已存在，blind hunter 自标 NEEDS-CONTEXT。
- resize 后 `viewWidth/viewHeight` 失效 — 误解坐标空间：viewBox 在 L249 同样冻结为 init 尺寸，`zoomToFit` 在 viewBox/user-space（`getBBox`）工作，viewWidth/Height 恒等于 viewBox 维度 → fit 自洽；本改动比旧 `props.width/height`（与 viewBox 不符）严格更正确。SVG 靠 `width/height=100%` 响应式缩放。
- 早期拖拽劫持一次性 fit — 仅无上下文 reviewer 提出；最坏情况 fit 在拖拽后触发，仍是正确全图 fit，无破坏态。
- `node.type` 静默 no-op — auditor 验证 `parseXmlToGraph`(L122/126/161) 为每个节点真实填充 `type`，守卫可靠。
- centerNode 未找到静默回退 / `node-click.id=d.name` / State1 引力改变默认观感 — id==name 生产唯一（edge-case 验证）；`id=d.name` 预存且父级不读、惰性无害；forceX/Y 向心是本次**预期特性**。

KEEP（重新派生时必须保留）：①force 居中/zoomToFit 统一用 `viewWidth/viewHeight`（容器实际尺寸，与 viewBox 同坐标空间），不用 `props.width/height`；②`zoomToFit` 的 `width===0||height===0` 空 bounds 守卫；③`hasFitted` 每次 initGraph 新建的一次性 fit 守卫（区分初始 settle 与 drag-end 冷却）；④`node-click` emit 补 `type` 且保留 id/name/weight；⑤父级 `handleGraphNodeClick` 的 `type!=='celltype'` 早退 + 同名 toggle；⑥簇变更 watcher 同步重置 `graphUpstreamCelltype=null`。

## Design Notes

旧宿主 `ResultDisplayModal` 里 `handleGraphNodeClick` 其实是空壳——展开由「左侧 celltype 表格行点击」(`handleCelltypeRowClick → showAllUpstreamCelltype`) 驱动。新结果页 graph 是独立视图、没有那张表，故本次把「行点击」语义映射到「celltype 节点点击」上，复用组件既有的 `show-all-upstream` 通道（按 name 匹配，组件内 L280/L370/L497 均同时认 id 与 name）。

布局收拢（离散节点不再甩散）伪代码：
```js
const cx = containerWidth / 2, cy = containerHeight / 2
simulation
  .force('center', d3.forceCenter(cx, cy))
  .force('charge', d3.forceManyBody().strength(-300).distanceMax(280)) // 限作用域
  .force('x', d3.forceX(cx).strength(0.05))  // 常驻向心，收拢无连接节点
  .force('y', d3.forceY(cy).strength(0.05))
simulation.on('end', () => zoomToFit())      // 稳定后入框
```
`forceCenter` 只平移质心、不阻止离散簇互相飘远，故必须配 `forceX/Y` 定位引力。

## Verification

**Commands:**
- `cd frontend && npm run lint` -- expected: 通过（或仅自动修复项）
- `cd frontend && npm run test -- --run GeneCelltypeGraph` -- expected: 新单测通过
- `cd frontend && npm run build` -- expected: 构建成功

**Manual checks:**
- 结果页 graph 视图：默认无连接节点居中收拢、全图入框；点 celltype 节点展开上游 homolo/gene 且高亮；再点收起、点别的切换；点 gene/homolo 无变化无报错；切簇后回 graph 已复位。

## Suggested Review Order

**点击展开联动（先看这里理解整体数据流）**

- 入口：父级点击 handler，按 type 只对 celltype 响应、同名 toggle 收起
  [`ResultPage.vue:210`](../../frontend/src/views/ResultPage.vue#L210)
- 模板接线：补回 `:show-all-upstream` + `@node-click`（此前只绑了 `:data`，是回归根因）
  [`ResultPage.vue:95`](../../frontend/src/views/ResultPage.vue#L95)
- 单一真源 ref，驱动组件既有的三态展开通道
  [`ResultPage.vue:188`](../../frontend/src/views/ResultPage.vue#L188)
- 组件出口：emit 补 `type`，使父级能区分 celltype/gene/homolo
  [`GeneCelltypeGraph.vue:594`](../../frontend/src/components/GeneCelltypeGraph.vue#L594)
- 簇变更同步重置展开态（防旧簇 celltype 泄漏到新簇）
  [`ResultPage.vue:341`](../../frontend/src/views/ResultPage.vue#L341)

**默认布局收拢（离散节点不再甩散）**

- 记录容器实际尺寸到 `viewWidth/viewHeight`（与 viewBox 同坐标空间，取代 600/400 prop 默认）
  [`GeneCelltypeGraph.vue:243`](../../frontend/src/components/GeneCelltypeGraph.vue#L243)
- 力学核心：居中用真实 `cx/cy` + 常驻弱 forceX/Y 向心引力
  [`GeneCelltypeGraph.vue:284`](../../frontend/src/components/GeneCelltypeGraph.vue#L284)
- `distanceMax` 限制斥力作用域，避免把无连接节点推到边缘
  [`GeneCelltypeGraph.vue:288`](../../frontend/src/components/GeneCelltypeGraph.vue#L288)
- 仿真稳定后一次性 `zoomToFit`（`hasFitted` 守卫区分初始 settle 与 drag-end 冷却）
  [`GeneCelltypeGraph.vue:366`](../../frontend/src/components/GeneCelltypeGraph.vue#L366)
- `zoomToFit` 改用 viewBox 尺寸；保留 `width/height===0` 空 bounds 守卫
  [`GeneCelltypeGraph.vue:719`](../../frontend/src/components/GeneCelltypeGraph.vue#L719)

**测试（最后看）**

- 纯逻辑镜像单测（沿用 umap-interaction-polish 约定）：toggle 决策 / emit 形状 / force 常量 / State1 过滤
  [`GeneCelltypeGraph-graph-interaction.test.js:1`](../../frontend/tests/unit/GeneCelltypeGraph-graph-interaction.test.js#L1)
