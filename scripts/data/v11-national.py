"""
Visual 11: the whole country as a tile pyramid in look A (the white-card model), from TOP100NL, so
the map runs on seamlessly past the cities that have building-level tiles.

  ~/.venvs/magazine-v11/bin/python scripts/data/v11-national.py

Source: TOP100NL (Kadaster via PDOK, CC BY 4.0), national GeoPackage:
  https://service.pdok.nl/kadaster/brt-topnl/atom/downloads/top100nl_Compleet.gpkg
downloaded to .work/v11/national/top100nl.gpkg.

Land use in the colours of the city tiles (grass and heath green, woods a deeper green, arable land
straw, built-up land card); TOP100NL's generalised building blocks as low white blocks with a
shadow; water; roads by class (local roads only at the finest levels); rail.

Writes public/v11/nl/<m>/<col>_<row>.webp (512 px; m = 256 … 16 metres a pixel) and tiles.json.
"""
import json
import sqlite3
import struct
from pathlib import Path

import numpy as np
import shapely
import skia

ROOT = Path(__file__).resolve().parents[2]
GPKG = ROOT / '.work' / 'v11' / 'national' / 'top100nl.gpkg'
OUT = ROOT / 'public' / 'v11' / 'nl'
EXTENT = (10000, 300000, 290000, 630000)
LEVELS = [256, 128, 64, 32, 16]
TILE = 512
CHUNK = 8
MARGIN = 64

C = dict(abroad='#CFCAC0', built='#D8D3CA', green='#B7BF9F', wood='#A3AD88', farm='#CFCDB8', glass='#E2DED6',
         sand='#E2DAC4', water='#9FB0BA', shallow='#B3C0C6', road='#EFECE6', minor='#E6E2DA', rail='#B9B2A7',
         roof='#F5F3EE', shadow=(40, 30, 20, 60))


def color(c):
    if isinstance(c, tuple):
        return skia.Color(*c[:3], c[3])
    return skia.Color(int(c[1:3], 16), int(c[3:5], 16), int(c[5:7], 16))


def wkb(blob):
    """GeoPackage geometry blob to WKB: skip the header and its envelope."""
    flags = blob[3]
    env = [0, 32, 48, 48, 64][(flags >> 1) & 7]
    return bytes(blob[8 + env:])


class Layer:
    """Geometries with their bounding boxes, for fast selection by window."""

    def __init__(self, sql, con):
        rows = con.execute(sql).fetchall()
        geoms = shapely.from_wkb([wkb(r[0]) for r in rows])
        self.attr = [r[1] if len(r) > 1 else None for r in rows]
        keep = ~shapely.is_empty(geoms)
        self.geoms = geoms[keep]
        self.attr = [a for a, k in zip(self.attr, keep) if k]
        self.box = shapely.bounds(self.geoms)

    def within(self, x0, y0, x1, y1):
        b = self.box
        idx = np.flatnonzero((b[:, 2] >= x0) & (b[:, 0] <= x1) & (b[:, 3] >= y0) & (b[:, 1] <= y1))
        return [(self.geoms[i], self.attr[i]) for i in idx]


def load():
    con = sqlite3.connect(GPKG)
    L = {}
    L['terrain'] = Layer('select geom, type_landgebruik from top100nl_terrein_vlak', con)
    L['water'] = Layer("select geom, type_water from top100nl_waterdeel_vlak where coalesce(hoogteniveau, 0) >= 0", con) if 'hoogteniveau' in [r[1] for r in con.execute('pragma table_info(top100nl_waterdeel_vlak)')] else Layer('select geom, type_water from top100nl_waterdeel_vlak', con)
    L['canals'] = Layer("select geom, breedteklasse from top100nl_waterdeel_lijn where breedteklasse = '> 6 meter' and coalesce(hoogteniveau, 0) >= 0", con)
    L['blocks'] = Layer("select geom, type_gebouw from top100nl_gebouw_vlak where type_gebouw not in ('tank')", con)
    L['major'] = Layer("select geom, type_weg from top100nl_wegdeel_lijn where type_weg in ('autosnelweg', 'hoofdweg', 'regionale weg') and coalesce(hoogteniveau, 0) >= 0", con)
    L['local'] = Layer("select geom, type_weg from top100nl_wegdeel_lijn where type_weg in ('lokale weg', 'straat') and coalesce(hoogteniveau, 0) >= 0", con)
    L['rail'] = Layer("select geom, type_spoorbaan from top100nl_spoorbaandeel_lijn where type_spoorbaan = 'trein' and coalesce(hoogteniveau, 0) >= 0", con)
    for k, v in L.items():
        print(f'  {k}: {len(v.geoms)}', flush=True)
    return L


def terrain_color(t):
    t = t or ''
    if t.startswith('bos'):
        return C['wood']
    if t in ('grasland', 'heide', 'boomgaard', 'dodenakker'):
        return C['green']
    if t == 'akkerland':
        return C['farm']
    if t == 'kassengebied':
        return C['glass']
    if t == 'zand':
        return C['sand']
    return C['built']


