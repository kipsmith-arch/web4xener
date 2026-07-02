<template>
  <div
    class="report-cell"
    data-testid="section-evidence"
  >
    <div class="evidence-grid">
      <div
        class="section-placeholder"
        data-testid="evidence-table-slot"
      >
        {{ $t('report.section.evidence.title') }}
      </div>
      <div
        class="section-placeholder"
        data-testid="gene-graph-slot"
      >
        {{ $t('report.section.evidence.title') }}
      </div>
    </div>
    <!-- EvidenceTable.vue 和 GeneCelltypeGraph.vue 由 18.A3 集成轮从旧 ResultPage 迁移 -->
  </div>
</template>

<script setup>
// 占位容器 — 暂无逻辑
</script>

<style scoped>
.evidence-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  min-height: 400px;
}
</style>
