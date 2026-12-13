"""
Visual 11: a generated city extension around a big city, to show the scale of its share of the
384,000 missing homes. It is not a plan. It puts believable Amsterdam-style districts on the open
land around the city, nearest the city first.

  ~/.venvs/magazine-v11/bin/python scripts/data/v11-generate.py amsterdam

1. Free land, on a 10 m raster: everything except water, buildings, roads, rail, woods,
   cemeteries, Natura 2000 and every TOP10NL functional area (parks, allotments, sports fields, business
   parks, harbours, the airport, dikes…). Only large open tracts count, after an opening of 40 m
   and at least 25 ha, so no block lands on a lawn in town.
2. Neighbourhoods of 420 m, each with its street grid turned to the local road pattern (the polder
   grid), 20 m streets and blocks of about 90 × 70 m. A few blocks in each stay green.
3. Blocks: perimeter blocks of four bars (5–8 floors), rows of slabs (3–5), now and then a tower
   (14–24) on a low plinth. Homes = floor area × 0.85 ÷ 90 m².
4. Order: by distance to the city centre plus three times the distance to the existing city, so
   the city grows out from its edge.

Writes public/v11/<city>/generated.json in the format of pipeline.json, plus each block's land.
"""
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
WORK = ROOT / '.work' / 'v11'
OUT = ROOT / 'public' / 'v11'
# homes: the generated homes, about 1.15 × the city's share of the 384,000 by population of the
# four big cities (Amsterdam 934,526, Rotterdam 672,960, The Hague 568,945, Utrecht 376,757):
# shares 140.6k, 101.2k, 85.6k, 56.7k. prefix: the BAG municipality code, for the report only.
CITIES = {
    'amsterdam': {'box': (110000, 476000, 135000, 494000), 'centre': (121400, 487400), 'homes': 160000, 'prefix': '0363'},
    'rotterdam': {'box': (82000, 429000, 102000, 445000), 'centre': (92600, 437400), 'homes': 116000, 'prefix': '0599'},
    'den-haag': {'box': (72000, 448000, 90000, 462000), 'centre': (81200, 455100), 'homes': 98000, 'prefix': '0518'},
    'utrecht': {'box': (127000, 448000, 145000, 463000), 'centre': (136200, 456000), 'homes': 65000, 'prefix': '0344'},
}
RES = 10.0
rng = np.random.default_rng(11)


def load(city, name):
    return json.loads((WORK / city / f'{name}.json').read_text())['features']


def polys(ft):
    if ft['type'] == 'Polygon':
        return [ft['geom']]
    if ft['type'] == 'MultiPolygon':
        return ft['geom']
    return []


def lines(ft):
    if ft['type'] == 'LineString':
        return [ft['geom']]
    if ft['type'] == 'MultiLineString':
        return ft['geom']
    return []


def width(ring):
    """A channel's mean width: twice its area over its perimeter."""
    a = per = 0.0
    for (x0, y0), (x1, y1) in zip(ring, ring[1:]):
        a += x0 * y1 - x1 * y0
        per += math.hypot(x1 - x0, y1 - y0)
    return 2 * abs(a) / 2 / per if per else 0


def free_land(city):
    x0, y0, x1, y1 = CITIES[city]['box']
    W, H = int((x1 - x0) / RES), int((y1 - y0) / RES)
    img = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(img)
    px = lambda ring: [((x - x0) / RES, (y1 - y) / RES) for x, y in ring]

    def poly(ring):
        if len(ring) >= 3:
            d.polygon(px(ring), fill=255)

    for f in load(city, 'water'):
        for p in polys(f):
            # polder ditches would be filled in by a new district: skip channels under 12 m wide
            if f.get('typewater') == 'waterloop' and width(p[0]) < 12:
                continue
            poly(p[0])
    for f in load(city, 'buildings'):
        for p in polys(f):
            poly(p[0])
    for f in load(city, 'roadarea'):
        for p in polys(f):
            poly(p[0])
    for f in load(city, 'functional'):
        for p in polys(f):
            poly(p[0])
    for f in load(city, 'terrein'):
        t = f.get('typelandgebruik') or ''
        if t.startswith(('bos', 'dodenakker', 'spoorbaanlichaam', 'bebouwd', 'boomkwekerij', 'zand', 'aanlegsteiger', 'basalt')):
            for p in polys(f):
                poly(p[0])
    # protected nature (Natura 2000, public/data/natura2000.json from scripts/data/natura2000.py)
    n2k = json.loads((ROOT / 'public' / 'data' / 'natura2000.json').read_text())
    for area in n2k['areas']:
        for flat in area['rings']:
            poly(list(zip(flat[0::2], flat[1::2])))
    widths = {'autosnelweg': 60, 'hoofdweg': 40, 'regionale weg': 30, 'lokale weg': 16, 'rolbaan, platform': 60, 'startbaan, landingsbaan': 120}
    for f in load(city, 'roads'):
        w = widths.get(f.get('typeweg'))
        if w:
            for ln in lines(f):
                d.line(px(ln), fill=255, width=max(1, int(w / RES)))
    for f in load(city, 'rail'):
        for ln in lines(f):
            d.line(px(ln), fill=255, width=4)
    blocked = np.array(img) > 0
    free = ~blocked
    # only large open tracts: an opening of 40 m, then at least 25 ha
    opened = ndimage.binary_opening(free, iterations=4)
    lab, n = ndimage.label(opened)
    sizes = ndimage.sum(opened, lab, range(1, n + 1)) * RES * RES / 1e4
    keep = np.isin(lab, 1 + np.flatnonzero(sizes >= 25))
    # a margin from what is there: 20 m
    keep &= ndimage.binary_erosion(free, iterations=2)
    return keep, blocked, (x0, y0, x1, y1)