def render_chunk(L, m, x0, y1, w, h):
    """The window whose top-left is (x0, y1) in RD, w × h pixels at m metres a pixel."""
    surf = skia.Surface(w, h)
    c = surf.getCanvas()
    c.clear(color(C['abroad']))
    X0, Y1, X1, Y0 = x0, y1, x0 + w * m, y1 - h * m

    def path_of(g):
        p = skia.Path()
        p.setFillType(skia.PathFillType.kEvenOdd)
        for poly in getattr(g, 'geoms', [g]):
            if poly.geom_type != 'Polygon':
                continue
            for ring in [poly.exterior, *poly.interiors]:
                xy = np.asarray(ring.coords)
                px = (xy[:, 0] - X0) / m
                py = (Y1 - xy[:, 1]) / m
                p.addPoly([skia.Point(float(a), float(b)) for a, b in zip(px, py)], True)
        return p

    def line_path(g):
        p = skia.Path()
        for ln in getattr(g, 'geoms', [g]):
            if ln.geom_type != 'LineString':
                continue
            xy = np.asarray(ln.coords)
            px = (xy[:, 0] - X0) / m
            py = (Y1 - xy[:, 1]) / m
            p.addPoly([skia.Point(float(a), float(b)) for a, b in zip(px, py)], False)
        return p

    paint = skia.Paint(AntiAlias=True)
    # land use, grouped by colour so each colour is one draw
    groups = {}
    for g, t in L['terrain'].within(X0, Y0, X1, Y1):
        groups.setdefault(terrain_color(t), []).append(g)
    for col in (C['built'], C['farm'], C['green'], C['wood'], C['glass'], C['sand']):
        if col not in groups:
            continue
        p = skia.Path()
        for g in groups[col]:
            p.addPath(path_of(g))
        paint.setColor(color(col))
        c.drawPath(p, paint)
    # water
    for kind, col in (('droogvallend', C['shallow']), (None, C['water'])):
        p = skia.Path()
        for g, t in L['water'].within(X0, Y0, X1, Y1):
            if (t == 'droogvallend') == (kind == 'droogvallend'):
                p.addPath(path_of(g))
        paint.setColor(color(col))
        c.drawPath(p, paint)
    stroke = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeCap=skia.Paint.kRound_Cap, StrokeJoin=skia.Paint.kRound_Join)
    if m <= 64:
        p = skia.Path()
        for g, _ in L['canals'].within(X0, Y0, X1, Y1):
            p.addPath(line_path(g))
        stroke.setColor(color(C['water']))
        stroke.setStrokeWidth(max(0.8, 14 / m))
        c.drawPath(p, stroke)
    # roads under the blocks, as in a model: local ones only close up
    if m <= 32:
        p = skia.Path()
        for g, _ in L['local'].within(X0, Y0, X1, Y1):
            p.addPath(line_path(g))
        stroke.setColor(color(C['minor']))
        stroke.setStrokeWidth(max(0.6, 9 / m))
        c.drawPath(p, stroke)
    widths = {'regionale weg': 18, 'hoofdweg': 26, 'autosnelweg': 40}
    for t, wm in widths.items():
        if m >= 128 and t == 'regionale weg':
            continue
        p = skia.Path()
        for g, tt in L['major'].within(X0, Y0, X1, Y1):
            if tt == t:
                p.addPath(line_path(g))
        stroke.setColor(color(C['road']))
        stroke.setStrokeWidth(max(0.8 if t == 'autosnelweg' else 0.6, wm / m))
        c.drawPath(p, stroke)
    if m <= 64:
        p = skia.Path()
        for g, _ in L['rail'].within(X0, Y0, X1, Y1):
            p.addPath(line_path(g))
        stroke.setColor(color(C['rail']))
        stroke.setStrokeWidth(max(0.6, 6 / m))
        c.drawPath(p, stroke)
    # the town blocks: low white blocks with a soft shadow to the south-east, like the city tiles
    if m <= 128:
        p = skia.Path()
        for g, _ in L['blocks'].within(X0, Y0, X1, Y1):
            p.addPath(path_of(g))
        off = max(0.6, 9 / m)
        c.saveLayer(paint=skia.Paint(Color=color(C['shadow']), ImageFilter=skia.ImageFilters.Blur(0.8, 0.8)))
        c.translate(off, off * 0.9)
        c.drawPath(p, skia.Paint(Color=skia.ColorBLACK, AntiAlias=True))
        c.restore()
        paint.setColor(color(C['roof']))
        c.drawPath(p, paint)
    return surf.makeImageSnapshot()


def main():
    print('loading TOP100NL', flush=True)
    L = load()
    x0, y0, x1, y1 = EXTENT
    levels = []
    for m in LEVELS:
        cols = -(-int((x1 - x0) / m) // TILE)
        rows = -(-int((y1 - y0) / m) // TILE)
        levels.append({'m': m, 'cols': cols, 'rows': rows})
        d = OUT / str(m)
        d.mkdir(parents=True, exist_ok=True)
        for cc in range(0, cols, CHUNK):
            for rc in range(0, rows, CHUNK):
                todo = [(c, r) for c in range(cc, min(cc + CHUNK, cols)) for r in range(rc, min(rc + CHUNK, rows)) if not (d / f'{c}_{r}.webp').exists()]
                if not todo:
                    continue
                side = TILE * CHUNK + 2 * MARGIN
                img = render_chunk(L, m, x0 + (cc * TILE - MARGIN) * m, y1 - (rc * TILE - MARGIN) * m, side, side)
                for c, r in todo:
                    tile = img.makeSubset(skia.IRect.MakeXYWH(MARGIN + (c - cc) * TILE, MARGIN + (r - rc) * TILE, TILE, TILE))
                    tile.save(str(d / f'{c}_{r}.webp'), skia.kWEBP, 80)
            print(f'  {m} m/px column {cc}/{cols}', flush=True)
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'tiles.json').write_text(json.dumps({'extent': list(EXTENT), 'tile': TILE, 'levels': levels, 'look': 'A', 'source': 'TOP100NL (Kadaster, PDOK), CC BY 4.0'}))


if __name__ == '__main__':
    main()
