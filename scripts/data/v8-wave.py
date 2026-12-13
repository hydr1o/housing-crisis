"""
Data for visual 8, the price map ("The wave"): municipal average sale prices since 1995, the CBS
price index for the provinces and the four big cities, and for the rent layer the yearly rent rise by
province and big city and what tenants pay a month per municipality.

    python3 scripts/data/v8-wave.py

Downloads to data/raw/ (recorded in data/raw/MANIFEST.json), reads public/data/nl-map-2025.json
(scripts/data/nl-map.py) and writes public/data/wave.json:
    years: [1995 … 2025]                 buy layer years (a rise needs the year before)
    rentYears: [2015 … 2024]             rent layer years
    m: [{ id, name, prov, cx, cy, km, price: [… per year, null where no figure],
          rent: [… per rent year], rings: [[x, y, …], …] }]
        price  CBS 83625, average sale price of existing owner-occupied homes, €
        rent   CBS 85950, tenant households' average net housing costs a month (bare rent minus
               rent allowance), €
        rings  simplified to SIMPLIFY metres; coordinates in RD metres (EPSG:28992)
        km     distance of the centroid from Amsterdam's, km
    index: { key: { name, years: {year: index}, q: {"1995Q1": index, …} } }   CBS 85792, 2020 = 100
    rentRise: { key: { name, years: {year: %} } }   CBS 83162, rise to 1 July incl. re-let homes
    wave: { bands: [[lo, hi], …], n: [...], rise: {year: [median % per band]} }
    coast: [[x, y, …], …]
"""

import datetime
import hashlib
import json
import math
import pathlib
import statistics
import urllib.parse
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/data/wave.json'
MAP = ROOT / 'public/data/nl-map-2025.json'
SIMPLIFY = 120  # metres
FEED = 'https://opendata.cbs.nl/ODataFeed/odata/'
BIG4 = ['GM0363', 'GM0599', 'GM0518', 'GM0344']  # Amsterdam, Rotterdam, Den Haag, Utrecht
BANDS = [(0, 25), (25, 50), (50, 100), (100, 150), (150, 400)]


def url(table: str, query: dict) -> str:
    return FEED + table + '/TypedDataSet?' + urllib.parse.urlencode({'$format': 'json', **query})


def fetch(key: str, first: str):
    """All pages of an OData feed, saved once as one JSON list."""
    path = ROOT / f'data/raw/{key}.json'
    if not path.exists():
        rows, nxt = [], first
        while nxt:
            page = json.loads(urllib.request.urlopen(nxt, timeout=180).read())
            rows += page['value']
            nxt = page.get('odata.nextLink')
        body = json.dumps(rows, ensure_ascii=False).encode()
        path.write_bytes(body)
        manifest_path = ROOT / 'data/raw/MANIFEST.json'
        manifest = json.loads(manifest_path.read_text())
        manifest[key] = {
            'file': f'data/raw/{key}.json',
            'source': first,
            'retrieved': datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z'),
            'bytes': len(body),
            'sha256': hashlib.sha256(body).hexdigest(),
        }
        manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n')
    return json.loads(path.read_text())


def source(key: str):
    m = json.loads((ROOT / 'data/raw/MANIFEST.json').read_text())[key]
    return {'source': m['source'], 'retrieved': m['retrieved'], 'sha256': m['sha256']}


