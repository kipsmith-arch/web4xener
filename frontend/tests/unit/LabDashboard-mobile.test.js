/**
 * Story 24.A1 — LabDashboard responsive adaptation tests (AC1 / AC2 / AC3).
 *
 * happy-dom does not apply CSS media queries, so the responsive behavior is
 * guarded two ways (same double-guard pattern as 24.0's mobile-adaptation.test.js):
 *   1. Static source checks assert the mobile (@media max-width: 767px) rules
 *      exist with the required declarations (column stacking, fixed drawer,
 *      full-width right sidebar, AssemblyLine wrap/no-overflow).
 *   2. Mount checks assert the components still render their desktop structure
 *      (data-testids intact) so the CSS-only adaptation cannot regress the
 *      desktop layout.
 */
import { describe, test, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import LeftSidebar from '@/components/layout/LeftSidebar.vue'
import RightSidebar from '@/components/layout/RightSidebar.vue'
import AssemblyLine from '@/components/common/AssemblyLine.vue'
import LabDashboard from '@/views/LabDashboard.vue'
import { mountWithI18n } from './_helpers/mountWithI18n'

const dashboardPath = resolve(__dirname, '../../src/views/LabDashboard.vue')
const leftPath = resolve(__dirname, '../../src/components/layout/LeftSidebar.vue')
const rightPath = resolve(__dirname, '../../src/components/layout/RightSidebar.vue')
const assemblyPath = resolve(__dirname, '../../src/components/common/AssemblyLine.vue')

const MOBILE = /@media \(max-width: 767px\) \{([\s\S]*?)\n\}/
const ALL_MOBILE = /@media \(max-width: 767px\) \{([\s\S]*?)\n\}/g

function mobileBlock(src, index = 0) {
  const blocks = [...src.matchAll(ALL_MOBILE)].map(m => m[1])
  expect(blocks.length).toBeGreaterThan(index)
  return blocks[index]
}

// ---------------------------------------------------------------------------
// LabDashboard — responsive container (AC1)
// ---------------------------------------------------------------------------
vi.mock('@/api/tasks', () => ({
  apiClient: { get: vi.fn().mockResolvedValue({ data: { tasks: [] } }) },
}))

vi.mock('@/services/websocketService', () => ({
  websocketService: { subscribe: vi.fn(), disconnect: vi.fn() },
}))

vi.mock('@/composables/useAuth', () => ({
  useAuth: () => ({
    currentUser: { value: null },
    isLoggedIn: { value: false },
    checkAuth: vi.fn().mockResolvedValue(undefined),
  }),
}))

vi.mock('vue-router', () => ({
  useRoute: () => ({ query: {} }),
  useRouter: () => ({ push: vi.fn() }),
}))

describe('LabDashboard responsive container - Story 24.A1 (AC1)', () => {
  const src = readFileSync(dashboardPath, 'utf8')

  test('removes the min-width: 1024px hard constraint', () => {
    expect(src).not.toMatch(/min-width\s*:\s*1024px/)
  })

  test('base .lab-dashboard rule no longer forces horizontal overflow', () => {
    const base = src.match(/\.lab-dashboard\s*\{([^}]*)\}/)
    expect(base).not.toBeNull()
    expect(base[1]).not.toMatch(/overflow/)
    expect(base[1]).not.toMatch(/min-width/)
  })

  test('declares a mobile media query at max-width 767px', () => {
    expect(src).toMatch(/@media \(max-width: 767px\)/)
  })

  test('stacks the container vertically on mobile (column)', () => {
    expect(mobileBlock(src)).toMatch(/\.lab-dashboard[\s\S]*flex-direction: column/)
  })

  test('mobile task-list entry button becomes fixed on mobile (2nd media block)', () => {
    expect(mobileBlock(src, 1)).toMatch(/\.mobile-task-list-btn[\s\S]*position: fixed/)
    expect(mobileBlock(src, 1)).toMatch(/\.mobile-task-list-btn[\s\S]*width: 48px/)
  })

  test('center-area keeps a minimum height on mobile (3rd media block)', () => {
    expect(mobileBlock(src, 2)).toMatch(/\.center-area[\s\S]*min-height: 420px/)
  })

  test('mobile task list entry button with aria-expanded exists', () => {
    expect(src).toMatch(/data-testid="mobile-task-list-btn"/)
    expect(src).toMatch(/aria-expanded="mobileDrawerOpen \? 'true' : 'false'"/)
    expect(src).toMatch(/aria-label="mobileDrawerOpen \? t\('task\.list\.close'\) : t\('task\.list\.toggle'\)"/)
  })

  test('drawer mask and LeftSidebar mobile-open wiring exist', () => {
    expect(src).toMatch(/data-testid="drawer-mask"/)
    expect(src).toMatch(/:mobile-open="mobileDrawerOpen"/)
    expect(src).toMatch(/@mobile-close="mobileDrawerOpen = false"/)
  })

  test('selecting a task closes the mobile drawer', () => {
    expect(src).toMatch(/function handleTaskSelect[\s\S]*mobileDrawerOpen\.value = false/)
  })
})

