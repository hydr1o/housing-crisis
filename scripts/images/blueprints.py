"""
Cuts the chapter 1 drawings into figures, as ink masks the magazine can tint:

- B-582: an 1811 engraving ("Ships", plate 170, James Cundee, Albion Press, London; public
  domain), nine figures.
- windmill.webp: Heideman Mill, Addison, Illinois, Historic American Buildings Survey sheet 1 of
  4 (US government work, public domain): its west and south elevations, without the title block.
- windmill2.jpg: a section through a Dutch mill, whole.
- Bicycle_3.avif: US patent 5,213,548 (1993), sheet 1 (public domain): fig. 1, the bicycle.
- tulips.jpg: a sheet of pen drawings of tulips: six stages, bud to open flower, for visual 1.
- velde-winter.jpg: Esaias van de Velde, winter landscape with skaters and a mill, etching
  (public domain), for visual 1.

Each output is a PNG whose alpha is the drawn line (opaque ink, clear paper) and whose colour is
black: the page draws it in blue. Paper tone, stains, survey grid and sheet furniture are dropped.

    python3 scripts/images/blueprints.py

Reads data/images/, writes public/images/blueprints/*.png and a manifest.json with each figure's
size and kind.
"""

import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/images'
OUT = ROOT / 'public/images/blueprints'
LONGEST = 1600  # px on the longest side: sharp up to the magazine's 3x zoom at the sizes used

# Figure boxes as (left, top, right, bottom), in shares of the plate's width and height, measured
# on the plate by eye. Pieces of a neighbouring figure that run in over the box's edge are dropped
# automatically (see `strays`); `erase` lists areas (same units) for the few that sit loose inside
# a box, such as another figure's letter.
PLATE_FIGURES = {
    'hull-pieces': ('drawing', (0.000, 0.055, 0.648, 0.267), []),
    'projection': ('drawing', (0.000, 0.300, 0.362, 0.612), []),
    'stern': ('drawing', (0.362, 0.268, 0.613, 0.625), [(0.600, 0.560, 0.613, 0.625)]),
    'midship-frame': ('drawing', (0.000, 0.655, 0.418, 0.962), []),
    'ship-10': ('ship', (0.655, 0.035, 0.950, 0.265), []),
    'ship-12': ('ship', (0.635, 0.278, 0.970, 0.550), []),
    'ship-11': ('ship', (0.535, 0.543, 0.945, 0.735), [(0.700, 0.540, 0.945, 0.5505), (0.870, 0.540, 0.945, 0.556)]),
    'ship-8': ('ship', (0.405, 0.708, 0.640, 0.935), [(0.405, 0.700, 0.428, 0.800), (0.620, 0.700, 0.640, 0.735), (0.585, 0.700, 0.620, 0.720)]),
    'ship-9': ('ship', (0.655, 0.758, 0.960, 0.945), []),
}

# Each source: its file, how to read ink from it, its figures as (kind, box, erase, mirror), and
# whether to thicken its line (a fine technical pen drawn small looks faint next to engravings).
# `ink` is 'luma' for black on toned paper; 'value' (the brightest channel) for a sheet printed
# over a coloured grid, which then reads as paper.
# Line weight per figure, where its source's default doesn't suit: 1 thickens by a pixel each
# side, 2 by two, values between are blends (0.5: halfway between the drawn line and 1), and below
# 0 thins toward a pixel's erosion. The tulips are drawn at one height, so the fine early
# buds and the open flower (shrunk more) need more than the inked middle stages to match.
BOLD = {'tulip-1': 0.5, 'tulip-2': 0.5, 'tulip-3': 0.2, 'tulip-4': -0.3, 'tulip-5': -0.3, 'tulip-6': 0.5}

