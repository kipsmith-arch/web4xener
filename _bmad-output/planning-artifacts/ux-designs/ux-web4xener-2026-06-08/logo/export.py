"""
Export the Xener logo to PNG (multiple sizes) using Pillow.
The SVG files in this folder are the source of truth for paper (vector) use.
This script rasterises the mark at supersampled 4x for crispness.

Run:  python export.py
"""

import math
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).parent
OUT  = ROOT / "exports"
OUT.mkdir(exist_ok=True)

# ---- Tokens (must match the SVGs in this folder) ----
PLUM  = (45, 27, 61, 255)     # #2D1B3D
CORAL = (255, 107, 107, 255)  # #FF6B6B
CREAM = (250, 243, 236, 255)  # #FAF3EC
INK   = (21, 9, 31, 255)      # #15091F
PAPER = (251, 248, 244, 255)  # #FBF8F4
TRANSPARENT = (0, 0, 0, 0)

VB = 200  # viewBox edge length

# ---- Polygon vertex helpers ----
def hex_vertices(cx: float, cy: float, r: float, pointy_top: bool = True) -> list[tuple[float, float]]:
    """Pointy-top regular hexagon: 6 vertices at angles 90° + k*60°.
       Flat-top: shift by 30°."""
    offset = 90.0 if pointy_top else 60.0
    return [(cx + r * math.cos(math.radians(offset + 60*k)),
             cy - r * math.sin(math.radians(offset + 60*k))) for k in range(6)]

def pent_vertices(cx: float, cy: float, r: float) -> list[tuple[float, float]]:
    """Pointy-top regular pentagon: 5 vertices at angles 90° + k*72°."""
    return [(cx + r * math.cos(math.radians(90 + 72*k)),
             cy - r * math.sin(math.radians(90 + 72*k))) for k in range(5)]

# ---- Drawing primitives ----
def filled_circle(d, cx, cy, r, fill):
    d.ellipse([cx-r, cy-r, cx+r, cy+r], fill=fill)

def filled_polygon(d, pts, fill):
    d.polygon(pts, fill=fill)

def thick_line(d, p1, p2, width, color):
    d.line([p1, p2], fill=color, width=int(round(width)))
    r = width / 2
    for p in (p1, p2):
        d.ellipse([p[0]-r, p[1]-r, p[0]+r, p[1]+r], fill=color)

def sample_quadratic(p0, p1, p2, n=40):
    """Sample a quadratic Bezier curve at n+1 points."""
    return [(
        (1-t)**2 * p0[0] + 2*(1-t)*t * p1[0] + t**2 * p2[0],
        (1-t)**2 * p0[1] + 2*(1-t)*t * p1[1] + t**2 * p2[1]
    ) for t in (i / n for i in range(n + 1))]

def thick_curve(d, p0, p1, p2, width, color, samples=40):
    """Draw a thick quadratic Bezier curve as a polyline with rounded end caps."""
    pts = sample_quadratic(p0, p1, p2, samples)
    d.line(pts, fill=color, width=int(round(width)))
    r = width / 2
    for p in (pts[0], pts[-1]):
        d.ellipse([p[0]-r, p[1]-r, p[0]+r, p[1]+r], fill=color)

# ---- Mark drawers ----
def draw_full(d, ox, oy, s, dark=False):
    """Full primary mark. Hex (plant cell) at TL with offset nucleus,
    Pent (nucleotide) at BR with element near 1'-carbon.
    Inner detail is offset and substantive — reads as biology, not as a bolt-hole."""
    if dark:
        cell_a_fill, cell_a_nuc  = CREAM, INK
        cell_b_fill, cell_b_nuc  = CORAL, CREAM
        arm_thick, arm_thin      = CREAM, CORAL
        center_outer, center_in  = INK, CORAL
    else:
        cell_a_fill, cell_a_nuc  = PLUM, CREAM
        cell_b_fill, cell_b_nuc  = CORAL, PLUM
        arm_thick, arm_thin      = PLUM, CORAL
        center_outer, center_in  = PAPER, CORAL

    def pt(x, y): return (ox + x * s, oy + y * s)

    # Hex at TL (40, 40), r=24, with offset nucleus at (44, 44) r=10
    hex_pts = [(ox + x * s, oy + y * s) for (x, y) in hex_vertices(40, 40, 24)]
    filled_polygon(d, hex_pts, cell_a_fill)
    filled_circle(d, *pt(44, 44), 10*s, cell_a_nuc)

    # Pent at BR (160, 160), r=24, with element at geometric centre (160, 160) r=6
    pent_pts = [(ox + x * s, oy + y * s) for (x, y) in pent_vertices(160, 160, 24)]
    filled_polygon(d, pent_pts, cell_b_fill)
    filled_circle(d, *pt(160, 160), 6*s, cell_b_nuc)

    # X arms — straight
    thick_line(d, pt(60, 60),  pt(140, 140), 9*s, arm_thick)
    thick_line(d, pt(140, 60), pt(60, 140),  3*s, arm_thin)

    # Center resolve
    C = pt(100, 100)
    filled_circle(d, *C, 11*s, center_outer)
    filled_circle(d, *C, 5*s,  center_in)

