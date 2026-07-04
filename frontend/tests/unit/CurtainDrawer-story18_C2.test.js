/**
 * Story 18.C2: useChatStream mock 流式 + 联动钩子
 *
 * Tests cover AC1–AC8:
 *   AC1: useChatStream composable 创建——接口兼容
 *   AC2: Mock 流式回复逻辑
 *   AC3: Mock 启动消息
 *   AC4: CurtainDrawer 输入框与发送
 *   AC5: 流式渲染 UI
 *   AC6: 标记解析触发 Store 联动
 *   AC7: 清理与卸载防护
 *   AC8: 测试覆盖 (8 个必测用例 + 回归)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useReportStore } from '@/stores/report'
import { apiClient } from '@/api/tasks'
import { mountWithI18n } from './_helpers/mountWithI18n'
import { resetReplyIndex, SAMPLE_REPLIES } from '@/utils/chat-sample-replies.js'
import { useChatStream } from '@/composables/useChatStream.js'

// Mock parse-markers so CurtainDrawer component tests get a controllable mock (patch #3)
vi.mock('@/utils/parse-markers.js')

// ===================== Helpers =====================

/**
 * Mount a minimal Vue component that calls useChatStream
 * so its lifecycle hooks (onMounted, onUnmounted) fire correctly.
 */
function createChatStreamHarness (opts) {
  let chat
  const wrapper = mountWithI18n(
    {
      setup () {
        chat = useChatStream(opts)
        return () => null
      },
    },
    { attachTo: document.body },
  )
  return { chat, wrapper }
}

// ===================== Suite =====================

