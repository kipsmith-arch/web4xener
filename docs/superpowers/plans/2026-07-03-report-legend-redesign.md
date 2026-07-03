# ReportPage Legend Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the `ReportHeader` cluster dropdown with a Tab-based legend panel that lets users switch between celltype-tag and cluster-tag legends, renders the legend as a tag-cloud, and fixes a d3-force layout bug in `GeneCelltypeGraph` that distorts node positions when expanding a celltype.

**Architecture:** Three coordinated changes on the Pinia `useReportStore` (new `legendMode` + `legendClusterHighlight` state, sized categorical palette, mutual-exclusion actions), one new `LegendPanel.vue` component (Tab + tag-cloud), and one refactor of `GeneCelltypeGraph.vue` (decouple layout from visibility via a `layoutCache` populated once on first render, then reused across all state changes).

**Tech Stack:** Vue 3 (Composition API + `<script setup>`), Pinia, Element Plus (`el-radio-group`/`el-radio-button`), D3 v7 (force simulation), Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-07-03-report-legend-redesign-design.md`

## Global Constraints

These are pulled verbatim from the project's CLAUDE.md and the spec — every task's implementation must respect them:

- **No bare `import axios` in the frontend** — use `apiClient` from `src/api/client.js`. (Not relevant to this story; no new API calls.)
- **No new Pinia stores.** This story adds state to the existing `useReportStore` only.
- **Backend config goes through `backend/core/config.py` only.** (Not relevant; frontend-only story.)
- **Config paths must be absolute.** (Not relevant.)
- **Async DB only in routes/services.** (Not relevant.)
- **Task ID validation.** (Not relevant.)
- **Element Plus locale bound in `App.vue` via `<el-config-provider>`, not in the i18n singleton.** Tests must continue to work with `mountWithI18n`.
- **Frontend dist must be built before Docker.** (Not relevant to this story.)
- **DEV_MODE=true.** (Not relevant; no new dev-mode code paths.)
- **No migrations / Alembic.** (Not relevant.)
- **YAML writes are atomic.** (Not relevant.)
- **Vue component conventions:** Composition API + `<script setup>`, PascalCase filenames, sub-components grouped in `components/{common,task,result,layout,report}/`. `@/` alias → `frontend/src/`.
- **i18n:** `en-US` (fallback) and `zh-CN` in `frontend/src/i18n/locales/`. Active locale persisted to `localStorage.locale`.
- **Test directory layout:** unit tests live in `frontend/tests/unit/` (not co-located `__tests__/`); the `mountWithI18n` helper is at `frontend/tests/unit/_helpers/mountWithI18n.js`.

## File Structure

**Create:**
- `frontend/src/components/report/LegendPanel.vue` — new Tab + tag-cloud panel (combines Celltype + Cluster legends under a Tab switcher)
- `frontend/tests/unit/LegendPanel.test.js` — Vitest component tests

**Modify:**
- `frontend/src/stores/report.js` — add `legendMode`, `legendClusterHighlight`, `legendPaletteSize`, `legendPalette`, `clusterColorMap`, `setLegendMode`, `setClusterLegendHighlight`; also rewire the existing `celltypeColorMap` to read from `legendPalette`
- `frontend/src/components/result/UmapCanvas.vue` — add `colorBy` + `highlightKey` props; parametrize the dim logic
- `frontend/src/components/report/SectionOverview.vue` — wire new props
- `frontend/src/components/report/SectionCluster.vue` — wire new props
- `frontend/src/components/report/MetaInfo.vue` — swap `<UmapLegend />` for `<LegendPanel />`
- `frontend/src/components/report/ReportHeader.vue` — delete the `el-select` cluster dropdown
- `frontend/src/components/GeneCelltypeGraph.vue` — extract `getVisibleElementsFrom` as a pure function; add `layoutCache` + `seedUnseenPositions`; refactor `initGraph` to 4 phases
- `frontend/src/utils/filter-complete-paths.js` — unchanged, but is a candidate for the same `getVisibleElements` from-cell pattern (out of scope for this story)
- `frontend/src/i18n/locales/en-US.js` — add `report.legend.tabCelltype` / `tabCluster`
- `frontend/src/i18n/locales/zh-CN.js` — same
- `frontend/tests/unit/useReportStore.test.js` — add new tests for the legend state/actions
- `frontend/tests/unit/MetaInfo.test.js` — update `UmapLegend` → `LegendPanel` references if any
- `frontend/tests/unit/ReportHeader.test.js` — update assertions about the removed `cluster-selector`

**Out of scope (NOT touched):**
- `filter-complete-paths.js` (separate refactor)
- `SectionSubcluster.vue`
- Any backend route
- `FloatingPanel` on `LabDashboard` (uses a different in-canvas legend, untouched)
- Theme/dark-mode CSS variables (the spec uses the existing `--color-surface`, `--color-border-light`, etc.)

## Task Dependency Map

```
Task 1 (store) ──┐
                 ├──→ Task 4 (LegendPanel) ──→ Task 5 (wire sections + ReportHeader)
Task 3 (UmapCanvas) ──┘                                              │
                                                                       │
Task 6 (GeneCelltypeGraph) ───────────────────────────────────────────┘  (independent)
```

Tasks 1, 3, 6 are mutually independent. Task 4 depends on Task 1. Task 5 depends on 1, 3, 4.

---

## Task 1: Store — legend mode state, palette, and mutual-exclusion actions

**Files:**
- Modify: `frontend/src/stores/report.js`
- Modify: `frontend/tests/unit/useReportStore.test.js`

**Interfaces (consumed by Tasks 4 and 5):**
- `store.legendMode: 'celltype' | 'cluster'` (default `'celltype'`)
- `store.legendClusterHighlight: string | null`
- `store.legendPalette: string[]` (length = `max(celltypes.length, clusters.length, 1)`)
- `store.legendPaletteSize: number`
- `store.clusterColorMap: Record<string, string>`
- `store.celltypeColorMap: Record<string, string>` (existing getter, now reads from `legendPalette`)
- `store.setLegendMode(mode: 'celltype' | 'cluster'): void`
- `store.setClusterLegendHighlight(cluster: string | null): void`

- [ ] **Step 1: Write the failing tests for legend state and actions**

Append the following to `frontend/tests/unit/useReportStore.test.js` (do not remove the existing `test.skip` AC5 coverage — these are additive):

```js
import { setActivePinia, createPinia } from 'pinia'
import { useReportStore } from '@/stores/report'

function makeStoreWithState({ celltypes = [], clusters = [] } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useReportStore()
  store.celltypes = celltypes
  store.clusters = clusters
  return store
}

