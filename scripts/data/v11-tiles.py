"""
Visual 11: the grey city as a tile pyramid in look A, and the red pipeline as vectors.

  ~/.venvs/magazine-v11/bin/python scripts/data/v11-tiles.py amsterdam

The page shows tiles of the existing city (rendered once, here) and draws only the new buildings
live, so the slider costs almost nothing.

Writes:
  public/v11/<city>/<m>/<col>_<row>.webp   512 px tiles at m metres a pixel (16, 8, 4, 2),
                                           col/row from the extent's top-left (x0, y1)
  public/v11/<city>/tiles.json             extent, levels, grid sizes
  public/v11/<city>/pipeline.json          BAG homes permitted / under construction: footprints in
                                           decimetres from (x0, y0), homes, estimated height, status
"""
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np
import skia
from PIL import Image

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location('v11render', HERE / 'v11-render.py')
R = importlib.util.module_from_spec(spec)
spec.loader.exec_module(R)

OUT = HERE.parents[1] / 'public' / 'v11'
TILE = 512
CHUNK = 4  # tiles per side rendered in one pass (with a margin, then cut)
MARGIN = 160
LEVELS = [16, 8, 4, 2]
FEATHER = 1200.0


def pyramid(city, look='A'):
    x0, y0, x1, y1 = CITIES[city]
    root = OUT / city
    levels = []
    for m in LEVELS:
        cols = -(-int((x1 - x0) / m) // TILE)
        rows = -(-int((y1 - y0) / m) // TILE)
        levels.append({'m': m, 'cols': cols, 'rows': rows})
        d = root / str(m)
        d.mkdir(parents=True, exist_ok=True)
        side = TILE * CHUNK
        for cc in range(0, cols, CHUNK):
            for rc in range(0, rows, CHUNK):
                todo = [(c, r) for c in range(cc, min(cc + CHUNK, cols)) for r in range(rc, min(rc + CHUNK, rows))
                        if not (d / f'{c}_{r}.webp').exists()]
                if not todo:
                    continue
                # the chunk's centre in RD, with a margin so blocks and shadows cross tile edges cleanly
                w = side + 2 * MARGIN
                cx = x0 + (cc * TILE + side / 2) * m
                cy = y1 - (rc * TILE + side / 2) * m
                img = R.draw(city, R.View(cx, cy, 1 / m, w, w), look, with_new=False)
                arr = img.toarray(colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kUnpremul_AlphaType)
                for c, r in todo:
                    px, py = MARGIN + (c - cc) * TILE, MARGIN + (r - rc) * TILE
                    tile = arr[py:py + TILE, px:px + TILE].copy()
                    # fade out over the extent's last FEATHER metres, into the national map below
                    gx = x0 + (c * TILE + np.arange(TILE) + 0.5) * m
                    gy = y1 - (r * TILE + np.arange(TILE) + 0.5) * m
                    fx = np.clip(np.minimum(gx - x0, x1 - gx) / FEATHER, 0, 1)
                    fy = np.clip(np.minimum(gy - y0, y1 - gy) / FEATHER, 0, 1)
                    a = np.outer(fy, fx)
                    a = a * a * (3 - 2 * a)
                    tile[..., 3] = (tile[..., 3] * a).astype(np.uint8)
                    Image.fromarray(tile, 'RGBA').save(d / f'{c}_{r}.webp', quality=82, method=4)
                print(f'  {m} m/px chunk {cc},{rc}', flush=True)
    (root / 'tiles.json').write_text(json.dumps({'extent': [x0, y0, x1, y1], 'tile': TILE, 'levels': levels, 'look': look}))


def pipeline(city):
    x0, y0, _, _ = CITIES[city]
    out = []
    for status in ('started', 'permit'):
        for f in R.load(city, status):
            if 'woonfunctie' not in (f.get('gebruiksdoel') or ''):
                continue
            for poly in R.rings_of(f):
                ring = poly[0]
                area = R.polygon_area(ring)
                if area < 15:
                    continue
                out.append({
                    'id': f['id'], 's': 1 if status == 'started' else 0,
                    'homes': f.get('aantal_verblijfsobjecten') or 0,
                    'h': round(R.pipeline_height(f, area), 1),
                    'p': [v for q in ring for v in (round((q[0] - x0) * 10), round((q[1] - y0) * 10))],
                })
    seen, uniq = set(), []
    for b in out:  # a building split over two tiles came twice
        k = (b['id'], tuple(b['p'][:4]))
        if k not in seen:
            seen.add(k)
            uniq.append(b)
    (OUT / city).mkdir(parents=True, exist_ok=True)
    (OUT / city / 'pipeline.json').write_text(json.dumps({'origin': [x0, y0], 'unit': 0.1, 'buildings': uniq}, separators=(',', ':')))
    print(f'pipeline: {len(uniq)} buildings, {sum(b["homes"] for b in uniq)} homes')


CITIES = {
    'amsterdam': (110000, 476000, 135000, 494000),
    'rotterdam': (82000, 429000, 102000, 445000),
    'den-haag': (72000, 448000, 90000, 462000),
    'utrecht': (127000, 448000, 145000, 463000),
}

if __name__ == '__main__':
    city = sys.argv[1] if len(sys.argv) > 1 else 'amsterdam'
    pipeline(city)
    pyramid(city)
