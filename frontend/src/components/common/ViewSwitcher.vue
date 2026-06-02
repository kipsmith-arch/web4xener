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
  z-index: 50;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
</style>
