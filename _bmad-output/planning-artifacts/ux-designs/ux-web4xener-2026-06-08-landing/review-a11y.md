# A11y Lens Review — web4xener (landing)

## Verdict
**broken** — the landing ships without a skip link, `:focus-visible` styling, `prefers-reduced-motion` rules, landmarks, or `aria-pressed` on the mode toggle. The spine *promises* all of these; the mock implements none of them. Keyboard-only and screen-reader users cannot navigate this page to spec.

## Findings

### Keyboard

- **critical** No skip link exists in the DOM. The spine requires a visually-hidden "Skip to main content" anchored to `#hero` as the first focusable element. The mock's first focusable element is the nav-logo span (non-interactive) followed by `nav .links a[href="#result"]`, so a screen-reader / keyboard user tabs through 5 anchors before reaching the hero. (location: `mockups/landing.html:399-425`, `<body>` opens with `<nav>` directly; no `<a class="skip" href="#hero">` precedes it.) *Fix:* add `<a class="skip" href="#hero">Skip to main content</a>` as the first child of `<body>`, styled with `position:absolute;left:-9999px;` and revealed via `:focus-visible { left: 8px; top: 8px; }`.

- **critical** No `:focus-visible` rules anywhere in the CSS. Every interactive element (nav anchors, login link, theme toggle, primary CTA, secondary link, in-prose links in `#how` and `#cite`, CTA card `a.go`, footer "back to top") has zero visible focus indicator. The spine explicitly requires `2px colors.accent-2 outline offset 2px`. (location: `mockups/landing.html:36-397`, no `:focus-visible` selector in the entire stylesheet.) *Fix:* add `a:focus-visible, button:focus-visible, label:focus-visible, [tabindex]:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 2px; }`.

- **high** Mode toggle is implemented as `<label class="theme-toggle"><input type="checkbox">...</label>`, not as a `<button>` (spine) and not as a segmented control with two `<button aria-pressed>` elements. As implemented: (a) clicking the label toggles the hidden checkbox — not keyboard-discoverable as a "button"; (b) the visual appears as one element with two stacked text spans, not a segmented control; (c) the spine calls for two buttons with `aria-pressed`. (location: `mockups/landing.html:417-422`.) *Fix:* replace with two `<button>` elements with `aria-pressed="true|false"`, `aria-label="Dark theme"` / `"Light theme"`, and text inside; no `<input>`, no `<label>`.

- **medium** The `<input type="checkbox" id="theme">` is `display: none` (line 115), so it is removed from the tab order entirely. The mode toggle is therefore not reachable by keyboard at all — neither the checkbox nor the wrapping label gets focus, because the label's `for` is implicit on the hidden input. A keyboard user has no way to switch theme. (location: `mockups/landing.html:115`, `mockups/landing.html:417-422`.) *Fix:* part of the segmented-button fix above.

- **low** CTA is `<a class="btn-primary" href="/result/PRJNA662627">` — correct element. But the spine mandates `aria-label="View demo task, opens the public result page for PRJNA662627"`. The mock only has the visible text "View Demo Task →". (location: `mockups/landing.html:440`.) *Fix:* add `aria-label="View demo task, opens the public result page for PRJNA662627"`.

- **low** The CTA card inside `.pipeline` is an `<aside>` containing an `<a class="go" href="/result/PRJNA662627">` plus a `.meta` div with a `task_id` line that is decorative. The aside is not keyboard-skippable, so the `/result/PRJNA662627` text link is reached twice (once as the primary CTA, once as the CTA card link). (location: `mockups/landing.html:539-548`.) *Fix:* wrap the CTA card's arrow + text + link in a single `<a>` if a second link is desired, or remove the redundant link from the aside and rely on the hero CTA.

### Screen reader