def draw_mono(d, ox, oy, s, light_ink):
    """Single-ink monochrome with offset inner detail (paper-punch)."""
    ink, back = (INK, PAPER) if light_ink else (CREAM, INK)

    def pt(x, y): return (ox + x * s, oy + y * s)

    # Hex and Pent — solid
    hex_pts = [(ox + x * s, oy + y * s) for (x, y) in hex_vertices(40, 40, 24)]
    filled_polygon(d, hex_pts, ink)
    pent_pts = [(ox + x * s, oy + y * s) for (x, y) in pent_vertices(160, 160, 24)]
    filled_polygon(d, pent_pts, ink)
    # Inner detail — hex offset (breaks bolt-hole reading), pent centred (no nut reading to break)
    filled_circle(d, *pt(44, 44), 10*s, back)
    filled_circle(d, *pt(160, 160), 6*s, back)
    # X arms — straight
    thick_line(d, pt(60, 60),  pt(140, 140), 9*s, ink)
    thick_line(d, pt(140, 60), pt(60, 140),  3*s, ink)
    # Center
    C = pt(100, 100)
    filled_circle(d, *C, 11*s, back)
    filled_circle(d, *C, 5*s,  ink)

def draw_favicon(d, ox, oy, s):
    """Favicon-optimised: shapes enlarged, no inner detail, no center outer ring."""
    def pt(x, y): return (ox + x * s, oy + y * s)

    # Hex at (42, 42), r=28 (slightly larger so the 6-sided shape reads at 16px)
    hex_pts = [(ox + x * s, oy + y * s) for (x, y) in hex_vertices(42, 42, 28)]
    filled_polygon(d, hex_pts, PLUM)
    # Pent at (158, 158), r=28
    pent_pts = [(ox + x * s, oy + y * s) for (x, y) in pent_vertices(158, 158, 28)]
    filled_polygon(d, pent_pts, CORAL)
    # X arms
    thick_line(d, pt(60, 60),  pt(140, 140), 11*s, PLUM)
    thick_line(d, pt(140, 60), pt(60, 140),  4*s,  CORAL)
    # Center (single bead)
    filled_circle(d, *pt(100, 100), 6*s, CORAL)

# ---- Render helper ----
SUPER = 4

def render(size, drawer, bg=None, **kwargs):
    big = size * SUPER
    img = Image.new("RGBA", (big, big), bg if bg is not None else TRANSPARENT)
    d = ImageDraw.Draw(img)
    s = big / VB
    drawer(d, 0, 0, s, **kwargs)
    if SUPER > 1:
        img = img.resize((size, size), Image.LANCZOS)
    return img

# ---- Variant spec ----
VARIANTS = [
    ("logo",            [32, 64, 128, 256, 512, 1024], draw_full, {"dark": False}, PAPER),
    ("logo-dark",       [32, 64, 128, 256, 512, 1024], draw_full, {"dark": True},  INK),
    ("logo-mono-black", [32, 64, 128, 256, 512, 1024], draw_mono,  {"light_ink": True},  PAPER),
    ("logo-mono-cream", [32, 64, 128, 256, 512, 1024], draw_mono,  {"light_ink": False}, INK),
    ("logo-favicon",    [16, 32, 48, 64, 128, 256],   draw_favicon, {}, None),
]

def main():
    for name, sizes, drawer, kwargs, preview_bg in VARIANTS:
        for sz in sizes:
            img = render(sz, drawer, bg=None, **kwargs)
            out = OUT / f"{name}-{sz}.png"
            img.save(out, "PNG", optimize=True)
            print(f"  png  {out.relative_to(ROOT)}")
        if preview_bg is not None:
            img = render(256, drawer, bg=None, **kwargs)
            bg = Image.new("RGBA", img.size, preview_bg)
            bg.alpha_composite(img)
            bg.convert("RGB").save(OUT / f"{name}-preview.png", "PNG", optimize=True)
            print(f"  prev {name}-preview.png")

    # Multi-resolution favicon.ico
    fav_imgs = [render(s, draw_favicon, bg=None) for s in (16, 32, 48)]
    fav_imgs[0].save(OUT / "favicon.ico", format="ICO", sizes=[(16,16),(32,32),(48,48)])
    print(f"  ico  exports/favicon.ico (16, 32, 48)")

    # Print-resolution: 300 dpi, 25 mm and 50 mm
    for label, mm in [("paper-25mm", 25), ("paper-50mm", 50)]:
        px = int(round(mm / 25.4 * 300))
        img = render(px, draw_full, bg=None, dark=False)
        bg = Image.new("RGBA", img.size, PAPER)
        bg.alpha_composite(img)
        bg.convert("RGB").save(OUT / f"xener-{label}.png", "PNG", dpi=(300, 300), optimize=True)
        print(f"  print xener-{label}.png @ 300 dpi ({mm} mm = {px} px)")

if __name__ == "__main__":
    main()
