/**
 * CitePage Component Tests
 *
 * Tests the copy-citation button added to the standalone citation page:
 *   - Renders a copy button (data-testid="cite-copy")
 *   - Clicking it copies the .bib block verbatim (each child div = one line)
 *   - Shows ElMessage.success on success, ElMessage.error on failure
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'

vi.mock('element-plus', () => ({
  ElNotification: vi.fn(),
}))

vi.mock('@/utils/clipboard', () => ({
  copyText: vi.fn(),
}))

import { mount } from '@vue/test-utils'
import { createPinia } from 'pinia'
import i18n from '@/i18n'
import CitePage from '@/views/CitePage.vue'
import { ElNotification } from 'element-plus'
import { copyText } from '@/utils/clipboard'

function createWrapper() {
  return mount(CitePage, {
    global: {
      plugins: [i18n, createPinia()],
      stubs: {
        'el-button': { template: '<button class="el-button"><slot /></button>' },
        'el-icon': { template: '<span class="el-icon"><slot /></span>' },
      },
    },
  })
}

describe('CitePage — copy citation', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('[P0] renders the copy button', () => {
    const wrapper = createWrapper()
    expect(wrapper.find('[data-testid="cite-copy"]').exists()).toBe(true)
  })

  test('[P0] copies the .bib block verbatim and shows success', async () => {
    copyText.mockResolvedValue(true)
    const wrapper = createWrapper()

    await wrapper.find('[data-testid="cite-copy"]').trigger('click')
    await Promise.resolve()

    expect(copyText).toHaveBeenCalledTimes(1)
    const copied = copyText.mock.calls[0][0]
    // Each .bib child div becomes a line; 4 lines joined by newline.
    const lines = copied.split('\n')
    expect(lines).toHaveLength(4)
    expect(copied).toContain('Xener: cross-species single-cell annotation')
    expect(copied).toContain('BGI Research Group')
    expect(copied).toContain('Subjects:')
    expect(ElNotification).toHaveBeenCalledTimes(1)
    const call = ElNotification.mock.calls[0][0]
    expect(call.position).toBe('top-right')
    expect(call.offset).toBe(70)
    expect(call.type).toBe('success')
  })

  test('[P0] shows error message when copy fails', async () => {
    copyText.mockResolvedValue(false)
    const wrapper = createWrapper()

    await wrapper.find('[data-testid="cite-copy"]').trigger('click')
    await Promise.resolve()

    expect(copyText).toHaveBeenCalled()
    expect(ElNotification).toHaveBeenCalled()
    expect(ElNotification.mock.calls[0][0].type).toBe('error')
  })
})
