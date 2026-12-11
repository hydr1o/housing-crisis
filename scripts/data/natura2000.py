"""Natura 2000 areas for visual 3, from the government's register on PDOK (RVO), in the same
national grid (EPSG:28992, metres) as the municipal map, so the two draw on one projection.

Downloads to data/raw/pdok-natura2000.json (21 MB, kept out of git; recorded in
data/raw/MANIFEST.json), writes public/data/natura2000.json:
    areas: [{nr, name, kind, rings: [[x0, y0, x1, y1, …], …]}]
           one entry per area (the register splits some into several features), outlines simplified
           to about 60 m and snapped to a 25 m grid; holes kept where larger than 20 ha
    kind:  'HR' habitats directive, 'VR' birds directive, 'VR+HR' both

    python3 scripts/data/natura2000.py
"""
import datetime
import hashlib
import json
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
URL = 'https://api.pdok.nl/rvo/natura2000/ogc/v1/collections/natura2000/items?f=json&limit=1000&crs=http%3A%2F%2Fwww.opengis.net%2Fdef%2Fcrs%2FEPSG%2F0%2F28992'
RAW = ROOT / 'data/raw/pdok-natura2000.json'
OUT = ROOT / 'public/data/natura2000.json'
TOLERANCE = 60  # metres
GRID = 25
MIN_HOLE = 200_000  # m², 20 ha


def fetch():
    if not RAW.exists():
        body = urllib.request.urlopen(URL, timeout=300).read()
        RAW.write_bytes(body)
        path = ROOT / 'data/raw/MANIFEST.json'
        manifest = json.loads(path.read_text())
        manifest['pdok-natura2000'] = {
            'file': 'data/raw/pdok-natura2000.json',
            'source': URL,
            'retrieved': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z'),
            'bytes': len(body),
            'sha256': hashlib.sha256(body).hexdigest(),
        }
        path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n')
    return json.loads(RAW.read_text())


def simplify(pts, tol):
    """Douglas–Peucker, iterative."""
    if len(pts) < 4:
        return pts
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = pts[a], pts[b]
        dx, dy = bx - ax, by - ay
        L = (dx * dx + dy * dy) ** 0.5 or 1e-9
        best, at = -1, -1
        for i in range(a + 1, b):
            px, py = pts[i]
            d = abs(dy * (px - ax) - dx * (py - ay)) / L
            if d > best:
                best, at = d, i
        if best > tol:
            keep[at] = True
            stack += [(a, at), (at, b)]
    return [p for p, k in zip(pts, keep) if k]


def area(pts):
    return abs(sum(x0 * y1 - x1 * y0 for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]))) / 2


def ring(pts):
    # a closed ring: split at its far point so both halves simplify with fixed ends
    pts = [tuple(p) for p in pts[:-1]] if pts[0] == pts[-1] else [tuple(p) for p in pts]
    if len(pts) < 3:
        return None
    far = max(range(len(pts)), key=lambda i: (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2)
    out = simplify(pts[: far + 1], TOLERANCE)[:-1] + simplify(pts[far:] + [pts[0]], TOLERANCE)[:-1]
    snapped = []
    for x, y in out:
        p = (round(x / GRID) * GRID, round(y / GRID) * GRID)
        if not snapped or snapped[-1] != p:
            snapped.append(p)
    return snapped if len(snapped) >= 3 else None


def main():
    features = fetch()['features']
    areas = {}
    for f in features:
        p = f['properties']
        g = f['geometry']
        polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
        a = areas.setdefault(p['nr'], {'nr': p['nr'], 'name': p['naam_n2k'], 'kinds': set(), 'rings': []})
        # an area split over several features can be protected under a different directive in each
        a['kinds'].update(p['beschermin'].replace(' groeve', '').split('+'))
        for poly in polys:
            for i, r in enumerate(poly):
                s = ring(r)
                if s and (i == 0 or area(s) >= MIN_HOLE):
                    a['rings'].append([c for pt in s for c in pt])
    for a in areas.values():
        a['kind'] = '+'.join(sorted(a.pop('kinds'), reverse=True))  # 'VR+HR', 'HR' or 'VR'
    out = sorted(areas.values(), key=lambda a: a['nr'])
    OUT.write_text(json.dumps({
        'source': 'Natura 2000 areas, RVO via PDOK (OGC API natura2000); EPSG:28992, metres',
        'areas': out,
    }, separators=(',', ':')))
    n = sum(len(r) // 2 for a in out for r in a['rings'])
    print(OUT.relative_to(ROOT), len(out), 'areas', n, 'vertices', f'{OUT.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
