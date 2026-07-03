import * as d3 from 'd3'

/**
 * Compute the global UMAP extent metadata shared by every UmapCanvas on the
 * ReportPage. The three canvases (Overview / Cluster / Subcluster) each render
 * different subsets of the same underlying UMAP, but they must agree on the
 * (xDomain, yDomain) pair so a cell drawn in one canvas lands at the same
 * data-space position as the same cell drawn in another canvas.
 *
 * The function returns extent metadata only — it does NOT return a d3 scale.
 * Each canvas builds its own scale from this extent because the container size
 * differs per Section (square grid cell on ReportPage, narrower side panel,
 * etc.). The `aspect: 'square'` hint tells the caller to derive x and y from
 * a common side length so different container aspect ratios don't skew the
 * data-space mapping.
 *
 * Returns `null` when input is empty / malformed so callers can fall back to
 * their existing per-data extent logic (used by LabDashboard which does not
 * share a global extent).
 *
 * @param {Array<{UMAP_1: number, UMAP_2: number}>} umapData
 * @returns {{ xDomain: [number, number], yDomain: [number, number], aspect: 'square' } | null}
 */
export function computeGlobalUmapExtent(umapData) {
  if (!Array.isArray(umapData) || umapData.length === 0) return null

  // Defensive: skip points with non-finite coords so they don't poison extent
  const xs = []
  const ys = []
  for (const p of umapData) {
    const x = Number(p?.UMAP_1)
    const y = Number(p?.UMAP_2)
    if (Number.isFinite(x)) xs.push(x)
    if (Number.isFinite(y)) ys.push(y)
  }
  if (xs.length === 0 || ys.length === 0) return null

  const [xMin, xMax] = d3.extent(xs)
  const [yMin, yMax] = d3.extent(ys)
  return {
    xDomain: [xMin, xMax],
    yDomain: [yMin, yMax],
    aspect: 'square',
  }
}