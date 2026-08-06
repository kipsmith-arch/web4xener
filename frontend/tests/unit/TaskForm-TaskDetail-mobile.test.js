/**
 * Story 24.A2 — TaskForm / TaskDetail / FileUpload mobile reflow tests (AC1 / AC2).
 *
 * happy-dom does not apply CSS media queries, so the responsive behavior is
 * guarded two ways (same double-guard pattern as 24.A1's LabDashboard-mobile
 * and 24.C1's GeneTablePage mobile tests):
 *   1. Static source checks assert each component declares the responsive
 *      (@media max-width: 1023px) rules with the required declarations:
 *        - TaskForm:   el-col full-width, el-input 44px, button min-height
 *                      44px, visibility-toggle ≥44px
 *        - TaskDetail: .detail-row vertical stacking, action buttons ≥44px
 *        - FileUpload: Remove button ≥44×44px touch target
 *   2. Mount checks assert the components still render their desktop
 *      structure (data-testids intact) so the CSS-only adaptation cannot
 *      regress the desktop layout.
 *
 * Breakpoint note: review D1 (2026-08-06) extended the single-column + 44px
 * rules from <768px to <1024px because the form/detail live in the right
 * sidebar, which shrinks to 40% on tablets (768–1023px).
 */
import { describe, test, expect, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import TaskForm from '@/components/task/TaskForm.vue'
import TaskDetail from '@/components/task/TaskDetail.vue'
import FileUpload from '@/components/FileUpload.vue'
import { mountWithI18n } from './_helpers/mountWithI18n'
import { extractBlock } from './_helpers/css'

// Review P9 — the mount tests must not fire real axios XHRs or need a router:
// mock the API modules TaskForm calls on mount and the router TaskDetail uses.
vi.mock('@/api/config.js', () => ({
  getConfigOptions: vi.fn().mockResolvedValue({ success: true, data: { organs: ['Leaf'], species: ['Oryza_sativa'] } }),
  validateLabel: vi.fn().mockResolvedValue({ valid: true }),
}))
vi.mock('@/api/upload.js', () => ({ uploadFiles: vi.fn().mockResolvedValue([{}, {}]) }))
vi.mock('@/api/tasks.js', () => ({ createTask: vi.fn().mockResolvedValue({ success: true }) }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))

const MOBILE_MEDIA = '@media (max-width: 1023px)'
const taskFormPath = resolve(__dirname, '../../src/components/task/TaskForm.vue')
const taskDetailPath = resolve(__dirname, '../../src/components/task/TaskDetail.vue')
const fileUploadPath = resolve(__dirname, '../../src/components/FileUpload.vue')

// ---------------------------------------------------------------------------
// TaskForm — mobile form reflow (AC1 / Task 1)
// ---------------------------------------------------------------------------
describe('TaskForm mobile reflow - Story 24.A2 (AC1/AC2)', () => {
  const src = readFileSync(taskFormPath, 'utf8')

  test('declares a responsive media query at max-width 1023px', () => {
    expect(src).toMatch(/@media \(max-width: 1023px\)/)
  })

  test('forces el-col to a single full-width column below 1024px', () => {
    const mobileBlock = extractBlock(src, MOBILE_MEDIA)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/:deep\(\.el-col\)[\s\S]*width: 100% !important/)
    expect(mobileBlock).toMatch(/:deep\(\.el-col\)[\s\S]*flex: 0 0 100% !important/)
    expect(mobileBlock).toMatch(/:deep\(\.el-col\)[\s\S]*max-width: 100% !important/)
  })

  test('raises el-input inner height to 44px below 1024px', () => {
    const mobileBlock = extractBlock(src, MOBILE_MEDIA)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/:deep\(\.el-input__inner\)[\s\S]*height: 44px/)
  })

  test('raises el-select wrapper to ≥44px below 1024px', () => {
    const mobileBlock = extractBlock(src, MOBILE_MEDIA)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/:deep\(\.el-select__wrapper\)[\s\S]*min-height: 44px/)
  })

  test('form-actions buttons reach min-height 44px below 1024px', () => {
    const mobileBlock = extractBlock(src, MOBILE_MEDIA)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.form-actions[\s\S]*min-height: 44px/)
  })

  test('visibility toggle row reaches ≥44px below 1024px', () => {
    const mobileBlock = extractBlock(src, MOBILE_MEDIA)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.visibility-toggle[\s\S]*min-height: 44px/)
  })

  test('desktop base layout keeps 32px inputs (media query does not leak)', () => {
    const baseSrc = src.split(MOBILE_MEDIA)[0]
    expect(baseSrc).toMatch(/:deep\(\.el-input__inner\)\s*\{[\s\S]*height: 32px/)
  })

  test('el-select dropdown option rows reach 44px below 1024px (popper-class global rule)', () => {
    expect(src).toMatch(/popper-class="task-form-select-popper"/)
    expect(src).toMatch(/\.task-form-select-popper \.el-select-dropdown__item[\s\S]*height: 44px/)
  })

  test('mounts with task-form and visibility testids intact (desktop structure)', async () => {
    const wrapper = mountWithI18n(TaskForm, {
      props: { isLoggedIn: true, initialVisible: 'private' },
      global: {
        stubs: {
          FileUpload: { template: '<div class="file-upload-stub"></div>' },
          'el-form': { template: '<form><slot /></form>' },
          'el-form-item': { template: '<div><slot /></div>' },
          'el-select': { template: '<div class="el-select"><slot /></div>' },
          'el-option': { template: '<div class="el-option"></div>' },
          'el-input': { template: '<input class="el-input" />' },
          'el-switch': { template: '<div class="el-switch"></div>' },
          'el-button': { template: '<button class="el-button"><slot /></button>' },
          'el-row': { template: '<div class="el-row"><slot /></div>' },
          'el-col': { template: '<div class="el-col"><slot /></div>' },
        },
      },
    })
    await new Promise(r => setTimeout(r, 0))
    expect(wrapper.find('[data-testid="task-form"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="submit-visibility-section"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="submit-visibility-switch"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="submit-visibility-toggle"]').exists()).toBe(true)
    wrapper.unmount()
  })
})

