---
stepsCompleted:
  - 'step-01-preflight-and-context'
  - 'step-02-generation-mode'
  - 'step-03-test-strategy'
  - 'step-04c-aggregate'
  - 'step-05-validate-and-complete'
lastStep: 'step-05-validate-and-complete'
lastSaved: '2026-07-02'
storyId: '18.C1'
storyKey: '18-C1-CurtainDrawer-拖拽-UI-骨架（毛玻璃-+-手柄-+-边缘触发）'
storyFile: '_bmad-output/implementation-artifacts/18-C1-CurtainDrawer-拖拽-UI-骨架（毛玻璃-+-手柄-+-边缘触发）.md'
atddChecklistPath: '_bmad-output/test-artifacts/atdd-checklist-story-18-C1.md'
generatedTestFiles:
  - 'frontend/tests/unit/CurtainDrawer-story18_C1.test.js'
inputDocuments:
  - 'project-context.md'
  - 'knowledge/data-factories.md'
  - 'knowledge/component-tdd.md'
  - 'knowledge/test-quality.md'
  - 'knowledge/test-healing-patterns.md'
  - 'story: 18-C1 CurtainDrawer 拖拽 UI 骨架'
---

# ATDD Checklist: Story 18.C1 — CurtainDrawer 拖拽 UI 骨架

## 检测结果

| 属性 | 值 |
|------|-----|
| 技术栈 | fullstack （Vue 3 + FastAPI） |
| 前端测试框架 | Vitest + happy-dom + @vue/test-utils |
| E2E 框架 | Playwright （chromium） |
| Story 文件 | `_bmad-output/implementation-artifacts/18-C1-CurtainDrawer-拖拽-UI-骨架（毛玻璃-+-手柄-+-边缘触发）.md` |
| Story ID | 18.C1 |
| 测试类型 | 前端组件单元测试（纯组件行为，无 API/Pinia 依赖） |

## 生成模式

**选择：AI 生成模式** — 组件尚未实现（Red phase），验收标准以 Given/When/Then 明确定义，无需浏览器录制。

## 测试策略

### 测试级别选择

- **单元测试（Vitest）**：全部 10 个 AC 的测试（纯前端组件行为）
- **无需 E2E 测试**：UI 骨架交互（拖拽、吸合、边缘触发）在单元测试中覆盖更高效
- **无需 API 测试**：本 story 无后端改动

### AC → 测试场景映射

| # | AC | 测试场景 | 级别 | 优先级 |
|---|----|----------|------|--------|
| 1 | AC1: 组件创建与 Props | 组件用正确默认值渲染 visible/minWidth/maxWidth | Unit | P0 |
| 2 | AC1: Props 自定义值 | 传入自定义 props 覆盖默认值（visible=false, minWidth=400） | Unit | P1 |
| 3 | AC2: 初始状态 | 初始化时 drawerWidth = maxWidth, messages = [], currentInput = '' | Unit | P0 |
| 4 | AC3: pushMessage | pushMessage('user', 'hello') → messages 追加正确 | Unit | P0 |
| 5 | AC3: defineExpose | pushMessage 和 parseMarkers 通过 defineExpose 暴露 | Unit | P0 |
| 6 | AC4: 边缘触发区 | 手柄在边缘触发区 hover 时显示 | Unit | P0 |
| 7 | AC4: 鼠标拖拽 | mousedown→mousemove→mouseup 后 drawerWidth 更新 | Unit | P0 |
| 8 | AC5: 触摸拖拽 | touchstart→touchmove→touchend 后 drawerWidth 更新 | Unit | P0 |
| 9 | AC5: 宽度吸合 | drawerWidth < minWidth → 自动归零 | Unit | P0 |
| 10 | AC5: 宽度保持 | drawerWidth ≥ minWidth → 保持当前宽度 | Unit | P0 |
| 11 | AC5: resize 自适应 | resize 时 maxWidth 重新计算，drawerWidth 超限则收缩 | Unit | P0 |
| 12 | AC6: 点击外部关闭 | 点击 curtain-drawer 外部 → drawerWidth = 0 | Unit | P0 |
| 13 | AC6: 点击内部保留 | 点击 curtain-drawer 内部 → drawerWidth 不变 | Unit | P1 |
| 14 | AC7: 窗帘样式 | 组件应用正确 CSS class（curtain-drawer, curtain-edge-zone 等） | Unit | P1 |
| 15 | AC8: parseMarkers 单标记 | "<<cluster:3>>" → [{type:'cluster', id:3}] | Unit | P0 |
| 16 | AC8: parseMarkers 无标记 | 无标记文本 → [] | Unit | P0 |
| 17 | AC8: parseMarkers 多标记 | "<<cluster:0>> 和 <<cluster:5>>" → 两个标记 | Unit | P0 |
| 18 | AC8: parse-markers.js 独立性 | 直接导入 utils/parse-markers.js，不依赖 Vue | Unit | P0 |
| 19 | AC9: 手柄样式 | 手柄具有正确 CSS class（curtain-handle） | Unit | P1 |
| 20 | AC10: visible false | visible true→false → drawerWidth = 0 | Unit | P0 |
| 21 | AC10: visible true | visible false→true → drawerWidth = maxWidth | Unit | P0 |
| 22 | AC10: messages 不受影响 | visible 切换时 messages 保持不变 | Unit | P0 |

