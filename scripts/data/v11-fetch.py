"""
Visual 11: raw data for one city's map, in RD New (EPSG:28992), into .work/v11/<city>/.

  ~/.venvs/magazine-v11/bin/python scripts/data/v11-fetch.py amsterdam

- Buildings with height: 3D BAG WFS, layer BAG3D:lod12 (footprint + b3_h_70p, b3_h_maaiveld).
- The pipeline: BAG panden (PDOK OGC API) with status "Bouwvergunning verleend" / "Bouw gestart".
- The base map: TOP10NL (PDOK OGC API): land use, water, road surfaces and centrelines, rail, parks.

Downloads are split into tiles and run in parallel; each finished tile is cached, so a rerun only
fetches what is missing. Output: one GeoJSON-ish JSON per layer, coordinates rounded to 10 cm.
"""
import json
import sys
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests

CITIES = {
    # x0, y0, x1, y1 in RD metres: the municipality and a margin of its neighbours
    'amsterdam': (110000, 476000, 135000, 494000),
    'rotterdam': (82000, 429000, 102000, 445000),
    'den-haag': (72000, 448000, 90000, 462000),   # with Rijswijk and the edge of Delft
    'utrecht': (127000, 448000, 145000, 463000),
}
RD = 'http://www.opengis.net/def/crs/EPSG/0/28992'
ROOT = Path(__file__).resolve().parents[2] / '.work' / 'v11'
S = requests.Session()
S.headers['User-Agent'] = 'magazine-visuals data script'


def get(url, params=None, tries=5):
    for i in range(tries):
        try:
            r = S.get(url, params=params, timeout=180)
            if r.status_code == 200:
                return r.json()
            print('  http', r.status_code, url[:90], file=sys.stderr)
        except Exception as e:  # noqa: BLE001
            print('  retry', i, e, file=sys.stderr)
        time.sleep(2 + i * 3)
    raise RuntimeError(f'failed: {url}')


def rnd(coords):
    if isinstance(coords[0], (int, float)):
        return [round(coords[0], 1), round(coords[1], 1)]
    return [rnd(c) for c in coords]


def tiles(box, step):
    x0, y0, x1, y1 = box
    x = x0
    while x < x1:
        y = y0
        while y < y1:
            yield (x, y, min(x + step, x1), min(y + step, y1))
            y += step
        x += step


# --- 3D BAG -----------------------------------------------------------------------------------

def bag3d_tile(t, cache):
    f = cache / f'{t[0]}_{t[1]}.json'
    if f.exists():
        return json.loads(f.read_text())
    out, start = [], 0
    while True:
        d = get('https://data.3dbag.nl/api/BAG3D/wfs', {
            'service': 'WFS', 'version': '2.0.0', 'request': 'GetFeature', 'typeNames': 'BAG3D:lod12',
            'outputFormat': 'application/json', 'count': 10000, 'startIndex': start,
            'bbox': f'{t[0]},{t[1]},{t[2]},{t[3]},EPSG:28992',
            'propertyName': 'geom,identificatie,b3_h_70p,b3_h_max,b3_h_maaiveld,b3_pand_deel_id',
        })
        for ft in d['features']:
            p = ft['properties']
            out.append({'id': p['identificatie'].rsplit('.', 1)[-1], 'part': p.get('b3_pand_deel_id', 0),
                        'h': p.get('b3_h_70p'), 'hmax': p.get('b3_h_max'), 'g0': p.get('b3_h_maaiveld'),
                        'geom': rnd(ft['geometry']['coordinates']), 'type': ft['geometry']['type']})
        if len(d['features']) < 10000:
            break
        start += 10000
    f.write_text(json.dumps(out))
    return out


# --- OGC API (PDOK) ---------------------------------------------------------------------------

def ogc_tile(base, collection, t, extra, cache, keep):
    f = cache / f'{t[0]}_{t[1]}.json'
    if f.exists():
        return json.loads(f.read_text())
    url = f'{base}/collections/{collection}/items?' + urllib.parse.urlencode({
        'bbox': f'{t[0]},{t[1]},{t[2]},{t[3]}', 'bbox-crs': RD, 'crs': RD, 'limit': 1000, 'f': 'json', **extra})
    out = []
    while url:
        d = get(url)
        for ft in d['features']:
            if not ft.get('geometry'):
                continue
            p = ft['properties']
            out.append({'id': p.get('lokaal_id') or p.get('identificatie'), **{k: p.get(k) for k in keep},
                        'geom': rnd(ft['geometry']['coordinates']), 'type': ft['geometry']['type']})
        url = next((l['href'] for l in d.get('links', []) if l.get('rel') == 'next'), None)
    f.write_text(json.dumps(out))
    return out


TOP10 = 'https://api.pdok.nl/brt/top10nl/ogc/v1'
BAG = 'https://api.pdok.nl/kadaster/bag/ogc/v2'
LAYERS = {
    'terrein': (TOP10, 'terrein_vlak', {}, ['typelandgebruik', 'fysiekvoorkomen', 'hoogteniveau']),
    'water': (TOP10, 'waterdeel_vlak', {}, ['typewater', 'naamnl', 'hoogteniveau']),
    'roadarea': (TOP10, 'wegdeel_vlak', {}, ['typeweg', 'typeinfrastructuur', 'hoogteniveau', 'status']),
    'roads': (TOP10, 'wegdeel_hartlijn', {}, ['typeweg', 'typeinfrastructuur', 'hoofdverkeersgebruik', 'hoogteniveau', 'status', 'naam', 'verhardingsbreedteklasse']),
    'rail': (TOP10, 'spoorbaandeel_lijn', {}, ['typespoorbaan', 'hoogteniveau', 'status']),
    'functional': (TOP10, 'functioneel_gebied_vlak', {}, ['typefunctioneelgebied', 'naamnl']),
    'permit': (BAG, 'pand', {'status': 'Bouwvergunning verleend'}, ['status', 'bouwjaar', 'gebruiksdoel', 'aantal_verblijfsobjecten']),
    'started': (BAG, 'pand', {'status': 'Bouw gestart'}, ['status', 'bouwjaar', 'gebruiksdoel', 'aantal_verblijfsobjecten']),
}


def merge(parts):
    seen, out = set(), []
    for part in parts:
        for ft in part:
            key = (ft['id'], ft.get('part'), str(ft['geom'][0][:2]) if ft['geom'] else '')
            if key in seen:
                continue
            seen.add(key)
            out.append(ft)
    return out


def main(city):
    box = CITIES[city]
    root = ROOT / city
    root.mkdir(parents=True, exist_ok=True)
    jobs = []
    with ThreadPoolExecutor(8) as pool:
        cache = root / 'cache' / 'buildings'
        cache.mkdir(parents=True, exist_ok=True)
        jobs.append(('buildings', [pool.submit(bag3d_tile, t, cache) for t in tiles(box, 2000)]))
        for name, (base, coll, extra, keep) in LAYERS.items():
            cache = root / 'cache' / name
            cache.mkdir(parents=True, exist_ok=True)
            jobs.append((name, [pool.submit(ogc_tile, base, coll, t, extra, cache, keep) for t in tiles(box, 5000)]))
        for name, futs in jobs:
            feats = merge(f.result() for f in futs)
            (root / f'{name}.json').write_text(json.dumps({'box': box, 'features': feats}))
            print(f'{name}: {len(feats)}')


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'amsterdam')
