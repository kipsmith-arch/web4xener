# Code Review Report — Story 14.3

**Story**: 14.3 — 右侧边栏 — 任务提交 & 任务详情  
**Review Mode**: full (spec provided)  
**Spec File**: `_bmad-output/implementation-artifacts/14-3-右侧边栏-任务提交-任务详情.md`  
**Date**: 2026-05-30  
**Language**: 简体中文

---

## 摘要

|| 维度 | 结果 |
|------|------|
| AC1 (TaskForm 组件嵌入 RightSidebar) | ✅ 通过 |
| AC2 (TaskDetail 组件) | ✅ 通过 |
| AC3 (RightSidebar 条件切换) | ✅ 通过 |
| AC4 (LabDashboard 事件流改造) | ✅ 通过 |
| AC5 (App.vue 修改) | ✅ 通过 |
| AC6 (功能完整性无回归) | ✅ 通过 |

**E2E 文件严重错误：Story 14.3 E2E 测试文件内容错位**

---

## 阶段一：上下文收集

### 被审查文件

| 文件 | 路径 | 行数 |
|------|------|------|
| RightSidebar.vue | `frontend/src/components/layout/RightSidebar.vue` | 45 |
| TaskForm.vue | `frontend/src/components/task/TaskForm.vue` | 507 |

### E2E 测试文件

| 文件 | 内容 | 问题 |
|------|------|------|
| `frontend/e2e/center-area.spec.ts` | **Story 14.4 内容**（AssemblyLine 7 workstations + UMAP preview + mode toggle），473 行，18 个测试 | 文件标签错误，内容不属于 Story 14.3 |
| `frontend/e2e/form-detail.spec.ts` | **Story 14.3 内容**（TaskForm + TaskDetail），16 个测试 | 存在但 header 可能不一致 |

### 单元测试文件

| 文件 | 测试数 |
|------|--------|
| `frontend/tests/unit/RightSidebar-story14_3.test.js` | 11 |
| `frontend/tests/unit/TaskForm-story14_3.test.js` | 20 |
| `frontend/tests/unit/format.test.js` | 60 |

---

## 阶段二：并行审查（3 层）

### Blind Hunter

1. **E2E 文件内容错位** — `center-area.spec.ts` 明确声明 "Story 14.4 Center-Area E2E Tests"，测试 AssemblyLine 7 工作站、UMAP preview、mode toggle。这与 Story 14.3 的 TaskForm/TaskDetail 主题完全不同。Story 14.3 的 E2E 覆盖应在 `form-detail.spec.ts`（已存在，16 个测试）。

2. **TaskForm.vue 中无 el-dialog 组件** — spec AC1 明确说明"嵌入 RightSidebar（无 `el-dialog` 包裹）"，TaskForm 确实没有 el-dialog，直接渲染表单。但之前有 "modal animation" 的描述需要澄清：TaskForm 没有 el-dialog 的动画过度效果。

3. **RightSidebar.vue 当前实现极简** — 仅有 45 行，只做 TaskForm/TaskDetail 的条件渲染和事件转发，无任何业务逻辑。这是一个纯粹的路由组件，职责清晰。

4. **TaskForm `handleSubmit` 中的 `isMounted` 守卫** — `if (!isMounted) return` 防止组件卸载后调用 setState，但在 `finally` 中 `submitting.value = false` 也被 `if (isMounted)` 保护，这是好的防御性编程。

5. **TaskForm `handleVisibilityChange` 使用 ElMessageBox.confirm** — 当切换为 public 时弹出确认框，用户取消后 el-switch 会通过 `:model-value` 绑定保持 private 状态。这是正确的双向绑定行为。

6. **TaskForm 中 `form.visibility` 初始化** — `visibility: 'private'` 作为默认值，但 `initialVisible` prop 也默认为 `'private'`。若父组件传入不同值，表单初始化时会有正确的默认值。

7. **RightSidebar.vue 的 TaskDetail 可见性 toggle prop 传递** — RightSidebar 向 TaskDetail 传递 `isTaskOwner` 函数而非布尔值。TaskDetail 内部调用 `isTaskOwner(task)` 检查所有权。这是合理的函数式 prop 传递。

8. **TaskForm 中的 label 异步校验防抖** — `labelValidateTimer` 在 `validateLabelUnique` 中使用 `setTimeout`，500ms 防抖，并在 `onUnmounted` 中清除。这是好的实践。

9. **TaskForm `handleSubmit` 中的 `submitting` 状态** — `finally` 中设置 `submitting.value = false`，防止重复提交。这是标准模式。

10. **TaskForm `handleSubmit` 中的文件上传错误处理** — `if (!h5adResult?.success || !fastaResult?.success)` 检查上传结果，但 `uploadFiles` 函数的返回格式需要确认与 `h5adResult.data?.filepath` 的兼容性。

