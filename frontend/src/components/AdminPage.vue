<script setup>
import { ref, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { Monitor, User, Setting } from '@element-plus/icons-vue'
import { useRouter } from 'vue-router'
import { useAuth } from '../composables/useAuth'

const { t } = useI18n()

const router = useRouter()
const authReady = ref(false)
const { isAdmin, checkAuth } = useAuth()

const adminCards = [
  { icon: Monitor, titleKey: 'admin.cardStatus', testid: 'admin-card-status' },
  { icon: User, titleKey: 'admin.cardUsers', testid: 'admin-card-users' },
  { icon: Setting, titleKey: 'admin.cardTasks', testid: 'admin-card-tasks' },
]

onMounted(async () => {
  await checkAuth()
  authReady.value = true
  if (!isAdmin.value) {
    router.push('/try')
  }
})

watch(isAdmin, (val) => {
  if (authReady.value && !val) router.push('/try')
})
</script>

<template>
  <div
    class="admin-page"
    data-testid="admin-page"
  >
    <h2 class="admin-title">
      {{ t('admin.title') }}
    </h2>
    <div class="admin-cards">
      <el-card
        v-for="card in adminCards"
        :key="card.testid"
        class="admin-card"
        :data-testid="card.testid"
      >
        <template #header>
          <div class="admin-card-header">
            <el-icon :size="24">
              <component :is="card.icon" />
            </el-icon>
            <span>{{ t(card.titleKey) }}</span>
          </div>
        </template>
        <p class="admin-card-placeholder">
          {{ t('admin.placeholder') }}
        </p>
      </el-card>
    </div>
    <el-button
      class="back-btn"
      text
      data-testid="back-btn"
      @click="router.push('/try')"
    >
      ← {{ t('result.backHome') }}
    </el-button>
  </div>
</template>

<style scoped>
/* Mobile-first (contract §1.1/§1.2): tighter padding below the tablet
   breakpoint so the page never overflows horizontally. */
.admin-page {
  max-width: 960px;
  margin: 0 auto;
  padding: 24px 16px;
}

.admin-title {
  font-size: var(--font-size-2xl);
  font-weight: var(--font-weight-semibold);
  color: var(--color-primary);
  text-align: center;
  margin: 0 0 var(--space-8) 0;
}

/* Mobile-first grid: single column below the tablet breakpoint, restored to
   two columns at ≥768px and three columns at ≥1024px (desktop baseline). */
.admin-cards {
  display: grid;
  grid-template-columns: 1fr;
  gap: 24px;
}

.admin-card {
  min-width: 0;
  border: 1px dashed var(--color-border-strong);
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
  transition: transform var(--transition-fast), box-shadow var(--transition-fast);
}

.admin-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
}

.admin-card-header {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: var(--font-size-lg);
  font-weight: var(--font-weight-medium);
  color: var(--color-text);
}

.admin-card-placeholder {
  color: var(--color-text-muted);
  font-size: var(--font-size-base);
  text-align: center;
  margin: 16px 0;
}

/* Tablet + desktop tiers (contract §1.1): pad the page and spread the cards
   back out. ≥768px → two columns, ≥1024px → three columns (desktop baseline). */
@media (min-width: 768px) {
  .admin-page {
    padding: 40px 20px;
  }

  .admin-cards {
    grid-template-columns: repeat(2, 1fr);
  }
}

@media (min-width: 1024px) {
  .admin-cards {
    grid-template-columns: repeat(3, 1fr);
  }
}

.back-btn {
  display: block;
  margin: var(--space-8) auto 0;
  color: var(--color-primary);
  font-size: var(--font-size-base);
}

/* Mobile-only touch target (UX-DR24 / WCAG 2.5.5): ≥44×44px. Desktop size
   stays unchanged. */
@media (max-width: 767px) {
  .back-btn {
    min-width: 44px;
    min-height: 44px;
  }
}
</style>
