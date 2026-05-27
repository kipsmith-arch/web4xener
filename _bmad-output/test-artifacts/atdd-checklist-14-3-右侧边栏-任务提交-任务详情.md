---
stepsCompleted:
  - 'step-01-preflight-and-context'
  - 'step-02-generation-mode'
  - 'step-03-test-strategy'
  - 'step-04c-aggregate'
  - 'step-05-validate-and-complete'
lastStep: 'step-05-validate-and-complete'
lastSaved: '2026-05-27T00:00:00.000Z'
storyId: '14.3'
storyKey: '14-3-右侧边栏-任务提交-任务详情'
storyFile: '_bmad-output/implementation-artifacts/14-3-右侧边栏-任务提交-任务详情.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-14-3-右侧边栏-任务提交-任务详情.md'
generatedTestFiles:
  - 'frontend/e2e/form-detail.spec.ts'
  - 'frontend/e2e/support/fixtures/factories.ts'
inputDocuments:
  - '_bmad-output/implementation-artifacts/14-3-右侧边栏-任务提交-任务详情.md'
  - '_bmad-output/planning-artifacts/epics.md'
  - '_bmad-output/planning-artifacts/ux-design-specification.md'
  - '_bmad-output/planning-artifacts/architecture.md'
  - 'frontend/e2e/three-column-layout.spec.ts'
  - 'frontend/e2e/tasks.spec.ts'
  - 'frontend/e2e/task-visibility.spec.ts'
  - 'frontend/e2e/router-convergence.spec.ts'
  - 'frontend/src/App.vue'
  - 'frontend/src/views/LabDashboard.vue'
  - 'frontend/src/components/layout/RightSidebar.vue'
  - 'frontend/src/components/TaskSubmitModal.vue'
detectedStack: frontend
generationMode: ai
---

# ATDD Test Strategy — Story 14.3

## AC-to-Scenario Mapping

### AC1: TaskForm 组件（无选中任务时嵌入 RightSidebar）
| # | Scenario | Level | Priority |
|---|----------|-------|----------|
| 1.1 | 未选中任务时 RightSidebar 渲染 TaskForm（含所有表单字段） | E2E | P0 |
| 1.2 | TaskForm 提交功能完整（文件上传 + 参数选择 + 可见性 toggle） | E2E | P0 |
| 1.3 | TaskForm 可见性 toggle 仅登录用户显示 | E2E | P1 |
| 1.4 | TaskForm 公共账户提示文字可见，toggle 隐藏 | E2E | P1 |
| 1.5 | TaskForm 取消按钮重置表单 | E2E | P2 |
| 1.6 | TaskForm 关闭状态下无 el-dialog 包裹（纯内联） | E2E | P1 |
| 1.7 | TaskForm 文件上传验证错误处理 | E2E | P1 |
| 1.8 | TaskForm 标签唯一性校验（异步） | E2E | P2 |

### AC2: TaskDetail 组件（选中任务时嵌入 RightSidebar）
| # | Scenario | Level | Priority |
|---|----------|-------|----------|
| 2.1 | 选中任务后 RightSidebar 显示 TaskDetail（label/时间/组织/物种/状态） | E2E | P0 |
| 2.2 | 已完成任务显示 [浏览结果] 按钮 → 点击跳转 /result/{id} | E2E | P0 |
| 2.3 | 运行中任务显示进度条 + 步骤文字 | E2E | P1 |
| 2.4 | 已完成任务显示下载按钮 | E2E | P1 |
| 2.5 | TaskDetail 可见性 toggle 仅任务所有者可见 | E2E | P1 |
| 2.6 | 公共账户不显示可见性 toggle | E2E | P1 |
| 2.7 | 失败/超时任务显示对应状态文字和样式 | E2E | P2 |
| 2.8 | TaskDetail 切换任务时内容即时更新 | E2E | P1 |

### AC3: RightSidebar 改造（切换 TaskForm/TaskDetail）
| # | Scenario | Level | Priority |
|---|----------|-------|----------|
| 3.1 | `selectedTask === null` → TaskForm | E2E | P0 |
| 3.2 | `selectedTask !== null` → TaskDetail | E2E | P0 |
| 3.3 | [+提交新任务] 清除选中态 → 回到 TaskForm | E2E | P0 |

### AC4: LabDashboard 事件流改造
| # | Scenario | Level | Priority |
|---|----------|-------|----------|
| 4.1 | [+提交新任务] 按钮不再触发 Modal（仅清除选中态） | E2E | P0 |
| 4.2 | TaskForm 提交成功后调用 handleSubmitSuccess → loadTaskList | E2E | P0 |
| 4.3 | TaskDetail 可见性切换 emit 触发 LabDashboard.handleVisibilityChange | E2E | P1 |

### AC5: App.vue
| # | Scenario | Level | Priority |
|---|----------|-------|----------|
| 5.1 | router-view 不再监听 submit-task 事件 | E2E | P1 |
| 5.2 | TaskSubmitModal 保留在模板中但不被触发 | E2E | P1 |

