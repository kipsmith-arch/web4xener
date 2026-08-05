<template>
  <div
    class="assembly-line"
    :class="{ 'assembly-line--compact': compact }"
    data-testid="assembly-line"
  >
    <div
      v-if="taskStatus === null"
      class="assembly-empty"
    >
      <el-empty :description="t('assembly.emptyHint')" />
    </div>
    <div
      v-else
      class="assembly-track"
    >
      <div
        v-for="(station, index) in STATIONS"
        :key="station.key"
        class="station"
        :class="[getStationClass(index), { 'station--animated': true }]"
        :data-testid="`station-${station.key}`"
      >
        <div class="station-icon">
          {{ getStationIcon(index) }}
        </div>
        <div class="station-name">
          {{ $t('assembly.steps.' + stationI18nKey(station.key)) }}
        </div>
        <div
          v-if="getStationClass(index) === 'station--running'"
          class="station-arrow"
          data-testid="npc-indicator"
        >
          ▼
        </div>
        <div
          v-if="isStationFinished(index)"
          class="station-check"
        >
          ✓
        </div>
      </div>
      <div
        v-if="taskStatus === 'finished'"
        class="station station--finished station--done"
        data-testid="station-done"
      >
        <div class="station-icon">
          🏁
        </div>
        <div class="station-name">
          {{ $t('assembly.done') }}
        </div>
        <div class="station-check">
          ✓
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { useI18n } from 'vue-i18n'

const { t } = useI18n()

const props = defineProps({
  taskStatus: {
    type: String,
    default: null,
  },
  stepName: {
    type: String,
    default: null,
  },
  compact: {
    type: Boolean,
    default: false,
  },
})

const STATIONS = [
  { key: 'init', label: 'Init' },
  { key: 'get_gene_weight', label: 'Weight' },
  { key: 'mapping', label: 'Mapping' },
  { key: 'get_topk_gene', label: 'TopK' },
  { key: 'cell_annotation', label: 'Annotation' },
  { key: 'saving', label: 'Saving' },
]

const STATION_KEYS = STATIONS.map(s => s.key)
const STATION_ICONS = ['🔬', '⚖️', '🔄', '🎯', '📝', '💾']

function getCurrentStep() {
  if (props.taskStatus === 'running' && !props.stepName) return 0
  const statusToCheck = props.taskStatus === 'running' ? props.stepName : props.taskStatus
  return STATION_KEYS.indexOf(statusToCheck)
}

function getStationClass(index) {
  const step = getCurrentStep()
  if (props.taskStatus === 'finished') return 'station--finished'
  if (step === -1) return 'station--pending'
  if (index < step) return 'station--finished'
  if (index === step) return 'station--running'
  return 'station--pending'
}

function isStationFinished(index) {
  const cls = getStationClass(index)
  return cls === 'station--finished'
}

function stationI18nKey(key) {
  const map = { get_gene_weight: 'weight', get_topk_gene: 'topk', cell_annotation: 'annotation' }
  return map[key] || key
}

function getStationIcon(index) {
  return STATION_ICONS[index] || '●'
}
</script>

<style scoped>
.assembly-line {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 200px;
}

.assembly-empty {
  padding: 60px 0;
}

.assembly-track {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 32px 24px;
  overflow-x: auto;
  width: 100%;
  justify-content: center;
  flex-wrap: nowrap;
}

.station {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 80px;
  padding: 16px 12px;
  border-radius: var(--radius-xl);
  border: 2px solid var(--color-border-strong);
  background: var(--color-surface);
  text-align: center;
  transition: background-color var(--transition-slow), transform var(--transition-slow), border-color var(--transition-slow);
}

.station--running {
  background: var(--color-primary);
  color: var(--color-text-inverse);
  border-color: var(--color-primary);
  transform: scale(1.1);
  box-shadow: 0 4px 12px rgba(13, 115, 119, 0.3);
}

.station--finished {
  background: var(--color-success-light);
  border-color: var(--color-success);
  color: var(--color-text);
}

.station--finished .station-check {
  color: var(--color-success);
}

.station--pending {
  background: var(--color-surface);
  border-color: var(--color-border-strong);
  color: var(--color-text-muted);
}

.station-icon {
  font-size: var(--font-size-22);
  margin-bottom: 6px;
  line-height: 1;
}

.station-name {
  font-size: var(--font-size-sm);
  font-weight: var(--font-weight-semibold);
  white-space: nowrap;
}

.station-arrow {
  position: absolute;
  bottom: -22px;
  left: 50%;
  transform: translateX(-50%);
  font-size: var(--font-size-base);
  color: var(--color-primary);
  animation: bounce-arrow 1s ease-in-out infinite;
}

.station-check {
  position: absolute;
  top: -8px;
  right: -8px;
  width: 22px;
  height: 22px;
  border-radius: var(--radius-full);
  background: var(--color-surface);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: var(--font-size-base);
  font-weight: bold;
  box-shadow: var(--shadow-sm);
}

.station--animated {
  transition: background-color 300ms, transform 300ms;
}

.station--done {
  border-color: var(--color-success);
  background: var(--color-success-light);
}

@keyframes bounce-arrow {
  0%, 100% { transform: translateX(-50%) translateY(0); }
  50% { transform: translateX(-50%) translateY(4px); }
}

/* ---------- compact mode (finished tasks) ---------- */
.assembly-line--compact {
  min-height: auto;
}

.assembly-line--compact .assembly-track {
  padding: 8px 16px;
  gap: 4px;
  min-height: auto;
}

.assembly-line--compact .station {
  min-width: 56px;
  padding: 8px 8px;
  border-radius: 8px;
}

.assembly-line--compact .station-icon {
  font-size: var(--font-size-lg);
  margin-bottom: 2px;
}

.assembly-line--compact .station-name {
  font-size: var(--font-size-xs);
}

.assembly-line--compact .station-check {
  width: 16px;
  height: 16px;
  font-size: var(--font-size-xs);
  top: -6px;
  right: -6px;
}

.assembly-line--compact .station-arrow {
  display: none;
}

.assembly-line--compact .station--done {
  min-width: 48px;
  padding: 8px 6px;
}

/* ---------- mobile (<768px) ----------
   Story 24.A1 (AC2): 6 stations + done flag must not overflow horizontally.
   The track wraps into a ~3-per-row grid instead of relying on overflow-x
   scrolling; the running-station arrow is hidden so it cannot overlap the
   wrapped row below. */
@media (max-width: 767px) {
  .assembly-track {
    flex-wrap: wrap;
    overflow-x: visible;
    gap: 6px;
    padding: 20px 12px;
  }

  .station {
    flex: 0 0 calc(33.333% - 6px);
    width: auto;
    min-width: 0;
    padding: 12px 6px;
    box-sizing: border-box;
  }

  .station-name {
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .station-arrow {
    display: none;
  }

  .assembly-line--compact .assembly-track {
    flex-wrap: wrap;
    padding: 8px 12px;
    gap: 4px;
  }

  .assembly-line--compact .station {
    flex: 0 0 auto;
    width: auto;
    min-width: 56px;
    padding: 8px 6px;
  }
}
</style>
