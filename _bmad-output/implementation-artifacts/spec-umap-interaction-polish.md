---
title: 'UMAP 图例交互与缩放打磨'
type: 'feature'
created: '2026-06-11'
status: 'done' # draft | ready-for-dev | in-progress | in-review | done
baseline_commit: 'd9595844563de8e088caae1e54336d781b038f47'
context: ['{project-root}/_bmad-output/project-context.md']
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** 主 UMAP 存在三个交互缺陷：①浮动面板里的图例点击无效（`ResultPage.handleHighlightChange` 是空壳，画布与面板高亮状态互不相通）；②画布右下角图例是画死的像素，无法拖动；③缩放被锁死在 `[1,10]` 且平移被 `translateExtent` 锁在图边界内，离群点把图撑散后用户既缩不小也拖不开。

**Approach:** 将高亮状态提升到 `ResultPage` 做单一真源，双向打通面板图例 ↔ 画布高亮；为画布图例增加可拖动能力（用 d3.zoom `.filter()` 排除图例区域，避免与缩放/平移冲突）；放开缩放下限到 0.2x 并解除平移边界锁，同时加双击复位作为"找回视图"的兜底。

## Boundaries & Constraints

**Always:** 改动只触及 `UmapCanvas.vue`、`FloatingPanel.vue`、`ResultPage.vue` 三个文件；`UmapCanvas` 必须同时支持 ResultPage（受控高亮）与 LabDashboard（独立自管高亮，无面板）两种用法；保留既有的 hover tooltip、cluster 过滤、resize、PNG 导出、内存清理逻辑不回归。

**Ask First:** 若实现中发现需要新增第三方库或改动后端 API。

