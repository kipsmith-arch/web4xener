# Anti-pattern Lens Review — web4xener (landing)

## Verdict
broken — The spine forbids a glow on the running pill and a solid `colors.accent` CTA card; the mock does the opposite of both. On top of that, the celltype → color mapping in the UMAP/legend is completely wrong versus DESIGN.md §Celltype palette, and the hero `h1` ships in `var(--sans)` instead of the `var(--mono)` `type.display` token. The bones are right, but the lock-violating items are visible.

## Findings

### Decoration
- **[critical]** Glow on the running-status dot via `box-shadow: 0 0 6px var(--warn)` (mock CSS line 203, `.pill.run .dot`). *Source:* `DESIGN.md §Elevation` says "No drop shadows. No glassmorphism. No blur on cards." and `EXPERIENCE.md` anti-patterns "Glowing CTA with shadow / gradient — breaks the terminal register." Even on a status pill, an outer glow is a glow. *Fix:* remove `box-shadow`; rely on the `colors.warn` border + pulsing dot alone (matches the "Status pill (running) — transparent fill, 1px `colors.warn` border, pulse animation on the dot" spec).
- **[low]** `backdrop-filter: blur(8px)` on `nav.top` (mock CSS line 82). *Fix:* none required — explicitly permitted by `DESIGN.md §Elevation` row "Nav (sticky)".

### Overclaim
- **[critical]** Celltype → color mapping in UMAP scatter (mock lines 583-634) and legend swatches is rotated versus `DESIGN.md §Colors → Celltype palette`. Spec mapping: mesophyll `#457B9D`, bundle_sheath `#2A9D8F`, guard_cell `#E9C46A`, epidermis `#F4A261`, phloem `#E63946`, xylem `#264653`. Mock maps: mesophyll `#2A9D8F`, bundle_sheath `#457B9D`, guard_cell `#E76F51`, epidermis `#E9C46A`, phloem `#8AB17D`, xylem `#BABB74`. `EXPERIENCE.md` §UMAP scatter requires the landing and the dashboard to render the same color for the same celltype. *Fix:* swap to the canonical mapping from the spine.
- **[low]** Percentages on the legend (`28.4%`, `21.7%`, `13.1%`, `16.5%`, `11.0%`, `9.3%`) are unsourced. The spine bans numbered metric counters without sources. These are not in the "10,000 cells" register but are still invented numbers. *Fix:* label the legend "approx." or strip the counts entirely; the spine's anti-pattern is "overclaim," and invented percentages sit on the same ledge.
- **[low]** `mockups/landing.html` line 873: `mailto:placeholder@example.invalid`. *Fix:* acceptable as a placeholder, but flagged because `EXPERIENCE.md` §Banned phrases bans placeholder text that doesn't resolve to a real artifact — `example.invalid` is a real reserved TLD per RFC 2606 so this is intentional. No fix required, but document that this is `.invalid` on purpose.

### Motion
- **[low]** Pulse animation on the running-status dot is not declared in the CSS. The `.pill.run .dot` uses `box-shadow: 0 0 6px var(--warn)` but no `@keyframes pulse` or `animation:` line is present. Spine §Pipeline step card requires the running pill to pulse 1.5s loop. *Fix:* remove the glow (per the critical finding above) and add `animation: pulse 1.5s ease-in-out infinite;` with a keyframes block; gate behind `@media (prefers-reduced-motion: no-preference)` to honor the reduced-motion rule.

### Code
- **[critical]** The only `<script>` block is the mode toggle (mock lines 898-916). No `onclick`/`onload`/`onerror` inline handlers in HTML. *Verdict:* compliant.
- **[high]** Theme toggle reads/writes `localStorage["xener-theme"]` (mock lines 902, 912). `EXPERIENCE.md §Cross-page state` and `§Mode toggle` require the key to be `xener-landing-theme`. The naming is a contract drift. *Fix:* rename the localStorage key to `xener-landing-theme` to match the spine.
- **[high]** Toggle initial state setting: `cb.checked = (root.getAttribute('data-theme') === 'light')` runs once on script load — before the read from `localStorage` on line 902, the CSS default is dark, and the checkbox reflects `checked === false`. After the script applies the saved `data-theme`, the checkbox state is updated, so the toggle visual agrees with the applied theme. *Verdict:* compliant after the localStorage rename.

