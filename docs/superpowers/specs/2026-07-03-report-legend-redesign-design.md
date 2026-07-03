# ReportPage Legend Redesign — Design Spec

**Date:** 2026-07-03
**Status:** Draft
**Scope:** frontend (Vue 3 SPA), three coordinated UI changes on `ReportPage`:
1. Cluster legend with tab-based switcher (replaces the `ReportHeader` cluster dropdown)
2. Tag-cloud layout for the unified legend panel
3. Evidence-svg layout/visibility decoupling (fixes node-position distortion)

## Goals & Non-Goals

**Goals**
- Give users a parallel way to activate `cluster` highlighting on the Overview UMAP, by clicking a legend card — eliminating the `ReportHeader` dropdown as the only cluster-selector affordance.
- Make celltype/cluster legends mutually exclusive (single-select): at any moment, the Overview UMAP is colored & dimmed by **either** celltype **or** cluster, not both.
- Render all legend items as discrete "tag cloud" cards (no truncation, auto-wrap on overflow) so users can see every celltype/cluster without scroll unless the list is large.
- Fix the evidence-svg (`GeneCelltypeGraph`) bug where clicking a celltype node re-runs the d3-force simulation on a small visible subset, scattering previously-unseen nodes from `(cx, cy)` and distorting positions.

**Non-goals (out of scope for this story)**
- SubclusterPage legend behavior (the `SectionSubcluster` candidate picker is unchanged).
- Backend API changes (no new endpoints).
- Changing which points the Overview/Cluster/Subcluster UMAP canvases show (per-canvas `filterCluster` prop is unchanged).
- Color-blind / accessibility audit beyond existing `el-radio-group` + button semantics (a separate epic can address contrast for specific palettes).

## Background — Current State

Read by the explorer agent, July 2026:

- `frontend/src/stores/report.js` is the single Pinia store (allowed by Epic 18/UX-DR1). State highlights: `activeHighlight` (celltype, string|null), `selectedCluster` (cluster, string|null), `clusters`, `celltypes`, `umapData`. `celltypeColorMap` is a `computed` using `d3.schemeCategory10`. `selectCluster()` mutates `selectedCluster`; the `watch(selectedCluster)` re-fetches UMAP + weights.
- `frontend/src/components/report/UmapLegend.vue` is mounted in `MetaInfo.vue` (Overview section, right column). It renders a flat `<ul>` of `legend-item` spans, with `flex-wrap` and `max-height: 120px; overflow-y: auto`. Celltype names > ~110px get `text-overflow: ellipsis`.
- `frontend/src/components/result/UmapCanvas.vue` has its own internal canvas-drawn legend (lines 229–298) but every `ReportPage` section passes `show-legend="false"` to disable it, delegating to the DOM `UmapLegend`.
- `frontend/src/components/report/ReportHeader.vue` renders an `el-select` cluster dropdown at lines 22–36.
- `frontend/src/components/GeneCelltypeGraph.vue` runs `d3.forceSimulation(visibleNodes)` on every state change (lines 300–325). When new nodes appear in a state transition, they have no `prevPos` and get seeded at `(cx, cy)`, then the simulation scatters them — this is the bug being fixed.

## Design

### Module 1 — Tab switcher + cluster legend (replaces cluster dropdown)

#### Store changes (`stores/report.js`)

Add a `legendMode` state and a sized categorical palette:

```js
const legendMode = ref('celltype')  // 'celltype' | 'cluster'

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

Note: `celltypeColorMap` and `clusterColorMap` both draw from the same `legendPalette`, but because legends are mutually exclusive (see below), no two visible items share an index in normal use. The `% legendPalette.value.length` is defensive against an off-by-one.

Add actions:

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

const legendClusterHighlight = ref(null)  // user's explicit click on cluster legend

function setClusterLegendHighlight(cluster) {
  // Toggle: clicking the active cluster clears the highlight; clicking a
  // different cluster switches to it.
  if (legendClusterHighlight.value === cluster) {
    legendClusterHighlight.value = null
    return
  }
  legendClusterHighlight.value = cluster
  // Also drive the store's selectedCluster so the existing watch on
  // selectedCluster re-fetches UMAP+weights, and the cluster-filtered UMAP
  // in SectionCluster repaints to the new cluster.
  selectCluster(cluster)
}
```

