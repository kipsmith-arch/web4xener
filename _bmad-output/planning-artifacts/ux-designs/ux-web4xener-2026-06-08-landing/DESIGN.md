---
name: xener-landing
description: Visual identity for the Xener marketing landing page. Terminal Pipeline register, Vercel / Railway inspired, dark-by-default with light-mode toggle.
status: final
updated: 2026-06-08
project: web4xener
session: landing
visual_direction: "B - Terminal Pipeline (Vercel / Railway / Replicate register)"
mode_coverage: [dark, light]
default_mode: dark
logo_state: placeholder
spine_owner: true
sources:
  - {planning_artifacts}/ux-design-specification.md
  - {planning_artifacts}/design.md
  - .decision-log.md

# ─── Token block (machine-readable contract) ────────────────────────────
# Body sections below mirror these tables in human-readable form.
# Resolvers / design-token consumers should source-extract from this block.
# Spec: google-labs-code/design.md (April 2026).

colors:
  bg:           { light: '#FAFBFC', dark: '#0B0F14' }
  bg-elev:      { light: '#FFFFFF',  dark: '#11161D' }
  bg-card:      { light: '#FFFFFF',  dark: '#0F141B' }
  border:       { light: '#D0D7DE',  dark: '#1E2630' }
  border-strong:{ light: '#B1BAC4',  dark: '#2A3340' }
  text:         { light: '#1F2328',  dark: '#E6EDF3' }
  text-dim:     { light: '#59636E',  dark: '#8B98A5' }
  text-mute:    { light: '#818B98',  dark: '#586673' }
  accent:       { light: '#1A7F37',  dark: '#7EE787' }   # terminal green — status done, CTA card fill, code keywords
  accent-2:     { light: '#0969DA',  dark: '#79B8FF' }   # link blue — anchors, in-text links, secondary CTA
  accent-2-dim: { light: '#B6E3FF',  dark: '#2F4D7A' }   # hover bg for accent-2 surfaces
  warn:         { light: '#9A6700',  dark: '#F0B86E' }   # running, queued, decay-warning
  err:          { light: '#CF222E',  dark: '#F97583' }   # failed, error class
  grid-line:    { light: '#1A7F370D', dark: '#7EE7870F' } # hex-with-alpha; faint grid backdrop
  # Celltype palette — categorical, identical in both modes, reserved for celltype cluster fills only.
  # Of the 12, the first 6 are the "high-contrast" subset used by the dashboard (all ≥3:1 on white per WCAG 1.4.11).
  # Colors 7-12 are accent-grade and used only on the dark background or with a 1px stroke in light mode.
  celltype-palette:
    - '#E63946'   # 1. red          — phloem (high-contrast)
    - '#457B9D'   # 2. blue         — mesophyll (high-contrast)
    - '#2A9D8F'   # 3. teal-green   — bundle_sheath (high-contrast)
    - '#F4A261'   # 4. orange       — epidermis (high-contrast)
    - '#1D3557'   # 5. navy         — accent-grade, dark-bg only
    - '#E76F51'   # 6. coral        — accent-grade
    - '#264653'   # 7. dark teal    — accent-grade (becomes xylem after re-mapping)
    - '#E9C46A'   # 8. mustard      — accent-grade (was guard_cell; re-mapped to D4A437 for light mode)
    - '#D4A437'   # 9. ochre        — replacement for #E9C46A on light bg; ≥3:1 on white
    - '#8AB17D'   # 10. sage        — accent-grade
    - '#BABB74'   # 11. olive       — accent-grade
    - '#F1FAEE'   # 12. off-white   — reserved for backgrounds/highlights, NOT for foreground
  # Dashboard celltype → color mapping. Single source of truth for the dashboard's UMAP.
  # The landing's UMAP does NOT use this mapping — the landing's UMAP is schematic and uses
  # an abstract 6-color palette with generic labels (cluster_1..cluster_6).
  # If the dashboard's celltype enum changes, this map must change in the same commit.
  celltype-demo:
    mesophyll:    '#457B9D'
    bundle_sheath:'#2A9D8F'
    guard_cell:   { light: '#D4A437', dark: '#E9C46A' }   # light-mode-friendly replacement
    epidermis:    '#F4A261'
    phloem:       '#E63946'
    xylem:        '#264653'

