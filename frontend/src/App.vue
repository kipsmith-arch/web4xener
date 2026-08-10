<template>
  <el-config-provider :locale="elLocale">
    <div id="app">
      <div
        v-if="route.name === 'Landing'"
        class="bg-cells"
        aria-hidden="true"
      />
      <TopNav
        v-if="!$route.meta.hideNavHeader"
        @login-click="showLoginModal = true"
        @logout="handleLogout"
      />
      <router-view v-slot="{ Component }">
        <transition
          name="page-fade"
          mode="out-in"
        >
          <component
            :is="Component"
            :key="routerViewKey"
          />
        </transition>
      </router-view>

      <SiteFooter />

      <LoginModal
        v-model:visible="showLoginModal"
        @login-success="handleLoginSuccess"
      />
    </div>
  </el-config-provider>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { ElConfigProvider } from 'element-plus'
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'
import en from 'element-plus/dist/locale/en.mjs'
import i18n, { SUPPORTED_LOCALES } from '@/i18n'
import TopNav from '@/components/layout/TopNav.vue'
import SiteFooter from '@/components/layout/SiteFooter.vue'
import LoginModal from '@/components/LoginModal.vue'

// Element Plus locale map. Lives in App.vue (not i18n/index.js) so that
// loading the i18n singleton in tests does NOT pull in the EP locale
// bundle graph (which is large enough to time out unit tests that
// don't even touch EP).
const elLocales = { 'en-US': en, 'zh-CN': zhCn }

const showLoginModal = ref(false)
const routerViewKey = ref(0)

const { logout, clearCachedTasks } = useAuth()
const router = useRouter()
// Background cell-pattern overlay is home-page (Landing) only; other pages
// keep a solid --color-bg background.
const route = useRoute()

// Reactive Element Plus locale bound to vue-i18n's current locale.
const elLocale = computed(() => {
  const l = i18n.global.locale.value
  return elLocales[l] || elLocales[SUPPORTED_LOCALES[0]]
})

function handleLoginSuccess(user) {
  clearCachedTasks()
  if (typeof user.is_admin === 'boolean' && user.is_admin) {
    router.push('/admin')
  } else {
    routerViewKey.value++
  }
}

async function handleLogout() {
  try {
    await logout()
    clearCachedTasks()
    router.push('/try')
  } catch (err) {
    console.error('Logout failed:', err)
    router.push('/try')
  }
}
</script>

<style>
#app {
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: var(--color-text);
}

/* Global cell-pattern overlay — sits above static page content (z-index: 1)
   but below UI chrome (nav, dialogs ~100+). Data surfaces (UMAP, report rows)
   get z-index: 2 to punch through cleanly. pointer-events: none keeps it
   non-interactive. */
.bg-cells {
  position: fixed;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 400'%3E%3Cg fill='%230D7377'%3E%3Ccircle cx='90' cy='110' r='48' opacity='0.08'/%3E%3Ccircle cx='98' cy='100' r='16' opacity='0.14'/%3E%3Ccircle cx='300' cy='290' r='58' opacity='0.08'/%3E%3Ccircle cx='292' cy='298' r='19' opacity='0.14'/%3E%3C/g%3E%3C/svg%3E");
  background-repeat: repeat;
  background-size: 400px 400px;
}

.el-main {
  padding: 20px;
}

/* Page transition */
.page-fade-enter-active,
.page-fade-leave-active {
  transition: opacity 0.2s ease;
}
.page-fade-enter-from,
.page-fade-leave-to {
  opacity: 0;
}
</style>
