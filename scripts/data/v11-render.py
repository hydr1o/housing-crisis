"""
Visual 11 look test: renders one city's map in two looks from .work/v11/<city>/*.json.

  ~/.venvs/magazine-v11/bin/python scripts/data/v11-render.py amsterdam

  A "model":  an architect's white-card model seen from above: oblique blocks, soft shadows, card
              ground, flocked parks, new buildings as red foam.
  B "plan":   after the user's Halifax reference: grey water, white roads, flat tan footprints,
              yellow pipeline zones, new buildings red and lifted off the map.

New buildings in the test are the real pipeline only: BAG panden with status "Bouwvergunning
verleend" or "Bouw gestart". Their height comes from the homes in them (90 m² a home, 3 m a
floor), since 3D BAG has no height for a building that doesn't stand yet.

Writes .work/v11/<city>/look-<A|B>-<view>.png at spread size (2944 × 1472) and 2× for detail.
"""
import functools
import json
import math
import sys
from pathlib import Path

import numpy as np
import skia

ROOT = Path(__file__).resolve().parents[2] / '.work' / 'v11'
W, H = 2944, 1472

VIEWS = {
    # name: centre x, y (RD) and metres across the spread
    'amsterdam': {
        'city': (122200, 486400, 17000),
        'close': (121600, 488400, 4200),   # the IJ: Centrum, Noord, Houthavens
        'zuidoost': (125600, 482000, 4200),
    },
    'rotterdam': {'city': (92000, 437000, 14000), 'close': (92600, 437400, 4200)},
    'den-haag': {'city': (81000, 455000, 13000), 'close': (81200, 455100, 4200)},
    'utrecht': {'city': (136000, 455500, 13000), 'close': (136200, 456000, 4200)},
}

LOOKS = {
    'A': dict(
        ground='#D8D3CA', built='#D8D3CA', water='#9FB0BA', waterEdge='#E8E4DC', green='#B7BF9F',
        greenDot='#A3AD88', farm='#CFCDB8', road='#E6E2DA', major='#EFECE6', rail='#B9B2A7',
        roof='#F8F6F1', wall='#C7C1B6', shadow=(40, 30, 20, 70), newRoof='#E2412F', newWall='#A42619',
        zone=None, oblique=True, k=0.55, sun=(1.0, -0.9), sunK=0.9,
    ),
    'B': dict(
        ground='#ECEBE8', built='#F0EFEC', water='#C9CDD1', waterEdge=None, green='#E1E4DD',
        greenDot=None, farm='#E6E6E0', road='#FFFFFF', major='#FFFFFF', rail='#D3D3D3',
        roof='#CDBEA6', wall=None, shadow=None, newRoof='#E33A50', newWall='#3B1A1F',
        zone=(244, 190, 72, 150), oblique=False, k=0.5, sun=None, sunK=0,
    ),
}

GREEN = ('grasland', 'bos', 'heide', 'dodenakker', 'populieren', 'boomkwekerij', 'boomgaard', 'fruitkwekerij')
FARM = ('akkerland',)
PARKS = {'park', 'volkstuinen', 'begraafplaats', 'sportterrein, sportcomplex', 'tennispark', 'heemtuin', 'golfterrein', 'dierentuin'}


@functools.lru_cache(maxsize=None)
def load(city, name):
    return json.loads((ROOT / city / f'{name}.json').read_text())['features']


def color(c):
    if isinstance(c, tuple):
        return skia.Color(*c[:3], c[3])
    return skia.Color(int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16))


def rings_of(ft):
    """The polygons of a feature, each a list of rings (outer first)."""
    g = ft['geom']
    if ft['type'] == 'Polygon':
        return [g]
    if ft['type'] == 'MultiPolygon':
        return g
    return []


def lines_of(ft):
    g = ft['geom']
    if ft['type'] == 'LineString':
        return [g]
    if ft['type'] == 'MultiLineString':
        return g
    return []


class View:
    """A window on the map: centre (cx, cy) in RD metres, s pixels a metre, w × h pixels."""

    def __init__(self, cx, cy, s, w=W, h=H):
        self.s, self.w, self.h, self.cx, self.cy = s, w, h, cx, cy
        hw, hh = w / s / 2, h / s / 2
        # a margin for tall blocks and long shadows that reach in from outside
        self.x0, self.x1 = cx - hw - 250, cx + hw + 100
        self.y0, self.y1 = cy - hh - 400, cy + hh + 150

    def pt(self, x, y):
        return ((x - self.cx) * self.s + self.w / 2, (self.cy - y) * self.s + self.h / 2)

    def inside(self, ring):
        """Whether a ring's bounding box touches the view."""
        if len(ring) < 50:
            x, y = ring[0]
            if self.x0 < x < self.x1 and self.y0 < y < self.y1:
                return True
        xs = [q[0] for q in ring]
        ys = [q[1] for q in ring]
        return min(xs) < self.x1 and max(xs) > self.x0 and min(ys) < self.y1 and max(ys) > self.y0

    def path(self, polys, dx=0.0, dy=0.0):
        p = skia.Path()
        p.setFillType(skia.PathFillType.kEvenOdd)
        for rings in polys:
            for ring in rings:
                if len(ring) < 3:
                    continue
                x, y = self.pt(*ring[0])
                p.moveTo(x + dx, y + dy)
                for q in ring[1:]:
                    x, y = self.pt(*q)
                    p.lineTo(x + dx, y + dy)
                p.close()
        return p


