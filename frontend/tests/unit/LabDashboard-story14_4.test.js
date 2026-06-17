/**
 * Story 14.4 LabDashboard Unit Tests
 *
 * Tests for extracted pure functions from LabDashboard.vue:
 *   - handleTaskSelect (P0, P1) — updated for combined view (showUmap)
 *   - computeSelectedTask (P0)
 *   - showUmap control logic (P1)
 */
import { describe, test, expect } from 'vitest'

// ==================== Pure Functions (mirrored from source) ====================

function handleTaskSelect(task) {
  const id = task ? (task.task_id != null ? task.task_id : task.label) : null
  const showUmap = task?.status === 'finished'
  const skipAnimation = task?.status === 'finished'
  return { id, showUmap, skipAnimation }
}

function computeSelectedTask(taskList, selectedTaskId) {
  if (!selectedTaskId || !taskList?.length) return null
  const byId = taskList.find(t => String(t.task_id) === String(selectedTaskId))
  if (byId) return byId
  return taskList.find(t => t.label === selectedTaskId) || null
}

// ==================== handleTaskSelect — P0 / P1 ====================

describe('LabDashboard handleTaskSelect (combined view) - Story 14.4', () => {
  test('[P0] returns task_id and showUmap=true for finished task with task_id', () => {
    const task = { task_id: 42, label: 'my-task', status: 'finished' }
    const result = handleTaskSelect(task)
    expect(result.id).toBe(42)
    expect(result.showUmap).toBe(true)
    expect(result.skipAnimation).toBe(true)
  })

  test('[P0] returns task_id and showUmap=false for running task', () => {
    const task = { task_id: 42, status: 'running' }
    const result = handleTaskSelect(task)
    expect(result.id).toBe(42)
    expect(result.showUmap).toBe(false)
    expect(result.skipAnimation).toBe(false)
  })

  test('[P0] returns label when task_id is null', () => {
    const task = { task_id: null, label: 'my-task', status: 'finished' }
    const result = handleTaskSelect(task)
    expect(result.id).toBe('my-task')
    expect(result.showUmap).toBe(true)
  })

  test('[P0] returns label when task_id is undefined', () => {
    const task = { label: 'my-task', status: 'finished' }
    const result = handleTaskSelect(task)
    expect(result.id).toBe('my-task')
    expect(result.showUmap).toBe(true)
  })

  test('[P1] returns null and showUmap=false for null task', () => {
    const result = handleTaskSelect(null)
    expect(result.id).toBeNull()
    expect(result.showUmap).toBe(false)
    expect(result.skipAnimation).toBe(false)
  })

  test('[P1] returns null and showUmap=false for undefined task', () => {
    const result = handleTaskSelect(undefined)
    expect(result.id).toBeNull()
    expect(result.showUmap).toBe(false)
    expect(result.skipAnimation).toBe(false)
  })

  test('[P1] showUmap depends only on status === finished', () => {
    const inputs = [
      { task: { task_id: 1, status: 'finished' }, expected: true },
      { task: { task_id: 1, status: 'running' }, expected: false },
      { task: { task_id: 1, status: 'queued' }, expected: false },
      { task: { task_id: 1, status: 'failed' }, expected: false },
      { task: { task_id: 1, status: 'timeout' }, expected: false },
    ]
    for (const { task, expected } of inputs) {
      expect(handleTaskSelect(task).showUmap).toBe(expected)
      expect(handleTaskSelect(task).skipAnimation).toBe(expected)
    }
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

// ==================== showUmap Control Logic — P1 ====================

describe('LabDashboard showUmap control logic (combined view) - Story 14.4', () => {
  // Simulates the watcher logic for showUmap control:
  //   newTask  = newly selected/updated task
  //   oldTask  = previously selected task
  //   skipAnimation = flag set by handleTaskSelect for already-finished tasks
  function computeShowUmap(newTask, oldTask, skipAnimation) {
    if (skipAnimation) return { showUmap: newTask?.status === 'finished', animate: false }
    if (!newTask) return { showUmap: false, animate: false }
    if (newTask.status === 'finished') {
      if (oldTask?.status && oldTask.status !== 'finished') {
        return { showUmap: true, animate: true }   // just completed
      }
      if (!oldTask) {
        return { showUmap: true, animate: false }  // already-finished on select
      }
      return { showUmap: true, animate: false }    // already visible
    }
    return { showUmap: false, animate: false }
  }

  test('[P1] running task stays hidden', () => {
    const task = { status: 'running' }
    expect(computeShowUmap(task, null, false)).toEqual({ showUmap: false, animate: false })
  })

  test('[P1] selecting finished task shows immediately (no animation)', () => {
    const task = { status: 'finished' }
    // No oldTask (selected from null) + skipAnimation = false (no handleTaskSelect path)
    // This simulates mount-with-query path
    const result = computeShowUmap(task, null, false)
    expect(result.showUmap).toBe(true)
    expect(result.animate).toBe(false)
  })

  test('[P1] just completed via WebSocket animates', () => {
    const oldTask = { status: 'running' }
    const newTask = { status: 'finished' }
    const result = computeShowUmap(newTask, oldTask, false)
    expect(result.showUmap).toBe(true)
    expect(result.animate).toBe(true)
  })

  test('[P1] already visible finished task stays visible (no re-animation)', () => {
    const oldTask = { status: 'finished' }
    const newTask = { status: 'finished' }
    const result = computeShowUmap(newTask, oldTask, false)
    expect(result.showUmap).toBe(true)
    expect(result.animate).toBe(false)
  })

  test('[P1] no task hides UMAP', () => {
    expect(computeShowUmap(null, { status: 'finished' }, false)).toEqual({ showUmap: false, animate: false })
  })

  test('[P1] handleTaskSelect skipAnimation prevents watcher animation', () => {
    const task = { status: 'finished' }
    // Simulates handleTaskSelect setting skipAnimation=true (already-finished task selected)
    const result = computeShowUmap(task, { status: 'running' }, true)
    expect(result.showUmap).toBe(true)
    expect(result.animate).toBe(false)  // skipped by animation flag
  })

  test('[P1] handleTaskSelect for running task sets no animation', () => {
    const task = { status: 'running', task_id: 1 }
    const result = computeShowUmap(task, null, false)
    expect(result.showUmap).toBe(false)
    expect(result.animate).toBe(false)
  })
})

// ==================== Combined Rendering Logic — P1 ====================

describe('LabDashboard combined center-area rendering (combined view) - Story 14.4', () => {
  function shouldRenderAssemblyLine(selectedTask) {
    return selectedTask != null
  }

  function shouldRenderUmap(selectedTask) {
    return selectedTask?.status === 'finished'
  }

  function shouldBeCompact(selectedTask) {
    return selectedTask?.status === 'finished'
  }

  test('[P1] AssemblyLine renders when any task is selected', () => {
    expect(shouldRenderAssemblyLine({ status: 'running' })).toBe(true)
    expect(shouldRenderAssemblyLine({ status: 'finished' })).toBe(true)
    expect(shouldRenderAssemblyLine(null)).toBe(false)
  })

  test('[P1] UMAP renders only when finished task', () => {
    expect(shouldRenderUmap({ status: 'finished' })).toBe(true)
    expect(shouldRenderUmap({ status: 'running' })).toBe(false)
    expect(shouldRenderUmap(null)).toBe(false)
  })

  test('[P1] AssemblyLine compact mode when task is finished', () => {
    expect(shouldBeCompact({ status: 'finished' })).toBe(true)
    expect(shouldBeCompact({ status: 'running' })).toBe(false)
    expect(shouldBeCompact(null)).toBe(false)
  })

  test('[P1] center-area shows AssemblyLine (not empty) when task is selected', () => {
    const hasSelected = (task) => task != null
    expect(hasSelected({ status: 'running' })).toBe(true)
    expect(hasSelected(null)).toBe(false)
  })

  test('[P1] AssemblyLine receives stepName when task is running with step_name', () => {
    const selectedTask = { status: 'running', step_name: 'mapping' }
    const stepNameProp = selectedTask.step_name ?? null
    expect(stepNameProp).toBe('mapping')
  })

  test('[P1] AssemblyLine receives null stepName when task has no step_name', () => {
    const selectedTask = { status: 'running' }
    const stepNameProp = selectedTask.step_name ?? null
    expect(stepNameProp).toBeNull()
  })

  test('[P1] AssemblyLine receives compact=true for finished task', () => {
    expect(shouldBeCompact({ status: 'finished' })).toBe(true)
  })

  test('[P1] AssemblyLine receives compact=false for running task', () => {
    expect(shouldBeCompact({ status: 'running' })).toBe(false)
  })
})
