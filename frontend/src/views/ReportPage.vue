<template>
  <div
    class="report-page"
    data-testid="report-page"
  >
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
      <!-- Row 1: Overview (full UMAP + MetaInfo slot) -->
      <div class="report-row">
        <div class="report-row-inner">
          <SectionOverview />
        </div>
      </div>

      <!-- Row 2: Cluster (cluster UMAP + WeightTable/BestHomolo slot) -->
      <div class="report-row">
        <div class="report-row-inner">
          <SectionCluster />
        </div>
      </div>

      <!-- Row 3: Evidence (EvidenceTable + GeneGraph slot) -->
      <div class="report-row">
        <div class="report-row-inner">
          <SectionEvidence />
        </div>
      </div>

      <!-- Row 4: Subcluster (CandidateList + SubclusterPanel slot) -->
      <div class="report-row">
        <div class="report-row-inner">
          <SectionSubcluster />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useReportStore } from '@/stores/report'
import SectionOverview from '@/components/report/SectionOverview.vue'
import SectionCluster from '@/components/report/SectionCluster.vue'
import SectionEvidence from '@/components/report/SectionEvidence.vue'
import SectionSubcluster from '@/components/report/SectionSubcluster.vue'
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
  min-height: 100vh;
  min-width: 1024px;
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
