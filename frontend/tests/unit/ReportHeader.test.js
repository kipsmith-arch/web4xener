/**
 * ReportHeader Component Tests
 *
 * Tests for the ReportHeader component that displays:
 *   - Back button on the left
 *   - Title bar with task label
 *   - Direct export button on the right (PDF)
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'

// ==================== Mocks ====================

vi.mock('@/utils/export-svg.js', () => ({
  exportFullPDF: vi.fn(),
}))

import ReportHeader from '@/components/report/ReportHeader.vue'
import { mountWithI18n } from './_helpers/mountWithI18n'
import { exportFullPDF } from '@/utils/export-svg.js'

// ==================== Helpers ====================

function createWrapper(props = {}) {
  const defaultProps = {
    taskId: 'test-123',
    taskDetail: { label: 'Test Sample' },
  }

  return mountWithI18n(ReportHeader, {
    props: { ...defaultProps, ...props },
    global: {
      stubs: {
        'el-button': { template: '<button class="el-button"><slot /></button>' },
        'el-icon': { template: '<span class="el-icon"><slot /></span>' },
      },
    },
  })
}

// ==================== Tests ====================

describe('ReportHeader', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('renders header elements', () => {
    test('[P0] ReportHeader renders title with task label', () => {
      const wrapper = createWrapper()
      expect(wrapper.text()).toContain('Test Sample')
      expect(wrapper.find('[data-testid="report-header-title"]').exists()).toBe(true)
    })

    test('[P0] ReportHeader renders export button with Download icon', () => {
      const wrapper = createWrapper()
      expect(wrapper.find('[data-testid="report-export-pdf-btn"]').exists()).toBe(true)
      expect(wrapper.find('.el-icon').exists()).toBe(true)
    })
  })

  describe('export action', () => {
    test('[P0] Click export button calls exportFullPDF', async () => {
      const wrapper = createWrapper()
      await wrapper.find('[data-testid="report-export-pdf-btn"]').trigger('click')
      expect(exportFullPDF).toHaveBeenCalledOnce()
    })
  })
})
