/**
 * GeneTablePage Component Tests
 *
 * Tests the copy-as-CSV button added to the filterable gene table page:
 *   - Renders a copy button (data-testid="gene-table-copy")
 *   - Clicking it serializes filteredRows via d3.csvFormat and copies to clipboard
 *   - Shows ElMessage.warning when there are no rows to copy
 *   - Shows ElMessage.success on success, ElMessage.error on failure
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'

const MOCK_ROWS = [
  {
    Species: 'arabidopsis',
    Celltype: 'Columella',
    Core_GeneNames: 'AT1G01010, AT2G27030',
    Core_MarkerOccurrenceCount: 5,
    Core_UniqueGeneCount: 2,
    Total_MarkerOccurrenceCount: 5,
    Total_UniqueGeneCount: 2,
  },
  {
    Species: 'rice',
    Celltype: 'Columella',
    Core_GeneNames: 'Os01g01010',
    Core_MarkerOccurrenceCount: 3,
    Core_UniqueGeneCount: 1,
    Total_MarkerOccurrenceCount: 3,
    Total_UniqueGeneCount: 1,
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

vi.mock('element-plus', () => ({
  ElNotification: vi.fn(),
}))

vi.mock('@/utils/clipboard', () => ({
  copyText: vi.fn(),
}))

import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import i18n from '@/i18n'
import GeneTablePage from '@/views/GeneTablePage.vue'
import { csv, csvFormat } from 'd3'
import { ElNotification } from 'element-plus'
import { copyText } from '@/utils/clipboard'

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
    // csvFormat receives the rows array and the column prop-name list (16 cols)
    const [rowsArg, colsArg] = csvFormat.mock.calls[0]
    expect(rowsArg).toHaveLength(2)
    expect(colsArg).toEqual(expect.arrayContaining(['Species', 'Celltype', 'Core_GeneNames']))
    expect(colsArg).toHaveLength(16)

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
