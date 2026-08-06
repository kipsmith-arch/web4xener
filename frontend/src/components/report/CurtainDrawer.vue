<template>
  <!-- 边缘触发区：关闭状态时鼠标移入显示手柄；移动端为可见窄条，tap 打开全屏 -->
  <div
    v-show="!isDragging && drawerWidth === 0"
    class="curtain-edge-zone"
    role="button"
    :aria-label="t('curtain.openFullscreen')"
    tabindex="0"
    @mouseenter="handleEdgeHover"
    @mouseleave="handleEdgeLeave"
    @click="handleEdgeOpen"
    @keydown.enter.prevent="handleEdgeOpen"
    @keydown.space.prevent="handleEdgeOpen"
  >
    <div
      v-show="isHandleVisible"
      class="curtain-handle"
      @mousedown="handlePointerDown"
      @touchstart="handlePointerDown"
    />
  </div>

  <!-- 窗帘主容器 -->
  <div
    v-show="drawerWidth > 0 || isDragging"
    ref="drawerRef"
    class="curtain-drawer"
    data-testid="curtain-drawer"
    :class="{ 'curtain-drawer--dragging': isDragging }"
    :style="{ width: Math.round(drawerWidth) + 'px' }"
  >
    <!-- Story 24.B2 (AC3): mobile-only close/collapse target (≥44×44px).
         Always present in the DOM so tests can tap it; CSS shows it only on
         mobile (desktop keeps the pre-existing drag-handle affordance). -->
    <button
      class="curtain-close-btn"
      type="button"
      :aria-label="t('curtain.close')"
      data-testid="curtain-close-btn"
      @click="handleKeyboardClose"
    >
      <span aria-hidden="true">×</span>
    </button>

    <div
      class="curtain-handle curtain-handle--inline"
      :tabindex="tabIndex"
      role="slider"
      aria-label="AI 对话窗帘，拖拽调整宽度"
      aria-valuemin="0"
      :aria-valuenow="Math.round(drawerWidth)"
      :aria-valuemax="Math.round(getMaxWidth())"
      @mousedown="handlePointerDown"
      @touchstart="handlePointerDown"
      @keydown.enter.prevent="handleKeyboardOpen"
      @keydown.space.prevent="handleKeyboardOpen"
      @keydown.escape.prevent="handleKeyboardClose"
    />

    <div
      ref="curtainContentRef"
      class="curtain-content"
      @scroll="handleContentScroll"
    >
      <div class="curtain-messages">
        <div
          v-for="msg in messages"
          :key="msg.id"
          :class="['curtain-message', `curtain-message--${msg.role}`]"
        >
          <div class="curtain-message-content">
            {{ msg.content }}
          </div>
        </div>

        <!-- 流式消息渲染区域 (AC5) -->
        <div
          v-if="isStreaming"
          class="curtain-streaming"
        >
          <!-- 等待首 token → 打字指示器 -->
          <div
            v-if="!streamingMessage.length"
            class="curtain-typing-indicator"
          >
            <span class="dot" /><span class="dot" /><span class="dot" />
          </div>
          <!-- 正在流式渲染 -->
          <div
            v-else
            class="curtain-message curtain-message--assistant"
          >
            <div class="curtain-message-content">
              {{ streamingMessage }}<span class="curtain-streaming-cursor">&#9608;</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 新消息跳转提示 -->
      <div
        v-if="!isAtBottom"
        class="curtain-new-messages-hint"
        @click="scrollToBottom"
      >
        {{ t('curtain.newMessages') }}
      </div>

      <!-- 输入区域 (AC4) -->
      <div class="curtain-input-area">
        <input
          v-model="currentInput"
          class="curtain-input"
          :placeholder="t('curtain.placeholder')"
          :disabled="isStreaming"
          @keydown.enter.prevent="handleSend"
        >
        <button
          class="curtain-send-btn"
          :disabled="isStreaming || !currentInput.trim()"
          @click="handleSend"
        >
          {{ t('curtain.send') }}
        </button>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import { useI18n } from 'vue-i18n'
import { parseMarkers } from '@/utils/parse-markers.js'
import { useChatStream } from '@/composables/useChatStream.js'
import { useReportStore } from '@/stores/report.js'
import { useBreakpoint } from '@/composables/useBreakpoint'

const { t } = useI18n()
const { isMobile } = useBreakpoint()

/**
 * @typedef {Object} DrawerMessage
 * @property {string} role - 'user' | 'assistant'
 * @property {string} content - Message text
 * @property {number} id - Monotonic unique ID
 */