def road_angle(city, cx, cy, segs):
    """The local street direction, modulo 90°, weighted by segment length, within 800 m."""
    sel = segs[(np.abs(segs[:, 0] - cx) < 800) & (np.abs(segs[:, 1] - cy) < 800)]
    if len(sel) < 3:
        return 0.0
    a = np.mod(sel[:, 2], math.pi / 2) * 4  # quadruple the angle: 90° symmetry onto a circle
    w = sel[:, 3]
    return math.atan2((np.sin(a) * w).sum(), (np.cos(a) * w).sum()) / 4


def segments(city):
    out = []
    for name in ('roads',):
        for f in load(city, name):
            if f.get('typeweg') in ('startbaan, landingsbaan', 'rolbaan, platform', 'veerverbinding'):
                continue
            for ln in lines(f):
                for (ax, ay), (bx, by) in zip(ln, ln[1:]):
                    L = math.hypot(bx - ax, by - ay)
                    if L > 5:
                        out.append(((ax + bx) / 2, (ay + by) / 2, math.atan2(by - ay, bx - ax), L))
    return np.array(out)


def rect(cx, cy, w, h, a):
    c, s = math.cos(a), math.sin(a)
    pts = []
    for dx, dy in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)):
        pts.append((cx + dx * c - dy * s, cy + dx * s + dy * c))
    return pts


def buildings_for(cx, cy, bw, bh, a):
    """The buildings of one block, in its own frame turned by a: list of (ring, height m, homes)."""
    kind = rng.choice(['solid', 'solid', 'solid', 'split', 'slabs', 'tower'])
    out = []
    c, s = math.cos(a), math.sin(a)
    at = lambda lx, ly: (cx + lx * c - ly * s, cy + lx * s + ly * c)

    def mass(lx, ly, w, h, floors, share):
        """share: the part of the floor area that is homes (courtyards, light wells, shops)."""
        x, y = at(lx, ly)
        out.append((rect(x, y, w, h, a), floors * 3.1, w * h * floors * share / 90))

    if kind == 'solid':
        # a closed block seen from above: one mass, its courtyard under a podium roof
        mass(0, 0, bw, bh, int(rng.integers(4, 7)), 0.55)
    elif kind == 'split':
        f = int(rng.integers(4, 7))
        mass(-bw / 4 - 3, 0, bw / 2 - 6, bh, f, 0.6)
        mass(bw / 4 + 3, 0, bw / 2 - 6, bh, f - int(rng.integers(0, 2)), 0.6)
    elif kind == 'slabs':
        f = int(rng.integers(4, 7))
        mass(0, bh / 4 + 4, bw, bh / 2 - 8, f, 0.75)
        mass(0, -bh / 4 - 4, bw, bh / 2 - 8, f, 0.75)
    else:
        mass(0, 0, bw, bh, 2, 0.1)  # a plinth of shops and parking
        mass(bw / 2 - 18, bh / 2 - 18, 28, 28, int(rng.integers(14, 25)), 0.8)
    return out


