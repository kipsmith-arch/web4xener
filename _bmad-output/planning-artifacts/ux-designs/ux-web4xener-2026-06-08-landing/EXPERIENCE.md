---
name: xener-landing
description: Information architecture, behavior, states, interactions, accessibility, and journeys for the Xener marketing landing (/landing). Visual identity is owned by DESIGN.md; this document owns how the page works.
status: final
updated: 2026-06-08
project: web4xener
session: landing
route: /landing
ui_system: vanilla-html-then-vue
spine_owner: true
visual_identity_ref: ./DESIGN.md
mock_ref: ./mockups/landing.html
mock_raw_ref: ./.working/direction-B-landing.html
sources:
  - {planning_artifacts}/ux-design-specification.md
  - {planning_artifacts}/design.md
  - .decision-log.md
paper_citation: "[under review — author names withheld]"
demo_task: PRJNA662627  # dashboard-internal; the landing does NOT reference this ID (D-L10)
---

# EXPERIENCE.md — Xener Landing

> Information architecture, behavior, states, interactions, accessibility, and journeys for the marketing landing (`/landing`). Visual identity is owned by [`DESIGN.md`](./DESIGN.md); this document owns how the page *works* and references design tokens by name (`{colors.accent}`, `{type.display-hero}`, etc.).

---

## Foundation

- **Form factor:** web, desktop-first. Min viewport 1024px. A degraded tablet view (768-1023px) is acceptable; mobile (<768px) is **out of scope for v1**. The landing is research-tool promotional copy aimed at desktop readers (paper viewers, peer researchers, lab-internal links). A mobile story is a separate epic.
- **UI system:** the landing is built as a single self-contained HTML page first (`.working/direction-B-landing.html`), then promoted to a Vue view (`frontend/src/views/Landing.vue`) in a future story. Both implementations must use the same token names from `{DESIGN.md}` so the visual identity transfers without re-design. Element Plus is **not** used on this page — the page's terminal register fights Element Plus's defaults. The page is a sibling surface to the dashboard, not a child of it.
- **Reference page (mock):** `mockups/landing.html` (after promotion from `.working/direction-B-landing.html`).
- **Out of scope (existing pages, untouched):** `/` (Lab Dashboard), `/result/{taskId}`, `/admin`. These continue to be governed by `_bmad-output/planning-artifacts/ux-design-specification.md` (2026-04-13). Their 404 surface (referenced in §State Patterns below) is defined in that document.
- **Schematic-only page (D-L09, D-L10).** The landing is a schematic introduction. It does not reference any specific task ID, species name, gene name, celltype name, file size, run timing, or cluster count. Domain concepts (file formats, pipeline step names, hyperparameter keys, KG node types, celltype as a category) are preserved. Specific instances are not. The dashboard's own demo task (`PRJNA662627`) and its `celltype-demo` palette mapping are dashboard-internal — the landing does not advertise them.

---

## Information Architecture

### Surfaces

| Route | Purpose | Auth | Owner document |
|---|---|---|---|
| `/` | Homepage — the marketing landing (this spine). First surface visitors see. | Public | **This spine** |
| `/try` | The task submission interface — the workbench. Submit a task, see the queue, run the pipeline. | Public (guest can submit public tasks) | `ux-design-specification.md` |
| `/result/{taskId}` | Visualize a completed task's UMAP, KG, refine | Public for public tasks; JWT for private | `ux-design-specification.md` |
| `/admin` | Admin console | JWT + admin role | `ux-design-specification.md` |

**Notes on route changes (D-L13):**
- The marketing landing is the **default root** at `/`. Visitors who hit `https://xener.example/` see the landing first.
- The Lab Dashboard (formerly at `/`) moves to `/try`. The UX is unchanged; only the route changes. The new mental model is "homepage at `/`; product entry at `/try`".
- `/login` is **removed**. The product is public-access. No email-code login flow. Admin auth is separate (see `/admin`).
- The `/landing` route from R1 is **superseded** by the new `/`. The `/landing` redirect (if any) is out of scope for this spine.

### Landing page section map

The landing is a single scrollable page with 6 anchored sections + nav + footer. Anchor ids double as visible eyebrow labels (see `C-09` in `DESIGN.md`).

| # | Anchor | Section purpose | Primary content | Length target |
|---|---|---|---|---|
| 0 | (top) | Fixed nav | Logo slot · anchors · `Try` · mode toggle | 56px tall, position: fixed |
| 1 | `#hero` | What is Xener (schematic) | Wordmark · one-line tagline · 4 pipeline step cards | 100vh on first visit, shrinks to fit on scroll |
| 2 | `#schematic` | What a result looks like (schematic) | Schematic UMAP scatter · abstract legend · placeholder CSV | ~600px |
| 3 | `#graph` | Why a knowledge graph (schematic) | Static subgraph SVG with generic labels · excerpt XML · one paragraph | ~500px |
| 4 | `#box` | What's in the box | Input / Pipeline / Output three-column | ~400px |
| 5 | `#how` | How it works | 3-4 paragraph prose, ties to pipeline cards | ~500px |
| 6 | `#cite` | Paper & source | Citation · BGI · GitHub | ~300px |
| 7 | (bottom) | Footer | One line: BGI · build · top anchor | 48px tall |

### Navigation model

- **In-page anchors.** Top nav anchors scroll-smoothly to the 6 sections. Each `<section>` has `scroll-margin-top: 80px` to clear the fixed nav. `scroll-behavior: smooth` is overridden to `auto` in `@media (prefers-reduced-motion: reduce)`.
- **Outbound routes (D-L13, D-L14):**
  - Nav `Try` → `GET /try` (the task submission interface)
  - Nav anchor `cite` → external `[Paper PDF]` (placeholder URL until paper lands)
  - Nav anchor `cite` → external `[GitHub]` (placeholder URL — repo is the public `web4xener`)
