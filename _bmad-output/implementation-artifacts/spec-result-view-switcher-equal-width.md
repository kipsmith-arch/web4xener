---
title: '结果页视图切换按钮等宽对齐'
type: 'fix'
created: '2026-06-12'
status: 'done'
route: 'one-shot'
baseline_commit: 'f81abaa'
---

# 结果页视图切换按钮等宽对齐

## Intent

**Problem:** 结果展示页右侧的 UMAP / Graph / Table 三个视图切换按钮纵向堆叠，看起来长度（宽度）不一致：UMAP 比 Graph、Table 偏窄并且左右对不齐。

**Approach:** 根因是 `ViewSwitcher.vue` 用 `flex-direction: column` 纵向排列 `el-button`，但 Element Plus 默认对相邻按钮注入 `.el-button + .el-button { margin-left: 12px }`（本意用于横向按钮组）。在纵向布局里这条 margin 让第 2、3 个按钮（Graph/Table）比 UMAP 窄 12px 且整体右移。修复：在 `.view-switcher` 上显式声明 `align-items: stretch`（让三个按钮等宽），并用 `:deep(.el-button + .el-button) { margin-left: 0 }` 明确覆盖 Element Plus 的横向 margin。纯 CSS 改动，零功能影响，仅作用于本组件作用域。

## Suggested Review Order

- 等宽与对齐的全部改动都在这一个 scoped `<style>` 里：`align-items: stretch` + `:deep` 清零 EP 横向 margin
  [`ViewSwitcher.vue:40`](../../frontend/src/components/common/ViewSwitcher.vue#L40)
- 唯一使用方，确认仍是纵向绝对定位场景（无横向用法，故无回归）
  [`ResultPage.vue:125`](../../frontend/src/views/ResultPage.vue#L125)
