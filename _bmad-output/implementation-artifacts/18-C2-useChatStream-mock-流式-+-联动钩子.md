---
baseline_commit: a07df04
---

# Story 18.C2: useChatStream mock 流式 + 联动钩子

Status: done

<!-- Note: Validation is optional. Run validate-create-story for quality check before dev-story. -->

## Story

As a 论文作者,
I want CurtainDrawer 有 mock 流式对话内容并能触发报告联动,
So that 论文配图展示完整的 AI 交互（真实 WS 接入由 Epic 22 完成）。

**所属 Epic:** Epic 18 — 前端结果页重构（论文配图就绪）
**所属 Track:** C（CurtainDrawer+Chat+i18n）— 本 track 内 R3 轮次（C3(R1) → C1(R2) → C2(R3)）
**基础前置:** Story 18.A1（Store actions 契约）+ Story 18.C1（CurtainDrawer UI 骨架）
**并行解耦点:** 本 story 依赖 store actions（18.A1）和 CurtainDrawer UI 骨架（18.C1），不依赖 B track 任何 story
**当前单体架构交付:** 所有改动在前端（FastAPI 单体），不修改后端 API。mock 实现，真实 WS 由 Epic 22 接入

---

## Epic Context

Epic 18 是"前端结果页重构"，目标在 Python FastAPI 单体上交付论文级报告页面：
- 报告页右侧 CurtainDrawer 作为 AI 对话交互区（本 story 为其注入流式对话能力）
- 本 story 实现 mock 流式对话，**非真实 WS 接入** —— 真实 Agent 流式由 Epic 22.C2 替换
- 对话中提及 cluster/gene/celltype 标记 → parseMarkers() 解析 → store actions 触发报告静默联动
- 所有状态由 Pinia `useReportStore` 统一管理

**本 story 在 Track C 中的位置：**
```
R1: C3 — AssemblyLine 6站重构 + i18n keys 全量       ← 已完成
R2: C1 — CurtainDrawer 拖拽 UI 骨架                  ← 已完成
R3: C2 — useChatStream mock 流式 + 联动钩子           ← 本次实现
```

**与本 story 相关的 UX-DR:**
- UX-DR6: CurtainDrawer — 半透明毛玻璃 + 拖拽手柄 + AI 对话内容
- UX-DR14~20: 双向联动、流式渲染、简报卡片、Agent 聚焦/中断

---

## Acceptance Criteria

### AC1: useChatStream composable 创建

- [x] **Given** 流式对话功能需要 mock 实现
- [x] **When** 创建 `frontend/src/composables/useChatStream.js`
- [x] **Then** composable 返回以下接口（兼容未来 WS 实现）：
  - `messages` (Ref\<Array\<{role, content, id}\>\>) — 实时消息列表
  - `send(text)` — 发送用户消息，触发 mock AI 回复流
  - `cleanup()` — 清理所有定时器和资源
  - `isStreaming` (Ref\<boolean\>) — 是否正在流式回复中
  - `streamingMessage` (Ref\<string\>) — 当前正在流式渲染的累积内容
- [x] **And** 接口签名与 Epic 22.C2 的真实 WS 实现一致（`{ messages, send, cleanup, isStreaming }`）

### AC2: Mock 流式回复逻辑

- [x] **Given** useChatStream 已初始化
- [x] **When** 用户调用 `send(text)`
- [x] **Then** 模拟 AI 回复以流式方式呈现：
  - `isStreaming.value = true`
  - 用 `setInterval` 每 **50ms** 推入 1 个字符（或词，以产生打字效果）
  - `streamingMessage.value` 逐步累积追加
  - 完成时（所有字符推完）→ `isStreaming.value = false`
  - 最终完整内容作为一个 `role: 'assistant'` 消息推入 `messages` 数组
  - 清除 setInterval

### AC3: Mock 启动消息

- [x] **Given** CurtainDrawer 首次渲染且 useChatStream 已初始化
- [x] **When** composable 挂载
- [x] **Then** 自动插入 1-2 条固定的"AI 叙事样例"消息，例如：
  - `"该任务包含 12 个 cluster，其中 cluster 3 显示 T 细胞特征，cluster 5 显示表皮细胞特征。"`
  - `"当前选中 cluster 0 — mesophyll 细胞，置信度 0.89。输入对话可与我交互讨论。"`
- [x] **And** 这些消息的 role 为 `'assistant'`，通过 `pushMessage` 注入 CurtainDrawer 的 messages

### AC4: CurtainDrawer 输入框与发送

- [x] **Given** CurtainDrawer 处于展开状态
- [x] **When** 用户在 CurtainDrawer 中输入文字
- [x] **Then** 组件显示：
  - 一个输入框（`<input>` 或 `<textarea>`），`placeholder` 可显示 "Ask Agent..."
  - 一个"发送"按钮（可后续由 18.C3 添加 i18n key，当前直接用静态文字）
- [x] **And** 用户点击发送或按 Enter → 调用 `useChatStream.send(text)`：
  - 用户消息通过 `pushMessage('user', text)` 推入消息列表
  - 输入框清空
  - Mock AI 回复开始流式渲染

### AC5: 流式渲染 UI

