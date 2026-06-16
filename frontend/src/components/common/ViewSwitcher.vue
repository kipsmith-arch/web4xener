<template>
  <div
    class="view-switcher"
    data-testid="view-switcher"
  >
    <el-button
      v-for="view in views"
      :key="view"
      :type="view === activeView ? 'primary' : 'default'"
      :data-testid="`view-btn-${view}`"
      size="small"
      @click="$emit('view-change', view)"
    >
      {{ labels[view] || view }}
    </el-button>
  </div>
</template>

<script setup>
const props = defineProps({
  activeView: {
    type: String,
    required: true,
  },
  views: {
    type: Array,
    default: () => ['umap', 'graph', 'table'],
  },
})

defineEmits(['view-change'])

const labels = {
  umap: 'UMAP',
  graph: 'Graph',
  table: 'Table',
}
</script>

<style scoped>
.view-switcher {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 200;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  padding: 8px 4px;
  background: rgba(255, 255, 255, 0.85);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-md);
  backdrop-filter: blur(4px);
}

/* Element Plus injects margin-left:12px between adjacent el-buttons
   (horizontal layout). Here they stack vertically; zero it out. */
.view-switcher :deep(.el-button + .el-button) {
  margin-left: 0;
}
</style>