The `activeHighlight` (celltype) and `legendClusterHighlight` (cluster) are the two highlight slots, exactly one of which is non-null at a time (the other is cleared by `setLegendMode`).

#### `ReportHeader.vue`

Delete the `el-select` block at lines 22–36 and the `.cluster-selector` style at line 119–121. The header now contains only the back button, title, and the "Export" dropdown.

#### New `LegendPanel.vue`

```vue
<template>
  <div class="legend-panel" data-testid="legend-panel">
    <div class="legend-tabs">
      <el-radio-group :model-value="mode" size="small" @update:model-value="onTab">
        <el-radio-button value="celltype">
          {{ t('report.legend.tabCelltype') }}
        </el-radio-button>
        <el-radio-button value="cluster">
          {{ t('report.legend.tabCluster') }}
        </el-radio-button>
      </el-radio-group>
      <span v-if="hasActiveHighlight" class="legend-clear" @click="clear">
        {{ t('report.legend.clear') }}
      </span>
    </div>
    <div v-if="mode === 'celltype'" class="legend-tag-cloud" data-testid="legend-tag-cloud">
      <button
        v-for="ct in celltypes"
        :key="ct"
        class="legend-tag"
        :class="{ 'legend-tag-active': ct === activeCelltype }"
        :style="{ '--tag-color': celltypeColorMap[ct] || '#999' }"
        @click="onCelltypeClick(ct)"
      >
        <span class="legend-tag-dot" />
        <span class="legend-tag-label">{{ ct }}</span>
      </button>
    </div>
    <div v-else class="legend-tag-cloud" data-testid="legend-tag-cloud">
      <button
        v-for="c in clusters"
        :key="c"
        class="legend-tag"
        :class="{ 'legend-tag-active': c === activeCluster }"
        :style="{ '--tag-color': clusterColorMap[c] || '#999' }"
        @click="onClusterClick(c)"
      >
        <span class="legend-tag-dot" />
        <span class="legend-tag-label">{{ c }}</span>
      </button>
    </div>
    <el-empty
      v-if="isEmpty"
      :description="t('report.legend.empty')"
      class="legend-empty"
    />
  </div>
</template>
```

`onTab` calls `store.setLegendMode(value)`. `onCelltypeClick` toggles via `store.setHighlight`. `onClusterClick` calls `store.setClusterLegendHighlight`. The "Clear" link calls whichever clear is appropriate for the current mode.

#### `UmapCanvas.vue` (celltype-color-dim, parameterized)

Add two props:

```js
colorBy: {
  type: String,
  default: 'celltype'  // 'celltype' | 'cluster'
},
highlightKey: {
  type: String,
  default: null
}
```

Replace `highlightCelltype` ref with a generic `highlightKey` ref. The dim/no-dim logic in `renderWithTransform` (lines 211–220) becomes:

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

`getColor(key)` (line 159) is updated to read from the prop `colorMap` for the current `colorBy` mode. Since the parent (ReportPage sections) already wires `:color-map="store.celltypeColorMap"` or `:color-map="store.clusterColorMap"` based on `store.legendMode`, this stays simple.

The internal `setHighlight` action (line 166) and the `update:highlight` emit (line 130) become `setHighlightKey` + `update:highlightKey`. The watch on `props.highlight` (line 834) becomes `props.highlightKey`.

#### Section wiring

