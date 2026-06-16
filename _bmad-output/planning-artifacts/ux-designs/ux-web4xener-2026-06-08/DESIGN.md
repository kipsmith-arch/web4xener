---
name: Xener
description: Visual identity for Xener (Xenologous Evidence-based Network Resolver) — a cross-species single-cell cell-type annotation tool. The mark is a single icon; no wordmark in the default lockup.
status: final
updated: 2026-06-08

colors:
  plum:   '#2D1B3D'
  coral:  '#FF6B6B'
  cream:  '#FAF3EC'
  paper:  '#FBF8F4'
  ink:    '#15091F'

# Typography applies to a paired wordmark, not the mark itself.
# The default lockup is icon-only. When a wordmark is needed, use the
# wordmark rules in the Typography section.
typography:
  wordmark-xener:
    fontFamily: '"Inter", "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif'
    fontWeight: 600
    letterSpacing: '-0.01em'

shapes:
  # Geometry of the primary mark. viewBox is 0 0 200 200.
  # Cell shapes are regular polygons: hexagon (6 sides, plant cell) and
  # pentagon (5 sides, nucleotide / pentose ring). Pointy-top orientation.
  # Inner detail is substantive and offset — never small + centred.
  mark:
    hexagon-center:           [40, 40]
    hexagon-radius:           24       # center to vertex
    hexagon-nucleus-center:   [44, 44] # offset toward X centre
    hexagon-nucleus-radius:   10       # ~40% of vertex radius
    pentagon-center:          [160, 160]
    pentagon-radius:          24
    pentagon-base-center:     [160, 160]   # centred (pent has no nut reading to break)
    pentagon-base-radius:     6
    arm-thick-from:  [60, 60]
    arm-thick-to:    [140, 140]
    arm-thick-width: 9
    arm-thin-from:   [140, 60]
    arm-thin-to:     [60, 140]
    arm-thin-width:  3
    center-radius-outer: 11
    center-radius-inner: 5
    # Favicon-only geometry (cells slightly enlarged, no inner detail, no center outer ring).
    favicon:
      hexagon-center:  [42, 42]
      hexagon-radius:  28
      pentagon-center: [158, 158]
      pentagon-radius: 28
      arm-thick-width: 11
      arm-thin-width:  4
      center-radius:  6

rounded:
  full: 9999px

spacing:
  # Clear-space rule for the mark: a margin equal to one cell-radius around
  # the mark in all directions, on the 200-unit viewBox. That's 24 units.
  clear-space:  24
  # Minimum display size in pixels (web). Below this, switch to favicon variant.
  min-size-web: 32
  # Minimum size for print, in millimetres. Below this, switch to a simpler lockup.
  min-size-print: 8

components:
  mark-primary:
    src: 'logo/logo.svg'
    background: 'any'
    notes: 'Default. Plum + coral + cream + paper-punch. Use on light surfaces.'
  mark-dark:
    src: 'logo/logo-dark.svg'
    background: '{colors.ink}'
    notes: 'Plum remapped to cream. Use on dark surfaces (UI headers, dark figure backgrounds).'
  mark-mono-black:
    src: 'logo/logo-mono-black.svg'
    background: '{colors.paper}'
    notes: 'Single-ink for true B&W print, fax, single-colour stationery.'
  mark-mono-cream:
    src: 'logo/logo-mono-cream.svg'
    background: '{colors.ink}'
    notes: 'Single-ink for dark surfaces when only one ink is available.'
  mark-favicon:
    src: 'logo/logo-favicon.svg'
    background: 'any'
    notes: 'Optimised for sizes ≤ 32 px. Inner nuclei removed; hex and pent slightly enlarged so the shape distinction survives at favicon scale.'
---

# Xener — Visual Identity

## Brand & Style

Xener is a bioinformatics tool that resolves cross-species cell-type annotations through a knowledge graph. The mark visualises that single act: **a plant cell and a nucleotide, joined at center by the cross-species gene handoff.**

