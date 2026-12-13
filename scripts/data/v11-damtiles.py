"""
Visual 11, WONINGDAM as pictures: public/v11/woningdam.json rendered once into two tile pyramids,
so the page only shows images (weak computers included) and reveals the city district by district
with a clip.

  ~/.venvs/magazine-v11/bin/python scripts/data/v11-damtiles.py

  public/v11/woningdam/land/  the made land: polder, harbour, roads, canal, dike (16, 8, 4 m/px)
  public/v11/woningdam/city/  every district built: ground, gardens, ponds, trees, buildings with
                              shadows and walls in the light of the city tiles (16, 8, 4, 2 m/px);
                              at 16 m/px each district is one colour, homes red
Outside the land the tiles are transparent. Same tiles.json format as the city pyramids.
"""
import json
from pathlib import Path

import numpy as np
import skia

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'public' / 'v11' / 'woningdam.json'
OUT = ROOT / 'public' / 'v11' / 'woningdam'
TILE = 512
CHUNK = 4
MARGIN = 48
SUN = (0.9, -0.81, 0.55)  # shadow x, y and roof lift, metres per metre of height (y up)

C = dict(polder='#CFCDB8', road='#EFECE6', avenue='#F6F4EF', water='#9FB0BA', tree='#8E9B74', roof='#F5F3EE', wall='#C7C1B6',
         home='#EE6E52', home_wall='#B23E28', dike_edge='#B9B2A7', dike='#F1EEE7')
GARDEN = ['#C3C9AA', '#DAD5CB', '#EFEBE3', '#B7BF9F']
FAR = ['#E8917A', '#DAD5CB', '#E8E4DC', '#B7BF9F']


def color(h, a=255):
    return skia.Color(int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), a)


