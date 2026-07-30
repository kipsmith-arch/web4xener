import { createRouter, createWebHistory } from 'vue-router'
import { useAuth } from '@/composables/useAuth'

const routes = [
  {
    path: '/',
    name: 'Landing',
    component: () => import('@/views/Landing.vue'),
  },
  {
    path: '/try',
    name: 'LabDashboard',
    component: () => import('@/views/LabDashboard.vue'),
  },
  {
    path: '/cite',
    name: 'CitePage',
    component: () => import('@/views/CitePage.vue'),
  },
  {
    path: '/gene-table',
    name: 'GeneTablePage',
    component: () => import('@/views/GeneTablePage.vue'),
  },
  {
    path: '/result/:taskId',
    name: 'ReportPage',
    component: () => import('@/views/ReportPage.vue'),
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

router.beforeEach((to, from) => {
  if (to.meta.requiresAdmin) {
    const { currentUser } = useAuth()
    if (!currentUser.value || !currentUser.value.is_admin) {
      return '/try'
    }
  }
})

export default router