typography:
  display-hero:    { fontFamily: mono,  fontSize: 56,  fontWeight: 600, lineHeight: 1.05 }
  display-section: { fontFamily: mono,  fontSize: 40,  fontWeight: 600, lineHeight: 1.1  }
  h1:              { fontFamily: mono,  fontSize: 32,  fontWeight: 500, lineHeight: 1.2  }
  h2:              { fontFamily: sans,  fontSize: 22,  fontWeight: 600, lineHeight: 1.3  }
  h3:              { fontFamily: sans,  fontSize: 16,  fontWeight: 500, lineHeight: 1.4  }
  body:            { fontFamily: sans,  fontSize: 15,  fontWeight: 400, lineHeight: 1.6  }
  body-sm:         { fontFamily: sans,  fontSize: 13,  fontWeight: 400, lineHeight: 1.55 }
  mono-sm:         { fontFamily: mono,  fontSize: 12.5,fontWeight: 400, lineHeight: 1.5  }
  mono-xs:         { fontFamily: mono,  fontSize: 11,  fontWeight: 500, lineHeight: 1.0  }
  code:            { fontFamily: mono,  fontSize: 13,  fontWeight: 400, lineHeight: 1.5  }
  button:          { fontFamily: sans,  fontSize: 14,  fontWeight: 500, lineHeight: 1.0  }
  # Degraded tablet sizes (768-1023px). Display and headings shrink ~12-15%.
  display-hero-sm: { fontFamily: mono,  fontSize: 44,  fontWeight: 600, lineHeight: 1.05 }
  display-sec-sm:  { fontFamily: mono,  fontSize: 32,  fontWeight: 600, lineHeight: 1.1  }

rounded:
  none: '0px'
  sm:   '4px'
  full: '9999px'

spacing:
  '1':  '4px'
  '2':  '8px'
  '3':  '12px'
  '4':  '16px'
  '6':  '24px'
  '8':  '32px'
  '12': '48px'
  '16': '64px'
  '24': '96px'
  section-gap:
    hero-to-result: '{spacing.16}'
    result-to-graph:'{spacing.12}'
    graph-to-box:   '{spacing.12}'
    box-to-how:     '{spacing.12}'
    how-to-cite:    '{spacing.24}'

components:
  nav:
    height: '56px'
    position: 'fixed'
    top: '0'
    left: '0'
    right: '0'
    background: '{colors.bg-elev}'
    border-bottom: '1px {colors.border}'
    blur: '8px'
    # The nav is `position: fixed` (D-L14). <body> or <main> gets
    # `padding-top: 56px` (or 80px) to compensate for the nav being
    # taken out of document flow.
  pipeline-step-card:
    radius: '{rounded.none}'
    padding: '{spacing.4}'
    background: '{colors.bg-card}'
    border: '1px {colors.border}'
    min-height: '200px'
    max-height: '280px'
  # cta-card: removed in R2. The landing has no primary CTA.
  button-primary:
    # No instance in v1. The page has no primary CTA. Kept here as a token slot for future stories.
    height: '36px'
    radius: '{rounded.sm}'
    background: '{colors.accent}'
    color: '{colors.bg}'
  button-secondary:
    color: '{colors.accent-2}'
    underline-on-hover: true
  status-pill:
    radius: '{rounded.full}'
    font: '{typography.mono-xs}'
    states:
      done:   { border: '1px {colors.accent}',   text: '{colors.accent}'   }
      running:{ border: '1px {colors.warn}',     text: '{colors.warn}', animation: 'pulse-dot 1.5s ease-in-out infinite' }
      queued: { border: '1px {colors.text-dim}', text: '{colors.text-dim}' }
      failed: { border: '1px {colors.err}',      text: '{colors.err}'      }
  focus-ring:
    outline: '2px {colors.accent-2}'
    offset: '2px'
  skip-link:
    position: 'absolute'
    hidden-left: '-9999px'
    focus-left: '8px'
    focus-top: '8px'
---

# DESIGN.md — Xener Landing

> Visual identity for the marketing landing page (`/landing`) that prefaces the existing Lab Dashboard. The dashboard, result page, and admin pages are **out of scope** for this spine; they continue to use `ux-design-specification.md` (2026-04-13) and Element Plus defaults.
>
> **The frontmatter token block above is the machine-readable contract; the body below is human-readable commentary.** Spines win on conflict with any mock, wireframe, or import. Rendered reference: `.working/direction-B-landing.html` (raw), `mockups/landing.html` (promoted).
>
> **Glossary.** *register* = the visual & tonal posture of a surface. This spine's register is "Terminal Pipeline" (Vercel / Railway / Replicate inspired). Every visual choice should reinforce the register; decoration that does not reinforce it is forbidden.

---

## Brand & Style