def main(city):
    cfg = CITIES[city]
    keep, blocked, (x0, y0, x1, y1) = free_land(city)
    dist_built = ndimage.distance_transform_edt(~blocked) * RES
    segs = segments(city)
    taken = np.zeros_like(keep)
    H, W = keep.shape
    cell = lambda x, y: (int((y1 - y) / RES), int((x - x0) / RES))
    LW, LH, ST, AV, HOOD = 110.0, 90.0, 22.0, 16.0, 440.0  # lot, street, avenue set-back, neighbourhood
    lots = []
    for hx in np.arange(x0, x1, HOOD):
        for hy in np.arange(y0, y1, HOOD):
            r, c = cell(hx + HOOD / 2, hy + HOOD / 2)
            sub = keep[max(0, r - 22):r + 22, max(0, c - 22):c + 22]
            if sub.size == 0 or sub.mean() < 0.15:
                continue
            a = road_angle(city, hx + HOOD / 2, hy + HOOD / 2, segs)
            ca, sa = math.cos(a), math.sin(a)
            ph = rng.random(2) * np.array([LW, LH])
            R = HOOD * 0.75
            for gi, i in enumerate(np.arange(-R, R, LW)):
                for gj, j in enumerate(np.arange(-R, R, LH)):
                    lx, ly = i + ph[0], j + ph[1]
                    bx = hx + HOOD / 2 + lx * ca - ly * sa
                    by = hy + HOOD / 2 + lx * sa + ly * ca
                    if not (hx <= bx < hx + HOOD and hy <= by < hy + HOOD):
                        continue
                    corners = rect(bx, by, LW - ST, LH - ST, a) + [(bx, by)]
                    inb = lambda x, y: 0 <= cell(x, y)[0] < H and 0 <= cell(x, y)[1] < W
                    if not all(inb(x, y) for x, y in corners) or taken[cell(bx, by)] or not keep[cell(bx, by)]:
                        continue
                    # the centre and three of four corners on open land: districts run on over small gaps
                    if sum(bool(keep[cell(x, y)]) and not taken[cell(x, y)] for x, y in corners[:4]) < 3:
                        continue
                    rr, cc = cell(bx, by)
                    taken[max(0, rr - 4):rr + 5, max(0, cc - 4):cc + 5] = True
                    score = math.hypot(bx - cfg['centre'][0], by - cfg['centre'][1]) + 3 * dist_built[rr, cc]
                    u = rng.random()
                    kind = 'park' if u < 0.10 else 'water' if u < 0.135 else 'block'
                    lots.append((score, bx, by, a, kind, gi % 4 == 0, gj % 5 == 0))
    lots.sort(key=lambda t: t[0])
    res, out_lots, trees, total = [], [], [], 0.0
    P = lambda ring: [v for x, y in ring for v in (round((x - x0) * 10), round((y - y0) * 10))]
    for k, (score, bx, by, a, kind, av_x, av_y) in enumerate(lots):
        if total >= cfg['homes']:
            break
        before = round(total)
        # the lot is street surface; adjacent lots merge into the district's streets
        out_lots.append({'c': before, 'k': {'block': 0, 'park': 1, 'water': 2}[kind], 'p': P(rect(bx, by, LW + 1, LH + 1, a))})
        ca, sa = math.cos(a), math.sin(a)
        at = lambda lx, ly: (bx + lx * ca - ly * sa, by + lx * sa + ly * ca)
        # avenues: a wider street on the lot's west or south side, with a row of trees down it
        ox, oy, bw, bh = 0.0, 0.0, LW - ST, LH - ST
        if av_x:
            ox, bw = AV / 2, bw - AV
            trees.append({'c': before, 'p': P([at(-LW / 2 + 3, -LH / 2), at(-LW / 2 + 3, LH / 2)])})
        if av_y:
            oy, bh = AV / 2, bh - AV
            trees.append({'c': before, 'p': P([at(-LW / 2, -LH / 2 + 3), at(LW / 2, -LH / 2 + 3)])})
        if kind != 'block':
            out_lots[-1]['p'] = P(rect(*at(ox, oy), bw, bh, a))
            out_lots.insert(-1, {'c': before, 'k': 0, 'p': P(rect(bx, by, LW + 1, LH + 1, a))})
            continue
        cx, cy = at(ox, oy)
        for ring, h, n in buildings_for(cx, cy, bw, bh, a):
            total += n
            res.append({'id': f'g{k}', 's': 2, 'homes': round(n), 'h': round(h, 1), 'p': P(ring)})
    used = len({b['id'] for b in res})
    ha = len([l for l in out_lots if l['k'] == 0 or True]) and sum(1 for l in out_lots if l['k'] == 0) * LW * LH / 1e4
    print(f'{len(lots)} candidate lots; {used} blocks: {round(total)} homes, {len(res)} buildings, {ha:.0f} ha of new city')
    (OUT / city / 'generated.json').write_text(json.dumps({'origin': [x0, y0], 'unit': 0.1, 'lotHa': LW * LH / 1e4, 'buildings': res, 'lots': out_lots, 'trees': trees}, separators=(',', ':')))

if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'amsterdam')
