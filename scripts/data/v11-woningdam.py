"""
Visual 11, WONINGDAM: a round new city in the Markermeer holding all 384,000 missing homes at once,
at the national average (public/data/v11.json: 32 homes a residential hectare; 27,720 ha = 277 km²
of city in the national mix of homes, business parks, green and sport, facilities and roads).

  ~/.venvs/magazine-v11/bin/python scripts/data/v11-woningdam.py [--preview]

The lake is TOP100NL's (.work/v11/national/top100nl.gpkg). The city keeps a 1.2 km channel off every
shore. It is drawn the way such a town grows on a plan: a harbour lake and a dense core inside a
canal ring; two irregular ring roads; seven radial avenues that bend; green wedges reaching in between
some of them; districts between the roads, each with its own street grain (gridded near the core,
looser and curving outward); blocks with perimeter flats in the core, terraces in the middle and
semi-detached rows outside; business parks on the outer ring by the dams. Imagined, not a plan.

Writes public/v11/woningdam.json (schema v2, research/visual11-plan-v2.md §2): integer metres from
`origin`, no rotation.
"""
import json
import math
import sqlite3
import sys
from pathlib import Path

import numpy as np
import shapely
import shapely.ops as ops
from shapely.geometry import LineString, MultiLineString, Point, Polygon, box
from shapely.affinity import rotate

ROOT = Path(__file__).resolve().parents[2]
GPKG = ROOT / '.work' / 'v11' / 'national' / 'top100nl.gpkg'
OUT = ROOT / 'public' / 'v11' / 'woningdam.json'
FIG = json.loads((ROOT / 'public' / 'data' / 'v11.json').read_text())

HOMES = FIG['homes']
CITY_HA = FIG['nl']['cityHa']
MIX = {m['label']: m['share'] for m in FIG['cityMix']}
USE = {'home': MIX['Homes'], 'business': MIX['Business parks'], 'green': MIX['Green and sport'], 'facility': MIX['Shops, facilities and other']}
KIND = {'home': 0, 'business': 1, 'facility': 2, 'green': 3}
CHANNEL = 1200
DIKE = 140  # the dike and its road, inside the outline
LANDINGS = {'IJburg': (130900, 486700), 'Almere': (141400, 488600), 'Lelystad': (156800, 501200), 'Marken': (137600, 497800)}

rng = np.random.default_rng(1932)  # the year the Afsluitdijk closed


def wkb(b):
    env = [0, 32, 48, 48, 64][(b[3] >> 1) & 7]
    return bytes(b[8 + env:])


def lake():
    con = sqlite3.connect(GPKG)
    rows = con.execute("select geom from top100nl_waterdeel_vlak where nederlandse_naam in ('Buiten-IJ', 'Vluchthaven Wijdenes', 'IJmeer')").fetchall()
    gs = [g for g in (shapely.from_wkb(wkb(r[0])) for r in rows) if g.area > 2e6]
    u = shapely.unary_union([g.buffer(60) for g in gs]).buffer(-60)
    if u.geom_type == 'MultiPolygon':
        u = max(u.geoms, key=lambda g: g.area)
    return Polygon(u.exterior)


# --- noise: a few low harmonics, so outlines and roads wander but stay smooth --------------------

def harmonics(n=5, amp=0.06):
    ks = np.arange(2, 2 + n)
    a = rng.normal(0, amp, n) / np.sqrt(ks - 1)
    ph = rng.uniform(0, 2 * np.pi, n)
    return lambda th: 1 + np.sum(a[:, None] * np.cos(ks[:, None] * np.atleast_1d(th)[None, :] + ph[:, None]), axis=0)


def blob(c, r, f, n=180):
    th = np.linspace(0, 2 * np.pi, n, endpoint=False)
    rr = r * f(th)
    return Polygon(np.c_[c[0] + rr * np.cos(th), c[1] + rr * np.sin(th)])


def ring_line(c, r, f, n=360):
    th = np.linspace(0, 2 * np.pi, n + 1)
    rr = r * f(th)
    return LineString(np.c_[c[0] + rr * np.cos(th), c[1] + rr * np.sin(th)])


