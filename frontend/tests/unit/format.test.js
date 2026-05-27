/**
 * Story 14.3 format.js Unit Tests
 *
 * Tests for shared formatting utility functions extracted to frontend/src/utils/format.js
 */
import { describe, test, expect } from 'vitest'

import {
  formatTime,
  formatSpecies,
  formatOrgan,
  getStatusText,
  getStatusDotColor,
  getProgressStatus,
  isRunningStatus,
  getStatusType,
} from '@/utils/format.js'

// ==================== formatTime ====================

describe('formatTime', () => {
  test('returns "-" for null input', () => {
    expect(formatTime(null)).toBe('-')
  })

  test('returns "-" for undefined input', () => {
    expect(formatTime(undefined)).toBe('-')
  })

  test('returns "-" for empty string', () => {
    expect(formatTime('')).toBe('-')
  })

  test('formats a valid ISO date string to zh-CN locale', () => {
    const result = formatTime('2026-05-20T14:30:00Z')
    expect(result).toContain('2026')
    expect(result).toContain('05')
    expect(result).toContain('20')
  })

  test('formats a date-only string (no time component)', () => {
    const result = formatTime('2026-05-20')
    expect(result).toContain('2026')
    expect(result).toContain('05')
    expect(result).toContain('20')
  })

  test('returns the Invalid Date string (toLocaleString behavior) for non-date strings', () => {
    // new Date('not-a-date') becomes Invalid Date, and toLocaleString
    // on Invalid Date returns the string "Invalid Date" — not caught by the try/catch
    const result = formatTime('not-a-date')
    expect(result).toBe('Invalid Date')
  })
})

// ==================== formatSpecies ====================

describe('formatSpecies', () => {
  test('returns "-" for null input', () => {
    expect(formatSpecies(null)).toBe('-')
  })

  test('returns "-" for undefined input', () => {
    expect(formatSpecies(undefined)).toBe('-')
  })

  test('returns "-" for empty array', () => {
    expect(formatSpecies([])).toBe('-')
  })

  test('replaces underscores with spaces and joins with comma', () => {
    const result = formatSpecies(['arabidopsis_thaliana'])
    expect(result).toBe('arabidopsis thaliana')
  })

  test('handles multiple species', () => {
    const result = formatSpecies(['arabidopsis_thaliana', 'oryza_sativa'])
    expect(result).toBe('arabidopsis thaliana, oryza sativa')
  })

  test('filters out species not in ALLOWED_SPECIES list', () => {
    const result = formatSpecies(['arabidopsis_thaliana', 'homo_sapiens'])
    expect(result).toBe('arabidopsis thaliana')
  })

  test('is case-insensitive when filtering allowed species (preserves original case)', () => {
    const result = formatSpecies(['Arabidopsis_Thaliana'])
    // Filtering is case-insensitive, but the output preserves the original input casing
    expect(result).toBe('Arabidopsis Thaliana')
  })

  test('returns empty string when no species survive filtering', () => {
    const result = formatSpecies(['homo_sapiens', 'mus_musculus'])
    // filter returns [], map returns [], join returns ''
    expect(result).toBe('')
  })
})

// ==================== formatOrgan ====================

describe('formatOrgan', () => {
  test('returns "-" for null input', () => {
    expect(formatOrgan(null)).toBe('-')
  })

  test('returns "-" for undefined input', () => {
    expect(formatOrgan(undefined)).toBe('-')
  })

  test('returns "-" for empty string', () => {
    expect(formatOrgan('')).toBe('-')
  })

  test('returns "-" for "unknown" (case-insensitive)', () => {
    expect(formatOrgan('unknown')).toBe('-')
    expect(formatOrgan('Unknown')).toBe('-')
    expect(formatOrgan('UNKNOWN')).toBe('-')
  })

  test('returns the organ name as-is for valid organs', () => {
    expect(formatOrgan('leaf')).toBe('leaf')
    expect(formatOrgan('root')).toBe('root')
    expect(formatOrgan('flower')).toBe('flower')
  })

  test('preserves casing of valid organs', () => {
    expect(formatOrgan('Leaf')).toBe('Leaf')
    expect(formatOrgan('Root')).toBe('Root')
  })
})

