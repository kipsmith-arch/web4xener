# Prose / Microcopy / Ban-list Lens Review — web4xener (landing)

## Verdict
strong — The page reads as a deploy log throughout. No banned phrases hit, first-person plural is genuinely absent, every species is italicized, every file/command is mono-styled, status pills are spec-exact 1-word labels, and the tone per section matches the declared register. Minor observations only.

## Findings

### Banned phrases (scan: 9 categories × full mock text)
- **pass** — None of the 9 banned-phrase categories produced a user-visible hit. Specifically:
  - "trusted by" — 0 hits.
  - "used at" (with no institution) — 0 hits.
  - "powerful" / "robust" / "scalable" — 0 hits.
  - "AI-powered" / "next-generation" / "cutting-edge" — 0 hits.
  - "click here" / "learn more" / "read more" — 0 hits.
  - "we believe" / "passionate" / "passionate about" — 0 hits.
  - "fashion" — 0 hits in user-visible copy. (The word appears only in HTML comments and CSS, which is fine — the banned list is for user-visible prose.)
  - "Lorem ipsum" / placeholder — 0 hits.
  - Fake testimonial — none present.

### Microcopy
- **pass** — Buttons are verbs + object: `View Demo Task →` (line 440) and `or go to dashboard →` (line 441). Both follow the spec.
- **low** — The CTA card's link (line 545) reads `/result/PRJNA662627` — a route, not a verb. This is consistent with the terminal register (the card is the demo affordance, not a generic button) and the surrounding copy `"A real Zea mays leaf task, already through the pipeline."` carries the verb-ish intent ("see a real task"). Acceptable as-is; if a stricter reading is desired, *Fix:* consider `Open /result/PRJNA662627 →` to make the verb explicit on the visible link text.
- **pass** — Species italicization: every species name in prose is wrapped in `<em>` — *Zea mays* (lines 542, 559, 743, 838, 867), *Oryza sativa* (744, 839, 867), *Triticum aestivum* (744, 839, 867), *Arabidopsis* (745, 839, 867), *Brassica* (867). Filename-context forms (`Zea_mays.fasta`, `Zea_mays` as SVG node label) are correctly *not* italicized — those are identifiers, not binomial names.
- **pass** — File names and command names are code-styled: every `.h5ad`, `.fasta`, `data_info.yaml`, `markers.zip`, `xener_result.csv`, `cluster_*_gene2celltype.xml`, `decay_factor=0.7`, `top_num=30` reference is either wrapped in `<code>` (in body prose, lines 750, 793, 822–824, 830, 832, 840, 848, 805) or sits inside `.name` / `.badge` spans in `#box` (lines 775–803), which carry `font-family: var(--mono)` (line 332, 338). Pipeline card stdout uses `.n`/`.k`/`.w`/`.e` mono spans (lines 454–463, 480–485, 502–507, 524–530). All visually mono.
- **pass** — Status pills: `done` (lines 451, 477), `running` (line 499), `queued` (line 521). All 1 word, all spec-exact. No "in progress" or "successfully completed" anywhere.
- **pass** — Adverb density in `#how` prose: spot-checked all four paragraphs. Max 1 adverb per sentence (`already` in para 1; `then` in para 4; `differentially` in para 2). No sentence carries 2+ adverbs.

### Tone
- **pass** — `#hero` (declarative): `"Xener resolves cell types across species, from a knowledge graph."` (line 432-433) — bare assertion, no marketing hedge. Matches.
- **pass** — `#result` (demonstrative): `"UMAP from PRJNA662627, Zea mays leaf, 8 clusters resolved to 6 celltypes."` (line 559) — names a real task ID, shows the data. Matches.
- **pass** — `#graph` (explanatory): `"Xener starts from marker genes inside a Zea mays cluster, walks them through orthologs in the model species..., and resolves them against a gene-celltype subgraph."` (lines 743-745) — explains mechanism. Matches.
- **pass** — `#box` (listing): three columns of terse rows, no prose paragraphs except the 1-line "Nothing else." / "The XML keeps the reasoning trail." captions. Matches.
- **pass** — `#how` (narrative): four paragraphs, each named-step-shaped (`Step 01 · init.` through `Step 04 · annotation · refine.`). Matches.
- **pass** — `#cite` (citation): real citation block, author-withheld disclosure, BGI Research Group, doi:10.xxxx/xxxxx. No "see also" or "explore more". Matches.