def fill(canvas, path, c, aa=True):
    canvas.drawPath(path, skia.Paint(Color=color(c), AntiAlias=aa))


def stroke(canvas, view, lines, c, width, cap=skia.Paint.kRound_Cap):
    p = skia.Path()
    for ln in lines:
        x, y = view.pt(*ln[0])
        p.moveTo(x, y)
        for q in ln[1:]:
            p.lineTo(*view.pt(*q))
    canvas.drawPath(p, skia.Paint(Color=color(c), AntiAlias=True, Style=skia.Paint.kStroke_Style,
                                  StrokeWidth=width, StrokeCap=cap, StrokeJoin=skia.Paint.kRound_Join))


def extrude(view, ring, ox, oy):
    """The walls of a footprint lifted by (ox, oy) on screen: one quad per edge."""
    p = skia.Path()
    p.setFillType(skia.PathFillType.kWinding)
    pts = [view.pt(*q) for q in ring]
    for (ax, ay), (bx, by) in zip(pts, pts[1:]):
        # each quad wound the same way, so overlapping quads don't cancel out
        quad = [(ax, ay), (bx, by), (bx + ox, by + oy), (ax + ox, ay + oy)]
        area = sum(quad[i][0] * quad[(i + 1) % 4][1] - quad[(i + 1) % 4][0] * quad[i][1] for i in range(4))
        if area < 0:
            quad.reverse()
        p.moveTo(*quad[0])
        for q in quad[1:]:
            p.lineTo(*q)
        p.close()
    return p


def pipeline_height(ft, area):
    homes = ft.get('aantal_verblijfsobjecten') or 0
    if homes and area > 0:
        floors = max(1, min(30, round(homes * 90 / area / 0.85)))
    else:
        floors = 3
    return floors * 3.0


def polygon_area(ring):
    a = 0.0
    for (x0, y0), (x1, y1) in zip(ring, ring[1:]):
        a += x0 * y1 - x1 * y0
    return abs(a) / 2


def render(city, name, look, scale=1):
    cx, cy, span = VIEWS[city][name]
    img = draw(city, View(cx, cy, W / span), look)
    out = ROOT / city / f'look-{look}-{name}.png'
    img.save(str(out), skia.kPNG)
    print(out)


