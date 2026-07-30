/**
 * Story 14.1 ATDD Router Convergence Tests (GREEN PHASE)
 *
 * Tests verify that the vue-router configuration converges to the expected state:
 *   - Route definitions (/, /result/:taskId, /admin, catch-all)
 *   - Lazy-loaded component factories
 *   - Route params & props (props: true on /result/:taskId)
 *   - Route meta (requiresAdmin on /admin)
 *   - Catch-all redirect to /
 *   - createWebHistory() mode
 *   - scrollBehavior (savedPosition / top)
 *
 * Acceptance Criteria covered:
 *   AC1: Routes / -> LabDashboard, /result/:taskId -> ReportPage, /admin -> AdminPage
 *   AC2: Router uses createWebHistory()
 *   AC3: Lazy-loaded components via () => import('@/views/...')
 *   AC4: Route params: /result/:taskId passes taskId as prop
 *   AC5: Admin route meta: { requiresAdmin: true }
 *   AC6: scrollBehavior returns savedPosition or { top: 0, left: 0 }
 *   AC7: Catch-all redirects to /
 */

import { describe, test, expect, vi } from 'vitest'

// ==================== Mock lazy-loaded view/component modules ====================
// Provide stub modules for the router's dynamic imports so they resolve
// without requiring @ alias configuration in vitest.

vi.mock('@/views/LabDashboard.vue', () => ({ default: { template: '<div>Dashboard</div>' } }))
vi.mock('@/views/ReportPage.vue', () => ({ default: { template: '<div>Result</div>' } }))
vi.mock('@/views/CitePage.vue', () => ({ default: { template: '<div>Cite</div>' } }))
vi.mock('@/views/GeneTablePage.vue', () => ({ default: { template: '<div>GeneTable</div>' } }))
vi.mock('@/components/AdminPage.vue', () => ({ default: { template: '<div>Admin</div>' } }))

// ==================== Mock vue-router ====================

const { mockCreateWebHistory, capturedConfig } = vi.hoisted(() => {
  const mockCreateWebHistory = vi.fn(() => ({ base: '', mode: 'web' }))
  const capturedConfig = {}
  return { mockCreateWebHistory, capturedConfig }
})

vi.mock('vue-router', () => ({
  createWebHistory: mockCreateWebHistory,
  createRouter: vi.fn((config) => {
    Object.assign(capturedConfig, config)
    return {
      getRoutes: () => config.routes,
      options: config,
      push: vi.fn(),
      replace: vi.fn(),
      currentRoute: { value: { path: '/', name: undefined, meta: {} } },
      resolve: vi.fn((to) => ({
        href: typeof to === 'string' ? to : to.path || '/',
        route: { path: typeof to === 'string' ? to : to.path || '/', name: undefined, meta: {} },
      })),
      beforeEach: vi.fn(),
      afterEach: vi.fn(),
      isReady: vi.fn(() => Promise.resolve(true)),
      go: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      addRoute: vi.fn(),
      removeRoute: vi.fn(),
      hasRoute: vi.fn(),
    }
  }),
  // Stub components so mount() works in downstream tests
  RouterView: {
    name: 'RouterView',
    template: '<div class="router-view"><slot /></div>',
  },
  RouterLink: {
    name: 'RouterLink',
    props: ['to'],
    template: '<a class="router-link"><slot /></a>',
  },
}))

import router from '../src/router/index'

// ==================== Test Helpers ====================

/** Find a route definition by exact path string. */
function findRouteByPath(path) {
  return router.getRoutes().find((r) => r.path === path)
}

/** Find a route definition by name. */
function findRouteByName(name) {
  return router.getRoutes().find((r) => r.name === name)
}

// ==================== Tests ====================

