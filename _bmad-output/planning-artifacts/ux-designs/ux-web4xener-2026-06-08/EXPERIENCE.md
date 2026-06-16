---
name: Xener
description: How the Xener logo appears in product surfaces and paper figures. The visual spec lives in DESIGN.md; this file covers where the mark lives, how it behaves, and accessibility.
status: final
updated: 2026-06-08
---

# Xener — Experience Layer

> Visual identity is in `DESIGN.md`. This file covers the *behavioural* layer: where the mark appears in the product and the paper, how it interacts with the surrounding context, and accessibility rules.

## Where the mark appears

| Surface | Variant | Min size | Notes |
|---|---|---|---|
| **Paper figure (title page, fig 1, method overview)** | `{components.mark-primary}` (`logo.svg`) | 25 mm print | Place in a clear corner of the panel, or as its own labelled panel. Maintain `{spacing.clear-space}` from any other element. |
| **Paper inline mention / citation** | `{components.mark-mono-black}` (`logo-mono-black.svg`) | 8 mm print | Single-ink respects B&W preprints and copy-edited proofs. |
| **Repo header (GitHub README)** | `{components.mark-primary}` (`logo.svg`) on `{colors.paper}` | 64 px web | Aligned left, with `Xener` wordmark to the right at `{typography.wordmark-xener}` weight. |
| **App / web header (top nav)** | `{components.mark-primary}` or `{components.mark-dark}` | 32 px web | Switch to `mark-dark` if the header is on `{colors.ink}`. |
| **Favicon** | `{components.mark-favicon}` (`logo-favicon.svg`) and `favicon.ico` | 16 px | Always. Never use the full mark below 32 px — the nuclei lose contrast. |
| **PyPI page, docs site, slide decks** | `{components.mark-primary}` | 128 px web | Centre or left-align; never rotate, never stack-above-text. |
| **Social avatar** | `{components.mark-favicon}` inside a coloured square | 400 px source | Pad with `{colors.paper}` for light themes, `{colors.ink}` for dark. |
| **Conference poster, lab sticker** | `{components.mark-primary}` | 50 mm print | Maintain `{spacing.clear-space}`. |

## Behaviour

**The mark is static.** It does not animate, pulse, rotate, parallax, fade, or respond to scroll. The X is the *handoff*, not a process. If a figure needs to show the handoff happening *over time*, use a separate diagram (sequence of frames or a Sankey-style flow) — do not animate the mark itself.

**The mark does not change state.** There is no "active" or "loading" or "error" state for the mark. The product may have loading states (spinner, progress bar) elsewhere; the mark is always the mark.

**The mark is not interactive.** It is not a button. Clicking it does not navigate. The repo header link from the wordmark to the repo URL is a separate anchor.

## Accessibility

**Alt text.** When the mark appears as `<img>` or in a paper figure, the alt text is:
> "Xener logo: a plum hexagon (plant cell) with an offset cream nucleus at top-left, and a coral pentagon (nucleotide) with a small centred plum base at bottom-right, joined by a thick plum line and a thin coral line crossing at center, marking a cross-species gene handoff."

For inline mentions of the tool, use the text "Xener" (no mark) — the mark is decorative in that context.

**Contrast.** Plum on `{colors.paper}` measured contrast ratio: **11.4 : 1** (well above WCAG AAA threshold of 7:1 for graphical objects). Coral on `{colors.paper}`: **3.1 : 1** (passes AA Large only — the coral is used for accent, not for text or essential detail). On `{colors.ink}`, the remapped cream and coral follow the same pattern: cream is high-contrast (cream-on-ink ≈ 14:1), coral is accent only.

**Motion sensitivity.** The mark has no motion, so the prefers-reduced-motion media query does not apply to it.

**Colour-only meaning.** The mark's *primary* meaning (gene handoff between a plant cell and a nucleotide) is carried by three independent channels: **shape** (hexagon vs pentagon — 6 vs 5 sides), **position** (top-left vs bottom-right), and **colour** (plum vs coral). Removing any single channel still leaves two. The mark survives the monochrome variants (only colour removed), the favicon variant (only inner detail removed), and a hypothetical "shape-only" abstract print (only shape and position remain). A reader who cannot distinguish plum from coral still sees "a six-sided and a five-sided shape, joined at center".

## Paper-figure rules

When the mark is placed in a paper figure (fig 1, method overview, supplementary overview):

1. **The mark is a label, not a node.** It sits in a corner of the panel, or in its own panel labelled "Xener". It does not appear *as* a node in a network diagram — that would be a category error.
2. **Maintain clear space.** Reserve `{spacing.clear-space}` from any panel border, axis label, legend, or other graphical element. The mark competes with axes for the eye; giving it room makes it readable.
3. **Don't recompose the figure around the mark.** If the figure has a method flow, the mark is the logo for the *tool* that produced the flow, not a step in the flow. Place it in the title bar or as a separate attribution.
4. **Citation in the caption.** When the mark appears, the figure caption should cite the Xener paper. The mark is a visual citation; do not use it without the textual one.

## Web / app rules

1. **Header height is the mark's natural height** (32 px or 64 px). Don't squish or stretch the mark to fit a header height — change the header height instead.
2. **Wordmark and mark share baseline alignment.** When placed side by side, the wordmark's optical centre sits at the mark's vertical centre.
3. **Favicon path:** the `favicon.ico` in `logo/exports/` ships 16/32/48 px frames. The HTML `<link rel="icon">` should point to it with `sizes="any"`. For an SVG favicon (modern browsers), point a second `<link rel="icon" type="image/svg+xml">` to `logo-favicon.svg`.
4. **Dark-mode web:** the header switches to `{components.mark-dark}` automatically when the surrounding surface is `{colors.ink}`. If the page has a manual theme toggle, the mark variant is toggled alongside it — not animated, swapped.
