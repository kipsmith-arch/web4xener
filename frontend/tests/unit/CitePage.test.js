/**
 * CitePage Component Tests
 *
 * Tests the copy-citation button added to the standalone citation page:
 *   - Renders a copy button (data-testid="cite-copy")
 *   - Clicking it copies the .bib block verbatim (each child div = one line)
 *   - Shows ElMessage.success on success, ElMessage.error on failure
 *
 * Story 24.C1 (Task 2 / AC2) additionally guards the mobile (<768px)
 * adaptation with static source checks: .people single-column, ≥44px touch
 * targets for the copy button and links, and no horizontal overflow.
 */

import { describe, test, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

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
import { extractBlock } from './_helpers/css'

const citePagePath = resolve(__dirname, '../../src/views/CitePage.vue')
const citePageSrc = readFileSync(citePagePath, 'utf8')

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

describe('CitePage — links people-col section', () => {
  test('[P0] renders a Links card with every template link as a row', () => {
    const wrapper = createWrapper()
    const links = wrapper.findAll('.links .people-col ul li')
    expect(links).toHaveLength(3)
    expect(links[0].find('.p-link').text()).toContain('[ Paper PDF ]')
    expect(links[0].find('.p-aff').text()).toContain('doi:10.xxxx/xxxxx')
    expect(links[2].find('.p-link').text()).toContain('[ PyPI ]')
    expect(wrapper.find('.links .people-col h2').text()).toBe('Links')
  })

  test('[P0] placeholder links do not navigate on click and stay out of tab order', async () => {
    const wrapper = createWrapper()
    const links = wrapper.findAll('.links .people-col ul li a.p-link')

    const placeholder = links[0]
    expect(placeholder.attributes('href')).toBe('#')
    expect(placeholder.attributes('aria-disabled')).toBe('true')
    expect(placeholder.attributes('tabindex')).toBe('-1')
    const preventDefault = vi.fn()
    await placeholder.trigger('click', { preventDefault })
    expect(preventDefault).toHaveBeenCalledTimes(1)
  })

  test('[P0] real links are focusable and pass the click through', async () => {
    const wrapper = createWrapper()
    const links = wrapper.findAll('.links .people-col ul li a.p-link')

    const real = links[1]
    expect(real.attributes('href')).toBe('https://github.com/BGIResearch/Xener')
    expect(real.attributes('aria-disabled')).toBeUndefined()
    expect(real.attributes('tabindex')).toBe('0')
    expect(real.attributes('target')).toBe('_blank')
    expect(real.attributes('rel')).toBe('noopener noreferrer')
    const preventDefault = vi.fn()
    await real.trigger('click', { preventDefault })
    expect(preventDefault).not.toHaveBeenCalled()
  })

  test('[P0] omits the note cell when a link has no note', () => {
    const wrapper = createWrapper()
    const links = wrapper.findAll('.links .people-col ul li')
    const github = links[1]
    expect(github.text()).toContain('[ GitHub ]')
    expect(github.find('.p-aff').text()).toContain('github.com/BGIResearch/Xener')
  })
})

describe('CitePage mobile adaptation (AC2)', () => {
  test('uses max-width: 767px for the mobile-only tier (contract §1.1)', () => {
    expect(citePageSrc).toMatch(/@media \(max-width: 767px\)/)
    expect(citePageSrc).not.toMatch(/@media \(max-width: 760px\)/)
  })

  test('people columns stack to a single column on mobile', () => {
    const mobileBlock = extractBlock(citePageSrc, '@media (max-width: 767px)')
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.people[\s\S]*?grid-template-columns: 1fr/)
  })

  test('copy button reaches ≥44×44px touch target on mobile', () => {
    const mobileBlock = extractBlock(citePageSrc, '@media (max-width: 767px)')
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.copy-btn[\s\S]*?min-height: 44px/)
    expect(mobileBlock).toMatch(/\.copy-btn[\s\S]*?min-width: 44px/)
  })

  test('links reach ≥44×44px touch targets on mobile', () => {
    const mobileBlock = extractBlock(citePageSrc, '@media (max-width: 767px)')
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.p-link[\s\S]*?min-height: 44px/)
    expect(mobileBlock).toMatch(/\.p-link[\s\S]*?min-width: 44px/)
  })

  test('bib and affiliations can never overflow the viewport', () => {
    const mobileBlock = extractBlock(citePageSrc, '@media (max-width: 767px)')
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.bib[\s\S]*?overflow-wrap: anywhere/)
    expect(mobileBlock).toMatch(/\.p-aff[\s\S]*?overflow-wrap: anywhere/)
    expect(mobileBlock).toMatch(/\.people-col li[\s\S]*?flex-wrap: wrap/)
  })

  test('mounts with the mobile-relevant structure intact', () => {
    const wrapper = createWrapper()
    expect(wrapper.find('.people').exists()).toBe(true)
    expect(wrapper.findAll('.people-col').length).toBeGreaterThanOrEqual(2)
    expect(wrapper.find('[data-testid="cite-copy"]').exists()).toBe(true)
  })
})