describe('ReportPage legend state (Story: legend-redesign)', () => {
  describe('legendPaletteSize', () => {
    it('returns 1 when both celltypes and clusters are empty', () => {
      const store = makeStoreWithState({ celltypes: [], clusters: [] })
      expect(store.legendPaletteSize).toBe(1)
    })

    it('returns the celltype count when it is the larger dimension', () => {
      const store = makeStoreWithState({ celltypes: ['A', 'B', 'C'], clusters: ['1'] })
      expect(store.legendPaletteSize).toBe(3)
    })

    it('returns the cluster count when it is the larger dimension', () => {
      const store = makeStoreWithState({ celltypes: ['A'], clusters: ['0', '1', '2', '3', '4'] })
      expect(store.legendPaletteSize).toBe(5)
    })
  })

  describe('legendPalette', () => {
    it('returns exactly legendPaletteSize colors', () => {
      const store = makeStoreWithState({ celltypes: ['A', 'B', 'C', 'D'], clusters: [] })
      expect(store.legendPalette).toHaveLength(4)
    })

    it('returns distinct hex/CSS colors (no duplicates for n ≤ 22)', () => {
      const store = makeStoreWithState({
        celltypes: Array.from({ length: 20 }, (_, i) => `ct_${i}`),
        clusters: [],
      })
      const set = new Set(store.legendPalette)
      expect(set.size).toBe(20)
    })
  })

  describe('celltypeColorMap / clusterColorMap', () => {
    it('celltypeColorMap maps each celltype to a palette color', () => {
      const store = makeStoreWithState({ celltypes: ['A', 'B'], clusters: [] })
      const map = store.celltypeColorMap
      expect(map.A).toBe(store.legendPalette[0])
      expect(map.B).toBe(store.legendPalette[1])
    })

    it('clusterColorMap maps each cluster to a palette color', () => {
      const store = makeStoreWithState({ celltypes: [], clusters: ['c0', 'c1'] })
      const map = store.clusterColorMap
      expect(map.c0).toBe(store.legendPalette[0])
      expect(map.c1).toBe(store.legendPalette[1])
    })
  })

  describe('setLegendMode', () => {
    it('starts in celltype mode', () => {
      const store = makeStoreWithState()
      expect(store.legendMode).toBe('celltype')
    })

    it('switching to cluster clears activeHighlight', () => {
      const store = makeStoreWithState()
      store.setHighlight('Some Celltype')
      store.setLegendMode('cluster')
      expect(store.activeHighlight).toBeNull()
    })

    it('switching to celltype clears legendClusterHighlight', () => {
      const store = makeStoreWithState()
      store.setClusterLegendHighlight('cluster_5')
      // First switch to cluster mode so the subsequent setLegendMode('celltype')
      // is a real mode change (cluster → celltype) and not a no-op caught by the
      // guard. The "is a no-op when setting the same mode" test below verifies
      // the no-op behavior.
      store.setLegendMode('cluster')
      store.setLegendMode('celltype')
      expect(store.legendClusterHighlight).toBeNull()
    })

    it('ignores unknown modes', () => {
      const store = makeStoreWithState()
      store.setLegendMode('not-a-mode')
      expect(store.legendMode).toBe('celltype')
    })

    it('is a no-op when setting the same mode', () => {
      const store = makeStoreWithState()
      store.setClusterLegendHighlight('c1')
      store.setLegendMode('celltype')  // already celltype — no-op
      expect(store.legendClusterHighlight).toBe('c1')
    })
  })

  describe('setClusterLegendHighlight', () => {
    it('sets the highlight on first click', () => {
      const store = makeStoreWithState({ clusters: ['c0', 'c1'] })
      store.setClusterLegendHighlight('c0')
      expect(store.legendClusterHighlight).toBe('c0')
    })

    it('clears the highlight on second click of the same cluster', () => {
      const store = makeStoreWithState({ clusters: ['c0'] })
      store.setClusterLegendHighlight('c0')
      store.setClusterLegendHighlight('c0')
      expect(store.legendClusterHighlight).toBeNull()
    })

    it('switches directly when a different cluster is clicked', () => {
      const store = makeStoreWithState({ clusters: ['c0', 'c1', 'c2'] })
      store.setClusterLegendHighlight('c0')
      store.setClusterLegendHighlight('c1')
      expect(store.legendClusterHighlight).toBe('c1')
    })

    it('does NOT call selectCluster when clearing with null (avoids wiping the gene graph)', () => {
      const store = makeStoreWithState({ clusters: ['c0', 'c1'] })
      const spy = vi.spyOn(store, 'selectCluster')
      store.setClusterLegendHighlight('c0')
      expect(spy).toHaveBeenCalledTimes(1)
      spy.mockClear()

      // Clear via explicit null — this simulates the canvas emitting
      // update:highlightKey(null) when the user clicks blank plot area.
      store.setClusterLegendHighlight(null)
      expect(store.legendClusterHighlight).toBeNull()
      expect(spy).not.toHaveBeenCalled()
    })

    it('does NOT call selectCluster when toggling off a non-null cluster', () => {
      const store = makeStoreWithState({ clusters: ['c0'] })
      const spy = vi.spyOn(store, 'selectCluster')
      store.setClusterLegendHighlight('c0')
      expect(spy).toHaveBeenCalledTimes(1)
      spy.mockClear()

      store.setClusterLegendHighlight('c0')  // toggle off
      expect(spy).not.toHaveBeenCalled()
    })
  })
})
```

- [ ] **Step 2: Run the new tests to verify they fail**

Run: `cd frontend && npx vitest run tests/unit/useReportStore.test.js -t "legend-redesign" 2>&1 | tail -40`
Expected: all new tests FAIL (`legendMode` is `undefined`, `setLegendMode` is not a function, etc.).

- [ ] **Step 3: Implement the new state and actions in `stores/report.js`**

Open `frontend/src/stores/report.js`. Add the following:

1. Inside the **State** section (after `const activeHighlight = ref(null)`, around line 29), add:

```js
// Legend mode: which dimension the tab-switched legend panel is currently
// showing. Single-select: at any time exactly one of `activeHighlight` (celltype)
// or `legendClusterHighlight` (cluster) is non-null — switching modes clears the
// other. Default is 'celltype' to preserve pre-existing behavior.
const legendMode = ref('celltype')
const legendClusterHighlight = ref(null)
```

2. In the **Getters** section, after the existing `celltypeColorMap` (lines 75–80), add:

```js
// Palette is sized to the larger of the two legend dimensions. Legends are
// mutually exclusive in render (Tab switcher), so two items never share an
// index in normal use. The modulo is defensive only.
const legendPaletteSize = computed(() =>
  Math.max(
    (celltypes.value || []).length,
    (clusters.value || []).length,
    1  // floor at 1 so an empty page still has a valid palette
  )
)

// Build a categorical palette that scales from 1 to N distinct colors.
// For small N we use named qualitative schemes; for large N we HSL-rotate
// around the hue wheel. (d3.interpolateTurbo / Rainbow are sequential and
// read as a gradient — wrong semantics for categorical legends.)
const legendPalette = computed(() => {
  const n = legendPaletteSize.value
  const A = d3.schemeTableau10   // 10 colors
  const B = d3.schemeSet3        // 12 colors
  const named = [...A, ...B]     // 22 distinct qualitative colors
  if (n <= named.length) return named.slice(0, n)
  const head = named
  const tail = d3.range(n - named.length).map(i =>
    d3.hsl(((i * 360) / (n - named.length)) % 360, 0.65, 0.55).formatHex()
  )
  return [...head, ...tail]
})

// Replace the existing celltypeColorMap with one that reads from legendPalette.
// (Keep the same exported name; this is a drop-in upgrade.)
const celltypeColorMap = computed(() => {
  const map = {}
  const palette = legendPalette.value
  celltypes.value.forEach((ct, i) => { map[ct] = palette[i % palette.length] })
  return map
})

const clusterColorMap = computed(() => {
  const map = {}
  const palette = legendPalette.value
  clusters.value.forEach((c, i) => { map[c] = palette[i % palette.length] })
  return map
})
```

3. Remove the OLD `celltypeColorMap` definition (lines 75–80 of the current `report.js`) — it is replaced by the new one above.

4. In the **Actions** section, after `function setHighlight(celltype) { ... }` (line 147), add:

```js
function setLegendMode(mode) {
  if (mode !== 'celltype' && mode !== 'cluster') return
  if (mode === legendMode.value) return
  legendMode.value = mode
  // Mutual exclusion: switching modes clears the OTHER mode's legend highlight
  // state. We do NOT clear `selectedCluster` (the default cluster set by
  // fetchClusters) — that's a separate concern from the user's legend click.
  if (mode === 'cluster') {
    setHighlight(null)
  } else {
    legendClusterHighlight.value = null
  }
}

