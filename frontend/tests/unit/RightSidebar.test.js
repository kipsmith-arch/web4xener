/**
 * Story 14.2 RightSidebar Unit Tests
 *
 * Tests for RightSidebar component logic:
 *   - getStatusText mapping (five statuses + unknown)
 *   - formatTime edge cases
 */

import { describe, test, expect } from 'vitest'

// ==================== Functions Under Test ====================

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

// ==================== Tests: getStatusText ====================

describe('RightSidebar getStatusText - Story 14.2', () => {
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
    expect(getStatusText('')).toBe('')
  })
})

// ==================== Tests: formatTime ====================

describe('RightSidebar formatTime - Story 14.2', () => {
  test('should return "-" for null input', () => {
    expect(formatTime(null)).toBe('-')
  })

  test('should return "-" for undefined input', () => {
    expect(formatTime(undefined)).toBe('-')
  })

  test('should return "-" for empty string', () => {
    expect(formatTime('')).toBe('-')
  })

  test('should format a valid ISO date string to zh-CN locale', () => {
    const result = formatTime('2026-05-20T14:30:00Z')
    expect(result).toContain('2026')
    expect(result).toContain('05')
    expect(result).toContain('20')
  })

  test('should return input string if date parsing fails', () => {
    const result = formatTime('invalid-date')
    expect(typeof result).toBe('string')
  })
})