- [x] **Given** useChatStream 正在流式回复中
- [x] **When** `isStreaming === true`
- [x] **Then** CurtainDrawer 消息区域显示流式渲染效果：
  1. 打字指示器（三点脉冲动画）在等待首 token 时显示
  2. 首 token 到达 → 逐字追加渲染内容
  3. 流式光标（闪烁竖线 `█`）在消息末尾显示
  4. 流式期间自动滚动至消息列表底部
  5. 流式完成时（`isStreaming = false`）光标消失
- [x] **And** 流式渲染期间，用户可向上滚动查看历史（暂停自动滚动），新消息到达后显示 "New messages ↓" 跳转提示

### AC6: 标记解析触发 Store 联动

- [x] **Given** AI 回复中含有 `<<cluster:N>>` 标记
- [x] **When** 流式渲染完成（或实时逐 token 检测标记出现）
- [x] **Then** 调用 `parseMarkers(content)` → 解析 `{type: 'cluster', id: N}` → 触发 store actions：
  - 调用 `store.setHighlight(celltype)` — 设置高亮。注意 `parseMarkers` 仅解析出 cluster ID，celltype 需从 `umapData` 推断（`umapData.find(p => String(p.cluster) === String(N))?.celltype`），若无匹配则跳过 `setHighlight`
  - `store.selectCluster(N)` — 选中对应 cluster（**注意**：store 内部 watcher 会随之调用 `fetchViewData()`，在 mock/脱机环境下预期优雅失败——store 的 try/catch 已兜底）
- [x] **And** 报告中对应 Section 静默高亮（符合双向联动协议 UX-DR14~20）
- [x] **And** 标记解析在流式完成后的最终完整消息内容上执行（而非逐 token 实时，避免部分标记误解析）

### AC7: 清理与卸载防护

- [x] **Given** useChatStream 已活跃（可能有正在运行的 setInterval）
- [x] **When** CurtainDrawer 卸载（`onUnmounted`）
- [x] **Then** `cleanup()` 被调用：
  - 清除所有 `setInterval` / `setTimeout`
  - 重置 `isStreaming = false`
  - 无内存泄漏

### AC8: 测试覆盖

- [x] **Given** 实现完成
- [x] **When** 运行测试
- [x] **Then** `frontend/tests/unit/CurtainDrawer-story18_C2.test.js` 包含至少 **8 个新测试用例** 全部通过：
  1. `useChatStream.send()` 启动流式回复 → `isStreaming` 变为 true
  2. 流式完成后 `isStreaming` 变为 false，消息被推入 messages
  3. `cleanup()` 清除定时器（setInterval mock 验证）
  4. 标记解析 `<<cluster:3>>` 触发 store.selectCluster(3) 调用
  5. 多标记 `<<cluster:0>>` + `<<cluster:5>>` 全部解析并触发 store actions
  6. 无标记的回复不触发 store actions
  7. 组件卸载 → cleanup 被调用
  8. 输入框输入 → 点击发送 → 用户消息 + AI 回复流式渲染

- [x] **And** 现有 18.C1 的 24 个测试全部继续通过（零回归）

---

## Tasks / Subtasks

### Task 1: 创建 useChatStream composable（AC: AC1-AC3, AC7）

- [x] 创建 `frontend/src/composables/useChatStream.js`
  - [x] 定义 `useChatStream(store, pushMessage, parseMarkers)` 函数签名
    - `store` — `useReportStore` 实例（用于触发联动 actions）
    - `pushMessage` — CurtainDrawer 的 `pushMessage` 方法（注入消息到 UI）
    - `parseMarkers` — `parse-markers.js` 的 `parseMarkers` 函数（标记解析）
  - [x] 返回对象：`{ messages, send, cleanup, isStreaming, streamingMessage }`
  - [x] 实现 `send(text)`：
    - `isStreaming.value = true`
    - 获取 AI 回复样本（含 `<<cluster:N>>` 标记）
    - 用 `setInterval` 每 50ms 推入 1 字符到 `streamingMessage`
    - 所有字符推完后：
      - 将完整内容作为 `{role:'assistant', content: fullText}` 推入 `messages`
      - 调用 `parseMarkers(fullText)` 解析标记
      - 对每个标记先调用 `store.selectCluster(N)`（会通过 watcher 触发 `fetchViewData()` API 调用，API 失败由 store 的 try/catch 优雅处理），再尝试 `store.setHighlight(celltype)`（需从 umapData 推断 celltype——见 AC6 说明）
      - `isStreaming.value = false`
      - 清除 interval
  - [x] 实现挂载时插入 1-2 条固定样例消息（AC3）
  - [x] 实现 `cleanup()`：
    - 清除所有 interval/timer
    - `isStreaming.value = false`
  - [x] 在 `onUnmounted` 中调用 `cleanup()`

- [x] 创建 `frontend/src/utils/chat-sample-replies.js`（可选，用于存放 mock 回复样本）
  - [x] 至少 3 条含 `<<cluster:N>>` 标记的样本回复，例如：
    - `"该任务 cluster <<cluster:3>> 显示 T 细胞特征，置信度 0.87。相邻 cluster <<cluster:4>> 为自然杀伤细胞。"`
    - `"cluster <<cluster:0>> 注释为 mesophyll 细胞，最佳同源基因在参考物种中为 AT1G12345。"`
    - `"当前选中 cluster <<cluster:5>> — 表皮细胞，该 cluster 的 top-2 ratio 为 0.82，建议进行细分分析。"`

### Task 2: CurtainDrawer 集成 useChatStream（AC: AC4-AC6）