def radial(c, th0, r0, r1, bend, n=60):
    r = np.linspace(r0, r1, n)
    th = th0 + bend * np.sin((r - r0) / max(1, r1 - r0) * np.pi * 0.9)
    return LineString(np.c_[c[0] + r * np.cos(th), c[1] + r * np.sin(th)])


# --- the site ------------------------------------------------------------------------------------

def site(lk):
    inset = lk.buffer(-CHANNEL)
    if inset.geom_type == 'MultiPolygon':
        inset = max(inset.geoms, key=lambda g: g.area)
    shape = harmonics(4, 0.07)
    want = (CITY_HA * 1e4) * 1.035  # the city, and the dike and its road around it
    best = None
    xs = np.arange(inset.bounds[0], inset.bounds[2], 700)
    ys = np.arange(inset.bounds[1], inset.bounds[3], 700)
    for x in xs:
        for y in ys:
            if not inset.contains(Point(x, y)) or inset.exterior.distance(Point(x, y)) < 3500:
                continue
            lo, hi = 6000, 16000
            for _ in range(18):
                r = (lo + hi) / 2
                a = blob((x, y), r, shape, 120).intersection(inset).area
                lo, hi = (r, hi) if a < want else (lo, r)
            full = blob((x, y), r, shape, 120)
            round_ = full.intersection(inset).area / full.area  # how much of the circle survives the shore
            # round, and toward the IJburg–Almere gap the dams come from
            score = round_ - Point(x, y).distance(Point(136000, 489500)) / 120000
            if best is None or score > best[0]:
                best = (score, (x, y), r)
    _, c, r = best
    poly = blob(c, r, shape, 360).intersection(inset)
    if poly.geom_type == 'MultiPolygon':
        poly = max(poly.geoms, key=lambda g: g.area)
    # the dike is drawn in long easy curves
    poly = poly.buffer(-600, join_style=1).buffer(600, join_style=1).simplify(25)
    return c, r, poly, shape


# --- the plan --------------------------------------------------------------------------------------

