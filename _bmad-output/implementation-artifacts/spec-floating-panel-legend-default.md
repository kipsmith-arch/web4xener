---
title: '悬浮面板初始状态仅 Legend 展开'
type: 'feature'
created: '2026-06-17'
status: 'done'
route: 'one-shot'
---

## Intent

**Problem:** 结果页面悬浮面板打开时，params（参数）和 bestHomolo（最佳同源）面板也默认展开，占用较多垂直空间，用户大多数情况下只需要查看图例（legend）。

**Approach:** 将 `paramsOpen` 和 `bestHomoloOpen` 的初始值从 `true` 改为 `false`，仅保留 `legendOpen` 为展开状态，其他面板默认折叠。

## Suggested Review Order

**Initial state change**

- 核心改动：悬浮面板各小节初始折叠状态，仅 legend 默认展开
  [`FloatingPanel.vue:376`](../../frontend/src/components/result/FloatingPanel.vue#L376)

**Test adaptations**

- Unit test: 适配 paramsOpen 初始值从 true → false 的断言
  [`FloatingPanel-story14_8.test.js:248`](../../frontend/tests/unit/FloatingPanel-story14_8.test.js#L248)

- E2E test: params 面板默认折叠，先点击展开再验证内容可见
  [`floating-panel.spec.ts:94`](../../frontend/e2e/floating-panel.spec.ts#L94)