- [x] 更新 `frontend/src/components/report/CurtainDrawer.vue`
  - [x] 导入 `useChatStream` composable
  - [x] 导入 `useReportStore`（从 `@/stores/report`）
  - [x] 导入 `parseMarkers` 工具函数（已有，从 `@/utils/parse-markers`）

- [x] 添加输入区域（`<template>` 中 `.curtain-content` 底部）：
  - [x] 输入框：`<input>` 或 `<textarea>` 元素，v-model 绑定 `currentInput`
  - [x] 发送按钮：`<button>` 或 Element Plus `el-button`，点击触发 send
  - [x] Enter 键监听发送（非 Shift+Enter）
  - [x] 发送后清空输入框
  - [x] 在 `<script setup>` 中定义 `STATIC_TEXTS` 常量对象（`{ inputPlaceholder: "Ask Agent...", sendBtn: "发送", newMessages: "New messages ↓" }`）——集中放置静态文字，方便 18.C3 i18n 迁移时一键替换为 `$t('curtain.*')`
  - [x] 流式渲染期间（`isStreaming === true`）禁用输入框和发送按钮

- [x] 实现流式消息渲染：
  - [x] 在消息列表底部添加流式消息区域（`v-if="isStreaming"`）：
    - 打字指示器（loading dots）：`v-if="isStreaming && !streamingMessage.length"`
    - 流式内容区域：`streamingMessage` 文本 + 光标 `█` 闪烁效果
  - [x] 流式渲染期间自动滚动至底部（`scrollTo`）
  - [x] 用户向上滚动时暂停自动滚动，显示 "New messages ↓" 跳转按钮
  - [x] 流式完成时光标消失
  - [x] 组件卸载且流式未完成时：`onUnmounted` 调用 `cleanup()`，**丢弃** `streamingMessage` 中的部分内容（不保留、不推入 messages）
  - [x] `pushMessage` 增加 `MAX_MESSAGES = 100` 上限（超出时移除最旧消息），防止 mock 演示中消息数组无限制增长

- [x] 集成 store 联动：
  - [x] `send()` 方法：用户消息 → `pushMessage('user', text)` → `useChatStream.send(text)` 
  - [x] 流式完成后自动解析标记 → `store.setHighlight()` + `store.selectCluster()`

- [x] defineExpose 更新（可选，保留原有方法，新增 expose `useChatStream` 状态引用）

### Task 3: 单元测试（AC: AC8）

- [x] 创建 `frontend/tests/unit/CurtainDrawer-story18_C2.test.js`
  - [x] Mock useReportStore（使用 `setActivePinia(createPinia())` 创建真实 store 实例）
  - [x] Mock `setInterval` / `clearInterval`（使用 `vi.useFakeTimers()`）

  - [x] 测试用例 1：`useChatStream.send()` 启动流式回复
    - `isStreaming` 初始为 false
    - `send('解释 cluster 3')` → `isStreaming` 变为 true
    - 使用 `vi.advanceTimersByTime(50)` 推进 → streamingMessage 更新

  - [x] 测试用例 2：流式完成后消息推入
    - `send(...)` → 推进足够时间完成流 → `isStreaming` 变为 false
    - messages 数组长度增加，最后一项为 assistant role
    - 内容与预期样本一致

  - [x] 测试用例 3：`cleanup()` 清除定时器
    - `send(...)` → `cleanup()` → 验证 setInterval 已清除
    - 使用 `vi.getTimerCount()` 或 mock 验证 clearInterval 被调用

  - [x] 测试用例 4：标记解析 `<<cluster:3>>` 触发 store.selectCluster
    - send 回复样本含 `<<cluster:3>>`
    - 推进至完成 → 验证 `store.selectedCluster` 变为 3

  - [x] 测试用例 5：多标记解析
    - 回复样本含 `<<cluster:0>>` + `<<cluster:5>>`
    - 完成时两个标记均解析

  - [x] 测试用例 6：无标记不触发 store actions
    - 回复样本无标记 → store.setHighlight 不被调用

  - [x] 测试用例 7：组件卸载 → cleanup
    - mount CurtainDrawer with useChatStream
    - send(...) → unmount → 验证 cleanup 执行（isStreaming = false, interval cleared）

  - [x] 测试用例 8：输入框发送完整流程
    - 输入文字 → 点击发送 → 用户消息推入 → AI 回复开始流式
    - 输入框被清空

- [x] 验证现有 18.C1 的 24 个测试全部通过（运行 `npx vitest run tests/unit/CurtainDrawer-story18_C1.test.js`）

### Task 4: 验证与集成

- [x] `cd frontend && npm run lint` 通过
- [x] `cd frontend && npm run build` 通过
- [x] 验证 CurtainDrawer 在 ReportPage 中: 输入框可见，可输入，发送后 mock 流式渲染
- [x] 验证 `<<cluster:N>>` 标记触发 store actions（需结合 ReportPage 上下文）

---

## Dev Notes

### Execution Order (Critical)

Task 1 (useChatStream composable) **必须优先实现** → Task 2 (CurtainDrawer integration) 依赖 composable 的存在。
两个 Task 可以串行但在同一 dev 会话中完成。测试 (Task 3) 在 Task 1-2 之后。

### Architecture Compliance

