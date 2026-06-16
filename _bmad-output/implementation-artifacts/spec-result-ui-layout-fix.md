---
title: '结果页 UI 布局对齐修复'
type: 'fix'
created: '2026-06-16'
status: 'done'
route: 'one-shot'
baseline_commit: 'd7b807c'
---

## Intent

**Problem:** FloatingPanel 中"生成细分"与"保存到全局"两个按钮因 Element Plus 全局 `.el-button + .el-button { margin-left: 12px }` 导致"保存到全局"右移 12px，破坏左对齐；同时 FloatingPanel (z-index:100) 覆盖了右侧垂直居中的 ViewSwitcher (z-index:50)，致使视图切换按钮被遮挡无法点击。

**Approach:** 在 FloatingPanel 的子簇控制区域清零相邻按钮水平外边距；将 ViewSwitcher 的 z-index 提升至 200 并添加半透明背景实现视觉分离，使其始终悬浮于面板之上。

## Suggested Review Order

- Element Plus 相邻按钮 margin-left 导致"保存到全局"偏移 12px，清零后恢复左对齐
  [`FloatingPanel.vue:831`](../../frontend/src/components/result/FloatingPanel.vue#L831)

- ViewSwitcher z-index 从 50 提升至 200，增加半透明白底 + 柔和阴影，浮于 FloatingPanel 之上
  [`ViewSwitcher.vue:41`](../../frontend/src/components/common/ViewSwitcher.vue#L41)
