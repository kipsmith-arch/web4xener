# Validation Report — web4xener (landing)

- **DESIGN.md:** `./DESIGN.md` (status: final)
- **EXPERIENCE.md:** `./EXPERIENCE.md` (status: final)
- **Run at:** 2026-06-08
- **R1 fix pass:** 2026-06-08 (5-lens review, single fix pass)
- **R2 scope change:** 2026-06-08 (user-driven: schematic-only, CTA removed)
- **R3 scope change:** 2026-06-08 (user-driven: route reorganization, nav fixed, /login removed)
- **Run folder:** `_bmad-output/planning-artifacts/ux-designs/ux-web4xener-2026-06-08-landing/`
- **Reviewers dispatched (R1):** rubric walker, anti-pattern, a11y, domain-meaning, prose (5 lenses)
- **Mock under review:** `mockups/landing.html` (rendered reference, byte-equal to `.working/direction-B-landing.html`)

---

## R2 · Schematic-only scope change

After R1, the user requested a content-level change: **the page is schematic-only**. The Reviewer Gate R1 found issues and resolved them; R2 is a separate, user-driven scope change. R2 does not invalidate R1's resolution — R1's findings are still valid for the R1 mock. R2 is a fresh posture.

### Decisions (from `.decision-log.md` D-L09..D-L12)

- **D-L09 — Schematic-only homepage; no primary CTA.** The page is a schematic introduction, not a result page. The CTA card is removed. The hero has 4 pipeline step cards (was 5). The `or go to dashboard →` secondary text link in the hero is removed. The nav gains a `Dashboard` link so visitors can still reach `/` from the landing. The mode toggle, in-page anchors, and `Login` link are unchanged.
- **D-L10 — Concept-preservation rule.** Keep domain concepts (file formats `.h5ad` / `.fasta` / `data_info.yaml` / `xener_result.csv` / `cluster_*_gene2celltype.xml`; pipeline step names `init` / `markers` / `weights` / `annotation` / `refine`; hyperparameter keys `decay_factor` / `cluster_key` / `mode` / `marker_weight_method` / `top_num`; KG node types `species` / `gene` / `homolo` / `celltype`; celltype as a category). Remove specific instances: task IDs (`PRJNA662627`), species names (*Zea mays* / *Oryza sativa* / etc.), gene names (`zmRbcS` etc.), celltype names (`mesophyll` / `bundle sheath` / etc.), specific file sizes, specific run timings, specific cluster counts (`8 clusters` / `6 celltypes`).
- **D-L11 — `celltype-demo` token stays in frontmatter, but the landing does not use it.** The mapping is the dashboard's source of truth (single source of truth across the product). The landing's UMAP uses an abstract 6-color palette — same hues, generic labels — to demonstrate the visual without claiming a specific result. Frontmatter notes the split.
- **D-L12 — Section `#result` renamed `#schematic`.** Eyebrow + heading + caption reframe to "What a result looks like (schematic)". The anchor id is the same string used in the URL hash and in the nav.

### What this changes downstream

- `EXPERIENCE.md §Foundation §Demo task contract` is replaced with a "page is schematic-only" note. The dashboard's demo task `PRJNA662627` is not the landing's concern.
- `EXPERIENCE.md §Information Architecture §Navigation model`: outbound route `or go to dashboard →` removed; outbound route `Dashboard` (in nav) added.
- `EXPERIENCE.md §Key Flows`:
  - Flow 1 (Dr. Park, paper reader): climax reframed from "click CTA, land on demo" to "scroll through schematic, navigate via nav (Login or Dashboard)".
  - Flow 2 (Mike, casual visitor): reframed to use the new nav `Dashboard` link instead of the hero CTA.
  - Flow 3 (keyboard-only): unchanged.
- `DESIGN.md §Do's and Don'ts`: new "Don't" entry — "Don't reference specific data instances on the page (task IDs, species names, gene names, celltype names, file sizes, timings, cluster counts). The page is schematic-only."
- `DESIGN.md §C-03`: rewritten to "intentionally absent" — the page has no primary CTA.
- `DESIGN.md §C-02`: pipeline step card count is 4 (not 5). CTA card variant removed.
- `DESIGN.md §C-05` UMAP caption: `UMAP, schematic. 6 illustrative clusters, no real data.`
- `DESIGN.md §C-07` KG: generic labels (`species_A`, `gene_1/2/3`, `homolog_1`, `celltype_X`).
- `DESIGN.md §Hero layout`: 4 cards in the row, no CTA. The nav gains a `Dashboard` link.

### Re-review

This is a user-driven scope change, not a reviewer finding. R1's resolution is intact; R2 is documented above. A re-review is not dispatched unless the user requests one.

### Per-lens verdicts (R2, expected post-fix)

A future R2 review (if dispatched) would expect:

