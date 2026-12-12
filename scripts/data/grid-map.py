"""
The grid block's map: the Netherlands as a field of dots, one every 2 km, each coloured by how
full the regional grid is for new users (offtake, "afname") at that spot, with the year the
operators expect the shortage to be solved.

Sources:
  - Netbeheer Nederland capaciteitskaart export of 4 Dec 2026 (data/raw/capaciteitskaart-2026-12-04/):
    congestie_pc6.csv gives every six-digit postcode an offtake class (-1 no data, 0 room,
    1 limited, 2 waiting list while being studied, 3 shortage with a waiting list) and its supply
    area; voedingsgebieden.csv gives each supply area's expected year solved (jaartal_opgelost_afname).
  - CBS postcode-4 areas 2024 from PDOK (EPSG:28992), the polygons the six-digit codes fall in.
  - public/data/nl-map-2025.json: the land, so that no dot falls on water.

Each four-digit area takes the class most of its six-digit postcodes have, and the year solved of
the supply area most of them belong to. Areas are drawn into a 100 m raster, and each dot reads the
area under its centre.

    python3 scripts/data/grid-map.py

Downloads data/raw/pdok-postcode4-2024.json (about 40 MB, git-ignored), writes public/data/v4-grid.json:
    step: metres between dots; x0, y0: the centre of dot (0, 0) in metres (y grows downward per row)
    cols, rows: the grid's size
    dots: [col, row, class, year, ...] flattened; year 0 when the operators give none
    pc4: { '1012': [col, row, class, year, town] } for the postcode search; names: the towns
    land: share of land dots in each class; relief: red dots by year solved
"""

import collections
import csv
import json
import pathlib
import urllib.request

from PIL import Image, ImageDraw

ROOT = pathlib.Path(__file__).resolve().parents[2]
EXPORT = ROOT / 'data/raw/capaciteitskaart-2026-12-04'
PC4 = ROOT / 'data/raw/pdok-postcode4-2024.json'
WFS = 'https://service.pdok.nl/cbs/postcode4/2024/wfs/v1_0?request=GetFeature&service=WFS&version=2.0.0&typeNames=postcode4:postcode4&outputFormat=application/json&srsName=EPSG:28992&count=1000&startIndex='
OUT = ROOT / 'public/data/v4-grid.json'

RES = 100  # metres per raster pixel
STEP = 2000  # metres between dots
X0, Y0, X1, Y1 = 10000, 300000, 280000, 625000  # the national grid's box around the land


def fetch_pc4():
    if PC4.exists():
        return json.loads(PC4.read_text())
    features = []
    while True:
        page = json.loads(urllib.request.urlopen(WFS + str(len(features)), timeout=180).read())
        features += page['features']
        if len(page['features']) < 1000:
            break
    out = {'type': 'FeatureCollection', 'features': [{'properties': {'postcode': f['properties']['postcode']}, 'geometry': f['geometry']} for f in features]}
    PC4.write_text(json.dumps(out))
    return out


def polygons(geom):
    if geom is None:
        return []
    return [geom['coordinates']] if geom['type'] == 'Polygon' else geom['coordinates'] if geom['type'] == 'MultiPolygon' else []


def area(ring):
    return sum(ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1] for i in range(len(ring) - 1)) / 2


def centroid(ring):
    a = area(ring)
    if not a:
        return ring[0][0], ring[0][1]
    cx = sum((ring[i][0] + ring[i + 1][0]) * (ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]) for i in range(len(ring) - 1)) / (6 * a)
    cy = sum((ring[i][1] + ring[i + 1][1]) * (ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1]) for i in range(len(ring) - 1)) / (6 * a)
    return cx, cy


W, H = (X1 - X0) // RES, (Y1 - Y0) // RES
px = lambda x, y: ((x - X0) / RES, (Y1 - y) / RES)


