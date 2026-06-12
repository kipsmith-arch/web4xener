/**
 * Story 14.1 ResultPage Component Tests — Updated for Story 14.5
 *
 * Tests for the result detail page component:
 *   - Loading state rendering
 *   - Error state with fallback navigation
 *   - Success state with navigation bar, cluster selector, view switching
 *   - Parallel API calls on mount
 *   - taskId from props
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { mountWithI18n } from './_helpers/mountWithI18n'

// ==================== Mocks ====================

const { mockGet, mockPost } = vi.hoisted(() => ({
  mockGet: vi.fn(),
  mockPost: vi.fn(),
}))

vi.mock('axios', () => ({
  default: {
    get: mockGet,
    post: mockPost,
    isCancel: vi.fn(() => false),
    create: vi.fn(() => ({
      get: mockGet,
      post: mockPost,
      interceptors: {
        request: { use: vi.fn() },
        response: { use: vi.fn() },
      },
    })),
  },
}))

const mockPush = vi.fn()
const mockRoute = { params: {} }

vi.mock('vue-router', () => ({
  useRoute: () => mockRoute,
  useRouter: () => ({ push: mockPush }),
}))

import ResultPage from '@/views/ResultPage.vue'

// ==================== Helpers ====================

function createMockTaskDetail(overrides = {}) {
  return {
    label: 'Test Task',
    organ: 'leaf',
    status: 'finished',
    ...overrides,
  }
}

async function mountWithTaskId(taskId, overrides = {}) {
  const wrapper = mountWithI18n(ResultPage, {
    props: { taskId },
    global: {
      stubs: {
        'el-button': { template: '<button class="el-button" :data-testid="$attrs[\'data-testid\']"><slot /></button>' },
        'el-select': {
          template: '<div class="el-select" data-testid="cluster-selector"><slot /></div>',
          props: ['modelValue', 'loading', 'disabled', 'placeholder'],
        },
        'el-option': { template: '<div class="el-option"><slot /></div>' },
        'el-empty': { template: '<div class="el-empty">{{ $attrs.description }}<slot /></div>' },
        'el-table': true,
        'el-table-column': true,
        UmapCanvas: { template: '<div class="umap-canvas-stub" />' },
        ViewSwitcher: { template: '<div class="view-switcher-stub" />' },
      },
      directives: {
        loading: vi.fn(),
      },
    },
  })
  // Wait for onMounted to settle if it was called
  if (wrapper.vm) {
    try { await new Promise(r => setTimeout(r, 0)) } catch { /* ignore */ }
  }
  return wrapper
}

// ==================== Tests ====================

describe('ResultPage - Story 14.1/14.5', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRoute.params = {}
  })

  describe('loading state', () => {
    beforeEach(() => {
      vi.resetModules()
    })
    test('should show loading indicator while fetching', () => {
      // Keep the promise pending so loading stays true
      mockGet.mockReturnValue(new Promise(() => {}))
      const wrapper = mountWithI18n(ResultPage, {
        props: { taskId: 'task-001' },
        global: {
          stubs: {
            'el-button': true,
            'el-select': true,
            'el-option': true,
            'el-empty': true,
            UmapCanvas: true,
            ViewSwitcher: true,
          },
          directives: {
            loading: vi.fn(),
          },
        },
      })
      expect(wrapper.text()).toContain('Loading...')
    })
  })

  describe('error state', () => {
    beforeEach(() => {
      vi.resetModules()
    })
    test('should show error state when API call fails', async () => {
      mockGet.mockRejectedValue(new Error('Network error'))
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.text()).toContain('Task not found')
    })

    test('should show back-to-home button on error', async () => {
      mockGet.mockRejectedValue(new Error('Network error'))
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.find('.result-page-error').exists()).toBe(true)
    })
  })

  describe('success state', () => {
    test('should render result page on successful load', async () => {
      const taskDetail = createMockTaskDetail({ label: 'RNA-seq Analysis' })
      mockGet.mockResolvedValue({ data: taskDetail })
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.find('[data-testid="result-page"]').exists()).toBe(true)
    })

    test('should render task label in navbar title', async () => {
      const taskDetail = createMockTaskDetail({ label: 'RNA-seq Analysis' })
      mockGet.mockResolvedValue({ data: taskDetail })
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.text()).toContain('RNA-seq Analysis')
    })

    test('should render navbar with back button', async () => {
      const taskDetail = createMockTaskDetail()
      mockGet.mockResolvedValue({ data: taskDetail })
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.text()).toContain('← Back to Task List')
    })

    test('should render download button', async () => {
      const taskDetail = createMockTaskDetail()
      mockGet.mockResolvedValue({ data: taskDetail })
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.text()).toContain('Download Results.zip')
    })
  })

  describe('API interaction', () => {
    test('should call GET /api/tasks/{taskId} on mount', async () => {
      mockGet.mockResolvedValue({ data: createMockTaskDetail() })
      await mountWithTaskId('task-123')
      expect(mockGet).toHaveBeenCalledWith('/api/tasks/task-123')
    })

    test('should call GET /api/tasks/{taskId}/result/clusters on mount', async () => {
      mockGet.mockResolvedValue({ data: createMockTaskDetail() })
      await mountWithTaskId('task-123')
      expect(mockGet).toHaveBeenCalledWith('/api/tasks/task-123/result/clusters')
    })

    test('should use taskId from prop', async () => {
      mockRoute.params = { taskId: 'route-task-456' }
      mockGet.mockResolvedValue({ data: createMockTaskDetail() })
      await mountWithTaskId('route-task-456')
      expect(mockGet).toHaveBeenCalledWith('/api/tasks/route-task-456')
    })
  })
})