### AC6: 功能完整性（无回归）
| # | Scenario | Level | Priority |
|---|----------|-------|----------|
| 6.1 | 提交表单功能与 TaskSubmitModal 一致（字段/验证/上传） | E2E | P0 |
| 6.2 | 公共账户提交任务正常工作 | E2E | P1 |
| 6.3 | 登录用户可见性 toggle + 确认弹窗正常 | E2E | P1 |
| 6.4 | WebSocket 状态更新 → TaskDetail 进度条/状态同步更新 | E2E | P2 |
| 6.5 | 左侧栏任务列表正常加载（回归 14-2） | E2E | P0 |
| 6.6 | 下载按钮调用正确 API | E2E | P2 |
| 6.7 | 登录/登出不影响表单渲染 | E2E | P2 |

---

### Existing Tests That Must Be Updated

以下现有测试在 Story 14.3 实现后 behavior 将发生变化，需要在实现时同步更新：

| File | Test | Change Required |
|------|------|-----------------|
| `three-column-layout.spec.ts` | `[P0] [+提交新任务] button opens TaskSubmitModal` | Modal → TaskForm：改为验证 TaskForm 出现 |
| `three-column-layout.spec.ts` | `[P1] clicking [+提交新任务] clears task selection` | 清除后显示 TaskForm，而非空态提示 |
| `tasks.spec.ts` | `should open submit task modal when submit button clicked` | Modal → TaskForm：改为验证 task-form 出现 |
| `tasks.spec.ts` | `should show visibility toggle ... in submit form` | Modal → TaskForm：data-testid 更新 |
| `tasks.spec.ts` | `should show public task hint for unauthenticated user` | Modal → TaskForm：submit-task-btn 不触发 modal |
| `tasks.spec.ts` | Visibility toggle tests (12.11-AC3, AC4) | Modal → TaskForm：selectors 更新 |
| `tasks.spec.ts` | Quota exceeded test | Modal → TaskForm：表单操作在右侧栏直接进行 |
| `tasks.spec.ts` | Public task submission test | Modal → TaskForm：submit-task-btn 行为变更 |
| `router-convergence.spec.ts` | `[P0] task submission still works after routing` | Modal → TaskForm：不再通过 modal 提交 |

---

### Test File Structure

```
frontend/e2e/
├── support/
│   ├── fixtures/
│   │   ├── factories.ts        # [KEEP] 现有 factory 可用
│   │   └── index.ts            # [KEEP] 现有 fixtures 可用
│   └── helpers/
│       ├── api-client.ts       # [KEEP]
│       └── auth.ts             # [KEEP]
├── three-column-layout.spec.ts # [MODIFY] 更新 3 个受影响测试
├── tasks.spec.ts               # [MODIFY] 更新 7 个受影响测试
├── router-convergence.spec.ts  # [MODIFY] 更新 1 个受影响测试
├── form-detail.spec.ts         # ★ NEW — Story 14.3 主测试文件
├── task-visibility.spec.ts     # [KEEP] 无需修改（测试的是卡片列表侧 toggle）
└── task-detail-navigation.spec.ts  # ★ NEW — 浏览按钮路由跳转专项测试
```

### Test Data Note

`createTask()` factory 已扩展。新增可选字段：`progress_percent`, `step_name`, `cluster_key`, `error_msg`。

---

## TDD Red Phase Report

🔴 **TDD RED PHASE: Test Scaffolds Generated**

| Metric | Value |
|--------|-------|
| Total Tests | 16 (all with `test.skip()`) |
| E2E Tests | 16 (RED phase) |
| API Tests | 0 (story is frontend-only UI refactoring) |
| Priority Coverage | P0: 5, P1: 7, P2: 4 |
| Fixtures Updated | 1 (`factories.ts` — added optional fields) |
| Execution Mode | sequential (frontend-only) |

### Generated Files

| File | Type | Status |
|------|------|--------|
| `frontend/e2e/form-detail.spec.ts` | E2E test scaffolds | ★ NEW |
| `frontend/e2e/support/fixtures/factories.ts` | Factory interface | [MOD] |

### Validated ✅

- [x] All 16 tests use `test.skip()` (red phase compliant)
- [x] All tests assert EXPECTED behavior (no placeholders)
- [x] Factory updated with new optional fields (`progress_percent`, `step_name`, `cluster_key`, `error_msg`)
- [x] No active (non-skipped) tests created
- [x] Test follows existing project patterns (auth fixture, page.route mocking, data-testid selectors)

### Next Steps

1. **Update story file** — link ATDD artifacts into story Dev Notes
2. **Implement Story 14.3** — run `bmad-dev-story` using the story file at `_bmad-output/implementation-artifacts/14-3-右侧边栏-任务提交-任务详情.md`
3. **Green phase** — during implementation, remove `test.skip()` from matching test scenarios and verify they pass
4. **Update existing tests** — modify `three-column-layout.spec.ts`, `tasks.spec.ts`, `router-convergence.spec.ts` to match new behavior
5. **Run full suite** — `npm run test:e2e` to verify no regressions