**Register.** Vercel / Railway / Replicate — the calm of a deploy log, not the noise of a marketing page. The page should feel like reading the output of `xener` itself: structured, terminal, slightly authoritative, honest about what it is.

**One-line voice.** "Xener is a tool that runs, not a tool that sells itself." Every visual choice should reinforce that the product is the proof. When in doubt, show the data, not the description of the data.

**What we are not.** We are not a SaaS product page. We are not a research poster. We are not a journal-style editorial. We are the public face of a working bioinformatics tool that researchers can poke at without signing up.

**Fashion, defined.** Fashion in this spine comes from:
- type weight contrast (large mono headings paired with small dim prose)
- asymmetric layout (the hero is intentionally left-heavy, not centered)
- restrained accent (one terminal-green or one link-blue per surface, never both at once)
- honest negative space (no decorative scatter, no gradient blobs)

Fashion **does not** come from:
- extra geometry (hexagons, rotated squares, decorative dots) — this lesson is locked from the 2026-06-08 logo run, decision D-L08
- glow effects, glassmorphism, neumorphism
- stock photography or 3D illustrations

**Source references.** Vercel.com (mono-heavy hero, deploy-log register, dark-by-default with one honest light flip), Railway.app (pipeline-as-product positioning), Replicate.com ("run this model" framing — primary CTA opens a real runnable thing), Quanta Magazine + Pudding.com (editorial layout discipline, asymmetric columns, generous negative space, large restrained type).

---

## Colors

The page implements two themes via CSS custom properties on `html[data-theme]`. Default = `dark`. The toggle in the top-right switches to `light` and persists the choice in `localStorage["xener-landing-theme"]`.

### Semantic token table

Every color in the page resolves to one of these tokens. No raw hex is used outside this table.

| Token | Dark | Light | Role |
|---|---|---|---|
| `colors.bg` | `#0B0F14` | `#FAFBFC` | page background |
| `colors.bg-elev` | `#11161D` | `#FFFFFF` | nav, fixed-top surface |
| `colors.bg-card` | `#0F141B` | `#FFFFFF` | section card, pipeline step card |
| `colors.border` | `#1E2630` | `#D0D7DE` | default 1px border |
| `colors.border-strong` | `#2A3340` | `#B1BAC4` | hover border, focus ring base |
| `colors.text` | `#E6EDF3` | `#1F2328` | primary text |
| `colors.text-dim` | `#8B98A5` | `#59636E` | secondary text, captions |
| `colors.text-mute` | `#586673` | `#818B98` | metadata, timestamps, file sizes |
| `colors.accent` | `#7EE787` | `#1A7F37` | terminal green — status `done`, primary CTA card fill, code keywords |
| `colors.accent-2` | `#79B8FF` | `#0969DA` | link blue — anchors, in-text links, secondary CTA |
| `colors.accent-2-dim` | `#2F4D7A` | `#B6E3FF` | hover background for accent-2 surface |
| `colors.warn` | `#F0B86E` | `#9A6700` | `running`, `queued` pulse, decay warnings |
| `colors.err` | `#F97583` | `#CF222E` | `failed`, validation errors |
| `colors.grid-line` | `#7EE7870F` | `#1A7F370D` | optional grid backdrop on hero, in #result's UMAP container |

### Celltype palette (12 colors)

The palette is **categorical**, not sequential. Do not interpolate. Do not use it for heatmaps. The palette is identical in both modes, but the demo uses a 6-color "high-contrast" subset where every color is ≥3:1 against the light-mode background (per WCAG 1.4.11). The remaining 6 are "accent-grade" and may require a 1px `colors.border-strong` stroke in light mode for legibility.

`#E63946 · #457B9D · #2A9D8F · #F4A261 · #1D3557 · #E76F51 · #264653 · #E9C46A · #D4A437 · #8AB17D · #BABB74 · #F1FAEE`

**High-contrast subset (used in the demo, all ≥3:1 on white):** `#E63946` (4.5:1) · `#457B9D` (5.7:1) · `#2A9D8F` (3.1:1) · `#F4A261` (2.4:1, borderline) · `#264653` (10:1) · `#D4A437` (3.5:1).

**Note on guard_cell:** the original `ux-design-specification.md` palette maps `guard_cell` to `#E9C46A` (1.74:1 on white — below 3:1). The landing re-maps `guard_cell` to `#D4A437` in light mode (3.5:1) and keeps `#E9C46A` in dark mode (where it passes). This is a deliberate WCAG fix; the dashboard's UMAP can adopt the same per-mode remap when convenient, but the **demo mapping is the single source of truth for the landing** (see `celltype-demo` in the frontmatter).

