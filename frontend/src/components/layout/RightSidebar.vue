<template>
  <div
    class="right-sidebar"
    data-testid="right-sidebar"
  >
    <TaskForm
      v-if="!selectedTask"
      :is-logged-in="isLoggedIn"
      @submit-success="emit('submit-success')"
    />
    <TaskDetail
      v-else
      :task="selectedTask"
      :is-logged-in="isLoggedIn"
      :toggle-loading="toggleLoading"
      :is-task-owner="isTaskOwner"
      @visibility-change="(payload) => emit('visibility-change', payload)"
    />
  </div>
</template>

<script setup>
import TaskForm from '@/components/task/TaskForm.vue'
import TaskDetail from '@/components/task/TaskDetail.vue'

defineProps({
  selectedTask: { type: Object, default: null },
  isLoggedIn: { type: Boolean, default: false },
  toggleLoading: { type: Object, default: () => ({}) },
  isTaskOwner: { type: Function, default: () => false },
})

const emit = defineEmits(['submit-success', 'visibility-change'])
</script>

<style scoped>
.right-sidebar {
  width: 400px;
  flex-shrink: 0;
  border-left: 1px solid var(--color-border);
  box-shadow: var(--shadow-sm);
  overflow-y: auto;
  background: var(--color-surface);
  height: 100%;
}

/* Tablet (768–1023px): scale proportionally (400px → 40%) so the center-area
   keeps a usable width instead of collapsing after min-width:1024px removal.
   Review 24.A1 — decision → patch. */
@media (min-width: 768px) and (max-width: 1023px) {
  .right-sidebar {
    width: 40%;
  }
}

/* Mobile (<768px): full-width block stacked below the center-area instead of
   a fixed 400px right column. Natural height lets the page scroll. Story
   24.A1 (AC1 / Task 3). */
@media (max-width: 767px) {
  .right-sidebar {
    width: 100%;
    height: auto;
    border-left: none;
    border-top: 1px solid var(--color-border);
    overflow-y: visible;
  }
}
</style>
