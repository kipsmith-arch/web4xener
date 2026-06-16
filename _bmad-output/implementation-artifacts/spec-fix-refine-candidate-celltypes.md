---
title: 'Fix: 细分候选细胞类型不应受限于当前簇权重'
type: 'bugfix'
created: '2026-06-16'
status: 'done'
route: 'one-shot'
---

## Intent

**Problem:** FloatingPanel 的细分候选细胞类型 dropdown 当前仅显示当前簇的 celltype_weight 数据，导致：细分结果保存到全局后候选池被大幅缩小（仅剩细分后的子类型），用户无法用不同的候选细胞类型跑多次细分并保存最合适的结果。

**Approach:** 将 `availableCelltypes` 的优先数据源从 `weightsData`（当前簇 celltype_weight）改为 `props.celltypes`（全局 UMAP 注释结果的细胞类型列表），回退保持为 `weightsData`；同时为 dropdown 添加 `filterable` 以支持大列表搜索。

## Suggested Review Order

1. [`floating-panel-computed`](../frontend/src/components/result/FloatingPanel.vue:404) — `availableCelltypes` computed 属性，优先使用全局列表
2. [`el-select-filterable`](../frontend/src/components/result/FloatingPanel.vue:227) — 两个细分 dropdown 添加 `filterable` 支持搜索
3. [`test-update`](../frontend/tests/unit/FloatingPanel-story16_1-mount.test.js:506) — 更新测试断言以匹配新的预期行为