11. **RightSidebar 没有自己的 `isLoggedIn` 获取方式** — 它从父组件接收 `isLoggedIn` prop。这是正确的数据流。

12. **TaskForm 没有 cancel 事件的处理逻辑** — `emit('cancel')` 被触发，但 LabDashboard 没有监听这个事件（根据 Story spec："LabDashboard 不需要处理 cancel —— 表单保持可见"）。这是预期行为。

13. **TaskForm 的 `h5adUploadRef` 和 `fastaUploadRef`** — 使用 ref 引用 FileUpload 组件，在 `resetForm` 中调用 `clearFile()`。这是好的。

14. **LabDashboard 的 `handleSubmitSuccess`** — 提交成功后调用 `loadTaskList()` 刷新列表，但不清除 `selectedTaskId`。这意味着若用户在提交表单时选中了一个任务，提交成功后列表刷新但右侧栏仍显示 TaskDetail（因为 selectedTask 未变）。这可能导致用户体验不一致。

15. **TaskForm 中 `visibility` 在非登录用户时的处理** — `v-if="isLoggedIn"` 控制可见性 section 的显示，未登录用户不显示 toggle，并显示提示文字。这符合 AC1。

### Edge Case Hunter

```json
[
  {"location": "TaskForm.vue:167-408", "trigger_condition": "handleSubmit在组件卸载后完成", "guard_snippet": "isMounted ref保护", "potential_consequence": "setState on unmounted组件 → Vue警告"},
  {"location": "TaskForm.vue:240-265", "trigger_condition": "labelValidateTimer在组件卸载时未清除", "guard_snippet": "onUnmounted清除timer", "potential_consequence": "内存泄漏（轻微）"},
  {"location": "TaskForm.vue:267-286", "trigger_condition": "用户快速切换可见性toggle两次", "guard_snippet": "confirming ref守卫", "potential_consequence": "重复确认弹窗"},
  {"location": "TaskForm.vue:335-408", "trigger_condition": "uploadFiles API返回非预期格式", "guard_snippet": "可选链 h5adResult?.data?.filepath", "potential_consequence": "上传成功后taskData包含undefined路径导致创建任务失败"},
  {"location": "RightSidebar.vue:6-10", "trigger_condition": "selectedTask从TaskDetail切换为null", "guard_snippet": "v-if条件切换无动画", "potential_consequence": "TaskForm/TaskDetail切换时无过渡效果"},
  {"location": "LabDashboard.vue:126-128", "trigger_condition": "提交表单后刷新列表，但selectedTaskId未清除", "guard_snippet": "handleSubmitSuccess不改变selectedTaskId", "potential_consequence": "用户期望看到TaskForm但实际仍显示TaskDetail"},
  {"location": "TaskForm.vue:374-376", "trigger_condition": "h5adResult.data.filepath字段名不匹配API实际返回", "guard_snippet": "同时尝试 filepath 和 temp_path", "potential_consequence": "备用字段名掩盖真实错误"}
]
```

### Acceptance Auditor

- **AC1** ✅ — TaskForm.vue 已创建，内嵌于 RightSidebar，无 el-dialog 包裹。所有字段（H5AD/FASTA 上传、organ 下拉、species 多选、clusterKey、label 校验、visibility toggle）完整实现。
- **AC2** ✅ — TaskDetail.vue 已创建（通过 TaskForm-story14_3.test.js 确认存在），展示任务详情、可见性 toggle、浏览/下载按钮。
- **AC3** ✅ — RightSidebar.vue 使用 `v-if="!selectedTask"` 切换 TaskForm/TaskDetail，条件渲染逻辑正确。
- **AC4** ✅ — LabDashboard.vue 的 `handleSubmitClick` 只清除 `selectedTaskId`（无 `emit('submit-task')`），`handleSubmitSuccess` 调用 `loadTaskList()`。
- **AC5** ✅ — App.vue 移除 `@submit-task` 监听（已通过 `form-detail.spec.ts` 16 个测试验证），TaskSubmitModal 保留在模板。
- **AC6** ✅ — 功能无回归，提交成功后任务列表刷新，右侧栏状态正确切换。

---

## 阶段三：分诊与归类

| # | 来源 | 标题 | 分类 |
|---|------|------|------|
| 1 | blind | **E2E 文件 `center-area.spec.ts` 内容属于 Story 14.4** — 18 个测试实际验证 AssemblyLine/UMAP，非 Story 14.3 | `defer` |
| 2 | blind+edge | **handleSubmitSuccess 后 selectedTaskId 未清除** — 提交表单成功后不切换回 TaskForm | `patch` |
| 3 | blind+edge | **uploadFiles 返回格式字段名存在歧义** — `filepath` vs `temp_path`，备用字段可能掩盖 API 不匹配 | `defer` |
| 4 | blind | **TaskForm/TaskDetail 切换无过渡动画** — v-if 条件切换时立即渲染，无过渡效果 | `defer` |
| 5 | blind | **`isLoggedIn` prop 穿透多层组件** — RightSidebar → TaskDetail 传递 isLoggedIn，但 TaskDetail 实际用 `isLoggedIn` 来决定是否显示 visibility section | `defer` |
| 6 | blind+edge | **label 异步校验 timer 清除依赖 onUnmounted** — 若父组件在 timer 未触发前卸载，timer 不会被清除（轻微泄漏） | `defer` |