**Note on `#F1FAEE`:** the off-white is reserved for backgrounds and highlights. It is **never** used as a foreground fill (1.05:1 on white = invisible).

### Celltype color use rules

- A celltype cluster is rendered with one color from the palette; opacity varies (0.7-1.0) for sub-cluster variation, not for emphasis.
- The high-contrast subset is mandatory for the 6 demo celltypes (`mesophyll, bundle_sheath, guard_cell, epidermis, phloem, xylem`).
- For ≥7-cluster tasks, accent-grade palette colors are allowed but must add a 1px `colors.border-strong` stroke around each dot in light mode.
- Never reuse a palette color for non-celltype UI (do not paint a CTA green if the palette already uses that green for a celltype).
- The `celltype-demo` map in the frontmatter is the single source of truth. If the dashboard's celltype enum changes, this map changes in the same commit.

### Token export (for code)

The values above resolve to a CSS custom property block on `:root` and `html[data-theme="light"]`. Reference implementation in `.working/direction-B-landing.html` (see the `:root` block in that file). The Vue implementation in `frontend/src/views/Landing.vue` (TBD, future story) must use the same token names so a designer can swap dark/light by toggling the attribute alone.

---

## Typography

| Token | Family | Weight | Size (desktop / ≥1024px) | Line-height | Use |
|---|---|---|---|---|---|
| `type.display-hero` | `var(--mono)` | 600 | 56px | 1.05 | Xener wordmark |
| `type.display-section` | `var(--mono)` | 600 | 40px | 1.1 | section H2 |
| `type.h1` | `var(--mono)` | 500 | 32px | 1.2 | pipeline card title, large result heading |
| `type.h2` | `var(--sans)` | 600 | 22px | 1.3 | section H3, graph column heading |
| `type.h3` | `var(--sans)` | 500 | 16px | 1.4 | card title, list group heading |
| `type.body` | `var(--sans)` | 400 | 15px | 1.6 | body prose |
| `type.body-sm` | `var(--sans)` | 400 | 13px | 1.55 | secondary prose, captions |
| `type.mono-sm` | `var(--mono)` | 400 | 12.5px | 1.5 | terminal stdout, CSV preview, file names, metadata |
| `type.mono-xs` | `var(--mono)` | 500 | 11px | 1.0 | eyebrow labels, status pills |
| `type.code` | `var(--mono)` | 400 | 13px | 1.5 | inline `<code>` |
| `type.button` | `var(--sans)` | 500 | 14px | 1.0 | all buttons, toggle labels |

Degraded tablet (768-1023px): `type.display-hero` → `type.display-hero-sm` (44px) · `type.display-section` → `type.display-sec-sm` (32px) · body sizes unchanged.

Font stacks (in `:root`):
- `--mono: ui-monospace, "JetBrains Mono", Menlo, Consolas, monospace;`
- `--sans: -apple-system, "Inter", "Helvetica Neue", Arial, sans-serif;`

**Network-loaded fonts: forbidden.** The spine ships zero `@font-face`.

**Type-weight contrast is the primary fashion lever.** A 600 mono `display` next to 400 sans `body` carries more visual personality than any decoration would.

---

## Layout & Spacing

### Spacing scale

Base unit `4px`. Scale is `4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96` (see `spacing` frontmatter).

### Breakpoints

- `≥1280px` — full desktop layout, 12-col implicit grid, max-width 1240px wrapper
- `1024–1279px` — desktop compressed, hero pipeline cards wrap to 2×2
- `768–1023px` — tablet, single-column flow, UMAP and CSV preview stack
- `<768px` — out of scope for v1. The landing is research-tool promotional, not consumer mobile. We do not optimize below 1024. If a future story requests mobile, IA changes, not just CSS.

### Wrapper

`.wrap` max-width `1240px`, horizontal padding `32px` (≥1024px) / `20px` (<1024px).

### Hero layout (the key composition)

The hero is intentionally **asymmetric**, with 4 pipeline step cards (no CTA — the page is schematic-only, per D-L09). The first card is taller. Cards 2 and 3 are mid-height. Card 4 is the shortest. The asymmetry is enforced by per-card `min-height: 200px` / `max-height: 280px` plus varying stdout length. The nav is `position: fixed` and has a single outbound action, `Try`, which leads to `/try` (the task submission interface, per D-L13/D-L14).

