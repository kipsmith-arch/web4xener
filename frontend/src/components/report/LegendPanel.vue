<template>
  <div
    class="legend-panel"
    data-testid="legend-panel"
  >
    <div class="legend-tabs">
      <el-radio-group
        :model-value="store.legendMode"
        size="small"
        @update:model-value="onTab"
      >
        <el-radio-button value="celltype">
          {{ t('report.legend.tabCelltype') }}
        </el-radio-button>
        <el-radio-button value="cluster">
          {{ t('report.legend.tabCluster') }}
        </el-radio-button>
      </el-radio-group>
      <span
        v-if="hasActiveHighlight"
        class="legend-clear"
        data-testid="legend-clear"
        @click="clear"
      >
        {{ t('report.legend.clear') }}
      </span>
      <el-button
        size="small"
        text
        :icon="Download"
        class="legend-export-btn"
        data-testid="legend-export-btn"
        @click="handleExportLegend"
      />
    </div>

    <div
      v-if="store.legendMode === 'celltype' && store.celltypes.length > 0"
      class="legend-tag-cloud"
      data-testid="legend-tag-cloud"
    >
      <button
        v-for="ct in store.celltypes"
        :key="ct"
        :data-testid="`legend-tag-${ct}`"
        class="legend-tag"
        :class="{ 'legend-tag-active': ct === store.activeHighlight }"
        :style="{ '--tag-color': store.celltypeColorMap[ct] || '#999' }"
        @click="onCelltypeClick(ct)"
      >
        <span class="legend-tag-dot" />
        <span class="legend-tag-label">{{ ct }}</span>
      </button>
    </div>

    <div
      v-else-if="store.legendMode === 'cluster' && store.clusters.length > 0"
      class="legend-tag-cloud"
      data-testid="legend-tag-cloud"
    >
      <button
        v-for="c in store.clusters"
        :key="c"
        :data-testid="`legend-tag-${c}`"
        class="legend-tag"
        :class="{ 'legend-tag-active': c === store.legendClusterHighlight }"
        :style="{ '--tag-color': store.clusterColorMap[c] || '#999' }"
        @click="onClusterClick(c)"
      >
        <span class="legend-tag-dot" />
        <span class="legend-tag-label">{{ c }}</span>
      </button>
    </div>

    <el-empty
      v-else
      :description="t('report.legend.empty')"
      class="legend-empty"
    />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useReportStore } from '@/stores/report'
import { Download } from '@element-plus/icons-vue'

const { t } = useI18n()
const store = useReportStore()

const hasActiveHighlight = computed(() =>
  store.legendMode === 'celltype'
    ? !!store.activeHighlight
    : !!store.legendClusterHighlight
)

function onTab(mode) {
  store.setLegendMode(mode)
}

function onCelltypeClick(ct) {
  store.setHighlight(store.activeHighlight === ct ? null : ct)
}

function onClusterClick(c) {
  store.setClusterLegendHighlight(c)
}

function clear() {
  if (store.legendMode === 'celltype') {
    store.setHighlight(null)
  } else {
    store.setClusterLegendHighlight(null)
  }
}

function escapeXml(str) {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;')
}

function handleExportLegend() {
  const isCelltype = store.legendMode === 'celltype'
  const items = isCelltype ? store.celltypes : store.clusters
  const colorMap = isCelltype ? store.celltypeColorMap : store.clusterColorMap
  if (!items || items.length === 0) return

  const itemHeight = 24
  const dotRadius = 5
  const padding = 10
  const labelOffset = 22
  const charWidth = 7
  let maxLabelW = 0
  items.forEach(item => {
    const w = String(item).length * charWidth
    if (w > maxLabelW) maxLabelW = w
  })
  const legendW = Math.max(120, padding + dotRadius * 2 + 6 + maxLabelW + padding)
  const legendH = padding + items.length * itemHeight + padding

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${legendW} ${legendH}" width="${legendW}" height="${legendH}">`
  svg += `<rect width="${legendW}" height="${legendH}" fill="#fff" rx="4" />`
  items.forEach((item, i) => {
    const y = padding + i * itemHeight + itemHeight / 2
    const color = colorMap[item] || '#999'
    svg += `<circle cx="${padding + dotRadius}" cy="${y}" r="${dotRadius}" fill="${color}" />`
    const label = isCelltype ? item : String(item)
    svg += `<text x="${padding + labelOffset}" y="${y + 4}" fill="#0F172A" font-size="12" font-family="sans-serif">${escapeXml(label)}</text>`
  })
  svg += '</svg>'

  const blob = new Blob([svg], { type: 'image/svg+xml' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${store.taskId || 'legend'}_${store.legendMode}.svg`
  document.body.appendChild(a)
  a.click()
  setTimeout(() => {
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, 100)
}
</script>

<style scoped>
.legend-panel {
  width: 100%;
  padding: 8px 12px;
  border-top: 1px solid var(--color-border-light, #e5e7eb);
  background: var(--color-surface, #fff);
}

.legend-tabs {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  gap: 8px;
}

.legend-clear {
  font-size: var(--font-size-xs, 12px);
  color: var(--color-primary, #0d7377);
  cursor: pointer;
  user-select: none;
  flex-shrink: 0;
}
.legend-clear:hover { text-decoration: underline; }
.legend-export-btn { flex-shrink: 0; margin-left: auto; }

.legend-tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-content: flex-start;
  max-height: 240px;
  overflow-y: auto;
  padding: 2px 0;
}

.legend-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--color-surface-2, #f8fafc);
  border: 1px solid var(--color-border-light, #e5e7eb);
  cursor: pointer;
  font-size: var(--font-size-xs, 12px);
  color: var(--color-text-secondary, #475569);
  transition: background 0.15s, border-color 0.15s;
  width: fit-content;
  max-width: 100%;
  user-select: none;
  font-family: inherit;
}
.legend-tag:hover { background: var(--color-border-light, #e5e7eb); }

.legend-tag-active {
  background: color-mix(in srgb, var(--tag-color) 12%, white);
  border-color: var(--tag-color);
  color: var(--tag-color);
  font-weight: var(--font-weight-medium, 500);
}

.legend-tag-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--tag-color);
  flex-shrink: 0;
}

.legend-tag-label {
  white-space: nowrap;  /* critical: no truncation */
  overflow: hidden;
  text-overflow: ellipsis;  /* only kicks in if max-width is hit (extreme cases) */
}

.legend-empty { padding: 8px 0; }
</style>
