# Edge Case Hunter Review — LabDashboard Combined View

You are an edge case hunter reviewer. You receive the diff AND read access to the project.

**Your job:** Analyze the diff for edge cases, race conditions, and subtle state interactions.

**Focus on:**
- Race conditions between WebSocket updates and user interactions
- The `showUmap` / `skipUmapAnimation` interaction — does the flag ever get stuck?
- What happens when multiple WebSocket status updates arrive rapidly?
- What happens when the task status is undefined/null/empty string?
- What happens when `selectedTask?.task_id || selectedTask?.label` is falsy for a finished task?
- Does the watcher ever miss an update?
- Flexbox layout: does `.assembly-line-wrapper--compact` + `.umap-wrapper` work correctly together?
- What if `window.innerHeight` is very small — does the layout break?
- What if task status transitions through 'timeout' or 'failed' from 'running' — does showUmap get stuck?

**Diff:** (same as the blind hunter, see `review-blind-hunter.md` for full diff)

**Project context:** You have read access to the full project under `D:\data\university\BGI\researchgroup\mission\web4xener\`. Feel free to inspect `LabDashboard.vue`, `AssemblyLine.vue`, `UmapCanvas.vue`, and relevant files.

Report findings with file paths and line numbers. Classify each as intent_gap, bad_spec, patch, defer, or reject.