```
┌─────────────────────────────────────────────────────────────────────┐
│ [LOGO]  hero / schematic / graph / box / how / cite         Try [◐] │  ← 56px nav, position: fixed
├─────────────────────────────────────────────────────────────────────┤
│  (body padding-top: 56px)                                            │
│                                                                      │
│  Xener                                                               │  ← type.display-hero (mono 56px)
│  Cross-species single-cell cell-type annotation,                    │  ← type.body
│  grounded in a knowledge graph.                                      │
│                                                                      │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐                        │
│  │ init   │ │markers │ │weights │ │annot.. │                        │  ← pipeline cards
│  │ done   │ │ done   │ │ run..  │ │ queued │                        │     (asymmetric heights)
│  └────────┘ └────────┘ └────────┘ └────────┘                        │
│  ↑ tall          ↑ running pulse                                     │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

### Section gaps

Hero → Result: `space.16` (64px) · Result → Graph: `space.12` (48px) · Graph → Box: `space.12` · Box → How: `space.12` · How → Cite: `space.24` (96px, a heavier breath before the citation) · Cite → Footer: `space.8` (32px).

---

## Elevation & Depth

This page has **no shadow** except a single hairline border per surface. Depth is communicated by stacking, not by blur.

| Surface | Treatment |
|---|---|
| Page background | flat `colors.bg` |
| Nav (fixed top) | flat `colors.bg-elev` + `backdrop-filter: blur(8px)` + 1px `colors.border` bottom, `position: fixed; top: 0; left: 0; right: 0;` (D-L14) |
| Card (pipeline step) | flat `colors.bg-card` + 1px `colors.border`, no shadow |
| Card hover | 1px border becomes `colors.border-strong` — no transform, no scale |
| CTA card (5th pipeline card) | flat `colors.accent` fill + `colors.bg` text — the only inverted surface |
| Primary CTA button | NOT in this spine. The hero has **one** primary affordance: the CTA card. The `View Demo Task →` button is a secondary text link in `colors.accent-2`. |
| Secondary text link | `colors.accent-2` default, `colors.text` on hover with 1px underline |
| Code block / pre | flat `colors.bg-elev`, 1px `colors.border`, monospace `type.mono-sm` |
| Status pill (running) | transparent fill, 1px `colors.warn` border, **pulse animation on the dot** (1.5s loop, opacity 1 → 0.4 → 1). **No `box-shadow` glow** — pulse via opacity only. Gated by `@media (prefers-reduced-motion: no-preference)`. |
| Status pill (done) | transparent fill, 1px `colors.accent` border, no animation |
| Status pill (queued) | transparent fill, 1px `colors.text-dim` border (spine upgrade from `text-mute` for AA contrast at 11px), no animation |
| Focus ring | 2px `colors.accent-2` outline offset 2px — only on `:focus-visible` |
| Skip link | absolutely positioned, `left: -9999px` default, `left: 8px; top: 8px` on `:focus-visible` |

**No drop shadows. No glassmorphism on cards. No blur on cards.** This is a deliberate departure from `ux-design-specification.md` §4.5 (which used `0 2px 8px rgba(0,0,0,0.08)` for cards). The landing's register is flatter.

---

## Shapes

| Token | Value | Use |
|---|---|---|
| `rounded.none` | 0 | terminal cards (pipeline step), code blocks, nav (sharp corners reinforce "tool" feel) |
| `rounded.sm` | 4px | buttons, input fields, status pills (full radius) |
| `rounded.full` | 9999px | small dot inside status pill, the `●` indicator |

Pipeline step cards and the CTA card are **sharp-cornered** (0px). Buttons are 4px. Pills are full. This three-tier shape system is the entire shape vocabulary of the page.

Asymmetric cards in the hero use `rounded.none`; this makes the height variation feel intentional (cut from the same sheet) rather than decorative.

---

## Components

### C-01 · Top nav

```
[LOGO 28x28]   hero  schematic  graph  box  how  cite         Try  [◐ DARK | LIGHT]
```

- 56px tall, **`position: fixed; top: 0; left: 0; right: 0;`** (D-L14), `colors.bg-elev` with 8px backdrop blur, 1px bottom border.
- The body (or `<main>`) gets `padding-top: 56px` to compensate for the nav being taken out of document flow. Without this padding, the hero would render under the nav.
- Logo slot: 28×28 square outlined border `colors.border-strong`, contains a neutral monogram or `[ LOGO ]` placeholder text. Replace when 2026-06-08 logo run lands.
- Anchor links: `type.body-sm` (13px), `colors.accent-2` (link blue). Body text and link text must be distinguishable without hover. Hover: `colors.text` with 1px underline.
- Right cluster: **`Try` text link in `colors.accent-2`** (renamed from `Login` in R3, D-L13), then mode toggle (C-08). The `Dashboard` link added in R2 is **removed** in R3.
- The `Try` link is `<a class="nav-link" href="/try" aria-label="Open the lab dashboard, start a task">Try</a>`. Hard link to `GET /try`.
- Anchor scroll uses native `scroll-behavior: smooth` (overridden to `auto` in `@media (prefers-reduced-motion: reduce)`) with `scroll-margin-top: 80px` on each `<section>` so the fixed nav doesn't cover the heading on anchor scroll.

### C-02 · Pipeline step card

The hero's load-bearing element. **Four instances in the hero row** (no CTA card; the page is schematic-only, per D-L09). Asymmetric heights.

```
┌────────────────────────────────────┐
│ ● done            ~                 │  ← status pill left, meta right (no specific value)
│                                    │
│ $ xener init                       │  ← monospace command (concept only, no specific dataset)
│                                    │
│ load .h5ad + .fasta                │  ← stdout, syntax-highlighted, concept-only
│ build data_info.yaml               │
│ ...                                │
│ ok  data_info.yaml written         │  ← last line is the "ok" (.ok class, not .e)
└────────────────────────────────────┘
```

- `rounded.none`, 1px `colors.border`, `colors.bg-card` background.
- Padding `space.4` (16px).
- `min-height: 200px`, `max-height: 280px`; the asymmetry comes from varying stdout length.
- Status pill: `type.mono-xs`, transparent fill, 1px border in `colors.accent` (done) / `colors.warn` (running, with pulse) / `colors.text-dim` (queued) / `colors.err` (failed).
- Command line: `type.code`, `colors.text`. The command is the algorithm step name only (e.g. `xener init`, `xener markers`, `xener weights`, `xener annotation`). No `--task <id>` or other specific instance flags.
- Stdout: `type.mono-sm`, with four semantic spans: `.k` (keyword, `colors.accent` — terminal green for code keywords), `.n` (filename or artifact name, `colors.text`), `.w` (decay/warning number, `colors.warn` — reserved for decay-factor and resolution values, not file sizes), `.ok` (success marker, `colors.accent`), `.e` (error, `colors.err`).
- File sizes in stdout use `colors.text-mute`, **not** `colors.warn`. The `.w` class is reserved for decay/warning semantics only.
- The meta line on the right of the status pill (e.g. `12.4s · 214MB`) is **not** shown on the landing — specific values are forbidden by D-L10. The pill is followed by a generic `~` or omitted.
- All stdout within a card is wrapped in `<div class="body" aria-hidden="true">` so screen readers skip it; the card itself has `aria-label="Step 01 init, completed (schematic)"`.

### C-03 · Primary CTA — **intentionally absent**

The landing has no primary CTA, per D-L09. The page is a schematic introduction; visitors navigate via the nav (`Login`, `Dashboard`, in-page anchors) and the mode toggle.

- The `colors.accent` surface is **not** used in v1. The page is monochrome + link-blue; no inverted accent surface.
- The `button-primary` token is kept in the frontmatter as a future-use slot but has no rendered instance in the current landing.
- The "View Demo Task" CTA from R1 is removed. The page is no longer a "try before you sign up" surface; it's a "what is Xener, and where do I go next" surface.
- Future stories can re-introduce a primary CTA by:
  1. Setting up a public demo task (the dashboard's `PRJNA662627` is not landing-bound).
  2. Re-adding the `cta-card` component in the frontmatter.
  3. Adding a `C-03` body section back.

### C-04 · Secondary text link

- `type.body` (15px) `colors.accent-2` default, `colors.text` on hover with 1px underline.
- Used for: the `Try` link in the nav (D-L13), and all in-text links in `#how` and `#cite`.
- **Not used in the hero.** The hero has no outbound action. Visitors who want to navigate scroll the nav.
- `Dashboard` and `Login` are no longer nav items (R3): `Dashboard` is removed (was added in R2 and questioned in R3); `Login` is renamed to `Try`.