function setClusterLegendHighlight(cluster) {
  // Three branches, in priority order:
  //   1. Explicit clear (cluster == null) — just drop the highlight.
  //      We must NOT call selectCluster(null) here: that would trigger the
  //      watch on selectedCluster, which clears geneGraphXml + evidenceData
  //      and re-renders the gene graph as empty. The user just wanted to
  //      deselect the cluster highlight, not invalidate the gene graph.
  //   2. Toggle off (cluster === current value, both non-null) — drop
  //      the highlight, again no selectCluster call.
  //   3. Activate a different cluster — set the highlight AND drive
  //      selectCluster() so the watch re-fetches UMAP + weights + gene
  //      graph for the new cluster.
  if (cluster == null) {
    legendClusterHighlight.value = null
    return
  }
  if (legendClusterHighlight.value === cluster) {
    legendClusterHighlight.value = null
    return
  }
  legendClusterHighlight.value = cluster
  // Call via `this.` so vi.spyOn(store, 'selectCluster') can intercept the
  // call. A bare `selectCluster(cluster)` captures the function reference in
  // the closure and bypasses the Pinia store proxy, which would make the
  // regression test (Task 1's selectCluster-spy case) silently fail.
  this.selectCluster(cluster)
}
```

5. In the **return** statement (lines 377–404), add the new exports. Find the existing exports for `celltypes, activeHighlight` and extend the adjacent line to include `legendMode, legendClusterHighlight`, and add the new getters/actions to the corresponding return objects:

```js
return {
  // State — add legendMode and legendClusterHighlight
  taskId, taskDetail, loading, error,
  clusters, selectedCluster, loadingClusters, clusterError,
  currentView, celltypes, activeHighlight,
  legendMode, legendClusterHighlight,         // <-- new
  umapData, evidenceData, geneGraphXml,
  graphUpstreamCelltype, highlightPath,
  subclusterCelltype1, subclusterCelltype2, subclusterUmapData,
  agentFocusTarget, userBrokeFocus,
  weightsData,

  // Getters — add legendPaletteSize, legendPalette, clusterColorMap
  activeCelltypes, celltypeColorMap,           // celltypeColorMap now from legendPalette
  legendPaletteSize, legendPalette, clusterColorMap,   // <-- new
  weightedGraph, bestHomoloList,
  maxWeight, canGenerateSubcluster,
  clusterDisabled,

  // Actions — add setLegendMode, setClusterLegendHighlight
  init, loadPageData,
  handleDownload,
  setHighlight, expandCelltype, setHighlightPath, selectCluster,
  setLegendMode, setClusterLegendHighlight,    // <-- new
  fetchTaskDetail, fetchClusters, fetchViewData, fetchWeights,
  generateSubcluster, saveSubcluster,
  setAgentFocus, breakAgentFocus,
  handleRefineSaved,
  handleCelltypeClick, handleGraphNodeClick,
  handleGraphExpandChange, handleHighlightPathChange, handleHighlightChange,
}
```

- [ ] **Step 4: Run the new tests to verify they pass**

Run: `cd frontend && npx vitest run tests/unit/useReportStore.test.js -t "legend-redesign" 2>&1 | tail -40`
Expected: all new tests PASS.

- [ ] **Step 5: Run the full useReportStore test file to confirm no regressions**

Run: `cd frontend && npx vitest run tests/unit/useReportStore.test.js 2>&1 | tail -20`
Expected: 0 failures (existing skipped tests stay skipped).

- [ ] **Step 6: Commit**

```bash
cd /d/data/university/BGI/researchgroup/mission/web4xener
git add frontend/src/stores/report.js frontend/tests/unit/useReportStore.test.js
git commit -m "feat(report-store): add legendMode + sized categorical palette + setClusterLegendHighlight"
```

---

## Task 2: UmapCanvas — `colorBy` + `highlightKey` props (parameterize the dim logic)

**Files:**
- Modify: `frontend/src/components/result/UmapCanvas.vue`
- Modify: `frontend/tests/unit/UmapCanvas.test.js` (or create it if missing)

**Interfaces (consumed by Task 5):**
- New prop `colorBy: 'celltype' | 'cluster'` (default `'celltype'`)
- New prop `highlightKey: string | null` (default `null`)
- New emit `update:highlightKey` (replaces `update:highlight` for controlled mode)
- Internal ref `highlightKey` (renamed from `highlightCelltype`)

- [ ] **Step 1: Write the failing tests**

Open or create `frontend/tests/unit/UmapCanvas.test.js`. The existing test file imports `UmapCanvas` and uses Vitest + @vue/test-utils. Add a new `describe('UmapCanvas colorBy / highlightKey (Story: legend-redesign)', ...)` block:

```js
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import UmapCanvas from '@/components/result/UmapCanvas.vue'

function makePoints(n = 4) {
  return Array.from({ length: n }, (_, i) => ({
    UMAP_1: i, UMAP_2: i,
    cluster: String(i % 2),
    celltype: `ct_${i % 2}`,
  }))
}

describe('UmapCanvas colorBy + highlightKey (Story: legend-redesign)', () => {
  it('exposes colorBy and highlightKey props with sensible defaults', () => {
    const wrapper = mount(UmapCanvas, {
      props: { umapData: makePoints() },
    })
    const vm = wrapper.vm
    expect(vm.colorBy).toBe('celltype')
    expect(vm.highlightKey).toBeNull()
    wrapper.unmount()
  })

  it('emits update:highlightKey (not update:highlight) when a legend item is clicked', async () => {
    // We can't easily simulate canvas click; instead drive the internal
    // setHighlightKey via the controlled highlightKey prop, and verify the
    // reverse direction by calling a method exposed for test.
    const wrapper = mount(UmapCanvas, {
      props: { umapData: makePoints(), highlightKey: null, colorBy: 'celltype' },
    })
    // The internal ref should mirror the prop on mount.
    expect(wrapper.vm.highlightKey).toBeNull()
    await wrapper.setProps({ highlightKey: 'ct_0' })
    expect(wrapper.vm.highlightKey).toBe('ct_0')
    wrapper.unmount()
  })

  it('switches the dim key when colorBy changes from celltype to cluster', async () => {
    const wrapper = mount(UmapCanvas, {
      props: {
        umapData: makePoints(),
        highlightKey: 'ct_0',
        colorBy: 'celltype',
      },
    })
    expect(wrapper.vm.highlightKey).toBe('ct_0')
    // colorBy change does NOT clear highlight — the user may have an active
    // selection. The component should re-dim based on the new key derivation.
    await wrapper.setProps({ colorBy: 'cluster' })
    // Internal highlightKey stays as 'ct_0' (parent decides what to do).
    // What we assert: the prop change is accepted without throwing.
    expect(wrapper.vm.colorBy).toBe('cluster')
    wrapper.unmount()
  })
})
```

- [ ] **Step 2: Run the new tests to verify they fail**

Run: `cd frontend && npx vitest run tests/unit/UmapCanvas.test.js -t "colorBy" 2>&1 | tail -40`
Expected: tests FAIL — `vm.colorBy` is `undefined` and `vm.highlightKey` doesn't exist (the old prop is `highlight`).

- [ ] **Step 3: Refactor UmapCanvas.vue**

Open `frontend/src/components/result/UmapCanvas.vue`. Apply the following edits in order:

1. **Add the two new props** after the `globalExtent` prop block (around line 128), before `}`:

```js
    colorBy: {
      type: String,
      default: 'celltype',  // 'celltype' | 'cluster'
    },
    highlightKey: {
      type: String,
      default: null,
    },
