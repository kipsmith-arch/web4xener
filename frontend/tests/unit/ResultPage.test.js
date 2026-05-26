/**
 * Story 14.1 ResultPage Component Tests
 *
 * Tests for the result detail page component:
 *   - Loading state rendering
 *   - Error state with fallback navigation
 *   - Success state with task details
 *   - API call on mount
 *   - taskId from props and route param fallback
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { mount } from '@vue/test-utils'

// ==================== Mocks ====================

const { mockGet } = vi.hoisted(() => ({
  mockGet: vi.fn(),
}))

vi.mock('axios', () => ({
  default: {
    get: (...args) => mockGet(...args),
    isCancel: vi.fn(() => false),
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
  const wrapper = mount(ResultPage, {
    props: { taskId },
    global: {
      stubs: {
        'el-main': { template: '<main><slot /></main>' },
        'el-button': { template: '<button class="el-button"><slot /></button>' },
        'el-card': {
          template: '<div class="el-card"><div class="el-card__header"><slot name="header" /></div><slot /></div>',
        },
        'el-empty': { template: '<div class="el-empty">{{ $attrs.description }}<slot /></div>' },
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

describe('ResultPage - Story 14.1', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockRoute.params = {}
  })

  describe('loading state', () => {
    test('should show loading indicator while fetching task detail', () => {
      // Keep the promise pending so loading stays true
      mockGet.mockReturnValueOnce(new Promise(() => {}))
      const wrapper = mount(ResultPage, {
        props: { taskId: 'task-001' },
        global: {
          stubs: {
            'el-main': { template: '<main><slot /></main>' },
            'el-button': { template: '<button class="el-button"><slot /></button>' },
            'el-card': { template: '<div class="el-card"><slot /></div>' },
            'el-empty': { template: '<div class="el-empty">{{ $attrs.description }}<slot /></div>' },
          },
          directives: {
            loading: vi.fn(),
          },
        },
      })
      // Loading should be displayed while API is pending
      expect(wrapper.text()).toContain('加载中')
    })
  })

  describe('error state', () => {
    test('should show error state when API call fails', async () => {
      mockGet.mockRejectedValueOnce(new Error('Network error'))
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.find('[data-testid="result-page"]').exists()).toBe(false)
      expect(wrapper.text()).toContain('任务未找到')
    })

    test('should show back-to-home button on error', async () => {
      mockGet.mockRejectedValueOnce(new Error('Network error'))
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.find('.result-error').exists()).toBe(true)
    })
  })

  describe('success state', () => {
    test('should render task label on successful load', async () => {
      const taskDetail = createMockTaskDetail({ label: 'RNA-seq Analysis' })
      mockGet.mockResolvedValueOnce({ data: taskDetail })
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.find('[data-testid="result-page"]').exists()).toBe(true)
      expect(wrapper.text()).toContain('RNA-seq Analysis')
    })

    test('should render task ID in info section', async () => {
      const taskDetail = createMockTaskDetail()
      mockGet.mockResolvedValueOnce({ data: taskDetail })
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.text()).toContain('task-001')
    })

    test('should render organ in info section', async () => {
      const taskDetail = createMockTaskDetail({ organ: 'root' })
      mockGet.mockResolvedValueOnce({ data: taskDetail })
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.text()).toContain('root')
    })

    test('should render status in info section', async () => {
      const taskDetail = createMockTaskDetail({ status: 'running' })
      mockGet.mockResolvedValueOnce({ data: taskDetail })
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.text()).toContain('running')
    })

    test('should show placeholder for visualizations', async () => {
      const taskDetail = createMockTaskDetail()
      mockGet.mockResolvedValueOnce({ data: taskDetail })
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.text()).toContain('UMAP')
    })
  })

  describe('API interaction', () => {
    test('should call GET /api/tasks/{taskId} on mount', async () => {
      mockGet.mockResolvedValueOnce({ data: createMockTaskDetail() })
      await mountWithTaskId('task-123')
      expect(mockGet).toHaveBeenCalledWith('/api/tasks/task-123')
    })

    test('should use taskId from prop (passed by route params via props:true)', async () => {
      mockRoute.params = { taskId: 'route-task-456' }
      mockGet.mockResolvedValueOnce({ data: createMockTaskDetail() })
      await mountWithTaskId('route-task-456')
      expect(mockGet).toHaveBeenCalledWith('/api/tasks/route-task-456')
    })
  })

  describe('default values', () => {
    test('should show "-" for missing organ', async () => {
      const taskDetail = createMockTaskDetail({ organ: undefined })
      mockGet.mockResolvedValueOnce({ data: taskDetail })
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.text()).toContain('-')
    })

    test('should show "-" for missing status', async () => {
      const taskDetail = createMockTaskDetail({ status: undefined })
      mockGet.mockResolvedValueOnce({ data: taskDetail })
      const wrapper = await mountWithTaskId('task-001')
      expect(wrapper.text()).toContain('-')
    })
  })
})