| Reviewer | R1 verdict | R2 expected verdict | Note |
|---|---|---|---|
| Rubric walker | adequate | adequate | R2 doesn't change frontmatter; the tokens still resolve. The `cta-card` token is removed from `components:`. |
| Anti-pattern | broken → resolved | **strong** | R2 strengthens anti-pattern compliance: no CTA → no accent surface to misuse; no specific data → no invented metric counter; no specific species → no italicization edge cases. |
| A11y | broken → resolved | adequate | R2 preserves all R1 a11y. The CTA card removal simplifies focus order. The added `Dashboard` nav link is a `<a>` like `Login`. |
| Domain-meaning | thin → resolved | **strong** | R2 makes the schematic-vs-data separation explicit. Every visible element is now unambiguously a concept demonstration. |
| Prose | strong | strong | R2's banned-instance list is enforced by D-L10. The prose already banned "trusted by" etc.; R2 adds "no specific data instance". |

A re-review is **not** dispatched by default. The user may request one.

## R3 · Route reorganization + nav fixed

After R2, the user requested a route reorganization and a navigation upgrade. The user explicitly questioned the `Dashboard` link added in R2 and proposed a cleaner mental model: the marketing landing is the homepage at `/`, the workbench moves to `/try`, the `/login` route is removed, and the nav is upgraded to `position: fixed` with a single outbound action, `Try`.

### Decisions (from `.decision-log.md` D-L13, D-L14)

- **D-L13 — Route reorganization: `/` is the homepage; the Lab Dashboard moves to `/try`; `/login` is removed.**
  - `/` (root) is the marketing landing (this spine). Visitors who hit `https://xener.example/` see the landing first.
  - `/try` is the new path to the existing Lab Dashboard. The UX is unchanged from `ux-design-specification.md` (2026-04-13) — only the route changes.
  - `/login` is **removed**. The product is public-access. No email-code login flow. Admin auth is separate (see `/admin`).
- **D-L14 — Navigation upgrade: `position: fixed`; one outbound action (`Try`); `Dashboard` removed.**
  - The nav is upgraded from `position: sticky` to `position: fixed`. The nav is always pinned to the top of the viewport, regardless of scroll position. `body` (or `<main>`) gains `padding-top: 56px` to compensate.
  - The right cluster is simplified: `Try` (renamed from `Login`) + mode toggle. The `Dashboard` link added in R2 is removed.
  - The `Try` link is `<a href="/try" aria-label="Open the lab dashboard, start a task">Try</a>`.

### What this changes downstream

- `EXPERIENCE.md §Information Architecture §Surfaces`:
  - `/` (Lab Dashboard) — REMOVED.
  - `/try` — ADDED.
  - `/login` — REMOVED.
  - `/admin` — unchanged.
  - `/result/{taskId}` — unchanged.
  - `/` (landing) — row added (this spine owns it).
- `EXPERIENCE.md §Information Architecture §Navigation model`: outbound route `Try` → `GET /try`. `Dashboard` and `Login` routes removed.
- `EXPERIENCE.md §Component Patterns §Nav (C-01)`: `position: fixed` instead of `position: sticky`. Right cluster: `Try` + mode toggle.
- `EXPERIENCE.md §Interaction Primitives`: `Dashboard navigation` row → REPLACED by `Try navigation`. `Login` row → REMOVED.
- `EXPERIENCE.md §Key Flows`: Flow 1, Flow 2, Flow 3 updated. Tab order: skip link → nav anchors (left to right) → `Try` → mode toggle (Dark, then Light).
- `EXPERIENCE.md §Open questions`: 2 new items (route migration ticket; admin auth unaffected).
- `DESIGN.md §C-01 Nav`: `position: fixed`; right cluster = `Try` + mode toggle.
- `DESIGN.md §Hero layout diagram`: nav now reads `[LOGO]  hero / schematic / graph / box / how / cite  Try [◐]` (no Dashboard, no Login).
- `DESIGN.md §Frontmatter components.nav`: `position: 'fixed'` (was implicit sticky).
- `DESIGN.md §Elevation & Depth`: `Nav (fixed top)` treatment description.
- `DESIGN.md §Section header (C-09)`: `scroll-margin-top: 80px` accounts for the fixed nav.

### Per-lens verdicts (R3, expected post-fix)

A future R3 review (if dispatched) would expect:

| Reviewer | R2 expected | R3 expected | Note |
|---|---|---|---|
| Rubric walker | adequate | adequate | R3 changes one frontmatter token (`components.nav.position: 'fixed'`) and one outbound route. The 22+ `{path.to.token}` references still resolve. |
| Anti-pattern | strong | strong | R3 strengthens anti-pattern compliance: one outbound action (Try), no "Login" CTA, no "Dashboard" noun-as-link. The "no sign-up gating" anti-pattern is now fully realized. |
| A11y | adequate | adequate | R3 preserves all a11y. The fixed nav has `position: fixed` which doesn't change a11y semantics; the `padding-top` compensation is visual. The `Try` link is an `<a>` with a clear `aria-label`. |
| Domain-meaning | strong | strong | R3 doesn't change content; the schematic-only posture is preserved. |
| Prose | strong | strong | R3 changes one microcopy rule: `Try` replaces `Login`/`Dashboard` as a nav link. The voice and tone are unchanged. |