// ==================== getStatusText ====================

describe('getStatusText', () => {
  test('returns "Success" for finished status', () => {
    expect(getStatusText('finished')).toBe('Success')
  })

  test('returns "Failed" for failed status', () => {
    expect(getStatusText('failed')).toBe('Failed')
  })

  test('returns "Running" for running status', () => {
    expect(getStatusText('running')).toBe('Running')
  })

  test('returns "Queued" for queued status', () => {
    expect(getStatusText('queued')).toBe('Queued')
  })

  test('returns "Timeout" for timeout status', () => {
    expect(getStatusText('timeout')).toBe('Timeout')
  })

  test('returns raw status string for unrecognized statuses', () => {
    expect(getStatusText('cancelled')).toBe('cancelled')
    expect(getStatusText('paused')).toBe('paused')
    expect(getStatusText('')).toBe('')
  })
})

// ==================== getStatusDotColor ====================

describe('getStatusDotColor', () => {
  test('returns green for finished', () => {
    expect(getStatusDotColor('finished')).toBe('#67C23A')
  })

  test('returns red for failed', () => {
    expect(getStatusDotColor('failed')).toBe('#F56C6C')
  })

  test('returns blue for running', () => {
    expect(getStatusDotColor('running')).toBe('#409EFF')
  })

  test('returns grey for queued', () => {
    expect(getStatusDotColor('queued')).toBe('#909399')
  })

  test('returns orange/yellow for timeout', () => {
    expect(getStatusDotColor('timeout')).toBe('#E6A23C')
  })

  test('returns grey fallback for unknown status', () => {
    expect(getStatusDotColor('cancelled')).toBe('#909399')
    expect(getStatusDotColor('')).toBe('#909399')
  })
})

// ==================== getProgressStatus ====================

describe('getProgressStatus', () => {
  test('returns "exception" for failed status', () => {
    expect(getProgressStatus('failed')).toBe('exception')
  })

  test('returns "warning" for timeout status', () => {
    expect(getProgressStatus('timeout')).toBe('warning')
  })

  test('returns null for finished status', () => {
    expect(getProgressStatus('finished')).toBeNull()
  })

  test('returns null for running status', () => {
    expect(getProgressStatus('running')).toBeNull()
  })

  test('returns null for queued status', () => {
    expect(getProgressStatus('queued')).toBeNull()
  })

  test('returns null for unrecognized status', () => {
    expect(getProgressStatus('cancelled')).toBeNull()
  })
})

// ==================== isRunningStatus ====================

describe('isRunningStatus', () => {
  const expectedRunning = ['init', 'get_markers', 'get_gene_weight', 'mapping',
    'get_topk_gene', 'cell_annotation', 'saving', 'queued', 'running']

  expectedRunning.forEach((status) => {
    test(`returns true for "${status}"`, () => {
      expect(isRunningStatus(status)).toBe(true)
    })
  })

  const nonRunning = ['finished', 'failed', 'timeout', 'cancelled', '', undefined, null]

  nonRunning.forEach((status) => {
    test(`returns false for "${status}"`, () => {
      expect(isRunningStatus(status)).toBe(false)
    })
  })
})

// ==================== getStatusType ====================

describe('getStatusType', () => {
  test('returns "success" for finished', () => {
    expect(getStatusType('finished')).toBe('success')
  })

  test('returns "danger" for failed', () => {
    expect(getStatusType('failed')).toBe('danger')
  })

  test('returns "warning" for running', () => {
    expect(getStatusType('running')).toBe('warning')
  })

  test('returns "info" for queued', () => {
    expect(getStatusType('queued')).toBe('info')
  })

  test('returns "warning" for timeout', () => {
    expect(getStatusType('timeout')).toBe('warning')
  })

  test('returns "info" fallback for unknown status', () => {
    expect(getStatusType('cancelled')).toBe('info')
  })
})