const VALID_ROLES = ['user', 'assistant']
const MAX_MESSAGES = 100

const props = defineProps({
  visible: {
    type: Boolean,
    default: false,
  },
  minWidth: {
    type: Number,
    default: 320,
    validator: (v) => v > 0,
  },
  maxWidth: {
    type: Number,
    default: () => window.innerWidth * 0.6,
    validator: (v) => v > 0,
  },
})

// ===================== Internal State =====================
/** @type {import('vue').Ref<number>} */
const drawerWidth = ref(props.visible ? props.maxWidth : 0)
/** @type {import('vue').Ref<Array<DrawerMessage>>} */
const messages = ref([])

// ===================== Dragging State =====================
/** @type {import('vue').Ref<boolean>} */
const isDragging = ref(false)
/** @type {import('vue').Ref<boolean>} */
const isHandleVisible = ref(false)
let handleHoverTimer = null

/** Tracks whether the current drag originated from a touch event
 *  to ignore the synthetic mousedown that follows touchstart. */
let currentDragIsTouch = false

let _msgCounter = 0

const tabIndex = ref(0)
const drawerRef = ref(null)

// ===================== Chat / Input State =====================
/** @type {import('vue').Ref<string>} */
const currentInput = ref('')
const curtainContentRef = ref(null)
/** @type {import('vue').Ref<boolean>} */
const isAtBottom = ref(true)

// ===================== Pinia Store =====================
const store = useReportStore()

// ===================== useChatStream =====================
const {
  send: chatSend,
  isStreaming,
  streamingMessage,
} = useChatStream({ store, pushMessage, parseMarkers })

// ===================== Edge Zone =====================
function handleEdgeHover () {
  if (handleHoverTimer) clearTimeout(handleHoverTimer)
  isHandleVisible.value = true
}

function handleEdgeLeave () {
  // Delay hiding so user can move to the handle
  if (handleHoverTimer) clearTimeout(handleHoverTimer)
  handleHoverTimer = setTimeout(() => {
    if (!isDragging.value) {
      isHandleVisible.value = false
    }
  }, 300)
}

// Story 24.B2 (AC3): tap/click the collapsed narrow strip → open fullscreen
// (getMaxWidth() returns window.innerWidth on mobile).
// Patch P5 (AC5): mobile-only — desktop keeps the pre-existing inert strip
// (hover-reveal handle + drag are unchanged), so clicking the 20px desktop
// strip does not change the desktop interaction model.
function handleEdgeOpen () {
  if (!isMobile.value) return
  if (drawerWidth.value === 0) {
    drawerWidth.value = getMaxWidth()
  }
}

// ===================== Keyboard Accessibility =====================
function handleKeyboardOpen () {
  if (drawerWidth.value === 0) {
    drawerWidth.value = getMaxWidth()
  }
}

function handleKeyboardClose () {
  if (drawerWidth.value > 0) {
    drawerWidth.value = 0
  }
}

// ===================== Drag Logic =====================
function handlePointerDown (e) {
  // Ignore synthetic mousedown generated after a touchstart (300ms delay)
  if (e.type === 'mousedown' && currentDragIsTouch) {
    return
  }

  if (e.type === 'touchstart') {
    currentDragIsTouch = true
  }

  if (e.type === 'mousedown') {
    // Patch P10: preventDefault only for mouse (avoids text selection during
    // drag). On touch the handle's `touch-action: none` already suppresses
    // scroll/pan, and a touchstart preventDefault would swallow the
    // synthesized click that `handleEdgeOpen` relies on when the tap lands on
    // the visible inner handle of the collapsed strip.
    e.preventDefault()
  }
  e.stopPropagation()
  isDragging.value = true
  isHandleVisible.value = true

  // Mouse events
  document.addEventListener('mousemove', handleMouseMove)
  document.addEventListener('mouseup', handlePointerUp)

  // Touch events. touchcancel (system-level: notification / edge gesture /
  // incoming call) must end the drag too — otherwise isDragging stays true
  // and the drawer is stuck mid-gesture (24.0 review deferred, fixed).
  document.addEventListener('touchmove', handleTouchMove, { passive: true })
  document.addEventListener('touchend', handlePointerUp)
  document.addEventListener('touchcancel', handlePointerUp)
}

function handleMouseMove (e) {
  if (!isDragging.value) return
  updateDrawerWidth(e.clientX)
}

function handleTouchMove (e) {
  if (!isDragging.value) return
  // Pinch guard (24.B2 review deferred): a second finger mid-drag would make
  // updateDrawerWidth read e.touches[0] and jump the width. Ignore multi-touch
  // moves so the width stays where the drag left it.
  if (e.touches.length > 1) return
  const touch = e.touches[0]
  if (touch) {
    updateDrawerWidth(touch.clientX)
  }
}

