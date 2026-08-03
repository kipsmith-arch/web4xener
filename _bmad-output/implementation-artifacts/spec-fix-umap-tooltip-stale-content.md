---
title: 'fix-umap-tooltip-stale-content'
type: 'bugfix'
created: '2026-08-03'
status: 'done'
review_loop_iteration: 0
context: []
route: 'one-shot'
---

# fix-umap-tooltip-stale-content

## Intent

**Problem:** UMAP 悬停 tooltip 在密集（小尺寸）散点图上内容不更新——一旦可见，移动到新散点上只调用 `tooltip.move()` 不重写内容，无空区域的图上会一直显示首个悬停点的信息。

**Approach:** 在 `handleMouseMove` 中跟踪最近渲染的 `cluster|celltype` key，悬停点变化时用 `tooltip.show()` 同时刷新内容与位置；key 未变时走 `move()` 快路径避免每次 throttle tick 重解析 innerHTML。

## Suggested Review Order

**Content refresh on hover**

- entry point — hover handler now re-shows tooltip when the nearest point's key changes, keeping a `move()` fast path for an unchanged point
  [`UmapCanvas.vue:542`](../../frontend/src/components/result/UmapCanvas.vue#L542)

- new `lastHoverKey` state alongside the visibility flag
  [`UmapCanvas.vue:194`](../../frontend/src/components/result/UmapCanvas.vue#L194)

**Verification**

- lint clean, 137 UMAP unit tests pass, full suite unchanged (10 pre-existing failures unrelated to this change)
  [`frontend/tests/unit/UmapCanvas.test.js`](../../frontend/tests/unit/UmapCanvas.test.js)
