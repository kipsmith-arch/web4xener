/**
 * computeGlobalUmapExtent — Unit Tests
 *
 * The util is the single source of truth for pixel-alignment across the three
 * ReportPage UMAP canvases (Overview / Cluster / Subcluster). It MUST return
 * either a valid extent triple or null — returning a malformed extent
 * (NaN domain, all-zero range) would silently break pixel alignment on the
 * page without any visible error.
 *
 * Covers:
 *   - happy path: returns xDomain/yDomain/aspect from finite coords
 *   - empty / non-array / all-non-finite / missing-key inputs → null
 *   - single point (xMin==xMax) → domain has zero width, still returns
 *     (callers tolerate this; square constraint adds margin so it scales)
 *   - mixed valid/invalid rows → valid rows drive extent
 */
import { describe, test, expect } from 'vitest'
import { computeGlobalUmapExtent } from '@/utils/compute-global-umap-extent.js'

describe('computeGlobalUmapExtent', () => {
  test('[P0] returns extent triple for typical input', () => {
    const data = [
      { UMAP_1: 0, UMAP_2: 0 },
      { UMAP_1: 10, UMAP_2: 5 },
      { UMAP_1: -3, UMAP_2: 8 },
    ]
    const result = computeGlobalUmapExtent(data)
    expect(result).toEqual({
      xDomain: [-3, 10],
      yDomain: [0, 8],
      aspect: 'square',
    })
  })

  test('[P0] returns null for empty array', () => {
    expect(computeGlobalUmapExtent([])).toBeNull()
  })

  test('[P0] returns null for non-array input', () => {
    expect(computeGlobalUmapExtent(null)).toBeNull()
    expect(computeGlobalUmapExtent(undefined)).toBeNull()
    expect(computeGlobalUmapExtent('not an array')).toBeNull()
  })

  test('[P0] returns null when every coord on BOTH axes is non-finite', () => {
    // x extent AND y extent are both empty after filtering — nothing to align.
    const data = [
      { UMAP_1: NaN, UMAP_2: Infinity },
      { UMAP_1: -Infinity, UMAP_2: NaN },
    ]
    expect(computeGlobalUmapExtent(data)).toBeNull()
  })

  test('[P1] per-axis filter keeps finite values even when the sibling coord is bad', () => {
    // x extent: [2] (only row 2 contributes)  → xDomain [2, 2]
    // y extent: [1, 3] (rows 1 & 3 contribute) → yDomain [1, 3]
    // Result is a valid extent triple — callers tolerate zero-width xDomain.
    const data = [
      { UMAP_1: NaN, UMAP_2: 1 },
      { UMAP_1: 2, UMAP_2: Infinity },
      { UMAP_1: -Infinity, UMAP_2: 3 },
    ]
    const result = computeGlobalUmapExtent(data)
    expect(result).toEqual({
      xDomain: [2, 2],
      yDomain: [1, 3],
      aspect: 'square',
    })
  })

  test('[P1] filters non-finite values and uses the rest', () => {
    const data = [
      { UMAP_1: NaN, UMAP_2: NaN },
      { UMAP_1: 1, UMAP_2: 2 },
      { UMAP_1: 5, UMAP_2: 8 },
    ]
    const result = computeGlobalUmapExtent(data)
    expect(result).toEqual({
      xDomain: [1, 5],
      yDomain: [2, 8],
      aspect: 'square',
    })
  })

  test('[P1] treats non-numeric strings as non-finite (filtered out)', () => {
    const data = [
      { UMAP_1: 'foo', UMAP_2: 'bar' },
      { UMAP_1: 0, UMAP_2: 0 },
      { UMAP_1: 4, UMAP_2: 6 },
    ]
    const result = computeGlobalUmapExtent(data)
    expect(result).toEqual({
      xDomain: [0, 4],
      yDomain: [0, 6],
      aspect: 'square',
    })
  })

  test('[P1] missing UMAP_1/UMAP_2 keys treated as non-finite', () => {
    const data = [
      {},
      { UMAP_1: 1 },            // missing UMAP_2
      { UMAP_2: 2 },            // missing UMAP_1
      { UMAP_1: 5, UMAP_2: 6 },
    ]
    const result = computeGlobalUmapExtent(data)
    expect(result).toEqual({
      xDomain: [1, 5],
      yDomain: [2, 6],
      aspect: 'square',
    })
  })

  test('[P2] single-point input returns zero-width domain (callers tolerate)', () => {
    const data = [{ UMAP_1: 3, UMAP_2: 4 }]
    const result = computeGlobalUmapExtent(data)
    expect(result).toEqual({
      xDomain: [3, 3],
      yDomain: [4, 4],
      aspect: 'square',
    })
  })

  test('[P2] all-collinear points still produce a valid extent', () => {
    const data = [
      { UMAP_1: 0, UMAP_2: 0 },
      { UMAP_1: 1, UMAP_2: 1 },
      { UMAP_1: 2, UMAP_2: 2 },
    ]
    const result = computeGlobalUmapExtent(data)
    expect(result.xDomain).toEqual([0, 2])
    expect(result.yDomain).toEqual([0, 2])
    expect(result.aspect).toBe('square')
  })

  test('[P0] aspect is always "square" in the returned triple', () => {
    const data = [{ UMAP_1: 0, UMAP_2: 0 }]
    expect(computeGlobalUmapExtent(data).aspect).toBe('square')
  })
})