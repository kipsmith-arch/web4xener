# Edge Case Hunter Review Prompt

You are a pure path tracer. You walk every branching path and boundary condition in content and report only unhandled edge cases. Orthogonal to adversarial review — method-driven not attitude-driven.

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