describe('useChatStream — Story 18.C2', () => {
  let store
  /** @type {import('vitest').Mock} */
  let pushMessage
  /** @type {import('vitest').Mock} */
  let parseMarkers

  beforeEach(() => {
    // Fresh Pinia instance for each test
    setActivePinia(createPinia())
    store = useReportStore()
    pushMessage = vi.fn()
    parseMarkers = vi.fn()
    resetReplyIndex()
    vi.useFakeTimers()

    // Prevent real HTTP requests from store watchers
    vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} })

    // Mock window.innerWidth
    Object.defineProperty(window, 'innerWidth', {
      writable: true,
      configurable: true,
      value: 1440,
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  // ================================================================
  // Test 1: send() 启动流式回复 (AC2)
  // ================================================================
  it('[C2-T1] send() 启动流式回复 → isStreaming 变为 true', () => {
    const { chat } = createChatStreamHarness({ store, pushMessage, parseMarkers })

    expect(chat.isStreaming.value).toBe(false)

    chat.send('解释 cluster 3')

    // After calling send(), isStreaming should immediately be true
    expect(chat.isStreaming.value).toBe(true)

    // After one interval tick (50ms), streamingMessage should contain 1 character
    vi.advanceTimersByTime(50)
    expect(chat.streamingMessage.value.length).toBe(1)
  })

  // ================================================================
  // Test 2: 流式完成 → 消息推入 (AC2)
  // ================================================================
  it('[C2-T2] 流式完成后 isStreaming 变为 false，消息被推入 pushMessage', () => {
    const { chat } = createChatStreamHarness({ store, pushMessage, parseMarkers })

    chat.send('test')

    // Advance enough time for the entire reply to stream through
    // 50 ms/char × reply length + 100 ms buffer to ensure completion (patch #12)
    vi.advanceTimersByTime(50 * SAMPLE_REPLIES[0].length + 100)

    expect(chat.isStreaming.value).toBe(false)
    // pushMessage should have been called with the complete assistant reply
    expect(pushMessage).toHaveBeenCalledWith('assistant', expect.any(String))
    // streamingMessage should be cleared
    expect(chat.streamingMessage.value).toBe('')

    // Verify composable's own messages ref is in sync (patch #11)
    expect(chat.messages.value.length).toBe(3) // 2 welcome + 1 reply
    expect(chat.messages.value[2].role).toBe('assistant')
    expect(chat.messages.value[2].content).toBe(SAMPLE_REPLIES[0])
  })

  // ================================================================
  // Test 3: cleanup() 清除定时器 (AC7)
  // ================================================================
  it('[C2-T3] cleanup() 清除定时器，重置流式状态', () => {
    const { chat } = createChatStreamHarness({ store, pushMessage, parseMarkers })
    const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval')

    chat.send('test')
    expect(chat.isStreaming.value).toBe(true)

    // Call cleanup mid-stream
    chat.cleanup()

    expect(chat.isStreaming.value).toBe(false)
    expect(chat.streamingMessage.value).toBe('')
    expect(clearIntervalSpy).toHaveBeenCalled()
  })

  // ================================================================
  // Test 4: 标记解析触发 store.selectCluster (AC6)
  // ================================================================
  it('[C2-T4] 标记解析 <<cluster:3>> 触发 store actions', () => {
    // Mock parseMarkers to return a single cluster marker
    parseMarkers.mockReturnValue([{ type: 'cluster', id: 3 }])
    // Set up umapData so celltype can be inferred
    store.umapData = [{ cluster: '3', celltype: 'T cell' }]

    const { chat } = createChatStreamHarness({ store, pushMessage, parseMarkers })

    chat.send('test')

    // Complete the streaming
    vi.advanceTimersByTime(50 * SAMPLE_REPLIES[0].length + 100)

    // parseMarkers should have been called
    expect(parseMarkers).toHaveBeenCalled()
    // setHighlight should have been called with the inferred celltype
    expect(store.activeHighlight).toBe('T cell')
    // selectCluster should have been called
    expect(store.selectedCluster).toBe(3)
  })

  // ================================================================
  // Test 5: 多标记解析 (AC6)
  // ================================================================
  it('[C2-T5] 多标记 <<cluster:0>> + <<cluster:5>> 全部解析并触发 store actions', () => {
    // Spy on store actions to verify intermediate calls (patch #6)
    vi.spyOn(store, 'setHighlight')
    vi.spyOn(store, 'selectCluster')

    parseMarkers.mockReturnValue([
      { type: 'cluster', id: 0 },
      { type: 'cluster', id: 5 },
    ])
    store.umapData = [
      { cluster: '0', celltype: 'mesophyll' },
      { cluster: '5', celltype: 'epidermal' },
    ]

    const { chat } = createChatStreamHarness({ store, pushMessage, parseMarkers })

    chat.send('test')
    vi.advanceTimersByTime(50 * SAMPLE_REPLIES[0].length + 100)

    // The last marker's selectCluster wins for selectedCluster
    expect(store.selectedCluster).toBe(5)
    // activeHighlight should reflect the last marker's celltype
    expect(store.activeHighlight).toBe('epidermal')

    // Verify each marker individually triggered the correct actions (patch #6)
    expect(store.setHighlight).toHaveBeenCalledTimes(2)
    expect(store.setHighlight).toHaveBeenNthCalledWith(1, 'mesophyll')
    expect(store.setHighlight).toHaveBeenNthCalledWith(2, 'epidermal')
    expect(store.selectCluster).toHaveBeenCalledTimes(2)
    expect(store.selectCluster).toHaveBeenNthCalledWith(1, 0)
    expect(store.selectCluster).toHaveBeenNthCalledWith(2, 5)
  })

  // ================================================================
  // Test 6: 无标记不触发 store actions (AC6)
  // ================================================================
  it('[C2-T6] 无标记的回复不触发 store actions', () => {
    parseMarkers.mockReturnValue([])

    // Set up store with some data to verify no side effects
    store.umapData = [{ cluster: '3', celltype: 'T cell' }]

    const { chat } = createChatStreamHarness({ store, pushMessage, parseMarkers })

    chat.send('test')
    vi.advanceTimersByTime(50 * SAMPLE_REPLIES[0].length + 100)

    // selectedCluster should remain null (no markers → no selectCluster calls)
    expect(store.selectedCluster).toBe(null)
    // activeHighlight should remain null
    expect(store.activeHighlight).toBe(null)
  })

  // ================================================================
  // Test 7: 组件卸载 → cleanup (AC7)
  // ================================================================
  it('[C2-T7] 组件卸载 → cleanup 被调用', () => {
    const { chat, wrapper } = createChatStreamHarness({ store, pushMessage, parseMarkers })

    // Send a message and start streaming
    chat.send('test')
    expect(chat.isStreaming.value).toBe(true)

    // Unmount the component → should call cleanup
    wrapper.unmount()

    // After unmount, streaming state should be reset
    expect(chat.isStreaming.value).toBe(false)
    expect(chat.streamingMessage.value).toBe('')
  })

  // ================================================================
  // Test 8: 输入框发送完整流程 (AC4 + AC8)
  // ================================================================
  it('[C2-T8] 输入框输入 → 点击发送 → 用户消息 + AI 回复流式渲染', async () => {
    // Note: parseMarkers is auto-mocked at module level (vi.mock), so
    // the component receives a controlled mock — no explicit mockReturnValue needed.
    const CurtainDrawer = (await import('@/components/report/CurtainDrawer.vue')).default
    const wrapper = mountWithI18n(CurtainDrawer, {
      props: { visible: true },
      attachTo: document.body,
    })

    // Verify initial state: empty messages, welcome messages from useChatStream
    const initialCount = wrapper.vm.messages.length
    expect(initialCount).toBeGreaterThanOrEqual(1)

    // Find the input element and type text
    const inputEl = wrapper.find('.curtain-input')
    expect(inputEl.exists()).toBe(true)
    await inputEl.setValue('分析 cluster 3')

    // Click the send button
    const sendBtn = wrapper.find('.curtain-send-btn')
    expect(sendBtn.exists()).toBe(true)
    await sendBtn.trigger('click')

    // User message should have been pushed
    expect(wrapper.vm.messages.length).toBe(initialCount + 1)
    const lastMsg = wrapper.vm.messages[wrapper.vm.messages.length - 1]
    expect(lastMsg.role).toBe('user')
    expect(lastMsg.content).toBe('分析 cluster 3')

    // Input should be cleared after send
    expect(wrapper.vm.currentInput).toBe('')

    // Streaming should have started
    expect(wrapper.vm.isStreaming).toBe(true)

    // Advance timers to complete streaming
    vi.advanceTimersByTime(50 * SAMPLE_REPLIES[0].length + 100)

    // After completion: isStreaming should be false
    expect(wrapper.vm.isStreaming).toBe(false)
    // AI reply should have been pushed
    expect(wrapper.vm.messages.length).toBe(initialCount + 2)
    expect(wrapper.vm.messages[wrapper.vm.messages.length - 1].role).toBe('assistant')
  })
})