The two species-distinguishing shapes are deliberately **a hexagon (6 sides) and a pentagon (5 sides)**, not two circles. The hexagon mirrors the natural geometry of plant tissue — the same efficient packing that gives honeycombs their strength. The pentagon mirrors the natural geometry of the nucleotide — the five-carbon pentose ring that forms the literal backbone of every gene Xener matches on. The number of sides is a domain fact, not a stylistic choice; using two circles (as v4a did) was technically generic, and swapping to these two polygons tightens the mark to the actual work.

The aesthetic posture is **scientific-restrained with editorial confidence**. It is not playful, not corporate, not fashion-forward. It is the visual register of a method figure: every element earns its place by mapping to a real object in the pipeline. Composition is asymmetric (the two shapes are *species*, not symmetric nodes), the colour pair is limited to a deep and a single bright accent, and the mark holds up from a 16-pixel favicon to a printed paper cover.

The mark is **icon-only by default**. Wordmark lockups exist when needed (paper title, web header) and follow the typography rules below; they are not the canonical presentation.

## Colors

| Token | Hex | Role |
|---|---|---|
| `{colors.plum}` | `#2D1B3D` | The plant cell (hexagon). The structural ink. The thick arm of the X. The primary "deep" of the pair. |
| `{colors.coral}` | `#FF6B6B` | The nucleotide (pentagon). The matched marker. The thin arm of the X. The single bright accent. The resolve at center. |
| `{colors.cream}` | `#FAF3EC` | Nucleus fill inside the hexagon. Soft counter-tone. Not a background; the page is `{colors.paper}`. |
| `{colors.paper}` | `#FBF8F4` | The page / light surface. The center punch-through. |
| `{colors.ink}` | `#15091F` | The dark surface. The center punch-through on dark backgrounds. |

**Why this pair, and not what was tried.** Earlier rounds explored teal + amber and indigo + mint — both felt "scientific" but quietly generic. Plum + coral keeps the science register while carrying enough contrast and warmth to read as Xener, not as "another plant genomics tool". The pair is two-colour on purpose: the work is dual (two species, model + query, source + match) and a third hue would weaken the dyad.

**Print considerations.** The plum prints as a near-black in single-colour (CMYK ~ 80/85/55/65) and the coral as a warm red-orange (CMYK ~ 0/65/55/0). For Pantone equivalents: plum is close to **PMS 2767 C**, coral is close to **PMS 805 C** (these are reference values, not exact matches — verify against printed swatch before locking print stock).

**What `{colors.coral}` is *not*.** It is not an error colour, not a warning colour, not a "highlight" in the UI sense. If you need to signal an error in a figure that contains the mark, use a different hue (red `#D64545` works in isolation; the eye separates it from coral by saturation).

## Typography

The mark itself contains no text. When a wordmark is needed (paper title, repo header, slide cover), pair it with:

- **`{typography.wordmark-xener.fontFamily}`** — Inter is the web-first choice, with PingFang SC and Hiragino Sans GB as the CJK fallbacks for Chinese contexts.
- **`{typography.wordmark-xener.fontWeight}`** (600) and **`{typography.wordmark-xener.letterSpacing}`** (-0.01em) — semibold, slightly tightened. Do not use a thinner weight; the wordmark must hold visual weight against the mark.
- All-lowercase (`Xener`) is the default. All-caps (`XENER`) is acceptable for short headers; the mark's letterform already provides the X, so the wordmark reads redundantly in either case.
- Never outline, shadow, gradient, or italicise the wordmark.

## Layout & Spacing

**Clear space.** Reserve a margin equal to one cell-radius (24 units on the 200-unit viewBox) on every side of the mark. Nothing else — text, rule, image, page edge — enters this margin. This is the **only** spacing rule the mark requires.