### 测试文件

| 文件 | 类型 | 测试数量 |
|------|------|----------|
| `frontend/tests/unit/CurtainDrawer-story18_C1.test.js` | 组件单元测试 | 24（全部 test.skip） |
| `frontend/src/utils/parse-markers.js` | 工具函数（故事实现的一部分） | 由组件引用，独立测试在单元测试中 |

### Mock 策略

- 拖拽事件：`new MouseEvent()` / `new TouchEvent()` 构造原生 DOM 事件
- 窗口 resize：`window.dispatchEvent(new Event('resize'))`
- 无需 mock API/axios/Pinia（组件为纯 UI 骨架）
- 使用 `@vue/test-utils` 的 `mount()`（非 `shallowMount()`）以渲染子元素

### 红阶段要求

所有测试在当前（未实现组件）状态下**必须失败**（`test.skip()` 标记的脚手架）。

---

## 聚合结果

### ✅ TDD RED Phase 验证

- **全部 24 个测试使用 `test.skip()`** ✅
- 无占位断言（`expect(true).toBe(true)`） ✅
- 所有测试断言期望的行为（非占位符） ✅

### 生成的文件

| 文件 | 状态 |
|------|------|
| `frontend/tests/unit/CurtainDrawer-story18_C1.test.js` | ✅ 已创建（RED phase, test.skip） |
| `_bmad-output/test-artifacts/atdd-checklist-story-18-C1.md` | ✅ 已更新 |

### 测试用例清单

#### AC1: 组件创建与 Props 定义
- ✅ `[P0] renders with default props (visible=true, minWidth=320)`
- ✅ `[P1] accepts custom prop values`

#### AC2: 组件内部状态与初始交互流程
- ✅ `[P0] initializes with expanded drawer (drawerWidth = maxWidth)`
- ✅ `[P0] initializes with empty messages and currentInput`

#### AC3: defineExpose 方法
- ✅ `[P0] pushMessage appends a message with correct role and content`
- ✅ `[P0] pushMessage adds an id field to each message`
- ✅ `[P0] pushMessage and parseMarkers are exposed via defineExpose`

#### AC4: 边缘触发区与拖拽手柄
- ✅ `[P0] renders edge trigger zone and drag handle`
- ✅ `[P0] mouse drag on handle updates drawerWidth`
- ✅ `[P1] handle hover expands width to 12px`

#### AC5: 宽度吸合与窗口自适应逻辑
- ✅ `[P0] snaps closed when drawerWidth drops below minWidth`
- ✅ `[P0] stays open when drawerWidth >= minWidth`
- ✅ `[P0] touch drag updates drawerWidth (touchstart/touchmove/touchend)`
- ✅ `[P0] recalculates maxWidth on window resize and shrinks if needed`

#### AC6: 点击外部区域关闭
- ✅ `[P0] clicking outside the drawer closes it (drawerWidth = 0)`
- ✅ `[P1] clicking inside the drawer does NOT close it`

#### AC7: 窗帘样式
- ✅ `[P1] curtain-drawer has correct CSS classes`

#### AC8: parseMarkers 工具函数
- ✅ `[P0] parses single cluster marker`
- ✅ `[P0] returns empty array for text without markers`
- ✅ `[P0] parses multiple markers in one text`

#### AC9: 拖拽手柄样式
- ✅ `[P1] drag handle has correct CSS class`

#### AC10: visible prop 切换响应
- ✅ `[P0] setting visible=false collapses drawer (drawerWidth = 0)`
- ✅ `[P0] setting visible=true expands drawer to maxWidth`
- ✅ `[P0] toggling visible does not affect messages`

---

## 下一步（GREEN Phase — DEV 团队）

1. 创建 `frontend/src/components/report/CurtainDrawer.vue`（组件实现）
2. 创建 `frontend/src/utils/parse-markers.js`（工具函数）
3. 从当前任务的测试中移除 `test.skip()`，验证先 RED 后 GREEN
4. 逐个激活测试（一次一个）
5. 完成后运行全部测试确认通过
6. 将 ATDD 制品路径录入 story 文件的 `Dev Notes`

### 运行命令

```bash
cd frontend && npm test
cd frontend && npx vitest run tests/unit/CurtainDrawer-story18_C1.test.js
```

---

## 测试执行命令

```bash
# 运行全部单元测试
cd frontend && npm test

# 仅运行本 story 测试
cd frontend && npx vitest run tests/unit/CurtainDrawer-story18_C1.test.js

# Watch 模式
cd frontend && npx vitest tests/unit/CurtainDrawer-story18_C1.test.js
```
