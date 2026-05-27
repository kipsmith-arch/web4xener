/**
 * Story 14.2 LabDashboard Unit Tests (extracted from LabDashboard.test.js)
 *
 * Tests for the three-column layout selection logic:
 *   - computeSelectedTask (find task by ID/label, null/empty/edge cases)
 *   - handleTaskSelect (extract task_id or label for propagation)
 */

import { describe, test, expect } from 'vitest'

// ==================== Story 14.2 New Functions ====================

function computeSelectedTask(taskList, selectedTaskId) {
  if (selectedTaskId == null || !taskList?.length) return null
  return taskList.find(
    t => t.task_id == selectedTaskId || t.label === selectedTaskId
  ) || null
}

function handleTaskSelect(task) {
  return task ? (task.task_id || task.label) : null
}

// ==================== Tests: computeSelectedTask (Story 14.2) ====================

describe('LabDashboard computeSelectedTask - Story 14.2', () => {
  const tasks = [
    { task_id: 1, label: 'Alpha', status: 'finished' },
    { task_id: 2, label: 'Beta', status: 'running' },
    { task_id: 3, label: 'Gamma', status: 'queued' },
  ]

  test('should find task by numeric ID (loose equality)', () => {
    const result = computeSelectedTask(tasks, 2)
    expect(result).not.toBeNull()
    expect(result.task_id).toBe(2)
    expect(result.label).toBe('Beta')
  })

  test('should find task by string ID (loose equality)', () => {
    const result = computeSelectedTask(tasks, '2')
    expect(result).not.toBeNull()
    expect(result.task_id).toBe(2)
  })

  test('should find task by label', () => {
    const result = computeSelectedTask(tasks, 'Alpha')
    expect(result).not.toBeNull()
    expect(result.task_id).toBe(1)
  })

  test('should return null when selectedTaskId is null', () => {
    expect(computeSelectedTask(tasks, null)).toBeNull()
  })

  test('should return null when selectedTaskId is undefined', () => {
    expect(computeSelectedTask(tasks, undefined)).toBeNull()
  })

  test('should return null when no task matches ID', () => {
    expect(computeSelectedTask(tasks, 999)).toBeNull()
  })

  test('should return null when no task matches label', () => {
    expect(computeSelectedTask(tasks, 'Nonexistent')).toBeNull()
  })

  test('should return null for empty task list', () => {
    expect(computeSelectedTask([], 1)).toBeNull()
  })

  test('should return null for null task list', () => {
    expect(computeSelectedTask(null, 1)).toBeNull()
  })

  test('should reflect reactive status changes (WebSocket simulation)', () => {
    const mutableTasks = [
      { task_id: 1, label: 'Alpha', status: 'queued' },
      { task_id: 2, label: 'Beta', status: 'running' },
    ]
    // Before update
    expect(computeSelectedTask(mutableTasks, 2).status).toBe('running')
    // Simulate WebSocket update
    mutableTasks[1] = { ...mutableTasks[1], status: 'finished' }
    expect(computeSelectedTask(mutableTasks, 2).status).toBe('finished')
  })
})

// ==================== Tests: handleTaskSelect (Story 14.2) ====================

describe('LabDashboard handleTaskSelect - Story 14.2', () => {
  test('should return task_id for a task with numeric ID', () => {
    expect(handleTaskSelect({ task_id: 5, label: 'Task' })).toBe(5)
  })

  test('should return task_id for a task with string ID', () => {
    expect(handleTaskSelect({ task_id: 'abc', label: 'Task' })).toBe('abc')
  })

  test('should return label when task_id is null', () => {
    expect(handleTaskSelect({ task_id: null, label: 'Fallback' })).toBe('Fallback')
  })

  test('should return null when task is null', () => {
    expect(handleTaskSelect(null)).toBeNull()
  })

  test('should return null when task is undefined', () => {
    expect(handleTaskSelect(undefined)).toBeNull()
  })
})
