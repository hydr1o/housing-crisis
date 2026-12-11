"""The atom for the nitrogen spread, cut out of its render: no backdrop, no plinth, so it stands on
the page's paper.

The render's backdrop is one even grey (within 4 levels everywhere above the plinth), and the
palest part of the atom, an electron's edge, is 18 levels from it. So the matte is the distance
from that grey: 0 below 5 levels, 1 above 20, soft between. Edge pixels are then unmixed, the grey
taken out of them, so no grey fringe shows on the paper. Holes smaller than a few pixels inside the
spheres are closed; the big open spaces between the rings stay transparent.

    python3 scripts/images/atom.py   # data/images/atom.webp -> public/images/atom.webp (RGBA)
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/images/atom.webp'
OUT = ROOT / 'public/images/atom.webp'

CUT = 2292  # one row under the lowest electron; the plinth's edge starts at about 2295
MARGIN = 12  # source pixels kept around the atom
WIDTH = 1200  # the page shows it about 480 units wide, so this keeps detail at 2.5x zoom

im = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)[:CUT]
base = np.median(im[1600:2000].reshape(-1, 3), 0)
d = np.abs(im - base).max(2)

t = np.clip((d - 5) / 15, 0, 1)
alpha = t * t * (3 - 2 * t)
# light off the plinth lifts the last rows' backdrop past 5 levels in faint streaks: there, only
# the electron (blue) counts
edge = slice(CUT - 30, CUT)
alpha[edge] *= np.clip((im[edge, :, 2] - im[edge, :, 0] - 12) / 12, 0, 1)
# close pinholes inside the spheres (a 5 px closing on the solid core)
core = Image.fromarray((alpha > 0.5).astype(np.uint8) * 255)
closed = np.asarray(core.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5)), np.float32) / 255
alpha = np.maximum(alpha, closed)

# unmix: what the pixel would be without the grey behind its soft edge
# (capped: at the faintest edges a full unmix only amplifies the render's noise)
a = np.maximum(alpha, 0.35)[..., None]
fg = np.clip((im - (1 - a) * base) / a, 0, 255)
fg = np.where(alpha[..., None] > 0.02, fg, base)

ys, xs = np.where(alpha > 0.02)
y0, y1 = max(ys.min() - MARGIN, 0), min(ys.max() + MARGIN + 1, CUT)
x0, x1 = max(xs.min() - MARGIN, 0), min(xs.max() + MARGIN + 1, im.shape[1])
rgba = np.dstack([fg, alpha[..., None] * 255])[y0:y1, x0:x1]
img = Image.fromarray(rgba.round().clip(0, 255).astype(np.uint8), 'RGBA')
# resize with the colour premultiplied, so the transparent grey doesn't bleed into the edges
img = img.convert('RGBa').resize((WIDTH, round(img.height * WIDTH / img.width)), Image.LANCZOS).convert('RGBA')
OUT.parent.mkdir(parents=True, exist_ok=True)
img.save(OUT, quality=90, alpha_quality=100, method=6)
print(OUT.relative_to(ROOT), img.size, f'{OUT.stat().st_size // 1024} KB', 'crop', (x0, y0, x1, y1))
