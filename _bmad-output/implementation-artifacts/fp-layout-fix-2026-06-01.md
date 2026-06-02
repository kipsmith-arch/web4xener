# FP Layout Fix — 2026-06-01

## Decision

将 `FloatingPanel` 从 `position: fixed` 改为 `position: absolute`，并限制其在 `.result-main` 容器右上角默认显示，不再遮挡 `ViewSwitcher` 按钮。

## Problem

E2E 测试中 10+ 个测试失败，根因是 FloatingPanel（z-index 100, position: fixed）遮挡了 ViewSwitcher（z-index 10, position: absolute）按钮区域，导致点击超时。

## Root Cause

- `FloatingPanel` 使用 `position: fixed`，相对于 viewport 定位，脱离文档流
- `ViewSwitcher` 使用 `position: absolute`，层级仅 z-index 10，低于 FloatingPanel
- 两者在页面坐标上重叠，Fixed 定位的 panel 压在 ViewSwitcher 按钮上方
- 这是 CSS 实现 bug，非设计意图，非业务逻辑缺陷

## Solution

**Before:**
```css
.floating-panel {
  position: fixed;
  z-index: 100;
}
```

**After:**
```css
.floating-panel {
  position: absolute;
  top: 16px;
  right: 16px;
  z-index: 100;
}
```

同时将 `ViewSwitcher` z-index 从 200（临时修复值）调回 50（合理层级）。

## Why not z-index only

单纯调高 z-index 是"拆东墙补西墙"——两个元素在不同 stacking context 比较，fixed 元素层级由自身决定，不受同容器内 absolute 元素影响。真正问题是不该让两个元素重叠，应该让它们不覆盖，通过布局约束代替硬编码层级压制。

## Related Files

- `frontend/src/components/result/FloatingPanel.vue`
- `frontend/src/components/common/ViewSwitcher.vue`
- `frontend/src/views/ResultPage.vue`

## Impact

- FloatingPanel 不再遮挡主视图操作区
- ViewSwitcher 按钮可正常点击
- 不影响 panel 的拖拽功能（仍可在容器内自由拖动）