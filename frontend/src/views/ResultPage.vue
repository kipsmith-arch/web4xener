<template>
  <div
    class="result-page"
    data-testid="result-page"
  >
    <div
      v-if="loading"
      class="result-page-loading"
    >
      <span>{{ t('result.loading') }}</span>
    </div>

    <div
      v-else-if="error"
      class="result-page-error"
    >
      <el-empty :description="t('result.notFound')">
        <el-button
          type="primary"
          @click="router.push('/try')"
        >
          {{ t('result.backHome') }}
        </el-button>
      </el-empty>
    </div>

    <template v-else>
      <!-- Navigation Bar -->
      <div class="result-navbar">
        <div class="navbar-left">
          <el-button
            data-testid="navbar-back-btn"
            size="small"
            @click="goBack"
          >
            {{ t('result.backToList') }}
          </el-button>
        </div>
        <div class="navbar-center">
          <span class="navbar-title">{{ t('result.navbarTitlePrefix') }}{{ taskDetail?.label || '' }}</span>
        </div>
        <div class="navbar-right">
          <span class="cluster-label">{{ t('result.clusterLabel') }}</span>
          <el-select
            v-model="selectedCluster"
            :loading="loadingClusters"
            :disabled="clusterDisabled"
            :placeholder="clusterPlaceholder"
            data-testid="cluster-selector"
            size="small"
            style="width: 160px"
          >
            <el-option
              v-for="c in clusters"
              :key="c"
              :label="c"
              :value="c"
            />
          </el-select>
          <el-button
            data-testid="download-btn"
            size="small"
            type="primary"
            @click="store.handleDownload"
          >
            {{ t('result.downloadZip') }}
          </el-button>
        </div>
      </div>

      <!-- Main Display Area -->
      <div class="result-main">
        <transition
          name="fade"
          mode="out-in"
        >
          <UmapCanvas
            v-if="currentView === 'umap'"
            key="umap"
            :task-id="taskId"
            :umap-data="umapData"
            :filter-cluster="selectedCluster"
            :highlight="activeHighlight"
            :color-map="celltypeColorMap"
            :show-legend="false"
            class="view-pane"
            @update:highlight="store.handleHighlightChange($event)"
          />
          <div
            v-else-if="currentView === 'graph'"
            key="graph"
            class="view-pane"
          >
            <GeneCelltypeGraph
              v-if="geneGraphXml"
              :data="geneGraphXml"
              :show-all-upstream="graphUpstreamCelltype"
              :highlight-path="highlightPath"
              @node-click="store.handleGraphNodeClick"
            />
            <el-empty
              v-else-if="!selectedCluster"
              :description="t('result.graphEmptySelectCluster')"
            />
            <el-empty
              v-else
              :description="t('result.graphEmptyNoData')"
            />
          </div>
          <div
            v-else-if="currentView === 'table'"
            key="table"
            class="view-pane"
          >
            <EvidenceTable
              :task-id="taskId"
              :filter-cluster="selectedCluster"
              :evidence-data="evidenceData"
              :graph-upstream="graphUpstreamCelltype"
              :highlight-path="highlightPath"
              @celltype-click="store.handleCelltypeClick"
            />
          </div>
        </transition>

        <FloatingPanel
          :task-id="taskId"
          :task-detail="taskDetail"
          :celltypes="celltypes"
          :active-celltypes="activeCelltypes"
          :selected-cluster="selectedCluster"
          :highlight="activeHighlight"
          :graph-upstream="graphUpstreamCelltype"
          :best-homolo-list="bestHomoloList"
          :highlight-path="highlightPath"
          :color-map="celltypeColorMap"
          :active-view="currentView"
          @highlight-change="store.handleHighlightChange"
          @graph-expand-change="store.handleGraphExpandChange"
          @highlight-path-change="store.handleHighlightPathChange"
          @refine-saved="store.handleRefineSaved"
          @view-change="currentView = $event"
        />
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useReportStore } from '@/stores/report'
import UmapCanvas from '@/components/result/UmapCanvas.vue'
import EvidenceTable from '@/components/result/EvidenceTable.vue'
import FloatingPanel from '@/components/result/FloatingPanel.vue'
import GeneCelltypeGraph from '@/components/GeneCelltypeGraph.vue'

const props = defineProps({
  taskId: {
    type: String,
    required: true,
  },
})

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const store = useReportStore()
const {
  taskDetail, loading, error,
  clusters, selectedCluster, loadingClusters, clusterError,
  currentView, celltypes, activeHighlight,
  umapData, evidenceData, geneGraphXml,
  graphUpstreamCelltype, highlightPath,
  bestHomoloList, activeCelltypes, celltypeColorMap,
  clusterDisabled,
} = storeToRefs(store)

// Cluster selector placeholder text (local computed — uses i18n $t)
const clusterPlaceholder = computed(() => {
  if (loadingClusters.value) return t('result.clusterLoading')
  if (clusterError.value) return t('result.clusterLoadFailed')
  if (!clusters.value || clusters.value.length === 0) return t('result.clusterEmpty')
  return t('result.clusterPlaceholder')
})

function goBack() {
  router.replace({ path: '/try', query: { selectTask: props.taskId } })
}

onMounted(() => {
  store.init(props.taskId)
  store.loadPageData()
})

watch(() => props.taskId, (newId) => {
  store.init(newId)
  store.loadPageData()
})
</script>

<style scoped>
.result-page {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: var(--color-bg);
}

.result-page-loading,
.result-page-error {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100vh;
}

/* Navigation Bar */
.result-navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 16px;
  background: var(--color-surface);
  border-bottom: 1px solid var(--color-border);
  flex-shrink: 0;
  gap: 12px;
  position: relative;
}

.navbar-left {
  flex-shrink: 0;
}

.navbar-center {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  text-align: center;
  overflow: hidden;
}

.navbar-title {
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-semibold);
  color: var(--color-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.cluster-label {
  font-size: var(--font-size-sm, 13px);
  color: var(--color-text-secondary, #909399);
  white-space: nowrap;
}

.navbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

/* Main Display Area */
.result-main {
  flex: 1;
  position: relative;
  min-height: 500px;
  overflow: hidden;
}

.view-pane {
  position: absolute;
  inset: 0;
}

.view-pane-empty {
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Transition */
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.2s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>