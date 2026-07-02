<template>
  <el-header>
    <div class="header-content">
      <div class="header-left">
        <el-button
          v-if="showBack"
          text
          class="back-btn"
          data-testid="back-btn"
          @click="goBack"
        >
          <span class="back-arrow">←</span> {{ $t('nav.back') }}
        </el-button>
        <span
          class="brand-mark"
          role="link"
          tabindex="0"
          aria-label="Go to homepage"
          data-testid="logo-home"
          @click="goHome"
          @keydown.enter="goHome"
          @keydown.space.prevent="goHome"
        >
          <img
            src="@/assets/logo.svg"
            alt="Xener"
            width="24"
            height="24"
          >
        </span>
        <h1>Xenologous Evidence-based Network Resolver</h1>
      </div>
      <div class="user-area">
        <template v-if="isLoggedIn">
          <span
            class="user-email"
            data-testid="user-email"
          >{{ currentUser.email }}</span>
          <button
            class="logout-btn"
            data-testid="logout-btn"
            @click="emit('logout')"
          >
            {{ $t('nav.logout') }}
          </button>
        </template>
        <template v-else>
          <button
            class="login-btn"
            data-testid="login-trigger"
            @click="emit('login-click')"
          >
            {{ $t('nav.login') }}
          </button>
        </template>
      </div>
    </div>
  </el-header>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'

// LanguageSwitcher is intentionally NOT rendered here. The product
// decision is to ship an English-only UI; the i18n infrastructure
// (LanguageSwitcher.vue, useLocale, en-US/zh-CN catalogs) remains in
// place so the locale can be flipped via `localStorage.setItem('locale',
// 'zh-CN')` + reload, but there is no in-UI affordance to do so.

const emit = defineEmits(['login-click', 'logout'])
const route = useRoute()
const router = useRouter()
const { currentUser, isLoggedIn } = useAuth()

const showBack = computed(() => route.name === 'ReportPage')

function goBack() {
  router.push('/try')
}

function goHome() {
  router.push('/')
}
</script>

<style scoped>
.header-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.brand-mark {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  background: var(--color-surface);
  border-radius: var(--radius-md);
  flex-shrink: 0;
  cursor: pointer;
  transition: background-color var(--transition-fast);
}

.brand-mark:hover {
  background: var(--color-primary-light);
}

.brand-mark:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.brand-mark img {
  display: block;
  pointer-events: none;
}

.back-btn {
  color: var(--color-text-inverse);
  font-size: 14px;
}

.back-arrow {
  margin-right: 2px;
}

.el-header {
  background-color: var(--el-color-primary);
  color: var(--color-text-inverse);
  display: flex;
  align-items: center;
}

.header-content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;
}

.el-header h1 {
  margin: 0;
  font-size: 18px;
  font-weight: var(--font-weight-semibold);
}

.user-area {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-email {
  font-size: 14px;
  color: var(--color-text-inverse);
}

.login-btn {
  background: var(--color-surface);
  color: var(--color-primary);
  border: 1px solid var(--color-surface);
  border-radius: var(--radius-md);
  padding: 6px 16px;
  font-size: 14px;
  font-weight: var(--font-weight-medium);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.login-btn:hover {
  background: var(--color-primary-light);
  border-color: var(--color-primary-light);
}

.logout-btn {
  background: transparent;
  color: rgba(255, 255, 255, 0.85);
  border: 1px solid rgba(255, 255, 255, 0.5);
  border-radius: var(--radius-md);
  padding: 4px 12px;
  font-size: 13px;
  font-weight: var(--font-weight-medium);
  cursor: pointer;
  transition: all var(--transition-fast);
}

.logout-btn:hover {
  background: rgba(255, 255, 255, 0.15);
}
</style>
