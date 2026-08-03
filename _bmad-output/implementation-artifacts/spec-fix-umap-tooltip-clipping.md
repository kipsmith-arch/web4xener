---
title: '修复 UMAP 悬停提示框被裁剪'
type: 'bugfix'
created: '2026-08-03'
status: 'done'
route: 'one-shot'
context: []
---

# 修复 UMAP 悬停提示框被裁剪

## Intent

**Problem:** 所有 UMAP 画布的悬停提示框（散点信息小窗）都会被截断：提示框 div 被 append 到画布容器内部，而 `.umap-square` / `.report-row-inner` 等祖先设置了 `overflow: hidden`，导致提示框超出容器边界即被裁剪。而 evidence-svg 与 graph-svg 的提示框通过 `node-display.js` 的 `createNodeTooltip()` 挂到 `<body>` 上，从不被裁剪。

**Approach:** 将 `UmapCanvas.vue` 的提示框改为复用 `node-display.js` 的共享控制器 `createNodeTooltip()`（挂载于 `<body>`，与 graph/evidence 一致），并顺带遵循该模块的 show/move/hide 生命周期约定。

## Suggested Review Order

**工具提示框生命周期（核心修复）**

- 改为 `<body>` 挂载的共享控制器，祖先 overflow 不再裁剪提示框
  [`UmapCanvas.vue:168`](../../frontend/src/components/result/UmapCanvas.vue#L168)

- show-on-enter / move-on-move / hide-on-leave，仅在进入时重写 innerHTML
  [`UmapCanvas.vue:520`](../../frontend/src/components/result/UmapCanvas.vue#L520)

- taskId 切换/清理时隐藏并复位可见标志，避免孤儿提示框残留
  [`UmapCanvas.vue:823`](../../frontend/src/components/result/UmapCanvas.vue#L823)

- 卸载时移除 body 上的提示框节点，防泄漏
  [`UmapCanvas.vue:990`](../../frontend/src/components/result/UmapCanvas.vue#L990)

**共享工具提示模块**

- 导出 `escapeHtml` 供 UMAP 复用，消除重复实现
  [`node-display.js:53`](../../frontend/src/utils/node-display.js#L53)

**测试（外围）**

- 更新陈旧 E2E 选择器 `#umap-tooltip` → `.node-display-tooltip`，匹配懒创建语义
  [`center-area.spec.ts:410`](../../frontend/e2e/center-area.spec.ts#L410)