def draw(city, v, look, with_new=True, scale=1):
    """The map in one look, as an image. with_new=False leaves out the pipeline (drawn live)."""
    L = LOOKS[look]
    surf = skia.Surface(int(v.w), int(v.h))
    c = surf.getCanvas()
    c.clear(color(L['ground']))
    px = v.s  # pixels per metre

    # land use: built-up land lighter, green and farmland tinted
    terr = [f for f in load(city, 'terrein') if (f.get('hoogteniveau') or 0) >= 0]
    groups = {'built': [], 'green': [], 'farm': []}
    for f in terr:
        t = (f.get('typelandgebruik') or '')
        g = 'green' if t.startswith(GREEN) else 'farm' if t.startswith(FARM) else 'built'
        groups[g].extend(poly for poly in rings_of(f) if v.inside(poly[0]))
    for f in load(city, 'functional'):
        if f.get('typefunctioneelgebied') in PARKS:
            groups['green'].extend(poly for poly in rings_of(f) if v.inside(poly[0]))
    fill(c, v.path(groups['built']), L['built'])
    fill(c, v.path(groups['farm']), L['farm'])
    fill(c, v.path(groups['green']), L['green'])
    if L['greenDot']:
        # flock: a fine speckle clipped to the parks
        c.save()
        c.clipPath(v.path(groups['green']), doAntiAlias=True)
        rng = np.random.default_rng(1)
        n = int(v.w * v.h / 90)
        xs, ys = rng.random(n) * v.w, rng.random(n) * v.h
        pts = [skia.Point(float(a), float(b)) for a, b in zip(xs, ys)]
        c.drawPoints(skia.Canvas.kPoints_PointMode, pts, skia.Paint(Color=color(L['greenDot']), StrokeWidth=1.2 * scale, AntiAlias=True))
        c.restore()

    # water at ground level
    water = [poly for f in load(city, 'water') if (f.get('hoogteniveau') or 0) == 0 for poly in rings_of(f) if v.inside(poly[0])]
    wp = v.path(water)
    if L['waterEdge']:
        # a cut card edge: the lake sits a little below, its rim catches light
        c.drawPath(wp, skia.Paint(Color=color(L['waterEdge']), AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeWidth=max(1.5, 2.4 * scale)))
        c.save()
        c.translate(0.8 * scale, 1.6 * scale)
        fill(c, wp, '#7F909B')
        c.restore()
    fill(c, wp, L['water'])

    # roads: surfaces, then centrelines for the big ones so they read at city scale
    ra = [poly for f in load(city, 'roadarea') if (f.get('hoogteniveau') or 0) >= 0 and f.get('typeweg') != 'parkeerplaats' for poly in rings_of(f) if v.inside(poly[0])]
    fill(c, v.path(ra), L['road'])
    roads = [f for f in load(city, 'roads') if (f.get('hoogteniveau') or 0) >= 0]
    widths = {'autosnelweg': 22, 'hoofdweg': 14, 'regionale weg': 11, 'lokale weg': 7}
    for t, wm in widths.items():
        ls = [ln for f in roads if f.get('typeweg') == t for ln in lines_of(f) if v.inside(ln)]
        stroke(c, v, ls, L['major'], max(1.0 * scale, wm * px))
    rail = [ln for f in load(city, 'rail') if (f.get('hoogteniveau') or 0) >= 0 and f.get('typespoorbaan') == 'trein' for ln in lines_of(f) if v.inside(ln)]
    stroke(c, v, rail, L['rail'], max(0.8 * scale, 3 * px))

    # buildings
    bld = [f for f in load(city, 'buildings') if f['type'] == 'Polygon' and v.inside(f['geom'][0])]
    new = []
    for name_ in (('started', 'permit') if with_new else ()):
        for f in load(city, name_):
            if 'woonfunctie' not in (f.get('gebruiksdoel') or ''):
                continue
            for rs in rings_of(f):
                if v.inside(rs[0]):
                    a = polygon_area(rs[0])
                    new.append((rs, pipeline_height(f, a), a))
    newids = set()

    def building_height(f):
        h = f.get('h')
        g = f.get('g0') or 0
        return max(2.5, (h - g) if h is not None else 6)

    k = L['k'] * px  # screen pixels per metre of height
    if L['oblique']:
        sx, sy = L['sun']
        sh = [(f['geom'], building_height(f)) for f in bld] + [(rs, h) for rs, h, _ in new]
        # shadows in one layer so overlaps don't darken twice
        c.saveLayer(paint=skia.Paint(Color=color(L['shadow']), ImageFilter=skia.ImageFilters.Blur(1.2 * scale, 1.2 * scale)))
        sp = skia.Paint(Color=skia.ColorBLACK, AntiAlias=True)
        for rs, h in sh:
            ox, oy = sx * h * L['sunK'] * px, -sy * h * L['sunK'] * px
            c.drawPath(extrude(v, rs[0], ox, oy), sp)
            c.drawPath(v.path([rs], ox, oy), sp)
        c.restore()
        # north first, so blocks further south stand in front
        items = [(min(q[1] for q in f['geom'][0]), f['geom'], building_height(f), False) for f in bld]
        items += [(min(q[1] for q in rs[0]), rs, h, True) for rs, h, _ in new]
        items.sort(key=lambda t: -t[0])
        wall_p, roof_p = skia.Paint(AntiAlias=True), skia.Paint(AntiAlias=True)
        for _, rs, h, isnew in items:
            lift = h * k
            wall_p.setColor(color(L['newWall'] if isnew else L['wall']))
            roof_p.setColor(color(L['newRoof'] if isnew else L['roof']))
            c.drawPath(extrude(v, rs[0], 0, -lift), wall_p)
            c.drawPath(v.path([rs], 0, -lift), roof_p)
    else:
        # flat footprints; pipeline sites as yellow zones (each new footprint padded into its lot)
        fill(c, v.path([f['geom'] for f in bld]), L['roof'])
        if L['zone']:
            zone = skia.Paint(Color=color(L['zone']), AntiAlias=True)
            c.saveLayer(paint=skia.Paint(Alphaf=1.0))
            pad = skia.Paint(Color=color(L['zone']), AntiAlias=True, Style=skia.Paint.kStrokeAndFill_Style,
                             StrokeWidth=28 * px, StrokeJoin=skia.Paint.kRound_Join)
            c.drawPath(v.path([rs for rs, _, _ in new]), pad)
            c.restore()
        # red blocks lifted off the paper: a dark side face, then the roof
        new.sort(key=lambda t: -min(q[1] for q in t[0][0]))
        side = skia.Paint(Color=color(L['newWall']), AntiAlias=True)
        roof = skia.Paint(Color=color(L['newRoof']), AntiAlias=True)
        for rs, h, _ in new:
            lift = max(1.5 * scale, min(h * k * 0.5, 18 * scale))
            c.drawPath(extrude(v, rs[0], lift * 0.6, lift), side)
            c.drawPath(v.path([rs], lift * 0.6, lift), side)
            c.drawPath(v.path([rs]), roof)

    return surf.makeImageSnapshot()


if __name__ == '__main__':
    city = sys.argv[1] if len(sys.argv) > 1 else 'amsterdam'
    for name in VIEWS[city]:
        for look in LOOKS:
            render(city, name, look)