SOURCES = [
    ('B-582.jpg', 'luma', {name: (*fig, False) for name, fig in PLATE_FIGURES.items()}, False),
    (
        'windmill.webp',
        'value',
        {
            'windmill-west': ('drawing', (0.142, 0.090, 0.479, 0.793), [(0.438, 0.614, 0.479, 0.793), (0.425, 0.720, 0.479, 0.793)], False),
            'windmill-south': ('drawing', (0.434, 0.090, 0.853, 0.793), [(0.434, 0.360, 0.479, 0.600)], False),
        },
        True,
    ),
    ('windmill2.jpg', 'luma', {'windmill-section': ('drawing', (0.0, 0.0, 1.0, 1.0), [], False)}, False),
    ('Bicycle_3.avif', 'luma', {'bicycle': ('drawing', (0.105, 0.140, 0.905, 0.685), [(0.540, 0.660, 0.720, 0.685)], False)}, False),
    # visual 1: a tulip from bud to open flower, six stages from one sheet of pen drawings
    (
        'tulips.jpg',
        'luma',
        {
            'tulip-1': ('flower', (0.042, 0.041, 0.196, 0.214), [], False),
            'tulip-2': ('flower', (0.220, 0.041, 0.376, 0.214), [], False),
            'tulip-3': ('flower', (0.396, 0.045, 0.547, 0.218), [], False),
            'tulip-4': ('flower', (0.558, 0.043, 0.711, 0.226), [], False),
            'tulip-5': ('flower', (0.642, 0.425, 0.902, 0.650), [(0.850, 0.555, 0.902, 0.664), (0.642, 0.590, 0.680, 0.664)], False),
            'tulip-6': ('flower', (0.044, 0.239, 0.371, 0.464), [], False),
        },
        True,
    ),
    # visual 1: Esaias van de Velde, winter landscape with a mill (etching, before 1630), inside its frame line
    ('velde-winter.jpg', 'luma', {'velde-winter': ('drawing', (0.0361, 0.0792, 0.9551, 0.9245), [], False)}, False),
]