function updateDrawerWidth (clientX) {
  if (typeof clientX !== 'number' || Number.isNaN(clientX)) return
  const newWidth = window.innerWidth - clientX
  // Clamp between 0 and maxWidth during drag
  drawerWidth.value = Math.max(0, Math.min(Math.round(newWidth), getMaxWidth()))
}

function handlePointerUp () {
  if (!isDragging.value) return
  isDragging.value = false
  currentDragIsTouch = false

  // Snap check
  snapDrawer()

  // Cleanup document listeners
  document.removeEventListener('mousemove', handleMouseMove)
  document.removeEventListener('mouseup', handlePointerUp)
  document.removeEventListener('touchmove', handleTouchMove)
  document.removeEventListener('touchend', handlePointerUp)
  document.removeEventListener('touchcancel', handlePointerUp)

  // Edge zone handle visibility cleanup
  if (handleHoverTimer) clearTimeout(handleHoverTimer)
  handleHoverTimer = setTimeout(() => {
    if (drawerWidth.value === 0) {
      isHandleVisible.value = false
    }
  }, 300)
}

// ===================== Snap Logic =====================
function snapDrawer () {
  const mw = getMaxWidth()
  if (isMobile.value) {
    // Story 24.B2 (AC3): mobile fullscreen only — a release never leaves a
    // partial width (open → snap to full viewport, otherwise stay closed).
    if (drawerWidth.value > 0 && drawerWidth.value !== mw) {
      drawerWidth.value = mw
    }
    return
  }
  if (drawerWidth.value > 0 && drawerWidth.value < props.minWidth) {
    drawerWidth.value = 0
  } else if (drawerWidth.value > mw) {
    drawerWidth.value = mw
  }
}

function getMaxWidth () {
  // Story 24.B2 (AC3): mobile fullscreen — the drawer covers the whole viewport.
  if (isMobile.value) return window.innerWidth
  return Math.min(props.maxWidth, window.innerWidth * 0.6)
}

// ===================== Click Outside =====================
function handleDocumentPointerDown (e) {
  if (drawerWidth.value === 0 || isDragging.value) return
  if (drawerRef.value && !drawerRef.value.contains(e.target)) {
    drawerWidth.value = 0
  }
}

// ===================== Window Resize =====================
function handleWindowResize () {
  const mw = getMaxWidth()
  if (isMobile.value) {
    // Patch P2 (AC3 fullscreen invariant): after rotation / URL-bar resize an
    // open mobile drawer always re-snaps to the new full viewport width —
    // clamping down alone leaves a partial-width drawer (e.g. 390→844 portrait
    // → landscape) with no tap recovery (the edge zone stays hidden).
    if (drawerWidth.value > 0) drawerWidth.value = mw
    return
  }
  if (drawerWidth.value > mw) {
    drawerWidth.value = mw
  }
}

// ===================== Chat Input =====================
/**
 * Send the current input text and clear the input field (AC4).
 * Empty or streaming guards are handled inside `chatSend`.
 */
function handleSend () {
  const text = currentInput.value
  if (!text || !text.trim()) return
  if (isStreaming.value) return

  // Push user message into the list (use trimmed text — patch #9)
  pushMessage('user', text.trim())
  currentInput.value = ''

  // Trigger mock AI streaming reply
  chatSend(text)
}

// ===================== Auto-Scroll =====================
/**
 * Scroll the .curtain-content element to its bottom.
 * Called after new content arrives during streaming (AC5.4).
 */
function scrollToBottom () {
  nextTick(() => {
    if (!isAtBottom.value) return // User scrolled up during microtask gap — don't fight (patch #10)
    const el = curtainContentRef.value
    if (el) {
      el.scrollTop = el.scrollHeight
    }
  })
}

/**
 * Handle scroll events on the content container (AC5.4, AC5.5).
 * Determines whether the user is at the bottom of the scroll area.
 */
function handleContentScroll () {
  const el = curtainContentRef.value
  if (!el) return
  const threshold = 60
  isAtBottom.value = el.scrollHeight - el.scrollTop - el.clientHeight < threshold
}

// Watch streamingMessage → auto-scroll if user is at bottom (skip empty reset — patch #5)
watch(streamingMessage, (newVal) => {
  if (isAtBottom.value && newVal.length > 0) {
    scrollToBottom()
  }
})

