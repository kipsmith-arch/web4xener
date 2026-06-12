---
title: 'Table 交互打磨 + 节点展示统一为公共模块'
type: 'feature'
created: '2026-06-12'
status: 'done'
baseline_commit: '01d561a'
context: ['{project-root}/_bmad-output/project-context.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 继「Table 视图接入共享交互模型」(01d561a) 后，用户手动验收提出多轮打磨：① Table 静态全展开、无法滚动、选中后相关节点散落看不到；② homolo 节点点击无反应；③ 节点无悬浮信息（graph 有）；④ 不能拖动调整；⑤ 重排不顾连边导致连线乱；⑥ graph 与 table 的节点属性展示风格不一致，要求统一并抽公共模块。

**Approach（用户逐项确认）:**
- **始终展开 + 可滚动**：SVG 高度=真实内容高度（不再压成视口），容器 `overflow:auto` 出竖滚动条；选中态 = 聚拢(把高亮节点重排到列中间) + 居中(自动滚到视口中央) + 淡出其余，**不增减行**。
- **homolo 点击**：高亮两头邻域（上游 gene + 下游 celltype），表本地、不写共享态、不影响 graph；与 gene 点击同机制（本地 `selectedNode={type,label}`）。
- **拖动 = 列内纵向插入式重排**：上下拖节点改列内行序、其余让位、松手吸附；**水平锁死在本列**；轻点(<4px)仍触发高亮；重排只改当前显示位置，下次自动布局(切焦点/换簇/resize)复位。
- **连边感知重排**：`orderColumnsByBarycenter` 重心排序（homolo 按相连 gene 行号、celltype 按相连 homolo 行号，来回扫）减少交叉。
- **统一节点展示 + 公共模块**：新建 `node-display.js`（颜色/类型名/半径/tooltip 格式化/tooltip 控制器），graph 与 table 都接入；tooltip 统一格式(名称/类型/权重[有则显]/相连)；table 标签改为圈下方全名(去截断)；半径经 `getNodeRadius`(有 weight 按权重、无则固定)。

## Boundaries & Constraints

**Always:** 改动只限 `node-display.js`(新)、`EvidenceTable.vue`、`GeneCelltypeGraph.vue`、`compute-table-highlight.js` 及其单测；celltype 真源仍复用 `graphUpstreamCelltype`、路径复用 `highlightPath`；节点匹配 type+label 双门控(防自同源同名)；tooltip 文本注入 innerHTML 前 HTML 转义；graph 的 `getNodeRadius` 对其数据输出不变(clamp(weight*30,5,20))；保留 graph State1/2/3、node-click/node-hover emit、Table 的 celltype-click emit + filterCluster 门控。

**Ask First:** 若要改 graph 的半径/标签布局本身(非仅取自公共模块)，或让拖动跨列改 type，HALT 询问。

**Never:** 不动后端 / `parse-gene-graph-xml.js` / `FloatingPanel.vue` / `ResultPage.vue` / 权重表 / 最佳同源表 / UMAP；拖动/基因点击不 emit、不写共享态、不影响 graph；不强制切视图；不引入新依赖。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected | Error |
|---|---|---|---|
| 无选中 | 三态皆空 | 全节点均匀分布、正常不透明度、可上下滚动 | N/A |
| 点 celltype | filterCluster 已设 | emit celltype-click→父 toggle graphUpstream→表/graph 同步反映 | N/A |
| 点 gene | — | selectedNode={gene}→下游扇形聚拢居中淡出；不碰共享态 | N/A |
| 点 homolo | — | selectedNode={homolo}→上游 gene+下游 celltype 两头聚拢居中淡出 | N/A |
| 反映 highlightPath | 最佳同源行设 | 仅单路径聚拢居中 | N/A |
| 纵向拖动 | 拖某节点 | 仅列内上下移、其余让位、松手吸附；水平不变；连边跟随 | N/A |
| 轻点(<4px) | mousedown→up 无位移 | 不算拖动 → 触发高亮 toggle | N/A |
| 重排基线 | 任意态 | barycenter 列内排序 → 连线交叉减少 | 孤立节点用原行号兜底，不抛 |
| 悬停节点 | 任意 | 弹统一 tooltip(名称/类型/权重[graph有]/相连)，跟随鼠标 | 名称特殊字符转义 |
| 卸载 | 组件 unmount | tooltip div 移除，无泄漏 | N/A |
| 换簇/换任务 | data 变 | selectedNode 清空、重排复位 | 空/非法数据→空集不报错 |

</frozen-after-approval>

## Code Map

- `frontend/src/utils/node-display.js` (NEW) -- 公共：`NODE_COLORS`/`getNodeColor(type,fallback)`、`TYPE_LABEL`、`getNodeRadius(node,{fixed})`、`nodeTooltipHtml({label,name,type,weight,related})`(HTML 转义)、`createNodeTooltip()` 控制器(show/move/hide/remove)。
- `frontend/src/utils/compute-table-highlight.js` -- 加 `fanFromHomolo`(两头)、`computeTableHighlight` 按 `selectedNode.type` 分派、`nextSelectedNode` toggle、`orderColumnForFocus`(聚拢)、`orderColumnsByBarycenter`(减交叉)。
- `frontend/src/components/result/EvidenceTable.vue` -- 内容高度 SVG(可滚)、`positionNodes`(barycenter+聚拢居中)、`applyFocus`(动画+淡出+居中滚动)、纵向插入式重排 drag、标签下移全名、接 node-display(颜色/半径/tooltip)。
- `frontend/src/components/GeneCelltypeGraph.vue` -- 删本地 NODE_COLORS/getNodeColor/getNodeRadius/showTooltip/hideTooltip/tooltip，改用 node-display；tooltip 统一格式(仍含权重)+ mousemove 跟随；半径/颜色/标签行为不变。
- 测试：`node-display.test.js`(新)、`compute-table-highlight.test.js`(扩)。

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/utils/node-display.js` + 单测 -- 公共颜色/类型/半径/tooltip(转义)/控制器
- [x] `frontend/src/utils/compute-table-highlight.js` + 单测 -- fanFromHomolo / selectedNode 分派 / barycenter / orderColumnForFocus
- [x] `frontend/src/components/result/EvidenceTable.vue` -- 可滚/聚拢居中淡出/纵向重排/标签下移/接公共模块
- [x] `frontend/src/components/GeneCelltypeGraph.vue` -- 接公共模块、tooltip 统一

**Acceptance Criteria:**
- Given Table 视图无选中，then 全节点显示、可上下滚动、无淡出。
- Given 点 gene/homolo/celltype 或最佳同源行，then 相关子图聚拢到视口中央、其余淡出，且 celltype 与 graph 双向联动。
- Given 纵向拖动某节点，then 仅在本列上下重排(水平不变)、其余让位、松手吸附、连边跟随；轻点仍高亮；切焦点后复位。
- Given 悬停 graph 或 table 任意节点，then 弹**同款格式** tooltip(graph 多权重行)，跟随鼠标，移开消失，卸载无泄漏。
- Given graph 视图，then 节点半径/颜色/标签无回归(State1/2/3、emit 不变)。

## Spec Change Log

### Iteration 1 — adversarial review (blind / edge-case / acceptance)
acceptance auditor：所有 approach 项 PASS、无边界违反、无偏离。1 项 **patch**，余 reject。
- **patch**：`nodeTooltipHtml` 原始插值 innerHTML → 加 `escapeHtml`(名称/相连/类型)，防特殊字符破版/注入(table tooltip 为新增、可达)；加转义单测。
- **reject — story14_7 d3.drag mock 不支持链式 `.on()`(HIGH)**：证伪。happy-dom 容器零尺寸 → `render()` 在 `rect.width===0` 处提前返回 → `nodeDrag()` 根本不被调用；生产用真实 d3(链式正常)。全量 795 测试通过为证。
- **reject — drag end 与 tick 的 targetIdx 分歧致重叠(MAJOR)**：证伪。end 复用上一 tick 的 `d.y` 且公式相同 → targetIdx 必然相同 → 吸附到已预留的同一槽位，无重叠。
- **reject — resize 后 `lastContentHeight` 过期(MAJOR)**：证伪。节点位置与 `lastContentHeight` 恒来自同一次布局；debounce 窗口内二者一致。
- **reject — 标签横向溢出窄视口(LOW)**：用户既定「全名、不截断、与 graph 统一」的接受取舍；tooltip 亦显全名。
- **reject — graph related 按 name 匹配自同源可能多含(LOW)**：graph 既有行为，非本次引入，且为信息性 tooltip。

KEEP（重派生须保留）：①公共模块 `node-display.js` 单一来源(颜色/类型/半径/tooltip)，tooltip 转义；②`getNodeRadius` 有 weight 按权重、无则 fixed —— graph 输出不变；③拖动=列内纵向插入式重排，X 锁列、<4px 视为点击、重排不写回 barycenter(下次布局复位)；④selectedNode 分派(gene 下游/homolo 两头)、type+label 双门控；⑤始终展开+可滚动+聚拢居中淡出、不增减行；⑥两组件 tooltip/颜色/半径统一经公共模块、组件 unmount remove tooltip。

## Verification

**Commands:**
- `cd frontend && npm run lint` -- 通过
- `npm run test -- --run node-display compute-table-highlight` -- 新/扩单测通过
- `npm run test -- --run EvidenceTable ResultPage GeneCelltypeGraph` -- 既有组件测试不回归
- `npm run build` -- 成功

**Manual checks:** Table 纵向拖动重排(水平锁)、轻点仍高亮、切焦点复位；选中聚拢居中淡出、始终可滚动；标签圈下全名；graph/table tooltip 同款；graph 无回归。
