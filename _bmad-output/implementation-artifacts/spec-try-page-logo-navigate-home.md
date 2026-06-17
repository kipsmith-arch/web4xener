---
title: 'Try Page: Logo Navigate to Homepage'
type: 'feature'
created: '2026-06-17'
status: 'done'
route: 'one-shot'
---

## Intent

**Problem:** On the `/try` (LabDashboard) page, clicking the Xener logo in the NavHeader does nothing. Users expect the logo to act as a "back to home" affordance, consistent with standard web navigation patterns.

**Approach:** Add a click handler and keyboard support to the existing `brand-mark` span in `NavHeader.vue` that calls `router.push('/')`, navigating to the Landing/homepage. Add `cursor: pointer`, hover, and focus-visible styles for visual feedback. Include proper ARIA attributes for accessibility.

## Suggested Review Order

**Logo interaction**

- Entry point: click handler (`goHome`) and keyboard event bindings on brand-mark
  [`NavHeader.vue:16`](../../frontend/src/components/layout/NavHeader.vue#L16)

- Visual feedback: `cursor: pointer`, hover background transition, keyboard focus-visible outline
  [`NavHeader.vue:94`](../../frontend/src/components/layout/NavHeader.vue#L94)

**Navigation intent**

- `goHome` function — navigates to `/` via `router.push`
  [`NavHeader.vue:82`](../../frontend/src/components/layout/NavHeader.vue#L82)

**Accessibility**

- `role="link"`, `tabindex="0"`, `aria-label="Go to homepage"`, keyboard event handlers for Enter and Space
  [`NavHeader.vue:16`](../../frontend/src/components/layout/NavHeader.vue#L16)
