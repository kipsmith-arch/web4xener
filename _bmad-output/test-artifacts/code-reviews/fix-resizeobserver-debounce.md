# Fix: ResizeObserver Debounce — Stories 14.4, 14.5, 14.6

## Problem

`ResizeObserver` in both `UmapCanvas.vue` and `EvidenceTable.vue` fired on every pixel of window resize, triggering expensive `render()` calls without any debouncing. A user dragging the window edge could trigger hundreds of renders in rapid succession.

## Solution

Added a debounce utility function and wrapped the `ResizeObserver` callback with a 150ms debounce in both components.

### Changes

**UmapCanvas.vue**
- Added `debounce(fn, delay)` utility function (setTimeout/clearTimeout pattern)
- Added `let debouncedRender = null` module-level variable
- `onMounted`: replaced inline callback with `debouncedRender = debounce(() => { ... }, 150)`, passed to `ResizeObserver`

**EvidenceTable.vue**
- Added `debounce(fn, delay)` utility function (same implementation)
- Added `let debouncedRender = null` module-level variable
- `onMounted`: replaced inline callback with `debouncedRender = debounce(() => { ... }, 150)`, passed to `ResizeObserver`

## Verification Results

| Check | Result |
|-------|--------|
| `npm run lint` | ✅ 0 errors (11 pre-existing warnings about bare `axios` imports) |
| `npm run build` | ✅ Built successfully in 7.12s |
| `npm test -- --run` | ✅ 518/520 passed |

### Pre-existing Test Failures (unrelated to this fix)

- `AssemblyLine.test.js` — times out waiting for 7 station elements (test infrastructure issue, appears to be async/timing)
- `FloatingPanel-story14_8.test.js` — times out in `FloatingPanel` panel structure test (pre-existing, unrelated to resize debouncing)

## Files Modified

1. `/mnt/d/data/university/BGI/researchgroup/mission/web4xener/frontend/src/components/result/UmapCanvas.vue`
2. `/mnt/d/data/university/BGI/researchgroup/mission/web4xener/frontend/src/components/result/EvidenceTable.vue`