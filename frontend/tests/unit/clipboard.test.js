/**
 * clipboard.js utility tests
 *
 * Verifies copyText():
 *   - Uses the async Clipboard API in a secure context
 *   - Falls back to textarea + execCommand('copy') when the API is absent
 *   - Returns false when both paths fail
 */

import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'

import { copyText } from '@/utils/clipboard'

describe('copyText', () => {
  let clipboardWriteText
  let execSpy
  let createElementSpy
  let appendChildSpy
  let removeChildSpy
  let mockTextarea

  beforeEach(() => {
    mockTextarea = {
      value: '',
      setAttribute: vi.fn(),
      style: {},
      focus: vi.fn(),
      select: vi.fn(),
    }
    createElementSpy = vi.spyOn(document, 'createElement').mockReturnValue(mockTextarea)
    appendChildSpy = vi.spyOn(document.body, 'appendChild').mockImplementation((el) => el)
    removeChildSpy = vi.spyOn(document.body, 'removeChild').mockImplementation((el) => el)
    // happy-dom does not implement document.execCommand, so define a stub
    // directly rather than using vi.spyOn (which requires an existing prop).
    execSpy = vi.fn().mockReturnValue(true)
    document.execCommand = execSpy
  })

  afterEach(() => {
    vi.restoreAllMocks()
    delete document.execCommand
    delete navigator.clipboard
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true, writable: true })
  })

  test('[P0] uses navigator.clipboard.writeText in a secure context', async () => {
    clipboardWriteText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: clipboardWriteText },
      configurable: true,
    })
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true, writable: true })

    const ok = await copyText('hello')

    expect(clipboardWriteText).toHaveBeenCalledWith('hello')
    expect(ok).toBe(true)
    // Legacy fallback must not run when the async API succeeds
    expect(execSpy).not.toHaveBeenCalled()
  })

  test('[P0] falls back to execCommand when clipboard API is absent', async () => {
    delete navigator.clipboard
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true, writable: true })

    const ok = await copyText('fallback text')

    expect(ok).toBe(true)
    expect(createElementSpy).toHaveBeenCalledWith('textarea')
    expect(mockTextarea.value).toBe('fallback text')
    expect(execSpy).toHaveBeenCalledWith('copy')
  })

  test('[P0] falls back when navigator.clipboard.writeText rejects', async () => {
    clipboardWriteText = vi.fn().mockRejectedValue(new Error('denied'))
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: clipboardWriteText },
      configurable: true,
    })
    Object.defineProperty(window, 'isSecureContext', { value: true, configurable: true, writable: true })

    const ok = await copyText('recover')

    expect(clipboardWriteText).toHaveBeenCalledWith('recover')
    expect(execSpy).toHaveBeenCalledWith('copy')
    expect(ok).toBe(true)
  })

  test('[P1] returns false when execCommand fallback also fails', async () => {
    delete navigator.clipboard
    Object.defineProperty(window, 'isSecureContext', { value: false, configurable: true, writable: true })
    execSpy.mockReturnValue(false)

    const ok = await copyText('doomed')

    expect(ok).toBe(false)
    expect(execSpy).toHaveBeenCalledWith('copy')
    expect(removeChildSpy).toHaveBeenCalledWith(mockTextarea)
  })
})