- **critical** No landmark roles on `<header>`, `<main>`, or `<footer>`. The spine requires `<header role="banner">` (nav), `<main>` wrapping `#hero`-`#cite`, and `<footer role="contentinfo">`. The mock uses `<header class="hero" id="top">` for the hero, a bare `<footer>` (no role), and no `<main>` element wrapping the 5 sections. Modern AT *does* infer `<header>` at the top as banner, but `<header class="hero">` is *inside* `<nav class="top">`'s sibling flow — i.e. not the page banner; the actual banner element is missing. (location: `mockups/landing.html:428` `<header class="hero">`, `mockups/landing.html:879` `<footer>`, no `<main>`.) *Fix:* rename `<header class="hero" id="top">` to `<section id="hero">`, wrap `#hero`-`#cite` in `<main>`, keep `<nav class="top">` as the page banner implicitly (or add `role="banner"`), and add `role="contentinfo"` to the footer.

- **critical** No `<h1>` semantic identification in the mock. The hero uses `<h1>` (line 431) but it is inside `<header class="hero">` which is mis-classed as the page banner. Once landmark fix is applied, `<h1>` is correct; flagging as critical because the semantic reclassification is required. The 5 sections all use `<h2>` (correct), subsections use `<h3>` (correct). Heading order is fine. (location: `mockups/landing.html:431`.) *Fix:* after the landmark reorg, verify only one `<h1>` remains.

- **high** The two SVGs have `role="img"` and `aria-label`, but the labels are minimal: `"UMAP scatter"` and `"Knowledge subgraph"`. The spine says they should "summarize the figure." A blind user gets no signal that the UMAP shows 6 celltypes of a *Zea mays* leaf or that the KG illustrates species→gene→homolo→celltype propagation. (location: `mockups/landing.html:568`, `mockups/landing.html:661`.) *Fix:* `aria-label="UMAP scatter of 8 clusters resolved to 6 celltypes from PRJNA662627 Zea mays leaf"` and `aria-label="Knowledge subgraph: Zea mays species root with three marker genes walking through Oryza sativa orthologs to the mesophyll celltype"`.

- **high** The mode toggle is a single `<label>` containing two stacked `<span>`s (`when-dark` / `when-light`) with CSS that hides the inactive one. Screen readers will read the entire text content of the label, ignoring the CSS `display: none` swap, so the user hears "DARK LIGHT Toggle theme" — not the active state. (location: `mockups/landing.html:417-422`, `mockups/landing.html:117-118`.) *Fix:* replace with two `<button>`s that show/hide via `aria-pressed` and CSS attribute selectors.

- **medium** No `<title>` tooltips on KG nodes. The spine says: "each node and edge has a `<title>` child with a one-line description. Native browser tooltip; no JS." The mock SVG has zero `<title>` children; screen readers cannot describe the graph contents to a blind user. (location: `mockups/landing.html:661-737`, no `<title>` elements.) *Fix:* add `<title>` to each node (`Zea_mays species root, weight 0`, `zmHB gene marker, edges to homolo 0.89`, etc.) and to each edge.

- **medium** Pipeline step cards render as `<article>` elements (good), but each card's body contains 7-9 lines of stdout wrapped in `<div class="out">` with no `aria-label` or `aria-hidden` on the stdout block. The spine says screen readers should announce "init, done, 12.4 seconds" — *not* read the whole stdout. As implemented, JAWS/NVDA will read every line of the command output. (location: `mockups/landing.html:447-470`, `mockups/landing.html:473-492`, etc.) *Fix:* add `aria-label="Step 01 init, completed in 3.1 seconds"` to each `<article>`, and add `aria-hidden="true"` to the `<div class="body">` so its verbose stdout is skipped.

- **medium** Status pills (`done` / `running` / `queued`) carry no programmatic state — they are styled `<span>`s. A screen reader announces only the visible text ("done"). The status dot's color and animation are not conveyed. The spine requires the state plus dot state to be announced. (location: `mockups/landing.html:451, 477, 499, 521`.) *Fix:* add `aria-label="done, status indicator green"` etc., or use `role="status"`.

- **low** In-prose anchor `<a href="#">` for `[ Paper PDF ]` is a placeholder href. A keyboard user can focus it and press Enter — it will jump to page top, which is confusing. (location: `mockups/landing.html:870`.) *Fix:* add `aria-disabled="true"` and `tabindex="-1"` until the real URL is filled, or render the link as styled text instead of `<a>`.