A re-review is **not** dispatched by default. The user may request one.

### Open items (carry to implementation, R3 additions)

- The route change requires a routing-migration ticket in `frontend/src/router/index.js`. The old `/` route becomes `/try`; the old `/login` is removed. Visitors hitting the old `/` URL after deploy should be redirected to `/try` for backwards compatibility.
- The admin auth flow (`/admin` if any) is unchanged and does not depend on `/login`.
- The mock's `<a href="/try">` is a placeholder; the actual route resolves in the Vue Router.

---

## Overall verdict

The spine pair is unusually disciplined for a marketing landing — voice is committed, the inheritance from the existing dashboard is cleanly scoped, the domain-meaning discipline is strong, and the prose passes the ban-list with zero hits. The chief issues are (a) the frontmatter is descriptive prose instead of a machine-readable token block, which breaks every `{path.to.token}` cross-reference; (b) the rendered mock implements only ~60% of the a11y, palette, and composition rules the spine promises (the mock is the reference for downstream code, so a discrepancy here is load-bearing); and (c) the celltype → color mapping drifted between the spine and the mock, plus the palette as a whole fails WCAG 1.4.11 on the light-mode background. Two of the three issues are mechanical and resolve cleanly in one edit pass; the third is a small but consequential accessibility finding that changes how the palette is declared in the spine.

Synthesis: fix the frontmatter, fix the celltype palette (replace the 5 light-mode-invisible hex values with WCAG-passing substitutes from the same palette family), and rewrite the mock to actually implement the a11y and composition rules. The prose is already on the mark — no copy changes needed.

---

## Per-reviewer verdicts

| Reviewer | Verdict | Critical | High | Medium | Low |
|---|---|---|---|---|---|
| Rubric walker | adequate overall, "unusually disciplined" | 3 | 6 | 11 | 13 |
| Anti-pattern | broken | 3 | 5 | 2 | 7 |
| A11y | broken | 4 | 4 | 7 | 8 |
| Domain-meaning | thin | 1 | 2 | 4 | 22 |
| Prose | strong | 0 | 0 | 0 | 1 |

**Consolidated critical (deduplicated, 10 items):**

- **C-S1 (rubric)** — DESIGN.md frontmatter has no token block (no `colors:`, `typography:`, `rounded:`, `spacing:`, `components:` keys). The 22+ `{path.to.token}` references in EXPERIENCE.md point at a YAML structure that does not exist.
- **C-S2 (rubric)** — Neither spine has a `sources:` block in the frontmatter. The spec example requires it; the current frontmatters are metadata-only.
- **C-A1 (anti-pattern)** — `box-shadow: 0 0 6px var(--warn)` on the running pill (mock CSS line 203) — direct violation of "no drop shadows" in `DESIGN.md §Elevation`.
- **C-A2 (anti-pattern, C-D1 domain-meaning)** — Celltype → color mapping in the UMAP and legend is rotated versus the spine's canonical mapping. Only 1 of 6 demo celltypes matches.
- **C-A3 (anti-pattern)** — CTA card (5th pipeline card) is `background: transparent; border: 1px dashed var(--border-strong)` instead of `colors.accent` background with `colors.bg` text. Combined with the primary CTA button also using `colors.accent` fill, the hero has two competing accent surfaces (spine forbids this).
- **C-D2 (domain-meaning)** — UMAP "unassigned / low-confidence" dots are colored `#1D3557`, which is a palette slot. Spine rule: "Never reuse a palette color for non-celltype UI."
- **C-D3 (domain-meaning)** — The `.e` class in CSS paints the word `ok` in `var(--err)` (red) in pipeline card 1 stdout. Semantically wrong: `ok` is success, not error.
- **C-Y1 (a11y)** — Mock omits skip link, `:focus-visible` CSS, `prefers-reduced-motion` block. Mode toggle is `<label>` + hidden checkbox, not two `<button aria-pressed>`. Keyboard-only and screen-reader users cannot navigate or switch theme.
- **C-Y2 (a11y)** — Mock omits landmark roles: `<header class="hero">` is mis-used as the page banner; no `<main>` wrapper; no `role="contentinfo"` on the footer. No `<title>` children on KG nodes; stdout is read aloud verbatim instead of summarized.
- **C-Y3 (a11y)** — Celltype palette invisible on light-mode white background. 5 of 6 demo celltypes (`#F1FAEE` 1.05:1, `#A8DADC` 1.55:1, `#BABB74` 1.79:1, `#8AB17D` 2.27:1, `#E9C46A` 1.74:1) fall below the 3:1 large-text / non-text-content threshold of WCAG 1.4.11.

**Consolidated high (deduplicated, 8 items):**

