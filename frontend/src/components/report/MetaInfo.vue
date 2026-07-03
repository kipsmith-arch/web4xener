<template>
  <div
    class="meta-info"
    data-testid="meta-info"
  >
    <el-skeleton
      v-if="store.loading"
      :rows="6"
      animated
    />
    <template v-else>
      <div class="meta-row">
        <span class="meta-label">{{ $t('report.meta.organ') }}</span>
        <span class="meta-value">{{ taskDetail?.organ || '-' }}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">{{ $t('report.meta.species') }}</span>
        <span class="meta-value">{{ formattedSpecies || '-' }}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">{{ $t('report.meta.clusterKey') }}</span>
        <span class="meta-value">{{ taskDetail?.cluster_key || '-' }}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">{{ $t('report.meta.submitTime') }}</span>
        <span class="meta-value">{{ formatDate(taskDetail?.submitTime) }}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">{{ $t('report.meta.clusters') }}</span>
        <span class="meta-value">{{ store.clusters?.length ?? '-' }}</span>
      </div>
      <div class="meta-row">
        <span class="meta-label">{{ $t('report.meta.celltypes') }}</span>
        <span class="meta-value">{{ store.celltypes?.length ?? '-' }}</span>
      </div>
      <el-button
        size="small"
        data-testid="meta-download-btn"
        @click="store.handleDownload"
      >
        {{ $t('report.meta.downloadZip') }}
      </el-button>
    </template>
    <!-- Shared legend panel (single source of truth for celltype/cluster
         color mapping + tag cloud). Both SectionOverview and SectionCluster
         have their internal legend disabled via show-legend="false"). -->
    <LegendPanel />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useReportStore } from '@/stores/report'
import { formatSpecies } from '@/utils/format.js'
import LegendPanel from '@/components/report/LegendPanel.vue'

const { locale } = useI18n()
const store = useReportStore()

const taskDetail = computed(() => store.taskDetail)
const formattedSpecies = computed(() =>
  taskDetail.value?.model_species ? formatSpecies(taskDetail.value.model_species) : '-'
)

function formatDate(dateStr) {
  if (!dateStr) return '-'
  const date = new Date(dateStr)
  if (isNaN(date.getTime())) return '-'
  try {
    return date.toLocaleDateString(locale.value)
  } catch {
    return dateStr
  }
}
</script>

<style scoped>
.meta-info {
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.meta-row {
  display: flex;
  justify-content: space-between;
  font-size: var(--font-size-sm);
}
.meta-label {
  color: var(--color-text-muted);
}
.meta-value {
  color: var(--color-primary);
  font-weight: var(--font-weight-medium);
}
</style>
