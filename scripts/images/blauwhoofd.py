"""
Cuts the sky out of the watercolour of the Blauwhoofd bastion in Amsterdam with the mill De Bok
(data/images/blauwhoofd.jpg), so the land, the mill and the boats stand on the page by
themselves.

Below a hand-set horizon everything is kept. Above it, a pixel is kept where it departs from a
smooth model of the sky (darker, or more coloured), and only if it is joined to the land: clouds,
birds and stains drop out, the mill and the trees stay. Holes inside kept shapes are filled, and
edge pixels are unmixed from the sky colour so no pale fringe shows on the page.

    python3 scripts/images/blauwhoofd.py

Writes public/images/blauwhoofd.webp (RGBA).
"""

import pathlib

import numpy as np
from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/images/blauwhoofd.jpg'
OUT = ROOT / 'public/images/blauwhoofd.webp'

# inside the drawn frame
CROP = (34, 24, 1254, 872)

# the horizon as (x, y) in source pixels: the far shore on the left, the bastion wall and the
# land behind it on the right; everything below is ground
HORIZON = [(0, 646), (340, 648), (350, 662), (620, 660), (700, 655), (1000, 652), (1280, 668)]

# shapes above the horizon kept whole although they are pale: the two sailing boats, the far mill
# and the beacon on the left (source pixels)
KEEP = [(205, 558, 292, 666), (395, 552, 486, 650), (80, 612, 104, 650), (182, 628, 204, 650)]


def blur(a: np.ndarray, radius: float) -> np.ndarray:
    """About a Gaussian of this radius: three box blurs along each axis, edges clamped."""
    r = max(1, round(radius * 0.58))
    out = a.astype(np.float64)
    for axis in (0, 1):
        for _ in range(3):
            pad = [(0, 0), (0, 0)]
            pad[axis] = (r + 1, r)
            c = np.cumsum(np.pad(out, pad, mode='edge'), axis=axis)
            hi = np.take(c, np.arange(2 * r + 1, c.shape[axis]), axis=axis)
            lo = np.take(c, np.arange(0, c.shape[axis] - 2 * r - 1), axis=axis)
            out = (hi - lo) / (2 * r + 1)
    return out.astype(np.float32)


def components(solid: np.ndarray) -> np.ndarray:
    """Labels 4-connected components of a boolean mask (union-find over row runs)."""
    h, w = solid.shape
    parent: list[int] = []

    def find(i: int) -> int:
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    runs = []
    prev: list[tuple[int, int, int]] = []
    for y in range(h):
        row = solid[y]
        d = np.diff(np.concatenate(([0], row.astype(np.int8), [0])))
        starts, ends = np.where(d == 1)[0], np.where(d == -1)[0]
        cur = []
        j = 0
        for s, e in zip(starts, ends):
            k = len(parent)
            parent.append(k)
            while j < len(prev) and prev[j][1] <= s:
                j += 1
            jj = j
            while jj < len(prev) and prev[jj][0] < e:
                ra, rb = find(k), find(prev[jj][2])
                if ra != rb:
                    parent[rb] = ra
                jj += 1
            cur.append((s, e, k))
            runs.append((y, s, e, k))
        prev = cur
    labels = np.zeros((h, w), np.int32)
    for y, s, e, k in runs:
        labels[y, s:e] = find(k) + 1
    return labels


def main():
    rgb = np.asarray(Image.open(SRC).convert('RGB').crop(CROP), dtype=np.float32)
    h, w, _ = rgb.shape
    ox, oy = CROP[0], CROP[1]
    lum = rgb @ np.array([0.299, 0.587, 0.114], np.float32)
    chroma = rgb.max(axis=2) - rgb.min(axis=2)

    xs = np.arange(w) + ox
    hx, hy = zip(*HORIZON)
    horizon = np.interp(xs, hx, hy) - oy
    below = np.arange(h)[:, None] >= horizon[None, :]

    # a smooth sky: the average colour of the likely-sky pixels nearby (normalised blur)
    likely = (~below) & (lum > 165) & (chroma < 40)
    wgt = blur(likely.astype(np.float32), 40) + 1e-4
    sky = np.stack([blur(rgb[..., c] * likely, 40) / wgt for c in range(3)], axis=2)
    sky_lum = sky @ np.array([0.299, 0.587, 0.114], np.float32)

    darker = sky_lum - lum
    tint = np.abs((rgb - lum[..., None]) - (sky - sky_lum[..., None])).max(axis=2)
    score = np.maximum(darker, tint * 1.6)
    alpha = np.clip((score - 48) / 34, 0, 1)

    for l, t, r, b in KEEP:
        sl = (slice(t - oy, b - oy), slice(l - ox, r - ox))
        alpha[sl] = np.maximum(alpha[sl], np.clip((score[sl] - 14) / 26, 0, 1))

    # the ground is solid; over the open water its top edge feathers, as a far shore would
    depth = np.arange(h)[:, None] - horizon[None, :]
    water = (xs - ox < 330)[None, :]
    ramp = np.where(water, np.clip((depth + 2) / 12, 0, 1), (depth >= 0).astype(np.float32))
    alpha = np.maximum(alpha, ramp)

    # keep only what joins the land
    labels = components(alpha > 0.35)
    ground = np.unique(labels[below & (labels > 0)])
    joined = np.isin(labels, ground)
    # soft edges just outside the joined shapes survive too
    near = np.asarray(Image.fromarray((joined * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))) > 0
    alpha = np.where(near, alpha, 0)

    # fill holes: clear regions that don't reach the top or the sides
    clear = alpha < 0.35
    holes = components(clear)
    outside = np.unique(np.concatenate([holes[0], holes[:, 0], holes[:, -1]]))
    hole = (holes > 0) & ~np.isin(holes, outside)
    # gaps in the sail lattice and under the gallery stay open: only large enclosed areas fill
    ids, counts = np.unique(holes[hole], return_counts=True)
    big = ids[counts > 3000]
    alpha[np.isin(holes, big)] = 1

    # unmix the sky from edge pixels
    a = np.clip(alpha, 0, 1)[..., None]
    out = np.where(a > 0.02, (rgb - (1 - a) * sky) / np.maximum(a, 0.02), rgb)
    out = np.clip(out, 0, 255)
    rgba = np.concatenate([out, alpha[..., None] * 255], axis=2).round().astype(np.uint8)
    img = Image.fromarray(rgba, 'RGBA')
    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, quality=92, method=6)
    print(f'{OUT.relative_to(ROOT)} {img.width}x{img.height}')


if __name__ == '__main__':
    main()
