/**
 * Story 24.C1 — Landing mobile adaptation tests (Task 1 / AC1).
 *
 * happy-dom does not apply CSS media queries, so the responsive behavior is
 * guarded with static source checks (mobile-first single-column grids,
 * the ≥1024px two-column restoration, mobile stacking and ≥44px touch
 * targets) plus a mount check that the desktop structure stays intact.
 */
import { describe, test, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { mount } from '@vue/test-utils'
import Landing from '@/views/Landing.vue'
import { extractBlock } from './_helpers/css'

const landingPath = resolve(__dirname, '../../src/views/Landing.vue')
const src = readFileSync(landingPath, 'utf8')

describe('Landing mobile adaptation (AC1)', () => {
  test('uses max-width: 767px for the mobile-only tier (never 768px)', () => {
    expect(src).toMatch(/@media \(max-width: 767px\)/)
    expect(src).not.toMatch(/@media \(max-width: 768px\)/)
  })

  test('result-grid / graph-wrap / box-grid default to a single column (mobile-first)', () => {
    expect(extractBlock(src, '.landing-page .result-grid')).toMatch(/grid-template-columns: 1fr/)
    expect(extractBlock(src, '.landing-page .graph-wrap')).toMatch(/grid-template-columns: 1fr/)
    expect(extractBlock(src, '.landing-page .box-grid')).toMatch(/grid-template-columns: 1fr/)
  })

  test('restores two-column layouts only at the desktop tier (min-width: 1024px)', () => {
    const desktop = extractBlock(src, '@media (min-width: 1024px)')
    expect(desktop).not.toBeNull()
    expect(desktop).toMatch(/\.result-grid[\s\S]*?grid-template-columns: 1\.4fr 1fr/)
    expect(desktop).toMatch(/\.graph-wrap[\s\S]*?grid-template-columns: 1fr 0\.9fr/)
    expect(desktop).toMatch(/\.box-grid[\s\S]*?grid-template-columns: 1fr 1fr/)
  })

  test('sec-head wraps on mobile so heading + desc never overflow', () => {
    const mobileBlock = extractBlock(src, '@media (max-width: 767px)')
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/\.sec-head[\s\S]*?flex-wrap: wrap/)
    expect(mobileBlock).toMatch(/\.sec-head[\s\S]*?\.desc[\s\S]*?flex-basis: 100%/)
  })

  test('skip link reaches ≥44×44px touch target on mobile', () => {
    const mobileBlock = extractBlock(src, '@media (max-width: 767px)')
    expect(mobileBlock).not.toBeNull()
    expect(mobileBlock).toMatch(/a\.skip[\s\S]*?min-height: 44px/)
    expect(mobileBlock).toMatch(/a\.skip[\s\S]*?min-width: 44px/)
  })

  test('mounts the full landing structure (skip link + all five sections)', () => {
    const wrapper = mount(Landing)
    expect(wrapper.find('a.skip').exists()).toBe(true)
    expect(wrapper.find('#intro').exists()).toBe(true)
    expect(wrapper.find('#result').exists()).toBe(true)
    expect(wrapper.find('#how').exists()).toBe(true)
    expect(wrapper.find('#io').exists()).toBe(true)
    expect(wrapper.find('.result-grid').exists()).toBe(true)
    expect(wrapper.find('.graph-wrap').exists()).toBe(true)
    expect(wrapper.find('.box-grid').exists()).toBe(true)
    wrapper.unmount()
  })
})
