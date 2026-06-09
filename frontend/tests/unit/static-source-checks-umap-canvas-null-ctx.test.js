/**
 * Story 16-1.x: UmapCanvas.renderWithTransform null-ctx guard (static source check)
 *
 * Bug: `renderWithTransform` in UmapCanvas.vue had an inverted guard — the
 * condition `if (!ctx || !data || data.length === 0 || !xScale || !yScale)`
 * wrapped `ctx.clearRect(...)`. When `ctx` was null (which happens during
 * `resetZoom()` flow when `_renderCtx` is cleared then zoom event fires
 * synchronously), the guard matched but the body still called
 * `ctx.clearRect()` → TypeError: Cannot read properties of null.
 *
 * Trigger chain (browser console, 2026-06-10):
 *   user changes cluster → ResultPage filterCluster watch → UmapCanvas prop
 *   watch → resetZoom() → _renderCtx = null → sel.call(zoomBehavior.transform,
 *   d3.zoomIdentity) → d3 zoom event handler → renderWithTransform(null,...)
 *   → TypeError at line 134 → propagates through watcher → rAF render never
 *   registered → canvas stays cleared → "无法显示 cluster 数据"
 *
 * Fix: split the guard. `!ctx || !xScale || !yScale` → early return (no body).
 * `!data || data.length === 0` → clearRect + return (body allowed because
 * ctx is known non-null at that point).
 *
 * This test statically verifies the source has the CORRECT shape. It is a
 * regression guard against the inverted-guard pattern recurring.
 */
import { describe, test, expect, beforeAll } from 'vitest'
import { readFileSync, existsSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FRONTEND_DIR = resolve(__dirname, '../..')
const UMAP_CANVAS = resolve(FRONTEND_DIR, 'src/components/result/UmapCanvas.vue')

function readSrc(p) { return readFileSync(p, 'utf-8') }

/**
 * Extract the body of `function renderWithTransform(...)` from the source.
 * Returns the text from the opening `function` to its matching closing `}`.
 */
function extractRenderWithTransform(src) {
  const start = src.match(/function\s+renderWithTransform\s*\(/)
  if (!start) return null
  const from = start.index
  let depth = 0
  let i = from
  let opened = false
  for (; i < src.length; i++) {
    const ch = src[i]
    if (ch === '{') { depth++; opened = true }
    else if (ch === '}') {
      depth--
      if (opened && depth === 0) return src.slice(from, i + 1)
    }
  }
  return null
}

describe('UmapCanvas.renderWithTransform — null ctx guard (static)', () => {
  let src
  let fnBody
  beforeAll(() => {
    expect(existsSync(UMAP_CANVAS)).toBe(true)
    src = readSrc(UMAP_CANVAS)
    fnBody = extractRenderWithTransform(src)
    expect(fnBody).not.toBeNull()
  })

  test('1.1 function renderWithTransform exists', () => {
    expect(fnBody).toMatch(/function\s+renderWithTransform\s*\(/)
  })

  test('1.2 fix pattern: !ctx || !xScale || !yScale early return is present', () => {
    // The fix shape: `if (!ctx || !xScale || !yScale) return` (standalone line)
    expect(fnBody).toMatch(/if\s*\(\s*!ctx\s*\|\|\s*!xScale\s*\|\|\s*!yScale\s*\)\s*return/)
  })

  test('1.3 bug regression: original buggy combined-guard line is gone', () => {
    // The buggy line was:
    //   if (!ctx || !data || data.length === 0 || !xScale || !yScale) {
    // If this exact substring reappears, the inverted-guard has regressed.
    const buggyLine = '!ctx || !data || data.length === 0 || !xScale || !yScale'
    expect(fnBody).not.toContain(buggyLine)
  })

  test('1.4 data-empty branch preserved: clearRect + return when data is empty but ctx is valid', () => {
    // The legitimate use of clearRect (clear and return when no points to draw):
    //   if (!data || data.length === 0) { ctx.clearRect(...); return }
    expect(fnBody).toMatch(/data\.length\s*===\s*0[\s\S]{0,120}?clearRect[\s\S]{0,40}?return/)
  })
})