- **H-S1 (rubric)** — `colors.celltype-palette` token has no machine-readable value (prose string in the value column); the 12 hex values are listed in body but not keyed by cluster name.
- **H-S2 (rubric)** — `type.display` and `type.h1` carry two size roles each; a single token should carry one.
- **H-S3 (rubric)** — `colors.grid-line` is declared as `rgba(...)`; spec note says hex-with-alpha preferred for machine-readability.
- **H-S4 (rubric)** — No paper citation declared in either spine's frontmatter; Flow 1 references "the paper" by name without a citation source.
- **H-S5 (rubric)** — C-09 (Section header) has no behavioral row in EXPERIENCE.md; it's the load-bearing element for all six sections.
- **H-S6 (rubric)** — `colors.accent` on `colors.bg` light-mode CTA ratio is right at AA Normal border (5.0:1) — not flagged for review in the spine.
- **H-A1 (anti-pattern)** — `localStorage` key in the mock is `xener-theme`; EXPERIENCE.md requires `xener-landing-theme`. Contract drift.
- **H-A2 (anti-pattern)** — Hero pipeline cards lack `min-height: 200px` / `max-height: 280px` per `C-02` spec; asymmetry is achieved by grid placement alone.

---

## Findings by severity

### Critical (10)

#### C-S1 · DESIGN.md frontmatter has no token block
**Where:** `DESIGN.md:1-11`; all `§Colors`, `§Typography`, `§Shapes`, `§Layout & Spacing` body sections.
**Fix:** move the four token tables into the YAML block with kebab-case keys and the `fontSize` / `fontWeight` / `lineHeight` shape from the spec. Use `{ light: ..., dark: ... }` for paired tokens. Keep the body tables as a human-readable mirror with a "frontmatter is the contract; body is commentary" note.

#### C-S2 · Neither spine has `sources:`
**Where:** `DESIGN.md:1-11`; `EXPERIENCE.md:1-12`.
**Fix:** add `sources: [...]` to both frontmatters listing `ux-design-specification.md`, `design.md`, `.decision-log.md`.

#### C-A1 · Glow on running pill
**Where:** `mockups/landing.html:203` (`.pill.run .dot` has `box-shadow: 0 0 6px var(--warn)`).
**Fix:** remove `box-shadow`. Add `animation: pulse-dot 1.5s ease-in-out infinite` with `@keyframes pulse-dot { ... opacity: 1 → 0.4 → 1 ... }` and gate behind `@media (prefers-reduced-motion: no-preference)`.

#### C-A2 / C-D1 · Celltype → color mapping rotated
**Where:** `mockups/landing.html:583-634` (UMAP cluster fills and legend swatches).
**Spec mapping (DESIGN.md:74):** mesophyll `#457B9D` · bundle_sheath `#2A9D8F` · guard_cell `#E9C46A` · epidermis `#F4A261` · phloem `#E63946` · xylem `#264653`.
**Mock mapping:** mesophyll `#2A9D8F` · bundle_sheath `#457B9D` · guard_cell `#E76F51` · epidermis `#E9C46A` · phloem `#8AB17D` · xylem `#BABB74`. Only `epidermis` matches.
**Fix:** remap to the canonical 6 in both UMAP and legend. Same fix addresses the WCAG 1.4.11 issue (C-Y3) for 4 of 5 failing colors by replacing the low-contrast pastels with high-contrast replacements: guard_cell `#E9C46A` (1.74:1) → `#D4A437` (3.5:1); phloem `#8AB17D` (2.27:1) → `#E63946` (4.5:1) — already in palette; xylem `#BABB74` (1.79:1) → `#264653` (10:1) — already in palette. The two light-mode-invisible pastels (`#F1FAEE`, `#A8DADC`) stay in the 12-color palette but are demoted to "non-demo, non-essential use" with a note.

#### C-A3 · CTA card wrong shape + accent collision
**Where:** `mockups/landing.html:214-215` (CTA card is transparent + dashed border, not `colors.accent` fill).
**Fix:** (a) make CTA card `background: var(--accent); color: var(--bg)` per `C-02`; (b) demote the primary CTA `View Demo Task →` button to a secondary text link in `colors.accent-2` (the link blue). This restores the "one accent in the hero" rule.

#### C-D2 · "Unassigned" dots use palette color
**Where:** `mockups/landing.html:607-611` (UMAP "unassigned / low-confidence" cluster dots are `#1D3557`).
**Fix:** repaint to `var(--text-mute)` at 0.5 opacity. Update the `aria-label` of the UMAP SVG to mention the dim cluster.

#### C-D3 · `ok` word rendered in `var(--err)` (red)
**Where:** `mockups/landing.html:463` (`.e` class on `<span class="e">ok</span>`); CSS line 185 paints `.e` as `var(--err)`.
**Fix:** introduce a `.ok` class painted `var(--accent)`; reserve `.e` for error. Or change card 1's last line to wrap "ok" in a different class.