### C-05 · UMAP scatter (SVG) — schematic

- 6-10 clusters, ~100-150 dots, hand-placed into 6 visually distinct groups. **The dot positions are illustrative** (no real data is being plotted).
- Each cluster is filled with one color from the **abstract 6-color palette** (the first 6 entries of `colors.celltype-palette`, used as a visual demonstration, not a categorical mapping to specific celltypes). The dashboard's `colors.celltype-demo` mapping is **not** used here.
- Dot radius 3-4px, opacity 0.7-1.0 for sub-cluster variation.
- Optional 1px `colors.grid-line` background grid (very faint) to suggest a coordinate space.
- Container: 1px `colors.border`, `rounded.none`, `colors.bg-card` background.
- Aspect ratio: 1.4:1 (slightly wider than tall).
- Below the SVG: a horizontal legend strip with 6 cells (color swatch + generic label). Labels are `cluster_1`, `cluster_2`, ... `cluster_6` — not celltype names.
- "Unassigned / low-confidence" dots (if any) use `var(--text-mute)` at 0.5 opacity. **Never** a palette color.
- `role="img" aria-label="Schematic UMAP scatter, 6 illustrative clusters, no real data"` on the `<svg>`.

### C-06 · CSV preview block

- First line: `xener_result.csv · head 4 rows` (mono-xs, `colors.text-mute`).
- 4 rows of real-looking CSV with the actual columns `UMAP_1, UMAP_2, seurat_clusters, xener`.
- Mono-sm text, `colors.text` for values, `colors.accent` for the `xener` column (the answer).
- The block is read-only. No copy button, no expand.

