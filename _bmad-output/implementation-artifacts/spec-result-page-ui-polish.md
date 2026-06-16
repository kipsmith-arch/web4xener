---
title: 'Result Page UI Polish — Cluster Sort, UMAP Size/Center, Graph Node Size'
type: 'feature'
created: '2026-06-16'
baseline_commit: 'b702291af2bce7f7061e383a388aad4b10c6c473'
status: 'done'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The result page has three display issues: (1) cluster selector lists clusters in string order ("1", "10", "11", "2") instead of numeric order; (2) UMAP points are too small (radius 2px) and the view centers the bounding box rather than the data's center of mass, and needs a slight zoom-out; (3) graph view node radius maxes at 20px which is too large.

**Approach:** Adjust only display-side code — no data fetching or API changes. Sort cluster array by numeric value on load; increase UMAP point radius and shift the scale domain to center on the mean coordinate with a proportional margin; reduce `getNodeRadius` max/fixed values and adjust the weight multiplier.

## Boundaries & Constraints

**Always:** No API/backend changes. No data mutation — clusters remain strings, only sort order changes. UMAP scale must keep points fully visible (no clipping). Graph force-layout collision radius must stay consistent with node radius.

**Ask First:** Exact pixel values for point radius (suggest 3.5) and graph node max radius (suggest 12). Any change to the graph highlight multiplier (1.3x). If clusters contain non-numeric labels that should not be integer-sorted.

**Never:** No refactoring of the zoom/pan interaction model. No removal of existing features (highlight, double-click reset, cluster filter). No changes to backend cluster endpoint format.

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| Numeric clusters | ["1","10","11","2","20","3"] | Selector shows ["1","2","3","10","11","20"] (integer sort) | Non-numeric clusters sort to end |
| Non-numeric cluster labels | ["a","b","c"] | Order unchanged | N/A |
| UMAP single outlier point | One point far from others | Mean centers properly, outlier still visible within margin | Scale clamps to reasonable bounds |
| Graph zero-weight node | `weight: 0` | Renders at min radius | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/views/ResultPage.vue` — Cluster list fetch & sort in `fetchClusters()`
- `frontend/src/components/result/UmapCanvas.vue` — Point radius constant + scale domain computation in `render()`
- `frontend/src/components/result/FloatingPanel.vue` — Subcluster UMAP point radius (sibling change)
- `frontend/src/utils/node-display.js` — `getNodeRadius()` defaults for graph node sizing
- `frontend/src/components/GeneCelltypeGraph.vue` — Collision force radius tied to node size
- `frontend/src/components/result/EvidenceTable.vue` — Table view `NODE_RADIUS` constant

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/views/ResultPage.vue` — In `fetchClusters()`, sort `clusterList` by integer value before assigning to `clusters.value` — clusters like "1","2","10" should display in numeric order
- [x] `frontend/src/components/result/UmapCanvas.vue` — Increase `ctx.arc` radius from `2` to a configurable constant; compute scale domain centered on `d3.mean` of coordinates with a proportional margin (e.g., `maxAbs * 1.2`) instead of min/max extent
- [x] `frontend/src/components/result/FloatingPanel.vue` — Sync subcluster UMAP point radius to match main canvas (same constant or prop)
- [x] `frontend/src/utils/node-display.js` — Reduce `max` from 20 to 12, `fixed` from 20 to 12, and weight multiplier from `* 30` to `* 20`
- [x] `frontend/src/components/GeneCelltypeGraph.vue` — Ensure `forceCollide` radius stays in sync with updated `getNodeRadius` (no hardcoded offset drift)
- [x] `frontend/src/components/result/EvidenceTable.vue` — Reduce `NODE_RADIUS` from 20 to 12

**Acceptance Criteria:**
- Given the result page with numeric cluster labels, when the cluster selector opens, then options appear in integer-sorted order
- Given the UMAP canvas renders, when points are drawn, then the mean of all point coordinates coincides with the canvas center and all points are visible with a visible margin
- Given the UMAP canvas renders, when points are drawn, then each point radius is visibly larger than 2px (baseline before fix)
- Given the graph view renders, when nodes are drawn, then their radii are visibly smaller than before the fix (max ~12px instead of 20px)

## Verification

**Commands:**
- `cd frontend && npm run lint` — no lint errors
- `cd frontend && npm run build` — build succeeds
- `cd frontend && npm test` — all existing tests pass

**Manual checks:**
- Open result page; verify cluster selector shows numeric-sorted order
- Verify UMAP points are larger, centered, and fully visible without clipping
- Verify graph view nodes are visibly smaller and layout reflows naturally

## Suggested Review Order

**Cluster display order**

- Sort by integer value on load; non-numeric labels sort to the end
  [`ResultPage.vue:325`](../../frontend/src/views/ResultPage.vue#L325)

**UMAP centering & point size**

- Named constants replace magic numbers — POINT_RADIUS=3.5, CENTERING_MARGIN=1.2
  [`UmapCanvas.vue:109`](../../frontend/src/components/result/UmapCanvas.vue#L109)

- Mean-based scale domain replaces extent — centre of mass at canvas centre, 20% zoom-out
  [`UmapCanvas.vue:333`](../../frontend/src/components/result/UmapCanvas.vue#L333)

- Point radius synced to 3.5 for consistency with main canvas
  [`FloatingPanel.vue:584`](../../frontend/src/components/result/FloatingPanel.vue#L584)

**Graph node sizing**

- Defaults reduced: max 20→12, multiplier 30→20, min 5→4, fixed 20→12
  [`node-display.js:66`](../../frontend/src/utils/node-display.js#L66)

- Table view NODE_RADIUS constant reduced 20→12
  [`EvidenceTable.vue:102`](../../frontend/src/components/result/EvidenceTable.vue#L102)

**Peripheral — tests**

- Updated expectations to match new defaults
  [`node-display.test.js:33`](../../frontend/tests/unit/node-display.test.js#L33)