def main():
    # the six-digit postcodes, gathered into their four-digit areas
    classes = collections.defaultdict(collections.Counter)
    areas = collections.defaultdict(collections.Counter)
    towns = collections.defaultdict(collections.Counter)
    with open(EXPORT / 'congestie_pc6.csv', encoding='utf-8-sig') as f:
        for r in csv.DictReader(f, delimiter=';'):
            if len(r['postcode']) != 6:
                continue
            pc4 = int(r['postcode'][:4])
            classes[pc4][int(r['afname'])] += 1
            areas[pc4][r['voedingsgebied_id']] += 1
            towns[pc4][r['Gemeentenaam']] += 1

    solved = {}
    with open(EXPORT / 'voedingsgebieden.csv', encoding='utf-8-sig') as f:
        for r in csv.DictReader(f, delimiter=';'):
            y = r['jaartal_opgelost_afname'].strip()
            if y and r['voedingsgebied_id'] not in solved:
                solved[r['voedingsgebied_id']] = int(float(y.replace(',', '.')))

    def cls(pc4):
        c = classes.get(pc4)
        if not c:
            return -1
        known = {k: v for k, v in c.items() if k >= 0}
        return max(known, key=lambda k: (known[k], k)) if known else -1

    def year(pc4):
        a = areas.get(pc4)
        return solved.get(a.most_common(1)[0][0], 0) if a else 0

    # the areas into a raster: pixel value = index into `codes`, 0 for none
    codes = [0]
    raster = Image.new('I', (W, H), 0)
    draw = ImageDraw.Draw(raster)
    lookup, names = {}, []
    for feat in fetch_pc4()['features']:
        pc4 = int(feat['properties']['postcode'])
        codes.append(pc4)
        # the search: where the area's middle falls on the dot grid (its largest part's centroid)
        parts = polygons(feat['geometry'])
        if parts and pc4 in classes:
            ring = max((p[0] for p in parts), key=lambda r: abs(area(r)))
            cx, cy = centroid(ring)
            town = towns[pc4].most_common(1)[0][0]
            if town not in names:
                names.append(town)
            c = cls(pc4)
            lookup[f'{pc4:04d}'] = [round((cx - X0) / STEP - 0.5, 2), round((Y1 - cy) / STEP - 0.5, 2), c, year(pc4) if c >= 2 else 0, names.index(town)]
        for poly in parts:
            for i, ring in enumerate(poly):
                draw.polygon([px(x, y) for x, y in ring], fill=len(codes) - 1 if i == 0 else 0)

    land = Image.new('L', (W, H), 0)
    ld = ImageDraw.Draw(land)
    for m in json.loads((ROOT / 'public/data/nl-map-2025.json').read_text())['municipalities']:
        for ring in m['rings']:
            ld.polygon([px(ring[j], ring[j + 1]) for j in range(0, len(ring), 2)], fill=255)

    rp, lp = raster.load(), land.load()
    cols, rows = (X1 - X0) // STEP, (Y1 - Y0) // STEP
    dots, tally, relief = [], collections.Counter(), collections.Counter()
    for row in range(rows):
        for col in range(cols):
            x, y = X0 + STEP / 2 + col * STEP, Y1 - STEP / 2 - row * STEP
            i, j = px(x, y)
            i, j = int(i), int(j)
            if not lp[i, j]:
                continue
            k = rp[i, j]
            pc4 = codes[k] if k else None
            c = cls(pc4) if pc4 else -1
            yr = year(pc4) if c == 3 else 0
            dots += [col, row, c, yr]
            tally[c] += 1
            if c == 3:
                relief[yr] += 1

    n = sum(tally.values())
    out = {
        'date': '2026-12-04',
        'step': STEP,
        'x0': X0 + STEP / 2,
        'y0': Y1 - STEP / 2,
        'cols': cols,
        'rows': rows,
        'dots': dots,
        'land': {str(k): round(v / n, 4) for k, v in sorted(tally.items())},
        'relief': {str(k): v for k, v in sorted(relief.items())},
        # postcode search: four digits -> [col, row, class, year solved (0: none), index into names]
        'pc4': lookup,
        'names': names,
    }
    OUT.write_text(json.dumps(out, separators=(',', ':')))
    print(f'{n} dots; land shares {out["land"]}; red by year solved {out["relief"]}')


if __name__ == '__main__':
    main()
