<template>
  <div
    class="report-header"
    data-testid="report-header"
  >
    <div class="header-left">
      <el-button
        size="small"
        data-testid="report-back-btn"
        @click="$emit('back')"
      >
        {{ $t('result.backToList') }}
      </el-button>
    </div>
    <span
      class="header-title"
      data-testid="report-header-title"
    >
      {{ $t('report.title', { label: taskDetail?.label || '' }) }}
    </span>
    <div class="header-actions">
      <el-select
        :model-value="selectedCluster"
        :placeholder="$t('report.clusterPlaceholder')"
        size="small"
        class="cluster-selector"
        data-testid="cluster-selector"
        @update:model-value="$emit('update:selectedCluster', $event)"
      >
        <el-option
          v-for="c in clusters"
          :key="c"
          :label="c"
          :value="c"
        />
      </el-select>
      <el-dropdown
        trigger="click"
        class="export-dropdown"
      >
        <el-button size="small">
          <el-icon><Download /></el-icon>
          {{ $t('report.export') }}
        </el-button>
        <template #dropdown>
          <el-dropdown-menu>
            <el-dropdown-item @click="handleExport('umap-full')">
              {{ $t('report.exportUmapFull') }}
            </el-dropdown-item>
            <el-dropdown-item @click="handleExport('umap-cluster')">
              {{ $t('report.exportUmapCluster') }}
            </el-dropdown-item>
            <el-dropdown-item @click="handleExport('graph')">
              {{ $t('report.exportGraph') }}
            </el-dropdown-item>
            <el-dropdown-item @click="handleExport('table')">
              {{ $t('report.exportTable') }}
            </el-dropdown-item>
            <el-dropdown-item
              divided
              @click="handleExport('pdf')"
            >
              {{ $t('report.exportPDF') }}
            </el-dropdown-item>
          </el-dropdown-menu>
        </template>
      </el-dropdown>
    </div>
  </div>
</template>

<script setup>
import { Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { exportUmapSvg, exportSvgFromDOM, exportFullPDF } from '@/utils/export-svg'

const props = defineProps({
  taskId: { type: String, required: true },
  taskDetail: { type: Object, default: () => ({}) },
  selectedCluster: { type: String, default: null },
  clusters: { type: Array, default: () => [] },
  umapCanvasRef: { type: Object, default: null },
  clusterUmapCanvasRef: { type: Object, default: null },
  graphSvgRef: { type: Object, default: null },
  tableSvgRef: { type: Object, default: null },
})

defineEmits(['update:selectedCluster', 'back'])

function handleExport(command) {
  try {
    switch (command) {
      case 'umap-full':
        exportUmapSvg(props.umapCanvasRef, `${props.taskId}_umap_full.svg`)
        break
      case 'umap-cluster':
        exportUmapSvg(props.clusterUmapCanvasRef, `${props.taskId}_umap_cluster_${props.selectedCluster}.svg`)
        break
      case 'graph':
        exportSvgFromDOM(props.graphSvgRef, `${props.taskId}_gene_graph.svg`)
        break
      case 'table':
        exportSvgFromDOM(props.tableSvgRef, `${props.taskId}_evidence_table.svg`)
        break
      case 'pdf':
        exportFullPDF()
        break
    }
  } catch (e) {
    console.error('[ReportHeader] Export failed:', e)
    ElMessage.error('Export failed. Please try again.')
  }
}
</script>

<style scoped>
.report-header {
  height: 48px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 var(--space-4);
  box-sizing: border-box;
}

.header-left {
  flex-shrink: 0;
}

.header-title {
  font-size: var(--font-size-base);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.cluster-selector {
  width: 140px;
}
</style>
