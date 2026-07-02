<template>
  <!-- 边缘触发区：关闭状态时鼠标移入显示手柄 -->
  <div
    v-show="!isDragging && drawerWidth === 0"
    class="curtain-edge-zone"
    @mouseenter="handleEdgeHover"
    @mouseleave="handleEdgeLeave"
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
    :class="{ 'curtain-drawer--dragging': isDragging }"
    :style="{ width: Math.round(drawerWidth) + 'px' }"
  >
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

    <div class="curtain-content">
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
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { parseMarkers } from '@/utils/parse-markers.js'

/**
 * @typedef {Object} DrawerMessage
 * @property {string} role - 'user' | 'assistant'
 * @property {string} content - Message text
 * @property {number} id - Monotonic unique ID
 */

const VALID_ROLES = ['user', 'assistant']

const props = defineProps({
  visible: {
    type: Boolean,
    default: true
  },
  minWidth: {
    type: Number,
    default: 320,
    validator: (v) => v > 0
  },
  maxWidth: {
    type: Number,
    default: () => window.innerWidth * 0.6,
    validator: (v) => v > 0
  }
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

  e.preventDefault()
  e.stopPropagation()
  isDragging.value = true
  isHandleVisible.value = true

  // Mouse events
  document.addEventListener('mousemove', handleMouseMove)
  document.addEventListener('mouseup', handlePointerUp)

  // Touch events
  document.addEventListener('touchmove', handleTouchMove, { passive: true })
  document.addEventListener('touchend', handlePointerUp)
}

function handleMouseMove (e) {
  if (!isDragging.value) return
  updateDrawerWidth(e.clientX)
}

function handleTouchMove (e) {
  if (!isDragging.value) return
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
  if (drawerWidth.value > 0 && drawerWidth.value < props.minWidth) {
    drawerWidth.value = 0
  } else if (drawerWidth.value > mw) {
    drawerWidth.value = mw
  }
}

function getMaxWidth () {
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
  if (drawerWidth.value > mw) {
    drawerWidth.value = mw
  }
}

// ===================== Watchers =====================
watch(() => props.visible, (newVal) => {
  if (newVal) {
    drawerWidth.value = getMaxWidth()
  } else {
    drawerWidth.value = 0
  }
})

// Watch drawerWidth for snap (also handles AC5 snap condition)
watch(drawerWidth, (newVal) => {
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
  document.removeEventListener('mousedown', handleDocumentPointerDown)
  document.removeEventListener('touchstart', handleDocumentPointerDown)
  window.removeEventListener('resize', handleWindowResize)
  if (handleHoverTimer) clearTimeout(handleHoverTimer)
})

// ===================== Expose Methods =====================
/**
 * Push a message to the messages array.
 * @param {'user' | 'assistant'} role
 * @param {string} content
 */
function pushMessage (role, content) {
  if (!VALID_ROLES.includes(role)) return
  _msgCounter++
  messages.value.push({
    role,
    content,
    id: _msgCounter
  })
}

defineExpose({
  pushMessage,
  parseMarkers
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
  font-size: 14px;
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
</style>