**Minimum sizes.**
- **Web:** `{spacing.min-size-web}` (`32 px`). Below this, switch to `{components.mark-favicon}` (the simplified variant). The full mark stops reading at ~24 px because the cells' nuclei lose contrast.
- **Print:** `{spacing.min-size-print}` (`8 mm`). Below this, use a wordmark-only lockup or a simple letter-X monogram.

**Lockup with wordmark.** When a wordmark is needed, place the mark to the left of the wordmark, baseline-aligned to the mark's optical centre. Spacing between mark and wordmark: half the mark's width. Never stack mark-above-wordmark; the X is wide, the wordmark is wide, and a stacked version becomes a tall column that fights paper proportions.

## Elevation & Depth

The mark is **flat**. No drop shadows, no inner glow, no gradients (even subtle ones). This is a print-first identity; shadows render unreliably across paper stocks and figure formats, and gradients muddy at small sizes. The depth in the mark comes from the *weight contrast* between the two X arms, not from surface effects.

## Shapes

The mark is constructed from exactly **eight primitive shapes** on a 200 × 200 viewBox. The two species-distinguishing shapes are **a regular hexagon (6 sides) and a regular pentagon (5 sides)** — chosen because they map to real Xener objects, not because they look decorative. Each carries one piece of **substantive, offset inner detail** that anchors its biological reading without falling into the "bolt-hole" silhouette trap.

| # | Element | Geometry | Color (default) | Meaning |
|---|---|---|---|---|
| 1 | Hexagon (TL) | regular, pointy-top, center `{shapes.mark.hexagon-center}`, vertex radius `{shapes.mark.hexagon-radius}` | `{colors.plum}` | **Plant cell.** Plant tissue (parenchyma, leaf mesophyll) is naturally hexagonal — the same geometry that makes honeycombs efficient. |
| 2 | Hexagon nucleus | circle, center `{shapes.mark.hexagon-nucleus-center}`, r `{shapes.mark.hexagon-nucleus-radius}` | `{colors.cream}` | **Plant-cell nucleus.** Substantive (large fraction of cell volume) and offset toward the X centre, not perfectly centred. The offset is biological literalism (real nuclei are not centred) and also breaks the bolt-hole pattern. |
| 3 | Pentagon (BR) | regular, pointy-top, center `{shapes.mark.pentagon-center}`, vertex radius `{shapes.mark.pentagon-radius}` | `{colors.coral}` | **Nucleotide.** The pentose sugar (ribose in RNA, deoxyribose in DNA) is a five-carbon ring — the literal backbone of every gene Xener matches on. |
| 4 | Pentagon base | circle, center `{shapes.mark.pentagon-base-center}`, r `{shapes.mark.pentagon-base-radius}` | `{colors.plum}` | **Nitrogenous base.** Small and centred. The pentagon has no "fastener" reading in common iconography (no 5-sided nut exists), so a small centred inner element does not trigger the bolt-hole pattern — the careful treatment is reserved for the hex, where the failure mode is real. |
| 5 | Thick arm (TL → BR) | line `(60,60)` → `(140,140)`, stroke `{shapes.mark.arm-thick-width}` round caps | `{colors.plum}` | The model-species marker gene (strong evidence). |
| 6 | Thin arm (TR → BL) | line `(140,60)` → `(60,140)`, stroke `{shapes.mark.arm-thin-width}` round caps | `{colors.coral}` | The query-side matched marker (secondary evidence). |
| 7 | Center outer | circle, r `{shapes.mark.center-radius-outer}` | `{colors.paper}` | Punch-through at the X intersection. |
| 8 | Center inner | circle, r `{shapes.mark.center-radius-inner}` | `{colors.coral}` | The cell-type annotation output — the resolve. |

**The "bolt-hole" rule.** v5 had small, centred, high-contrast inner dots — exactly the silhouette of a hex nut with a bolt-hole, and the eye read "fastener" instead of "biology". v6 removed the inner detail entirely; the biological reading ("cell", "nucleotide") went with it. v7 is the third path: keep the inner detail, but make it **substantive (large enough to read as an organelle) and offset (not perfectly centred)**. A real cell's nucleus is offset and substantial. A real nucleotide's base is attached to a specific carbon — not floating in the centre. The biological literalism is what saves the reading.

