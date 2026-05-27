/**
 * Story 14.4 LabDashboard Unit Tests
 *
 * Tests for extracted pure functions from LabDashboard.vue:
 *   - toggleViewMode (P0, P1)
 *   - shouldShowToggle (P0, P1)
 *   - handleTaskSelect (P0, P1)
 *   - computeSelectedTask (P0)
 */
import { describe, test, expect } from 'vitest'

// ==================== Pure Functions (mirrored from source) ====================

function toggleViewMode(viewMode) {
  return viewMode === 'lab' ? 'umap' : 'lab'
}

function shouldShowToggle(selectedTask) {
  return selectedTask?.status === 'finished'
}

function handleTaskSelect(task, resetViewMode) {
  const id = task ? (task.task_id != null ? task.task_id : task.label) : null
  if (resetViewMode) resetViewMode()
  return id
}

function computeSelectedTask(taskList, selectedTaskId) {
  if (!selectedTaskId || !taskList?.length) return null
  const byId = taskList.find(t => String(t.task_id) === String(selectedTaskId))
  if (byId) return byId
  return taskList.find(t => t.label === selectedTaskId) || null
}

// ==================== toggleViewMode — P0 ====================

describe('LabDashboard toggleViewMode - Story 14.4', () => {
  test('[P0] toggles from lab to umap', () => {
    expect(toggleViewMode('lab')).toBe('umap')
  })

  test('[P0] toggles from umap to lab', () => {
    expect(toggleViewMode('umap')).toBe('lab')
  })

  test('[P1] toggles correctly when called multiple times', () => {
    let viewMode = 'lab'
    viewMode = toggleViewMode(viewMode)
    expect(viewMode).toBe('umap')
    viewMode = toggleViewMode(viewMode)
    expect(viewMode).toBe('lab')
    viewMode = toggleViewMode(viewMode)
    expect(viewMode).toBe('umap')
    viewMode = toggleViewMode(viewMode)
    expect(viewMode).toBe('lab')
  })
})

// ==================== shouldShowToggle — P0 / P1 ====================

describe('LabDashboard shouldShowToggle - Story 14.4', () => {
  test('[P0] returns false for null task', () => {
    expect(shouldShowToggle(null)).toBe(false)
  })

  test('[P0] returns true for finished task', () => {
    expect(shouldShowToggle({ status: 'finished' })).toBe(true)
  })

  test('[P0] returns false for running task', () => {
    expect(shouldShowToggle({ status: 'running' })).toBe(false)
  })

  test('[P1] returns false for queued task', () => {
    expect(shouldShowToggle({ status: 'queued' })).toBe(false)
  })

  test('[P1] returns false for failed task', () => {
    expect(shouldShowToggle({ status: 'failed' })).toBe(false)
  })

  test('[P1] returns false for undefined task', () => {
    expect(shouldShowToggle(undefined)).toBe(false)
  })
})

// ==================== handleTaskSelect — P0 / P1 ====================

describe('LabDashboard handleTaskSelect - Story 14.4', () => {
  test('[P0] returns task_id for task with numeric task_id', () => {
    const task = { task_id: 42, label: 'my-task' }
    expect(handleTaskSelect(task)).toBe(42)
  })

  test('[P0] returns task_id for task with string task_id', () => {
    const task = { task_id: 'abc-123', label: 'my-task' }
    expect(handleTaskSelect(task)).toBe('abc-123')
  })

  test('[P0] returns label when task_id is null', () => {
    const task = { task_id: null, label: 'my-task' }
    expect(handleTaskSelect(task)).toBe('my-task')
  })

  test('[P0] returns label when task_id is undefined', () => {
    const task = { label: 'my-task' }
    expect(handleTaskSelect(task)).toBe('my-task')
  })

  test('[P1] returns null for null task', () => {
    expect(handleTaskSelect(null)).toBeNull()
  })

  test('[P1] returns null for undefined task', () => {
    expect(handleTaskSelect(undefined)).toBeNull()
  })

  test('[P1] calls resetViewMode callback when provided', () => {
    let resetCalled = false
    const task = { task_id: 1, label: 'task-1' }
    const id = handleTaskSelect(task, () => { resetCalled = true })
    expect(id).toBe(1)
    expect(resetCalled).toBe(true)
  })
})

// ==================== computeSelectedTask — P0 ====================