### C-07 · Knowledge-graph SVG — schematic

- Static SVG, ~600×400, asymmetric (species root on the left).
- Node types from `design.md` XML schema: `species`, `gene`, `homolo`, `celltype` (verbatim). **The labels are generic**: `species_A`, `species_B`, `gene_1`, `gene_2`, `gene_3`, `homolog_1`, `celltype_X`, `celltype_Y`. No real species names, no real gene names.
- **Re-tokenization (landing-specific, not dashboard-faithful):** the KG node strokes use the page's status tokens, not the celltype palette. `species` and `celltype` use `colors.accent` (terminal green); `gene` uses `colors.accent-2` (link blue); `homolo` uses `colors.warn` (amber). This is a deliberate re-illustration in the page's register; the dashboard's KG uses the original palette. The rule is documented here so future contributors do not "fix" it back.
- Edge weights drive stroke-width. Edge weights are illustrative (`0.X` placeholders). Edge opacities at `colors.text-mute` 0.4-0.8.
- Node labels in `type.mono-sm`.
- **Each node and edge has a `<title>` child** with a one-line description (`species_A species root, weight 0`, `gene_1 marker, edges to homolog 0.X`, etc.). Native browser tooltip on hover; no JS.
- `role="img" aria-label="Schematic knowledge subgraph: species root walking through marker genes and homologs to a celltype, illustrative"` on the `<svg>`.
- Below the SVG: an excerpt of `cluster_*_gene2celltype.xml` in a `<pre>` block, ~6 lines, with generic placeholders (`<node name="gene_X" type="gene" weight="0.X">` etc.). The format matches `design.md`; the values are illustrative.

### C-08 · Mode toggle

- A small segmented control with **two `<button>` elements**, one per theme: `◐ DARK` and `LIGHT`.
- Height 32px (raised from 28px to meet the 36px tap-target minimum via padding), `rounded.sm`.
- `type.mono-xs` (11px) on `colors.bg-elev` track.
- Active segment: `colors.text` on `colors.bg-card` with 1px `colors.border-strong` and `aria-pressed="true"`.
- Inactive segment: `colors.text-mute` and `aria-pressed="false"`.
- Click swaps `html[data-theme]` between `dark` and `light`, persists in `localStorage["xener-landing-theme"]`. (The localStorage key is `xener-landing-theme`, not `xener-theme` — contract with EXPERIENCE.md §Cross-page state.)
- Each segment is a separate `<button>`; Tab focuses each, Enter or Space activates. No `<input>`, no `<label>`.
- `aria-label="Dark theme"` / `aria-label="Light theme"`.

### C-09 · Section header

The load-bearing element for all six page sections. Eyebrow + heading + optional one-line desc.

- Eyebrow label in `type.mono-xs` (11px) `colors.text-mute` uppercase, e.g. `#hero`, `#result`, `#graph`, `#box`, `#how`, `#cite`. **The eyebrow text doubles as the in-page anchor id.**
- Heading in `type.display-section` (40px mono 600) `colors.text`.
- Optional one-line desc in `type.body` (15px) `colors.text-dim` underneath.
- The `<section>` carries `id="hero"` (etc.) and `scroll-margin-top: 80px` so the fixed nav doesn't cover the heading on anchor scroll.
- **No per-section active-state highlighting in v1.** A future story can add IntersectionObserver-driven active-state if analytics show users miss sections.