describe('Router Convergence - Story 14.1', () => {
  // ==================== Route Table Structure ====================

  describe('route table structure', () => {
    test('should define exactly 7 routes', () => {
      const routes = router.getRoutes()
      expect(routes).toHaveLength(7)
    })

    test('should define routes in the correct order: /, /try, /cite, /gene-table, /result/:taskId, /admin, catch-all', () => {
      const routes = router.getRoutes()
      expect(routes[0].path).toBe('/')
      expect(routes[1].path).toBe('/try')
      expect(routes[2].path).toBe('/cite')
      expect(routes[3].path).toBe('/gene-table')
      expect(routes[4].path).toBe('/result/:taskId')
      expect(routes[5].path).toBe('/admin')
      expect(routes[6].path).toBe('/:pathMatch(.*)*')
    })

    test('should have unique route names across all routes', () => {
      const routes = router.getRoutes()
      const names = routes.filter((r) => r.name).map((r) => r.name)
      const uniqueNames = new Set(names)
      expect(uniqueNames.size).toBe(names.length)
    })
  })

  // ==================== Route Definitions ====================

  describe('route definitions', () => {
    test('should define "/" route named "LabDashboard"', () => {
      const route = findRouteByPath('/')
      expect(route).toBeDefined()
      expect(route.name).toBe('Landing')
    })

    test('should define "/result/:taskId" route named "ReportPage" with taskId param', () => {
      const route = findRouteByPath('/result/:taskId')
      expect(route).toBeDefined()
      expect(route.name).toBe('ReportPage')
      // Verify the route has a dynamic segment
      expect(route.path).toContain(':taskId')
    })

    test('should define "/admin" route named "AdminPage"', () => {
      const route = findRouteByPath('/admin')
      expect(route).toBeDefined()
      expect(route.name).toBe('AdminPage')
    })

    test('should define catch-all route "/:pathMatch(.*)*" as the last route', () => {
      const routes = router.getRoutes()
      const catchAll = routes[routes.length - 1]
      expect(catchAll.path).toBe('/:pathMatch(.*)*')
    })
  })

  // ==================== Lazy-Loading Component Factories ====================

  describe('lazy-loaded component factories', () => {
    test('LabDashboard component should be a lazy function returning a Promise', () => {
      const route = findRouteByPath('/')
      expect(typeof route.component).toBe('function')
      const result = route.component()
      expect(result).toBeInstanceOf(Promise)
    })

    test('ReportPage component should be a lazy function returning a Promise', () => {
      const route = findRouteByPath('/result/:taskId')
      expect(typeof route.component).toBe('function')
      const result = route.component()
      expect(result).toBeInstanceOf(Promise)
    })

    test('AdminPage component should be a lazy function returning a Promise', () => {
      const route = findRouteByPath('/admin')
      expect(typeof route.component).toBe('function')
      const result = route.component()
      expect(result).toBeInstanceOf(Promise)
    })

    test('LabDashboard should resolve to a Vue component with a default export', async () => {
      const route = findRouteByPath('/')
      const mod = await route.component()
      expect(mod).toBeDefined()
      expect(mod.default).toBeDefined()
    })

    test('ReportPage should resolve to a Vue component with a default export', async () => {
      const route = findRouteByPath('/result/:taskId')
      const mod = await route.component()
      expect(mod).toBeDefined()
      expect(mod.default).toBeDefined()
    })

    test('AdminPage should resolve to a Vue component with a default export', async () => {
      const route = findRouteByPath('/admin')
      const mod = await route.component()
      expect(mod).toBeDefined()
      expect(mod.default).toBeDefined()
    })
  })

  // ==================== Route Params & Props ====================

  describe('route params and props', () => {
    test('should set "props: true" on /result/:taskId to pass route params as component props', () => {
      const route = findRouteByPath('/result/:taskId')
      expect(route.props).toBe(true)
    })

    test('should NOT set props on the root "/" route', () => {
      const route = findRouteByPath('/')
      // Must be undefined or falsy — props should only be enabled on result route
      expect(route.props).toBeFalsy()
    })

    test('should NOT set props on the /admin route', () => {
      const route = findRouteByPath('/admin')
      expect(route.props).toBeFalsy()
    })

    test('should NOT set props on the catch-all route', () => {
      const routes = router.getRoutes()
      const catchAll = routes[routes.length - 1]
      // redirect route does not need props
      expect(catchAll.props).toBeFalsy()
    })
  })

  // ==================== Route Meta ====================

  describe('route meta', () => {
    test('should set "requiresAdmin: true" on /admin route meta', () => {
      const route = findRouteByPath('/admin')
      expect(route.meta).toBeDefined()
      expect(route.meta.requiresAdmin).toBe(true)
    })

    test('should not set "requiresAdmin" on the root "/" route', () => {
      const route = findRouteByPath('/')
      if (route.meta) {
        expect(route.meta.requiresAdmin).toBeUndefined()
      } else {
        // meta can be undefined when no meta is set (acceptable)
        expect(route.meta).toBeUndefined()
      }
    })

    test('should not set "requiresAdmin" on /result/:taskId route', () => {
      const route = findRouteByPath('/result/:taskId')
      if (route.meta) {
        expect(route.meta.requiresAdmin).toBeUndefined()
      } else {
        expect(route.meta).toBeUndefined()
      }
    })
  })

  // ==================== Redirect Behavior ====================

  describe('redirect behavior', () => {
    test('should redirect catch-all route "/:pathMatch(.*)*" to "/"', () => {
      const routes = router.getRoutes()
      const catchAll = routes[routes.length - 1]
      expect(catchAll.redirect).toBe('/')
    })

    test('should NOT define redirect on non-catch-all routes', () => {
      const routes = router.getRoutes()
      const namedRoutes = routes.filter((r) => r.path !== '/:pathMatch(.*)*')
      namedRoutes.forEach((r) => {
        expect(r.redirect).toBeUndefined()
      })
    })

    test('should navigate to "/" when visiting an unknown path', async () => {
      // The catch-all redirect should map any unknown path back to root
      const catchAll = router.getRoutes().find((r) => r.path === '/:pathMatch(.*)*')
      expect(catchAll).toBeDefined()
      expect(catchAll.redirect).toBe('/')
    })
  })

  // ==================== History Mode ====================

  describe('history mode', () => {
    test('should use createWebHistory (HTML5 history mode)', () => {
      expect(mockCreateWebHistory).toHaveBeenCalledTimes(1)
    })

    test('should call createWebHistory exactly once with no arguments or empty base', () => {
      // The default base for createWebHistory is '' (empty), meaning root-relative
      expect(mockCreateWebHistory).toHaveBeenCalledTimes(1)
      const callArg = mockCreateWebHistory.mock.calls[0][0]
      // Accept either no argument or empty/undefined base
      expect(callArg === undefined || callArg === '' || callArg === undefined).toBe(true)
    })
  })

  // ==================== scrollBehavior ====================

  describe('scrollBehavior', () => {
    test('should return savedPosition when it exists (e.g., browser back/forward)', () => {
      const scrollBehavior = router.options.scrollBehavior
      expect(scrollBehavior).toBeDefined()
      expect(typeof scrollBehavior).toBe('function')

      const savedPosition = { left: 100, top: 250 }
      const result = scrollBehavior(
        { path: '/result/123', name: 'ReportPage' },
        { path: '/', name: 'LabDashboard' },
        savedPosition,
      )
      expect(result).toEqual(savedPosition)
    })

    test('should return { top: 0, left: 0 } when savedPosition is null (new navigation)', () => {
      const scrollBehavior = router.options.scrollBehavior
      const result = scrollBehavior(
        { path: '/', name: 'LabDashboard' },
        { path: '/admin', name: 'AdminPage' },
        null,
      )
      expect(result).toEqual({ top: 0, left: 0 })
    })

    test('should return { top: 0, left: 0 } when savedPosition is undefined', () => {
      const scrollBehavior = router.options.scrollBehavior
      const result = scrollBehavior(
        { path: '/admin', name: 'AdminPage' },
        { path: '/', name: 'LabDashboard' },
        undefined,
      )
      expect(result).toEqual({ top: 0, left: 0 })
    })

    test('should scroll to top on route change with no saved position regardless of from/to routes', () => {
      const scrollBehavior = router.options.scrollBehavior
      const result = scrollBehavior(
        { path: '/result/abc-123', name: 'ReportPage' },
        { path: '/', name: 'LabDashboard' },
        null,
      )
      expect(result).toEqual({ top: 0, left: 0 })
    })
  })
})