- `SectionOverview.vue` (lines 19–31): pass `:color-by="store.legendMode"`, `:color-map="store.legendMode === 'cluster' ? store.clusterColorMap : store.celltypeColorMap"`, `:highlight-key="store.legendMode === 'cluster' ? store.legendClusterHighlight : store.activeHighlight"`, `@update:highlight-key="onHighlightChange"`. `onHighlightChange` dispatches to `setHighlight` or `setClusterLegendHighlight` based on `store.legendMode`.
- `SectionCluster.vue` (lines 20–32): same wiring. Cluster-filtered UMAP still uses `filter-cluster` to limit points; the legend still works in cluster mode (you'll just see one card highlighted), and in celltype mode the celltype highlight dims within the filtered cluster.
- `SectionSubcluster.vue`: not modified (per non-goals).
- `MetaInfo.vue` (lines 47–48): replace `<UmapLegend />` with `<LegendPanel />`.

#### `selectCluster` semantics

`store.selectCluster(cluster)` (line 164) is split into two entry points:
- `selectCluster(cluster)` — internal, called by `fetchClusters` to set the **default** cluster on load. Does NOT touch the legend.
- `setClusterLegendHighlight(cluster)` — called by `ClusterLegend` click. Clears `activeHighlight` and sets `legendClusterHighlight = cluster`. Also calls `selectCluster(cluster)` so the existing `watch(selectedCluster)` re-fetches UMAP+weights and the cluster-filtered UMAP in SectionCluster also updates.

The `isInitializing` sentinel (line 49) still suppresses the initial `watch(selectedCluster)` double-fetch — no change.

### Module 2 — Tag-cloud legend card layout

#### CSS (`LegendPanel.vue`)

```css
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
}

.legend-clear {
  font-size: var(--font-size-xs, 12px);
  color: var(--color-primary, #0d7377);
  cursor: pointer;
  user-select: none;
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
  user-select: none;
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
}

.legend-empty { padding: 8px 0; }
```

Key invariants:
- **No truncation** on tag labels — `width: fit-content` + `white-space: nowrap` means each card is exactly as wide as its label.
- **Multi-row auto-wrap** — `flex-wrap: wrap` lets tags flow to new lines as the panel resizes.
- **Scroll fallback** — `max-height: 240px; overflow-y: auto` only kicks in when ~25+ tags overflow. For ≤15 tags (the common case), no scrollbar appears.
- **Active state** uses `color-mix` for a soft tint tied to the tag's own color, plus a colored border.

#### Accessibility

- Each tag is a `<button>` (keyboard focusable, `Enter`/`Space` activate).
- `aria-pressed="true|false"` reflects active state (added via `:aria-pressed` binding, opt-in if a11y tests require it — non-goal to add full ARIA testing in this story).
- The `el-radio-group` for tab switching is already keyboard-accessible.

### Module 3 — Evidence-svg layout/visibility decoupling

#### Refactor `GeneCelltypeGraph.vue`

Add module-level state:

```js
// Layout cache: id -> {x, y}. Populated on the first initGraph, never cleared
// except when props.data changes (i.e. a new gene graph is loaded).
let layoutCache = new Map()
let isLayoutReady = false
```

Rewrite `initGraph` as four phases:

```js
function initGraph({ preserve = false, fit = true } = {}) {
  if (!svgRef.value || !props.data) return

  // Phase 0: stop the previous simulation
  if (simulation) { simulation.stop(); simulation = null }

  // Phase 1: parse data — fresh node/link arrays
  const parsed = parseXmlToGraph(props.data)
  const nodesAll = parsed.nodes
  const linksAll = parsed.links
  if (nodesAll.length === 0) return

  // Measure container, build svg/defs/zoom (unchanged from current code) ...
  const cx = viewWidth / 2
  const cy = viewHeight / 2

  // Phase 2: determine visibility
  const { visibleNodes, visibleLinks } =
    getVisibleElementsFrom(nodesAll, linksAll, props.showAllUpstream, props.highlightPath)

  // Phase 3: seed positions
  if (isLayoutReady && layoutCache.size > 0) {
    // Stable layout: pull positions from cache
    for (const n of visibleNodes) {
      const p = layoutCache.get(n.id)
      if (p) { n.x = p.x; n.y = p.y }
    }
  } else {
    // First time (or data changed): seed near center with small jitter
    for (const n of visibleNodes) {
      n.x = cx + (Math.random() - 0.5) * 10
      n.y = cy + (Math.random() - 0.5) * 10
    }
  }

  // Phase 4: simulate only when layout is not yet ready
  if (!isLayoutReady) {
    // First-time layout: run d3-force to settle, then cache all positions.
    simulation = d3.forceSimulation(visibleNodes)
      .force('link', d3.forceLink(visibleLinks).id(d => d.id).distance(100))
      .force('charge', d3.forceManyBody().strength(-300).distanceMax(280))
      .force('center', d3.forceCenter(cx, cy))
      .force('collision', d3.forceCollide().radius(d => getNodeRadius(d) + 5))
      .force('x', d3.forceX(cx).strength(0.05))
      .force('y', d3.forceY(cy).strength(0.05))

    simulation.on('end', () => {
      for (const n of visibleNodes) {
        if (Number.isFinite(n.x) && Number.isFinite(n.y)) {
          layoutCache.set(n.id, { x: n.x, y: n.y })
        }
      }
      seedUnseenPositions(nodesAll, linksAll, layoutCache, cx, cy)
      isLayoutReady = true
    })
  } else {
    // Layout cache is valid. We just placed visible nodes at cached positions
    // and there's no need to simulate. `simulation` stays null; the render
    // below uses the seeded cx/d.y directly.
  }

  // Phase 5: render visible nodes/links.
  // The existing `selectAll().data().join()` reads d.x/d.y at join time, so
  // it paints the SVG with the seeded positions in BOTH paths (cached and
  // freshly simulated). The only thing the simulation's `tick` callback
  // does is update cx/cy as forces move nodes — we attach it conditionally.
  //
  // IMPORTANT: d3-force replaces string IDs on `link.source`/`link.target`
  // with the actual node objects AFTER the simulation is created. So in the
  // join step (which runs before the simulation starts), we resolve endpoints
  // by hand using a Map<id, node>. Without this, cached-layout links would
  // have `link.source === 'someId'` (string) and `link.source.x` would be
  // undefined — invisible lines at the origin.
  const nodeById = new Map(nodesAll.map(n => [n.id, n]))
  const link = linkGroup.selectAll('line')
    .data(visibleLinks)
    .join('line')
    .attr('class', 'link')
    .attr('stroke', d => getEdgeColor(d.weight))
    .attr('stroke-opacity', d => isHighlightedLink(d) ? 1 : 0.6)
    .attr('stroke-width', d => isHighlightedLink(d) ? Math.sqrt(d.weight) * 3 + 2 : Math.sqrt(d.weight) * 2)
    .attr('marker-end', 'url(#arrowhead)')
    .attr('x1', d => nodeById.get(typeof d.source === 'object' ? d.source.id : d.source)?.x ?? 0)
    .attr('y1', d => nodeById.get(typeof d.source === 'object' ? d.source.id : d.source)?.y ?? 0)
    .attr('x2', d => nodeById.get(typeof d.target === 'object' ? d.target.id : d.target)?.x ?? 0)
    .attr('y2', d => nodeById.get(typeof d.target === 'object' ? d.target.id : d.target)?.y ?? 0)

  const node = nodeGroup.selectAll('circle')
    .data(visibleNodes)
    .join('circle')
    .attr('class', 'node')
    .attr('cx', d => d.x)
    .attr('cy', d => d.y)
    .attr('r', d => isHighlightedNode(d) ? getNodeRadius(d) * 1.3 : getNodeRadius(d))
    .attr('fill', d => getNodeColor(d.type, props.baseColor))
    .attr('stroke', d => isHighlightedNode(d) ? '#0F172A' : '#fff')
    .attr('stroke-width', d => isHighlightedNode(d) ? 3 : 1.5)
    .attr('opacity', d => isDimmedNode(d) ? 0.3 : 1)
    // Only attach the drag behavior when we have a live simulation; the
    // drag factory captures `simulation` in its closure and would throw on
    // null. In the cached path positions are immutable per render so drag
    // isn't useful anyway.
    .call(simulation ? drag(simulation) : () => {})
    .on('mouseover', handleMouseOver)
    .on('mousemove', (event) => tooltip.move(event))
    .on('mouseout', handleMouseOut)
    .on('click', handleClick)

  if (simulation) {
    // Only attach a tick handler when we have a live simulation. In the
    // cached-layout path there is nothing to update — positions are
    // already correct from the join.
    simulation.on('tick', () => {
      link.attr('x1', d => d.source.x).attr('y1', d => d.source.y)
          .attr('x2', d => d.target.x).attr('y2', d => d.target.y)
      node.attr('cx', d => d.x).attr('cy', d => d.y)
      nodeGroup.selectAll('text')
        .attr('x', d => d.x).attr('y', d => d.y)
    })
  }
}
```

Add `seedUnseenPositions`:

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

Convert `getVisibleElements` to a pure function:

```js
function getVisibleElementsFrom(nodes, links, showAllUpstream, highlightPath) {
  if (!showAllUpstream && !highlightPath) {
    const celltypeNodes = nodes.filter(n => n.type === 'celltype')
    const celltypeIds = new Set(celltypeNodes.map(n => n.id))
    const celltypeLinks = links.filter(l => {
      const sId = (typeof l.source === 'object' && l.source) ? l.source.id : l.source
      const tId = (typeof l.target === 'object' && l.target) ? l.target.id : l.target
      return celltypeIds.has(sId) && celltypeIds.has(tId)
    })
    return { visibleNodes: celltypeNodes, visibleLinks: celltypeLinks }
  }
  // ... rest of original logic, parameterized on showAllUpstream / highlightPath
}
```

The original `getVisibleElements` (now unused) is deleted.

#### Watchers

```js
watch(() => props.data, async (newData) => {
  if (simulation) { simulation.stop(); simulation = null }
  if (!newData) return
  layoutCache.clear()       // new data → new graph → new layout
  isLayoutReady = false
  await initGraph()
})

watch(() => props.showAllUpstream, async () => {
  if (simulation) { simulation.stop(); simulation = null }
  if (!props.data) return
  await initGraph({ preserve: true, fit: false })  // preserve=true, layout cached
})

watch(() => props.highlightPath, async () => {
  if (simulation) { simulation.stop(); simulation = null }
  if (!props.data) return
  await initGraph({ preserve: true, fit: false })
})
```

#### Why this works (and the old version didn't)

- **Before:** every state change called `initGraph({ preserve: true, fit: false })`. `prevPos` was filtered by `Number.isFinite(x) && Number.isFinite(y)` — but in State 1, only celltype nodes are rendered, so `prevPos` only contains celltype positions. When State 2 activates, the new gene/homolo nodes have no `prevPos` and get seeded at `(cx, cy)`. Then the simulation runs on this mixed set: celltypes drift (charges from homolo), genes scatter (no anchor). The user sees a "twist".
- **After:** `layoutCache` is populated for **every** node (visible or not) by the time the first `initGraph` returns, via `seedUnseenPositions`. State transitions only filter `visibleNodes` for rendering; positions come from cache; no simulation re-runs (alpha=0 in the cached path, `simulation.stop()` is called immediately after wiring up the simulation). The user sees the same nodes in the same positions across every state.

#### Risks & mitigations

- **Risk:** `seedUnseenPositions` may place unseen nodes in awkward positions (e.g., a homolo with 5 gene neighbors all on one side, the homolo ends up far off-canvas).
  - **Mitigation:** the `R = 60` jitter is bounded; the `d3.forceX/Y` springs in the first simulation can pull outliers back. After the first state change, those nodes become visible and any further drift is user-pannable.
- **Risk:** if `props.data` changes but the new graph shares IDs with the old (e.g., user toggles `showAllUpstream` back and forth — no, this is the same `data`), `layoutCache` would carry stale positions.
  - **Mitigation:** the `watch(props.data)` clears `layoutCache` on any change. `showAllUpstream` and `highlightPath` are not in `props.data`, so their toggles don't clear.
- **Risk:** the `seedUnseenPositions` math uses `d3.mean` which can return `undefined` if `anchors` is empty after filtering. Guarded by the `if (anchors.length > 0)` branch.
- **Risk:** random jitter using `Math.random()` makes positions non-deterministic across reloads. Acceptable here — the graph is exploratory, not export-stable. If a future story wants reproducible layouts, swap to a seeded RNG.

## Data flow summary

```
                        ┌──────────────────────────────────────┐
   ReportHeader.vue     │  ReportPage                           │
   (cluster dropdown    │                                       │
    REMOVED)            │   LegendPanel.vue                     │
                        │     ├─ tab: celltype                  │
                        │     │   click → setHighlight(ct)     │
                        │     │   active = store.activeHighlight│
                        │     ├─ tab: cluster                   │
                        │     │   click → setClusterLegendHl(c) │
                        │     │   active = legendClusterHl       │
                        │     │   + selectCluster(c)            │
                        │     └─ setLegendMode() mutual-excludes│
                        │                                       │
                        │   store.legendMode ───color-by prop──→│
                        │   store.celltypeColorMap /            │
                        │   store.clusterColorMap ─color-map──→ │
                        │   store.activeHighlight /             │
                        │   store.legendClusterHl ─highlight-   │
                        │                              key prop→ │
                        │   SectionOverview/SectionCluster's   │
                        │   UmapCanvas paints accordingly       │
                        └──────────────────────────────────────┘

   Evidence table click → store.setHighlightPath
                          → SectionEvidence passes :highlight-path
                          → GeneCelltypeGraph.props.highlightPath
                          → watcher → initGraph(preserve, fit:false)
                          → getVisibleElementsFrom (pure) → visibleNodes
                          → positions from layoutCache (no re-simulation)
                          → SVG render in stable positions
```

## Testing strategy

**Unit / Vitest:**
- `report.js` getters: `legendPaletteSize`, `legendPalette`, `celltypeColorMap`, `clusterColorMap` produce stable maps with non-empty colors and indices within `legendPalette.length`.
- `report.js` actions: `setLegendMode` clears the other mode's highlight; `setClusterLegendHighlight` toggles correctly; `selectCluster` does NOT touch `legendClusterHighlight` (it's only the "default" path).
- `getVisibleElementsFrom` (pure function extracted from `GeneCelltypeGraph`): exercised with State 1/2/3 inputs and known node/edge fixtures, asserting `visibleNodes`/`visibleLinks` shape.

