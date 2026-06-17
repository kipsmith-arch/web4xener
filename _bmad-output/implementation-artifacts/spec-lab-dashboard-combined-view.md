---
title: 'LabDashboard 合并进度指示与 UMAP 视图'
type: 'feature'
created: '2026-06-17'
baseline_commit: '1c31e94db31e31775a7956430f7e696791cdf276'
status: 'in-review'
context:
  - frontend/src/views/LabDashboard.vue
  - frontend/src/components/common/AssemblyLine.vue
  - frontend/src/assets/design-tokens.css
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** LabDashboard 的 AssemblyLine（进度指示）和 UMAP 可视化需要使用按钮切换，无法同时查看。用户希望在同一个页面同时看到进度和 UMAP 结果，而非二选一。

**Approach:** 移除 viewMode 切换机制，改为垂直上下布局：AssemblyLine 在上面，UMAP 在下面。任务运行时 AssemblyLine 占据主要区域；任务完成后 AssemblyLine 收缩为顶部紧凑条，下方的 UMAP 淡入显示。访问已完成任务时两者直接展示（无动画）。

## Boundaries & Constraints

**Always:**
- AssemblyLine 始终在 UMAP 上方
- 任务未完成时 UMAP 不可见
- 访问已完成的旧任务时，两者同时展示且无动画
- 移除按钮切换机制和后端 viewMode 相关逻辑
- 使用现有 CSS 变量（`--transition-slow` 等）和 Vue `<transition>` 实现淡入

**Ask First:**
- 调整 AssemblyLine compact 模式的视觉效果（间距、大小、颜色）

**Never:**
- 不修改 AssemblyLine 核心逻辑（步骤、状态、图标）
- 不修改 UmapCanvas 组件
- 不修改后端逻辑
- 不修改 RightSidebar 或 LeftSidebar

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| 选择正在运行的任务 | 点击状态为 running 的 task | AssemblyLine 全高居中显示，UMAP 隐藏 | N/A |
| 任务完成（实时） | WebSocket 推送 status=finished | AssemblyLine 收缩到顶部，0.5s 后 UMAP 淡入 | 如果 WebSocket 断开，下次加载时视为"已完成的旧任务"直接展示 |
| 选择已完成的任务 | 点击状态为 finished 的 task | AssemblyLine 紧凑显示在顶部，UMAP 直接可见（无动画） | N/A |
| 切换任务（已完成→已完成） | 先后点击两个 finished task | 新选择的旧任务 → AssemblyLine 紧凑 + UMAP 直接展示（无动画） | N/A |
| 切换任务（已完成→运行中） | 先点 finished，再点 running | UMAP 隐藏，AssemblyLine 全高显示 | N/A |
| 无选中任务 | selectedTask == null | 中心区域显示空状态（el-empty），无 AssemblyLine 和 UMAP | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/views/LabDashboard.vue` — 主页面布局，移除 viewMode 切换、重构模板、添加动画 watcher、CSS 布局
- `frontend/src/components/common/AssemblyLine.vue` — 添加 `compact` prop，支持紧凑模式（水平排列、缩小尺寸）

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/components/common/AssemblyLine.vue` — 添加 `compact` Boolean prop，控制组件以紧凑模式渲染（缩小 station 间距、字号、padding；隐藏空状态高度），用于任务完成后的顶部紧凑条显示
- [x] `frontend/src/views/LabDashboard.vue` — 移除 `viewMode`、`toggleViewMode`、切换按钮；重构 template 为垂直布局（AssemblyLine + 条件性 UMAP）；添加 `showUmap` 响应式状态和 `watch(selectedTask)` 动画逻辑；添加 CSS 布局样式（compact assembly line wrapper、umap fade-in）
- [x] `frontend/tests/unit/LabDashboard-story14_4.test.js` — 更新单元测试以匹配新的 combined view 行为
- [x] `frontend/e2e/center-area.spec.ts` — 更新 E2E 测试，移除 view-toggle-btn 依赖，验证 UMAP 自动渲染行为
- [ ] 视觉确认 — 用 `npm run dev` 启动，验证运行中/完成后/已完成旧任务的三种布局状态和动画行为

**Acceptance Criteria:**
- Given 从未选中任何任务，When 从左侧边栏点击一个"已完成"任务，Then AssemblyLine 以紧凑模式显示在顶部，UMAP 直接显示在下方（无淡入动画）
- Given 正在查看一个运行中任务（仅 AssemblyLine 全高显示），When 该任务完成（WebSocket 推送），Then AssemblyLine 缩小到顶部紧凑状态，UMAP 在约 0.5s 过渡后淡入显示
- Given 正在查看一个运行中任务，When 切换到另一个运行中任务，Then UMAP 保持隐藏，AssemblyLine 保持全高显示
- Given 当前选中一个运行中任务（UMAP 不可见），When 切换到另一个已完成任务，Then AssemblyLine 紧凑显示 + UMAP 直接可见（无动画）
- Given 无选中任务，When 页面上没有任何任务被选中，Then 只显示空状态，AssemblyLine 和 UMAP 均不可见
- Given 运行中任务通过 WebSocket 获得状态更新（非 finished），When 状态从 running → running 再次更新，Then UMAP 继续保持隐藏状态

## Spec Change Log

<!-- populated during review loop -->

## Design Notes

### 动画策略

关键区分在于"首次完成" vs "已完成的旧任务"：

- WebSocket 运行时状态更新导致 `selectedTask` 的 `oldTask` 有完整的历史记录（oldStatus !== undefined）
- 用户点击左侧边栏选择任务时，`selectedTask` 从 null → task 对象，oldTask 为 null
- 利用这个差异：`oldTask?.status === 'finished'` 或 `oldTask === null` 且新 status 为 finished → 无动画；`oldTask?.status !== 'finished'` 且新 status 为 finished → 淡入动画

### AssemblyLine compact 模式参考样式

```css
.assembly-line--compact {
  flex: none;
  padding: 12px 24px;
}
/* 内联 station 间距缩小 50%，字号缩小 1-2px，图标缩小 */
```

### UMAP 淡入

使用 Vue `<transition name="umap-fade">` + CSS：
```css
.umap-fade-enter-active { transition: opacity var(--transition-slow); }
.umap-fade-enter-from { opacity: 0; }
```

## Verification

**Commands:**
- `cd frontend && npm run build` — expected: lint clean, build succeeds
- `cd frontend && npm test` — expected: all tests pass
- `cd frontend && npm run lint` — expected: no lint errors

**Manual checks:**
- 启动 dev server 后，验证三种状态的布局过渡和动画行为
- 检查 WebSocket 推送完成时的淡入动画效果
- 检查左右侧边栏的交互是否正常（与本次改动无关部分不应受影响）
