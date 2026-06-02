/**
 * Story 14.3 RightSidebar Unit Tests
 *
 * Tests for RightSidebar component conditional rendering:
 *   - TaskForm rendered when no task selected (v-if="!selectedTask")
 *   - TaskDetail rendered when task selected (v-else)
 *   - Events propagated correctly (submit-success, visibility-change)
 */

import { describe, test, expect, vi } from 'vitest'
import { mount } from '@vue/test-utils'

// ==================== Mock Sub-Components (hoisted together with vi.hoisted) ====================

const { MockTaskForm, MockTaskDetail } = vi.hoisted(() => {
  const MockTaskForm = {
    name: 'TaskForm',
    props: ['isLoggedIn'],
    emits: ['submit-success', 'cancel'],
    template: '<div class="task-form-mock" data-testid="task-form">TaskForm</div>',
  }
  const MockTaskDetail = {
    name: 'TaskDetail',
    props: ['task', 'isLoggedIn', 'toggleLoading', 'isTaskOwner'],
    emits: ['visibility-change'],
    template: '<div class="task-detail-mock" data-testid="task-detail">TaskDetail:{{ task?.label }}</div>',
  }
  return { MockTaskForm, MockTaskDetail }
})

// ==================== Import component under test ====================

import RightSidebar from '@/components/layout/RightSidebar.vue'

vi.mock('@/components/task/TaskForm.vue', () => ({ default: MockTaskForm }))
vi.mock('@/components/task/TaskDetail.vue', () => ({ default: MockTaskDetail }))

// ==================== Tests: Conditional Rendering ====================

describe('RightSidebar conditional rendering - Story 14.3', () => {
  test('should render TaskForm when selectedTask is null', () => {
    const wrapper = mount(RightSidebar, {
      props: {
        selectedTask: null,
        isLoggedIn: false,
        toggleLoading: {},
        isTaskOwner: () => false,
      },
    })
    expect(wrapper.find('[data-testid="task-form"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="task-detail"]').exists()).toBe(false)
  })

  test('should render TaskForm when selectedTask is undefined', () => {
    const wrapper = mount(RightSidebar, {
      props: {
        selectedTask: undefined,
        isLoggedIn: false,
        toggleLoading: {},
        isTaskOwner: () => false,
      },
    })
    expect(wrapper.find('[data-testid="task-form"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="task-detail"]').exists()).toBe(false)
  })

  test('should render TaskDetail when a task is selected', () => {
    const task = { task_id: 1, label: 'Selected Task' }
    const wrapper = mount(RightSidebar, {
      props: {
        selectedTask: task,
        isLoggedIn: true,
        toggleLoading: {},
        isTaskOwner: () => true,
      },
    })
    expect(wrapper.find('[data-testid="task-detail"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="task-detail"]').text()).toContain('Selected Task')
    expect(wrapper.find('[data-testid="task-form"]').exists()).toBe(false)
  })

  test('should switch from TaskForm to TaskDetail when task is selected', async () => {
    const wrapper = mount(RightSidebar, {
      props: {
        selectedTask: null,
        isLoggedIn: false,
        toggleLoading: {},
        isTaskOwner: () => false,
      },
    })
    expect(wrapper.find('[data-testid="task-form"]').exists()).toBe(true)

    const task = { task_id: 42, label: 'Switch Task' }
    await wrapper.setProps({ selectedTask: task })
    expect(wrapper.find('[data-testid="task-detail"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="task-detail"]').text()).toContain('Switch Task')
    expect(wrapper.find('[data-testid="task-form"]').exists()).toBe(false)
  })

  test('should switch back to TaskForm when selectedTask is cleared', async () => {
    const task = { task_id: 1, label: 'Some Task' }
    const wrapper = mount(RightSidebar, {
      props: {
        selectedTask: task,
        isLoggedIn: false,
        toggleLoading: {},
        isTaskOwner: () => false,
      },
    })
    expect(wrapper.find('[data-testid="task-detail"]').exists()).toBe(true)

    await wrapper.setProps({ selectedTask: null })
    expect(wrapper.find('[data-testid="task-form"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="task-detail"]').exists()).toBe(false)
  })
})

// ==================== Tests: Props Passing ====================

describe('RightSidebar props passing - Story 14.3', () => {
  test('should pass isLoggedIn to TaskForm', () => {
    const wrapper = mount(RightSidebar, {
      props: {
        selectedTask: null,
        isLoggedIn: true,
        toggleLoading: {},
        isTaskOwner: () => false,
      },
    })
    const taskForm = wrapper.findComponent(MockTaskForm)
    expect(taskForm.exists()).toBe(true)
    expect(taskForm.props('isLoggedIn')).toBe(true)
  })

  test('should pass task, isLoggedIn, toggleLoading, isTaskOwner to TaskDetail', () => {
    const task = { task_id: 5, label: 'Prop Test' }
    const isOwnerFn = () => true
    const toggleLoading = { visibility: false }
    const wrapper = mount(RightSidebar, {
      props: {
        selectedTask: task,
        isLoggedIn: true,
        toggleLoading,
        isTaskOwner: isOwnerFn,
      },
    })
    const taskDetail = wrapper.findComponent(MockTaskDetail)
    expect(taskDetail.exists()).toBe(true)
    expect(taskDetail.props('task')).toEqual(task)
    expect(taskDetail.props('isLoggedIn')).toBe(true)
    expect(taskDetail.props('toggleLoading')).toEqual(toggleLoading)
    expect(taskDetail.props('isTaskOwner')).toBe(isOwnerFn)
  })
})

// ==================== Tests: Event Propagation ====================

describe('RightSidebar event propagation - Story 14.3', () => {
  test('should emit submit-success when TaskForm emits submit-success', async () => {
    const wrapper = mount(RightSidebar, {
      props: {
        selectedTask: null,
        isLoggedIn: false,
        toggleLoading: {},
        isTaskOwner: () => false,
      },
    })

    wrapper.findComponent(MockTaskForm).vm.$emit('submit-success')
    await wrapper.vm.$nextTick()

    const emitted = wrapper.emitted()
    expect(emitted['submit-success']).toBeDefined()
  })

  test('should emit visibility-change when TaskDetail emits visibility-change', async () => {
    const task = { task_id: 1, label: 'Event Test' }
    const wrapper = mount(RightSidebar, {
      props: {
        selectedTask: task,
        isLoggedIn: true,
        toggleLoading: {},
        isTaskOwner: () => true,
      },
    })

    wrapper.findComponent(MockTaskDetail).vm.$emit('visibility-change', { visibility: 'public' })
    await wrapper.vm.$nextTick()

    const emitted = wrapper.emitted()
    expect(emitted['visibility-change']).toBeDefined()
    expect(emitted['visibility-change'][0]).toEqual([{ visibility: 'public' }])
  })
})

// ==================== Tests: CSS/Structural ====================

describe('RightSidebar structure - Story 14.3', () => {
  test('should have right-sidebar class', () => {
    const wrapper = mount(RightSidebar, {
      props: {
        selectedTask: null,
        isLoggedIn: false,
        toggleLoading: {},
        isTaskOwner: () => false,
      },
    })
    expect(wrapper.find('.right-sidebar').exists()).toBe(true)
  })

  test('should have data-testid right-sidebar', () => {
    const wrapper = mount(RightSidebar, {
      props: {
        selectedTask: null,
        isLoggedIn: false,
        toggleLoading: {},
        isTaskOwner: () => false,
      },
    })
    expect(wrapper.find('[data-testid="right-sidebar"]').exists()).toBe(true)
  })
})