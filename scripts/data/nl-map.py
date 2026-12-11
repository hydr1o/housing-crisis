"""
Municipal map of the Netherlands for visual 1, from the CBS area divisions on PDOK (2025,
generalised, land only, Dutch national grid EPSG:28992).

The municipalities share their border vertices exactly, so the province lines are derived from
them rather than drawn from a separately simplified layer: an edge is a province border where the
municipalities on its two sides lie in different provinces, and coast where only one side has
land. Nothing can overlap or leave a gap.

    python3 scripts/data/nl-map.py

Downloads to data/raw/ (recorded in data/raw/MANIFEST.json), writes public/data/nl-map-2025.json:
    municipalities: [{ id, name, province, people, households, homes, land, density,
                       rings: [[x, y, x, y, ...], ...] }]   coordinates in metres; land in km²;
                       people, households, homes, land and density from CBS 86165 (2025)
    nl: the same figures for the whole country
    provinces: [[x, y, ...], ...]   province borders inland, as polylines
    coast: [[x, y, ...], ...]       the outline of the land
"""

import datetime
import hashlib
import json
import pathlib
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
WFS = 'https://service.pdok.nl/cbs/gebiedsindelingen/2025/wfs/v1_0?request=GetFeature&service=WFS&version=2.0.0&outputFormat=application/json&count=1000&typeNames=gebiedsindelingen:'
RAW = {'pdok-gemeente-2025': 'gemeente_gegeneraliseerd', 'pdok-provincie-2025': 'provincie_gegeneraliseerd'}
OUT = ROOT / 'public/data/nl-map-2025.json'
GRID = 25  # metres: vertices snap to this grid (a hair at page scale)


def fetch(key: str, layer: str):
    path = ROOT / f'data/raw/{key}.json'
    if not path.exists():
        url = WFS + layer
        body = urllib.request.urlopen(url, timeout=120).read()
        path.write_bytes(body)
        manifest_path = ROOT / 'data/raw/MANIFEST.json'
        manifest = json.loads(manifest_path.read_text())
        manifest[key] = {
            'file': f'data/raw/{key}.json',
            'source': url,
            'retrieved': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z'),
            'bytes': len(body),
            'sha256': hashlib.sha256(body).hexdigest(),
        }
        manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n')
    return json.loads(path.read_text())


def polygons(geom):
    return [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates']


def inside(pt, rings):
    """Even-odd test of a point against a polygon's rings."""
    x, y = pt
    c = False
    for r in rings:
        for (x1, y1), (x2, y2) in zip(r, r[1:]):
            if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
                c = not c
    return c


def interior(rings):
    """A point inside the outer ring: the midpoint of the widest span along a middle row."""
    outer = rings[0]
    ys = sorted(p[1] for p in outer)
    y = (ys[0] + ys[-1]) / 2 + 0.123
    xs = sorted(x1 + (y - y1) * (x2 - x1) / (y2 - y1) for (x1, y1), (x2, y2) in zip(outer, outer[1:]) if (y1 > y) != (y2 > y))
    spans = [(xs[i + 1] - xs[i], (xs[i] + xs[i + 1]) / 2) for i in range(0, len(xs) - 1, 2)]
    return (max(spans)[1], y)


def snap(p):
    return (round(p[0] / GRID) * GRID, round(p[1] / GRID) * GRID)


def chain(segments):
    """Joins segments into polylines wherever an end meets exactly one other."""
    ends: dict = {}
    for s in segments:
        for p in s:
            ends.setdefault(p, []).append(s)
    used = set()
    lines = []
    for s in segments:
        if s in used:
            continue
        used.add(s)
        line = list(s)
        for forward in (True, False):
            while True:
                tip = line[-1] if forward else line[0]
                nxt = [t for t in ends[tip] if t not in used]
                if len(ends[tip]) != 2 or not nxt:
                    break
                t = nxt[0]
                used.add(t)
                p = t[1] if t[0] == tip else t[0]
                line.append(p) if forward else line.insert(0, p)
        lines.append(line)
    return lines


def flat(points):
    return [c for p in points for c in p]


def main():
    gem = fetch('pdok-gemeente-2025', RAW['pdok-gemeente-2025'])
    prov = fetch('pdok-provincie-2025', RAW['pdok-provincie-2025'])
    provs = [(f['properties']['statnaam'], [r for p in polygons(f['geometry']) for r in p]) for f in prov['features']]
    keys = {r['WijkenEnBuurten']: r for r in json.loads((ROOT / 'data/raw/cbs-86165NED-area-gm.json').read_text())}

    def figures(row):
        return {
            'people': row['AantalInwoners_5'],
            'households': row['HuishoudensTotaal_29'],
            'homes': row['Woningvoorraad_35'],
            'land': round(row['OppervlakteLand_116'] / 100, 1),
            'density': row['Bevolkingsdichtheid_34'],
        }


    municipalities = []
    side: dict = {}  # edge -> provinces of the municipalities on it
    for f in gem['features']:
        code = f['properties']['statcode']
        polys = polygons(f['geometry'])
        biggest = max(polys, key=lambda p: len(p[0]))
        pt = interior(biggest)
        province = next((c for c, rings in provs if inside(pt, rings)), None)
        assert province, code
        rings = []
        for p in polys:
            for r in p:
                pts = []
                for q in map(snap, r):
                    if not pts or pts[-1] != q:
                        pts.append(q)
                if len(pts) < 4:
                    continue
                rings.append(flat(pts[:-1]))
                for a, b in zip(pts, pts[1:]):
                    side.setdefault((min(a, b), max(a, b)), []).append(province)
        municipalities.append({'id': code, 'name': f['properties']['statnaam'], 'province': province, **figures(keys[code]), 'rings': rings})

    borders = [e for e, ps in side.items() if len(ps) == 2 and ps[0] != ps[1]]
    coast = [e for e, ps in side.items() if len(ps) == 1]
    out = {
        'source': 'CBS gebiedsindelingen 2025 (PDOK), gemeente_gegeneraliseerd; EPSG:28992, metres',
        'sourceFigures': 'CBS 86165NED (Kerncijfers wijken en buurten 2025)',
        'nl': figures(keys['NL00']),
        'municipalities': municipalities,
        'provinces': [flat(l) for l in chain(borders)],
        'coast': [flat(l) for l in chain(coast)],
    }
    OUT.write_text(json.dumps(out, separators=(',', ':')))
    n = sum(len(r) // 2 for m in municipalities for r in m['rings'])
    print(f'{OUT.relative_to(ROOT)}: {len(municipalities)} municipalities, {n} vertices, {len(out["provinces"])} border lines, {len(out["coast"])} coast lines, {OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