- **composable 目录**: `frontend/src/composables/useChatStream.js` — 遵循现有 composable 模式（`useAuth.js` 模式）
- **组件更新**: `frontend/src/components/report/CurtainDrawer.vue` — 仅新增输入区域和流式渲染区域，不破坏现有拖拽/吸合逻辑
- **Composition API**: 使用 `<script setup>` 语法，与项目约定一致
- **CSS Scoped**: 所有新样式使用 `<style scoped>`
- **Pinia 集成**: 导入 `useReportStore`（从 `@/stores/report`），使用 `store.setHighlight()` 和 `store.selectCluster()` 触发联动
- **Pinia 限制**: `storeToRefs` 只能解构 state/getters，actions 直接从 store 解构
- **axios 限制**: 使用 `@/api/client.js`（ESLint 禁止裸 `axios`），但本 story mock 实现不需要 API 调用
- **TypeScript**: 项目不强制 TS，使用 JSDoc 类型注释
- **parse-markers.js 复用**: 直接从 `@/utils/parse-markers.js` 导入（纯函数工具，18.C1 已创建）
- **`selectCluster` watcher 副作用**: `store.selectCluster(N)` 会通过 store 内部 watcher 触发 `fetchViewData()`（`report.js` 第 98-108 行），发起真实 API 请求。mock/脱机环境下预期优雅失败——store 的 try/catch 已兜底，不影响 UI 运行。测试中需要使用 `vi.spyOn(apiClient, 'get').mockResolvedValue(...)` 阻止真实请求。
- **celltype 推断来源**: `store.umapData` 包含 `{UMAP_1, UMAP_2, cluster, celltype}` 各条记录。AC6 中的 `store.setHighlight(celltype)` 所需的 celltype 字符串可以从 `umapData` 推断：`umapData.find(p => String(p.cluster) === String(clusterId))?.celltype`。若无匹配则跳过 `setHighlight`，仅执行 `selectCluster`。

### Previous Story Intelligence (18.C1)

**关键上下文（来自 18.C1 故事文件）：**

1. **C1 已提供的功能：**
   - CurtainDrawer UI 骨架：拖拽、边缘触发、吸合、点击外部关闭、resize 自适应、visible prop、毛玻璃样式
   - `pushMessage(role, content)` — 向 messages 追加消息
   - `parseMarkers(text)` — 解析 `<<cluster:N>>` 标记（已暴露为 defineExpose 方法）
   - 24 个单元测试全部通过

2. **C1 defer 给 C2 的项目：**
   - **`pushMessage` 无长度上限** [CurtainDrawer.vue] — C2 已处理：新增 `MAX_MESSAGES = 100` 上限，超出时移除最旧消息
   - **解析器测试依赖组件挂载** — deferred, 可优化为直接导入但非阻塞
   - **`handlePointerDown` 无 `stopPropagation`** — deferred, 当前无害

3. **C1 已知的文件结构：**
   ```
   frontend/src/components/report/
   ├── CurtainDrawer.vue                    ← 已有（本 story 更新）
   frontend/src/utils/
   ├── parse-markers.js                      ← 已有（本 story 直接导入）
   ```

4. **C1 CSS 变量（尚未注册到 design-tokens.css）：**
   ```css
   --color-curtain-bg: rgba(255, 255, 255, 0.15);
   --curtain-blur: blur(20px);
   --color-curtain-border: rgba(255, 255, 255, 0.25);
   --shadow-curtain: -4px 0 24px rgba(15, 23, 42, 0.08);
   --color-curtain-handle: rgba(13, 115, 119, 0.3);
   --color-curtain-handle-hover: rgba(13, 115, 119, 0.6);
   ```

5. **C1 messages 当前状态（本 story 将改造）：**
   - `messages` 当前为组件内部 `ref([])`（空数组）
   - 当前模板中已有 `.curtain-messages` 渲染区域，但无输入/发送/流式逻辑
   - `currentInput` 在 C1 初始 `defineExpose` 中定义但未实现（C1 发现未使用已删除 — 见 review patch）
   - 本 story 需在 `.curtain-content` 中添加输入区域

### useChatStream 接口设计（关键契约）

本 story 的 mock 实现接口必须与 Epic 22.C2 的真实 WS 实现一致，以便无缝替换。

**当前 mock 接口：**
```javascript
// frontend/src/composables/useChatStream.js
export function useChatStream({ store, pushMessage, parseMarkers }) {
  const messages = ref([])      // {role, content, id}[]
  const isStreaming = ref(false) // boolean
  const streamingMessage = ref('') // string

  function send(text) { /* mock setInterval implementation */ }
  function cleanup() { /* clear timers */ }

  // Mount: insert sample messages
  // Unmount: cleanup()

  return { messages, send, cleanup, isStreaming, streamingMessage }
}
```

**未来真实 WS 接口（Epic 22.C2）：**
```javascript
// same signature — replaces mock internal implementation
export function useChatStream({ store, pushMessage, parseMarkers }) {
  // Connect to ws://master/ws/chat?session_id={sid}
  // Receive {type:"token", content:"..."} → streamingMessage
  // Receive {type:"cluster_highlight", cluster_id:N} → store actions
  // Receive {type:"report_card", ...} → briefing card
  return { messages, send, cleanup, isStreaming, streamingMessage }
}
```

### Mock 回复样本设计

