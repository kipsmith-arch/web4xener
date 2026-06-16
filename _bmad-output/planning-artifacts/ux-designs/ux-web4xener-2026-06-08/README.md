# Xener — Logo

The Xener logo. Canonical artifact: `logo/logo.svg`. PNG / PDF / ICO exports are in `logo/exports/`.

## What's in this folder

```
DESIGN.md             # Formal visual identity spec (colors, shapes, components, do's & don'ts)
EXPERIENCE.md         # Where the mark appears in product + paper; behaviour; accessibility
.decision-log.md      # Iteration history (v1 → v2 → v3 → v4)
.working/             # The HTML mockups shown during the design process
logo/
  logo.svg            # Primary mark · light background · use this
  logo-dark.svg       # Primary mark · dark background (plum → cream)
  logo-mono-black.svg # Single-ink black for B&W print
  logo-mono-cream.svg # Single-ink cream for dark surfaces
  logo-favicon.svg    # Optimised for ≤ 32 px
  export.py           # Regenerates all PNG / ICO exports from the geometry
  exports/
    logo-{32,64,128,256,512,1024}.png
    logo-dark-{32,64,128,256,512,1024}.png
    logo-mono-black-{32,64,128,256,512,1024}.png
    logo-mono-cream-{32,64,128,256,512,1024}.png
    logo-favicon-{16,32,48,64,128,256}.png
    favicon.ico                   # 16, 32, 48 px multi-frame
    xener-paper-25mm.png          # 25 mm @ 300 dpi, white bg
    xener-paper-50mm.png          # 50 mm @ 300 dpi, white bg
    *-preview.png                 # 256 px on intended background
```

## Quick rules

- **Use `logo.svg` by default.** It is the canonical mark. Pluck it into the paper, README, or app header.
- **The two species shapes are a hexagon (plant cell) and a pentagon (nucleotide / pentose ring).** Don't swap them, don't round them, don't add sides.
- **Minimum size: 32 px web / 8 mm print.** Below 32 px, switch to `logo-favicon.svg`.
- **Dark background?** Use `logo-dark.svg` instead.
- **Black-and-white print?** Use `logo-mono-black.svg`.
- **Regenerating raster exports:** `cd logo && python export.py`. Needs Pillow (the script does not need cairosvg).
- **Need a different size?** Edit the `sizes=[…]` list in `logo/export.py` and rerun, *or* export from the SVG in Inkscape / Figma / browser.

## Color tokens (hex)

| Token | Hex | Role |
|---|---|---|
| Plum  | `#2D1B3D` | Model species; thick arm of the X |
| Coral | `#FF6B6B` | Query species; thin arm; center resolve |
| Cream | `#FAF3EC` | Plum-cell nucleus; counter-tone |
| Paper | `#FBF8F4` | Light surface; center punch-through |
| Ink   | `#15091F` | Dark surface; center punch-through on dark |

Full story in `DESIGN.md`.