### C-10 · "What's in the box" three-column

- Three equal columns at ≥1024px. Stack at <1024.
- Column title: `type.h2` (22px sans 600).
- Items as small monospace rows: `[name mono-sm] [badge mono-xs]`. Badges are 1px border, `colors.text-mute` text, `rounded.sm` (4px), no fill.
- No icons, no images. The text and badges are the entire content.

### C-11 · Footer

- Single line, `type.body-sm` (13px) `colors.text-mute`.
- Three clusters: left (BGI line) · center (build hash placeholder) · right (`↑ top` anchor).
- 1px `colors.border` top.
- `<footer role="contentinfo">`.
- The right-anchor `↑ top` is a `<button>` (not a link) that scrolls to y=0 via `window.scrollTo({ top: 0 })`. No URL hash change (the page has no `#top` id).

---

## Do's and Don'ts

### Do

- Cite real artifacts by name in prose and in stdout (`xener_result.csv`, `data_info.yaml`, `cluster_*_gene2celltype.xml`, `xener.log`).
- Cite real model species in italics (*Zea mays*, *Oryza sativa*).
- Cite real algorithm parameters (`decay_factor=0.7`, `mode: path`, `cluster_key: leiden`, `marker_weight_method: prod`).
- Use the celltype palette only for celltypes. The green/blue/warn/err tokens are the only status colors.
- Use `.ok` (success, `colors.accent`) for the "ok" word in stdout; reserve `.e` (error, `colors.err`) for actual error messages.
- Reserve `.w` for decay/warning numbers (decay_factor, resolution); use `colors.text-mute` for file sizes and timestamps.
- Let the page's personality come from type weight contrast and asymmetry, not from extra geometry.
- Keep the light/dark toggle the only interactive JS on the page. Everything else is static.
- Use `<title>` tooltips in the knowledge-graph SVG. Don't add a JS tooltip system.
- Animate only the running-status pulse (1.5s loop, opacity only — no glow) and the active step's terminal cursor. Gate both behind `@media (prefers-reduced-motion: no-preference)`.

### Don't

- Don't load webfonts. System stacks only.
- Don't invent testimonials, partner logos, customer counts, "trusted by" claims, or fake metric numbers.
- Don't use the celltype palette for non-celltype UI elements.
- Don't add icons from a library (Lucide, Heroicons, etc.). The page is mono and terminal; an icon set breaks the register. If a glyph is required, use a Unicode geometric (`→`, `·`, `◐`, `●`, `○`, `↑`).
- Don't add decorative scatter, hexagons, rotated squares, or gradient blobs — locked from 2026-06-08 logo run, D-L08.
- Don't use shadow, glow, or blur on cards. The running pill pulses via opacity only.
- Don't center the hero. Asymmetric left-heavy layout is the composition.
- Don't repeat the same color twice in the hero. `colors.accent` is unused in v1 (no CTA card); `colors.warn` belongs to the running step. Don't paint both at once.
- Don't add a primary CTA. The page is a schematic introduction; navigation is via the nav (`Try` only, per R3). The `colors.accent` surface is unused in v1.
- Don't add a separate `Dashboard` or `Login` nav link. The nav's right cluster is `Try` + mode toggle, full stop.
- Don't show a real screenshot from a paper figure. The UMAP and KG on the landing are illustrative but not stolen — they reference no real data, no real gene names, no real celltype names.
- **Don't reference specific data instances on the page** (per D-L10). The page is schematic-only:
  - No task IDs (no `PRJNA662627`)
  - No species names (no *Zea mays*, no *Oryza sativa*)
  - No gene names (no `zmRbcS`, no specific marker genes)
  - No celltype names in body prose (no `mesophyll`, no `bundle sheath`). Celltype as a category is fine.
  - No specific file sizes in stdout (no `214MB`)
  - No specific run timings (no `3.1s`, no `~42s`)
  - No specific cluster / celltype counts (no `8 clusters resolved to 6 celltypes`)
  - No real UMAP coordinates or cluster shapes
  - No real CSV values
- Don't add a primary CTA. The page is a schematic introduction; navigation is via the nav (`Login`, `Dashboard`, in-page anchors). The `colors.accent` surface is unused in v1.
- Don't ship `[Paper PDF]` or `[GitHub]` placeholders as live `href="#"` links to a 404. Add `aria-disabled="true"` and `tabindex="-1"` until the real URL is filled, or render the link as styled text.
- Don't use the word "fashion" on the page itself. (The word appears in the designer's brief, not in the rendered output.)

---

_End of DESIGN.md._
