<template>
  <div
    ref="drawerRef"
    class="left-sidebar"
    :class="{ 'left-sidebar--open': mobileOpen }"
    :role="mobileOpen ? 'dialog' : undefined"
    :aria-modal="mobileOpen ? 'true' : undefined"
    :aria-label="mobileOpen ? t('task.list.toggle') : undefined"
    data-testid="left-sidebar"
  >
    <div class="sidebar-header">
      <el-button
        type="primary"
        class="submit-btn"
        data-testid="sidebar-submit-btn"
        @click="emit('submit-click')"
      >
        {{ t('task.list.submitNew') }}
      </el-button>
      <button
        ref="closeBtnRef"
        class="drawer-close-btn"
        type="button"
        data-testid="drawer-close-btn"
        :aria-label="t('task.list.close')"
        @click="emit('mobile-close')"
      >
        ✕
      </button>
    </div>
    <div
      v-loading="loading"
      class="task-list"
      :element-loading-text="t('common.loading')"
    >
      <div
        v-if="!loading && tasks.length === 0"
        class="empty-tasks"
      >
        <el-empty
          :image-size="60"
          :description="t('task.list.empty')"
        />
      </div>
      <div
        v-for="task in tasks"
        :key="task.task_id || task.label"
        class="task-item"
        :class="[
          'task-card',
          task.visibility ? `task-card--${task.visibility}` : '',
          { 'task-item--selected': isSelected(task) },
        ]"
        :data-testid="'task-item-' + (task.task_id != null ? task.task_id : task.label)"
        @click="emit('task-select', task)"
      >
        <div
          class="task-item__status-dot"
          :class="'status-' + task.status"
        />
        <div class="task-item__info">
          <div class="task-item__label">
            {{ task.label }}
          </div>
          <div class="task-item__meta">
            <span class="task-item__time">{{ formatTime(task.submitTime) }}</span>
            <span
              v-if="task.visibility != null"
              class="task-item__visibility"
              :class="'visibility-' + task.visibility"
              data-testid="visibility-tag"
            >
              {{ task.visibility === 'private' ? t('common.private') : t('common.public') }}
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onUnmounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatTime } from '@/utils/format.js'

const props = defineProps({
  tasks: { type: Array, default: () => [] },
  selectedTaskId: { type: [Number, String], default: null },
  loading: { type: Boolean, default: false },
  mobileOpen: { type: Boolean, default: false },
})

const emit = defineEmits(['task-select', 'submit-click', 'mobile-close'])
const { t } = useI18n()

function isSelected(task) {
  if (props.selectedTaskId == null) return false
  return String(task.task_id) === String(props.selectedTaskId) || task.label === props.selectedTaskId
}

// ===================== Mobile drawer a11y (24.A1 review deferred) ==========
// The drawer is a plain fixed div on mobile; these add the modal-dialog
// behaviours that were out of AC scope but expected of a drawer:
//   - ESC closes (emits mobile-close)
//   - Tab is trapped inside the drawer while it is open
//   - the close button receives focus when the drawer opens
//   - body scroll is locked while the drawer is open
const drawerRef = ref(null)
const closeBtnRef = ref(null)

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ')

function handleDrawerKeydown(e) {
  if (e.key === 'Escape') {
    e.preventDefault()
    emit('mobile-close')
    return
  }
  if (e.key !== 'Tab') return
  const root = drawerRef.value
  if (!root) return
  const focusables = Array.from(root.querySelectorAll(FOCUSABLE_SELECTOR))
  if (focusables.length === 0) return
  const first = focusables[0]
  const last = focusables[focusables.length - 1]
  const active = document.activeElement
  const inside = root.contains(active)
  if (e.shiftKey) {
    if (!inside || active === first) {
      e.preventDefault()
      last.focus()
    }
  } else if (!inside || active === last) {
    e.preventDefault()
    first.focus()
  }
}

watch(
  () => props.mobileOpen,
  (open) => {
    if (open) {
      window.addEventListener('keydown', handleDrawerKeydown)
      document.body.style.overflow = 'hidden'
      closeBtnRef.value?.focus()
    } else {
      window.removeEventListener('keydown', handleDrawerKeydown)
      document.body.style.overflow = ''
    }
  },
  { immediate: true },
)