- **No hero CTA.** The hero is a schematic; there is no outbound action in the hero. Visitors who want to use the product click `Try` in the nav.
- **No `Dashboard` and no `Login`** in the nav. The right cluster is `Try` + mode toggle. (D-L13 removed `/login`; D-L14 simplified the nav to one outbound action.)
- **No mega-menu, no dropdowns, no modals on the landing.** The page either scrolls or it doesn't.

### Cross-page state

- The landing does not require auth. It does not write to user state. It does not preload dashboard data.
- The landing reads `localStorage["xener-landing-theme"]` on load to set `html[data-theme]`. If absent, default to `dark`. (The localStorage key is `xener-landing-theme`, not `xener-theme` — contract with the C-08 mode toggle.)
- The landing has no notion of "the current user." `Try` is a hard link to `/try`; there is no auth state on the landing. The dashboard at `/try` is public-access.
- The page does not point at any specific task. The dashboard's demo task (`PRJNA662627`) is dashboard-internal; the landing does not advertise it.

---

## Voice and Tone

Brand voice lives in `DESIGN.md` §Brand & Style; this section is the operational layer.

### Voice

- **Terse.** Short sentences. No adverbs. The page reads like a deploy log with paragraphs.
- **Domain-correct.** Use exact field names from `design.md` and the YAML schema. Don't paraphrase "annotation result" as "the answer".
- **First-person plural, sparingly.** None in v1. (The spine allows ≤1 occurrence, near the citation; the page uses 0.)
- **No "we believe", "passionate about", "powerful", "robust", "cutting-edge", "AI-powered".** Banned-list enforced.

### Tone per section

| Section | Tone | Sample |
|---|---|---|
| `#hero` | Declarative | "Cross-species single-cell cell-type annotation, grounded in a knowledge graph." |
| `#schematic` | Demonstrative (schematic) | "UMAP, schematic. 6 illustrative clusters, no real data." |
| `#graph` | Explanatory | "Each cluster's annotation path is a small graph: species → gene → homolo → celltype, with edge weights carried from the source KG." |
| `#box` | Listing | "Input: `.h5ad`, `.fasta`, up to 1024 MB." (terse, scannable) |
| `#how` | Narrative | 3-4 short paragraphs that name the YAML, the KG, and the resolve. |
| `#cite` | Citation | Real citation block. No "see also" or "explore more". |

### Microcopy rules

