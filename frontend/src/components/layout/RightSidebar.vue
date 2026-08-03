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
</style>
