<template>
  <div
    class="report-page"
    data-testid="report-page"
  >
    <!-- ReportHeader (navigation + actions).
         Per impl-5: per-module export buttons (UMAP, Graph, Table) were moved
         into their respective sections. Per legend-redesign (Task 4): the
         cluster selector was removed — LegendPanel (in MetaInfo) now owns
         cluster selection via the legend tag cloud. The header now only
         owns the back button, title, and the whole-report (PDF) export. -->
    <ReportHeader
      :task-id="store.taskId"
      :task-detail="store.taskDetail"
      :selected-cluster="store.selectedCluster"
      :clusters="store.clusters"
      @update:selected-cluster="store.selectCluster"
      @back="goBack"
    />

    <!-- Loading State -->
    <div
      v-if="store.loading && !store.error"
      class="report-page-loading"
      data-testid="report-loading"
    >
      <el-skeleton
        :rows="10"
        animated
      />
    </div>

    <!-- Error State -->
    <div
      v-else-if="store.error"
      class="report-page-error"
      data-testid="report-error"
    >
      <el-empty :description="$t('result.notFound')">
        <el-button
          type="primary"
          @click="goBack"
        >
          {{ $t('result.backHome') }}
        </el-button>
      </el-empty>
    </div>

    <!-- Main Grid -->
    <div
      v-else
      class="report-grid"
    >
      <!-- Row 1: Overview (full UMAP + MetaInfo).
           Mobile-only accordion: header bar always visible (44px touch target),
           body expanded only when activeSection === 'overview' (default). Desktop
           (≥768px) hides the header and restores the 2×2 via display: contents. -->
      <div class="report-row">
        <div class="report-row-inner">
          <button
            type="button"
            class="report-accordion-header"
            data-testid="report-accordion-header-overview"
            :class="{ 'is-active': store.activeSection === 'overview' }"
            :aria-expanded="store.activeSection === 'overview'"
            :aria-controls="'report-panel-overview'"
            :aria-label="`${store.activeSection === 'overview' ? $t('report.accordionCollapse') : $t('report.accordionExpand')}: ${$t('report.overview.title')}`"
            @click="store.setActiveSection('overview')"
          >
            <span class="report-accordion-title">{{ $t('report.overview.title') }}</span>
            <span
              class="report-accordion-chevron"
              aria-hidden="true"
            >▾</span>
          </button>
          <div
            id="report-panel-overview"
            class="report-accordion-body"
            :class="{ 'is-active': store.activeSection === 'overview' }"
          >
            <SectionOverview ref="overviewRef" />
          </div>
        </div>
      </div>

      <!-- Row 2: Cluster (cluster UMAP + WeightTable/BestHomolo) -->
      <div class="report-row">
        <div class="report-row-inner">
          <button
            type="button"
            class="report-accordion-header"
            data-testid="report-accordion-header-cluster"
            :class="{ 'is-active': store.activeSection === 'cluster' }"
            :aria-expanded="store.activeSection === 'cluster'"
            :aria-controls="'report-panel-cluster'"
            :aria-label="`${store.activeSection === 'cluster' ? $t('report.accordionCollapse') : $t('report.accordionExpand')}: ${$t('report.cluster.title')}`"
            @click="store.setActiveSection('cluster')"
          >
            <span class="report-accordion-title">{{ $t('report.cluster.title') }}</span>
            <span
              class="report-accordion-chevron"
              aria-hidden="true"
            >▾</span>
          </button>
          <div
            id="report-panel-cluster"
            class="report-accordion-body"
            :class="{ 'is-active': store.activeSection === 'cluster' }"
          >
            <SectionCluster ref="clusterRef" />
          </div>
        </div>
      </div>

      <!-- Row 3: Evidence (EvidenceTable + GeneGraph) -->
      <div class="report-row">
        <div class="report-row-inner">
          <button
            type="button"
            class="report-accordion-header"
            data-testid="report-accordion-header-evidence"
            :class="{ 'is-active': store.activeSection === 'evidence' }"
            :aria-expanded="store.activeSection === 'evidence'"
            :aria-controls="'report-panel-evidence'"
            :aria-label="`${store.activeSection === 'evidence' ? $t('report.accordionCollapse') : $t('report.accordionExpand')}: ${$t('report.evidence.title')}`"
            @click="store.setActiveSection('evidence')"
          >
            <span class="report-accordion-title">{{ $t('report.evidence.title') }}</span>
            <span
              class="report-accordion-chevron"
              aria-hidden="true"
            >▾</span>
          </button>
          <div
            id="report-panel-evidence"
            class="report-accordion-body"
            :class="{ 'is-active': store.activeSection === 'evidence' }"
          >
            <SectionEvidence ref="evidenceRef" />
          </div>
        </div>
      </div>

      <!-- Row 4: Subcluster (CandidateList + SubclusterPanel) -->
      <div class="report-row">
        <div class="report-row-inner">
          <button
            type="button"
            class="report-accordion-header"
            data-testid="report-accordion-header-subcluster"
            :class="{ 'is-active': store.activeSection === 'subcluster' }"
            :aria-expanded="store.activeSection === 'subcluster'"
            :aria-controls="'report-panel-subcluster'"
            :aria-label="`${store.activeSection === 'subcluster' ? $t('report.accordionCollapse') : $t('report.accordionExpand')}: ${$t('report.subcluster.title')}`"
            @click="store.setActiveSection('subcluster')"
          >
            <span class="report-accordion-title">{{ $t('report.subcluster.title') }}</span>
            <span
              class="report-accordion-chevron"
              aria-hidden="true"
            >▾</span>
          </button>
          <div
            id="report-panel-subcluster"
            class="report-accordion-body"
            :class="{ 'is-active': store.activeSection === 'subcluster' }"
          >
            <SectionSubcluster />
          </div>
        </div>
      </div>
    </div>

    <!-- CurtainDrawer (position: fixed) -->
    <CurtainDrawer />
  </div>