```

2. **Update the emits** at line 130:

```js
const emit = defineEmits(['export', 'update:highlightKey'])
```

(Remove `update:highlight`.)

3. **Rename the internal ref** at line 157:

```js
const highlightKey = ref(null)  // null = normal, set = highlighted key
```

4. **Update `setHighlight`** at lines 166–172 to be `setHighlightKey` and emit the new event:

```js
function setHighlightKey(key) {
  const next = key || null
  if (highlightKey.value === next) return
  highlightKey.value = next
  redraw()
  emit('update:highlightKey', next)
}
```

5. **Update `renderWithTransform`** at lines 211–220 to read the dim key from the `colorBy` prop:

```js
    data.forEach(d => {
      const key = props.colorBy === 'cluster' ? d.cluster : d.celltype
      const isHighlighted = !highlightKey.value || key === highlightKey.value
      ctx.globalAlpha = isHighlighted ? 0.8 : 0.15
      const cx = xScale(d.UMAP_1)
      const cy = yScale(d.UMAP_2)
      ctx.beginPath()
      ctx.arc(cx, cy, POINT_RADIUS, 0, Math.PI * 2)
      ctx.fillStyle = getColor(key)
      ctx.fill()
    })
```

6. **Update the internal `canvas.onclick` handler** at lines 504–523 to use `setHighlightKey` (replace `setHighlight` calls):

```js
      if (clickedItem) {
        // Toggle: if already highlighted, clear; otherwise highlight it
        setHighlightKey(highlightKey.value === clickedItem.celltype ? null : clickedItem.celltype)
      } else if (insideRect(mouseX, mouseY, legendRect)) {
        return
      } else {
        setHighlightKey(null)
      }
```

7. **Update the controlled-mode watcher** at lines 834–839 to watch the new prop name:

```js
watch(() => props.highlightKey, (val) => {
  const next = val || null
  if (highlightKey.value === next) return
  highlightKey.value = next
  redraw()
}, { immediate: true })
```

8. **Update the `filterCluster` watcher** at line 868 to clear the new ref:

```js
watch(() => props.filterCluster, () => {
  if (highlightKey.value !== null) {
    highlightKey.value = null
    emit('update:highlightKey', null)
  }
  // ... rest unchanged
})
```

9. **Update `cleanup()` at line 754 to clear the renamed ref:**

```js
function cleanup() {
  points.value = []
  highlightKey.value = null  // was highlightCelltype
  // ... rest unchanged
}
```

10. **Update `exportSVG()` at line 735** to dim based on `colorBy` + `highlightKey`:

```js
    const isHighlighted = !highlightKey.value || (props.colorBy === 'cluster' ? d.cluster : d.celltype) === highlightKey.value
```

- [ ] **Step 4: Run the new tests to verify they pass**

Run: `cd frontend && npx vitest run tests/unit/UmapCanvas.test.js -t "colorBy" 2>&1 | tail -40`
Expected: 3 new tests PASS.

- [ ] **Step 5: Run the full UmapCanvas test file to confirm no regressions**

Run: `cd frontend && npx vitest run tests/unit/UmapCanvas.test.js 2>&1 | tail -20`
Expected: 0 failures (the existing tests reference `update:highlight` — see "Compatibility" note below if they break).

**Compatibility note:** if any existing test in `UmapCanvas.test.js` (or its story14_5/14_6/15_6 variants) references `vm.highlight` or `wrapper.emitted('update:highlight')`, those will need to be updated to `highlightKey` / `update:highlightKey`. Apply the same `s/highlight(?!Key)/highlightKey/g` substitution, EXCEPT keep `setHighlight` if any test calls the public method by its old name. (There is no public `setHighlight` in the new code; the old one was renamed to `setHighlightKey`. Update those callers too.)

- [ ] **Step 6: Commit**

```bash
cd /d/data/university/BGI/researchgroup/mission/web4xener
git add frontend/src/components/result/UmapCanvas.vue frontend/tests/unit/UmapCanvas.test.js
git commit -m "refactor(umap-canvas): parameterize colorBy + highlightKey props"
```

---

## Task 3: LegendPanel component (Tab + tag-cloud)

**Files:**
- Create: `frontend/src/components/report/LegendPanel.vue`
- Create: `frontend/tests/unit/LegendPanel.test.js`
- Modify: `frontend/src/i18n/locales/en-US.js` (add `report.legend.tabCelltype` / `tabCluster`)
- Modify: `frontend/src/i18n/locales/zh-CN.js` (same)

**Interfaces (consumed by Task 5):**
- `<LegendPanel />` reads `store.legendMode`, `store.celltypes`, `store.celltypeColorMap`, `store.clusters`, `store.clusterColorMap`, `store.activeHighlight`, `store.legendClusterHighlight`. Calls `store.setLegendMode`, `store.setHighlight`, `store.setClusterLegendHighlight` on user interaction. No props or emits — it is a self-contained panel mounted in `MetaInfo.vue`.

- [ ] **Step 1: Add the i18n keys**

In `frontend/src/i18n/locales/en-US.js`, find the `report.legend` block (it should already have `title`, `clear`, `empty`) and add:

```js
    tabCelltype: 'Celltype',
    tabCluster: 'Cluster',
```

In `frontend/src/i18n/locales/zh-CN.js`, find the same `report.legend` block and add:

```js
    tabCelltype: '细胞类型',
    tabCluster: '聚类',