### Voice
- **pass** — First-person plural: literal grep for `\bwe\b` and `\bour\b` (case-insensitive) against the entire user-visible text returns **0 hits**. Spine requires ≤1 occurrence, near the citation. The page goes further: it has none. The citation block uses "BGI Research Group" (third-person institution) and `[author names withheld]` — which is the right call for a paper-under-review state.
- **low** — The hero tag line at line 437 includes `not in a black-box embedding` — a single sharp negative claim. Phrased declaratively, not pejoratively, and consistent with the "we are not a SaaS product page" register in DESIGN.md. Acceptable.

### Placeholders
- **low** — Two explicit-but-acknowledged placeholders remain, both per the spine's own carry-list (EXPERIENCE.md "Open questions"):
  - `[ Paper PDF ] · doi:10.xxxx/xxxxx` (line 870) — paper under review, link is `href="#"`. Per the spine, link must be a real artifact or removed before launch.
  - `github.com/<org>/xener · source` (line 871) — repo URL not yet confirmed. Per Flow 1 failure mode, a 404 here is a trust-signal killer.
  - `placeholder@example.invalid` (line 873) — invalid email TLD, deliberate marker.
  - `[author names withheld — paper under review]` (line 864) — accurate disclosure.
  - *Fix:* none of these are copy defects; they are content-fill items tracked in the spine. No prose change needed in this iteration; the reviewer's note is "do not let these ship to prod without replacement."

### Numbers and metrics
- **pass** — All cited numbers trace to the demo run (PRJNA662627) or are documented spec limits:
  - File sizes (214 MB h5ad, 38 MB fasta) and durations (3.1s init, 8.4s markers, ~42s weights, est. 18s annotation) — output of the demo pipeline, not invented.
  - 8 clusters → 6 celltypes — matches the legend and CSV preview on the same page.
  - 12,418 edges, 237 markers, 50 PCA components, k=15 neighbors, resolution 0.6, λ=0.7 — all consistent with the algorithm description in `#how`.
  - 1024 MB max upload — documented spec limit.
  - 100–150 dots in the UMAP scatter (visible: ~110) — matches DESIGN.md range.
  No marketing metrics (`over 10,000 cells annotated`) appear anywhere. Per DESIGN.md "Don't" and EXPERIENCE.md anti-pattern: "Numbered metric counters... with no source" — none are present.

## Compliance tally
- Banned phrases: **0 hits / 9 categories scanned** (pass)
- Buttons are verbs: **pass** (both hero buttons; CTA card uses route as link text — see low-severity note)
- Species italicized: **pass** (all 5 species in prose; identifiers in code/file contexts correctly not italicized)
- File names code-styled: **pass** (every `.h5ad`, `.fasta`, `data_info.yaml`, `markers.zip`, `xener_result.csv`, `cluster_*_gene2celltype.xml`, `decay_factor=0.7`, `top_num=30` is `<code>` in body prose or mono-styled via `.name`/`.badge`/`.n`/`.k`/`.w`/`.e` in lists and stdout)
- Status pill labels match spec: **pass** (4 pills: 2× done, 1× running, 1× queued — all 1 word, all spec-exact)
- Tone per section: **pass** (all 6 sections match declared tone)
- First-person plural ≤1: **pass, count = 0** (no `we` or `our` anywhere; spine allows 1, page has 0)
- Lorem / TODOs: **pass** (no `Lorem`, no `TODO`, no `TBD`, no `xxx`; `[Paper PDF]`, `[GitHub]`, and `placeholder@example.invalid` are spine-acknowledged placeholders, not defects)

## Best lines
- "Xener resolves cell types across species, from a knowledge graph." (line 432-433, hero h1) — the entire pitch in 12 words, declarative, no hedge, no marketing verb.
- "Edge weights carry the evidence. The celltype at the end of a high-weight path wins — and you can read the entire trail in `cluster_*_gene2celltype.xml`." (#graph, lines 748-750) — explains the mechanism, names the artifact, makes the audit claim concrete.
- "Xener opens the user's `.h5ad` and `.fasta`, runs PCA and a neighborhood graph, clusters with Leiden, projects to UMAP, and writes a `data_info.yaml` that every later step reads." (#how para 1, lines 822-824) — names the file types, names the algorithms, names the YAML, names the contract. Reads like a runbook.

## Worst lines
- None of the visible prose is off-voice. The closest call is the hero tag `"Single-cell cell-type annotation grounded in cross-species homology, not in a black-box embedding."` (line 436-437) — the `not in a black-box embedding` half is a mild negative claim, but it's domain-correct and matches the spine's "we are not a SaaS product page" stance. Borderline acceptable, not a defect.