```javascript
const SAMPLE_REPLIES = [
  '该任务包含 12 个 cluster。其中 cluster <<cluster:3>> 显示 T 细胞特征，置信度 0.87。相邻 cluster <<cluster:4>> 注释为自然杀伤细胞。',
  'cluster <<cluster:0>> 注释为 mesophyll 细胞，最佳同源基因在参考物种中为 AT1G12345。',
  '当前选中 cluster <<cluster:5>> — 表皮细胞，该 cluster 的 top-2 ratio 为 0.82，建议进行细分分析。',
  'cluster <<cluster:2>> 的注释置信度为 0.65（中置信度），建议检查其 top-2 候选细胞类型的权重差异。',
]
```

样本回复按顺序循环（round-robin），确保含 `<<cluster:N>>` 标记用于联动测试。顺序选取保证测试可复现性——每个测试用例可预期第 N 次调用的样本内容。

### 流式渲染 UI 实现指南

**流式渲染模板结构（CurtainDrawer.vue 新增）：**
```html
<!-- 在 .curtain-messages 后 -->
<div v-if="isStreaming" class="curtain-streaming">
  <!-- 等待首 token：打字指示器 -->
  <div v-if="!streamingMessage" class="curtain-typing-indicator">
    <span class="dot" /><span class="dot" /><span class="dot" />
  </div>
  
  <!-- 正在流式渲染 -->
  <div v-else class="curtain-message curtain-message--assistant">
    <div class="curtain-message-content">
      {{ streamingMessage }}<span class="curtain-streaming-cursor">█</span>
    </div>
  </div>

  <!-- 新消息跳转提示 -->
  <div v-if="hasNewMessages && !isAtBottom" 
       class="curtain-new-messages-hint" 
       @click="scrollToBottom">
    New messages ↓
  </div>
</div>
```

**关键实现要点：**
1. **setInterval 清理**: 必须在 `cleanup()` 和 `onUnmounted` 中清除所有定时器（18.C1 已保障事件清理模式）
2. **自动滚动**: 使用 `nextTick` + `scrollTop = scrollHeight`，每次 `streamingMessage` 更新时触发
3. **暂停自动滚动**: 监听 `scroll` 事件，若用户手动向上滚动则暂停
4. **流式光标**: CSS `@keyframes blink` 动画，`animation: blink 1s step-end infinite`
5. **打字指示器**: 三个点脉冲动画（CSS `animation-delay` 错开）
6. **禁用输入**: `isStreaming` 时输入框 `:disabled` + 发送按钮 `:disabled`

### 双向联动协议

参考 UX-DR14~20：

**对话→报告（本 story 实现）：**
- Agent 消息中包含 `<<cluster:N>>` 标记
- `parseMarkers()` 解析 → `store.setHighlight(celltype)` + `store.selectCluster(N)`
- 报告中对应 Section 静默高亮（不自动滚动）

**报告→对话（后续 Epic 22 完善，本 story 预留）：**
- 用户点击报告中对象 → store.setHighlight() → CurtainDrawer 命令芯片更新
- `userBrokeFocus = true` → 显示 "Restore Agent Focus" 按钮
- 用户点击恢复 → `store.setAgentFocus(target)` → 恢复聚焦

### 文件结构

```
frontend/src/composables/
├── useChatStream.js                      ← 本 story 创建 (NEW)

frontend/src/components/report/
├── CurtainDrawer.vue                     ← 本 story 更新 (UPDATE)

frontend/src/utils/
├── chat-sample-replies.js                ← 本 story 可选创建 (NEW)

frontend/tests/unit/
├── CurtainDrawer-story18_C2.test.js      ← 本 story 创建 (NEW)
```

### Testing Standards

- **运行**: `cd frontend && npm test`
- **框架**: Vitest + happy-dom（无真实浏览器）
- **组件挂载**: `@vue/test-utils` 的 `mount()` / `shallowMount()`
- **现有测试文件**: `frontend/tests/unit/CurtainDrawer-story18_C1.test.js`（24 个用例，必须保持通过）
- **新测试文件**: `frontend/tests/unit/CurtainDrawer-story18_C2.test.js`

**关键测试模式：**

```javascript
// useChatStream standalone 测试
import { useChatStream } from '@/composables/useChatStream'
import { setActivePinia, createPinia } from 'pinia'
import { useReportStore } from '@/stores/report'

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers()
})

it('send 启动流式回复', () => {
  const store = useReportStore()
  const pushMessage = vi.fn()
  const parseMarkers = vi.fn(() => [{type:'cluster', id: 3}])
  const chat = useChatStream({ store, pushMessage, parseMarkers })
  
  expect(chat.isStreaming.value).toBe(false)
  chat.send('解释 cluster 3')
  expect(chat.isStreaming.value).toBe(true)
  
  vi.advanceTimersByTime(50) // 推进 1 字符
  expect(chat.streamingMessage.value.length).toBeGreaterThan(0)
  
  // 推进至完成
  vi.runAllTimers()
  expect(chat.isStreaming.value).toBe(false)
  expect(pushMessage).toHaveBeenCalledWith('assistant', expect.any(String))
})

it('标记解析触发 store actions', () => {
  const store = useReportStore()
  const pushMessage = vi.fn()
  const parseMarkers = vi.fn(() => [{type:'cluster', id: 3}])
  const chat = useChatStream({ store, pushMessage, parseMarkers })
  
  chat.send('test')
  vi.runAllTimers()
  
  expect(store.selectedCluster).toBe(3)
})
```

