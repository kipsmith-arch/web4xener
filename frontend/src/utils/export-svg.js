/**
 * export-svg.js — Vector export utilities
 *
 * Story 18.B2: Provides functions for exporting SVG content from UMAP canvases,
 * DOM SVG elements, and triggering PDF export via browser print.
 *
 * Architecture: Pure utility module with no Pinia, Vue, or component dependencies.
 * All functions are stateless and operate on passed-in DOM/Vue references.
 */

/**
 * Trigger a Blob download by creating a temporary <a> element.
 * @param {Blob} blob - The Blob to download
 * @param {string} filename - Desired download filename
 */
function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  // Append to DOM for reliable download in all browsers (Safari, etc.)
  document.body.appendChild(a)
  a.click()
  // Deferred cleanup to avoid race between download initiation and URL revocation
  setTimeout(() => {
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }, 100)
}

/**
 * Regex matching CSS selectors that affect SVG rendering.
 * Covers:
 *   - SVG element tag names (rect, circle, text, path, etc.)
 *   - Class selectors (.className) — may apply to SVG elements
 *   - ID selectors (#id) — may apply to SVG elements
 *   - Attribute selectors ([attr]) — may apply to SVG elements
 *
 * BUG WARNING: [circle] is a character class (matches c/i/r/l/e),
 * not the literal "circle"! Always use bare element names.
 */
const SVG_SELECTOR_REGEX = /^(svg|g|circle|text|rect|path|line|polygon|ellipse|defs|clipPath|linearGradient|stop)([.#\s[]|$)/

/**
 * Export UMAP canvas content as SVG file.
 *
 * Calls `canvasRef.value.exportSVG()` provided by UmapCanvas (see 18-B1),
 * converts the SVG string to a Blob, and triggers a file download.
 *
 * @param {import('vue').Ref} canvasRef - Vue ref to UmapCanvas component instance
 * @param {string} filename - Download filename, e.g. "task123_umap_full.svg"
 */
export function exportUmapSvg(canvasRef, filename) {
  // Support both Vue Ref (canvasRef.value.exportSVG) and
  // defineExpose-unwrapped component instance (canvasRef.exportSVG)
  const instance = canvasRef?.value ?? canvasRef
  if (!instance?.exportSVG) {
    console.warn('[export-svg] UmapCanvas exportSVG is not available')
    return
  }

  const svgString = instance.exportSVG()
  const blob = new Blob([svgString], { type: 'image/svg+xml' })
  triggerDownload(blob, filename)
}

/**
 * Export a DOM SVG element as SVG file.
 *
 * Clones the element (deep), collects CSS rules that match SVG elements from
 * document stylesheets (silently skipping cross-origin sheets), injects them
 * as an inline <style> element in the clone, serializes to SVG string, and
 * triggers a file download.
 *
 * @param {SVGElement} svgElement - DOM SVG element to export
 * @param {string} filename - Download filename, e.g. "task123_gene_graph.svg"
 */
export function exportSvgFromDOM(svgElement, filename) {
  if (!svgElement || typeof svgElement.cloneNode !== 'function') {
    console.warn('[export-svg] SVG element is not available for export')
    return
  }

  const clone = svgElement.cloneNode(true)

  // Collect matching CSS rules from document stylesheets
  let cssText = ''
  for (const sheet of document.styleSheets) {
    try {
      const rules = sheet.cssRules || sheet.rules
      for (const rule of rules) {
        if (rule.selectorText && SVG_SELECTOR_REGEX.test(rule.selectorText)) {
          cssText += rule.cssText + '\n'
        }
      }
    } catch (e) {
      // Cross-origin stylesheet — skip silently
    }
  }

  // Inject collected styles into cloned SVG
  if (cssText) {
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
    style.textContent = cssText
    clone.insertBefore(style, clone.firstChild)
  }

  const serializer = new XMLSerializer()
  const svgStr = serializer.serializeToString(clone)
  const blob = new Blob([svgStr], { type: 'image/svg+xml' })
  triggerDownload(blob, filename)
}

/**
 * Export full page as PDF via browser's native print dialog.
 *
 * Opens the browser's print dialog where the user can select
 * "Save as PDF" as the destination. No DOM manipulation performed.
 */
export function exportFullPDF() {
  window.print()
}