**Never:** 不动浮动面板里的 150px 细分预览小图（`renderSubclusterUmap`）；不动后端；不引入新依赖（d3、Element Plus 已够用）；不重构无关代码。

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 面板图例点击 | 用户点面板某 celltype | 画布对应点高亮（其余淡化 alpha 0.15），画布图例同步描边，面板项 active | N/A |
| 画布图例点击 | 用户点画布图例某项 | 同上联动，面板对应项变 active | N/A |
| 再次点击同一项 | 已高亮项被再点 | 取消高亮，全部恢复 alpha 0.8 | N/A |
| 拖动画布图例 | 在图例区域按下并拖动 | 图例跟随移动、**不触发**画布缩放/平移；松开后停在新位 | 拖出容器→钳制在可视范围内 |
| 缩小观察离群 | 滚轮缩小到 < 1x | 可缩至 0.2x，可自由平移，离群点不再撑散观感 | N/A |
| 双击画布空白 | 缩放/平移后双击 | 复位到初始 fit（zoomIdentity）| N/A |
| 切换 cluster/task | filterCluster 或 taskId 变化 | 高亮清空、缩放复位，与改动前一致 | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/components/result/UmapCanvas.vue` -- 主画布。`scaleExtent`/`translateExtent`(L247/254) 改缩放与平移；`drawLegend`(L160) 加偏移支持；新增图例拖动 + d3.zoom `.filter()` + dblclick 复位；`highlightCelltype` 改为可受控（prop + emit）。
- `frontend/src/components/result/FloatingPanel.vue` -- 面板图例。`highlightedCelltype`(L278) 改为可被外部 prop 同步，使画布发起的高亮能反映到面板 active 态。
- `frontend/src/views/ResultPage.vue` -- 父级。`handleHighlightChange`(L194) 空壳填实；新增 `activeHighlight` 单一真源，双向绑定给 `UmapCanvas` 与 `FloatingPanel`。
- `frontend/src/views/LabDashboard.vue` -- 仅验证不回归（独立用 `UmapCanvas`，不传高亮 prop）。

## Tasks & Acceptance

**Execution:**
- [ ] `frontend/src/components/result/UmapCanvas.vue` -- ①`scaleExtent([0.2,10])`、解除 `translateExtent` 实现自由平移；②新增 `legendOffset` 状态并在 `drawLegend` 应用偏移、维护 `legendRect`；③用 d3.zoom `.filter()` 排除图例区域 + 手动 mousedown/move/up 实现图例拖动（含越界钳制）；④`.on('dblclick.zoom',null)` + 自定义 dblclick → `resetZoom()`；⑤新增 prop `highlight` 与 emit `update:highlight`，watch prop 同步内部 `highlightCelltype`，画布图例点击时 emit；⑥`cleanup` 重置 `legendOffset` -- 落地三项缺陷修复且不破坏既有逻辑
- [ ] `frontend/src/components/result/FloatingPanel.vue` -- 新增/启用 prop 同步：watch 外部传入的高亮值写入内部 `highlightedCelltype`，使画布发起的高亮反映为面板 active；`handleLegendClick` 维持 emit -- 打通面板侧双向同步
- [ ] `frontend/src/views/ResultPage.vue` -- 新增 `activeHighlight` ref；`handleHighlightChange` 写入它；模板上 `UmapCanvas` 绑 `:highlight`/`@update:highlight`，`FloatingPanel` 绑高亮 prop -- 建立单一真源与双向联动
- [ ] `frontend/tests/e2e` 或 `frontend/src/**/*.spec` -- 为图例点击联动、缩放下限、图例可拖补最小验证（沿用现有测试风格，能加则加）

**Acceptance Criteria:**
- Given 结果页 UMAP 视图，when 点击面板图例某 celltype，then 画布该类点高亮且面板项呈 active，再点取消。
- Given 已加载 UMAP，when 滚轮缩小，then 可缩至 0.2x 且能自由平移越过原图边界。
- Given 缩放/平移后，when 双击画布，then 视图复位到初始。
- Given 鼠标在画布图例上按下拖动，then 图例移动且画布不缩放/平移。
- Given LabDashboard 主页整体 UMAP（无面板），when 点击其画布图例，then 仍能独立高亮（不依赖父级 prop），无报错。

## Spec Change Log

### Iteration 1 — adversarial review (3 reviewers: blind hunter, edge-case hunter, acceptance auditor)

无 intent_gap / bad_spec → 不触发回环。所有 5 条 AC + 7 行 I/O 矩阵经 acceptance auditor 判定 PASS。以下 5 项 **patch**（实现缺陷，已直接修复，未改 frozen intent）：

1. **suppressClick 在滚轮缩放后卡死** — 滚轮无尾随 click，旧 `end` 处理器误置 `suppressClick=true`，吞掉用户下一次真实点击。改为只在指针拖拽（`mousemove`/`touchmove` sourceEvent）时置位。
2. **面板高亮在视图切换重挂后丢失** — ResultPage 用 `v-if` 切视图会卸载/重挂 UmapCanvas，`highlight` watch 非 immediate 导致重挂后不回填。改为 `{ immediate: true }`（set-only + 等值守卫，安全）。
3. **拖拽中卸载/切簇泄漏 document 监听** — 拖拽 move/end 监听原为 `render()` 内每次重建的局部闭包，`cleanup()` 无法 detach。将拖拽处理器上提到 setup 作用域（稳定引用），`cleanup()` 与 filterCluster watch 均调用 `detachLegendDragListeners()` / `onLegendDragEnd()`。
4. **filterCluster 切换后 legendRect 残留** — 旧代码只重置 `legendOffset` 未重置 `legendRect`，留下错误命中窗口。补 `legendRect = null` + 中止进行中的拖拽。
5. **触摸拖拽半成品** — `touchmove {passive:false}` 却未 `preventDefault`（页面随拖动滚动），且无 `ontouchstart`。补 `preventDefault`（cancelable 时）、`ontouchstart` 绑定、`touchcancel` 清理。

KEEP（重新派生时必须保留）：受控/自管双模式（prop 默认 null + 等值守卫双向无环）；d3 `.filter()` 排除图例区；`suppressClick` 区分程序化变换（`event.sourceEvent` 为空不置位）。

**defer**（非本次引入，记入 deferred-work）：FloatingPanel 头部折叠按钮 `@click.stop` 不挡 `mousedown`，点折叠会顺带进入面板拖拽态。
**reject**：图例 10px 右溢出/resize 漂移（自愈、纯外观）；单测为纯逻辑镜像而非组件集成测试（沿用项目既有 story14_6 约定，spec 已要求"沿用现有测试风格"）。

## Design Notes

受控/自管双模式是关键：`UmapCanvas` 内部保留 `highlightCelltype` ref；`highlight` prop 默认 `null`，仅当父级绑定时由 watch 驱动，LabDashboard 不绑定故内部点击自管，互不干扰。

图例拖动与缩放的冲突用 d3 原生 `.filter()` 化解（伪代码）：
```js
zoomBehavior.filter((event) => {
  const [mx, my] = pointerInCanvas(event)
  return !insideRect(mx, my, legendRect)  // 图例上的按下不进入 zoom
})
```
图例自身的拖动用一组 mousedown/mousemove/mouseup（复用 throttle），更新 `legendOffset` 并 `renderWithTransform` 重绘；偏移钳制在 `[0, logicalW-150] × [0, logicalH-legendH]`。

## Verification

**Commands:**
- `cd frontend && npm run lint` -- expected: 通过（或仅自动修复项）
- `cd frontend && npm run build` -- expected: 构建成功
- `cd frontend && npx playwright test --grep "@smoke" --project=chromium` -- expected: 冒烟通过

**Manual checks:**
- 结果页：面板图例点击 ↔ 画布高亮双向联动；画布图例可拖且不触发缩放；滚轮可缩至 0.2x 并自由平移；双击复位。
- 主页 LabDashboard 整体 UMAP：画布图例点击仍能独立高亮，无 console 报错。

## Suggested Review Order

**单一真源联动（先看这里理解整体设计）**

- 入口：父级单一真源 + 空壳 handler 填实，理解高亮如何在两个组件间流动
  [`ResultPage.vue:201`](../../frontend/src/views/ResultPage.vue#L201)
- 模板双向绑定：画布 `:highlight`/`@update:highlight`，面板 `:highlight`
  [`ResultPage.vue:83`](../../frontend/src/views/ResultPage.vue#L83)
- 画布侧统一出口：set-only + 等值守卫，向父级 emit，杜绝回环
  [`UmapCanvas.vue:120`](../../frontend/src/components/result/UmapCanvas.vue#L120)
- 受控 watch 用 `immediate`（视图切换会卸载/重挂画布，否则高亮丢失）
  [`UmapCanvas.vue:573`](../../frontend/src/components/result/UmapCanvas.vue#L573)
- 面板侧 set-only 同步（画布发起的高亮反映为面板 active）
  [`FloatingPanel.vue:359`](../../frontend/src/components/result/FloatingPanel.vue#L359)

**缩放 / 平移放开**

- `scaleExtent` 下限 0.2 + 移除 `translateExtent`（自由平移）
  [`UmapCanvas.vue:344`](../../frontend/src/components/result/UmapCanvas.vue#L344)
- 双击复位：保留 render state 的 `resetView`（区别于切簇用的 `resetZoom`）
  [`UmapCanvas.vue:538`](../../frontend/src/components/result/UmapCanvas.vue#L538)

**画布图例可拖（与缩放冲突最易出 bug，重点看）**

- d3.zoom `.filter()` 排除图例区，让图例独占按下手势
  [`UmapCanvas.vue:347`](../../frontend/src/components/result/UmapCanvas.vue#L347)
- 拖拽处理器上提到 setup 作用域（稳定引用，可被 cleanup 正确 detach）
  [`UmapCanvas.vue:293`](../../frontend/src/components/result/UmapCanvas.vue#L293)
- `suppressClick` 仅指针拖拽置位（滚轮不置位，否则吞下一次真实点击）
  [`UmapCanvas.vue:355`](../../frontend/src/components/result/UmapCanvas.vue#L355)

**测试（最后看）**

- 纯逻辑镜像单测（沿用 story14_6 约定）：缩放下限/命中/钳制/抑制点击/emit 守卫
  [`UmapCanvas-umap-interaction-polish.test.js:1`](../../frontend/tests/unit/UmapCanvas-umap-interaction-polish.test.js#L1)