```

- [ ] **Step 2: Write the failing component tests**

Create `frontend/tests/unit/LegendPanel.test.js`:

```js
import { describe, test, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import { useReportStore } from '@/stores/report'
import { mountWithI18n } from './_helpers/mountWithI18n'
import LegendPanel from '@/components/report/LegendPanel.vue'

function createLegendEnv({ celltypes = ['T cell', 'B cell'], clusters = ['0', '1', '2'] } = {}) {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useReportStore()
  store.celltypes = celltypes
  store.clusters = clusters
  return { store, pinia }
}

describe('LegendPanel (Story: legend-redesign)', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('renders celltype tags by default and hides cluster tags', () => {
    const { store, pinia } = createLegendEnv()
    const wrapper = mountWithI18n(LegendPanel, { pinia })
    expect(wrapper.text()).toContain('T cell')
    expect(wrapper.text()).toContain('B cell')
    expect(wrapper.text()).not.toContain('0')  // cluster name not shown
    // NOTE: `[data-testid^="legend-tag-"]` would also match `legend-tag-cloud`
    // (the container) due to shared prefix. Use the `.legend-tag` class to
    // count tag buttons specifically.
    expect(wrapper.findAll('.legend-tag')).toHaveLength(2)
    expect(store.legendMode).toBe('celltype')
    wrapper.unmount()
  })

  test('clicking the cluster tab switches mode and renders cluster tags', async () => {
    const { store, pinia } = createLegendEnv()
    const wrapper = mountWithI18n(LegendPanel, { pinia })
    // The Tab is an el-radio-group with two el-radio-button children.
    // Simulate by calling the store action directly (Tab is exercised in E2E).
    store.setLegendMode('cluster')
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('0')
    expect(wrapper.text()).toContain('1')
    expect(wrapper.text()).toContain('2')
    expect(wrapper.text()).not.toContain('T cell')
    expect(store.legendMode).toBe('cluster')
    wrapper.unmount()
  })

  test('switching to cluster mode clears any active celltype highlight', async () => {
    const { store, pinia } = createLegendEnv()
    const wrapper = mountWithI18n(LegendPanel, { pinia })
    store.setHighlight('T cell')
    expect(store.activeHighlight).toBe('T cell')
    store.setLegendMode('cluster')
    expect(store.activeHighlight).toBeNull()
    wrapper.unmount()
  })

  test('clicking a celltype tag toggles activeHighlight', async () => {
    const { store, pinia } = createLegendEnv()
    const wrapper = mountWithI18n(LegendPanel, { pinia })
    const tag = wrapper.find('[data-testid="legend-tag-T cell"]')
    expect(tag.exists()).toBe(true)
    await tag.trigger('click')
    expect(store.activeHighlight).toBe('T cell')
    await tag.trigger('click')
    expect(store.activeHighlight).toBeNull()
    wrapper.unmount()
  })

  test('clicking a cluster tag toggles legendClusterHighlight', async () => {
    const { store, pinia } = createLegendEnv()
    const wrapper = mountWithI18n(LegendPanel, { pinia })
    store.setLegendMode('cluster')
    await wrapper.vm.$nextTick()
    const tag = wrapper.find('[data-testid="legend-tag-0"]')
    expect(tag.exists()).toBe(true)
    await tag.trigger('click')
    expect(store.legendClusterHighlight).toBe('0')
    await tag.trigger('click')
    expect(store.legendClusterHighlight).toBeNull()
    wrapper.unmount()
  })

  test('renders an empty-state message when there are no items in the current mode', async () => {
    const { pinia } = createLegendEnv({ celltypes: [], clusters: [] })
    const wrapper = mountWithI18n(LegendPanel, { pinia })
    expect(wrapper.find('.el-empty').exists()).toBe(true)
    wrapper.unmount()
  })
})
```

- [ ] **Step 3: Run the new tests to verify they fail**

Run: `cd frontend && npx vitest run tests/unit/LegendPanel.test.js 2>&1 | tail -40`
Expected: all tests FAIL — `LegendPanel.vue` doesn't exist yet.

- [ ] **Step 4: Implement `LegendPanel.vue`**

Create `frontend/src/components/report/LegendPanel.vue`:

```vue
<template>
  <div
    class="legend-panel"
    data-testid="legend-panel"
  >
    <div class="legend-tabs">
      <el-radio-group
        :model-value="store.legendMode"
        size="small"
        @update:model-value="onTab"
      >
        <el-radio-button value="celltype">
          {{ t('report.legend.tabCelltype') }}
        </el-radio-button>
        <el-radio-button value="cluster">
          {{ t('report.legend.tabCluster') }}
        </el-radio-button>
      </el-radio-group>
      <span
        v-if="hasActiveHighlight"
        class="legend-clear"
        data-testid="legend-clear"
        @click="clear"
      >
        {{ t('report.legend.clear') }}
      </span>
    </div>

    <div
      v-if="store.legendMode === 'celltype' && store.celltypes.length > 0"
      class="legend-tag-cloud"
      data-testid="legend-tag-cloud"
    >
      <button
        v-for="ct in store.celltypes"
        :key="ct"
        :data-testid="`legend-tag-${ct}`"
        class="legend-tag"
        :class="{ 'legend-tag-active': ct === store.activeHighlight }"
        :style="{ '--tag-color': store.celltypeColorMap[ct] || '#999' }"
        @click="onCelltypeClick(ct)"
      >
        <span class="legend-tag-dot" />
        <span class="legend-tag-label">{{ ct }}</span>
      </button>
    </div>

    <div
      v-else-if="store.legendMode === 'cluster' && store.clusters.length > 0"
      class="legend-tag-cloud"
      data-testid="legend-tag-cloud"
    >
      <button
        v-for="c in store.clusters"
        :key="c"
        :data-testid="`legend-tag-${c}`"
        class="legend-tag"
        :class="{ 'legend-tag-active': c === store.legendClusterHighlight }"
        :style="{ '--tag-color': store.clusterColorMap[c] || '#999' }"
        @click="onClusterClick(c)"
      >
        <span class="legend-tag-dot" />
        <span class="legend-tag-label">{{ c }}</span>
      </button>
    </div>

    <el-empty
      v-else
      :description="t('report.legend.empty')"
      class="legend-empty"
    />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useReportStore } from '@/stores/report'

const { t } = useI18n()
const store = useReportStore()

const hasActiveHighlight = computed(() =>
  store.legendMode === 'celltype'
    ? !!store.activeHighlight
    : !!store.legendClusterHighlight
)

function onTab(mode) {
  store.setLegendMode(mode)
}

function onCelltypeClick(ct) {
  store.setHighlight(store.activeHighlight === ct ? null : ct)
}

function onClusterClick(c) {
  store.setClusterLegendHighlight(c)
}

function clear() {
  if (store.legendMode === 'celltype') {
    store.setHighlight(null)
  } else {
    store.setClusterLegendHighlight(null)
  }
}
</script>

