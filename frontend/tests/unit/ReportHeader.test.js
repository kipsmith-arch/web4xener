/**
 * Story 18.B2 — ReportHeader Component Tests
 *
 * Tests for the ReportHeader component that displays:
 *   - Title bar with task label on left
 *   - Cluster selector + Export dropdown on right
 *
 * Post impl-5 (report-page-ui-polish): the export dropdown contains ONLY the
 * whole-report (PDF) export. Per-module exports (UMAP, Graph, Table) moved to
 * the corresponding section headers — they're tested in their own section
 * files, not here. This file is reduced to:
 *   - Header element rendering
 *   - The single PDF menu item + click handler
 *
 * Tests for the ReportHeader component (Story 18.B2 active phase,
 * updated for report-page-ui-polish spec).
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { ref } from 'vue'

// ==================== Mocks ====================

// Mock export-svg module — not yet implemented in src/utils/
vi.mock('@/utils/export-svg.js', () => ({
  exportUmapSvg: vi.fn(),
  exportSvgFromDOM: vi.fn(),
  exportFullPDF: vi.fn(),
}))

import ReportHeader from '@/components/report/ReportHeader.vue'
import { mountWithI18n } from './_helpers/mountWithI18n'
// Static import from hoisted vi.mock — allows direct reference to mock functions
import { exportUmapSvg, exportSvgFromDOM, exportFullPDF } from '@/utils/export-svg.js'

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
        'el-select': { template: '<div class="el-select"><slot /></div>' },
        'el-option': { template: '<div class="el-option" />' },
        'el-button': { template: '<button class="el-button"><slot /></button>' },
        'el-dropdown': {
          template: '<div class="el-dropdown" data-testid="export-dropdown"><slot /><template v-if="$slots.dropdown"><slot name="dropdown" /></template></div>',
        },
        'el-dropdown-menu': { template: '<div class="el-dropdown-menu"><slot /></div>' },
        'el-dropdown-item': {
          template: '<div class="el-dropdown-item" data-testid="export-menu-item"><slot /></div>',
          props: { command: String },
        },
        'el-icon': { template: '<span class="el-icon"><slot /></span>' },
      },
    },
  })
}

// ==================== Tests ====================

describe('ReportHeader - Story 18.B2', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ================================================================
  // Test 1: Header renders title + cluster selector + export button
  // ================================================================
  describe('renders header elements - Story 18.B2', () => {
    test('[P0] ReportHeader renders title with task label', () => {
      const wrapper = createWrapper()

      // The header title should contain "Results - Test Sample"
      // Uses $t('result.navbarTitlePrefix') + taskDetail.label
      expect(wrapper.text()).toContain('Test Sample')
      expect(wrapper.find('[data-testid="report-header-title"]').exists()).toBe(true)
    })

    test('[P0] ReportHeader renders cluster selector', () => {
      const wrapper = createWrapper()

      // Cluster selector should be present (el-select stub renders as div.el-select)
      expect(wrapper.find('.el-select').exists()).toBe(true)
    })

    test('[P0] ReportHeader renders export dropdown button with Download icon', () => {
      const wrapper = createWrapper()

      // Export dropdown trigger should exist
      expect(wrapper.find('[data-testid="export-dropdown"]').exists()).toBe(true)
      // Download icon (el-icon) should be present inside the dropdown trigger
      expect(wrapper.find('.el-icon').exists()).toBe(true)
    })
  })

  // ================================================================
  // Test 2: Export dropdown now contains ONLY the whole-report PDF item
  // (impl-5: per-module exports moved to their own section headers)
  // ================================================================
  describe('export dropdown items - Story 18.B2 (post impl-5)', () => {
    test('[P0] Export dropdown contains 1 menu item (PDF only)', () => {
      const wrapper = createWrapper()

      // The dropdown now has only the whole-report (PDF) export. Per-module
      // SVG exports live in SectionOverview / SectionCluster / SectionEvidence
      // and are tested in those files, not here.
      const menuItems = wrapper.findAll('[data-testid="export-menu-item"]')
      expect(menuItems).toHaveLength(1)
    })
  })

  // ================================================================
  // Test 3: Click PDF export calls exportFullPDF
  // ================================================================
  describe('export actions - Story 18.B2 (post impl-5)', () => {
    test('[P0] Click PDF export calls exportFullPDF', async () => {
      const wrapper = createWrapper()

      const menuItems = wrapper.findAll('[data-testid="export-menu-item"]')
      // Single item, index 0 (PDF is now the only export).
      await menuItems[0].trigger('click')

      expect(exportFullPDF).toHaveBeenCalledOnce()
    })
  })
})
