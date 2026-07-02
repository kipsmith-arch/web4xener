/**
 * export-svg.js Unit Tests
 *
 * Story 18.B2: Vector export utilities (export-svg.js + ReportHeader component)
 */
import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'

import { exportUmapSvg, exportSvgFromDOM, exportFullPDF } from '@/utils/export-svg'

// ==================== exportUmapSvg ====================

describe('exportUmapSvg', () => {
  let createObjectURLSpy
  let revokeObjectURLSpy
  let createElementSpy
  let mockAnchor

  beforeEach(() => {
    vi.useFakeTimers()
    createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-umap')
    revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL')
    mockAnchor = { href: '', download: '', click: vi.fn() }
    createElementSpy = vi.spyOn(document, 'createElement').mockReturnValue(mockAnchor)
    // Mock appendChild/removeChild to accept plain objects (happy-dom requires real DOM nodes)
    vi.spyOn(document.body, 'appendChild').mockImplementation((el) => el)
    vi.spyOn(document.body, 'removeChild').mockImplementation((el) => el)
    // Ensure window.print exists (happy-dom does not implement it)
    if (typeof window.print !== 'function') {
      window.print = () => {}
    }
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  test('[P0] creates Blob with image/svg+xml and triggers download via canvas exportSVG', async () => {
    const svgString = '<svg xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100"/></svg>'
    const canvasRef = { value: { exportSVG: vi.fn().mockReturnValue(svgString) } }
    const filename = 'umap-result.svg'

    await exportUmapSvg(canvasRef, filename)

    // Canvas exportSVG invoked
    expect(canvasRef.value.exportSVG).toHaveBeenCalledOnce()

    // Blob created with correct MIME type
    expect(createObjectURLSpy).toHaveBeenCalledOnce()
    const blob = createObjectURLSpy.mock.calls[0][0]
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('image/svg+xml')

    // Temporary anchor created, configured, and clicked
    expect(createElementSpy).toHaveBeenCalledWith('a')
    expect(mockAnchor.href).toBe('blob:mock-umap')
    expect(mockAnchor.download).toBe(filename)
    expect(mockAnchor.click).toHaveBeenCalledOnce()

    // Advance timers to trigger deferred cleanup (setTimeout in triggerDownload)
    vi.advanceTimersByTime(100)
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-umap')
  })

  test('[P1] returns silently when canvasRef lacks exportSVG method', async () => {
    const canvasRef = { value: {} }
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await exportUmapSvg(canvasRef, 'faulty.svg')

    // No URL or DOM operations should occur
    expect(createObjectURLSpy).not.toHaveBeenCalled()
    expect(createElementSpy).not.toHaveBeenCalled()
    expect(revokeObjectURLSpy).not.toHaveBeenCalled()
  })
})

// ==================== exportSvgFromDOM ====================

describe('exportSvgFromDOM', () => {
  let createObjectURLSpy
  let revokeObjectURLSpy
  let createElementSpy
  let mockAnchor
  let origStyleSheets

  beforeEach(() => {
    vi.useFakeTimers()
    createObjectURLSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:mock-dom-svg')
    revokeObjectURLSpy = vi.spyOn(URL, 'revokeObjectURL')
    mockAnchor = { href: '', download: '', click: vi.fn() }

    // Mock document.createElement: return mockAnchor for <a>, real elements for <style> etc.
    createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'a') return mockAnchor
      return document.createElement(tag)
    })

    // Mock appendChild/removeChild to accept plain objects (happy-dom requires real DOM nodes)
    vi.spyOn(document.body, 'appendChild').mockImplementation((el) => el)
    vi.spyOn(document.body, 'removeChild').mockImplementation((el) => el)

    // Capture original styleSheets descriptor for reliable restoration in afterEach
    origStyleSheets = Object.getOwnPropertyDescriptor(document, 'styleSheets')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
    // Restore document.styleSheets to prevent test leaks
    if (origStyleSheets != null) {
      Object.defineProperty(document, 'styleSheets', origStyleSheets)
    }
  })

  test('[P0] clones SVG element, serialises, and triggers download', async () => {
    const fakeSvgString = '<svg>serialized clone</svg>'
    const serializeToString = vi.fn().mockReturnValue(fakeSvgString)
    vi.stubGlobal('XMLSerializer', vi.fn().mockImplementation(function() {
      return { serializeToString }
    }))

    const clonedSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const cloneNode = vi.fn().mockReturnValue(clonedSvg)
    const svgElement = {
      cloneNode,
      matches: vi.fn().mockReturnValue(false),
      querySelector: vi.fn().mockReturnValue(null),
    }

    // Ensure empty styleSheets for this test
    Object.defineProperty(document, 'styleSheets', { value: [], configurable: true, writable: true })

    await exportSvgFromDOM(svgElement, 'dom-export.svg')

    expect(cloneNode).toHaveBeenCalledWith(true)
    expect(serializeToString).toHaveBeenCalledWith(clonedSvg)

    // Blob created with correct MIME type
    expect(createObjectURLSpy).toHaveBeenCalledOnce()
    const blob = createObjectURLSpy.mock.calls[0][0]
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('image/svg+xml')

    // Download triggered
    expect(mockAnchor.download).toBe('dom-export.svg')
    expect(mockAnchor.click).toHaveBeenCalledOnce()

    // Advance timers to trigger deferred cleanup (setTimeout in triggerDownload)
    vi.advanceTimersByTime(100)
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-dom-svg')
  })

  test('[P1] skips cross-origin stylesheets without throwing', async () => {
    const serializeToString = vi.fn().mockReturnValue('<svg/>')
    vi.stubGlobal('XMLSerializer', vi.fn().mockImplementation(function() {
      return { serializeToString }
    }))

    // Cross-origin sheet: accessing .cssRules throws DOMException SecurityError
    const crossOriginSheet = {}
    Object.defineProperty(crossOriginSheet, 'cssRules', {
      get() { throw new DOMException('Failed to read cssRules from cross-origin stylesheet', 'SecurityError') },
      configurable: true,
    })
    crossOriginSheet.href = 'https://other-origin.com/style.css'

    // Normal same-origin sheet that should still be processed
    const normalSheet = {
      cssRules: [
        { selectorText: '.svg-content', cssText: '.svg-content { display: block; }' },
      ],
      href: null,
    }

    Object.defineProperty(document, 'styleSheets', {
      value: [crossOriginSheet, normalSheet],
      configurable: true,
      writable: true,
    })

    const svgElement = {
      cloneNode: vi.fn().mockReturnValue(document.createElementNS('http://www.w3.org/2000/svg', 'svg')),
      matches: vi.fn().mockReturnValue(false),
      querySelector: vi.fn().mockReturnValue(null),
    }

    // Must not throw despite the cross-origin sheet
    expect(() => exportSvgFromDOM(svgElement, 'cross-origin.svg')).not.toThrow()
    expect(serializeToString).toHaveBeenCalled()
  })

  test('[P1] injects matching CSS rules as <style> element in cloned SVG', async () => {
    const fakeSvgString = '<svg><rect class="my-shape"/></svg>'
    const serializeToString = vi.fn().mockReturnValue(fakeSvgString)
    vi.stubGlobal('XMLSerializer', vi.fn().mockImplementation(function() {
      return { serializeToString }
    }))

    // Real SVG element with a child that has a CSS-matching class
    const svgElement = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    rect.setAttribute('class', 'my-shape')
    svgElement.appendChild(rect)

    // Clone that receives the injected <style>
    const clonedSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svgElement.cloneNode = vi.fn().mockReturnValue(clonedSvg)

    // Stylesheet with rules matching SVG elements
    const sheetWithMatch = {
      cssRules: [
        { selectorText: 'rect.my-shape', cssText: 'rect.my-shape { fill: blue; }' },
        { selectorText: 'circle', cssText: 'circle { stroke: black; }' },
      ],
      href: null,
    }

    Object.defineProperty(document, 'styleSheets', {
      value: [sheetWithMatch],
      configurable: true,
      writable: true,
    })

    await exportSvgFromDOM(svgElement, 'css-inject.svg')

    expect(svgElement.cloneNode).toHaveBeenCalledWith(true)

    // The cloned SVG should have a <style> child before any other content
    const styleEl = clonedSvg.querySelector('style')
    expect(styleEl).not.toBeNull()
    expect(styleEl.textContent).toContain('rect.my-shape')
    expect(styleEl.textContent).toContain('fill: blue')
    expect(styleEl.textContent).toContain('circle')
    expect(styleEl.textContent).toContain('stroke: black')

    // <style> must be the first child of the cloned SVG
    expect(clonedSvg.firstChild).toBe(styleEl)
  })
})

// ==================== exportFullPDF ====================

describe('exportFullPDF', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  test('[P0] calls window.print()', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {})

    exportFullPDF()

    expect(printSpy).toHaveBeenCalledOnce()
  })
})