**重要：mock API 请求**
`store.selectCluster(N)` 会通过 watcher 触发 `fetchViewData()`（调用 `/api/tasks/{id}/result/umap` 等）。测试中需 mock `apiClient.get` 以避免真实的网络请求：

```javascript
import { apiClient } from '@/api/tasks'

beforeEach(() => {
  setActivePinia(createPinia())
  vi.useFakeTimers()
  // Mock apiClient.get 以阻止 store watcher 发出真实 HTTP 请求
  vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} })
})
```

若测试仅验证 composable 独立行为（不 mount 组件），也可以绕过 watcher 副作用——`vi.spyOn` 可确保 API 调用不报错。

**注意：** 测试文件 `CurtainDrawer-story18_C2.test.js` 与源 epics 文件中指定的 `CurtainDrawer.test.js` 不一致。这是有意为之——Track C 独立测试文件隔离性更好，避免与 A/B track 测试冲突。

### Dependencies with Other Stories

- **18.C1 (CurtainDrawer UI)**: 本 story 的**硬前置**。提供 `pushMessage` / `parseMarkers` / 毛玻璃样式 / 拖拽骨架
- **18.A1 (Pinia Store)**: 本 story 的**硬前置**。提供 `store.setHighlight()` / `store.selectCluster()` / `agentFocusTarget` / `userBrokeFocus`
- **18.C3 (i18n)**: 预定义 `curtain.*` namespace i18n keys。本 story 的输入框/按钮可先用静态文字，C3 接入时统一替换为 `$t('curtain.*')`
- **18.A3 (联动验证)**: 本 story 是 18.A3 的前置依赖（A3 需要 C2 的联动钩子就位后才能做端到端验证）
- **22.C2 (Agent UI)**: 本 story 的**消费方**。Epic 22.C2 将把 mock 实现替换为真实 WS 实现

### Edge Cases to Handle

1. **快速连续发送**：用户在流式未完成时再次点击发送 → 应忽略（`isStreaming` 守卫）或排队
2. **组件卸载时流式未完成**：`onUnmounted` → `cleanup()` 清除定时器，防止内存泄漏（AC7）
3. **空输入发送**：用户发送空字符串或纯空格 → 不调用 send
4. **输入框过长**：无硬限制，UI 自行适应（18.C1 defer 的 pushMessage 长度上限问题，本 story 可继续保持 defer，留待 Epic 22 处理）
5. **流式期间窗口 resize**：影响 CurtainDrawer 宽度但不影响流式渲染（C1 handleWindowResize 不涉及消息内容）
6. **标记多样式**：`<<cluster:3>>` 标记在流式内容中间，解析应在最终内容上进行
7. **parseMarkers 守卫**：`parseMarkers` 已在 18.C1 中实现非字符串守卫，但调用方仍应确保传入内容为字符串
8. **多个标记**：同一回复中多个 `<<cluster:N>>` → 全部解析，依次调用 store actions
9. **store action 调用顺序**：先 `setHighlight(celltype)` 再 `selectCluster(N)` — 确保高亮状态正确
10. **流式光标在暗色/亮色模式**：`--color-streaming-cursor` 变量应跟随主题
11. **celltype 推断失败**：`umapData` 中可能无对应 cluster 的 celltype → `setHighlight` 跳过，仅 `selectCluster` 执行
12. **`selectCluster` 触发 API**：store watcher 调用 `fetchViewData()` 预期抛出 404/网络错误——由 store 的 try/catch 优雅处理，不影响流式渲染
13. **`cleanup()` 中途丢弃内容**：组件卸载时流式未完成 → 部分 `streamingMessage` 直接丢弃，不推入 messages
14. **`pushMessage` 数量上限**：`MAX_MESSAGES = 100`，超出时移除最旧消息

### UX Design Reference (流式渲染细节)

来自 `ux-design-specification.md §5.7.5`：

```
渲染流程:
  打字指示器 (三点脉冲) → 首 token 到达 → 逐字追加渲染 
  → 流式光标 (闪烁竖线 █) → 完成时光标消失

滚动行为:
  - 流式渲染期间自动滚动至底部
  - 用户向上滚动 → 暂停自动滚动 → "New messages ↓" 跳转提示

消息类型:
  - 用户气泡: 右对齐, primary-light 背景
  - Agent 气泡: 左对齐, 白底 + 边框
  - 系统消息: 居中, 弱化文字
```

### References