// ---------------------------------------------------------------------------
// LeftSidebar — mobile drawer (AC1 / Task 2)
// ---------------------------------------------------------------------------
describe('LeftSidebar mobile drawer - Story 24.A1 (AC1)', () => {
  const src = readFileSync(leftPath, 'utf8')

  test('declares a mobile media query at max-width 767px', () => {
    expect(src).toMatch(/@media \(max-width: 767px\)/)
  })

  test('left-sidebar becomes a fixed drawer on mobile', () => {
    const block = mobileBlock(src)
    expect(block).toMatch(/\.left-sidebar\s*\{[\s\S]*position: fixed/)
    expect(block).toMatch(/\.left-sidebar\s*\{[\s\S]*transform: translateX\(-100%\)/)
  })

  test('open state slides the drawer in', () => {
    expect(mobileBlock(src)).toMatch(/\.left-sidebar--open[\s\S]*transform: translateX\(0\)/)
  })

  test('drawer exposes a close button (a11y)', () => {
    expect(src).toMatch(/data-testid="drawer-close-btn"/)
    expect(src).toMatch(/aria-label="t\('task\.list\.close'\)"/)
  })

  test('accepts mobile-open prop and emits mobile-close', () => {
    expect(src).toMatch(/mobileOpen:\s*\{ type: Boolean, default: false \}/)
    expect(src).toMatch(/defineEmits\(\[[^\]]*'mobile-close'[^\]]*\]\)/)
  })

  test('close button and submit button reach 44px on mobile (2nd media block)', () => {
    expect(mobileBlock(src, 1)).toMatch(/\.drawer-close-btn[\s\S]*display: inline-flex/)
    expect(mobileBlock(src, 1)).toMatch(/\.submit-btn[\s\S]*min-height: 44px/)
    expect(mobileBlock(src, 1)).toMatch(/\.task-item[\s\S]*min-height: 44px/)
  })

  test('mounts with left-sidebar testid and task items intact (desktop structure)', () => {
    const tasks = [
      { task_id: 1, label: 'Alpha', status: 'finished', visibility: 'public', submitTime: '2026-08-01T00:00:00Z' },
      { task_id: 2, label: 'Beta', status: 'running', visibility: 'private', submitTime: '2026-08-02T00:00:00Z' },
    ]
    const wrapper = mountWithI18n(LeftSidebar, {
      props: { tasks, selectedTaskId: null, loading: false, mobileOpen: false },
      global: {
        stubs: {
          'el-button': { template: '<button><slot /></button>' },
          'el-empty': { template: '<div class="el-empty"></div>' },
        },
      },
    })
    expect(wrapper.find('[data-testid="left-sidebar"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="sidebar-submit-btn"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="task-item-1"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="task-item-2"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="visibility-tag"]').exists()).toBe(true)
    wrapper.unmount()
  })
})