def plan(c, R, polder):
    land = polder.buffer(-DIKE)
    lines = [land.exterior]
    roads = []  # (LineString, width)
    # rings: inner at a quarter of the radius, outer at two-thirds, each with its own wobble
    rings = []
    for k, w in ((0.27, 34), (0.64, 40)):
        ln = ring_line(c, R * k, harmonics(4, 0.08)).intersection(land)
        rings.append(R * k)
        lines.append(ln)
        roads.append((ln, w))
    # the canal ring, inside the inner ring road, around the core
    canal_line = ring_line(c, R * 0.14, harmonics(3, 0.07))
    # radials
    n = 7
    th0 = rng.uniform(0, 2 * np.pi)
    ths = [th0 + i * 2 * np.pi / n + rng.normal(0, 0.12) for i in range(n)]
    for th in ths:
        ln = radial(c, th, R * 0.05, R * 1.6, rng.normal(0, 0.18)).intersection(land)
        lines.append(ln)
        roads.append((ln, 30))
    # second-order roads: a middle ring in each band and spokes between the radials
    for k in (0.45, 0.84):
        ln = ring_line(c, R * k, harmonics(5, 0.1)).intersection(land)
        lines.append(ln)
        roads.append((ln, 20))
    for i, th in enumerate(ths):
        nxt = ths[(i + 1) % n] + (2 * np.pi if i == n - 1 else 0)
        for f in (1 / 3, 2 / 3) if rng.random() < 0.7 else (0.5,):
            t = th + (nxt - th) * f + rng.normal(0, 0.05)
            r0 = R * (0.27 if rng.random() < 0.6 else 0.45)
            ln = radial(c, t, r0, R * 1.6, rng.normal(0, 0.25)).intersection(land)
            lines.append(ln)
            roads.append((ln, 18))
    # the districts: the faces of the road net
    merged = ops.unary_union([g for g in lines if not g.is_empty])
    faces = [f for f in ops.polygonize(merged) if f.area > 2e4 and land.contains(f.representative_point())]
    # the water: a harbour lake at the heart and the canal ring
    harbour = blob((c[0] + rng.normal(0, 150), c[1] + rng.normal(0, 150)), R * 0.035, harmonics(4, 0.12), 90)
    canal = canal_line.intersection(land)
    water = [harbour]
    # faces split until each is a district of 50-130 ha, along cross streets that wander a little
    districts = []
    todo = list(faces)
    while todo:
        f = todo.pop()
        limit = 60e4 if Point(c).distance(f.centroid) < R * 0.3 else 120e4
        if f.area <= limit:
            districts.append(f)
            continue
        mrr = f.minimum_rotated_rectangle
        xy = np.asarray(mrr.exterior.coords)
        e1, e2 = xy[1] - xy[0], xy[2] - xy[1]
        long_ = e1 if np.hypot(*e1) > np.hypot(*e2) else e2
        u = long_ / np.hypot(*long_)
        nrm = np.array([-u[1], u[0]])
        m = np.asarray(f.centroid.coords[0]) + u * rng.normal(0, 0.08) * np.hypot(*long_)
        L = np.hypot(*long_) + np.hypot(*(e2 if long_ is e1 else e1))
        ts = np.linspace(-L, L, 24)
        bend = rng.normal(0, 25)
        cut = LineString([m + nrm * t + u * bend * np.sin(t / L * np.pi) for t in ts])
        parts = [g for g in ops.split(f, cut).geoms if g.area > 1e4]
        if len(parts) < 2:
            districts.append(f)
            continue
        todo.extend(parts)
    road_area = ops.unary_union([ln.buffer(w / 2, cap_style=2) for ln, w in roads if not ln.is_empty] + [land.exterior.buffer(4), canal.buffer(24)])
    roads.append((canal, -45))  # a negative width marks a waterway
    return land, districts, roads, water, road_area, ths, rings


# --- what is in a district --------------------------------------------------------------------------

def warp(amp, lam):
    """A smooth displacement field, so a district's streets curve."""
    p = rng.uniform(0, 2 * np.pi, 4)

    def f(x, y):
        return (x + amp * np.sin(y / lam + p[0]) + 0.5 * amp * np.sin(x / (lam * 1.7) + p[1]),
                y + amp * np.sin(x / lam + p[2]) + 0.5 * amp * np.sin(y / (lam * 1.3) + p[3]))
    return f