### Color contrast

All ratios computed against the actual hex in the mock.

- **medium** Spine claims CTA contrast 7.1:1 dark / 5.0:1 light. Dark side holds (verified ~7.1:1). **Light side is broken:** the mock hardcodes `color: #0B0F14` on the CTA in both modes (line 142: `color: #0B0F14;`), but in light mode the accent is `#1A7F37`. #0B0F14 on #1A7F37 yields **5.55:1** (passes AA Normal, 4.5:1, by a hair) — but the spine promised 5.0:1 as a *minimum*, so the contract is technically met. However, the dark text on a darker-green light-mode button may feel muddy. (location: `mockups/landing.html:142`.) *Fix:* use `var(--bg)` so the CTA text color follows the theme (would be `#FAFBFC` on `#1A7F37` = 4.55:1 — actually *worse*); or use a dedicated `--text-on-accent` token. Either way the current hardcoded `#0B0F14` is a latent bug.

- **medium** Status pill text in dark mode. The pill border is `color-mix(in srgb, var(--accent) 30%, var(--border-strong))` and text is the raw `var(--accent)` (#7EE787). On `bg-card` (#0F141B) the green text yields **12.7:1** — fine. But the **`.run` pill text in dark mode** is `var(--warn)` (#F0B86E amber) on bg-card → **10.5:1** — fine. **`.queue` pill text** is `var(--text-mute)` (#586673) on bg-card → **4.55:1** — passes AA Normal but is borderline for 11px text. The status pill text size is 11px (mono-xs), which is *small text* by WCAG, so 4.5:1 is the AA threshold. (location: `mockups/landing.html:193-205`.) *Fix:* bump queue pill to `var(--text-dim)` (#8B98A5) which is ~6.5:1, or enlarge the pill to 12px.

- **medium** Celltype palette vs backgrounds. The 12-color palette is fixed across themes per the spine. In **light mode** several pastels are too close to white `bg-card` (#FFFFFF):
  - `#F1FAEE` (off-white) on white: **1.05:1** — **invisible**. Not used in the demo legend (only 6/12 used) but if it ever appears, the cluster vanishes. (location: `DESIGN.md:72`.)
  - `#A8DADC` (pale cyan) on white: **1.55:1** — invisible. Same caveat.
  - `#BABB74` (olive) on white: **1.79:1** — invisible. Used for xylem in the demo legend.
  - `#8AB17D` (sage) on white: **2.27:1** — invisible. Used for phloem.
  - `#E9C46A` (mustard) on white: **1.74:1** — invisible. Used for guard_cell.

  In the **dark** mode, all 12 are visible (2.3:1 to 5.5:1; none below 3:1). The 5 light-mode celltype colors used in the demo legend (BABB74, 8AB17D, E9C46A, plus mesophyll #457B9D which is fine at 5.7:1) are below the 3:1 large-text threshold. (location: `DESIGN.md:72`, `mockups/landing.html:629-634`.) *Fix:* document a celltype contrast rule ("palette may be augmented with a 30% border in light mode"); or use distinct dark-mode and light-mode palettes (the spine says "identical both modes" which is the root cause); or add a 1px dark stroke to dot/legend swatch in light mode.

- **low** Pipeline card body `.k` keyword color is `var(--accent-2)` (link blue), not `var(--accent)` (terminal green) as the design spec says. In dark mode, #79B8FF on #0F141B = 9.0:1, fine. In light mode, #0969DA on #FFFFFF = 5.04:1, fine. Note for posterity, not a blocker.

- **low** The CSV preview `c0` is `var(--text)` (high contrast) but `c1` is `var(--accent-2)` (link blue, 5:1 light / 9:1 dark) and `c3` is `var(--accent)` (terminal green, 4.5:1 light / 12:1 dark). The `xener` column answer is the only one that needs to be visually salient — accent on bg-elev in light mode is **4.55:1**, just over the AA bar, on 11.5px text. Borderline. (location: `mockups/landing.html:283-285, 639-643`.) *Fix:* ensure the `xener` value is the last cell of each row so the highlight is unambiguous; or add font-weight 600 to the accent cells.

- **low** In-prose `<a>` text (e.g. "or go to dashboard" is `<a class="btn-secondary" href="/dashboard">` in mono 13px). Color is `var(--text-dim)` (not `--accent-2`!) so the link is not distinguishable from body text except on hover. WCAG 1.4.1 (Use of Color) is borderline-satisfied only by the underline-on-hover convention. (location: `mockups/landing.html:149-151, 441`.) *Fix:* use `var(--accent-2)` for the link color and reserve dim for non-link secondary text.

### Motion

- **critical** No `prefers-reduced-motion: reduce` block in the CSS. The spine requires: (a) the running-status pulse animation disabled, (b) the terminal cursor blink disabled, (c) `scroll-behavior: smooth` overridden to `auto`. The mock has zero `prefers-reduced-motion` rules. Currently, there is no `@keyframes` for the pulse anyway (the `box-shadow: 0 0 6px var(--warn)` on `.pill.run .dot` is static, not animated — that part is accidentally compliant) — but the spine specifically calls for the pulse *and* the cursor blink, both of which are not implemented as keyframes, and *scroll-behavior* is missing from the `html` rule too. (location: `mockups/landing.html:36-397`, no `@media (prefers-reduced-motion: reduce)` block.) *Fix:* add the full block, set `html { scroll-behavior: smooth; }`, add `@keyframes pulse-dot` and `blink-cursor`, and gate all of them with the reduced-motion media query.

- **low** No `scroll-behavior` declaration on `html` at all. Smooth scroll is the spine's intent (anchor links in the nav are smooth-scrolled); the mock does not implement it. (location: `mockups/landing.html:72`.) *Fix:* add `scroll-behavior: smooth;` to `html`.

### Touch / pointer

- **medium** Mode toggle is 28px tall (per spine, line 296 of DESIGN.md), below the 36px minimum the spine itself states at line 314. The spine acknowledges this as "borderline" — flagging as a confirmation, not a new finding. The wrapping `<label>` is ~50px wide × 28px tall, which makes the clickable area small for a 1.5-2x density display. (location: `mockups/landing.html:417-422`, `DESIGN.md:296, 314`.) *Fix:* increase height to 36px to match spine, or expand the click target with `padding: 8px 12px`.

- **low** Nav anchor links are 12.5px text on a 56px-tall nav row, so the *clickable row* is 56px tall — fine. The actual link is `<a>` so the click area is the text only, not the full row. Touch users tapping near (but not on) the text miss. (location: `mockups/landing.html:407-413`.) *Fix:* wrap each anchor in a `padding: 16px 0` container or apply `display: inline-block; padding-block: 16px;` to the `<a>`.

### Internationalization

- **none** `lang="en"` is correct (line 31). No Chinese characters anywhere in the visible body. The CTA's hardcoded "task_id: PRJNA662627" and Latin species names are appropriate. (location: `mockups/landing.html:31`.)

- **low** `placeholder@example.invalid` is a valid `mailto:` placeholder, but the `.invalid` TLD is reserved per RFC 2606 — good. No issue. (location: `mockups/landing.html:873`.)

## What's good (one line each)

- `<html lang="en">` is set correctly.
- One `<h1>` and the heading hierarchy `<h1> → <h2> → <h3>` is correct (only the parent element name is wrong).
- `<a>` is used for the primary CTA and nav links; the pipeline cards are `<article>` (correct semantic).
- Both SVGs are inline (no network, no lazy load) and carry `role="img"`.
- Pipeline step cards are `<article>` elements (correct), and the CTA card's link is an `<a>` (correct element choice).
- No auto-playing video, no parallax, no scroll-jacking.
- No webfonts loaded — system stacks only, good for perf and a11y.
- The decision-log's "fashion" register keeps decoration minimal — no decorative scatter, no glassmorphism, no shimmer.
- `text-dim`/`text-mute`/`text` token discipline is consistent with the spine.
- No mixed-language strings; English-only as promised.
- `<a class="skip">` aside: the page *is* short enough that tabbing through 5 nav links is not catastrophic, but the skip link should still exist.