</template>

<script setup>
import { ref, onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useReportStore } from '@/stores/report'
import SectionOverview from '@/components/report/SectionOverview.vue'
import SectionCluster from '@/components/report/SectionCluster.vue'
import SectionEvidence from '@/components/report/SectionEvidence.vue'
import SectionSubcluster from '@/components/report/SectionSubcluster.vue'
import ReportHeader from '@/components/report/ReportHeader.vue'
import CurtainDrawer from '@/components/report/CurtainDrawer.vue'
import '@/assets/report-grid.css'

const props = defineProps({
  taskId: {
    type: String,
    required: true,
  },
})

const store = useReportStore()
const route = useRoute()
const router = useRouter()

// Refs to child Section components (kept for future use; per-module exports
// are now self-contained in each section, so these are no longer needed by
// ReportHeader).
const overviewRef = ref(null)
const clusterRef = ref(null)
const evidenceRef = ref(null)

// Fetch sequence counter: prevents stale responses from overwriting
// fresh data when the user navigates between tasks rapidly.
let fetchSeq = 0

function goBack() {
  router.push('/try')
}

onMounted(() => {
  store.init(props.taskId)
  store.loadPageData()
})

// Watch route param changes → re-init + reload
watch(
  () => route.params.taskId,
  async (newTaskId) => {
    if (newTaskId && newTaskId !== store.taskId) {
      const seq = ++fetchSeq
      store.init(newTaskId)
      await store.loadPageData()
      // Stale guard: if a newer navigation occurred while loading, discard
      if (seq !== fetchSeq) return
    }
  },
)
</script>

<style scoped>
.report-page {
  background: var(--color-bg);
  /* 24.B1 review deferred: mobile browsers' collapsing URL bar makes 100vh
     taller than the visible viewport, hiding the bottom (incl. safe-area).
     100dvh tracks the dynamic viewport where supported; the vh line is the
     fallback for older engines. */
  height: 100vh;
  height: 100dvh;
  display: flex;
  flex-direction: column;
  min-width: 0;
  overflow-y: auto;
}

.report-page-loading {
  padding: 48px 24px;
  max-width: 1440px;
  margin: 0 auto;
}

.report-page-error {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
}
</style>
