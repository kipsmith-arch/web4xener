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
      <el-button
        size="small"
        data-testid="report-export-pdf-btn"
        @click="handleExport"
      >
        <el-icon><Download /></el-icon>
        {{ $t('report.exportPDF') }}
      </el-button>
    </div>
  </div>
</template>

<script setup>
import { Download } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus'
import { useI18n } from 'vue-i18n'
import { exportFullPDF } from '@/utils/export-svg'

const { t } = useI18n()

const props = defineProps({
  taskId: { type: String, required: true },
  taskDetail: { type: Object, default: () => ({}) },
  selectedCluster: { type: String, default: null },
  clusters: { type: Array, default: () => [] },
})

defineEmits(['update:selectedCluster', 'back'])

function handleExport() {
  try {
    exportFullPDF()
  } catch (e) {
    console.error('[ReportHeader] Export failed:', e)
    ElMessage.error(t('report.exportFailed'))
  }
}
</script>

<style scoped>
.report-header {
  height: 48px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  /* Three equal columns keep the title truly centered regardless of the
     differing widths of the back button and the export button. */
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  align-items: center;
  padding: 0 var(--space-4);
  box-sizing: border-box;
}

.header-left {
  justify-self: start;
}

.header-title {
  min-width: 0;
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  color: var(--color-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-align: center;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  justify-self: end;
}

@media (max-width: 767px) {
  .report-header {
    /* Back to flex-wrap: title drops onto its own centered line instead of
       being squeezed between the buttons on narrow viewports. */
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: var(--space-2);
    padding: 0 var(--space-2);
    /* 24.B1 review deferred: at ~320px or 200% font scale the shrink-0
       actions + back button can overflow the single row. Allow the title to
       drop onto its own line instead of clipping at the page edge. */
    height: auto;
    min-height: 48px;
    padding-top: 4px;
    padding-bottom: 4px;
  }

  .header-title {
    order: 2;
    flex-basis: 100%;
    text-align: center;
  }

  .report-header .el-button {
    min-width: 44px;
    min-height: 44px;
  }
}
</style>