**The species distinction is double-coded.** It is carried by both *colour* (plum vs coral) and *shape* (6 sides vs 5 sides). This redundancy is deliberate: a reader who cannot distinguish plum from coral still sees "two different geometric things, joined at center". The mark's primary meaning survives the monochrome and favicon variants.

**The shape vocabulary is closed.** New shapes (rotated squares, scatter dots, dashed lines, additional polygons) are not part of this identity. If a future use case seems to require a new shape, the question to ask is *which Xener object does this represent?* — and if the answer is "decoration", the new shape doesn't go in.

## Components

The mark ships in five components, each tied to a use case:

- **`{components.mark-primary}`** — Default. Plum + coral + cream on `{colors.paper}`. Use on light surfaces (paper, white-background web, light-mode UI).
- **`{components.mark-dark}`** — Plum remapped to `{colors.cream}`. Use on `{colors.ink}` and other dark surfaces.
- **`{components.mark-mono-black}`** — Single-ink `{colors.ink}`. Use for true B&W print, fax, single-colour stationery, and figure preprints that strip colour.
- **`{components.mark-mono-cream}`** — Single-ink `{colors.cream}`. Use on dark surfaces when only one ink is available.
- **`{components.mark-favicon}`** — Optimised for `{spacing.min-size-web}` and below. Nuclei removed; cells enlarged; center loses the paper-punch ring. The X remains the dominant read.

**Export sizes** (in `logo/exports/`):
- **Web / UI**: 32, 64, 128, 256, 512, 1024 px (transparent PNG, 4× supersampled).
- **Print (paper)**: `xener-paper-25mm.png` and `xener-paper-50mm.png` at 300 dpi, white background.
- **Favicon**: `favicon.ico` with 16/32/48 px frames, plus `logo-favicon-{16,32,48,64,128,256}.png` for explicit-size needs.
- **Vector (source of truth)**: the five `.svg` files in `logo/`. The SVG is the canonical artifact; PNGs are derived from it. If you need a different size, regenerate from the SVG — do not upscale a PNG.

## Do's and Don'ts

**Do**
- Use the mark at `{spacing.min-size-web}` or larger (web) / `{spacing.min-size-print}` or larger (print).
- Maintain `{spacing.clear-space}` clear-space on every side.
- Use `{components.mark-dark}` on dark surfaces; use `{components.mark-mono-black}` for true B&W.
- Regenerate raster sizes from the SVG when you need a non-standard size, rather than upscaling an existing PNG.

**Don't**
- Don't add new colours. The two-colour discipline is the identity. A third hue breaks the species dyad.
- Don't recolour the cells. The plum *hexagon* is the *plant cell*; the coral *pentagon* is the *nucleotide*. Swapping colours inverts the meaning.
- Don't rotate the mark. The X is upright. Rotation breaks the gene-handoff narrative (it would imply transfer from a different species pair).
- Don't outline, shadow, gradient, bevel, or glow. Flat.
- Don't change the line-weight contrast (9 px vs 3 px). The contrast carries the "strong evidence vs secondary evidence" reading.
- Don't put the mark on a busy background. If the figure has a busy panel, place the mark in a clear corner or as a separate panel.
- Don't animate the mark. The two X arms are not loading spinners; the center bead is not a pulse indicator. If a figure needs motion, it should be a separate visual, not the mark.
- Don't construct a "monogram" by isolating the X skeleton and dropping the species shapes. The hexagon and pentagon are not optional decoration; they carry the species distinction (and the *shape* distinction survives the monochrome variants).
- Don't add a wordmark inside the mark's bounding box. A wordmark lockup places the wordmark *beside* the mark, with its own baseline alignment.