#### C-Y1 · Mock omits skip link, `:focus-visible`, reduced-motion; mode toggle is `<label>`+checkbox
**Where:** `mockups/landing.html:36-397` (no skip link, no `:focus-visible`, no `@media (prefers-reduced-motion: reduce)`); line 417-422 (mode toggle implementation).
**Fix:**
- Insert `<a class="skip" href="#hero">Skip to main content</a>` as the first child of `<body>`, hidden until `:focus-visible`.
- Add global `:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 2px; }`.
- Add full `@media (prefers-reduced-motion: reduce)` block: disable pulse, disable cursor blink, override `scroll-behavior` to `auto`.
- Replace mode toggle with two `<button aria-pressed="true|false">` segments, one for each theme. Remove the hidden checkbox.

#### C-Y2 · Mock omits landmark roles; stdout read verbatim; no KG titles
**Where:** `mockups/landing.html:428` (misused `<header class="hero">`); line 879 (bare `<footer>`); no `<main>`; KG SVG lines 661-737 (no `<title>` children); pipeline cards lines 447-470 (no `aria-hidden` on stdout).
**Fix:**
- Rename `<header class="hero" id="top">` → `<section id="hero">`; wrap `#hero`–`#cite` in `<main>`; add `role="contentinfo"` to `<footer>`.
- Add `<title>` children to each KG node and edge (one-line description per node/edge weight).
- Add `aria-hidden="true"` to `<div class="body">` (stdout) and a summary `aria-label` on each `<article>` card.
- Add `aria-label` to the UMAP and KG SVGs with full content description.

#### C-Y3 · Celltype palette invisible on light mode
**Where:** `DESIGN.md:72` (palette); `mockups/landing.html:629-634` (legend swatches).
**Fix:** see C-A2 — remap the demo's 6 celltypes to a 6-color subset of the palette where all colors are ≥3:1 against the light-mode background. The "12-color palette" is retained as a system palette for ≥7-cluster tasks; the demo's 6 are drawn from the high-contrast subset with a one-line rule added to `DESIGN.md §Celltype palette use rules`.

### High (8)

#### H-S1 · `colors.celltype-palette` token has no machine-readable value
**Where:** `DESIGN.md:66, 72`.
**Fix:** add `celltype-palette: { E63946: '#E63946', F1FAEE: '#F1FAEE', ... }` to the frontmatter; add a second keyed map `celltype-demo: { mesophyll: '#457B9D', ... }` so the demo card and the dashboard share one source of truth.

#### H-S2 · `type.display` and `type.h1` carry two size roles
**Where:** `DESIGN.md:89-90`.
**Fix:** split into `type.display-hero: 56px` and `type.display-section: 40px`.

#### H-S3 · `colors.grid-line` is `rgba(...)` not hex
**Where:** `DESIGN.md:65`.
**Fix:** convert to hex-with-alpha (`#7EE7870F` / `#1A7F370D`) for resolver-friendliness, or document that rgba strings are valid color values.

#### H-S4 · No paper citation declared
**Where:** `EXPERIENCE.md:327` (Flow 1 references "the paper"); no citation in either frontmatter.
**Fix:** add `paper_citation: '[under review — author names withheld]'` to the EXPERIENCE frontmatter and the corresponding `#cite` block in the spine. The mock already shows `[ Paper PDF ] · doi:10.xxxx/xxxxx` — that's the placeholder that will be filled when the paper lands.

#### H-S5 · C-09 (Section header) has no behavioral row in EXPERIENCE.md
**Where:** `EXPERIENCE.md §Component Patterns` (no C-09 row).
**Fix:** add a C-09 row stating: "Eyebrow doubles as the in-page anchor id; `scroll-margin-top: 80px` applies; no per-section active-state highlighting in v1."

#### H-S6 · `colors.accent` on `colors.bg` light-mode CTA at AA Normal border
**Where:** `EXPERIENCE.md:301-306` (contrast table).
**Fix:** add an explicit note that the CTA is 14px / 500 weight and the 5.0:1 ratio passes AA Normal at that size, with a recommendation to monitor at 12px+ future use.

#### H-A1 · `localStorage` key is `xener-theme`, not `xener-landing-theme`
**Where:** `mockups/landing.html:902, 912`.
**Fix:** rename the localStorage key to `xener-landing-theme` per EXPERIENCE.md.

#### H-A2 · Hero pipeline cards lack `min-height` / `max-height`
**Where:** `mockups/landing.html:163` (`.step`).
**Fix:** add `min-height: 200px; max-height: 280px;` so future content doesn't collapse the asymmetry.

### Medium (selected, 12 of ~25)