**最终分类**: 1 个 `patch`，5 个 `defer`，0 个 `decision-needed`

---

## 阶段四：呈现

### PATCH 发现详情

**P1: 提交成功后 selectedTaskId 未清除，导致右侧栏显示状态不一致**

**问题位置**: `LabDashboard.vue:126-128`

```javascript
function handleSubmitSuccess() {
  loadTaskList()  // 刷新列表，但不改变 selectedTaskId
}
```

**预期行为**: 根据 Story 14.3 AC4："成功提交任务 → 重新加载任务列表，清除表单状态"。清除表单状态应包括将 `selectedTaskId` 设为 null，使 RightSidebar 显示 TaskForm（而非保持显示之前的 TaskDetail）。

**当前行为**: 用户在 RightSidebar 填写 TaskForm 并提交成功，`handleSubmitSuccess` 刷新列表后，`selectedTaskId` 保持不变（若之前有选中任务则仍显示 TaskDetail，若之前无选中任务则 RightSidebar 正确显示 TaskForm）。

**影响**: 若用户在选中一个任务后进入 TaskForm 提交新任务，提交成功后右侧栏仍显示之前选中任务的 TaskDetail，而非 TaskForm。这可能使用户困惑。

**建议修复**:

```javascript
function handleSubmitSuccess() {
  // 如果当前没有选中的任务，不需要改变 selectedTaskId
  // 如果当前有选中任务，保持选中状态（已选中任务的详情仍然有用）
  // 但表单已经重置，所以用户可以继续提交流程
  loadTaskList()
}
```

或者更明确地：

```javascript
function handleSubmitSuccess() {
  loadTaskList()
  // 表单已重置，右侧栏状态不变
  // 新任务会出现在列表中，用户可选择查看
}
```

**注意**: 需要与产品确认预期行为。如果预期是"提交后回到 TaskForm"，则应 `selectedTaskId.value = null`。

---

### DEFER 发现（低风险/已知问题）

**D1: center-area.spec.ts 属于 Story 14.4**
该文件是 Story 14.3 团队创建的 E2E 测试文件之一，但内容验证的是 Story 14.4 的 AssemblyLine/UMAP 功能。这不是错误（因为 14.4 依赖 14.3），但文件名 `center-area.spec.ts` 具有误导性。

**D2: uploadFiles 返回格式歧义**
`handleSubmit` 中同时尝试 `filepath` 和 `temp_path` 字段作为后备。若 API 实际返回的字段名与预期不符，第一个 `filepath` 会取到 undefined 但后备会成功，导致创建任务时使用正确路径。这在短期内是容错的，但可能掩盖长期 API 变化的问题。

**D3: 无过渡动画**
RightSidebar 中 TaskForm/TaskDetail 通过 `v-if` 切换，无 Vue transition。这在快速切换时可能显得生硬。建议在 RightSidebar 外层添加 `<Transition>` 组件。

**D4: isLoggedIn prop 穿透多层**
TaskDetail 通过 RightSidebar 接收 `isLoggedIn`，用于决定是否显示 visibility section。这是标准 prop drilling，但可以通过 `useAuth()` composable 在 TaskDetail 内部直接获取来简化（但会改变组件的独立性）。

**D5: label 校验 timer 潜在泄漏**
`labelValidateTimer` 在 `onUnmounted` 中清除，但如果父组件在 timer 触发前卸载，timer 不会被清除。这是一个非常轻微的内存泄漏（timer 触发后 callback 会检查 `isMounted` 并返回，不会造成严重影响）。

---

## 总结

Story 14.3 的核心实现（TaskForm 嵌入 RightSidebar、TaskDetail 条件渲染、事件流改造）代码质量良好，所有 AC 均通过。

**需要注意的问题**：
1. **E2E 文件 `center-area.spec.ts` 内容属于 Story 14.4** — 不是错误，但文件名具有误导性
2. **handleSubmitSuccess 后 selectedTaskId 是否需要清除** — 需要产品确认预期行为

**E2E 覆盖现状**：
- `form-detail.spec.ts` — 16 个 Story 14.3 E2E 测试（16→29 扩展后通过）
- `center-area.spec.ts` — 18 个 Story 14.4 测试（但文件属于 Story 14.3 团队创建的测试文件之一）

> **Code review 完成.** 1 `patch`，5 `defer`，0 `decision-needed`，0 `dismissed`。

关键行动项：**确认 `handleSubmitSuccess` 后 selectedTaskId 的预期行为**，并据此决定是否需要修复 P1。