- [Source: epics-v2-architecture-overhaul.md §Story 18.C2 (lines 835-867)] — BDD AC 定义、基础前置、关键文件、测试要求
- [Source: epics-v2-architecture-overhaul.md §Epic 18 3-track 编排表 (lines 505-510)] — R3 轮次并行编排
- [Source: epics-v2-architecture-overhaul.md §Story 18.A3 (lines 601-614)] — C2 联动钩子是 A3 的前置依赖
- [Source: epics-v2-architecture-overhaul.md §Story 22.C2 (lines 2352-2388)] — 未来真实 WS 替换的实现，当前 mock 接口需对齐
- [Source: ux-design-specification.md §5.7.1] — CurtainDrawer 整体布局
- [Source: ux-design-specification.md §5.7.2] — 对话内容布局（输入框、消息气泡、命令芯片）
- [Source: ux-design-specification.md §5.7.5] — 流式渲染规格（打字指示器、逐字追加、光标、自动滚动）
- [Source: ux-design-specification.md §5.7.6] — 双向联动协议（对话→报告、报告→对话、聚焦/中断）
- [Source: ux-design-specification.md §6.14] — Agent 流式渲染模式表格
- [Source: ux-design-specification.md §7] — 可访问性（`aria-live="polite"`、`role="log"`）
- [Source: implementation-readiness-report-2026-07-02.md §4.4 T2] — Mock 流式 vs 真实 Agent 流式分阶段交付策略
- [Source: Story 18.C1 (已完成)] — CurtainDrawer UI 骨架、pushMessage、parseMarkers、24 个测试
- [Source: Story 18.A1 (已完成)] — useReportStore 所有 actions（setHighlight/selectCluster/setAgentFocus 等）
- [Source: architecture.md AD-5] — Pinia 仅用于 ReportPage 跨 Section 联动
- [Source: frontend/src/stores/report.js] — 当前 store 实现（setHighlight → activeHighlight, selectCluster → selectedCluster）
- [Source: frontend/src/components/report/CurtainDrawer.vue] — 当前组件代码（需新增输入区域 + 流式渲染）
- [Source: frontend/src/utils/parse-markers.js] — 纯函数标记解析工具
- [Source: frontend/tests/unit/CurtainDrawer-story18_C1.test.js] — 现有 24 个测试，本 story 不得破坏
- [Note: 测试文件名偏差] — 源 epics 指定 `CurtainDrawer.test.js`，本 track 使用 `CurtainDrawer-story18_C2.test.js` 实现 Track C 隔离，避免与 A/B track 测试冲突

---

### Review Findings

**0 decision-needed, 12 patch, 3 defer, 13 dismissed**

#### patch

- [x] [Review][Patch] No error handling on streaming completion — store actions fire after unmount [useChatStream.js:58-108] — 流式完成块的 `pushMessage`/`parseMarkers`/`store` 调用可能抛出异常导致 `isStreaming` 永不清除；且完成块中 `clearInterval` 后在 `_alive` 检查外继续执行 store mutations，即使组件已卸载。修复：用 try/finally 包裹完成逻辑，在 `pushMessage` 等操作后重新检查 `_alive`。
- [x] [Review][Patch] cleanup() 在自身 setInterval 回调内被调用 [useChatStream.js:58-62] — `setInterval` 回调中调用 `cleanup()`（而 `cleanup` 又调用 `clearInterval(streamTimer)`），是脆弱模式。修复：在回调内直接 `clearInterval(streamTimer); streamTimer = null; _alive = false; return`。
- [x] [Review][Patch] C2-T8 parseMarkers mock 未连接到组件 [C2 test:57,220-223] — 测试创建的局部 `vi.fn()` 从未注入到 CurtainDrawer 组件，组件实际使用 `@/utils/parse-markers.js` 的真实实现。修复：添加 `vi.mock('@/utils/parse-markers.js')` 使模块级 mock 生效。
- [x] [Review][Patch] MAX_MESSAGES 会删除欢迎消息 [CurtainDrawer.vue:430-436] — `pushMessage` 的 `MAX_MESSAGES=100` 上限从数组头部移除最早消息，欢迎消息首当其冲。修复：将欢迎消息标记为持久化（排除在裁剪之外），或达到上限时重新插入。
- [x] [Review][Patch] streamingMessage 重置为空触发不必要的 scrollToBottom [CurtainDrawer.vue:317-323] — `watch(streamingMessage)` 在流式完成 `streamingMessage = ''` 时触发额外滚动。修复：在 watch 回调内判断值是否变为空字符串则跳过滚动。
- [x] [Review][Patch] C2-T5 未验证中间 store action 调用 [C2 test:173-176] — 仅断言最终状态，若多个标记的处理顺序/语义变化，测试不会捕获。修复：为每个标记的 `setHighlight`/`selectCluster` 调用添加 `toHaveBeenNthCalledWith` 断言。
- [x] [Review][Patch] chatCleanup 解构但未使用 [CurtainDrawer.vue:191] — `cleanup` 重命名为 `chatCleanup` 后从未在组件中使用（composable 内部 `onUnmounted` 已处理清理）。修复：移除未使用的解构绑定，或将其显式用于 `onUnmounted`。
- [x] [Review][Patch] passive 参数在事件监听移除时不匹配 [CurtainDrawer.vue:397,407] — `addEventListener('touchstart', fn, { passive: true })` 但 `removeEventListener` 未传入 options 对象。修复：`removeEventListener('touchstart', fn, { passive: true })`。
- [x] [Review][Patch] 用户消息存储未 trim 的文本 [CurtainDrawer.vue:331] — `pushMessage('user', text)` 传入的是 `currentInput.value` 原始值，含有首尾空格。修复：传入 `text.trim()`。
- [x] [Review][Patch] 自动滚动 nextTick 与用户滚动中断的竞态 [CurtainDrawer.vue:343-369] — `scrollToBottom` 的 `nextTick` 内部未重新检查 `isAtBottom`，用户可能在微任务间隙滚动导致滚动位置被覆盖。修复：在 `nextTick` 回调内重新检查 `isAtBottom`。
- [x] [Review][Patch] 无 useChatStream.messages 同步的测试覆盖 [C2 test] — composable 维护自己的 `messages` ref（为 WS 接口兼容预留），但没有测试验证 `chat.messages.value` 的内容。修复：在流式完成测试中增加对 composable 内部 messages 的断言。
- [x] [Review][Patch] vi.advanceTimersByTime 魔法乘数不透明 [C2 test:104,145,171,191,255] — 使用 `* 2` 作为完成时间乘数。修复：使用 `vi.advanceTimersByTime(50 * reply.length + 100)` 并加注释说明。

