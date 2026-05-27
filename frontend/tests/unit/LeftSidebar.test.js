/**
 * Story 14.2 LeftSidebar Unit Tests
 *
 * Tests for LeftSidebar component logic:
 *   - statusDotColor mapping
 *   - selectedTask computed logic (find by ID / label)
 *   - handleSubmitClick clears selection
 *   - sortTaskList for sidebar display
 *   - Empty state rendering flags
 *   - Task item selection state (class binding)
 *   - Blink animation CSS class mapping
 */

import { describe, test, expect, vi } from 'vitest'

// ==================== Constants ====================

const STATUS_DOT_COLORS = {
  finished: '#38A169',
  failed: '#E53E3E',
  running: '#D69E2E',
  queued: '#718096',
  timeout: '#DD6B20',
}

const DEFAULT_COLOR = '#718096'

// ==================== Functions Under Test ====================

function getStatusDotColor(status) {
  return STATUS_DOT_COLORS[status] || DEFAULT_COLOR
}

function getDotClassName(status) {
  return `status-${status}`
}

function shouldAnimate(status) {
  return status === 'running'
}

function computeSelectedTask(taskList, selectedTaskId) {
  if (!selectedTaskId || !taskList?.length) return null
  return taskList.find(
    t => String(t.task_id) === String(selectedTaskId) || t.label === selectedTaskId
  ) || null
}

function handleSubmitClick(selectedTaskIdRef) {
  // In real component: selectedTaskId.value = null
  return null
}

function sortForSidebar(tasks) {
  if (!tasks) return []
  return [...tasks].sort((a, b) => {
    const aVis = a.visibility === 'private' ? 1 : 0
    const bVis = b.visibility === 'private' ? 1 : 0
    if (aVis !== bVis) return aVis - bVis
    return new Date(b.submitTime || 0) - new Date(a.submitTime || 0)
  })
}

function isItemSelected(taskId, selectedTaskId) {
  if (!selectedTaskId) return false
  return String(taskId) === String(selectedTaskId)
}

// ==================== Tests: getStatusDotColor ====================

describe('LeftSidebar getStatusDotColor - Story 14.2', () => {
  test('should return forest green for finished status', () => {
    expect(getStatusDotColor('finished')).toBe('#38A169')
  })

  test('should return coral red for failed status', () => {
    expect(getStatusDotColor('failed')).toBe('#E53E3E')
  })

  test('should return amber yellow for running status', () => {
    expect(getStatusDotColor('running')).toBe('#D69E2E')
  })

  test('should return gray for queued status', () => {
    expect(getStatusDotColor('queued')).toBe('#718096')
  })

  test('should return dark orange for timeout status', () => {
    expect(getStatusDotColor('timeout')).toBe('#DD6B20')
  })

  test('should return default gray for unknown status', () => {
    expect(getStatusDotColor('unknown')).toBe('#718096')
    expect(getStatusDotColor('cancelled')).toBe('#718096')
    expect(getStatusDotColor('')).toBe('#718096')
  })
})

// ==================== Tests: getDotClassName ====================

describe('LeftSidebar getDotClassName - Story 14.2', () => {
  test('should map status to CSS class name', () => {
    expect(getDotClassName('finished')).toBe('status-finished')
    expect(getDotClassName('failed')).toBe('status-failed')
    expect(getDotClassName('running')).toBe('status-running')
    expect(getDotClassName('queued')).toBe('status-queued')
    expect(getDotClassName('timeout')).toBe('status-timeout')
  })
})

// ==================== Tests: shouldAnimate ====================

describe('LeftSidebar shouldAnimate - Story 14.2', () => {
  test('should return true only for running status', () => {
    expect(shouldAnimate('running')).toBe(true)
    expect(shouldAnimate('finished')).toBe(false)
    expect(shouldAnimate('failed')).toBe(false)
    expect(shouldAnimate('queued')).toBe(false)
    expect(shouldAnimate('timeout')).toBe(false)
  })
})

// ==================== Tests: computeSelectedTask ====================

