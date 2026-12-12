"""Visual 6's plan montage: the house drawings and floor plans, cut from their paper.

The scans in data/images/cutouts/planN/ are ink on paper: elevations, sections, a roof plan, beam
plans, floor plans, one photograph and two perspective sketches. Named <building>-<kind>[-<letter>]
(1-house-a, 1-floor-b): the number is a building within the set, the letter one of its drawings.

Each one is cut here: the paper's own level is read from the scan, and how far a pixel is darker
than it becomes how opaque it is, so the paper (and its tint and stains) goes and the ink keeps its
soft edges. The ink is set in one near-black, so sets from different books sit together; the
photograph keeps its tones, in grey. Then each is trimmed to its ink and, if small, enlarged
(Lanczos; the cut's curve keeps a line's edge crisp) so that no drawing is softer than a page draw
of it needs.

Out: public/images/plans/<set>-<building>-<kind>[-<letter>].webp (alpha), and
public/images/plans/plans.json: every building's house drawings and floor plans with their sizes.

    python3 -I scripts/images/plans.py
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/images/cutouts'
OUT = ROOT / 'public/images/plans'
INK = (29, 29, 27)  # the magazine's ink, C.ink
MIN_SIDE = 900  # the long side a drawing is brought up to, at least
MAX_SIDE = 1500  # and down to, at most
# drawings with tone, not line: kept in their greys rather than set in one ink
TONAL = {('plan2', '1-house')}

OUT.mkdir(parents=True, exist_ok=True)


def cut(path: Path, tonal: bool):
    im = Image.open(path)
    grey = np.asarray(im.convert('L'), dtype=np.float32)
    # the paper: the bright end of the scan; the ink: its dark end
    paper = np.percentile(grey, 90)
    ink = min(np.percentile(grey, 1.5), paper - 60)
    a = np.clip((paper - 6 - grey) / (paper - 6 - ink), 0, 1)
    # lift the mid-greys a little (thin lines read as grey in a scan) and drop paper speckle
    a = a ** 0.8
    a[a < 0.07] = 0
    if tonal:
        # a photograph has no paper to cut: it stays a whole print, its tones in grey from ink to
        # a light paper
        tone = np.clip((grey - np.percentile(grey, 0.5)) / (np.percentile(grey, 99.5) - np.percentile(grey, 0.5)), 0, 1)
        rgb = np.stack([INK[i] + (236 - INK[i]) * tone for i in range(3)], -1)
        a = np.ones_like(grey)
    else:
        rgb = np.broadcast_to(np.array(INK, np.float32), grey.shape + (3,))
    rgba = np.dstack([rgb, a * 255]).astype(np.uint8)
    out = Image.fromarray(rgba, 'RGBA')
    # trim to the ink, with a little air
    ys, xs = np.nonzero(a > 0.12)
    if len(xs):
        pad = 6
        out = out.crop((max(0, xs.min() - pad), max(0, ys.min() - pad), min(out.width, xs.max() + pad + 1), min(out.height, ys.max() + pad + 1)))
    long = max(out.size)
    k = MIN_SIDE / long if long < MIN_SIDE else MAX_SIDE / long if long > MAX_SIDE else 1
    if k != 1:
        out = out.resize((round(out.width * k), round(out.height * k)), Image.LANCZOS)
        if k > 1 and not tonal:
            # an enlarged line softens: steepen its alpha again around the middle
            al = np.asarray(out.getchannel('A'), dtype=np.float32) / 255
            al = np.clip((al - 0.18) / 0.64, 0, 1)
            out.putalpha(Image.fromarray((al * 255).astype(np.uint8)))
    return out


manifest = []
sets = sorted((p for p in SRC.iterdir() if p.is_dir() and p.name.startswith('plan')), key=lambda p: int(p.name[4:]))
for s in sets:
    buildings: dict[str, dict] = {}
    for f in sorted(s.glob('*.png')):
        if f.name.startswith('._'):
            continue
        parts = f.stem.split('-')  # 1, house, a
        b, kind = parts[0], parts[1]
        name = f'{s.name}-{f.stem}'
        img = cut(f, (s.name, f.stem) in TONAL)
        img.save(OUT / f'{name}.webp', 'WEBP', quality=80, alpha_quality=75, method=4)
        entry = buildings.setdefault(b, {'set': s.name, 'building': int(b), 'house': [], 'floor': []})
        entry[kind].append({'src': f'/images/plans/{name}.webp', 'w': img.width, 'h': img.height})
        print(name, img.size, flush=True)
    manifest += buildings.values()

(OUT / 'plans.json').write_text(json.dumps({'buildings': manifest}, indent=1))
print(len(manifest), 'buildings', sum(len(b['house']) + len(b['floor']) for b in manifest), 'drawings')