def main():
    d = json.loads(SRC.read_text())
    ox, oy = d['origin']
    E = d['rLand'] + 600
    extent = (ox - E, oy - E, ox + E, oy + E)
    dists = d['districts']
    # a box per district, metres from the origin, to pick what a chunk needs
    for x in dists:
        r = np.asarray(x['ring']).reshape(-1, 2)
        x['bx'] = (*r.min(0), *r.max(0))

    def render(layer, m, X0, Y1, size):
        """Window with top-left (X0, Y1) metres from the origin, size px, m metres a px."""
        surf = skia.Surface(size, size)
        cv = surf.getCanvas()
        cv.clear(skia.ColorTRANSPARENT)
        cv.translate(-X0 / m, Y1 / m)
        cv.scale(1 / m, -1 / m)
        X1, Y0 = X0 + size * m, Y1 - size * m
        paint = skia.Paint(AntiAlias=True)
        stroke = skia.Paint(AntiAlias=True, Style=skia.Paint.kStroke_Style, StrokeCap=skia.Paint.kRound_Cap, StrokeJoin=skia.Paint.kRound_Join)

        def poly(p, r, dx=0.0, dy=0.0):
            p.addPoly([skia.Point(r[i] + dx, r[i + 1] + dy) for i in range(0, len(r), 2)], True)

        def sweep(p, r, dx, dy):
            poly(p, r)
            n = len(r)
            for i in range(0, n, 2):
                ax, ay, bx, by = r[i], r[i + 1], r[(i + 2) % n], r[(i + 3) % n]
                if (bx - ax) * dy - (by - ay) * dx > 0:
                    q = [ax, ay, bx, by, bx + dx, by + dy, ax + dx, ay + dy]
                else:
                    q = [ax, ay, ax + dx, ay + dy, bx + dx, by + dy, bx, by]
                poly(p, q)
            poly(p, r, dx, dy)

        if layer == 'land':
            dike = skia.Path()
            poly(dike, d['dike'])
            paint.setColor(color(C['polder']))
            cv.drawPath(dike, paint)
            water = skia.Path()
            for w in d['water']:
                poly(water, w['ring'])
            paint.setColor(color(C['water']))
            cv.drawPath(water, paint)
            for rd in sorted(d['roads'], key=lambda r: (r['cls'] == 3, -r['w'])):
                p = skia.Path()
                p.addPoly([skia.Point(rd['p'][i], rd['p'][i + 1]) for i in range(0, len(rd['p']), 2)], False)
                stroke.setColor(color(C['water'] if rd['cls'] == 3 else C['avenue']))
                stroke.setStrokeWidth(max(rd['w'], 1.2 * m))
                cv.drawPath(p, stroke)
            cv.save()
            cv.translate(0.6 * m, -0.9 * m)
            stroke.setColor(skia.Color(40, 30, 20, 56))
            stroke.setStrokeWidth(max(150, 4 * m))
            cv.drawPath(dike, stroke)
            cv.restore()
            stroke.setColor(color(C['dike_edge']))
            stroke.setStrokeWidth(max(130, 3.4 * m))
            cv.drawPath(dike, stroke)
            stroke.setColor(color(C['dike']))
            stroke.setStrokeWidth(max(100, 2.6 * m))
            cv.drawPath(dike, stroke)
            return surf.makeImageSnapshot()

        near = [x for x in dists if not (x['bx'][2] < X0 - 200 or x['bx'][0] > X1 + 200 or x['bx'][3] < Y0 - 200 or x['bx'][1] > Y1 + 200)]
        ground = skia.Path()
        for x in near:
            poly(ground, x['ring'])
        paint.setColor(color(C['road']))
        cv.drawPath(ground, paint)
        if m >= 16:
            for k in range(4):
                p = skia.Path()
                for x in near:
                    if x['k'] == k:
                        poly(p, x['ring'])
                paint.setColor(color(FAR[k]))
                cv.drawPath(p, paint)
            return surf.makeImageSnapshot()
        for k in range(4):
            p = skia.Path()
            for x in near:
                if x['k'] == k:
                    for g in x['g']:
                        poly(p, g)
            paint.setColor(color(GARDEN[k]))
            cv.drawPath(p, paint)
        p = skia.Path()
        for x in near:
            for w in x['w']:
                poly(p, w)
        paint.setColor(color(C['water']))
        cv.drawPath(p, paint)
        if m <= 4:
            p = skia.Path()
            for x in near:
                t = x['t']
                for i in range(0, len(t), 2):
                    p.addCircle(t[i], t[i + 1], 4.5)
            paint.setColor(color(C['tree']))
            cv.drawPath(p, paint)
        # buildings: one shadow pass, then walls, then roofs
        sh = skia.Path()
        walls = {True: skia.Path(), False: skia.Path()}
        roofs = {True: skia.Path(), False: skia.Path()}
        for x in near:
            home = x['k'] == 0
            for b in x['b']:
                h, r = b[0], b[1:]
                sweep(sh, r, SUN[0] * h, SUN[1] * h)
                if h >= 11:
                    sweep(walls[home], r, 0, SUN[2] * h)
                    poly(roofs[home], r, 0, SUN[2] * h)
                else:
                    poly(roofs[home], r)
        sh.setFillType(skia.PathFillType.kWinding)
        paint.setColor(skia.Color(40, 30, 20, 69))
        cv.drawPath(sh, paint)
        for home in (False, True):
            walls[home].setFillType(skia.PathFillType.kWinding)
            paint.setColor(color(C['home_wall'] if home else C['wall']))
            cv.drawPath(walls[home], paint)
            paint.setColor(color(C['home'] if home else C['roof']))
            cv.drawPath(roofs[home], paint)
        return surf.makeImageSnapshot()

    for layer, levels in (('land', [16, 8, 4]), ('city', [16, 8, 4, 2])):
        out = []
        have = {}
        for m in levels:
            have[str(m)] = []
            n = -(-int(2 * E / m) // TILE)
            out.append({'m': m, 'cols': n, 'rows': n})
            dd = OUT / layer / str(m)
            dd.mkdir(parents=True, exist_ok=True)
            for cc in range(0, n, CHUNK):
                for rc in range(0, n, CHUNK):
                    side = TILE * CHUNK + 2 * MARGIN
                    img = render(layer, m, -E + (cc * TILE - MARGIN) * m, E - (rc * TILE - MARGIN) * m, side)
                    arr = img.toarray(colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kUnpremul_AlphaType)
                    for c in range(cc, min(cc + CHUNK, n)):
                        for r in range(rc, min(rc + CHUNK, n)):
                            px, py = MARGIN + (c - cc) * TILE, MARGIN + (r - rc) * TILE
                            tile = arr[py:py + TILE, px:px + TILE]
                            if tile[..., 3].max() == 0:
                                continue  # nothing here: the page skips missing tiles
                            have[str(m)].append(f'{c}_{r}')
                            skia.Image.fromarray(np.ascontiguousarray(tile), colorType=skia.kRGBA_8888_ColorType, alphaType=skia.kUnpremul_AlphaType).save(str(dd / f'{c}_{r}.webp'), skia.kWEBP, 80)
            print(f'  {layer} {m} m/px: {n}×{n}', flush=True)
        (OUT / layer / 'tiles.json').write_text(json.dumps({'extent': [round(v) for v in extent], 'tile': TILE, 'levels': out, 'look': 'A', 'have': have}))




def slim():
    """What the page needs to reveal the city: outlines, homes, land; not the buildings."""
    d = json.loads(SRC.read_text())
    keep = {k: d[k] for k in ('origin', 'lakeKm2', 'polderKm2', 'cityKm2', 'homes', 'rLand', 'dike', 'links')}
    keep['districts'] = [{k: x[k] for k in ('c', 'homes', 'ha', 'k', 'ring')} for x in d['districts']]
    (OUT / 'plan.json').write_text(json.dumps(keep, separators=(',', ':')))
    print(f"plan.json {(OUT / 'plan.json').stat().st_size / 1e3:.0f} KB")


if __name__ == '__main__':
    main()
    slim()