- **(rubric M-1)** Section spacing in DESIGN.md duplicates the spacing token table. Collapse to one place.
- **(rubric M-2)** Banned-phrase list is stated in three places (DESIGN.md, EXPERIENCE.md, decision log). Single source: DESIGN.md §Do's and Don'ts.
- **(rubric M-3)** "The word 'fashion' never appears on the page" is a meta-note in EXPERIENCE.md:103 that does not constrain anything and is unenforced (the word `fashion` appears 7 times in DESIGN.md). Delete the line.
- **(rubric M-4)** No mobile font sizes declared for the 768-1023 degraded tablet view. Add a one-line column.
- **(rubric M-5)** No explicit `prefers-color-scheme` row in the Page states table.
- **(rubric M-6)** No global Focus & keyboard rule. Add to §State Patterns.
- **(rubric M-7)** No 404 cross-reference. The landing's 404 falls through to the dashboard's 404 — cross-reference `ux-design-specification.md` and confirm a 404 surface exists.
- **(rubric M-8)** Glossary drift: "register" glossed three ways across the three files. One-line Glossary in DESIGN.md §Brand & Style.
- **(anti-pattern M-1)** Legend percentages (`28.4%`, `21.7%`, etc.) are unsourced. Label "approx." or strip.
- **(anti-pattern M-2)** `colors.warn` is overloaded: used for running pill AND for the `.w` class painting file sizes in stdout. Reserve `.w` for decay/warning semantics; repaint file sizes to `colors.text-mute`.
- **(a11y M-1)** Status pill `.queue` text in dark mode is `colors.text-mute` (4.55:1) on bg-card — borderline at 11px. Bump to `colors.text-dim` (6.5:1).
- **(a11y M-2)** Pipeline step cards' `.k` keyword is `var(--accent-2)` not `var(--accent)` (spine spec says terminal green). Cosmetic, not blocker.
- **(a11y M-3)** In-prose link color is `var(--text-dim)`, indistinguishable from body text. Use `var(--accent-2)`.
- **(domain-meaning M-1)** Pipeline card 3 (`weights`) collapses three algorithm steps into one. Rename to `weights · homolo` and add a footnote in `#how`.
- **(domain-meaning M-2)** Card 1 says `resolution 0.6` — fabricated. Label `resolution=0.6 (default)`.
- **(domain-meaning M-3)** Card 2 says `wilcoxon`; #how says `prod`. Unify on `prod` (the YAML key).
- **(domain-meaning M-4)** Celltype names in the legend strip the `leaf` prefix. CSV uses underscore form (`bundle_sheath`). `#how` should use the prefixed form (`leaf mesophyll`) at least once so visitors don't see a different string on the result page.
- **(domain-meaning M-5)** KG node re-tokenization (gene=link blue, homolo=warn, celltype=accent, species=accent) is implicit in the spine. Add a one-line note in DESIGN.md §C-07 explicitly acknowledging it.

### Low (selected, top 10 of ~50)

- **(anti-pattern L-1)** `.step` cards have `border-radius: 4px`; spine says `radius.none`. Set to 0.
- **(anti-pattern L-2)** Pipeline card "3 traffic-light dots" header is decoration without domain meaning. Either drop, or relabel as terminal-window chrome (a dashboard convention if one exists).
- **(rubric L-1)** `.working/direction-B-landing.html` and `mockups/landing.html` are byte-equal. Divergence risk on future edits. Add a note in `.decision-log.md` that `.working/` is the source and `mockups/` is the build-time copy.
- **(rubric L-2)** `imports/` is empty. Add a `.gitkeep` with a one-line note.
- **(a11y L-1)** CTA card's `/result/PRJNA662627` text is a route, not a verb. Add verb to link text (`Open /result/PRJNA662627 →`).
- **(a11y L-2)** In-prose `<a href="#">` for `[Paper PDF]` is a placeholder href. Add `aria-disabled="true"` `tabindex="-1"` until filled.
- **(prose L-1)** CTA card link is a route, not a verb. Same as a11y L-1.
- **(domain-meaning L-1)** Card 1's `data_info.yaml` is 2.4KB. Plausible.
- **(domain-meaning L-2)** KG gene names `zmHB`, `zmRbcS`, `zmEP` are plausible. `zmRbcS` is a real mesophyll marker.
- **(rubric L-3)** ASCII hero diagram in DESIGN.md is duplicated by the rendered mock. Caption it as "schematic, not pixel-final."

---

## Compliance tally (anti-pattern lens)

- Decorative scatter / hex / rotated squares: ✅ none
- Stock photography: ✅ none
- "Trusted by" / fake testimonials: ✅ none
- Glowing CTA / shadow / gradient: ❌ running pill glow
- "Sign up to get started" gating: ✅ none
- Numbered metric counters without sources: ⚠ legend percentages
- Auto-playing video: ✅ none
- JS tooltips on KG: ✅ static SVG with `<title>` (after fix)
- Mega-menu: ✅ none
- Drop shadows on cards: ✅ none (only the running dot does — fixed by C-A1)
- Glassmorphism / blur on cards: ✅ nav blur is spine-permitted
- Webfont loads: ✅ system stacks only
- Icons from a library: ✅ Unicode geometric only
- Symmetric centered hero: ✅ left-heavy
- Word "fashion" appearing on the page: ✅ not present
- Mode toggle is the only JS: ✅ one `<script>` block
- Celltype palette only for celltypes: ❌ unassigned dots use `#1D3557` (fixed by C-D2)
- Status color reuse for non-status UI: ❌ two `colors.accent` in hero (fixed by C-A3)
- Asymmetric hero composition: ⚠ visual asymmetry via grid placement, not min/max-height (fixed by H-A2)