def simplify(flat, tol):
    """Douglas-Peucker on a closed ring given as [x, y, x, y, …]."""
    pts = list(zip(flat[0::2], flat[1::2]))
    if len(pts) < 8:
        return flat
    keep = [False] * len(pts)
    keep[0] = keep[-1] = True
    # split a closed ring at its farthest point from the first, so both halves are open paths
    far = max(range(len(pts)), key=lambda i: (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2)
    keep[far] = True
    stack = [(0, far), (far, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        (ax, ay), (bx, by) = pts[a], pts[b]
        dx, dy = bx - ax, by - ay
        ll = math.hypot(dx, dy) or 1
        best, bi = -1, -1
        for i in range(a + 1, b):
            d = abs(dy * (pts[i][0] - ax) - dx * (pts[i][1] - ay)) / ll
            if d > best:
                best, bi = d, i
        if best > tol:
            keep[bi] = True
            stack += [(a, bi), (bi, b)]
    out = [c for p, k in zip(pts, keep) if k for c in p]
    return out if len(out) >= 8 else flat


def area(flat):
    xs, ys = flat[0::2], flat[1::2]
    return sum(xs[i] * ys[(i + 1) % len(xs)] - xs[(i + 1) % len(xs)] * ys[i] for i in range(len(xs))) / 2


def centroid(flat):
    xs, ys = flat[0::2], flat[1::2]
    a = cx = cy = 0.0
    for i in range(len(xs)):
        j = (i + 1) % len(xs)
        f = xs[i] * ys[j] - xs[j] * ys[i]
        a += f
        cx += (xs[i] + xs[j]) * f
        cy += (ys[i] + ys[j]) * f
    return cx / (3 * a), cy / (3 * a)


def main():
    geo = json.loads(MAP.read_text())

    prices = fetch('cbs-83625NED-price-region-1995', url('83625NED', {'$filter': "startswith(RegioS,'GM')"}))
    index = fetch('cbs-85792NED-price-index', url('85792NED', {'$select': 'RegioS,Perioden,PrijsindexVerkoopprijzen_1,VerkochteWoningen_4'}))
    costs = fetch(
        'cbs-85950NED-tenant-costs',
        url('85950NED', {
            '$filter': "EigenaarHuurder eq 'A025404' and HuishoudensEnWoningkenmerken eq 'T001139' and startswith(RegioS,'GM')",
            '$select': 'RegioS,Perioden,AantalHuishoudens_1,NettoWoonlasten_3',
        }),
    )
    rise = json.loads((ROOT / 'data/raw/cbs-83162ENG-rent-by-region.json').read_text())
    regions = json.loads((ROOT / 'data/raw/cbs-83625NED-regions.json').read_text())

    years = list(range(1995, 2026))
    rent_years = list(range(2015, 2025))

    price = {}
    for r in prices:
        k, p, v = r['RegioS'].strip(), r['Perioden'], r['GemiddeldeVerkoopprijs_1']
        if v:
            price.setdefault(k, {})[int(p[:4])] = v
    cost = {}
    for r in costs:
        k, p, v = r['RegioS'].strip(), r['Perioden'], r['NettoWoonlasten_3']
        if v:
            cost.setdefault(k, {})[int(p[:4])] = v

    # the price index: annual and quarterly, provinces, the four cities and the country
    names = {r['Key'].strip(): r['Title'] for r in regions}
    idx = {}
    for r in index:
        k, p, v = r['RegioS'].strip(), r['Perioden'], r['PrijsindexVerkoopprijzen_1']
        if v is None or not (k.startswith('PV') or k in BIG4 or k == 'NL01'):
            continue
        e = idx.setdefault(k, {'name': names.get(k, k).replace(' (PV)', ''), 'years': {}, 'q': {}})
        if p[4:6] == 'JJ':
            e['years'][p[:4]] = v
        else:
            e['q'][f'{p[:4]}Q{int(p[6:])}'] = v
    for k in BIG4:
        idx[k]['name'] = {'GM0363': 'Amsterdam', 'GM0599': 'Rotterdam', 'GM0518': 'Den Haag', 'GM0344': 'Utrecht (city)'}[k]
    prov_key = {e['name']: k for k, e in idx.items() if k.startswith('PV')}

    rent_rise = {}
    for r in rise:
        k = r['Regions'].strip()
        if not (k.startswith('PV') or k in BIG4 or k == 'NL01'):
            continue
        y = int(r['Periods'][:4])
        v = r['RentIncreaseIncludingHarmonisation_1']
        if v is not None:
            rent_rise.setdefault(k, {'name': idx[k]['name'] if k in idx else k, 'years': {}})['years'][str(y)] = v

    ams = None
    out = []
    for g in geo['municipalities']:
        rings = [simplify(r, SIMPLIFY) for r in g['rings']]
        big = max(g['rings'], key=lambda r: abs(area(r)))
        cx, cy = centroid(big)
        if g['id'] == 'GM0363':
            ams = (cx, cy)
        p = price.get(g['id'], {})
        c = cost.get(g['id'], {})
        out.append({
            'id': g['id'],
            'name': g['name'],
            'prov': prov_key[g['province']],
            'cx': round(cx),
            'cy': round(cy),
            'price': [p.get(y) for y in years],
            'rent': [c.get(y) for y in rent_years],
            'rings': rings,
        })
    for m in out:
        m['km'] = round(math.dist((m['cx'], m['cy']), ams) / 1000, 1)

    # the wave: the median yearly rise in each ring of distance from Amsterdam
    wave = {'bands': BANDS, 'n': [], 'rise': {}}
    for y in years[1:]:
        row = []
        for lo, hi in BANDS:
            vals = [m['price'][y - 1995] / m['price'][y - 1996] - 1 for m in out if lo <= m['km'] < hi and m['price'][y - 1995] and m['price'][y - 1996]]
            row.append(round(statistics.median(vals) * 100, 2) if len(vals) >= 5 else None)
        wave['rise'][str(y)] = row
    wave['n'] = [sum(1 for m in out if lo <= m['km'] < hi) for lo, hi in BANDS]

    # mortgage rates on new loans, the Netherlands, monthly (ECB MIR, already in data/raw)
    ecb = json.loads((ROOT / 'data/raw/ecb-mir-mortgage.json').read_text())
    times = [v['id'] for v in ecb['structure']['dimensions']['observation'][0]['values']]
    areas = [v['id'] for v in ecb['structure']['dimensions']['series'][1]['values']]
    nl = next(v for k, v in ecb['dataSets'][0]['series'].items() if areas[int(k.split(':')[1])] == 'NL')
    rates = {times[int(i)]: o[0] for i, o in nl['observations'].items() if o[0] is not None}

    points = sum(len(r) // 2 for m in out for r in m['rings'])
    doc = {
        'years': years,
        'rentYears': rent_years,
        'm': out,
        'index': idx,
        'rentRise': rent_rise,
        'wave': wave,
        'coast': [simplify(r, SIMPLIFY) for r in geo['coast']],
        'rates': {k: v for k, v in sorted(rates.items()) if k >= '2015-01'},
        'sources': {k: source(k) for k in ['cbs-83625NED-price-region-1995', 'cbs-85792NED-price-index', 'cbs-85950NED-tenant-costs', 'cbs-83162ENG-rent-by-region', 'ecb-mir-mortgage']},
    }
    OUT.write_text(json.dumps(doc, ensure_ascii=False, separators=(',', ':')))
    print(f'wrote {OUT.relative_to(ROOT)}: {len(out)} municipalities, {points} points, {OUT.stat().st_size // 1024} KB')
    have = sum(1 for m in out if m['price'][-1] and m['price'][2013 - 1995])
    print(f'price 2013 and 2025: {have}; rent 2015 and 2024: {sum(1 for m in out if m["rent"][0] and m["rent"][-1])}')
    top = max(out, key=lambda m: max(v or 0 for v in m['price']))
    print('highest average price:', top['name'], max(v or 0 for v in top['price']), 'in', years[top['price'].index(max(v or 0 for v in top['price']))])
    print('rent range 2024:', min(m['rent'][-1] for m in out if m['rent'][-1]), max(m['rent'][-1] for m in out if m['rent'][-1]))
    r21 = {k: v for k, v in rates.items() if '2021-01' <= k <= '2021-12'}
    r23 = {k: v for k, v in rates.items() if '2022-01' <= k <= '2024-12'}
    print('rate low 2021:', min(r21.items(), key=lambda t: t[1]), 'high 2022-24:', max(r23.items(), key=lambda t: t[1]), 'latest', max(rates.items()))
    q = idx['NL01']['q']
    yoy = {k: (q[k] / q[f'{int(k[:4]) - 1}{k[4:]}'] - 1) * 100 for k in q if f'{int(k[:4]) - 1}{k[4:]}' in q}
    print('NL index yoy:', {k: round(v, 1) for k, v in yoy.items() if '2022' <= k <= '2024Q4'})
    print('NL peak quarter 2022:', max(((k, v) for k, v in q.items() if k.startswith('2022')), key=lambda t: t[1]), 'low 2023:', min(((k, v) for k, v in q.items() if k.startswith('2023')), key=lambda t: t[1]))
    for y in ['2014', '2017', '2019', '2021', '2023', '2025']:
        print(y, wave['rise'][y])


if __name__ == '__main__':
    main()
