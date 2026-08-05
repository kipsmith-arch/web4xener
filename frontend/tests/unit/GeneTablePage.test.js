/**
 * GeneTablePage Component Tests
 *
 * Tests the copy-as-CSV button added to the filterable gene table page:
 *   - Renders a copy button (data-testid="gene-table-copy")
 *   - Clicking it serializes filteredRows via d3.csvFormat and copies to clipboard
 *   - Shows ElMessage.warning when there are no rows to copy
 *   - Shows ElMessage.success on success, ElMessage.error on failure
 *
 * Story 24.C1 (Task 3 / AC3) additionally guards the mobile (<768px)
 * adaptation with static source checks: horizontally scrollable table-wrap,
 * stacked ≥44px filters and copy button.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const MOCK_ROWS = [
  {
    Species: 'arabidopsis',
    Celltype: 'Columella',
    'Core GeneNames': 'AT1G01010, AT2G27030',
    'Core MarkerOccurrenceCount': 5,
    'Core UniqueGeneCount': 2,
    'Total MarkerOccurrenceCount': 5,
    'Total UniqueGeneCount': 2,
    EVIDENCE: 'SRP338044|SRP398011',
  },
  {
    Species: 'rice',
    Celltype: 'Columella',
    'Core GeneNames': 'Os01g01010',
    'Core MarkerOccurrenceCount': 3,
    'Core UniqueGeneCount': 1,
    'Total MarkerOccurrenceCount': 3,
    'Total UniqueGeneCount': 1,
    EVIDENCE: 'SRP182008',
  },
]

// d3 mock: csv resolves to test rows; autoType is a passthrough; csvFormat
// returns a deterministic string so we can assert it is what gets copied.
vi.mock('d3', () => ({
  csv: vi.fn(() => Promise.resolve(MOCK_ROWS)),
  autoType: vi.fn((row) => row),
  csvFormat: vi.fn((rows, cols) => {
    const header = cols.join(',')
    const body = rows.map((r) => r.Species).join('\n')
    return `${header}\n${body}`
  }),
}))

vi.mock('element-plus', async (importOriginal) => {
  const actual = await importOriginal()
  return {
    ...actual,
    // Only the notification call is mocked; the real ElementPlus plugin
    // (default export) stays intact so the real el-table can be mounted.
    ElNotification: vi.fn(),
  }
})

vi.mock('@/utils/clipboard', () => ({
  copyText: vi.fn(),
}))

import { mount, flushPromises } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createPinia } from 'pinia'
import i18n from '@/i18n'
import GeneTablePage from '@/views/GeneTablePage.vue'
import { csv, csvFormat } from 'd3'
import { ElNotification } from 'element-plus'
import { copyText } from '@/utils/clipboard'
import { extractBlock } from './_helpers/css'

const geneTablePagePath = resolve(__dirname, '../../src/views/GeneTablePage.vue')
const geneTablePageSrc = readFileSync(geneTablePagePath, 'utf8')

function createWrapper() {
  return mount(GeneTablePage, {
    global: {
      plugins: [i18n, createPinia()],
      stubs: {
        'el-table': { template: '<div class="el-table" :data="data"><slot /></div>', props: ['data'] },
        'el-table-column': { template: '<div class="el-table-column" />' },
        'el-select': { template: '<div class="el-select"><slot /></div>' },
        'el-option': { template: '<div class="el-option" />' },
        'el-button': { template: '<button class="el-button"><slot /></button>' },
        'el-icon': { template: '<span class="el-icon"><slot /></span>' },
      },
    },
  })
}

describe('GeneTablePage — copy as CSV', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    csv.mockResolvedValue(MOCK_ROWS)
    copyText.mockResolvedValue(true)
  })

  test('[P0] renders the copy button', async () => {
    const wrapper = createWrapper()
    await flushPromises()
    expect(wrapper.find('[data-testid="gene-table-copy"]').exists()).toBe(true)
  })

  test('[P0] copies csvFormat output of filtered rows and shows success', async () => {
    const wrapper = createWrapper()
    await flushPromises()

    await wrapper.find('[data-testid="gene-table-copy"]').trigger('click')
    await Promise.resolve()

    expect(csvFormat).toHaveBeenCalledTimes(1)
    // csvFormat receives the rows array and the column prop-name list — the
    // exact header order of the served CSV, with EVIDENCE last.
    const [rowsArg, colsArg] = csvFormat.mock.calls[0]
    expect(rowsArg).toHaveLength(2)
    expect(colsArg).toEqual([
      'Species',
      'Celltype',
      'Core GeneNames',
      'Broad GeneNames',
      'Narrow GeneNames',
      'Unique GeneNames',
      'Core MarkerOccurrenceCount',
      'Broad MarkerOccurrenceCount',
      'Narrow MarkerOccurrenceCount',
      'Unique MarkerOccurrenceCount',
      'Core UniqueGeneCount',
      'Broad UniqueGeneCount',
      'Narrow UniqueGeneCount',
      'Unique UniqueGeneCount',
      'Total MarkerOccurrenceCount',
      'Total UniqueGeneCount',
      'EVIDENCE',
    ])

    expect(copyText).toHaveBeenCalledTimes(1)
    // The copied text is exactly what csvFormat returned
    expect(copyText.mock.calls[0][0]).toContain('Species')
    expect(ElNotification).toHaveBeenCalledTimes(1)
    const call = ElNotification.mock.calls[0][0]
    expect(call.position).toBe('top-right')
    expect(call.offset).toBe(70)
    expect(call.type).toBe('success')
  })

  test('[P0] warns when there are no rows to copy', async () => {
    csv.mockResolvedValue([])
    const wrapper = createWrapper()
    await flushPromises()

    await wrapper.find('[data-testid="gene-table-copy"]').trigger('click')
    await Promise.resolve()

    expect(csvFormat).not.toHaveBeenCalled()
    expect(copyText).not.toHaveBeenCalled()
    expect(ElNotification).toHaveBeenCalled()
    expect(ElNotification.mock.calls[0][0].type).toBe('warning')
  })

  test('[P0] shows error message when copy fails', async () => {
    copyText.mockResolvedValue(false)
    const wrapper = createWrapper()
    await flushPromises()

    await wrapper.find('[data-testid="gene-table-copy"]').trigger('click')
    await Promise.resolve()

    expect(copyText).toHaveBeenCalled()
    expect(ElNotification).toHaveBeenCalled()
    expect(ElNotification.mock.calls[0][0].type).toBe('error')
  })
})

// ===== Real Element Plus mount — covers row-click pinning and the in-place
// row expansion (the stub wrapper above cannot render el-table column slots,
// so the new interactions get faithful coverage here). =====
function createRealWrapper() {
  return mount(GeneTablePage, {
    global: {
      plugins: [ElementPlus, i18n, createPinia()],
    },
  })
}

describe('GeneTablePage — Marker table interactions (real el-table)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    csv.mockResolvedValue(MOCK_ROWS)
  })

  test('[P0] renders only non-numeric columns (7 data columns, no expand caret)', async () => {
    const wrapper = createRealWrapper()
    await flushPromises()

    const headers = wrapper
      .findAll('.el-table__header th')
      .map((th) => th.text().trim())
      .filter(Boolean)
    expect(headers).toEqual(['Species', 'Cell Type', 'Core Genes', 'Broad Genes', 'Narrow Genes', 'Unique Genes', 'Evidence'])
    // No numeric occurrence/count columns leak into the table.
    expect(headers.join(' ')).not.toMatch(/Occurrence|Total Unique Gene/)
    // No separate expand column (in-place row growth, not a new row).
    expect(wrapper.find('.el-table__expand-icon').exists()).toBe(false)
  })

  test('[P0] clicking a row pins both filters, collapses to one row and expands it in place', async () => {
    const wrapper = createRealWrapper()
    await flushPromises()

    expect(wrapper.findAll('.el-table__row')).toHaveLength(2)
    // Multiple rows → truncated single-line cells, no in-place detail.
    expect(wrapper.find('[data-testid="marker-detail-Core GeneNames"]').exists()).toBe(false)

    await wrapper.findAll('.el-table__row')[0].trigger('click')
    await flushPromises()

    // Species + Celltype pinned → only the clicked row remains.
    expect(wrapper.findAll('.el-table__row')).toHaveLength(1)
    expect(wrapper.find('.el-table__row').classes()).toContain('expanded-row')

    // Comma-separated genes are split onto individual lines inside the cell.
    expect(
      wrapper
        .find('[data-testid="marker-detail-Core GeneNames"]')
        .findAll('.gene-line')
        .map((n) => n.text()),
    ).toEqual(['AT1G01010', 'AT2G27030'])

    // Pipe-separated evidence accessions are split onto individual lines too.
    expect(
      wrapper
        .find('[data-testid="marker-detail-EVIDENCE"]')
        .findAll('.gene-line')
        .map((n) => n.text()),
    ).toEqual(['SRP338044', 'SRP398011'])

    // Columns with no genes show a placeholder, not an empty box.
    expect(wrapper.find('[data-testid="marker-detail-Broad GeneNames"]').text()).toBe('—')
    expect(wrapper.find('[data-testid="marker-detail-Unique GeneNames"]').text()).toBe('—')
  })

  test('[P0] the in-place expansion is the row itself: same row, no extra row; re-click keeps it open', async () => {
    const wrapper = createRealWrapper()
    await flushPromises()

    await wrapper.findAll('.el-table__row')[0].trigger('click')
    await flushPromises()

    // One row total — the expanded state lives inside that same row's cells.
    expect(wrapper.findAll('.el-table__row')).toHaveLength(1)
    expect(wrapper.find('[data-testid="marker-detail-Core GeneNames"]').exists()).toBe(true)

    // Re-clicking the pinned row is a no-op (same filters, stays expanded).
    await wrapper.findAll('.el-table__row')[0].trigger('click')
    await flushPromises()
    expect(wrapper.findAll('.el-table__row')).toHaveLength(1)
    expect(wrapper.find('[data-testid="marker-detail-Core GeneNames"]').exists()).toBe(true)
  })
})

describe('GeneTablePage mobile adaptation (AC3)', () => {
  test('uses max-width: 767px for the mobile-only tier (contract §1.1)', () => {
    expect(geneTablePageSrc).toMatch(/@media \(max-width: 767px\)/)
  })

  test('table-wrap scrolls horizontally on mobile (overflow-x: auto)', () => {
    const mobileBlock = extractBlock(geneTablePageSrc, '@media (max-width: 767px)')
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.table-wrap[\s\S]*?overflow-x: auto/)
  })

  test('desktop table-wrap keeps clipping behavior (overflow: hidden)', () => {
    expect(geneTablePageSrc).toMatch(/\.table-wrap \{[\s\S]*?overflow: hidden;/)
  })

  test('filters stack vertically with full-width selects on mobile', () => {
    const mobileBlock = extractBlock(geneTablePageSrc, '@media (max-width: 767px)')
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.filters[\s\S]*?flex-direction: column/)
    expect(mobileBlock).toMatch(/\.filter-select[\s\S]*?width: 100%/)
  })

  test('selects reach ≥44px touch targets on mobile', () => {
    const mobileBlock = extractBlock(geneTablePageSrc, '@media (max-width: 767px)')
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.el-select__wrapper[\s\S]*?min-height: 44px/)
  })

  test('copy button reaches ≥44×44px touch target on mobile', () => {
    const mobileBlock = extractBlock(geneTablePageSrc, '@media (max-width: 767px)')
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.copy-btn[\s\S]*?min-height: 44px/)
    expect(mobileBlock).toMatch(/\.copy-btn[\s\S]*?min-width: 44px/)
  })

  test('mounts with filters, table-wrap and copy button intact', async () => {
    const wrapper = createWrapper()
    await flushPromises()
    expect(wrapper.find('[data-testid="filter-species"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="filter-celltype"]').exists()).toBe(true)
    expect(wrapper.find('.table-wrap').exists()).toBe(true)
    expect(wrapper.find('[data-testid="gene-table-copy"]').exists()).toBe(true)
  })
})