def paper(gray: Image.Image) -> np.ndarray:
    """The paper's own brightness at every pixel: a local maximum (ink is always darker than the
    sheet around it), smoothed, so stains and yellowing count as paper, not ink."""
    small = gray.resize((gray.width // 8, gray.height // 8), Image.Resampling.BOX)
    bright = small.filter(ImageFilter.MaxFilter(7)).filter(ImageFilter.GaussianBlur(6))
    return np.asarray(bright.resize(gray.size, Image.Resampling.BILINEAR), dtype=np.float32)


def ink(gray: np.ndarray, sheet: np.ndarray) -> np.ndarray:
    """How much ink covers each pixel, 0–1: darkness against the local paper, with the faint
    tone of the sheet cut away and full strokes saturated."""
    dark = np.clip((sheet - gray) / np.maximum(sheet, 1), 0, 1)
    t = np.clip((dark - 0.10) / (0.55 - 0.10), 0, 1)
    return t * t * (3 - 2 * t)


def components(solid: np.ndarray):
    """Labels the 8-connected regions of a boolean image by joining horizontal runs (union-find),
    which is quick in plain Python. Returns (labels, count)."""
    h, w = solid.shape
    parent: list[int] = []

    def find(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    runs = []  # (row, start, end, id)
    previous: list[tuple[int, int, int]] = []
    for y in range(h):
        row = np.concatenate(([False], solid[y], [False]))
        edges = np.flatnonzero(row[1:] != row[:-1])
        current = []
        for start, end in zip(edges[::2], edges[1::2]):
            rid = len(parent)
            parent.append(rid)
            for ps, pe, pid in previous:
                if ps <= end and pe >= start:  # touching, diagonals included
                    a, b = find(pid), find(rid)
                    if a != b:
                        parent[max(a, b)] = min(a, b)
            current.append((start, end, rid))
            runs.append((y, start, end, rid))
        previous = current
    labels = np.zeros((h, w), dtype=np.int32)
    roots: dict[int, int] = {}
    for y, start, end, rid in runs:
        labels[y, start:end] = roots.setdefault(find(rid), len(roots) + 1)
    return labels, len(roots)


def strays(a: np.ndarray, strict: bool = False) -> np.ndarray:
    """A mask of what isn't the figure: groups of strokes that run off the box's edge and are small
    next to the figure (bits of its neighbours), and lone specks of plate dirt. Strokes a few px
    apart count as one group, so a hatched sail or a lettered caption stays whole."""
    solid = Image.fromarray(((a > 0.25) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(9))
    labels, count = components(np.asarray(solid) > 0)
    if count < 2:
        return np.zeros(a.shape, dtype=bool)
    sizes = np.bincount(labels.ravel(), minlength=count + 1)
    sizes[0] = 0
    edge = np.unique(np.concatenate((labels[0], labels[-1], labels[:, 0], labels[:, -1])))
    # strict (single flowers): everything at the edge goes but the figure itself
    drop = [i for i in edge if i and (sizes[i] < 0.04 * sizes.max() or (strict and sizes[i] < sizes.max()))]
    drop += [i for i in range(1, count + 1) if sizes[i] < 0.0012 * sizes.max()]
    return np.isin(labels, drop)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = {}
    for file, mode, figs, bold in SOURCES:
        image = Image.open(SRC / file).convert('RGB')
        plate = image.convert('L') if mode == 'luma' else Image.fromarray(np.asarray(image).max(axis=2))
        W, H = plate.size
        gray = np.asarray(plate, dtype=np.float32)
        alpha = ink(gray, paper(plate))
        for name, (kind, (l, t, r, b), erase, mirror) in figs.items():
            box = (round(l * W), round(t * H), round(r * W), round(b * H))
            a = alpha[box[1] : box[3], box[0] : box[2]].copy()
            for el, et, er, eb in erase:
                a[max(0, round(et * H) - box[1]) : max(0, round(eb * H) - box[1]), max(0, round(el * W) - box[0]) : max(0, round(er * W) - box[0])] = 0
            a[strays(a, strict=kind == 'flower')] = 0
            # trim to the ink, with a small margin
            rows = np.where(a.max(axis=1) > 0.5)[0]
            cols = np.where(a.max(axis=0) > 0.5)[0]
            pad = 12
            y0, y1 = max(0, rows[0] - pad), min(a.shape[0], rows[-1] + pad + 1)
            x0, x1 = max(0, cols[0] - pad), min(a.shape[1], cols[-1] + pad + 1)
            a = a[y0:y1, x0:x1]
            if mirror:
                a = a[:, ::-1]
            mask = Image.fromarray((a * 255).round().astype(np.uint8), 'L')
            weight = BOLD.get(name, 1 if bold else 0)
            if weight < 0:
                # thinner than drawn: part of the way to a pixel's erosion
                thin = np.asarray(mask.filter(ImageFilter.MinFilter(3)), dtype=np.float32)
                mask = Image.fromarray((np.asarray(mask, dtype=np.float32) * (1 + weight) - thin * weight).round().astype(np.uint8), 'L')
            elif weight:
                steps = [np.asarray(mask, dtype=np.float32), np.asarray(mask.filter(ImageFilter.MaxFilter(3)), dtype=np.float32), np.asarray(mask.filter(ImageFilter.MaxFilter(5)), dtype=np.float32)]
                lo = min(1, int(weight))
                k = weight - lo
                mask = Image.fromarray((steps[lo] * (1 - k) + steps[lo + 1] * k).round().astype(np.uint8), 'L')
            k = LONGEST / max(mask.size)
            if k < 1:
                mask = mask.resize((round(mask.width * k), round(mask.height * k)), Image.Resampling.LANCZOS)
            out = Image.merge('LA', (Image.new('L', mask.size, 0), mask))
            out.save(OUT / f'{name}.png', optimize=True)
            manifest[name] = {'kind': kind, 'w': mask.width, 'h': mask.height}
            print(f'{name:17s} {kind:8s} {mask.width}x{mask.height}')

    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    main()