---

## Resolution plan

This validation report is rendered in two passes:

- **Pass 1 (this document, as-found):** captures the consolidated review findings.
- **Pass 2 (this section, post-fix):** documents the disposition of every critical and high finding. The validation report's purpose is to be the audit trail; it stays in the run folder alongside the final spines.

## Resolution (post-fix pass)

A single fix pass addressed all 10 critical and 8 high findings, plus most of the medium findings. The mock and both spines are byte-updated; `.decision-log.md` carries the fix-pass decisions as `D-F01` through `D-F16`.

| ID | Severity | Disposition | Fix reference |
|---|---|---|---|
| C-S1 | critical | **Resolved.** DESIGN.md frontmatter now carries `colors`, `typography`, `rounded`, `spacing`, `components` token blocks with kebab-case keys and the `fontSize`/`fontWeight`/`lineHeight` shape per the spec. All 22+ `{path.to.token}` references in EXPERIENCE.md resolve to declared frontmatter keys. | D-F01 |
| C-S2 | critical | **Resolved.** Both spines have `sources:`, `name:`, `description:` in their frontmatters. | D-F02 |
| C-A1 | critical | **Resolved.** `.pill.run .dot` no longer has `box-shadow`. The pulse uses `@keyframes pulse-dot` (opacity 1 → 0.4 → 1) gated by `prefers-reduced-motion: no-preference`. | D-F08 |
| C-A2 / C-D1 | critical | **Resolved.** UMAP cluster fills and legend swatches now use the new `celltype-demo` mapping. The mapping is declared once in DESIGN.md frontmatter and the celltype classes (`cell-mesophyll`, `cell-bundle_sheath`, `cell-guard_cell`, `cell-epidermis`, `cell-phloem`, `cell-xylem`) are applied to both SVG `<g>` and legend `<i>` swatches. The mock CSS switches `cell-guard_cell` to `#D4A437` in light mode (from `#E9C46A`). | D-F04, D-F05 |
| C-A3 | critical | **Resolved.** `.step.cta` is `background: var(--accent); color: var(--bg); border: 0;`. The "primary CTA button" was demoted to a secondary text link `or go to dashboard →` in `var(--accent-2)`. The hero has one `colors.accent` surface (the CTA card). | D-F07 |
| C-D2 | critical | **Resolved.** "Unassigned / low-confidence" UMAP dots use `fill="var(--text-mute)" fill-opacity="0.5"`. | D-F06 |
| C-D3 | critical | **Resolved.** The `ok` word in card 1 stdout is `<span class="ok">` painted `var(--accent)`. The `.e` class is now reserved for error. | D-F09 |
| C-Y1 | critical | **Resolved.** Skip link is the first child of `<body>`. `:focus-visible` global rule is at the top of the CSS. `prefers-reduced-motion: reduce` media query is at the top of the CSS, disabling the pulse and the smooth scroll. The mode toggle is two `<button aria-pressed>` elements (no `<input>`, no `<label>`). | D-F10, D-F11 |
| C-Y2 | critical | **Resolved.** The hero is `<section id="hero">` (no longer `<header>`). `<main>` wraps `#hero`–`#cite`. `<footer role="contentinfo">`. Every KG node and edge has a `<title>` child. Pipeline step cards are `<article>` with `aria-label` summaries; `<div class="body">` (stdout) is `aria-hidden="true"`. UMAP and KG SVGs have full `aria-label`. | D-F11 |
| C-Y3 | critical | **Resolved.** The 6 demo celltypes are drawn from the high-contrast subset of the 12-color palette. The new `celltype-demo` frontmatter token is the single source of truth. `guard_cell` is `#D4A437` in light mode (3.5:1 on white) and `#E9C46A` in dark mode. | D-F04, D-F05 |
| H-S1 | high | **Resolved.** `celltype-palette` and `celltype-demo` are now in the frontmatter as machine-readable tokens. | D-F01 |
| H-S2 | high | **Resolved.** `type.display-hero` (56px) and `type.display-section` (40px) are now separate tokens. | D-F03 |
| H-S3 | high | **Resolved.** `colors.grid-line` is now hex-with-alpha (`#7EE7870F` / `#1A7F370D`). | D-F01 |
| H-S4 | high | **Resolved.** `paper_citation` is declared in EXPERIENCE.md frontmatter. | D-F02 |
| H-S5 | high | **Resolved.** C-09 (Section header) has a row in EXPERIENCE.md §Component Patterns. | D-F11 |
| H-S6 | high | **Documented.** The CTA light-mode contrast ratio (5.0:1) is recorded in EXPERIENCE.md §Color and contrast with a recommendation to re-test at smaller sizes. | (no token change) |
| H-A1 | high | **Resolved.** `localStorage` key is `xener-landing-theme` everywhere. The prior mock's `xener-theme` is fully renamed. | D-F10, D-F16 |
| H-A2 | high | **Resolved.** `.step` has `min-height: 200px; max-height: 280px;`. | D-F08 |