- **No outbound action in the hero.** The hero is a schematic intro; visitors navigate via the nav (`Dashboard` for the workbench, `Login` for the email-code flow). The hero has no buttons, no links to specific data, no "View Demo" affordance.
- **Buttons are verbs.** `Login` (verb), `Dashboard` (noun — it's a destination, not an action; acceptable as a nav link). No "Click here", no "Learn more", no "View Demo".
- **File names and command names are code-styled** (`<code>data_info.yaml</code>`).
- **Species names are NOT used on the page.** Species as a category is a concept that appears in the body prose (e.g. "model species"), but no specific species name (*Zea mays*, *Oryza sativa*) is named in the rendered output.
- **Status pills are 1-2 words.** `done`, `running`, `queued`, `failed`. Never "in progress" or "successfully completed".
- **The word "fashion" never appears on the page.** (The word appears in the designer's brief, but is banned from rendered output. See `DESIGN.md` §Do's and Don'ts.)
- **Celltype names are NOT used in body prose.** `celltype` as a category is fine (e.g. "the algorithm resolves a cluster to a celltype"). Specific celltype names (`mesophyll`, `bundle sheath`, `guard cell`, etc.) are not used on the page. The dashboard's UMAP uses the specific names; the landing's UMAP uses `cluster_1`..`cluster_6`.
- **Specific file sizes and run timings are NOT shown.** Pipeline card stdout uses concept labels (`.h5ad + .fasta`, `data_info.yaml`, etc.) but no specific byte sizes or seconds. The meta line on the right of the status pill is empty or `~`.
- **Hyperparameter names are kept as concept labels.** `decay_factor`, `cluster_key`, `mode`, `marker_weight_method`, `top_num` are YAML keys; they appear as labels. Their example values (e.g. `0.7`, `leiden`, `path`, `prod`, `30`) are illustrative defaults from `design.md` and may be shown — they are hyperparameters, not data instances.
- **No invented numbers.** Counts, sizes, durations, cluster resolutions are not invented for the page. If a section needs a number for a layout (e.g. "6 illustrative clusters" in the UMAP legend), it must be acknowledged as a placeholder convention, not a measurement.

### Banned phrases (enforced by reviewer gate)

The canonical home of this list is `DESIGN.md` §Do's and Don'ts. The list is restated here for runtime copy-review use:

- "trusted by"
- "used at" (with no real institution named)
- "powerful", "robust", "scalable" (without an explicit number)
- "AI-powered", "next-generation", "cutting-edge"
- "click here", "learn more", "read more"
- "we believe", "we're passionate", "passionate about"
- "Lorem ipsum" or any other placeholder that doesn't resolve to a real artifact
- Any testimonial that doesn't resolve to a real name + real institution
- "fashion" (as rendered output)

---

## Component Patterns

> Visual specs in `DESIGN.md`. This section is the behavioral layer: when does each component appear, what does it do, what state does it have.

### Nav (C-01)

- **Sticky on scroll.** Always visible from y=0.
- **Anchor links** change `colors.accent-2` → `colors.text` on hover with 1px underline. **No active-section highlighting on v1** (the page is short enough that scroll position is obvious). A future story can add IntersectionObserver-driven active-state if analytics show users miss sections.
- **Login link** is always a hard link to `/login`, regardless of auth state. The landing has no auth state.
- **Mode toggle** is the only interactive control. See Mode toggle below.

### Pipeline step cards (C-02)

- **4 cards in the hero row.** 4 algorithm steps: `init`, `markers`, `weights · homolo`, `annotation`. **No CTA card.** The page is schematic-only (D-L09).
- **Heights are intentional and asymmetric** via per-card `min-height: 200px` / `max-height: 280px` plus varying stdout length. Card 1 (`init`) is the tallest. Cards 2 (`markers`) and 3 (`weights · homolo`) are mid-height. Card 4 (`annotation`) is the shortest.
- **Status pill colors** (bound to token names; not free-text adjectives):
  - `done` → border + text `colors.accent`
  - `running` → border + text `colors.warn` + pulse animation (1.5s loop, opacity only, gated by reduced-motion media query)
  - `queued` → border + text `colors.text-dim` (raised from `text-mute` for AA contrast at 11px)
  - `failed` → border + text `colors.err` (not shown in v1)
- **Status pill `aria-label`:** "done, status indicator green" / "running, status indicator amber, pulsing" / "queued, status indicator muted" / "failed, status indicator red". Native `role="status"`.
- **Card `aria-label`:** "Step 01 init, completed (schematic)". No specific timing. The card's stdout is illustrative.
- **Stdout (`<div class="body">`)** is `aria-hidden="true"` so screen readers do not read the full output; the card's `aria-label` carries the summary.
- **The 4 step cards are not clickable.** They are decorative-but-honest (they show real algorithm concepts; they don't go anywhere when clicked).
- **Stdout content is concept-only.** No `--task <id>` flag. No specific `.h5ad` or `.fasta` filenames (e.g. no `PRJNA662627.h5ad`, no `Zea_mays.fasta`). No specific file sizes (`~214MB`, `~38MB`) or run timings (`3.1s`, `~42s`). The meta line on the right of the status pill is `~` or empty.
- **No copy-to-clipboard, no tooltip on hover** in v1. Future story: clicking a card copies the command to clipboard.

### CTA card (C-02 variant) — **intentionally absent**

- The R1 CTA card is removed in R2 (D-L09). The hero has 4 cards, not 5. There is no inverted accent surface on the page. The `colors.accent` token is reserved for status `done` and code keywords; no UI element carries an accent fill.
- A future story may re-introduce a CTA card if a public demo task is set up; see `DESIGN.md` §C-03.

### Primary CTA (C-03) — **intentionally absent**

- The landing has no primary CTA. The page is a schematic introduction; visitors navigate via the nav (`Dashboard`, `Login`, in-page anchors).
- The `button-primary` token is kept in the DESIGN.md frontmatter as a future-use slot but has no rendered instance in v1.

### Secondary text link (C-04)

- `type.body` (15px) `colors.accent-2` default, `colors.text` on hover with 1px underline.
- Used for: the `Try` link in the nav (D-L13), and all in-text links in `#how` and `#cite`.
- **Not used in the hero.** The hero has no outbound action (D-L09).
- Placeholder links (`[Paper PDF]`, `[GitHub]`) that don't yet resolve to a real URL carry `aria-disabled="true"` and `tabindex="-1"` so keyboard users don't tab to a dead link. The link is rendered as styled text (no underline) until the URL is filled.

### UMAP scatter (C-05) — schematic

- **Static SVG, no pan/zoom in v1.**
- **Container** has no border-radius (sharp). Background is `colors.bg-card`.
- **Legend** is a horizontal strip below the SVG, 6 cells. Each cell is a 10px colored square + generic label (`cluster_1`, `cluster_2`, ... `cluster_6`) in `type.mono-sm`.
- **Caption** above the SVG: `UMAP, schematic. 6 illustrative clusters, no real data.` in `type.body-sm` `colors.text-dim`.
- **`role="img" aria-label="Schematic UMAP scatter, 6 illustrative clusters, no real data"`** on the `<svg>`.
- **The image is illustrative, not data-faithful.** The dot positions are hand-placed for the mock to read as "6 clusters". The colors are drawn from the abstract 6-color palette (the first 6 entries of `colors.celltype-palette`), not from `colors.celltype-demo` (which is the dashboard's mapping, not the landing's). The `celltype-demo` mapping in the DESIGN.md frontmatter is preserved as the dashboard's source of truth; the landing simply does not use it.
- **"Unassigned / low-confidence" dots** (if any) are rendered in `var(--text-mute)` at 0.5 opacity, **never** in a palette color.

### CSV preview (C-06) — schematic

- 4 rows of placeholder CSV. The column names are real concepts (`UMAP_1, UMAP_2, seurat_clusters, xener`) — these are the columns of the real `xener_result.csv` per `design.md`. **The values are placeholder** (e.g. `–`, `–`, `–`, `<label>`) — no specific UMAP coordinates, no specific cluster integers, no specific celltype strings.
- The `xener` column (the answer slot) is highlighted in `colors.accent`. Other columns are `colors.text`.
- Caption above: `xener_result.csv · head 4 rows (schematic)`.
- The block is read-only. No copy button, no expand.

### Knowledge-graph SVG (C-07) — schematic

- Static, ~600×400.
- Node types from `design.md` XML schema: `species`, `gene`, `homolo`, `celltype`. **Labels are generic**: `species_A`, `species_B`, `gene_1`, `gene_2`, `gene_3`, `homolog_1`, `celltype_X`, `celltype_Y`. No real species names, no real gene names.
- **Re-tokenization (landing-specific):** the KG node strokes use the page's status tokens, not the celltype palette. `species` and `celltype` use `colors.accent`; `gene` uses `colors.accent-2`; `homolo` uses `colors.warn`. This is a deliberate re-illustration; the dashboard's KG uses the original palette. See `DESIGN.md` C-07.
- Edge weights are illustrative (`0.X` placeholders). Edge weights drive stroke-width. Edge opacities at `colors.text-mute` 0.4-0.8.
- **Each node and edge has a `<title>` child** with a one-line description. Native browser tooltip on hover; no JS.
- `role="img" aria-label="Schematic knowledge subgraph: species root walking through marker genes and homologs to a celltype, illustrative"` on the `<svg>`.
- Below the SVG: an excerpt of `cluster_*_gene2celltype.xml` in a `<pre>` block, ~6 lines, with generic placeholders (`<node name="gene_X" type="gene" weight="0.X">` etc.). The format matches `design.md`; the values are illustrative.

### "What's in the box" three-column (C-10)

- Three equal columns at ≥1024px. Stack at <1024.
- Items are `<li>` rows: `[name mono-sm] [badge mono-xs]`.
- Badges show format/role (e.g. `csv`, `xml`, `h5ad`, `fasta`, `yaml`).
- No icons, no images. The text and badges are the entire content.

### Section header (C-09)

- Eyebrow + heading + optional one-line desc.
- **The eyebrow text doubles as the in-page anchor id** (`#hero`, `#schematic`, `#graph`, `#box`, `#how`, `#cite`). Same string used as the section's visible label and as the URL fragment for deep links.
- The `<section>` carries `id="hero"` (etc.) and `scroll-margin-top: 80px` so the sticky nav doesn't cover the heading on anchor scroll.
- The `#schematic` section (formerly `#result`) uses the heading "What a result looks like" with desc "Schematic. Not a real result." The eyebrow `#schematic` is the anchor id and the nav link text.
- **No per-section active-state highlighting in v1.** A future story can add IntersectionObserver-driven active-state if analytics show users miss sections.

### Mode toggle (C-08)

- **Two `<button>` elements** with `aria-pressed` state, one per theme. No `<input>`, no `<label>`, no hidden checkbox.
- **Each segment is independently focusable.** Tab focuses each segment; Enter or Space activates the focused segment.
- **State persists in `localStorage["xener-landing-theme"]`** (the key is `xener-landing-theme`, NOT `xener-theme` — this is a contract with `§Cross-page state`).
- **On first visit**, default to `dark`. The `prefers-color-scheme: light` CSS media query also sets light mode for visitors with no JS (or with JS disabled).
- The page must still work with JS disabled. The CSS provides a `prefers-color-scheme: light { html:not([data-theme]) { ... } }` fallback so OS-level light mode wins for visitors who don't have a saved preference and have JS off.
- `aria-label="Dark theme"` / `aria-label="Light theme"`.

### Nav (C-01)

- **`position: fixed; top: 0; left: 0; right: 0;`** (D-L14). Always visible at the top of the viewport, regardless of scroll position. The body (or `<main>`) gets `padding-top: 56px` to compensate for the nav being taken out of document flow.
- **Anchor links** (in-page) change `colors.accent-2` → `colors.text` on hover with 1px underline. **No active-section highlighting on v1.**
- **`Try` link** in the right cluster, before the mode toggle (D-L13, D-L14). `Try` is a verb and a destination. It's a hard link to `GET /try`. `aria-label="Open the lab dashboard, start a task"`.
- **No `Dashboard` link** (removed in R3). The user questioned the purpose of the `Dashboard` link in R2; R3 simplifies the right cluster to one outbound action.
- **No `Login` link** (removed in R3). The `/login` route is gone (D-L13). The product is public-access; the dashboard at `/try` does not require auth.
- **Mode toggle** is the only interactive control. See `C-08` above.

### Footer (C-11)

- One line, three clusters. BGI line on the left, build placeholder in the center, `↑ top` button on the right.
- `<footer role="contentinfo">`.
- The `↑ top` button scrolls to y=0 via `window.scrollTo({ top: 0, behavior: 'smooth' })`. `behavior: 'smooth'` is overridden to `'auto'` in `@media (prefers-reduced-motion: reduce)`. No URL hash change — the page has no `#top` id, the URL stays clean.

---

## State Patterns

### Page states

| State | Trigger | What user sees |
|---|---|---|
| **Default** | First visit, JS off, no localStorage | `dark` mode (CSS default). All content visible. Mode toggle shows `DARK` as active (`aria-pressed="true"`). |
| **Default + saved preference** | Any visit with `localStorage["xener-landing-theme"]` set | `light` or `dark` per storage. |
| **`prefers-color-scheme: light`, no saved preference** | OS set to light, first visit, no JS, no storage | `light` mode wins via CSS media query fallback. Toggle reflects `LIGHT` active. |
| **Reduced motion** | `prefers-reduced-motion: reduce` | Status pill pulse and terminal cursor blink disabled. `scroll-behavior: auto`. All other content identical. |
| **404 (route not found)** | Visiting `/landing/anything-else` or any non-`/landing` path under `/landing/*` | Falls through to the dashboard's 404 surface, which is defined in `ux-design-specification.md`. The landing does not ship its own 404. The route is `/landing` and only `/landing`. |
| **Permission-denied** | N/A | The landing is fully public. No auth or private data. |
| **Cold-load / loading** | N/A | The landing is static. Nothing to load. |
| **Error** | N/A | The landing is static. No data fetch. |

### Focus & keyboard (global rule)

All interactive elements are reachable via Tab. The tab order is: skip link → nav anchors (left to right) → `Try` → mode toggle segments (Dark, then Light) → in-page anchor links in body prose (in DOM order) → footer `↑ top` button. No element carries `tabindex > 0`. Focus visibility is provided by a global `:focus-visible { outline: 2px solid var(--accent-2); outline-offset: 2px; }` rule (see `DESIGN.md` §Elevation & Depth). The skip link is visually hidden until `:focus-visible`, then positioned at `left: 8px; top: 8px`.

### Component states

#### Pipeline step card

| State | Visual | Behavior |
|---|---|---|
| `done` | `colors.accent` dot, `done` label, last stdout line `ok <thing>` | Static |
| `running` | `colors.warn` dot pulsing (1.5s loop, opacity 1 → 0.4 → 1, no glow), `running` label, last stdout line `▌` cursor | Cursor blinks 1.0s. Both animations gated by reduced-motion. |
| `queued` | `colors.text-dim` dot, `queued` label, stdout `…waiting for step N` | Static |
| `failed` | `colors.err` dot, `failed` label, last stdout line `error: …` | Static. **Not shown in v1; reserved for future story if the landing grows a "live demo" section.** |

#### CTA card (5th pipeline card) — **removed in R2**

- The R1 CTA card is removed in R2 (D-L09). The hero has 4 cards, not 5. There is no inverted accent surface on the page. No state table is needed.
- A future story may re-introduce a CTA card; see `DESIGN.md` §C-03.

#### Mode toggle

| State | Visual | Behavior |
|---|---|---|
| Dark active | `DARK` segment on `colors.bg-card` with `colors.border-strong`, `aria-pressed="true"`. `LIGHT` segment on `colors.bg-elev`, `aria-pressed="false"`. | Click or Enter/Space on `LIGHT` → swap. |
| Light active | Inverse. | Click or Enter/Space on `DARK` → swap. |
| Hover on inactive segment | `colors.text` (brighter) | Click or Enter/Space → swap. |
| No localStorage, JS off | CSS `prefers-color-scheme: light` wins for light-OS users; otherwise `dark` default. | Toggle is non-functional without JS; page still renders. |

#### Anchor link

| State | Visual | Behavior |
|---|---|---|
| Default | `colors.accent-2` | — |
| Hover | `colors.text` + 1px underline | — |
| `:focus-visible` | 2px `colors.accent-2` outline offset 2px | Keyboard only |
| Visited | No change (terminal register doesn't differentiate) | — |
| Placeholder (`[Paper PDF]`, `[GitHub]`) | Styled text, no underline, `aria-disabled="true"`, `tabindex="-1"` | Inert until real URL is filled. |

#### Secondary text link (`Dashboard` in nav, `Login` in nav, in-prose links)

| State | Visual | Behavior |
|---|---|---|
| Default | `colors.accent-2` | — |
| Hover | `colors.text` + 1px underline | — |
| `:focus-visible` | 2px `colors.accent-2` outline offset 2px | Keyboard only |

---

## Interaction Primitives

The page has very few interactions by design.

| Interaction | Trigger | Result |
|---|---|---|
| Anchor scroll | Click an in-page anchor in the nav | Smooth scroll to the section, `scroll-margin-top: 80px` accounts for fixed nav. URL hash updates to the anchor id (deep-linkable). `scroll-behavior: smooth` is overridden to `auto` in `prefers-reduced-motion: reduce`. |
| Try navigation | Click `Try` in the nav | Navigate to `/try` (the task submission interface). Same-tab. `aria-label="Open the lab dashboard, start a task"`. |
| Mode toggle | Click or Enter/Space on `DARK` or `LIGHT` segment | Sets `html[data-theme]`, writes to `localStorage["xener-landing-theme"]`. Each segment is a separate `<button>`. |
| External link | Click `[Paper PDF]` or `[GitHub]` (when URL is filled) | Standard link. `target="_blank"` `rel="noopener noreferrer"`. Placeholder state: `aria-disabled="true"` `tabindex="-1"` until filled. |
| Footer `↑ top` | Click the button | `window.scrollTo({ top: 0, behavior: 'smooth' })`. `behavior: 'auto'` in reduced-motion. No URL hash change. |
| Browser back | User pressed back | Returns to whatever was before `/` (likely a search engine or external paper site). The page does not push history. |
| KG hover | Hover a node or edge in the KG SVG | Native browser tooltip via `<title>` child. No JS. |

There are no hover-triggered modals, no dropdowns, no carousels, no in-page forms, no search, no filter. There is no CTA in the hero. The nav has one outbound action: `Try`.

---

## Accessibility Floor

> Visual contrast lives in `DESIGN.md`. This section is the behavioral accessibility contract.

### Keyboard

- **Skip link:** first focusable element in DOM, visually hidden until `:focus-visible`, anchored to `#hero`. `<a class="skip" href="#hero">Skip to main content</a>`.
- **All interactive elements reachable via Tab.** The tab order is documented in §Focus & keyboard above.
- **No keyboard traps.** The mode toggle is two separate `<button>`s; Tab moves cleanly between them. Each segment accepts Enter or Space.
- **`<a>` vs `<button>`:** anchors for navigation, buttons for actions. Mode toggle is `<button>` (action). Footer `↑ top` is `<button>` (action). Nav anchors, CTA card link, secondary text link, `[Paper PDF]`, `[GitHub]`, in-prose links are `<a>` (navigation).
- **Anchor scroll respects `prefers-reduced-motion: reduce`.** Native `scroll-behavior: smooth` is overridden in `@media (prefers-reduced-motion: reduce) { html { scroll-behavior: auto; } }`.

### Screen reader

- **Page `<title>`:** "Xener — Cross-species single-cell annotation".
- **`<html lang="en">`.**
- **Landmark roles:** `<header role="banner">` (nav), `<main>` wrapping `#hero` to `#cite`, `<footer role="contentinfo">`. The hero is `<section id="hero">` (not a `<header>`), so the only `<header role="banner">` is the nav.
- **Heading order:** one `<h1>` (the wordmark "Xener" in the hero, styled with `type.display-hero`), `<h2>` per section, `<h3>` for sub-blocks. No skipped levels.
- **Pipeline step cards** are `<article>` elements with a heading per card. Each has an `aria-label` summary; the `<div class="body">` (stdout) is `aria-hidden="true"` so screen readers do not read the full output.
- **CTA card** is the page's single primary affordance — **removed in R2** (D-L09). The page has no primary CTA. Visitors navigate via the nav (`Dashboard` or `Login`).
- **Mode toggle** is two `<button aria-pressed>` elements, one per segment.
- **Decorative SVGs** (the UMAP scatter, the KG subgraph) have `role="img"` and an `aria-label` that summarizes the figure. The KG SVG also has `<title>` children on every node and edge for tooltip + screen-reader detail.
- **Status pills** carry `aria-label` with status + dot color ("done, status indicator green" etc.).
- **Placeholder links** (`[Paper PDF]`, `[GitHub]`) are `aria-disabled="true"` and `tabindex="-1"` until the real URL is filled.

### Color and contrast

- Dark mode: `colors.text` (#E6EDF3) on `colors.bg` (#0B0F14) → 14.8:1 (AAA).
- Light mode: `colors.text` (#1F2328) on `colors.bg` (#FAFBFC) → 14.2:1 (AAA).
- `colors.text-dim` on `colors.bg`: 7.4:1 dark, 6.8:1 light (AA Large + AA Normal).
- `colors.text-mute` on `colors.bg`: ~5.5:1 dark, ~5.0:1 light (AA Normal at ≥14px).
- CTA card text `colors.bg` on `colors.accent` fill: 14.8:1 dark (#0B0F14 on #7EE787) / 5.0:1 light (#FAFBFC on #1A7F37). The light-side 5.0:1 is at the AA Normal border; the text is 14px / 500 weight which passes. Future iterations at 12px+ should re-test.
- Celltype palette vs `colors.bg-card` in light mode: the demo's 6 celltypes are drawn from the high-contrast subset (all ≥3:1 on white per WCAG 1.4.11). Accent-grade palette colors are not used in the demo.
- Status pill text in dark mode: `colors.accent` (12.7:1), `colors.warn` (10.5:1), `colors.text-dim` (6.5:1) — all pass AA at 11px. The queued pill uses `colors.text-dim` (not `text-mute`) for this reason.
- Status pill text in light mode: same token names, but `colors.text-dim` = #59636E on #FFFFFF = 7.0:1. All pass.

### Motion

- `prefers-reduced-motion: reduce` disables the running-status pulse and terminal cursor blink. Static dots, no cursor.
- `scroll-behavior: smooth` is overridden to `auto` in the same media query.
- The pulse animation uses opacity only (no `box-shadow` glow), so even with the animation on, the surface has no elevation illusion.
- No auto-playing video, no parallax, no scroll-jacking.

### Touch and pointer

- Click targets ≥36px tall where feasible. The CTA card is the full card height (≥200px). The mode toggle segments are 32px tall × ~56px wide. Nav anchor click area is the full 56px-tall row (link uses `padding-block: 16px` to expand the hit area to the row).
- No hover-only content. All information visible without hover.

### Internationalization

- v1 ships English only. `lang="en"` on `<html>`. The page is not localized. If a future story requests Chinese, it is a separate surface (not a translation toggle on this page).

---

## Key Flows

### User journeys (derived from sources)

The decision log identifies `audience = plant single-cell researchers` (D-L01, D-L03). The flows below are derived from that audience plus the IA surfaces. Names are invented for narrative clarity and are not extracted from a UJ table in the source documents.

### Flow 1 — Dr. Park reads the paper, follows the link

> **Protagonist:** Dr. Park, postdoc in plant genomics, just finished reading the Xener paper in *Plant Cell* (placeholder; the actual paper is `paper_citation: '[under review]'` per the frontmatter). She's evaluating the methodology before adopting it. She clicks the paper's link to the project page.

1. Arrives at `/landing` from a search engine or paper. The page paints the hero in dark mode (default).
2. She reads the tagline and the 4 pipeline step cards. She recognizes the step names from the paper's Methods section — `init`, `markers`, `weights`, `annotation`. Trust signal: +1 (the page matches the paper's vocabulary).
3. She scrolls to `#schematic`. She sees the UMAP (illustrative, no real data) and the placeholder CSV. She notes that the legend uses `cluster_1`..`cluster_6` (not specific celltype names). She hovers the legend cells; nothing happens (legend is not interactive in v1).
4. She scrolls to `#graph`. The static SVG shows the species → gene → homolo → celltype topology with generic labels (`species_A`, `gene_1`, `homolog_1`, `celltype_X`). The XML excerpt confirms the format from `design.md`. Trust signal: +2 (the topology is faithful, the values are illustrative).
5. She scrolls to `#box` and `#how`. She reads the prose. It names the same fields from the paper (`decay_factor`, `marker_weight_method`, `cluster_key`). No new claims, no marketing fluff.
6. She reaches `#cite` and sees the paper citation block. She clicks `[GitHub]` to confirm the repo is public. New tab opens.
7. **Climax:** she clicks the `Try` link in the nav. She lands on `/try` (the task submission interface, governed by `ux-design-specification.md`) and can submit her own task to evaluate the algorithm on her data. No signup.
8. She closes the tab. No signup, no email collected. She will mention the page to her PI.

**Failure modes this flow must survive:**

- Step 2: if the step names don't match the paper, she leaves. (Mitigation: step names verbatim from `design.md`.)
- Step 3: if the schematic UMAP loads slowly, trust signal goes negative. (Mitigation: SVG is inline, no network call, no lazy load.)
- Step 4: if the KG topology is not faithful to the paper, she notices. (Mitigation: node types `species / gene / homolo / celltype` are verbatim from `design.md` §cluster_0_gene2celltype.xml schema.)
- Step 6: if `[GitHub]` is a 404, she leaves. (Mitigation: link is `aria-disabled="true"` `tabindex="-1"` until the real URL is filled; never ships a 404.)
- Step 7: if `Try` is missing or hard to find, she can't get to the product. (Mitigation: `Try` is the only outbound action in the nav, anchored at the top of the page at all scroll positions (fixed). It is rendered as `colors.accent-2` text in the right cluster, between the section anchors and the mode toggle.)
- Secondary failure: the `prefers-reduced-motion: reduce` CSS rule may not be applied if the landing's CSS file fails to load. (Mitigation: graceful degradation — the page still works, just with motion that some users cannot disable.)

### Flow 2 — Lab-internal link, casual visitor

> **Protagonist:** Mike, a new rotation student in Dr. Park's lab. He was sent a link to `/landing` by his PI as "skim this, then run a task".

1. Arrives at `/landing` from a Slack DM. The page loads.
2. He scrolls through the sections quickly (he's a casual visitor, not a deep reader).
3. He clicks the `Try` link in the nav (top-right cluster, between the section anchors and the mode toggle). He lands on `/try` and proceeds to submit a task per the dashboard's UX spec.
4. He never sees the `#cite` section. That's fine — the landing is for outsiders.

**Failure mode (primary):** if `Try` is missing or hard to find, Mike can't get to work. (Mitigation: the link is in the right cluster of the nav, always visible because the nav is `position: fixed`. It is rendered as `colors.accent-2` text and is the only outbound action in the right cluster.)

**Failure mode (secondary):** anchor scroll breaks in a no-JS or in-page browser. (Mitigation: anchor scroll uses native `<a href="#section">` semantics; no JS is required for the link to work. Smooth scroll is a CSS feature, not JS, and degrades to instant jump if `prefers-reduced-motion: reduce` is set.)

### Flow 3 — Accessibility, keyboard-only

> **Protagonist:** Sam, who uses a screen reader and keyboard navigation. He opens `/landing` from a paper.

1. The skip link is the first focusable element. He presses Tab, hears "Skip to main content, link", presses Enter. He jumps to `#hero`.
2. The screen reader announces: "Xener, heading level 1. Cross-species single-cell cell-type annotation, grounded in a knowledge graph. Main region." (per the keyboard a11y contract in `DESIGN.md`.)
3. He tabs through the hero (no CTA to tab to). He hears no link in the hero region other than the pipeline step cards (which are non-interactive `<article>`s with `aria-label` summaries).
4. He tabs to the nav. Tab order: hero → schematic → graph → box → how → cite → `Try` → mode toggle (Dark, then Light).
5. He lands on the mode toggle. He hears "Dark theme, button, pressed" (or "Light theme, button, pressed" depending on default). He presses Enter on the inactive segment; mode swaps; he hears the new state.
6. He tabs to the pipeline step cards. Each is announced as an article with its summary: "Step 01 init, completed (schematic), done, status indicator green." The stdout is hidden from the screen reader.
7. **Climax:** he activates the `Try` link in the nav. He arrives at `/try` (the task submission interface, governed by `ux-design-specification.md`), which is the dashboard's existing accessible surface; he is in the regular flow from here.

**Failure mode (primary):** if the skip link is missing, he has to tab through 5+ nav anchors before reaching content. (Mitigation: skip link is the first element in DOM order.)

**Failure mode (secondary):** `prefers-reduced-motion: reduce` is not applied to the smooth scroll on the anchor links. Sam does not perceive motion but the CSS media query still applies; the anchor scroll is instant, not smooth. (Mitigation: see §Accessibility Floor §Motion; the rule is in the spine and must be in the CSS.)

---

## Inspiration & Anti-patterns

### Inspiration

| Reference | What we take |
|---|---|
| Vercel.com | Mono-heavy hero, deploy-log register, dark-by-default with one honest light flip, restrained accent. |
| Railway.app | Same register, slightly more color in the type, pipeline-as-product positioning. |
| Replicate.com | "Run this model" framing — primary CTA opens a real runnable thing, not a signup. |
| Pudding.com | Editorial layout discipline — asymmetric columns, generous negative space, large restrained type. |
| Quanta Magazine | Honest, evidence-led prose. No "we believe" or "imagine if". |

### Anti-patterns (canonical home: `DESIGN.md` §Do's and Don'ts)

| Anti-pattern | Why forbidden |
|---|---|
| Decorative scatter dots, hexagons, rotated squares | No domain meaning. The 2026-06-08 logo session rejected these explicitly. |
| Stock photography of scientists / lab / DNA helix | Generic, not specific to plant single-cell work, eats the calm register. |
| "Trusted by" logo wall with no real institutions | Misleading. The page is a research tool, not a SaaS. |
| Testimonial cards with stock headshots | Same. |
| Glowing CTA with shadow / gradient / glow on the running pill | Breaks the terminal register. The running pill pulses via opacity only. |
| Numbered metric counters (`over 10,000 cells annotated`) with no source | We don't have audited counts. Don't make them up. Legend percentages are labeled "approx." or stripped. |
| Auto-playing video in the hero | The page must paint in <100ms; video is forbidden. |
| Tooltips via JS on the KG SVG | Use native `<title>`. JS tooltips are overkill for 6 lines of explanation. |
| Mega-menu in the nav | The page has 6 anchors. A mega-menu would be absurd. |
| Drop shadows on cards | DESIGN.md says flat is the register. |
| Glassmorphism / blur on cards | Same. The nav blur is the only exception, and it's on the nav (per DESIGN.md). |
| Webfont loads | System stacks only. |
| Icons from a library | Breaks mono register. Use Unicode geometric. |
| Symmetric, centered hero | Asymmetry is the composition. |
| The word "fashion" appearing on the page | Banned from rendered output. The word appears in the designer's brief, not on the page. |
| The `ok` word painted in `colors.err` (red) | Semantically wrong. Use `.ok` (accent) for success; `.e` (err) for error. |
| The `.w` class for file sizes in stdout | Reserve `.w` for decay/warning numbers. File sizes use `colors.text-mute`. |
| Unassigned / low-confidence UMAP dots in a palette color | Use `var(--text-mute)` at 0.5 opacity. Palette is for celltypes only. |
| Celltype palette colors below 3:1 contrast on the demo background | Use the high-contrast subset (`DESIGN.md` frontmatter `celltype-demo`). |
| **A primary CTA in the hero (D-L09)** | The landing is a schematic intro. The page has no outbound action in the hero. The `colors.accent` surface is unused in v1. |
| **Specific data instance references on the page (D-L10)** | The page is schematic-only. No task IDs (no `PRJNA662627`), no species names, no gene names, no celltype names, no specific file sizes, no specific run timings, no specific cluster counts. Domain concepts are preserved; specific instances are not. |

---

## Responsive & Platform

### Viewport policy

- **Desktop ≥1280px** — primary target. The page is designed here first.
- **1024–1279px** — desktop compressed. Hero pipeline cards wrap to a 2×2 grid (the CTA card spans full width as a wide CTA). All other sections reflow naturally.
- **768–1023px** — degraded. Pipeline cards stack to 1-per-row. UMAP and CSV preview stack vertically. The "What's in the box" three-column stacks. Footer clusters wrap to 2 lines. Headings use `type.display-hero-sm` and `type.display-sec-sm`.
- **<768px** — out of scope. The landing may render but is not designed for it. We add a one-line visible note in the body at <768px: "Best viewed on a wider screen. The Xener dashboard at `/` is mobile-friendly." with a link to `/`.

### Reduced motion

`@media (prefers-reduced-motion: reduce)` overrides:
- The running-status pulse becomes static.
- The terminal cursor blink becomes static.
- The `scroll-behavior: smooth` on `<html>` becomes `auto`.
- The footer `↑ top` `window.scrollTo({ behavior: 'smooth' })` becomes `'auto'`.

### Print

- The landing prints as monochrome text. `colors.bg` becomes white, all text becomes black, accent becomes a hairline rule.
- Pipeline step cards print as bordered blocks.
- The CTA card prints as bordered block with a link URL underneath.
- SVG figures print at full width.
- The mode toggle prints as a static label ("Theme: dark" or "Theme: light").

### Browser support

- Evergreen Chrome, Edge, Firefox, Safari. No IE. No legacy Edge.
- The mode-toggle JS uses `localStorage`, `querySelector`, `addEventListener` — all baseline.
- `color-mix(in srgb, ...)` is required for hover states; supported in all evergreen browsers since 2023. Graceful fallback: the hover simply doesn't darken, which is acceptable.
- `prefers-color-scheme` and `prefers-reduced-motion` are baseline in evergreen browsers.

---

## Open questions (carry to Finalize)

- [ ] Confirm `web4xener` repo URL for the `[GitHub]` link.
- [ ] Confirm `[Paper PDF]` URL or remove the link.
- [ ] Decide whether the 4 pipeline step cards should fetch real public task statuses for a "live demo" section in a future story. (Out of scope for v1.)
- [ ] Decide whether the UMAP scatter's hand-placed dots should be regenerated from real data. (Out of scope for v1; flagged as a follow-up.)
- [ ] Confirm the route change is propagated to `frontend/src/router/index.js` and to the deployment configuration. The old `/` (Lab Dashboard) becomes `/try`; the old `/login` is removed. Visitors hitting the old `/` URL after deploy should be redirected to `/try` for backwards compatibility. (Out of scope for the spine; this is a routing-migration ticket.)
- [ ] Confirm the `ADMIN_EMAILS + password` admin auth flow (if any) is unaffected. `/admin` is unchanged; the admin route does not depend on `/login`.
- [ ] The dashboard's own `PRJNA662627` demo task (referenced in `demo_task:` frontmatter) is dashboard-internal and is no longer a landing concern. If the dashboard's demo task is renamed, only the dashboard's own UX spec needs to update.

---

_End of EXPERIENCE.md._