// ===================== Watchers =====================
watch(() => props.visible, (newVal) => {
  if (newVal) {
    drawerWidth.value = getMaxWidth()
  } else {
    drawerWidth.value = 0
  }
})

// Watch drawerWidth for snap (also handles AC5 snap condition).
// Mobile fullscreen is exempt: snapDrawer handles full-vs-closed, and the
// fullscreen width may legally be below props.minWidth on narrow phones.
watch(drawerWidth, (newVal) => {
  if (isMobile.value) return
  if (newVal > 0 && newVal < props.minWidth && !isDragging.value) {
    drawerWidth.value = 0
  }
})

// Watch minWidth/maxWidth consistency
watch([() => props.minWidth, () => props.maxWidth], ([min, max]) => {
  if (min > max && drawerWidth.value > 0) {
    drawerWidth.value = 0
  }
})

// ===================== Lifecycle =====================
onMounted(() => {
  document.addEventListener('mousedown', handleDocumentPointerDown)
  document.addEventListener('touchstart', handleDocumentPointerDown, { passive: true })
  window.addEventListener('resize', handleWindowResize)
})

onUnmounted(() => {
  document.removeEventListener('mousemove', handleMouseMove)
  document.removeEventListener('mouseup', handlePointerUp)
  document.removeEventListener('touchmove', handleTouchMove)
  document.removeEventListener('touchend', handlePointerUp)
  document.removeEventListener('touchcancel', handlePointerUp)
  document.removeEventListener('mousedown', handleDocumentPointerDown)
  document.removeEventListener('touchstart', handleDocumentPointerDown, { passive: true })
  window.removeEventListener('resize', handleWindowResize)
  if (handleHoverTimer) clearTimeout(handleHoverTimer)
  // useChatStream cleanup is handled by its own onUnmounted
})

// ===================== Expose Methods =====================
/**
 * Push a message to the messages array (AC4, AC5).
 * Enforces MAX_MESSAGES limit — oldest messages are removed when exceeded.
 * @param {'user' | 'assistant'} role
 * @param {string} content
 */
function pushMessage (role, content) {
  if (!VALID_ROLES.includes(role)) return
  if (typeof content === 'string' && content.length > 10000) {
    content = content.slice(0, 10000) + '…'
  }
  _msgCounter++
  messages.value.push({
    role,
    content,
    id: _msgCounter,
  })

  // Enforce MAX_MESSAGES cap, protecting first 2 welcome messages from eviction (patch #4)
  if (messages.value.length > MAX_MESSAGES) {
    const overflow = messages.value.length - MAX_MESSAGES
    const spliceStart = Math.min(2, messages.value.length - 1)
    messages.value.splice(spliceStart, overflow)
  }
}

defineExpose({
  pushMessage,
  parseMarkers,
  chatSend: chatSend,
  isStreaming,
  streamingMessage,
})
</script>

<style scoped>
/* ===================== Edge Zone ===================== */
.curtain-edge-zone {
  position: fixed;
  right: 0;
  top: 0;
  width: 20px;
  height: 100vh;
  z-index: 199;
}

/* ===================== Drawer Container ===================== */
.curtain-drawer {
  position: fixed;
  right: 0;
  top: 0;
  height: 100vh;
  height: 100dvh; /* Story 24.B2: mobile URL-bar safe fallback */
  z-index: 200;
  background: var(--color-curtain-bg, rgba(255, 255, 255, 0.15));
  backdrop-filter: var(--curtain-blur, blur(20px));
  -webkit-backdrop-filter: var(--curtain-blur, blur(20px));
  border-left: 1px solid var(--color-curtain-border, rgba(255, 255, 255, 0.25));
  box-shadow: var(--shadow-curtain, -4px 0 24px rgba(15, 23, 42, 0.08));
  transition: width 0.05s linear;
  display: flex;
  overflow: hidden;
}

/* Story 24.B2 (AC3): mobile-only close/collapse button (≥44×44px). Hidden on
   desktop so the pre-existing drag-handle interaction is unchanged. */
