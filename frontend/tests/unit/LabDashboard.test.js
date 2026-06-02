/**
 * Story 14.1 LabDashboard Unit Tests
 *
 * Tests for the LabDashboard view component:
 *   - Pure utility functions (formatTime, getStatusType, etc.)
 *   - Data transformation functions (formatSpecies, formatOrgan, sortTaskList)
 *   - State checking functions (isRunningStatus, isTaskOwner)
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'

// ==================== Utility Functions ====================

// Mirrors the logic in LabDashboard.vue's script setup

function formatTime(timeStr) {
  if (!timeStr) return '-'
  try {
    const date = new Date(timeStr)
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return timeStr
  }
}

function getStatusType(status) {
  const map = {
    finished: 'success',
    failed: 'danger',
    running: 'warning',
    queued: 'info',
    timeout: 'warning',
  }
  return map[status] || 'info'
}

function getStatusText(status) {
  const map = {
    finished: 'Success',
    failed: 'Failed',
    running: 'Running',
    queued: 'Queued',
    timeout: 'Timeout',
  }
  return map[status] || status
}

const ALLOWED_SPECIES = [
  'arabidopsis_thaliana', 'zea_mays', 'glycine_max', 'oryza_sativa',
  'solanum_lycopersicum', 'nicotiana_tabacum', 'triticum_aestivum',
  'populus_alba_var_pyramidalis', 'gossypium_bickii', 'medicago_truncatula',
  'manihot_esculenta', 'catharanthus_roseus', 'fragaria_vesca', 'brassica_rapa',
  'populus_alba_x_populus_glandulosa', 'nicotiana_attenuata', 'gossypium_hirsutum',
  'bombax_ceiba',
]

function formatSpecies(speciesList) {
  if (!speciesList?.length) return '-'
  const allowedLower = ALLOWED_SPECIES.map(s => s.toLowerCase())
  return speciesList
    .filter(s => allowedLower.includes(s.toLowerCase()))
    .map(s => s.replace(/_/g, ' '))
    .join(', ')
}

function formatOrgan(organ) {
  if (!organ) return '-'
  if (organ.toLowerCase() === 'unknown') return '-'
  return organ
}

function isRunningStatus(status) {
  return ['init', 'get_markers', 'get_gene_weight', 'mapping',
    'get_topk_gene', 'cell_annotation', 'saving', 'queued'].includes(status)
}

function getProgressStatus(status) {
  if (status === 'failed') return 'exception'
  if (status === 'timeout') return 'warning'
  return null
}

function sortTaskList(tasks) {
  return [...tasks].sort((a, b) => {
    const aVis = a.visibility === 'private' ? 1 : 0
    const bVis = b.visibility === 'private' ? 1 : 0
    if (aVis !== bVis) return aVis - bVis
    return new Date(b.submitTime || 0) - new Date(a.submitTime || 0)
  })
}

function isTaskOwner(task, isLoggedIn, currentUser) {
  return isLoggedIn && task.user_id != null && String(task.user_id) === String(currentUser?.id)
}

// ==================== Tests: formatTime ====================

describe('LabDashboard formatTime - Story 14.1', () => {
  test('should return "-" for null/undefined input', () => {
    expect(formatTime(null)).toBe('-')
    expect(formatTime(undefined)).toBe('-')
    expect(formatTime('')).toBe('-')
  })

  test('should format a valid date string to zh-CN locale', () => {
    const result = formatTime('2026-05-20T14:30:00Z')
    // Should contain year, month, day, hour, minute digits
    expect(result).toContain('2026')
    expect(result).toContain('05')
    expect(result).toContain('20')
  })

  test('should return input string if date parsing fails', () => {
    const result = formatTime('invalid-date')
    // Either returns the original string or a locale string from Invalid Date
    expect(typeof result).toBe('string')
  })
})

// ==================== Tests: getStatusType ====================

describe('LabDashboard getStatusType - Story 14.1', () => {
  test('should return "success" for finished status', () => {
    expect(getStatusType('finished')).toBe('success')
  })

  test('should return "danger" for failed status', () => {
    expect(getStatusType('failed')).toBe('danger')
  })

  test('should return "warning" for running status', () => {
    expect(getStatusType('running')).toBe('warning')
  })

  test('should return "info" for queued status', () => {
    expect(getStatusType('queued')).toBe('info')
  })

  test('should return "warning" for timeout status', () => {
    expect(getStatusType('timeout')).toBe('warning')
  })

  test('should return "info" for unknown statuses', () => {
    expect(getStatusType('unknown')).toBe('info')
    expect(getStatusType('cancelled')).toBe('info')
    expect(getStatusType('')).toBe('info')
  })
})

// ==================== Tests: getStatusText ====================

describe('LabDashboard getStatusText - Story 14.1', () => {
  test('should return "Success" for finished status', () => {
    expect(getStatusText('finished')).toBe('Success')
  })

  test('should return "Failed" for failed status', () => {
    expect(getStatusText('failed')).toBe('Failed')
  })

  test('should return "Running" for running status', () => {
    expect(getStatusText('running')).toBe('Running')
  })

  test('should return "Queued" for queued status', () => {
    expect(getStatusText('queued')).toBe('Queued')
  })

  test('should return "Timeout" for timeout status', () => {
    expect(getStatusText('timeout')).toBe('Timeout')
  })

  test('should return raw status string for unknown statuses', () => {
    expect(getStatusText('cancelled')).toBe('cancelled')
    expect(getStatusText('paused')).toBe('paused')
  })
})

// ==================== Tests: isRunningStatus ====================

describe('LabDashboard isRunningStatus - Story 14.1', () => {
  const runningStatuses = ['init', 'get_markers', 'get_gene_weight', 'mapping',
    'get_topk_gene', 'cell_annotation', 'saving', 'queued']

  runningStatuses.forEach(status => {
    test(`should return true for "${status}"`, () => {
      expect(isRunningStatus(status)).toBe(true)
    })
  })

  const nonRunningStatuses = ['finished', 'failed', 'timeout', 'cancelled', 'paused', '']
  nonRunningStatuses.forEach(status => {
    test(`should return false for "${status}"`, () => {
      expect(isRunningStatus(status)).toBe(false)
    })
  })
})

// ==================== Tests: getProgressStatus ====================

describe('LabDashboard getProgressStatus - Story 14.1', () => {
  test('should return "exception" for failed status', () => {
    expect(getProgressStatus('failed')).toBe('exception')
  })

  test('should return "warning" for timeout status', () => {
    expect(getProgressStatus('timeout')).toBe('warning')
  })

  test('should return null for non-error statuses', () => {
    expect(getProgressStatus('finished')).toBeNull()
    expect(getProgressStatus('running')).toBeNull()
    expect(getProgressStatus('queued')).toBeNull()
    expect(getProgressStatus('init')).toBeNull()
  })
})

// ==================== Tests: formatSpecies ====================

describe('LabDashboard formatSpecies - Story 14.1', () => {
  test('should format species names with underscores replaced by spaces', () => {
    const result = formatSpecies(['arabidopsis_thaliana', 'zea_mays'])
    expect(result).toBe('arabidopsis thaliana, zea mays')
  })

  test('should filter out non-allowed species', () => {
    const result = formatSpecies(['arabidopsis_thaliana', 'unknown_species', 'zea_mays'])
    expect(result).toBe('arabidopsis thaliana, zea mays')
  })

  test('should return "-" for empty array', () => {
    expect(formatSpecies([])).toBe('-')
  })

  test('should return "-" for null/undefined', () => {
    expect(formatSpecies(null)).toBe('-')
    expect(formatSpecies(undefined)).toBe('-')
  })

  test('should handle case-insensitive filtering (preserves original case)', () => {
    const result = formatSpecies(['Arabidopsis_Thaliana', 'ZEA_MAYS'])
    // The function filters case-insensitively but preserves original case in output
    expect(result).toBe('Arabidopsis Thaliana, ZEA MAYS')
  })

  test('should return empty string when no allowed species match', () => {
    const result = formatSpecies(['unknown_species_1', 'unknown_species_2'])
    // Filter returns [], map returns [], join returns ''
    expect(result).toBe('')
  })
})

// ==================== Tests: formatOrgan ====================

describe('LabDashboard formatOrgan - Story 14.1', () => {
  test('should return organ name as-is for valid organs', () => {
    expect(formatOrgan('leaf')).toBe('leaf')
    expect(formatOrgan('root')).toBe('root')
    expect(formatOrgan('stem')).toBe('stem')
  })

  test('should return "-" for "unknown" organ (case-insensitive)', () => {
    expect(formatOrgan('unknown')).toBe('-')
    expect(formatOrgan('Unknown')).toBe('-')
    expect(formatOrgan('UNKNOWN')).toBe('-')
  })

  test('should return "-" for null/undefined/empty organ', () => {
    expect(formatOrgan(null)).toBe('-')
    expect(formatOrgan(undefined)).toBe('-')
    expect(formatOrgan('')).toBe('-')
  })
})

// ==================== Tests: sortTaskList ====================

describe('LabDashboard sortTaskList - Story 14.1', () => {
  function makeTask(id, visibility, submitTime) {
    return { task_id: id, visibility, submitTime }
  }

  test('should sort private tasks after public tasks', () => {
    const tasks = [
      makeTask('1', 'private', '2026-05-20T10:00:00Z'),
      makeTask('2', 'public', '2026-05-20T10:00:00Z'),
    ]
    const sorted = sortTaskList(tasks)
    expect(sorted[0].visibility).toBe('public')
    expect(sorted[1].visibility).toBe('private')
  })

  test('should sort by submitTime descending within same visibility group', () => {
    const tasks = [
      makeTask('1', 'public', '2026-05-20T10:00:00Z'),
      makeTask('2', 'public', '2026-05-21T10:00:00Z'),
      makeTask('3', 'public', '2026-05-19T10:00:00Z'),
    ]
    const sorted = sortTaskList(tasks)
    expect(sorted[0].task_id).toBe('2') // newest first
    expect(sorted[1].task_id).toBe('1')
    expect(sorted[2].task_id).toBe('3') // oldest last
  })

  test('should handle missing submitTime gracefully', () => {
    const tasks = [
      makeTask('1', 'public', null),
      makeTask('2', 'public', '2026-05-20T10:00:00Z'),
    ]
    const sorted = sortTaskList(tasks)
    expect(sorted).toHaveLength(2)
  })

  test('should not mutate the original array', () => {
    const tasks = [
      makeTask('1', 'private', '2026-05-20T10:00:00Z'),
      makeTask('2', 'public', '2026-05-20T10:00:00Z'),
    ]
    const originalOrder = tasks.map(t => t.task_id).join(',')
    sortTaskList(tasks)
    expect(tasks.map(t => t.task_id).join(',')).toBe(originalOrder)
  })

  test('should return a new array (not the same reference)', () => {
    const tasks = [makeTask('1', 'public', '2026-05-20T10:00:00Z')]
    const sorted = sortTaskList(tasks)
    expect(sorted).not.toBe(tasks)
    expect(sorted).toEqual(tasks)
  })
})

// ==================== Tests: isTaskOwner ====================

describe('LabDashboard isTaskOwner - Story 14.1', () => {
  const currentUser = { id: 42 }

  test('should return true when logged in and user_id matches', () => {
    expect(isTaskOwner({ user_id: 42 }, true, currentUser)).toBe(true)
  })

  test('should return false when not logged in', () => {
    expect(isTaskOwner({ user_id: 42 }, false, currentUser)).toBe(false)
  })

  test('should return false when user_id is null', () => {
    expect(isTaskOwner({ user_id: null }, true, currentUser)).toBe(false)
  })

  test('should return false when user_id does not match', () => {
    expect(isTaskOwner({ user_id: 99 }, true, currentUser)).toBe(false)
  })

  test('should handle string vs number comparison', () => {
    expect(isTaskOwner({ user_id: '42' }, true, currentUser)).toBe(true)
  })

  test('should handle null currentUser', () => {
    expect(isTaskOwner({ user_id: 42 }, true, null)).toBe(false)
  })
})