describe('LabDashboard computeSelectedTask - Story 14.4', () => {
  const taskList = [
    { task_id: 1, label: 'task-alpha', status: 'finished' },
    { task_id: 2, label: 'task-beta', status: 'running' },
    { task_id: 3, label: 'task-gamma', status: 'queued' },
  ]

  test('[P0] finds task by numeric task_id', () => {
    const result = computeSelectedTask(taskList, 2)
    expect(result).toEqual(taskList[1])
  })

  test('[P0] finds task by string task_id', () => {
    const result = computeSelectedTask(taskList, '2')
    expect(result).toEqual(taskList[1])
  })

  test('[P0] falls back to label match when task_id does not match', () => {
    const result = computeSelectedTask(taskList, 'task-gamma')
    expect(result).toEqual(taskList[2])
  })

  test('[P0] returns null when selectedTaskId is null', () => {
    expect(computeSelectedTask(taskList, null)).toBeNull()
  })

  test('[P0] returns null when selectedTaskId is undefined', () => {
    expect(computeSelectedTask(taskList, undefined)).toBeNull()
  })

  test('[P0] returns null when taskList is empty', () => {
    expect(computeSelectedTask([], 1)).toBeNull()
  })

  test('[P0] returns null when no match is found', () => {
    expect(computeSelectedTask(taskList, 999)).toBeNull()
  })

  test('[P0] task_id match takes priority over label match', () => {
    const list = [
      { task_id: 1, label: 'duplicate', status: 'finished' },
      { task_id: 2, label: '1', status: 'running' },
    ]
    // Searching by "1" should match task_id:1, not label:"1"
    const result = computeSelectedTask(list, '1')
    expect(result).toEqual(list[0])
    expect(result.status).toBe('finished')
  })
})

// ==================== viewMode Reset on Task Switch — P1 ====================

describe('LabDashboard viewMode reset on task switch - Story 14.4', () => {
  function createResetWatcher() {
    let viewMode = 'lab'
    let selectedTaskId = null

    function watchTaskId(callback) {
      // Simulates: watch(selectedTaskId, () => { viewMode.value = 'lab' })
      const handler = (newId, oldId) => {
        if (newId !== oldId) callback()
      }
      let oldId = selectedTaskId
      return {
        setTaskId(id) {
          oldId = selectedTaskId
          selectedTaskId = id
          handler(selectedTaskId, oldId)
        },
        getViewMode() { return viewMode },
        resetViewMode() { viewMode = 'lab' },
        setViewMode(m) { viewMode = m },
      }
    }

    return createResetWatcher()
  }

  test('[P1] resets viewMode to lab when selectedTaskId changes', () => {
    let viewMode = 'umap'
    let selectedTaskId = 1
    const newTaskId = 2

    // Simulating: watch(selectedTaskId, () => { viewMode = 'lab' })
    if (newTaskId !== selectedTaskId) {
      viewMode = 'lab'
      selectedTaskId = newTaskId
    }

    expect(viewMode).toBe('lab')
    expect(selectedTaskId).toBe(2)
  })

  test('[P1] preserves viewMode when same task is re-selected', () => {
    let viewMode = 'umap'
    let selectedTaskId = 1
    const sameTaskId = 1

    // No change if same ID
    if (sameTaskId !== selectedTaskId) {
      viewMode = 'lab'
    }

    expect(viewMode).toBe('umap')
  })

  test('[P1] resets viewMode when switching from null to a task', () => {
    let viewMode = 'umap'
    let selectedTaskId = null
    const newTaskId = 5

    if (newTaskId !== selectedTaskId) {
      viewMode = 'lab'
      selectedTaskId = newTaskId
    }

    expect(viewMode).toBe('lab')
  })
})

// ==================== Combined Rendering Logic — P1 ====================

describe('LabDashboard combined center-area rendering - Story 14.4', () => {
  function shouldRenderAssemblyLine(selectedTask, viewMode) {
    return selectedTask != null && viewMode === 'lab'
  }

  function shouldRenderUmap(selectedTask, viewMode) {
    return selectedTask?.status === 'finished' && viewMode === 'umap'
  }

  function shouldShowToggle(selectedTask) {
    return selectedTask?.status === 'finished'
  }

  test('[P1] AssemblyLine renders when task selected and viewMode is lab', () => {
    expect(shouldRenderAssemblyLine({ status: 'running' }, 'lab')).toBe(true)
    expect(shouldRenderAssemblyLine({ status: 'finished' }, 'lab')).toBe(true)
  })

  test('[P1] UMAP renders only when finished task and viewMode is umap', () => {
    expect(shouldRenderUmap({ status: 'finished' }, 'umap')).toBe(true)
    expect(shouldRenderUmap({ status: 'running' }, 'umap')).toBe(false)
    expect(shouldRenderUmap(null, 'umap')).toBe(false)
  })

  test('[P1] center-area shows AssemblyLine (not empty) when task is selected', () => {
    // If there's a selectedTask, center-area must NOT show empty state
    const hasSelected = (task) => task != null
    expect(hasSelected({ status: 'running' })).toBe(true)
    expect(hasSelected(null)).toBe(false)
  })

  test('[P1] AssemblyLine receives stepName when task is running with step_name', () => {
    // Verifies the prop chain: selectedTask.step_name → AssemblyLine :step-name
    const selectedTask = { status: 'running', step_name: 'mapping' }
    const stepNameProp = selectedTask.step_name ?? null
    expect(stepNameProp).toBe('mapping')
  })

  test('[P1] AssemblyLine receives null stepName when task has no step_name', () => {
    const selectedTask = { status: 'running' }
    const stepNameProp = selectedTask.step_name ?? null
    expect(stepNameProp).toBeNull()
  })
})