// ---------------------------------------------------------------------------
// TaskDetail — mobile vertical stacking (AC1 / Task 2)
// ---------------------------------------------------------------------------
describe('TaskDetail mobile reflow - Story 24.A2 (AC1/AC2)', () => {
  const src = readFileSync(taskDetailPath, 'utf8')

  test('declares a responsive media query at max-width 1023px', () => {
    expect(src).toMatch(/@media \(max-width: 1023px\)/)
  })

  test('stacks .detail-row vertically (label above value) below 1024px', () => {
    const mobileBlock = extractBlock(src, MOBILE_MEDIA)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.detail-row[\s\S]*flex-direction: column/)
  })

  test('aligns value text to the left below 1024px', () => {
    const mobileBlock = extractBlock(src, MOBILE_MEDIA)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.detail-row span[\s\S]*text-align: left/)
  })

  test('browse/download buttons reach min-height 44px below 1024px', () => {
    const mobileBlock = extractBlock(src, MOBILE_MEDIA)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.browse-btn[\s\S]*min-height: 44px/)
    expect(mobileBlock).toMatch(/\.download-buttons[\s\S]*min-height: 44px/)
  })

  test('visibility toggle row reaches ≥44px below 1024px', () => {
    const mobileBlock = extractBlock(src, MOBILE_MEDIA)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.visibility-toggle[\s\S]*min-height: 44px/)
  })

  test('mounts with task-detail, browse and visibility testids intact', async () => {
    const task = {
      task_id: 1,
      label: 'Mobile Detail Task',
      status: 'finished',
      visibility: 'public',
      submitTime: '2026-08-01T00:00:00Z',
      organ: 'leaf',
      model_species: ['arabidopsis_thaliana', 'oryza_sativa'],
    }
    const wrapper = mountWithI18n(TaskDetail, {
      props: {
        task,
        isLoggedIn: true,
        toggleLoading: {},
        isTaskOwner: () => true,
      },
      global: {
        stubs: {
          'el-button': { template: '<button class="el-button"><slot /></button>' },
          'el-switch': { template: '<div class="el-switch"></div>' },
          'el-progress': { template: '<div class="el-progress"></div>' },
        },
      },
    })
    expect(wrapper.find('[data-testid="task-detail"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="browse-result-btn"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="visibility-switch"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="visibility-tag"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="detail-visibility-toggle"]').exists()).toBe(true)
    wrapper.unmount()
  })

  test('whole visibility-toggle row toggles the switch (AC2 row click area)', async () => {
    const task = {
      task_id: 1,
      label: 'Mobile Detail Task',
      status: 'finished',
      visibility: 'private',
      submitTime: '2026-08-01T00:00:00Z',
      organ: 'leaf',
      model_species: ['arabidopsis_thaliana'],
    }
    const wrapper = mountWithI18n(TaskDetail, {
      props: {
        task,
        isLoggedIn: true,
        toggleLoading: {},
        isTaskOwner: () => true,
      },
      global: {
        stubs: {
          'el-button': { template: '<button class="el-button"><slot /></button>' },
          'el-switch': { template: '<div class="el-switch"></div>' },
          'el-progress': { template: '<div class="el-progress"></div>' },
        },
      },
    })
    await wrapper.find('[data-testid="detail-visibility-toggle"]').trigger('click')
    const emitted = wrapper.emitted('visibility-change')
    expect(emitted).toBeTruthy()
    expect(emitted[0][0].newVal).toBe(true)
    expect(emitted[0][0].task.task_id).toBe(1)
    wrapper.unmount()
  })
})

// ---------------------------------------------------------------------------
// FileUpload — mobile Remove button touch target (AC2 / Task 2)
// ---------------------------------------------------------------------------
describe('FileUpload mobile touch target - Story 24.A2 (AC2)', () => {
  const src = readFileSync(fileUploadPath, 'utf8')

  test('declares a responsive media query at max-width 1023px', () => {
    expect(src).toMatch(/@media \(max-width: 1023px\)/)
  })

  test('Remove button reaches ≥44×44px touch target below 1024px', () => {
    const mobileBlock = extractBlock(src, MOBILE_MEDIA)
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.file-info[\s\S]*min-height: 44px/)
    expect(mobileBlock).toMatch(/\.file-info[\s\S]*min-width: 44px/)
  })

  test('mounts with file-upload-wrapper testid intact (desktop structure)', () => {
    const wrapper = mountWithI18n(FileUpload, {
      props: { title: 'H5AD File', fileType: 'h5ad' },
      global: {
        stubs: {
          'el-upload': { template: '<div class="el-upload"><slot /></div>' },
          'el-icon': { template: '<span><slot /></span>' },
        },
      },
    })
    expect(wrapper.find('[data-testid="file-upload-wrapper"]').exists()).toBe(true)
    wrapper.unmount()
  })
})
