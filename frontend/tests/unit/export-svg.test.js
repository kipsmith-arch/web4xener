import { describe, test, expect, vi, beforeEach, afterEach } from 'vitest'

import { exportUmapSvg, exportSvgFromDOM, exportFullPDF } from '@/utils/export-svg'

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
    vi.spyOn(document.body, 'appendChild').mockImplementation((el) => el)
    vi.spyOn(document.body, 'removeChild').mockImplementation((el) => el)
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

    expect(canvasRef.value.exportSVG).toHaveBeenCalledOnce()
    expect(createObjectURLSpy).toHaveBeenCalledOnce()
    const blob = createObjectURLSpy.mock.calls[0][0]
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('image/svg+xml')
    expect(createElementSpy).toHaveBeenCalledWith('a')
    expect(mockAnchor.href).toBe('blob:mock-umap')
    expect(mockAnchor.download).toBe(filename)
    expect(mockAnchor.click).toHaveBeenCalledOnce()

    vi.advanceTimersByTime(100)
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-umap')
  })

  test('[P1] returns silently when canvasRef lacks exportSVG method', async () => {
    const canvasRef = { value: {} }
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await exportUmapSvg(canvasRef, 'faulty.svg')

    expect(createObjectURLSpy).not.toHaveBeenCalled()
    expect(createElementSpy).not.toHaveBeenCalled()
    expect(revokeObjectURLSpy).not.toHaveBeenCalled()
  })
})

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

    createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tag) => {
      if (tag === 'a') return mockAnchor
      return document.createElement(tag)
    })

    vi.spyOn(document.body, 'appendChild').mockImplementation((el) => el)
    vi.spyOn(document.body, 'removeChild').mockImplementation((el) => el)

    origStyleSheets = Object.getOwnPropertyDescriptor(document, 'styleSheets')
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    vi.useRealTimers()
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

    Object.defineProperty(document, 'styleSheets', { value: [], configurable: true, writable: true })

    await exportSvgFromDOM(svgElement, 'dom-export.svg')

    expect(cloneNode).toHaveBeenCalledWith(true)
    expect(serializeToString).toHaveBeenCalledWith(clonedSvg)

    expect(createObjectURLSpy).toHaveBeenCalledOnce()
    const blob = createObjectURLSpy.mock.calls[0][0]
    expect(blob).toBeInstanceOf(Blob)
    expect(blob.type).toBe('image/svg+xml')

    expect(mockAnchor.download).toBe('dom-export.svg')
    expect(mockAnchor.click).toHaveBeenCalledOnce()

    vi.advanceTimersByTime(100)
    expect(revokeObjectURLSpy).toHaveBeenCalledWith('blob:mock-dom-svg')
  })

  test('[P1] skips cross-origin stylesheets without throwing', async () => {
    const serializeToString = vi.fn().mockReturnValue('<svg/>')
    vi.stubGlobal('XMLSerializer', vi.fn().mockImplementation(function() {
      return { serializeToString }
    }))

    const crossOriginSheet = {}
    Object.defineProperty(crossOriginSheet, 'cssRules', {
      get() { throw new DOMException('Failed to read cssRules from cross-origin stylesheet', 'SecurityError') },
      configurable: true,
    })
    crossOriginSheet.href = 'https://other-origin.com/style.css'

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

    expect(() => exportSvgFromDOM(svgElement, 'cross-origin.svg')).not.toThrow()
    expect(serializeToString).toHaveBeenCalled()
  })

  test('[P1] injects matching CSS rules as <style> element in cloned SVG', async () => {
    const fakeSvgString = '<svg><rect class="my-shape"/></svg>'
    const serializeToString = vi.fn().mockReturnValue(fakeSvgString)
    vi.stubGlobal('XMLSerializer', vi.fn().mockImplementation(function() {
      return { serializeToString }
    }))

    const svgElement = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
    rect.setAttribute('class', 'my-shape')
    svgElement.appendChild(rect)

    const clonedSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svgElement.cloneNode = vi.fn().mockReturnValue(clonedSvg)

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

    const styleEl = clonedSvg.querySelector('style')
    expect(styleEl).not.toBeNull()
    expect(styleEl.textContent).toContain('rect.my-shape')
    expect(styleEl.textContent).toContain('fill: blue')
    expect(styleEl.textContent).toContain('circle')
    expect(styleEl.textContent).toContain('stroke: black')

    expect(clonedSvg.firstChild).toBe(styleEl)
  })
})

describe('exportFullPDF', () => {
  let pageEl

  beforeEach(() => {
    vi.stubGlobal('print', function() {})
    pageEl = document.createElement('div')
    pageEl.className = 'report-page'
    document.body.appendChild(pageEl)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    document.getElementById('xener-print-page')?.remove()
    if (pageEl && pageEl.parentNode) {
      pageEl.parentNode.removeChild(pageEl)
    }
  })

  test('[P0] injects @page size matching viewport, calls window.print(), removes style after print', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(function() {})

    exportFullPDF()

    expect(printSpy).toHaveBeenCalledOnce()
    const style = document.getElementById('xener-print-page')
    expect(style).not.toBeNull()
    expect(style.textContent).toContain('@page')
    expect(style.textContent).toContain('size:')

    window.dispatchEvent(new Event('afterprint'))
    expect(document.getElementById('xener-print-page')).toBeNull()
  })

  test('[P1] logs warning and returns early when .report-page is missing', () => {
    pageEl.parentNode.removeChild(pageEl)
    pageEl = null
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})

    exportFullPDF()

    expect(warnSpy).toHaveBeenCalledWith('[export-svg] .report-page element not found')
    expect(document.getElementById('xener-print-page')).toBeNull()
  })
})