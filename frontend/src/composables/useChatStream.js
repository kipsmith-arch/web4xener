/**
 * useChatStream — Mock streaming chat composable.
 *
 * Provides a streaming-chat interface backed by mock AI replies (AC1-AC3).
 * The interface signature ( `{ messages, send, cleanup, isStreaming,
 * streamingMessage }` ) matches the future Epic 22.C2 real WebSocket
 * implementation so that CurtainDrawer can be swapped transparently.
 *
 * @param {Object} options
 * @param {import('@/stores/report').useReportStore} options.store — Pinia report store
 * @param {(role: 'user'|'assistant', content: string) => void} options.pushMessage — CurtainDrawer message injector
 * @param {(text: string) => Array<{type: string, id: number}>} options.parseMarkers — cluster-marker parser
 * @returns {{ messages: import('vue').Ref<Array<{role: string, content: string, id: number}>>, send: (text: string) => void, cleanup: () => void, isStreaming: import('vue').Ref<boolean>, streamingMessage: import('vue').Ref<string> }}
 */

import { ref, onMounted, onUnmounted } from 'vue'
import { getNextSampleReply } from '@/utils/chat-sample-replies.js'

/** Fixed AI narrative messages injected on first mount (AC3). */
const WELCOME_MESSAGES = [
  '该任务包含 12 个 cluster，其中 cluster 3 显示 T 细胞特征，cluster 5 显示表皮细胞特征。',
  '当前选中 cluster 0 — mesophyll 细胞，置信度 0.89。输入对话可与我交互讨论。',
]

export function useChatStream ({ store, pushMessage, parseMarkers }) {
  /** Full message history (compatible with WS future version). @type {import('vue').Ref<Array<{role:string, content:string, id:number}>>} */
  const messages = ref([])

  /** @type {import('vue').Ref<boolean>} */
  const isStreaming = ref(false)

  /** Accumulated content of the current streaming reply. @type {import('vue').Ref<string>} */
  const streamingMessage = ref('')

  /** @type {number|null} */
  let streamTimer = null

  /** Guards against stale state after unmount (AC7). */
  let _alive = true

  // ===================== Send =====================

  /**
   * Send a user message and start a mock streaming AI reply (AC2, AC4).
   * - If already streaming, the call is silently ignored (no queueing).
   * - Empty / whitespace-only input is ignored.
   * @param {string} text
   */
  function send (text) {
    if (!text || !text.trim()) return
    if (isStreaming.value) return // ignore concurrent sends

    const reply = getNextSampleReply()
    isStreaming.value = true
    streamingMessage.value = ''
    let charIndex = 0

    streamTimer = setInterval(() => {
      if (!_alive) {
        // Direct cleanup — avoid re-entering cleanup() from its own callback (patch #2)
        clearInterval(streamTimer)
        streamTimer = null
        return
      }

      if (charIndex < reply.length) {
        // Push one character at a time (~50 ms interval → typing effect)
        streamingMessage.value += reply[charIndex]
        charIndex++
        return
      }

      // ------ Streaming complete ------
      clearInterval(streamTimer)
      streamTimer = null

      // Re-check alive — component may have unmounted during this interval tick (patch #1)
      if (!_alive) return

      try {
        // 1. Push the complete assistant message
        pushMessage('assistant', reply)

        // 2. Sync to our own messages ref (interface compatibility)
        messages.value.push({
          role: 'assistant',
          content: reply,
          id: messages.value.length + 1,
        })

        // 3. Parse markers & trigger store linkage (AC6)
        const markers = parseMarkers(reply) || []
        markers.forEach((marker) => {
          if (marker.type !== 'cluster') return

          // Infer celltype from umapData (AC6 celltype resolution)
          let celltype = null
          if (store.umapData && store.umapData.length > 0) {
            const found = store.umapData.find(
              (p) => String(p.cluster) === String(marker.id)
            )
            if (found) celltype = found.celltype
          }

          // Order: setHighlight first, then selectCluster
          if (celltype) {
            store.setHighlight(celltype)
          }
          store.selectCluster(marker.id)
        })
      } finally {
        // 4. Reset streaming state (always runs — even if pushMessage/parseMarkers throws)
        isStreaming.value = false
        streamingMessage.value = ''
      }
    }, 50)
  }

  // ===================== Cleanup =====================

  /**
   * Tear down all timers and reset streaming state (AC7).
   * Safe to call multiple times.
   */
  function cleanup () {
    _alive = false
    if (streamTimer) {
      clearInterval(streamTimer)
      streamTimer = null
    }
    isStreaming.value = false
    streamingMessage.value = ''
  }

  // ===================== Lifecycle =====================

  onMounted(() => {
    _alive = true
    // Insert fixed welcome messages on first mount (AC3)
    WELCOME_MESSAGES.forEach((msg) => {
      pushMessage('assistant', msg)
      messages.value.push({
        role: 'assistant',
        content: msg,
        id: messages.value.length + 1,
      })
    })
  })

  onUnmounted(() => {
    cleanup()
  })

  // ===================== Expose =====================

  return {
    messages,
    send,
    cleanup,
    isStreaming,
    streamingMessage,
  }
}