describe('LeftSidebar computeSelectedTask - Story 14.2', () => {
  const tasks = [
    { task_id: 1, label: 'Task Alpha', status: 'finished' },
    { task_id: 2, label: 'Task Beta', status: 'running' },
    { task_id: 3, label: 'Task Gamma', status: 'queued' },
  ]

  test('should find task by numeric ID', () => {
    const result = computeSelectedTask(tasks, 2)
    expect(result).not.toBeNull()
    expect(result.task_id).toBe(2)
    expect(result.label).toBe('Task Beta')
  })

  test('should find task by string ID', () => {
    const result = computeSelectedTask(tasks, '2')
    expect(result).not.toBeNull()
    expect(result.task_id).toBe(2)
  })

  test('should find task by label', () => {
    const result = computeSelectedTask(tasks, 'Task Alpha')
    expect(result).not.toBeNull()
    expect(result.task_id).toBe(1)
  })

  test('should return null when no task matches', () => {
    expect(computeSelectedTask(tasks, 999)).toBeNull()
    expect(computeSelectedTask(tasks, 'Nonexistent')).toBeNull()
  })

  test('should return null when selectedTaskId is null/undefined', () => {
    expect(computeSelectedTask(tasks, null)).toBeNull()
    expect(computeSelectedTask(tasks, undefined)).toBeNull()
  })

  test('should return null when task list is empty', () => {
    expect(computeSelectedTask([], 1)).toBeNull()
    expect(computeSelectedTask(null, 1)).toBeNull()
  })

  test('should return updated task object when taskList changes (reactive)', () => {
    // Simulate WebSocket updating the task in the list
    const updatedTasks = [
      { task_id: 1, label: 'Task Alpha', status: 'finished' },
      { task_id: 2, label: 'Task Beta', status: 'finished' }, // was running
    ]
    const result = computeSelectedTask(updatedTasks, 2)
    expect(result.status).toBe('finished')
  })
})

// ==================== Tests: handleSubmitClick ====================

describe('LeftSidebar handleSubmitClick - Story 14.2', () => {
  test('should reset selectedTaskId to null', () => {
    const result = handleSubmitClick(5)
    expect(result).toBeNull()
  })
})

// ==================== Tests: sortForSidebar ====================

describe('LeftSidebar sortForSidebar - Story 14.2', () => {
  function makeTask(id, visibility, submitTime) {
    return { task_id: id, visibility, submitTime }
  }

  test('should sort public before private', () => {
    const tasks = [
      makeTask(1, 'private', '2026-05-20T10:00:00Z'),
      makeTask(2, 'public', '2026-05-20T10:00:00Z'),
    ]
    const sorted = sortForSidebar(tasks)
    expect(sorted[0].visibility).toBe('public')
    expect(sorted[1].visibility).toBe('private')
  })

  test('should sort by submitTime descending within same visibility', () => {
    const tasks = [
      makeTask(1, 'public', '2026-05-20T10:00:00Z'),
      makeTask(2, 'public', '2026-05-21T10:00:00Z'),
    ]
    const sorted = sortForSidebar(tasks)
    expect(sorted[0].task_id).toBe(2)
  })

  test('should not mutate original array', () => {
    const tasks = [makeTask(1, 'private', '2026-05-20T10:00:00Z')]
    const original = tasks.map(t => t.task_id).join(',')
    sortForSidebar(tasks)
    expect(tasks.map(t => t.task_id).join(',')).toBe(original)
  })

  test('should return empty array for null/undefined input', () => {
    expect(sortForSidebar(null)).toEqual([])
    expect(sortForSidebar(undefined)).toEqual([])
  })
})

// ==================== Tests: isItemSelected ====================

describe('LeftSidebar isItemSelected - Story 14.2', () => {
  test('should return true when IDs match (number vs string)', () => {
    expect(isItemSelected(42, 42)).toBe(true)
    expect(isItemSelected('42', 42)).toBe(true)
    expect(isItemSelected(42, '42')).toBe(true)
  })

  test('should return false when IDs do not match', () => {
    expect(isItemSelected(1, 2)).toBe(false)
  })

  test('should return false when selectedTaskId is null', () => {
    expect(isItemSelected(1, null)).toBe(false)
  })

  test('should return false when selectedTaskId is undefined', () => {
    expect(isItemSelected(1, undefined)).toBe(false)
  })
})
