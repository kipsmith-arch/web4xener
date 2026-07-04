<template>
  <el-config-provider :locale="elLocale">
    <div id="app">
      <NavHeader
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

      <LoginModal
        v-model:visible="showLoginModal"
        @login-success="handleLoginSuccess"
      />
    </div>
  </el-config-provider>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { ElConfigProvider } from 'element-plus'
import zhCn from 'element-plus/dist/locale/zh-cn.mjs'
import en from 'element-plus/dist/locale/en.mjs'
import i18n, { SUPPORTED_LOCALES } from '@/i18n'
import NavHeader from '@/components/layout/NavHeader.vue'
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

// Attach title attribute to every table cell so truncated content is
// visible on hover via the browser's native tooltip.
let tableTitleObserver = null
onMounted(() => {
  function setCellTitles(root) {
    root.querySelectorAll('.el-table__cell .cell').forEach(el => {
      if (!el.hasAttribute('title')) {
        el.setAttribute('title', el.textContent.trim())
      }
    })
  }
  setCellTitles(document)
  tableTitleObserver = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.addedNodes.length > 0) setCellTitles(m.target)
    }
  })
  tableTitleObserver.observe(document.body, { childList: true, subtree: true })
})
onBeforeUnmount(() => {
  if (tableTitleObserver) tableTitleObserver.disconnect()
})
</script>

<style>
#app {
  font-family: var(--font-sans);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: var(--color-text);
}

.el-header {
  background-color: var(--el-color-primary);
  color: var(--color-text-inverse);
  display: flex;
  align-items: center;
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