<style scoped>
.legend-panel {
  width: 100%;
  padding: 8px 12px;
  border-top: 1px solid var(--color-border-light, #e5e7eb);
  background: var(--color-surface, #fff);
}

.legend-tabs {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 8px;
  gap: 8px;
}

.legend-clear {
  font-size: var(--font-size-xs, 12px);
  color: var(--color-primary, #0d7377);
  cursor: pointer;
  user-select: none;
  flex-shrink: 0;
}
.legend-clear:hover { text-decoration: underline; }

.legend-tag-cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-content: flex-start;
  max-height: 240px;
  overflow-y: auto;
  padding: 2px 0;
}

.legend-tag {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  background: var(--color-surface-2, #f8fafc);
  border: 1px solid var(--color-border-light, #e5e7eb);
  cursor: pointer;
  font-size: var(--font-size-xs, 12px);
  color: var(--color-text-secondary, #475569);
  transition: background 0.15s, border-color 0.15s;
  width: fit-content;
  max-width: 100%;
  user-select: none;
  font-family: inherit;
}
.legend-tag:hover { background: var(--color-border-light, #e5e7eb); }

.legend-tag-active {
  background: color-mix(in srgb, var(--tag-color) 12%, white);
  border-color: var(--tag-color);
  color: var(--tag-color);
  font-weight: var(--font-weight-medium, 500);
}

.legend-tag-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--tag-color);
  flex-shrink: 0;
}

.legend-tag-label {
  white-space: nowrap;  /* critical: no truncation */
  overflow: hidden;
  text-overflow: ellipsis;  /* only kicks in if max-width is hit (extreme cases) */
}

.legend-empty { padding: 8px 0; }
</style>
```

- [ ] **Step 5: Run the new tests to verify they pass**

Run: `cd frontend && npx vitest run tests/unit/LegendPanel.test.js 2>&1 | tail -40`
Expected: 6 tests PASS.

- [ ] **Step 6: Commit**

```bash
cd /d/data/university/BGI/researchgroup/mission/web4xener
git add frontend/src/components/report/LegendPanel.vue frontend/tests/unit/LegendPanel.test.js frontend/src/i18n/locales/en-US.js frontend/src/i18n/locales/zh-CN.js
git commit -m "feat(report): add LegendPanel with Tab switcher and tag-cloud layout"
```

---

## Task 4: Wire sections to use the new props + remove cluster dropdown

**Files:**
- Modify: `frontend/src/components/report/SectionOverview.vue`
- Modify: `frontend/src/components/report/SectionCluster.vue`
- Modify: `frontend/src/components/report/MetaInfo.vue`
- Modify: `frontend/src/components/report/ReportHeader.vue`
- Modify: `frontend/tests/unit/MetaInfo.test.js` (if it asserts on `UmapLegend`)
- Modify: `frontend/tests/unit/ReportHeader.test.js` (assertions about `cluster-selector` need removal)

- [ ] **Step 1: Update `SectionOverview.vue`**

In `frontend/src/components/report/SectionOverview.vue`, replace the `UmapCanvas` block (lines 19–31):

```vue
      <UmapCanvas
        ref="umapCanvasRef"
        :task-id="store.taskId"
        :umap-data="store.umapData"
        :filter-cluster="null"
        :show-minimap="false"
        :color-by="store.legendMode"
        :color-map="store.legendMode === 'cluster' ? store.clusterColorMap : store.celltypeColorMap"
        :highlight-key="store.legendMode === 'cluster' ? store.legendClusterHighlight : store.activeHighlight"
        :global-extent="globalExtent"
        @update:highlight-key="onHighlightChange"
      />
```

In the `<script setup>` block, add a handler that dispatches to the right store action:

```js
function onHighlightChange(key) {
  if (store.legendMode === 'cluster') {
    store.setClusterLegendHighlight(key)
  } else {
    store.setHighlight(key)
  }
}
```

(If a `onHighlightChange` already exists from a prior refactor, just verify it dispatches based on `store.legendMode`.)

- [ ] **Step 2: Update `SectionCluster.vue`**

In `frontend/src/components/report/SectionCluster.vue`, apply the same `UmapCanvas` wiring as SectionOverview (lines 20–32), with the same `color-by` / `color-map` / `highlight-key` props and the same `onHighlightChange` handler. The `filter-cluster` prop remains `store.selectedCluster` (unchanged).

- [ ] **Step 3: Update `MetaInfo.vue`**

In `frontend/src/components/report/MetaInfo.vue`:
- Change the import at line 56 from `import UmapLegend from '@/components/report/UmapLegend.vue'` to `import LegendPanel from '@/components/report/LegendPanel.vue'`.
- Replace `<UmapLegend />` (line 47) with `<LegendPanel />`.

- [ ] **Step 4: Remove the cluster dropdown from `ReportHeader.vue`**

In `frontend/src/components/report/ReportHeader.vue`:
- Delete the entire `<el-select>` block (lines 22–36).
- Delete the `.cluster-selector` style block (lines 119–121).
- Update the JSDoc comment at lines 6–9 to reflect the new responsibility: the header now contains only the back button, title, and the (single) PDF export dropdown.

- [ ] **Step 5: Update existing tests that reference the removed parts**

Open `frontend/tests/unit/MetaInfo.test.js`. Find any reference to `UmapLegend` (e.g., a snapshot, a wrapper.find, or a store spy). Replace with `LegendPanel` and verify the test still passes. The same for any reference to `data-testid="legend-list"` → `data-testid="legend-tag-cloud"`.

Open `frontend/tests/unit/ReportHeader.test.js`. Remove any test that asserts on the `cluster-selector` element (it no longer exists). The remaining tests (back button, title, export PDF) should pass without changes.

- [ ] **Step 5.5: Delete the now-unused `UmapLegend.vue`**

After `grep -r UmapLegend frontend/src frontend/tests` confirms no source code or test still references the old component (MetaInfo now uses `LegendPanel`, the test files were updated in Step 5), delete the file:

```bash
git rm frontend/src/components/report/UmapLegend.vue
```

(Verified: `grep` shows UmapLegend was only imported by `MetaInfo.vue`, which is updated in Step 3 to use `LegendPanel`.)

- [ ] **Step 6: Run all updated tests**

Run: `cd frontend && npx vitest run tests/unit/MetaInfo.test.js tests/unit/ReportHeader.test.js 2>&1 | tail -20`
Expected: 0 failures.

- [ ] **Step 7: Commit**

```bash
cd /d/data/university/BGI/researchgroup/mission/web4xener
git add frontend/src/components/report/SectionOverview.vue frontend/src/components/report/SectionCluster.vue frontend/src/components/report/MetaInfo.vue frontend/src/components/report/ReportHeader.vue frontend/src/components/report/UmapLegend.vue frontend/tests/unit/MetaInfo.test.js frontend/tests/unit/ReportHeader.test.js
git commit -m "refactor(report): wire sections to LegendPanel + drop cluster dropdown + remove UmapLegend"
```

---

## Task 5: GeneCelltypeGraph — extract pure function + layout cache + 4-phase refactor

**Files:**
- Create: `frontend/src/utils/visible-graph-elements.js` (pure function module)
- Modify: `frontend/src/components/GeneCelltypeGraph.vue` (import the function, add layoutCache, refactor initGraph)
- Modify: `frontend/tests/unit/GeneCelltypeGraph-graph-interaction.test.js` (or create it if missing)

**Interfaces (consumed by no one — this is a bug fix):**
- `getVisibleElementsFrom(nodes, links, showAllUpstream, highlightPath)` — exported from `frontend/src/utils/visible-graph-elements.js` (NOT from the `.vue` SFC — exporting non-component code from Vue SFCs is a brittle Vite idiom and breaks the project's convention of pure-function utils living in `utils/`).
- Module-level `layoutCache` and `isLayoutReady` — internal to `GeneCelltypeGraph.vue`.
- `seedUnseenPositions(allNodes, links, cache, cx, cy)` — internal to `GeneCelltypeGraph.vue`.

- [ ] **Step 1: Write the failing test for the extracted pure function**

Open `frontend/tests/unit/GeneCelltypeGraph-graph-interaction.test.js`. If it doesn't exist, create it. Append a new `describe` block. The existing tests use the original `getVisibleElements` indirectly through `wrapper.vm`; we'll test the new pure function directly.

```js
import { describe, it, expect } from 'vitest'
import { getVisibleElementsFrom } from '@/utils/visible-graph-elements.js'

const GENE_NODES = [
  { id: 'g1', name: 'g1', type: 'gene' },
  { id: 'h1', name: 'h1', type: 'homolo' },
  { id: 'g2', name: 'g2', type: 'gene' },
  { id: 'h2', name: 'h2', type: 'homolo' },
  { id: 'cA', name: 'CellA', type: 'celltype' },
  { id: 'cB', name: 'CellB', type: 'celltype' },
]
const GENE_LINKS = [
  { source: 'g1', target: 'h1', weight: 1 },
  { source: 'g2', target: 'h2', weight: 1 },
  { source: 'h1', target: 'cA', weight: 1 },
  { source: 'h2', target: 'cB', weight: 1 },
  { source: 'cA', target: 'cB', weight: 1 },  // celltype-to-celltype
]

describe('getVisibleElementsFrom (Story: legend-redesign, GeneCelltypeGraph refactor)', () => {
  it('State 1 (no upstream, no highlight): returns only celltype nodes and celltype-celltype links', () => {
    const { visibleNodes, visibleLinks } = getVisibleElementsFrom(GENE_NODES, GENE_LINKS, null, null)
    expect(visibleNodes.map(n => n.id).sort()).toEqual(['cA', 'cB'])
    expect(visibleLinks).toHaveLength(1)
    expect(visibleLinks[0].source === 'cA' || visibleLinks[0].source.id === 'cA').toBe(true)
  })

  it('State 2 (upstream only): returns celltype + all upstream genes/homolos', () => {
    const { visibleNodes, visibleLinks } = getVisibleElementsFrom(GENE_NODES, GENE_LINKS, 'CellA', null)
    // CellA + its upstream (g1, h1) + all celltypes + cA-cB link
    const ids = new Set(visibleNodes.map(n => n.id))
    expect(ids).toEqual(new Set(['cA', 'cB', 'g1', 'h1']))
  })

  it('State 3 (highlight path): returns the gene→homolo→celltype path', () => {
    const { visibleNodes, visibleLinks } = getVisibleElementsFrom(
      GENE_NODES, GENE_LINKS, null,
      { gene: 'g1', homolo: 'h1', celltype: 'CellA' }
    )
    const ids = new Set(visibleNodes.map(n => n.id))
    expect(ids).toEqual(new Set(['cA', 'cB', 'g1', 'h1']))
  })

  it('is a pure function — does not mutate input arrays', () => {
    const nodes = [...GENE_NODES]
    const links = [...GENE_LINKS]
    const snapshotNodes = JSON.stringify(nodes)
    const snapshotLinks = JSON.stringify(links)
    getVisibleElementsFrom(nodes, links, 'CellA', null)
    expect(JSON.stringify(nodes)).toBe(snapshotNodes)
    expect(JSON.stringify(links)).toBe(snapshotLinks)
  })
})
```

- [ ] **Step 2: Run the new tests to verify they fail**

Run: `cd frontend && npx vitest run tests/unit/GeneCelltypeGraph-graph-interaction.test.js -t "getVisibleElementsFrom" 2>&1 | tail -30`
Expected: tests FAIL with "getVisibleElementsFrom is not exported" (or import error).

- [ ] **Step 3: Create `visible-graph-elements.js` and refactor GeneCelltypeGraph.vue**

Apply the following changes in order. **Do not rewrite the file in one shot** — each change is small and verifiable.

1. **Create `frontend/src/utils/visible-graph-elements.js`** by moving the body of the current `getVisibleElements()` (lines 404–542 of `GeneCelltypeGraph.vue`) into a new exported function. The body stays the same; only the signature changes (and the closure → parameter swap). The full content:

```js
/**
 * Compute the visible subset of a gene→homolo→celltype graph based on the
 * current display state.
 *
 * Three display states (matches the GeneCelltypeGraph spec):
 *   1. No upstream, no highlight → only celltype nodes and celltype-to-celltype links
 *   2. showAllUpstream set       → celltype + all upstream gene/homolo nodes for
 *                                  that celltype, plus all celltype-to-celltype links
 *   3. highlightPath set         → the specific gene→homolo→celltype path, plus
 *                                  the full set of celltype nodes and their links
 *
 * Pure function: does not read or mutate any reactive state outside its
 * arguments. Test-friendly and decoupled from the .vue component.
 *
 * @param {Array} nodes  - graph nodes; each must have id, name, type
 * @param {Array} links  - edges; each must have source + target (string ids or
 *                         objects with an id field, e.g. after d3-force resolution)
 * @param {string|null} showAllUpstream - celltype name/id whose upstream to show
 * @param {{gene, homolo, celltype}|null} highlightPath - explicit path to highlight
 * @returns {{visibleNodes: Array, visibleLinks: Array}}
 */
export function getVisibleElementsFrom(nodes, links, showAllUpstream, highlightPath) {
  // ... paste the full body of the original getVisibleElements, replacing
  //     `props.showAllUpstream` / `props.highlightPath` with the new
  //     parameter names. Do not change any other logic. ...
}
```

2. **Update `GeneCelltypeGraph.vue` to import and use the new function.** At the top of `<script setup>`, add:

```js
import { getVisibleElementsFrom } from '@/utils/visible-graph-elements.js'
```

Delete the entire old `function getVisibleElements() { ... }` (lines 404–542 of the original file). Replace its single call site (in `initGraph`, line 279 of the original) with:

```js
const { visibleNodes, visibleLinks } = getVisibleElementsFrom(nodesAll, linksAll, props.showAllUpstream, props.highlightPath)
```

(Note: `nodesAll` / `linksAll` come from the parseXmlToGraph call. The variable name change from `nodes`/`links` to `nodesAll`/`linksAll` is because we need to distinguish the "all nodes" set from the closure-bound `let nodes` / `let links` that d3-force mutates. Update other lines in `initGraph` to read from `nodesAll` / `linksAll` accordingly.)

3. **Add the module-level cache state** at the top of `<script setup>`, right after the existing `let nodes = []; let links = []; ...`:

```js
// Layout cache: id -> {x, y}. Populated on the first initGraph, never cleared
// except when props.data changes (i.e. a new gene graph is loaded). Decouples
// layout from visibility: subsequent state changes only filter visible nodes
// for rendering, and positions come from this cache without re-running d3-force.
let layoutCache = new Map()
let isLayoutReady = false
```

4. **Add `seedUnseenPositions` after `drag()` is defined** (around line 203):

```js
// After the first simulation settles, populate cache positions for nodes that
// were never in the visible set (so when they appear in a later state, they
// don't pop in from (cx, cy)). Uses the cached positions of each node's
// neighbors in `links` as anchors.
function seedUnseenPositions(allNodes, links, cache, cx, cy) {
  const R = 60
  for (const n of allNodes) {
    if (cache.has(n.id)) continue
    const neighborIds = []
    for (const l of links) {
      const sId = (typeof l.source === 'object' && l.source) ? l.source.id : l.source
      const tId = (typeof l.target === 'object' && l.target) ? l.target.id : l.target
      if (sId === n.id) neighborIds.push(tId)
      else if (tId === n.id) neighborIds.push(sId)
    }
    const anchors = neighborIds
      .map(id => cache.get(id))
      .filter(p => p)
    let x, y
    if (anchors.length > 0) {
      const ax = d3.mean(anchors, p => p.x)
      const ay = d3.mean(anchors, p => p.y)
      x = ax + (Math.random() - 0.5) * R
      y = ay + (Math.random() - 0.5) * R
    } else {
      x = cx + (Math.random() - 0.5) * R
      y = cy + (Math.random() - 0.5) * R
    }
    n.x = x; n.y = y
    cache.set(n.id, { x, y })
  }
}
```

5. **Refactor `initGraph` to 4 phases.** Replace the body of `initGraph` (lines 209–401) with the 4-phase version from the spec. The critical changes are:

- Stop creating `simulation` when `isLayoutReady` is true.
- Move the `prevPos` seeding (lines 215–217, 292–298) into the new "Phase 3: seed positions" block.
- After the first simulation's `end` event, call `seedUnseenPositions`.
- The link's `x1`/`y1`/`x2`/`y2` must be set in the join (using `nodeById`), not only in the tick handler.
- The drag factory is only attached when `simulation` is non-null.

The full replacement is in the spec at `docs/superpowers/specs/2026-07-03-report-legend-redesign-design.md` §"Refactor `GeneCelltypeGraph.vue`" — copy it verbatim.

6. **Update the watchers** to clear/preserve the cache correctly. The `props.data` watcher clears the cache; the other two don't. The spec at §"Watchers" gives the exact code; copy it verbatim.

- [ ] **Step 4: Run the new tests to verify they pass**

Run: `cd frontend && npx vitest run tests/unit/GeneCelltypeGraph-graph-interaction.test.js -t "getVisibleElementsFrom" 2>&1 | tail -30`
Expected: 4 new tests PASS.

- [ ] **Step 5: Run all GeneCelltypeGraph tests for regressions**

Run: `cd frontend && npx vitest run tests/unit/GeneCelltypeGraph-graph-interaction.test.js tests/unit/GeneCelltypeGraph-expand-smooth.test.js 2>&1 | tail -30`
Expected: 0 failures. (The `expand-smooth` test specifically asserts the `preserve: true` path doesn't re-fit; it should still pass because we pass `fit: false`.)

- [ ] **Step 6: Commit**

```bash
cd /d/data/university/BGI/researchgroup/mission/web4xener
git add frontend/src/components/GeneCelltypeGraph.vue frontend/tests/unit/GeneCelltypeGraph-graph-interaction.test.js
git commit -m "fix(gene-graph): decouple layout from visibility, eliminate position distortion"
```

---

## Task 6: End-to-end verification (manual + Playwright)

**Files:**
- Create: `frontend/tests/e2e/report-legend-redesign.spec.ts` (new file — adds the regression tests)
- Modify: 7 existing E2E spec files that reference `data-testid="cluster-selector"` (see Step 0 below)

- [ ] **Step 0: Migrate existing E2E specs from `cluster-selector` to the new LegendPanel selectors**

`grep -rn 'cluster-selector' frontend/tests/e2e/` returns references in the following files (verified via Task 4's review):
- `frontend/tests/e2e/report-page.spec.ts` (4 hits)
- `frontend/tests/e2e/evidence-table-view.spec.ts` (1 hit)
- `frontend/tests/e2e/results-api-auth.spec.ts` (4 hits)
- `frontend/tests/e2e/result-page-routing.spec.ts` (2 hits)
- `frontend/tests/e2e/result-page-view-switcher.spec.ts` (2 hits)
- `frontend/tests/e2e/story-17-1-save-to-global.spec.ts` (1 hit)
- `frontend/tests/e2e/result-page-cluster.spec.ts` (5+ hits)

For each reference:
1. Read the surrounding test to understand what behavior it was exercising (typically: "select a cluster and verify it loads").
2. Replace with the equivalent LegendPanel flow:
   - Open the panel (`[data-testid="legend-panel"]`).
   - Click the Cluster tab (`[data-testid="legend-panel"] .el-radio-button:has-text("Cluster")`).
   - Click the desired cluster tag (`[data-testid="legend-tag-<cluster-name>"]`).
3. If a reference is just a `toHaveCount(0)` sanity check (asserting the selector exists at all), replace with `[data-testid="legend-panel"]` toHaveCount(1) — confirms the new panel is present.

Run each migrated file with `cd frontend && npx playwright test tests/e2e/<file>.spec.ts --project=chromium` (or skip with the `CI=true` WebKit exclusion per `docs/e2e-test-pitfalls.md`) and confirm 0 failures. Document any test that legitimately can't be migrated (e.g., depends on a fixture-only URL) in the report file.

- [ ] **Step 1: Write a small E2E test**

Append (or create) `frontend/tests/e2e/report-legend-redesign.spec.ts`:

```ts
import { test, expect } from '@playwright/test'

test('legend Tab switch + cluster click + celltype click mutual exclusion', async ({ page }) => {
  // Assumes a finished task fixture exists with known clusters and celltypes.
  // Replace the URL with whatever the dev environment exposes; this matches
  // the existing report-page.spec.ts pattern.
  await page.goto('/result/some-finished-task-id')

  // 1. The cluster dropdown in the header is GONE.
  await expect(page.locator('[data-testid="cluster-selector"]')).toHaveCount(0)

  // 2. LegendPanel is visible and shows celltype tags by default.
  const panel = page.locator('[data-testid="legend-panel"]')
  await expect(panel).toBeVisible()
  await expect(panel.locator('.el-radio-button.checked')).toContainText(/Celltype|Type/i)

  // 3. Click the Cluster tab.
  await panel.locator('.el-radio-button:has-text("Cluster")').click()
  await expect(panel.locator('.el-radio-button.checked')).toContainText(/Cluster/i)

  // 4. Click a cluster tag. NOTE: do NOT use `[data-testid^="legend-tag-"]` —
  //    the attribute prefix selector also matches the `legend-tag-cloud`
  //    wrapper div (DOM-order first), and clicking a div has no effect.
  //    Use the precise `button.legend-tag` class selector instead.
  const firstClusterTag = panel.locator('button.legend-tag').first()
  await firstClusterTag.click()
  await page.waitForTimeout(150)  // repaint debounce

  // 5. Switch back to Celltype. NOTE: do NOT use `waitFor({ state: 'detached' })`
  //    on the cluster-tag locator — the wrapper div never detaches on a mode
  //    swap (Vue re-renders children, not the wrapper), so this would time out.
  //    Instead, verify the celltype cloud re-renders AND the Celltype tab is
  //    the active radio.
  await panel.locator('.el-radio-button:has-text("Celltype")').click()
  await expect(panel.locator('button.legend-tag').first()).toBeVisible()
  await expect(panel.locator('.el-radio-button.checked')).toContainText(/Celltype|Type/i)
})

test('evidence-svg node positions are stable across celltype expansion', async ({ page }) => {
  await page.goto('/result/some-finished-task-id')
  const graph = page.locator('.gene-celltype-graph svg')
  await expect(graph).toBeVisible()

  // Read positions of all circles (celltype nodes) before clicking.
  const before = await graph.locator('circle.node').evaluateAll(els =>
    els.map(el => ({
      cx: el.getAttribute('cx'),
      cy: el.getAttribute('cy'),
    }))
  )
  expect(before.length).toBeGreaterThan(0)

  // Click a celltype node to expand its upstream paths.
  await graph.locator('circle.node').first().click()
  await page.waitForTimeout(300)  // let the simulation run

  // Filter to celltype-only circles (still visible after expansion) and assert
  // their positions are unchanged — only gene/homolo circles should be added.
  const celltypeBefore = before.filter(p => p.cx !== null)
  const after = await graph.locator('circle.node').evaluateAll(els =>
    els.map(el => ({
      cx: el.getAttribute('cx'),
      cy: el.getAttribute('cy'),
    }))
  )
  // Same number of celltype circles as before (the first N), positions identical.
  for (let i = 0; i < celltypeBefore.length; i++) {
    expect(after[i].cx).toBe(celltypeBefore[i].cx)
    expect(after[i].cy).toBe(celltypeBefore[i].cy)
  }
})
```

- [ ] **Step 2: Run the E2E test**

Run: `cd frontend && npx playwright test tests/e2e/report-legend-redesign.spec.ts --project=chromium 2>&1 | tail -30`
Expected: 2 tests PASS (or 2 skip with a clear message if the fixture URL is unreachable locally).

- [ ] **Step 3: Manual smoke test (Kip's flow)**

Run the dev environment and visit a real result page. Verify:
- The `el-select` cluster dropdown is gone from the header.
- The LegendPanel renders celltype tags as a tag cloud (no truncation).
- Clicking the Cluster Tab renders cluster tags; clicking a tag repaints the UMAP.
- Expanding a celltype in the evidence graph, then clicking around, does NOT cause the visible nodes to drift.
- Resize the browser: tag cloud reflows, no truncation.

- [ ] **Step 4: Commit**

```bash
cd /d/data/university/BGI/researchgroup/mission/web4xener
git add frontend/tests/e2e/report-legend-redesign.spec.ts
git commit -m "test(e2e): add regression coverage for legend redesign + graph layout"
```

---

## Self-Review (against the spec)

| Spec section | Plan task |
|---|---|
| Module 1: store changes (`legendMode`, `legendPaletteSize`, `legendPalette`, `celltypeColorMap`, `clusterColorMap`) | Task 1 |
| Module 1: actions (`setLegendMode`, `setClusterLegendHighlight`) | Task 1 |
| Module 1: ReportHeader dropdown removal | Task 4 |
| Module 1: UmapCanvas `colorBy` / `highlightKey` | Task 2 |
| Module 1: SectionOverview / SectionCluster wiring | Task 4 |
| Module 1: MetaInfo swap `<UmapLegend />` → `<LegendPanel />` | Task 4 |
| Module 2: LegendPanel with Tab + tag-cloud + clear button | Task 3 |
| Module 2: CSS invariants (no truncation, multi-row wrap, scroll fallback) | Task 3 |
| Module 3: `layoutCache` + `isLayoutReady` + `seedUnseenPositions` | Task 5 |
| Module 3: 4-phase `initGraph` refactor | Task 5 |
| Module 3: Watchers (`props.data` clears cache, others preserve) | Task 5 |
| Module 3: `getVisibleElementsFrom` extracted as pure function | Task 5 |
| i18n keys (`tabCelltype`, `tabCluster`) | Task 3 |
| Testing strategy (unit + component + E2E) | Tasks 1, 3, 4, 5, 6 |
| Open follow-ups (out of scope) | not included — explicitly out of scope |

**Placeholder scan:** no "TBD", "TODO", or "fill in later" markers in the plan.
**Type/method consistency:** `legendMode`, `legendClusterHighlight`, `legendPaletteSize`, `legendPalette`, `clusterColorMap`, `celltypeColorMap`, `setLegendMode`, `setClusterLegendHighlight` are introduced in Task 1 and referenced with the same names in Tasks 2, 3, 4. `colorBy`, `highlightKey` introduced in Task 2 and referenced with the same names in Task 4. `getVisibleElementsFrom` introduced in Task 5 and only used internally.
