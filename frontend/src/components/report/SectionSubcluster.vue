<template>
  <div
    class="report-cell report-cell-left"
    data-testid="section-subcluster"
  >
    <div class="sub-grid">
      <div
        class="section-placeholder"
        data-testid="candidate-list-1-slot"
      >
        {{ $t('report.section.subcluster.title') }}
      </div>
      <div
        class="section-placeholder"
        data-testid="candidate-list-2-slot"
      >
        {{ $t('report.section.subcluster.title') }}
      </div>
    </div>
    <!-- CandidateList.vue 由 18.B4 填充 -->
  </div>
  <div class="report-cell report-cell-right">
    <div
      class="section-placeholder"
      data-testid="subcluster-panel-slot"
    >
      {{ $t('report.section.subcluster.title') }}
    </div>
    <!-- SubclusterPanel.vue 由 18.B4 填充 -->
  </div>
</template>

<script setup>
// 占位容器 — 暂无逻辑
</script>

<style scoped>
.report-cell-left {
  min-width: 0;
}

.report-cell-right {
  min-width: 0;
}
</style>
