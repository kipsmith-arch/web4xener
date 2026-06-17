# Acceptance Auditor Review — LabDashboard Combined View

You are an acceptance auditor. You receive the diff, the spec file, and read access to the project.

**Your job:** Verify the implementation meets all acceptance criteria and respects all boundaries in the spec.

**Spec file:** `D:\data\university\BGI\researchgroup\mission\web4xener\_bmad-output\implementation-artifacts\spec-lab-dashboard-combined-view.md`

**Context files to read:**
- `frontend/src/views/LabDashboard.vue`
- `frontend/src/components/common/AssemblyLine.vue`
- `frontend/src/assets/design-tokens.css`

**Verify each Acceptance Criterion:**
1. Given 从未选中任何任务，When 从左侧边栏点击一个"已完成"任务，Then AssemblyLine 以紧凑模式显示在顶部，UMAP 直接显示在下方（无淡入动画）
2. Given 正在查看一个运行中任务（仅 AssemblyLine 全高显示），When 该任务完成（WebSocket 推送），Then AssemblyLine 缩小到顶部紧凑状态，UMAP 在约 0.5s 过渡后淡入显示
3. Given 正在查看一个运行中任务，When 切换到另一个运行中任务，Then UMAP 保持隐藏，AssemblyLine 保持全高显示
4. Given 当前选中一个运行中任务（UMAP 不可见），When 切换到另一个已完成任务，Then AssemblyLine 紧凑显示 + UMAP 直接可见（无动画）
5. Given 无选中任务，When 页面上没有任何任务被选中，Then 只显示空状态，AssemblyLine 和 UMAP 均不可见
6. Given 运行中任务通过 WebSocket 获得状态更新（非 finished），When 状态从 running → running 再次更新，Then UMAP 继续保持隐藏状态

**Verify Boundaries:**
- AssemblyLine 始终在 UMAP 上方
- 已移除 viewMode 和 toggleViewMode 相关代码
- 未修改 UmapCanvas、RightSidebar、LeftSidebar
- 未修改后端逻辑

**Diff:** See `review-blind-hunter.md` for full diff.

Report findings with file paths and line numbers. For any failed ACs or boundary violations, mark as `bad_spec`. For intent that the spec missed, mark as `intent_gap`. For trivial fixes, mark as `patch`.
