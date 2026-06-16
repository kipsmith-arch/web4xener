---
title: 'Visual Design System — Full Application UI Polish'
type: 'feature'
created: '2026-06-16'
status: 'done'
context: []
baseline_commit: '9050af86c12c0a37f11ed083908000748b40a524'
---

<frozen-after-approval reason="human-owned intent — do not modify unless human renegotiates">

## Intent

**Problem:** The entire application uses scattered hardcoded colors, Element Plus defaults (blue #409eff header), and inconsistent styling across 18+ components — making the UI feel unfinished and immature rather than a polished scientific tool.

**Approach:** Introduce a unified design token system (CSS custom properties) with the Direction A palette (deep teal #0D7377 primary + warm amber #F59E0B accent), override Element Plus theme via CSS variables, load Inter font, and systematically update every component — Landing, LabDashboard, ResultPage, and Admin — to use the new design system. Add a shadow/transition system and polish all loading/skeleton states.

## Boundaries & Constraints

**Always:** 
- All color values must be defined as CSS custom properties in a single `design-tokens.css` — zero hardcoded hex values in components
- Element Plus theme must be customized via CSS variable overrides (`--el-color-primary`, etc.) at the `:root` level
- Keep the Landing page's hand-crafted SVG illustrations and section structure — restyle only (colors, typography, spacing, shadows)
- Maintain full accessibility: all text/background contrast ratios ≥ 4.5:1
- All Vue components must stay `<style scoped>`, referencing design tokens via `var(--token-name)`

**Ask First:**
- Specific landing page hero section layout changes beyond color/typography replacement
- Any structural DOM changes to existing components (beyond styling)

**Never:**
- Replace or remove D3.js UMAP/Graph/Table rendering code — visual polish only (canvas backgrounds, axis styling, legend styling)
- Change component logic, API calls, or data flow
- Upgrade Element Plus or Vue versions
- Add new npm dependencies beyond `@fontsource/inter` (or equivalent Inter font loading)

## I/O & Edge-Case Matrix

| Scenario | Input / State | Expected Output / Behavior | Error Handling |
|----------|--------------|---------------------------|----------------|
| EP theme override | CSS vars at `:root` | All EP components (el-button, el-table, el-select, el-progress, etc.) render in new palette | Fallback: EP default blue if vars misspelled — verify each override |
| Font swap | Inter loaded before app render | All text renders in Inter, no FOUT | `font-display: swap` — system font fallback until Inter loads |
| Dark mode | No current plan — skip | N/A | N/A |

</frozen-after-approval>

## Code Map

- `frontend/src/assets/design-tokens.css` — NEW: All CSS custom properties (colors, spacing, shadows, typography, transitions)
- `frontend/index.html` — Add Inter font preload + link
- `frontend/src/main.js` — Import `design-tokens.css`
- `frontend/src/App.vue` — Remove inline `#app` styles, rely on design tokens; update EP locale binding area
- `frontend/src/views/Landing.vue` — Replace all hardcoded CSS with `var(--token)` references; update color palette
- `frontend/src/views/LabDashboard.vue` — Replace hardcoded background/border colors with tokens
- `frontend/src/views/ResultPage.vue` — Replace hardcoded bg/border/text colors with tokens; polish navbar
- `frontend/src/components/layout/NavHeader.vue` — Replace `#409eff` bg with `var(--color-primary)`; restyle login/logout buttons
- `frontend/src/components/layout/LeftSidebar.vue` — Replace hardcoded colors with tokens; polish task cards
- `frontend/src/components/layout/RightSidebar.vue` — Replace border/background with tokens
- `frontend/src/components/task/TaskForm.vue` — Form section titles, button colors via tokens
- `frontend/src/components/task/TaskDetail.vue` — Status colors, progress bar, detail rows via tokens
- `frontend/src/components/result/FloatingPanel.vue` — Replace `#1E3A5F` with primary teal; polish section headers
- `frontend/src/components/result/UmapCanvas.vue` — Polish loading state, canvas border/bg
- `frontend/src/components/result/EvidenceTable.vue` — Polish D3 rendered table (axis/header colors)
- `frontend/src/components/common/ViewSwitcher.vue` — Polish button group styling
- `frontend/src/components/common/AssemblyLine.vue` — Polish step indicators, NPC animation area
- `frontend/src/components/GeneCelltypeGraph.vue` — Polish D3 graph node/link colors
- `frontend/src/components/LoginModal.vue` — Polish modal, verification code input styling
- `frontend/src/components/AdminPage.vue` — Polish admin panel to match new design system

## Tasks & Acceptance

**Execution:**
- [x] `frontend/src/assets/design-tokens.css` — Create design token file with all CSS custom properties
- [x] `frontend/index.html` + `frontend/src/main.js` — Load Inter font and import design tokens
- [x] `frontend/src/App.vue` — Remove hardcoded header/body styles; apply token-based global defaults
- [x] ALL 18 component `.vue` files — Replace hardcoded hex colors, fonts, shadows, spacing with `var(--token)` references
- [x] EP theme — Override `--el-color-primary`, `--el-border-radius-base`, `--el-font-family` etc. at `:root` in design-tokens.css

**Acceptance Criteria:**
- Given the app loads, then every component renders in the new Direction A palette (teal primary, amber accent, slate neutrals) with zero hardcoded hex colors in component `<style>` blocks
- Given any `el-button type="primary"`, then the button is teal (#0D7377) not Element Plus default blue
- Given the NavHeader, then it has a teal background with white text and the brand logo sits in a white rounded badge
- Given the Landing page loads, then it uses the new design tokens with Inter font and rounded card corners (8px) — structural layout and SVG illustrations preserved
- Given a finished task is selected on LabDashboard, then the FloatingPanel header is teal and section headers use amber accent styling
- Given any loading/skeleton state, then it uses the new neutral palette with consistent animation
- Given `npm run build`, then it succeeds with no lint errors

## Spec Change Log

<!-- Empty until first review loopback -->

## Design Notes

**Token naming convention:** `--color-{role}`, `--shadow-{size}`, `--radius-{size}`, `--space-{size}`, `--font-{role}`, `--transition-{duration}`.

**Key colors:**
- `--color-primary`: #0D7377 (deep teal) — buttons, headers, active states
- `--color-primary-light`: #E8F4F4 — light teal bg for active/hover surfaces
- `--color-accent`: #F59E0B (warm amber) — warnings, running states, emphasis
- `--color-success`: #10B981 (emerald) — completed, success
- `--color-danger`: #EF4444 — errors, failures
- `--color-bg`: #F8FAFC — page backgrounds
- `--color-surface`: #FFFFFF — cards, sidebars
- `--color-border`: #E2E8F0 — borders
- `--color-text`: #0F172A — primary text
- `--color-text-secondary`: #475569 — secondary text
- `--color-text-muted`: #94A3B8 — muted text

**Font:** Inter (sans-serif) via Google Fonts, loaded with `font-display: swap`.

**Border radius:** 8px cards, 6px buttons, 4px inputs.

**Shadows:** sm (0 1px 2px), md (0 4px 12px), lg (0 8px 24px).

## Verification

**Commands:**
- `cd frontend && npm run build` — expected: build succeeds, no lint errors
- `cd frontend && npm run dev` — expected: app loads with new theme at localhost:5173
- `cd frontend && npx playwright test --grep "@smoke"` — expected: smoke tests pass (visual regression: smoke only)

**Manual checks:**
- Navigate through all routes (/, /try, /result/:id, /admin) — confirm consistent teal+amber palette
- Toggle between UMAP/Graph/Table views on result page — confirm D3 visualizations use updated palette
- Open login modal — verify teal primary button, styled code inputs
- Check loading/skeleton states on slow network — confirm they use new neutral palette

## Suggested Review Order

**Design Token Foundation (entry point)**

- Single source of truth for all colors, typography, spacing, shadows, and Element Plus variable overrides
  [`design-tokens.css:1`](../../frontend/src/assets/design-tokens.css#L1)

**Global Setup**

- Inter font loaded via stylesheet link (removed orphaned preload)
  [`index.html:11`](../../frontend/index.html#L11)
- Design tokens imported at app entry
  [`main.js:4`](../../frontend/src/main.js#L4)
- App-level styles switched to token variables
  [`App.vue:70`](../../frontend/src/App.vue#L70)

**Landing Page**

- Local CSS variables now reference global design tokens instead of hardcoded greens/blues
  [`Landing.vue:1401`](../../frontend/src/views/Landing.vue#L1401)
- All cards and sections converted from `border-radius: 0` to `var(--radius-lg)` (8px rounded)
  [`Landing.vue:1645`](../../frontend/src/views/Landing.vue#L1645)
- CTA button text uses `var(--color-text-inverse)` for consistency
  [`Landing.vue:1582`](../../frontend/src/views/Landing.vue#L1582)

**Main Application Shell**

- NavHeader — teal primary background, brand badge, token-based login/logout buttons
  [`NavHeader.vue:75`](../../frontend/src/components/layout/NavHeader.vue#L75)
- LeftSidebar — hardcoded `#1E3A5F` replaced with `var(--color-primary)`, status dots use status tokens
  [`LeftSidebar.vue:97`](../../frontend/src/components/layout/LeftSidebar.vue#L97)
- RightSidebar — border/background use design tokens
  [`RightSidebar.vue:37`](../../frontend/src/components/layout/RightSidebar.vue#L37)
- LabDashboard center area bg uses token
  [`LabDashboard.vue:238`](../../frontend/src/views/LabDashboard.vue#L238)

**Task Management**

- TaskForm — all text/button/border colors tokenized; section titles use tokens
  [`TaskForm.vue:413`](../../frontend/src/components/task/TaskForm.vue#L413)
- TaskDetail — info section, status section, error area, visibility section all tokenized
  [`TaskDetail.vue:162`](../../frontend/src/components/task/TaskDetail.vue#L162)
- FileUpload — dragger, success, and error states fully tokenized
  [`FileUpload.vue:203`](../../frontend/src/components/FileUpload.vue#L203)

**Result Page**

- ResultPage — navbar, title, and background colors tokenized
  [`ResultPage.vue:438`](../../frontend/src/views/ResultPage.vue#L438)
- FloatingPanel — teal header, amber section headers, token-based legend/weights/homolo panels
  [`FloatingPanel.vue:689`](../../frontend/src/components/result/FloatingPanel.vue#L689)
- ViewSwitcher — frosted glass background, token-based shadow and radius
  [`ViewSwitcher.vue:41`](../../frontend/src/components/common/ViewSwitcher.vue#L41)

**Data Visualizations**

- UmapCanvas — error state color tokenized
  [`UmapCanvas.vue:674`](../../frontend/src/components/result/UmapCanvas.vue#L674)
- EvidenceTable — error color tokenized (D3 rendering colors preserved)
  [`EvidenceTable.vue:575`](../../frontend/src/components/result/EvidenceTable.vue#L575)
- GeneCelltypeGraph — background and radius tokenized (D3 node colors preserved)
  [`GeneCelltypeGraph.vue:760`](../../frontend/src/components/GeneCelltypeGraph.vue#L760)

**System Components**

- LoginModal — teal primary button, tokenized verification code inputs, overlay shadow
  [`LoginModal.vue:384`](../../frontend/src/components/LoginModal.vue#L384)
- AdminPage — title, cards, placeholder, back button tokenized
  [`AdminPage.vue:72`](../../frontend/src/components/AdminPage.vue#L72)
- AssemblyLine — station states use success/accent/primary tokens, shadow tokenized
  [`AssemblyLine.vue:117`](../../frontend/src/components/common/AssemblyLine.vue#L117)
- LanguageSwitcher — active button color tokenized
  [`LanguageSwitcher.vue:58`](../../frontend/src/components/common/LanguageSwitcher.vue#L58)

**Utility Fixes**

- Status dot colors updated to match new Direction A palette (fixes TaskDetail dot/text mismatch)
  [`format.js:54`](../../frontend/src/utils/format.js#L54)
