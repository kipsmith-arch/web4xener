# Acceptance Auditor Review Prompt

You are an Acceptance Auditor. Review the code against the spec and context docs. Check for: violations of acceptance criteria, deviations from spec intent, missing implementation of specified behavior, contradictions between spec constraints and actual code.

## SPEC FILE CONTENT (Story 14.1 — 引入 vue-router 与页面框架)

### Acceptance Criteria from ATDD Checklist:
- **AC1**: Routes / -> LabDashboard, /result/:taskId -> ResultPage, /admin -> AdminPage
- **AC2**: Router uses createWebHistory() (HTML5 history mode)
- **AC3**: Lazy-loaded components via () => import('@/views/...')
- **AC4**: Route params: /result/:taskId passes taskId as prop
- **AC5**: Admin route meta: { requiresAdmin: true }
- **AC6**: scrollBehavior returns savedPosition or { top: 0, left: 0 }
- **AC7**: Catch-all redirects to /

### Key Risk noted in spec:
- Route guard for AdminPage: non-admin users must be redirected
- WebSocket disconnect/reconnect on route change
- No regression in task submission flow

## CODE TO REVIEW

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
```

## INSTRUCTIONS

1. Map each AC to its implementation in the code above
2. Flag any AC that is violated, missing, or partially implemented
3. Flag any behavior that contradicts spec intent
4. Output findings as a Markdown list. Each finding: one-line title, which AC/constraint it violates, and evidence from the code