**Component tests (Vitest + @vue/test-utils):**
- `LegendPanel.vue`: tab click toggles `mode`; celltype click emits through to `setHighlight`; cluster click emits through to `setClusterLegendHighlight`; the inactive tab's list is removed from DOM (mutual exclusion).
- Tag-cloud CSS sanity: rendered tags have `width: fit-content` (assert by computed style or class), no `text-overflow: ellipsis` on `.legend-tag-label`.

**E2E (Playwright):** add a small scenario to the existing `e2e/report-*.spec.js`:
1. Navigate to a finished task result page.
2. Assert the `el-select` cluster dropdown is gone from `ReportHeader`.
3. Click the "Cluster" tab in `LegendPanel`; assert the celltype tags disappear and cluster tags appear.
4. Click a cluster tag; assert the Overview UMAP repaints (assert `data-testid` attribute or a stable DOM signal).
5. Click the "Celltype" tab; assert cluster tags disappear and celltype tags appear; the previously-highlighted cluster is no longer highlighted.
6. On the evidence-svg, click a celltype node; assert the SVG does NOT re-run the simulation by checking the node's `cx`/`cy` attributes are stable across a `page.waitForTimeout(100)` (no jank).

**Manual verification (Kip's flow):**
- Open a real result page, expand a celltype in the graph, click around rapidly, confirm positions stay where you left them.
- Resize the browser width: confirm tag cloud reflows correctly and never truncates a celltype name.

## i18n

New keys under `report.legend`:
- `tabCelltype: 'Celltype'` / `tabCluster: 'Cluster'` (en-US)
- `tabCelltype: '细胞类型'` / `tabCluster: '聚类'` (zh-CN)
- (Existing `clear`, `empty` keys reused.)

## Open follow-ups (NOT in this story)

- A11y: full ARIA audit of `LegendPanel` and the `color-by` interaction.
- Theme tokens: `color-mix(in srgb, var(--tag-color) 12%, white)` is fine for light theme; verify on dark.
- Stable seed: replace `Math.random()` with a seeded RNG if reproducible graph layouts are needed for screenshots/exports.
- `geneToHomolo` / `homoloToCelltype` directionality in `filterCompletePaths` is unchanged — that's a separate refactor flagged earlier.
