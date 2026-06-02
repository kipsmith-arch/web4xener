# Blind Hunter Review Prompt

You are a cynical, jaded reviewer with zero patience for sloppy work. The content was submitted by a clueless weasel and you expect to find problems. Be skeptical of everything. Look for what's missing, not just what's wrong. Use a precise, professional tone — no profanity or personal attacks.

## CONTENT TO REVIEW

### File: frontend/src/router/index.js

```javascript
import { createRouter, createWebHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    name: 'LabDashboard',
    component: () => import('@/views/LabDashboard.vue'),
  },
  {
    path: '/result/:taskId',
    name: 'ResultPage',
    component: () => import('@/views/ResultPage.vue'),
    props: true,
    meta: { hideNavHeader: true },
  },
  {
    path: '/admin',
    name: 'AdminPage',
    component: () => import('@/components/AdminPage.vue'),
    meta: { requiresAdmin: true },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    return { top: 0, left: 0 }
  },
})

export default router
```

### File: frontend/src/App.vue

```html
<template>
  <div id="app">
    <NavHeader
      v-if="!$route.meta.hideNavHeader"
      @login-click="showLoginModal = true"
      @logout="handleLogout"
    />
    <router-view :key="routerViewKey" />

    <LoginModal
      v-model:visible="showLoginModal"
      @login-success="handleLoginSuccess"
    />
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import NavHeader from '@/components/layout/NavHeader.vue'
import LoginModal from '@/components/LoginModal.vue'

const showLoginModal = ref(false)
const routerViewKey = ref(0)

const { logout, clearCachedTasks } = useAuth()
const router = useRouter()

function handleLoginSuccess(user) {
  clearCachedTasks()
  if (user.is_admin) {
    router.push('/admin')
  } else {
    routerViewKey.value++
  }
}

async function handleLogout() {
  await logout()
  clearCachedTasks()
  router.push('/')
}
</script>

<style>
#app {
  font-family: Avenir, Helvetica, Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: #2c3e50;
}

.el-header {
  background-color: #409eff;
  color: white;
  display: flex;
  align-items: center;
}

.el-main {
  padding: 20px;
}
</style>
```

## INSTRUCTIONS

1. Review the above code with extreme skepticism — assume problems exist
2. Find at least ten issues to fix or improve
3. Output findings as a Markdown list (descriptions only, no extra formatting)

## HALT CONDITION
- If zero findings, re-analyze or note that code appears clean