.curtain-close-btn {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 10;
  width: 44px;
  height: 44px;
  display: none;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 6px;
  background: transparent;
  color: var(--color-text, #1E293B);
  font-size: 20px;
  line-height: 1;
  cursor: pointer;
}

.curtain-close-btn:hover {
  background: var(--color-border, #E2E8F0);
}

/* Story 24.B2 (AC3): mobile fullscreen drawer — the collapsed edge strip is a
   visible ≥44px tap target, and the input / send button reach ≥44px (WCAG
   2.5.5). Desktop (≥768px) keeps the pre-existing 20px hover strip. */
@media (max-width: 767px) {
  .curtain-edge-zone {
    width: 44px;
  }

  .curtain-close-btn {
    display: flex;
  }

  .curtain-input,
  .curtain-send-btn {
    min-height: 44px;
  }
}

/* Remove transition during active drag to prevent lag */
.curtain-drawer--dragging {
  transition: none;
}

/* ===================== Handle ===================== */
.curtain-handle {
  position: absolute;
  left: -4px;
  top: 0;
  width: 8px;
  height: 100%;
  cursor: col-resize;
  background: var(--color-curtain-handle, rgba(13, 115, 119, 0.3));
  transition: width 0.2s ease, background 0.2s ease;
  z-index: 1;
  touch-action: none;
}

.curtain-handle:hover,
.curtain-handle:focus-visible,
.curtain-handle--active {
  width: 12px;
  background: var(--color-curtain-handle-hover, rgba(13, 115, 119, 0.6));
  outline: none;
}

.curtain-handle--inline {
  /* Inside the drawer, positioned at the left edge */
  left: 0;
}

/* ===================== Content Area ===================== */
.curtain-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 16px;
  overflow-y: auto;
  min-width: 0;
}

.curtain-messages {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.curtain-message {
  max-width: 100%;
}

.curtain-message--user {
  align-self: flex-end;
}

.curtain-message--assistant {
  align-self: flex-start;
}

.curtain-message-content {
  padding: 8px 12px;
  border-radius: 8px;
  font-size: var(--font-size-md);
  line-height: 1.5;
  word-break: break-word;
}

.curtain-message--user .curtain-message-content {
  background: var(--color-primary, #0D7377);
  color: #FFFFFF;
}

.curtain-message--assistant .curtain-message-content {
  background: var(--color-surface, #FFFFFF);
  color: #1E293B;
  border: 1px solid var(--color-border, #E2E8F0);
}

/* ===================== Streaming Area (AC5) ===================== */
.curtain-streaming {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

/* ===================== Typing Indicator (AC5.1) ===================== */
.curtain-typing-indicator {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 8px 12px;
}

.curtain-typing-indicator .dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--color-text-secondary, #94A3B8);
  animation: curtain-dot-pulse 1.4s ease-in-out infinite;
}

.curtain-typing-indicator .dot:nth-child(2) {
  animation-delay: 0.2s;
}

.curtain-typing-indicator .dot:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes curtain-dot-pulse {
  0%, 60%, 100% {
    opacity: 0.3;
    transform: scale(0.8);
  }
  30% {
    opacity: 1;
    transform: scale(1.1);
  }
}

/* ===================== Streaming Cursor (AC5.3) ===================== */
.curtain-streaming-cursor {
  animation: curtain-cursor-blink 1s step-end infinite;
  color: var(--color-streaming-cursor, #0D7377);
}

@keyframes curtain-cursor-blink {
  0%, 50% {
    opacity: 1;
  }
  51%, 100% {
    opacity: 0;
  }
}

/* ===================== New Messages Hint (AC5.5) ===================== */
.curtain-new-messages-hint {
  text-align: center;
  font-size: var(--font-size-sm);
  color: var(--color-primary, #0D7377);
  cursor: pointer;
  padding: 4px 0;
  user-select: none;
}

.curtain-new-messages-hint:hover {
  text-decoration: underline;
}

/* ===================== Input Area (AC4) ===================== */
.curtain-input-area {
  display: flex;
  gap: 8px;
  padding-top: 12px;
  border-top: 1px solid var(--color-curtain-border, rgba(255, 255, 255, 0.25));
  margin-top: 12px;
  flex-shrink: 0;
}

.curtain-input {
  flex: 1;
  padding: 8px 12px;
  border: 1px solid var(--color-curtain-border, rgba(255, 255, 255, 0.25));
  border-radius: 6px;
  font-size: var(--font-size-md);
  background: var(--color-surface, #FFFFFF);
  color: var(--color-text, #1E293B);
  outline: none;
  transition: border-color 0.2s ease;
}

.curtain-input:focus {
  border-color: var(--color-primary, #0D7377);
}

.curtain-input:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.curtain-send-btn {
  padding: 8px 16px;
  border: none;
  border-radius: 6px;
  font-size: var(--font-size-md);
  background: var(--color-primary, #0D7377);
  color: #FFFFFF;
  cursor: pointer;
  transition: background 0.2s ease;
  white-space: nowrap;
}

.curtain-send-btn:hover:not(:disabled) {
  background: var(--color-primary-hover, #095B5E);
}

.curtain-send-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
</style>