// ---------------------------------------------------------------------------
// RightSidebar — mobile full-width stacking (AC1 / Task 3)
// ---------------------------------------------------------------------------
describe('RightSidebar mobile stacking - Story 24.A1 (AC1)', () => {
  const src = readFileSync(rightPath, 'utf8')

  test('declares a mobile media query at max-width 767px', () => {
    expect(src).toMatch(/@media \(max-width: 767px\)/)
  })

  test('right-sidebar becomes full width on mobile', () => {
    expect(mobileBlock(src)).toMatch(/\.right-sidebar[\s\S]*width: 100%/)
  })

  test('right-sidebar keeps natural height (page scroll) on mobile', () => {
    expect(mobileBlock(src)).toMatch(/\.right-sidebar[\s\S]*height: auto/)
  })

  test('mounts with right-sidebar testid intact (desktop structure)', () => {
    const wrapper = mountWithI18n(RightSidebar, {
      props: { selectedTask: null, isLoggedIn: false, toggleLoading: {}, isTaskOwner: () => false },
      global: {
        stubs: {
          TaskForm: { template: '<div data-testid="task-form"></div>' },
          TaskDetail: { template: '<div data-testid="task-detail"></div>' },
        },
      },
    })
    expect(wrapper.find('[data-testid="right-sidebar"]').exists()).toBe(true)
    wrapper.unmount()
  })
})

// ---------------------------------------------------------------------------
// AssemblyLine — mobile no-overflow layout (AC2 / Task 4)
// ---------------------------------------------------------------------------
describe('AssemblyLine mobile layout - Story 24.A1 (AC2)', () => {
  const src = readFileSync(assemblyPath, 'utf8')

  test('declares a mobile media query at max-width 767px', () => {
    expect(src).toMatch(/@media \(max-width: 767px\)/)
  })

  test('assembly-track wraps on mobile (no horizontal overflow)', () => {
    const block = mobileBlock(src)
    expect(block).toMatch(/\.assembly-track[\s\S]*flex-wrap: wrap/)
  })

  test('does not rely on overflow-x: auto as the mobile fallback', () => {
    const block = mobileBlock(src)
    expect(block).toMatch(/\.assembly-track[\s\S]*overflow-x: visible/)
    expect(block).not.toMatch(/\.assembly-track[\s\S]*overflow-x: auto/)
  })

  test('stations grid to ~3 per row on mobile', () => {
    expect(mobileBlock(src)).toMatch(/\.station[\s\S]*calc\(33\.333% - 6px\)/)
  })

  test('running-station arrow is hidden on mobile (no vertical overlap)', () => {
    expect(mobileBlock(src)).toMatch(/\.station-arrow[\s\S]*display: none/)
  })

  test('compact mode also wraps on mobile', () => {
    expect(mobileBlock(src)).toMatch(/\.assembly-line--compact \.assembly-track[\s\S]*flex-wrap: wrap/)
  })

  test('mounts with assembly-line testid intact (desktop structure)', () => {
    const wrapper = mountWithI18n(AssemblyLine, {
      props: { taskStatus: 'mapping', stepName: null, compact: false },
      global: {
        stubs: {
          'el-empty': { template: '<div class="el-empty"></div>' },
        },
      },
    })
    expect(wrapper.find('[data-testid="assembly-line"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-testid^="station-"]')).toHaveLength(6)
    wrapper.unmount()
  })
})

// ---------------------------------------------------------------------------
// LabDashboard — desktop structure preserved (AC3)
// ---------------------------------------------------------------------------
describe('LabDashboard mount - Story 24.A1 (AC3)', () => {
  test('mounts with all three column testids preserved', async () => {
    const wrapper = mountWithI18n(LabDashboard, {
      global: {
        stubs: {
          'el-empty': { template: '<div class="el-empty"></div>' },
          LeftSidebar: { template: '<div data-testid="left-sidebar"></div>' },
          RightSidebar: { template: '<div data-testid="right-sidebar"></div>' },
          AssemblyLine: { template: '<div data-testid="assembly-line"></div>' },
          UmapCanvas: { template: '<div data-testid="umap-canvas"></div>' },
        },
      },
    })
    await new Promise(r => setTimeout(r, 0))
    expect(wrapper.find('[data-testid="left-sidebar"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="center-area"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="right-sidebar"]').exists()).toBe(true)
    // Mobile entry button is part of the DOM (hidden by CSS on desktop).
    expect(wrapper.find('[data-testid="mobile-task-list-btn"]').exists()).toBe(true)
    wrapper.unmount()
  })
})