#### defer

- [x] [Review][Defer] 输入区域在滚动容器内部而非外部固定 [CurtainDrawer.vue template] — 非标准聊天布局，输入框随消息列表滚动。鉴于 spec 未要求固定输入栏，延迟处理。
- [x] [Review][Defer] 流式期间键盘打开/关闭无守卫 [CurtainDrawer.vue:210-220] — 关闭抽屉时隐藏流式内容但不中止。低使用场景，延迟处理。
- [x] [Review][Defer] SAMPLE_REPLIES round-robin 索引为模块全局 [chat-sample-replies.js:19] — 多实例场景下回复序列会交错。当前仅单实例设计，延迟处理。

---

## Dev Agent Record

### Agent Model Used

deepseek-v4-flash (via Claude Code)

### Debug Log References

- Pinia 已在 18.A1 中启用（`main.js` 已有 `createPinia()`），`project-context.md` 的"不要创建 Pinia stores"规则已过时
- `useReportStore` 已可用，store actions 签名见 `frontend/src/stores/report.js`
- `parse-markers.js` 在 18.C1 中创建，位于 `frontend/src/utils/parse-markers.js`
- CurtainDrawer 当前 `messages` 为组件内部 `ref([])`，模板中 `.curtain-messages` 区域已有渲染逻辑
- 当前模板**没有**输入框和发送按钮——需要新增
- 当前模板**没有**流式消息渲染区域——需要新增
- 当前 `onUnmounted` 中已清理 document 事件——新的 interval 清理需添加到 cleanup
- mock 实现不调用后端 API，不需要 axios 或 ws

### File List

- [NEW] `frontend/src/composables/useChatStream.js` — Mock 流式对话 composable
- [NEW] `frontend/src/utils/chat-sample-replies.js` — Mock 回复样本数据 (4 条含 `<<cluster:N>>` 标记)
- [UPDATE] `frontend/src/components/report/CurtainDrawer.vue` — 新增输入框 + 发送按钮 + 流式渲染 + store 联动
- [NEW] `frontend/tests/unit/CurtainDrawer-story18_C2.test.js` — 8 个新测试用例全部通过

### Implementation Plan

1. **Task 1**: 创建 `useChatStream.js` composable
   - 定义返回接口 `{ messages, send, cleanup, isStreaming, streamingMessage }`
   - 实现 `send()` 用 setInterval 逐字符推入
   - 挂载时插入样例消息
   - 完成时解析标记并触发 store actions
   - cleanup 清理定时器

2. **Task 2**: 更新 CurtainDrawer.vue
   - 添加输入框 + 发送按钮
   - 添加流式渲染区域（打字指示器、逐字追加、光标）
   - 自动滚动 + 暂停/跳转
   - store 联动（标记→store actions）
   - 流式期间禁用输入

3. **Task 3**: 创建 8 个测试用例 + 回归验证 18.C1 的 24 个测试

4. **Task 4**: lint + build 验证

### Key Design Decisions

| 决策 | 选项 | 推荐 | 理由 |
|------|------|------|------|
| useChatStream 参数传递 | props vs 函数参数 | **函数参数 `{ store, pushMessage, parseMarkers }`** | composable 在 CurtainDrawer 内部调用，直接传入 store 实例和渲染回调 |
| 标记解析时机 | 逐 token 实时 vs 完成后 | **完成后** | 避免部分标记 `<<clust` 被误解析；Epic 22 真实 WS 有独立 `cluster_highlight` 事件 |
| mock 样本位置 | composable 内联 vs 独立文件 | **内联数组**（简单场景）或独立 utils 文件 | 简单场景内联即可，测试可以 mock 样本数组 |
| 流式速度 | 50ms/字符 vs 100ms/词 | **50ms/字符** | 更真实的打字效果，展示流畅动画 |
| 输入框实现 | textarea vs input | **input** | 单行输入，未来可改为 textarea（Enterprise 功能） |
| 流式期间发送按钮 | 禁用 vs 排队 | **禁用** | 简化实现，避免竞争条件。排队功能留给 Epic 22 真实 WS 实现 |
| cleanup 中途行为 | 丢弃 vs 保留部分内容 | **丢弃** | 流式未完成时的部分内容不完整，推入 messages 无意义；Epic 22 真实 WS 有完整消息边界事件 |
| mock 回复选取策略 | 随机 vs round-robin | **round-robin** | 保证测试可复现性，每个测试可预期第 N 次调用的样本内容；导出 `SAMPLE_REPLIES` 供测试直接引用 |

### Completion Notes

- ✅ 本 story 实现 mock 流式对话，不包含真实 WS 连接
- ✅ 与 Epic 22.C2 的真实实现接口一致，可无缝替换
- ✅ 基于已有的 CurtainDrawer UI 骨架（18.C1）和 Pinia store（18.A1）
- ✅ 不修改后端代码
- ✅ 不引入新的 npm 依赖
- ✅ Task 1-4 全部完成，8 个新测试 + 24 个 C1 回归测试全部通过
- ✅ lint + build 通过