### Composition
- **[critical]** Hero `h1` is styled `font-family: var(--sans)` (mock CSS line 128). The spine's `type.display` token (DESIGN.md §Typography) is `var(--mono)` weight 600, hero 56px. The mock uses 64px sans 600. This breaks the "type-weight contrast" lever (mono display next to sans body) which `DESIGN.md §Fashion, defined` and `§Brand & Style` call out as the primary fashion lever. The hero wordmark "Xener" *inside* the h1 is `var(--mono)` (line 134) — that token exists, but the surrounding h1 is sans, so the contrast goes the wrong direction. *Fix:* set `font-family: var(--mono)` on `.hero h1`, drop the size to 56px, keep weight 600.
- **[high]** Hero pipeline cards (`.step` blocks) have **no explicit `min-height` or `max-height`** — `DESIGN.md §C-02` requires `min-height: 200px, max 280px`. The grid uses asymmetric column widths (`1.35fr 1fr 1.15fr 0.95fr`) and `grid-row: 1 / span 2` on `.s1` and `.cta` to create the height asymmetry by placement rather than by content-driven height. The visual outcome is asymmetric (s1 is twice the height of s2/s3), so the *intent* of "different heights" is achieved — but not via the spec's prescribed min/max-height mechanism. *Fix:* add `min-height: 200px` (or 220px) and a `max-height: 280px` on `.step` so future content doesn't collapse the asymmetry, and so all 4 cards have a non-trivial floor.
- **[critical]** CTA card (5th hero card) is `background: transparent; border: 1px dashed var(--border-strong)` (mock CSS line 214-215). `DESIGN.md §C-02` explicitly requires the CTA card to be `colors.accent` background with `colors.bg` text — "the only inverted surface on the page." The mock instead makes it an empty, dashed-border outline. The PRIMARY CTA is the only other accent surface in the hero (the `View Demo Task →` button on line 142), so two things now fight for `colors.accent`. *Fix:* make the CTA card `background: var(--accent); color: var(--bg)` per spec. This also resolves the "Don't repeat the same color twice in the hero" rule, because the primary button should then drop its accent fill and become a secondary treatment (or be reworked to a text link, since the spec only allows *one* CTA fill).
- **[high]** Primary CTA button `View Demo Task →` uses `background: var(--accent); color: #0B0F14` (mock CSS line 142). Combined with the dashed CTA card above, both hero affordances reach for `colors.accent`. Per `DESIGN.md §Do's and Don'ts`: "Don't repeat the same color twice in the hero. The `colors.accent` belongs to one element (the CTA card); the `colors.warn` belongs to the running step." This rule is now broken. *Fix:* restore the CTA card to `colors.accent` background and demote the button to a secondary text link (`colors.accent-2` for the link blue), or recolor the button to a non-accent surface.
- **[low]** Pipeline card grid sets `border-radius: 4px` on `.step` (mock CSS line 163). Spine §Shapes says pipeline step cards are `radius.none` (0px). The mock applies radius to *all* `.step` cards including the CTA card. *Fix:* set `border-radius: 0` on `.step`, keep `border-radius: 4px` only on `.pill`, `.btn-primary`, `.theme-toggle`, `.box-col`, `.legend`, `.umap-card`, `.graph-card`, `.csv-preview`, `.cite` (i.e. the non-pipeline surfaces the spine already calls out as 4px-radius).
- **[low]** CTA card uses `var(--accent)` on `.arrow` and on `a.go` (mock CSS lines 219, 222). After the fix above (CTA card becomes accent-filled, text becomes `var(--bg)`), these inner accents need to be inverted too. *Fix:* after restoring CTA card to filled accent, change `.step.cta .arrow` and `.step.cta a.go` to `color: var(--bg)`.