def blocks_in(area, c, r, kind):
    """The district's blocks: a grid turned to the radial, sized by distance, warped outward."""
    if area.is_empty:
        return []
    cx, cy = area.centroid.x, area.centroid.y
    ang = math.atan2(cy - c[1], cx - c[0]) + rng.normal(0, 0.12)
    if kind == 'business':
        bw, bh, st = 260 + rng.uniform(-40, 60), 170 + rng.uniform(-30, 40), 26
    elif kind == 'facility':
        bw, bh, st = 200, 150, 20
    elif r < 0.18:
        bw, bh, st = 95 + rng.uniform(-10, 15), 70 + rng.uniform(-8, 10), 14
    elif r < 0.5:
        bw, bh, st = 130 + rng.uniform(-15, 20), 82 + rng.uniform(-8, 12), 13
    else:
        bw, bh, st = 150 + rng.uniform(-20, 30), 95 + rng.uniform(-10, 15), 12
    curvy = 0 if r < 0.3 or kind == 'business' else min(1.0, (r - 0.3) * 2)
    wf = warp(curvy * 45 * rng.uniform(0.6, 1.3), rng.uniform(180, 320))
    # build in the grid's own frame
    loc = rotate(area, -ang, origin=(cx, cy), use_radians=True)
    x0, y0, x1, y1 = loc.bounds
    out = []
    jit = rng.uniform(-0.5, 0.5, 2) * (bw, bh)
    for i in range(int((x1 - x0) // (bw + st)) + 2):
        for j in range(int((y1 - y0) // (bh + st)) + 2):
            ax = x0 + jit[0] + i * (bw + st)
            ay = y0 + jit[1] + j * (bh + st)
            # every second row slips a little, like the older parts of Dutch towns
            if r < 0.3 and j % 2:
                ax += bw * 0.25
            ex = np.r_[np.linspace(ax, ax + bw, 5), np.full(4, ax + bw), np.linspace(ax + bw, ax, 5)[1:], np.full(3, ax)]
            ey = np.r_[np.full(5, ay), np.linspace(ay, ay + bh, 5)[1:], np.full(4, ay + bh), np.linspace(ay + bh, ay, 5)[1:-1]]
            wx, wy = wf(ex, ey)
            cell = Polygon(np.c_[wx, wy])
            if not cell.is_valid:
                continue
            g = rotate(cell, ang, origin=(cx, cy), use_radians=True).intersection(area)
            if g.is_empty:
                continue
            for p in getattr(g, 'geoms', [g]):
                if p.geom_type == 'Polygon' and p.area > 0.35 * bw * bh:
                    out.append(p.simplify(1.5))
    return out


def edge_rows(block, depth, setback, h, gap=None, piece=None, longest=2):
    """Buildings along a block's longest edges (or all): quads set back from the street."""
    pts = np.asarray(block.exterior.coords)[:-1]
    if block.exterior.is_ccw is False:
        pts = pts[::-1]
    edges = []
    for k in range(len(pts)):
        a, b = pts[k], pts[(k + 1) % len(pts)]
        edges.append((np.hypot(*(b - a)), a, b))
    edges.sort(key=lambda e: -e[0])
    out = []
    for L, a, b in edges[:longest]:
        if L < 14:
            continue
        t = (b - a) / L
        nrm = np.array([-t[1], t[0]])  # inward for an anticlockwise ring
        segs = [(0, L)] if not piece else []
        if piece:
            s = 3.0
            while s < L - 8:
                e = min(L - 3, s + piece * rng.uniform(0.7, 1.3))
                segs.append((s, e))
                s = e + gap
        for s, e in segs:
            p0 = a + t * s + nrm * setback
            p1 = a + t * e + nrm * setback
            q = Polygon([p0, p1, p1 + nrm * depth, p0 + nrm * depth])
            q = q.intersection(block)
            if not q.is_empty and q.geom_type == 'Polygon' and q.area > depth * 6:
                out.append((h, q))
    return out


def fill(kind, blocks, r, out):
    """Buildings, gardens or squares, trees and ponds for the blocks of one district."""
    b, g, t, w = out['b'], out['g'], out['t'], out['w']
    for blk in blocks:
        g.append(blk)
        if kind == 'home':
            if r < 0.18:
                h = 15 + 3 * int(rng.integers(0, 4))
                for hh, q in edge_rows(blk, 13, 0, h, longest=6):
                    b.append((hh, q))
            elif r < 0.5:
                flats = rng.random() < 0.2
                for hh, q in edge_rows(blk, 14 if flats else 10, 3, 15 if flats else 9, gap=5, piece=90 if flats else 64):
                    b.append((hh, q))
            else:
                for hh, q in edge_rows(blk, 10, 6, 8, gap=9, piece=42):
                    b.append((hh, q))
        elif kind == 'business':
            x0, y0, x1, y1 = blk.bounds
            core = blk.buffer(-18)
            if core.is_empty:
                continue
            for _ in range(int(rng.integers(1, 3))):
                cxx, cyy = core.representative_point().x + rng.normal(0, 30), core.representative_point().y + rng.normal(0, 30)
                ww, hh = rng.uniform(50, 130), rng.uniform(35, 80)
                q = rotate(box(cxx - ww / 2, cyy - hh / 2, cxx + ww / 2, cyy + hh / 2), math.degrees(_angle(blk)), origin=(cxx, cyy)).intersection(core)
                if q.geom_type == 'Polygon' and q.area > 800:
                    b.append((rng.uniform(9, 14), q))
        elif kind == 'facility':
            for hh, q in edge_rows(blk, 22, 10, float(rng.uniform(12, 22)), gap=18, piece=55, longest=3):
                b.append((hh, q))
            if rng.random() < 0.25:
                p = blk.representative_point()
                b.append((float(rng.uniform(45, 80)), box(p.x - 18, p.y - 18, p.x + 18, p.y + 18)))
        else:
            # park: trees thick at the edges, a pond in some
            if rng.random() < 0.35 and blk.area > 1.5e4:
                p = blk.buffer(-25).representative_point() if not blk.buffer(-25).is_empty else blk.representative_point()
                pond = blob((p.x, p.y), math.sqrt(blk.area) * rng.uniform(0.15, 0.28), harmonics(4, 0.18), 40).intersection(blk.buffer(-12))
                if pond.geom_type == 'Polygon' and pond.area > 400:
                    w.append(pond)
            n = int(blk.area / 900)
            x0, y0, x1, y1 = blk.bounds
            xs, ys = rng.uniform(x0, x1, n * 2), rng.uniform(y0, y1, n * 2)
            pts = shapely.points(xs, ys)
            inside = shapely.contains(blk.buffer(-6), pts)
            if w:
                inside &= ~shapely.contains(w[-1].buffer(8), pts)
            # thinner in the middle: lawns
            d = shapely.distance(pts, blk.exterior)
            inside &= (d < 40) | (rng.random(len(xs)) < 0.25)
            for x, y in zip(xs[inside][:n], ys[inside][:n]):
                t.extend([x, y])


def _angle(poly):
    mrr = poly.minimum_rotated_rectangle
    xy = np.asarray(mrr.exterior.coords)
    return math.atan2(xy[1][1] - xy[0][1], xy[1][0] - xy[0][0])


# --- main --------------------------------------------------------------------------------------------

def main(preview=False):
    lk = lake()
    print(f'Markermeer (TOP100NL): {lk.area / 1e6:.0f} km²')
    c, R, polder, _ = site(lk)
    print(f'centre {c[0]:.0f}, {c[1]:.0f}; radius {R:.0f} m; polder {polder.area / 1e6:.1f} km²')
    land, faces, roads, water, road_area, ths, rings = plan(c, R, polder)
    water_u = ops.unary_union(water)

    # the dams to the shore
    links = []
    for k, p in LANDINGS.items():
        s = ops.nearest_points(lk.exterior, Point(p))[0]
        d = ops.nearest_points(polder.exterior, s)[0]
        if s.distance(d) < 4500:
            links.append((d, s))
    print('dams:', len(links))

    # districts and their land
    ds = []
    for f in faces:
        a = f.buffer(-7, join_style=2).difference(road_area).difference(water_u)
        if a.is_empty or a.area < 1.5e4:
            continue
        if a.geom_type == 'MultiPolygon':
            a = max(a.geoms, key=lambda g: g.area)
        p = f.representative_point()
        r = Point(c).distance(p) / R
        th = math.atan2(p.y - c[1], p.x - c[0])
        ds.append({'face': f, 'land': a, 'r': r, 'th': th, 'ha': a.area / 1e4, 'noise': rng.random()})
    total = sum(d['ha'] for d in ds)
    target = {k: total * v / sum(USE.values()) for k, v in USE.items()}

    # land use: green wedges between some radials, business by the dams on the outside, facilities on
    # the rings, homes everywhere else
    wedges = sorted(rng.choice(len(ths), 3, replace=False))
    wedge_th = [(ths[i] + ths[(i + 1) % len(ths)] + (2 * np.pi if i == len(ths) - 1 else 0)) / 2 for i in wedges]

    def angd(a, b):
        return abs((a - b + np.pi) % (2 * np.pi) - np.pi)

    free = set(range(len(ds)))
    use = {}

    def take(kind, score):
        got = 0
        for n in sorted(free, key=lambda n: -score(ds[n])):
            if got >= target[kind]:
                break
            use[n] = kind
            got += ds[n]['ha']
        for n in list(free):
            if n in use:
                free.discard(n)

    def gscore(d):
        wedge = min(angd(d['th'], t) for t in wedge_th) / (0.12 + 0.35 * d['r'])  # wider outward
        return -wedge + (0.8 if 0.2 < d['r'] < 0.32 else 0) - (3 if d['r'] < 0.18 else 0) + d['noise'] * 0.4
    take('green', gscore)

    def bscore(d):
        dl = min(d['face'].centroid.distance(s) for s, _ in links) if links else 1e5
        return -dl / 2500 + (1.2 if d['r'] > 0.66 else -2) + d['noise'] * 0.8
    take('business', bscore)

    def fscore(d):
        near_ring = min(abs(d['r'] - k / R) for k in rings) * 8
        # schools, shops, hospitals: small districts on the ring roads, few in the core, none at the dike
        return -near_ring - (1.5 if d['r'] > 0.8 else 0) - (2.5 if d['r'] < 0.22 else 0) + d['noise'] * 1.0 - d['ha'] / 40
    take('facility', fscore)
    for n in free:
        use[n] = 'home'

    # density falls from the core; all the homes are placed
    for n, d in enumerate(ds):
        d['use'] = use[n]
        d['f'] = 0.7 + 1.5 * math.exp(-((d['r'] / 0.3) ** 2))
    hl = sum(d['ha'] * d['f'] for d in ds if d['use'] == 'home')
    for d in ds:
        d['homes'] = HOMES * d['ha'] * d['f'] / hl if d['use'] == 'home' else 0

    # contents
    nb = 0
    for d in ds:
        d['out'] = {'b': [], 'g': [], 't': [], 'w': []}
        blocks = blocks_in(d['land'], c, d['r'], d['use']) if d['use'] != 'green' else [d['land'].buffer(-4)]
        fill(d['use'], [b for b in blocks if not b.is_empty], d['r'], d['out'])
        nb += len(d['out']['b'])

    # growth: from the middle out, the core first
    order = sorted(range(len(ds)), key=lambda n: ds[n]['r'] + ds[n]['noise'] * 0.06)
    cum = 0
    for n in order:
        ds[n]['c'] = cum
        cum += ds[n]['homes']

    # --- out, in whole metres from the origin ---
    ox, oy = round(c[0]), round(c[1])

    def ring(p):
        p = p if p.geom_type == 'Polygon' else max(p.geoms, key=lambda g: g.area)
        xy = np.asarray(p.exterior.coords)[:-1]
        if not p.exterior.is_ccw:
            xy = xy[::-1]
        return [int(v) for v in np.round(xy - (ox, oy)).ravel()]

    def line(ln):
        return [[int(v) for v in np.round(np.asarray(s.coords) - (ox, oy)).ravel()] for s in getattr(ln, 'geoms', [ln]) if s.geom_type == 'LineString' and s.length > 30]

    r_land = max(Point(c).distance(Point(p)) for p in polder.exterior.coords)
    out_roads = []
    for ln, w in roads:
        for p in line(ln.simplify(4)):
            out_roads.append({'w': abs(w), 'cls': 3 if w < 0 else 0, 'c': -1, 'p': p})
    out = {
        'origin': [ox, oy],
        'lakeKm2': round(lk.area / 1e6),
        'polderKm2': round(polder.area / 1e6, 1),
        'cityKm2': round(sum(d['face'].area for d in ds) / 1e6, 1),
        'homes': round(cum),
        'centre': [0, 0],
        'rLand': round(r_land),
        'dike': ring(polder),
        'links': [[int(round(a.x - ox)), int(round(a.y - oy)), int(round(b.x - ox)), int(round(b.y - oy))] for a, b in links],
        'water': [{'ring': ring(wt.simplify(3))} for wt in water],
        'roads': out_roads,
        'districts': [
            {
                'c': round(ds[n]['c']),
                'homes': round(ds[n]['homes']),
                'ha': round(ds[n]['face'].area / 1e4, 1),
                'k': KIND[ds[n]['use']],
                'ring': ring(ds[n]['face'].simplify(3)),
                'b': [[round(h)] + ring(q.simplify(0.8)) for h, q in ds[n]['out']['b']],
                'g': [ring(q) for q in ds[n]['out']['g']],
                't': [int(round(v - (ox if i % 2 == 0 else oy))) for i, v in enumerate(ds[n]['out']['t'])],
                'w': [ring(q.simplify(2)) for q in ds[n]['out']['w']],
            }
            for n in order
        ],
    }
    OUT.write_text(json.dumps(out, separators=(',', ':')))
    by = {k: round(sum(d['ha'] for d in ds if d['use'] == k)) for k in USE}
    print(f'{len(ds)} districts, {nb} buildings, {cum:.0f} homes; city {out["cityKm2"]} km², polder {out["polderKm2"]} km²; land by use (ha): {by}; rLand {r_land:.0f}')
    print(f'wrote {OUT} ({OUT.stat().st_size / 1e6:.2f} MB)')
    if preview:
        render_preview(out)


def render_preview(d):
    """A quick look: whole city, and the core close up."""
    import skia
    scratch = Path('/private/tmp/claude-501/s/755007962921/scratchpad')
    col = lambda h: skia.Color(int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16))
    ground = ['#E4E0D7', '#DAD5CB', '#E8E4DC', '#B7BF9F']
    garden = ['#C3C9AA', '#DAD5CB', '#EFEBE3', '#B7BF9F']

    def draw(name, half, size):
        s = skia.Surface(size, size)
        cv = s.getCanvas()
        cv.clear(col('#9FB0BA'))
        k = size / (2 * half)
        cv.translate(size / 2, size / 2)
        cv.scale(k, -k)
        paint = skia.Paint(AntiAlias=True)

        def path(rings):
            p = skia.Path()
            for r in rings:
                p.addPoly([skia.Point(r[i], r[i + 1]) for i in range(0, len(r), 2)], True)
            return p
        paint.setColor(col('#CFCDB8'))
        cv.drawPath(path([d['dike']]), paint)
        for kind in range(4):
            paint.setColor(col('#EFECE6'))
        cv.drawPath(path([x['ring'] for x in d['districts']]), paint)
        for kind in range(4):
            paint.setColor(col(ground[kind]))
            paint.setColor(col(garden[kind]))
            cv.drawPath(path([g for x in d['districts'] if x['k'] == kind for g in x['g']]), paint)
        paint.setColor(col('#9FB0BA'))
        cv.drawPath(path([w['ring'] for w in d['water']] + [w for x in d['districts'] for w in x['w']]), paint)
        st = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, Color=col('#F6F4EF'))
        for r in d['roads']:
            st.setColor(col('#9FB0BA' if r['cls'] == 3 else '#F6F4EF'))
            st.setStrokeWidth(r['w'])
            p = skia.Path()
            p.addPoly([skia.Point(r['p'][i], r['p'][i + 1]) for i in range(0, len(r['p']), 2)], False)
            cv.drawPath(p, st)
        paint.setColor(col('#8E9B74'))
        for x in d['districts']:
            t = x['t']
            for i in range(0, len(t), 2):
                cv.drawRect(skia.Rect.MakeXYWH(t[i] - 4, t[i + 1] - 4, 8, 8), paint)
        for home in (False, True):
            paint.setColor(col('#EE6E52' if home else '#F5F3EE'))
            cv.drawPath(path([b[1:] for x in d['districts'] if (x['k'] == 0) == home for b in x['b']]), paint)
        st.setColor(col('#F1EEE7'))
        st.setStrokeWidth(110)
        cv.drawPath(path([d['dike']]), st)
        s.makeImageSnapshot().save(str(scratch / name), skia.kPNG)
    draw('dam2-full.png', d['rLand'] * 1.1, 1600)
    draw('dam2-close.png', 2200, 1600)


if __name__ == '__main__':
    main('--preview' in sys.argv)
