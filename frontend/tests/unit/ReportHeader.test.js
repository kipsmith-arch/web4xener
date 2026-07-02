/**
 * Story 18.B2 — ReportHeader Component Tests
 *
 * Tests for the ReportHeader component that displays:
 *   - Title bar with task label on left
 *   - Cluster selector + Export dropdown on right
 *   - Export dropdown with 6 items (4 SVG types + divider + PDF)
 *   - Click export invokes the correct export-svg utility
 *
 * Tests for the ReportHeader component (Story 18.B2 active phase).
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
    umapCanvasRef: ref(null),
    clusterUmapCanvasRef: ref(null),
    graphSvgRef: ref(null),
    tableSvgRef: ref(null),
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
  // Test 2: Export dropdown has 5 menu items (4 SVG items + 1 divided PDF)
  // ================================================================
  describe('export dropdown items - Story 18.B2', () => {
    test('[P0] Export dropdown contains 5 menu items (4 SVG + 1 PDF with divider)', () => {
      const wrapper = createWrapper()

      // The dropdown menu should have 5 items:
      //   UMAP SVG, Cluster UMAP SVG, Graph SVG, Table SVG, PDF (divided)
      // The divider is rendered via `divided` prop on the PDF item,
      // not as a separate DOM element — hence 5 items, not 6.
      const menuItems = wrapper.findAll('[data-testid="export-menu-item"]')
      expect(menuItems).toHaveLength(5)
    })
  })

  // ================================================================
  // Test 3–7: Export actions — all 5 dropdown paths
  // ================================================================
  describe('export actions - Story 18.B2', () => {
    test('[P0] Click UMAP SVG export item calls exportUmapSvg with umapCanvasRef', async () => {
      const mockSvgRef = ref({ exportSVG: vi.fn() })
      const wrapper = createWrapper({ umapCanvasRef: mockSvgRef })

      const menuItems = wrapper.findAll('[data-testid="export-menu-item"]')
      await menuItems[0].trigger('click')

      expect(exportUmapSvg).toHaveBeenCalledWith(
        mockSvgRef,
        expect.stringContaining('umap_full')
      )
    })

    test('[P1] Click Cluster UMAP SVG export calls exportUmapSvg with clusterUmapCanvasRef', async () => {
      const mockSvgRef = ref({ exportSVG: vi.fn() })
      const wrapper = createWrapper({ clusterUmapCanvasRef: mockSvgRef, selectedCluster: '1' })

      const menuItems = wrapper.findAll('[data-testid="export-menu-item"]')
      await menuItems[1].trigger('click')

      expect(exportUmapSvg).toHaveBeenCalledWith(
        mockSvgRef,
        expect.stringContaining('umap_cluster_1')
      )
    })

    test('[P1] Click Graph SVG export calls exportSvgFromDOM with graphSvgRef', async () => {
      const mockGraphRef = ref(document.createElementNS('http://www.w3.org/2000/svg', 'svg'))
      const wrapper = createWrapper({ graphSvgRef: mockGraphRef })

      const menuItems = wrapper.findAll('[data-testid="export-menu-item"]')
      await menuItems[2].trigger('click')

      expect(exportSvgFromDOM).toHaveBeenCalledWith(
        mockGraphRef.value,
        expect.stringContaining('gene_graph')
      )
    })

    test('[P1] Click Table SVG export calls exportSvgFromDOM with tableSvgRef', async () => {
      const mockTableRef = ref(document.createElementNS('http://www.w3.org/2000/svg', 'svg'))
      const wrapper = createWrapper({ tableSvgRef: mockTableRef })

      const menuItems = wrapper.findAll('[data-testid="export-menu-item"]')
      await menuItems[3].trigger('click')

      expect(exportSvgFromDOM).toHaveBeenCalledWith(
        mockTableRef.value,
        expect.stringContaining('evidence_table')
      )
    })

    test('[P1] Click PDF export calls exportFullPDF', async () => {
      const wrapper = createWrapper()

      const menuItems = wrapper.findAll('[data-testid="export-menu-item"]')
      await menuItems[4].trigger('click')

      expect(exportFullPDF).toHaveBeenCalledOnce()
    })
  })

  // ================================================================
  // Test 8: Null ref guard — clicking export with missing ref does not crash
  // ================================================================
  describe('null ref guard - Story 18.B2', () => {
    test('[P1] Export actions do not throw when canvas refs are null', async () => {
      // All refs default to null — click each export option
      const wrapper = createWrapper()
      const menuItems = wrapper.findAll('[data-testid="export-menu-item"]')

      for (const item of menuItems) {
        expect(() => item.trigger('click')).not.toThrow()
      }
    })
  })
})