onUnmounted(() => {
  window.removeEventListener('keydown', handleDrawerKeydown)
  document.body.style.overflow = ''
})
</script>

<style scoped>
.left-sidebar {
  width: 240px;
  flex-shrink: 0;
  border-right: 1px solid var(--color-border);
  display: flex;
  flex-direction: column;
  background: var(--color-surface);
  height: 100%;
  overflow: clip;
}

/* Tablet (768–1023px): scale proportionally (240px → 24%) so the center-area
   keeps a usable width instead of collapsing after min-width:1024px removal.
   Review 24.A1 — decision → patch. */
@media (min-width: 768px) and (max-width: 1023px) {
  .left-sidebar {
    width: 24%;
  }
}

/* Mobile (<768px): the sidebar becomes a fixed drawer that slides in from
   the left. Closed state is off-screen + visibility:hidden so a11y tooling
   and tests treat it as truly hidden. Story 24.A1 (AC1 / Task 2). */
@media (max-width: 767px) {
  .left-sidebar {
    position: fixed;
    top: 60px;
    bottom: 0;
    left: 0;
    width: 280px;
    z-index: 90;
    height: auto;
    transform: translateX(-100%);
    visibility: hidden;
    transition: transform var(--transition-normal), visibility 0s linear 200ms;
  }

  .left-sidebar--open {
    transform: translateX(0);
    visibility: visible;
    transition: transform var(--transition-normal), visibility 0s linear 0s;
  }
}

.sidebar-header {
  padding: var(--space-4);
  flex-shrink: 0;
  position: relative;
}

.submit-btn {
  width: 100%;
  background-color: var(--color-primary);
  border-color: var(--color-primary);
}

.drawer-close-btn {
  display: none;
  position: absolute;
  top: 4px;
  right: 4px;
  width: 44px;
  height: 44px;
  border: none;
  background: transparent;
  border-radius: var(--radius-md);
  color: var(--color-text-secondary);
  font-size: var(--font-size-lg);
  cursor: pointer;
  align-items: center;
  justify-content: center;
  transition: background-color var(--transition-fast), color var(--transition-fast);
}

.drawer-close-btn:hover {
  background: var(--color-primary-light);
  color: var(--color-primary);
}

/* Mobile-only: close button + task items reach ≥44px touch targets. */
@media (max-width: 767px) {
  .drawer-close-btn {
    display: inline-flex;
  }

  .submit-btn {
    min-height: 44px;
  }

  .task-item {
    min-height: 44px;
  }
}

.task-list {
  flex: 1;
  overflow-y: auto;
  padding: 0 var(--space-2);
}

.task-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 8px;
  border-left: 3px solid transparent;
  cursor: pointer;
  transition: background-color var(--transition-fast);
  border-radius: 0 var(--radius-sm) var(--radius-sm) 0;
  margin-bottom: 2px;
}

.task-item:hover {
  background-color: var(--color-bg);
}

.task-item--selected {
  border-left-color: var(--color-primary);
  background-color: var(--color-primary-light);
}

.task-item--selected:hover {
  background-color: var(--color-primary-light);
}

.task-item__status-dot {
  width: 10px;
  height: 10px;
  border-radius: var(--radius-full);
  flex-shrink: 0;
}

.status-finished { background-color: var(--color-status-finished); }
.status-failed { background-color: var(--color-status-failed); }
.status-running { background-color: var(--color-status-running); animation: pulse 1.5s ease-in-out infinite; }
.status-queued { background-color: var(--color-status-queued); }
.status-timeout { background-color: var(--color-status-timeout); }

@keyframes pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.3; }
}

.task-item__info {
  flex: 1;
  min-width: 0;
}

.task-item__label {
  font-size: var(--font-size-sm);
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.task-item__time {
  font-size: var(--font-size-xs);
  color: var(--color-text-muted);
}

.task-item__meta {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
}

.task-item__visibility {
  font-size: var(--font-size-xs);
  padding: 0 4px;
  border-radius: var(--radius-sm);
  line-height: 1.4;
}

.visibility-public {
  color: var(--color-text-muted);
  background: var(--color-border-light);
}

.visibility-private {
  color: var(--color-primary);
  background: var(--color-primary-light);
}

.empty-tasks {
  padding: 40px 0;
}
</style>