### Other
- **[medium]** `colors.warn` is used for the running pill border, the running dot, the homolo node in the SVG (line 714, 732), AND for the `.out .w` class (mock CSS line 184) which paints file sizes and durations in stdout (`~214MB`, `~38MB`, `~42s`, `~18s`). The spec assigns `colors.warn` to `running`, `queued`, **decay warnings** — i.e. status semantics. Using it for file-size stdout values conflates a status token with a numeric-formatting token, and the same `.w` class also paints a real decay-related value (`resolution 0.6`). *Fix:* reserve `.w` for decay/time-warning semantics (e.g. the `λ = 0.7` decay value and the `resolution 0.6` warn flag); repaint file sizes to `colors.text-mute` (or `colors.text`) and let `.w` mean "this is a decay/warning number" only.
- **[medium]** SVG node fills use `var(--bg-card)` for the species root, gene, homolo, and celltype rectangles (mock SVG lines 695, 702, 705, 708, 714, 721) — these are flat-fill rectangles representing KG nodes. This is a literal "diagram of the algorithm," so it satisfies `DESIGN.md D-L08 §Domain-meaning discipline` (KG concept). *Verdict:* compliant.
- **[low]** The hero pipeline stdout uses `var(--accent)` for the `$` prompt glyph (mock CSS line 180). Spine §Do's and Don'ts allows `colors.accent` for "code keywords" — `$` is a shell prompt, not a keyword. *Verdict:* acceptable; a `$` prompt is a register-consistent decoration, and `EXPERIENCE.md §Component Patterns → KG SVG` shows the same precedent. No fix.

## Compliance

| Forbidden item | Status | Notes |
|---|---|---|
| Decorative scatter dots, hexagons, rotated squares | ✅ | No scatter/hex/squares used as decoration; UMAP dots are domain-meaning (cell positions) per D-L08. |
| Stock photography (scientists / lab / DNA helix) | ✅ | None. |
| "Trusted by" logo wall | ✅ | None. |
| Testimonial cards with stock headshots | ✅ | None. |
| Glowing CTA with shadow / gradient | ❌ | `box-shadow: 0 0 6px var(--warn)` on `.pill.run .dot` (line 203). |
| "Sign up to get started" gating | ✅ | CTA goes to `/result/PRJNA662627` — no signup wall. |
| Numbered metric counters without sources | ⚠ | Legend percentages (28.4% / 21.7% / 13.1% / 16.5% / 11.0% / 9.3%) are invented; not the `10,000 cells` pattern but on the same ledge. |
| Auto-playing video | ✅ | None. |
| Tooltips via JS on the KG SVG | ✅ | Static SVG, no JS. |
| Mega-menu in the nav | ✅ | Flat anchors only. |
| Drop shadows on cards | ✅ | No card has a drop shadow. (Only the running dot does — see above.) |
| Glassmorphism / blur on cards | ✅ | Nav blur is spine-permitted; no card blur. |
| Webfont loads | ✅ | System stacks only (`--mono: ui-monospace, "JetBrains Mono", Menlo, Consolas, monospace` and `--sans: -apple-system, "Inter", "Helvetica Neue", Arial, sans-serif`). |
| Icons from a library | ✅ | Unicode geometric only (`→`, `·`, `◐`, `●`, `○`, `↑`). |
| Symmetric, centered hero | ✅ | Hero is left-heavy; pipeline cards and CTA sit on a left-anchored grid; `display: flex` rows are `flex-start` or `align-items: center` on the row, not `justify-content: center` for content. |
| The word "fashion" appearing on the page | ✅ | Not present in the mock. |
| Mode toggle is the only JS on the page | ✅ | One `<script>` block (theme toggle); no `onclick`/`onload`/`onerror` anywhere. |
| Celltype palette used only for celltypes | ❌ | The `.out .w` class paints stdout file sizes with `colors.warn` (a status color); same class also paints `resolution 0.6` (a status-worthy value). Borderline — same token (`warn`) is overloaded. |
| Status color reuse for non-status UI | ❌ | `colors.accent` is used on **two** hero surfaces (primary button + CTA card). Spine forbids this. |
| Asymmetric hero composition | ⚠ | Visual asymmetry exists (grid spans row 1/2 on s1 and CTA), but no `min-height: 200px`/`max-height: 280px` on `.step` per C-02. The current CSS achieves the gesture by grid placement alone, not by content-driven height. |