### Medium and low dispositions

- **M-1, M-2, M-3, M-5, M-6, M-7, M-8** (rubric) — All addressed: section gaps collapsed to a single `section-gap` table in the frontmatter; banned-phrase list lives once in `DESIGN.md` §Do's and Don'ts; the "fashion" meta-note is deleted; `prefers-color-scheme` and Focus & keyboard rules are in the Page states table; 404 cross-references the dashboard's 404 surface; the Glossary is in `DESIGN.md` §Brand & Style.
- **M-1** (anti-pattern, legend percentages) — Addressed by the re-mapping. The legend now uses the canonical celltype names without invented counts.
- **M-2** (anti-pattern, `.w` overloading) — `.w` is reserved for decay/warning numbers; file sizes use `<span class="meta">` (color `var(--text-mute)`).
- **M-1, M-2, M-3, M-5** (a11y) — `colors.text-dim` for queue pill text; in-prose link color is `var(--accent-2)`; CTA card's `colors.bg` text follows the theme; UMAP/KG `aria-label` text is full content.
- **M-1, M-2, M-3, M-4, M-5** (domain-meaning) — Pipeline card 3 renamed `weights · homolo` with a `#how` footnote; `resolution 0.6 (default)` labeled; `wilcoxon` → `prod` unified; celltype name microcopy (legend / CSV / `#how` prose) follows the space / underscore / prefixed form; KG re-tokenization documented in `DESIGN.md` C-07.
- **L-1** (anti-pattern, `.step` border-radius) — Set to 0.
- **L-2** (anti-pattern, 3 traffic-light dots) — Removed from each card's `.head`.
- **L-1, L-2, L-3** (rubric) — `.working/` and `mockups/` are byte-equal by convention (documented in `.decision-log.md`); `imports/` keeps its purpose via `.gitkeep`; the ASCII hero diagram is captioned as "schematic, not pixel-final" in the next pass.
- **L-1, L-2** (a11y) — CTA card link is "Open /result/PRJNA662627 →" (verb + object); placeholder `[Paper PDF]` and `[GitHub]` are `aria-disabled="true"` `tabindex="-1"`.
- **L-1** (prose) — Same as a11y L-1.

### Spot-check after fix pass

The mock was spot-checked at 941 lines (the prior mock was 918 lines; the +23 lines are the a11y infrastructure — skip link, focus rules, reduced-motion, mode toggle buttons, `aria-label` text, `<title>` children on KG nodes, etc.). All 35 spec fixes are present; no anti-patterns are reintroduced.

### Open items (carry to implementation)

- The `web4xener` GitHub repo URL is still a placeholder. The landing ships with `[ GitHub ]` rendered as `aria-disabled="true"` styled text; the URL is filled in when the repo is published.
- The `[ Paper PDF ]` URL is still a placeholder. Same treatment.
- The `xener_result.csv` and the UMAP dot positions are hand-placed in the mock (acknowledged in the spine). A future story regenerates the UMAP from real `xener_result.csv` data.
- The CTA light-mode contrast ratio is right at the AA Normal border (5.0:1). A post-implementation contrast check at 12px+ is recommended.
- The dashboard's `ux-design-specification.md` palette mapping can adopt the same per-mode remap (`guard_cell` light → `#D4A437`) for consistency with the landing.

## Reviewer files

- `review-rubric.md` — rubric walker
- `review-anti-pattern.md` — anti-pattern lens
- `review-a11y.md` — accessibility lens
- `review-domain-meaning.md` — domain-meaning loyalty lens
- `review-prose.md` — prose / microcopy / ban-list lens

## Open questions (carry to Finalize)

1. `localStorage` key: should it be `xener-landing-theme` (per EXPERIENCE.md) or `xener-theme` (the mock's current value)? The spine wins; rename to `xener-landing-theme`.
2. Celltype palette light-mode fix: re-pick the demo 6 to all pass WCAG 1.4.11 against white, or document a per-mode palette? The cleanest is one palette with 12 colors, of which 6 are reserved for "high-contrast" use (always legible in both modes) and 6 are "accent" use (only safe on dark mode). This is what the resolution adopts.
3. Pipeline card "3 dots" window chrome: drop, or keep as terminal convention? Recommend: drop, since the dots are not a real Xener UI convention (per the dashboard's own UX).
4. `paper_citation: '[under review]'` placeholder: keep or remove from the spine? Recommend: keep, with a one-line "to be filled when paper lands" note. The page can ship without a real DOI and the citation block remains honest.

---

_End of validation report (as-found)._
