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
  align-items: stretch;
  gap: 8px;
}

/* Element Plus 给相邻 el-button 注入 margin-left:12px（横向排列用）。
   这里是纵向堆叠，该 margin 会让 Graph/Table 比 UMAP 窄 12px 且右移，
   导致三个按钮"长度看起来不一样"。清零后配合 align-items:stretch 等宽。 */
.view-switcher :deep(.el-button + .el-button) {
  margin-left: 0;
}
</style>
