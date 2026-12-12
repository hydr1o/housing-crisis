"""Map layers for visual 3 (the nitrogen block): nitrogen in the Natura 2000 areas, the deposition
field, the homes in the pipeline and the provinces' own count of homes near overloaded nature.
Everything in the national grid (EPSG:28992, metres), like natura2000.py and nl-map.py.

Writes public/data/v3-map.json:
    areas:     [{nr, name, deposition, sensitiveHa, overShare, classes}]  per Natura 2000 area, joined
               to public/data/natura2000.json by nr. RIVM Monitor Stikstofdepositie 2026 (year 2024).
               deposition  mean over the area's mapped, relevant nitrogen-sensitive habitat, mol/ha/yr
               sensitiveHa mapped relevant nitrogen-sensitive habitat (drawn area x cover), ha
               overShare   % of that habitat above its critical deposition value (KDW)
               classes     % per class, labels in areaClasses
    grid:      {year, weather, x0, y0, cell, cols, rows, values}  RIVM total N deposition, 1 x 1 km,
               x0/y0 the top-left corner, values row-major from the top, mol/ha/yr, null = no data
    pipeline:  {cell, extracted, total, permitOnly, started, cells: [[x, y, total, permitOnly, started]]}
               BAG residential units with status 'Verblijfsobject gevormd', counted per 500 m cell
               (x, y the cell's lower-left corner); permitOnly/started from the building's status
    provinces: [{name, homes, within1, within5, within25, remark}] + national, IPO 2025, Figure 4
    sources, notes

Downloads (once) to data/raw/ and records each in data/raw/MANIFEST.json. The BAG query is paged
from the PDOK WFS (sequential, 1000 per request, keyset on identificatie, about 300 requests) and kept
as a compact CSV, not as the raw pages.

Requires Python 3.10+, openpyxl and pypdf (no numpy, no shapely). Run with -I, since it reads
downloaded files:
    python3 -m venv venv && venv/bin/pip install openpyxl pypdf
    venv/bin/python -I scripts/data/nitrogen-layers.py
"""
import csv
import datetime
import hashlib
import io
import json
import re
import statistics
import time
import urllib.parse
import urllib.request
import zipfile
from collections import defaultdict
from pathlib import Path

import openpyxl
import pypdf

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'data/raw'
OUT = ROOT / 'public/data/v3-map.json'
N2K = ROOT / 'public/data/natura2000.json'
NLMAP = ROOT / 'public/data/nl-map-2025.json'
UA = {'User-Agent': 'magazine-visuals data build (python urllib)'}

RIVM_DIR = 'https://data.rivm.nl/data/stikstof/Stikstof%20Natuur/2026/'
RIVM_MONITOR_LICENCE = ('Public Domain Mark 1.0 (RIVM metadata record 15674553-55d5-41ed-ba52-fd8588e73099, '
                        "'Geen beperkingen', http://creativecommons.org/publicdomain/mark/1.0/deed.nl)")
RIVM_HIST_LICENCE = ('CC BY 4.0 (RIVM metadata record a1eeeb14-c54b-4a15-a3ab-009a9c5ddf50, '
                     "'Naamsvermelding verplicht, organisatienaam', http://creativecommons.org/licenses/by/4.0/deed.nl)")
BAG_LICENCE = 'CC0 1.0 (PDOK BAG WFS AccessConstraints, https://creativecommons.org/publicdomain/zero/1.0/deed.nl)'
IPO_LICENCE = '© Interprovinciaal Overleg (IPO), no open licence stated; figures quoted with attribution'

DEPOSITION = ('rivm-monitor-m2026-deposition', RIVM_DIR + 'RIVM-MIL_Depositieverdeling-gemiddeld_M2026_20261006.xlsx',
              'rivm-monitor-m2026-deposition.xlsx', RIVM_MONITOR_LICENCE)
EXCEEDANCE = ('rivm-monitor-m2026-exceedance', RIVM_DIR + 'RIVM-MIL_PercentageOverschrijdingGekarteerdOppervlak-M2026_20261006.xlsx',
              'rivm-monitor-m2026-exceedance.xlsx', RIVM_MONITOR_LICENCE)
HISTORIC = ('rivm-gdn-historic-ndep-asc', RIVM_DIR + 'RIVM-MIL_HistorischeReeksStikstofdepositie-ASCIIGrid_20261006.zip',
            'rivm-gdn-historic-ndep-asc.zip', RIVM_HIST_LICENCE)
IPO = ('ipo-randvoorwaarden-woningbouw-2025', 'https://www.ipo.nl/media/riop0jna/231328-nationaal-document-woningbouw-2025pdf.pdf',
       'ipo-randvoorwaarden-woningbouw-2025.pdf', IPO_LICENCE)
WFS = 'https://service.pdok.nl/lv/bag/wfs/v2_0'
BAG_KEY, BAG_FILE = 'pdok-bag-vbo-gevormd-wonen', 'pdok-bag-vbo-gevormd-wonen.csv'

GRID_YEAR = 2024
PIPE_CELL = 500


def now():
    return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='milliseconds').replace('+00:00', 'Z')


def record(key, entry):
    path = RAW / 'MANIFEST.json'
    manifest = json.loads(path.read_text())
    manifest[key] = entry
    path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + '\n')


def manifest(key):
    return json.loads((RAW / 'MANIFEST.json').read_text()).get(key, {})


def fetch(spec):
    key, url, name, licence = spec
    path = RAW / name
    if not path.exists():
        body = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=300).read()
        path.write_bytes(body)
        record(key, {'file': f'data/raw/{name}', 'source': url, 'retrieved': now(), 'bytes': len(body),
                     'sha256': hashlib.sha256(body).hexdigest(), 'licence': licence})
    return path


def source(spec, name):
    m = manifest(spec[0])
    return {'name': name, 'url': spec[1], 'licence': spec[3], 'retrieved': m.get('retrieved')}


# --- 1. areas: RIVM monitor, per Natura 2000 area ------------------------------------------------

AREA_CLASSES = [
    'no exceedance (more than 70 below the KDW)',
    'approaching (within 70 below the KDW)',
    'exceeded by up to 250',
    'exceeded by 250–500',
    'exceeded by 500–1,000',
    'exceeded by more than 1,000',
]


def area_class(seq, label):
    if seq == 1:
        return 0
    if seq == 2:
        return 1
    lo = float(label.split('-')[0])  # '250 - 300': excess above the KDW, mol/ha/yr
    return 2 if lo < 250 else 3 if lo < 500 else 4 if lo < 1000 else 5


def rows(path, sheet):
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    it = wb[sheet].iter_rows(values_only=True)
    head = next(it)
    return [dict(zip(head, r)) for r in it if r[0] is not None]


def areas():
    dep = {r['nummer']: (r['depositie'], r['gebied']) for r in rows(fetch(DEPOSITION), 'DepositieTotaal') if r['jaar'] == 2024}
    ha = defaultdict(lambda: [0.0] * len(AREA_CLASSES))
    names = {}
    for r in rows(fetch(EXCEEDANCE), 'data'):
        if r['relevant'] != 'ja' or r['jaar'] != 2024:
            continue
        ha[r['nummer']][area_class(r['overbelasting klasse volgnummer'], r['overbelasting klasse'])] += r['oppervlak (ha)']
        names[r['nummer']] = r['gebied']
    n2k = {a['nr']: a['name'] for a in json.loads(N2K.read_text())['areas']}
    out, unmatched = [], []
    for nr in sorted(set(dep) | set(ha)):
        if nr == 0:
            continue
        if nr not in n2k:
            unmatched.append(f'{nr} {names.get(nr) or dep[nr][1]}')
            continue
        h = ha.get(nr)
        total = sum(h) if h else 0
        out.append({
            'nr': nr,
            'name': n2k[nr],
            'deposition': round(dep[nr][0]) if nr in dep else None,
            'sensitiveHa': round(total) if h else None,
            'overShare': round(100 * sum(h[2:]) / total, 1) if total else None,
            'classes': [round(100 * v / total, 1) for v in h] if total else None,
        })
    national = dep.get(0, (None,))[0]
    without = [f"{nr} {name}" for nr, name in sorted(n2k.items()) if nr not in {a['nr'] for a in out}]
    return out, national, unmatched, without


# --- 2. grid: RIVM GDN historic series, total N deposition 1 x 1 km ------------------------------

def grid():
    with zipfile.ZipFile(fetch(HISTORIC)) as z:
        names = z.namelist()
        text = z.read(f'ndep_historisch_{GRID_YEAR}.asc').decode('ascii')
    years = sorted(int(m.group(1)) for n in names if (m := re.search(r'_(\d{4})\.asc$', n)))
    lines = text.split('\n')
    head = {}
    for line in lines[:6]:
        k, v = line.split()
        head[k.lower()] = float(v)
    ncols, nrows, cell = int(head['ncols']), int(head['nrows']), int(head['cellsize'])
    nodata = head['nodata_value']
    data = [[float(v) for v in line.split()] for line in lines[6:] if line.strip()]
    assert len(data) == nrows and all(len(r) == ncols for r in data)
    have = [(r, c) for r in range(nrows) for c in range(ncols) if data[r][c] != nodata and data[r][c] > 0]
    r0, r1 = min(r for r, _ in have), max(r for r, _ in have)
    c0, c1 = min(c for _, c in have), max(c for _, c in have)
    values = []
    for r in range(r0, r1 + 1):
        for c in range(c0, c1 + 1):
            v = data[r][c]
            values.append(round(v) if v != nodata and v > 0 else None)
    vals = sorted(v for v in values if v is not None)
    stats = {'min': vals[0], 'median': statistics.median(vals), 'p95': vals[int(0.95 * (len(vals) - 1))], 'max': vals[-1], 'cells': len(vals)}
    out = {
        'year': GRID_YEAR,
        'weather': 'actual meteorology of the year, calibrated to that year\'s measurements (RIVM historic series)',
        'x0': int(head['xllcorner']) + c0 * cell,
        'y0': int(head['yllcorner']) + (nrows - r0) * cell,
        'cell': cell,
        'cols': c1 - c0 + 1,
        'rows': r1 - r0 + 1,
        'values': values,
    }
    return out, stats, years


# --- 3. pipeline: BAG units formed but not yet in use ----------------------------------------------

def bag_filter(after):
    return ('<Filter xmlns="http://www.opengis.net/fes/2.0"><And>'
            '<PropertyIsEqualTo><ValueReference>status</ValueReference><Literal>Verblijfsobject gevormd</Literal></PropertyIsEqualTo>'
            '<PropertyIsLike wildCard="*" singleChar="." escapeChar="!"><ValueReference>gebruiksdoel</ValueReference><Literal>*woonfunctie*</Literal></PropertyIsLike>'
            f'<PropertyIsGreaterThan><ValueReference>identificatie</ValueReference><Literal>{after}</Literal></PropertyIsGreaterThan>'
            '</And></Filter>')


def bag_url(after, hits=False):
    q = {'service': 'WFS', 'version': '2.0.0', 'request': 'GetFeature', 'typeNames': 'bag:verblijfsobject',
         'filter': bag_filter(after)}
    if hits:
        q['resultType'] = 'hits'
    else:
        q.update({'count': '1000', 'sortBy': 'identificatie ASC', 'outputFormat': 'application/json',
                  'propertyName': 'identificatie,gebruiksdoel,pandstatus,geom'})
    return WFS + '?' + urllib.parse.urlencode(q)


def get(url, tries=5):
    for i in range(tries):
        try:
            return urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120).read()
        except Exception as e:  # noqa: BLE001 — transient network errors; back off and retry
            if i == tries - 1:
                raise
            print('  retry', i + 1, e)
            time.sleep(5 * (i + 1))


def point(g):
    if g['type'] == 'Point':
        return g['coordinates'][:2]
    ring = g['coordinates'][0] if g['type'] == 'Polygon' else g['coordinates'][0][0]
    return [sum(p[0] for p in ring) / len(ring), sum(p[1] for p in ring) / len(ring)]


def bag_download():
    path = RAW / BAG_FILE
    if path.exists():
        return path
    hits = int(re.search(rb'numberMatched="(\d+)"', get(bag_url('0', hits=True))).group(1))
    print('BAG: formed residential units matched', hits)
    if hits > 400_000:
        raise SystemExit(f'BAG query matches {hits} units, more than expected; stopping')
    started = now()
    seen, after, pages = {}, '0', 0
    while True:
        page = json.loads(get(bag_url(after)))
        feats = page['features']
        pages += 1
        for f in feats:
            p = f['properties']
            if p['identificatie'] in seen or not f.get('geometry'):
                continue
            x, y = point(f['geometry'])
            seen[p['identificatie']] = (round(x, 1), round(y, 1), p.get('pandstatus') or '', p.get('gebruiksdoel') or '')
        if pages % 25 == 0:
            print(f'  page {pages}, {len(seen)} units')
        if len(feats) < 1000:
            break
        after = feats[-1]['properties']['identificatie']
        time.sleep(0.3)
    buf = io.StringIO()
    w = csv.writer(buf, lineterminator='\n')
    w.writerow(['identificatie', 'x', 'y', 'pandstatus', 'gebruiksdoel'])
    for k in sorted(seen):
        w.writerow([k, *seen[k]])
    body = buf.getvalue().encode()
    path.write_bytes(body)
    record(BAG_KEY, {'file': f'data/raw/{BAG_FILE}', 'source': bag_url('0').replace('count=1000', 'count=1000 (keyset-paged on identificatie)'),
                     'retrieved': started, 'rows': len(seen), 'pages': pages, 'matched': hits, 'bytes': len(body),
                     'sha256': hashlib.sha256(body).hexdigest(), 'licence': BAG_LICENCE,
                     'note': 'compact CSV of the WFS pages (identificatie, x, y in EPSG:28992, pandstatus, gebruiksdoel)'})
    return path


def pipeline():
    path = bag_download()
    cells = defaultdict(lambda: [0, 0, 0])
    status = defaultdict(int)
    with path.open(newline='') as f:
        for r in csv.DictReader(f):
            x, y = float(r['x']), float(r['y'])
            c = cells[(int(x // PIPE_CELL) * PIPE_CELL, int(y // PIPE_CELL) * PIPE_CELL)]
            c[0] += 1
            c[1] += r['pandstatus'] == 'Bouwvergunning verleend'
            c[2] += r['pandstatus'] == 'Bouw gestart'
            status[r['pandstatus']] += 1
    out = sorted([x, y, *v] for (x, y), v in cells.items())
    m = manifest(BAG_KEY)
    return {
        'cell': PIPE_CELL,
        'extracted': m.get('retrieved'),
        'total': sum(c[2] for c in out),
        'permitOnly': sum(c[3] for c in out),
        'started': sum(c[4] for c in out),
        'cells': out,
    }, dict(status)


# --- 4. provinces: IPO national report, Figure 4 ---------------------------------------------------

def provinces():
    names = sorted({m['province'] for m in json.loads(NLMAP.read_text())['municipalities']})
    reader = pypdf.PdfReader(fetch(IPO))
    for i, page in enumerate(reader.pages):
        text = page.extract_text() or ''
        if 'Figuur 4' in text and 'Binnen 5 kilometer' in text:
            break
    else:
        raise SystemExit('IPO report: Figure 4 not found')
    out = []
    for name in names:
        m = re.search(rf'^{re.escape(name)}\s+([\d.]+)\s+(.+)$', text, re.M)
        if not m:
            continue
        homes, rest = int(m.group(1).replace('.', '')), m.group(2).strip()
        pct = re.fullmatch(r'(\d+)%\s+(\d+)%\s+(\d+)%', rest)
        row = {'name': name, 'homes': homes, 'within1': None, 'within5': None, 'within25': None, 'remark': None}
        if pct:
            row['within1'], row['within5'], row['within25'] = (int(v) for v in pct.groups())
        else:
            # Groningen and Zeeland give a range without a distance
            row['remark'] = rest.replace('Raakt', 'affects').replace(' tot ', ' to ').replace('van de woningbouw', 'of the homebuilding') + ' (no distance given)'
            row['remarkNl'] = rest
        out.append(row)
    national = {'within1': 10, 'within5': 50,
                'text': "≈10% of all planned homes within 1 km of overloaded nitrogen-sensitive Natura 2000, "
                        "'ruim 50%' (over 50%) within 5 km (p. 16); 'bijna alle grote woningbouwprojecten' within 25 km (p. 15)"}
    assert 'Zo’n 10%' in text or "Zo'n 10%" in text, 'national 10% statement not on the figure page'
    return out, national, i + 1


# --- build -----------------------------------------------------------------------------------------

def main():
    area_rows, national_dep, unmatched, without = areas()
    grid_out, grid_stats, years = grid()
    pipe, status = pipeline()
    prov, prov_nat, page = provinces()
    doc = {
        'areas': area_rows,
        'areaClasses': AREA_CLASSES,
        'areaNational': {'deposition': round(national_dep) if national_dep else None},
        'grid': grid_out,
        'pipeline': pipe,
        'provinces': prov,
        'provincesNational': prov_nat,
        'provincesPage': page,
        'sources': [
            source(DEPOSITION, 'RIVM, Monitor Stikstofdepositie in Natura 2000-gebieden 2026: mean deposition per area (2024)'),
            source(EXCEEDANCE, 'RIVM, Monitor Stikstofdepositie 2026: exceedance of the KDW per mapped habitat type (2024)'),
            source(HISTORIC, f'RIVM, Historische reeks stikstofdepositie (GDN), 1 x 1 km ASCII grid, {GRID_YEAR}'),
            {'name': 'Kadaster, Basisregistratie Adressen en Gebouwen (BAG) via PDOK WFS, verblijfsobject',
             'url': WFS, 'licence': BAG_LICENCE, 'retrieved': manifest(BAG_KEY).get('retrieved')},
            source(IPO, f'IPO, Nationaal rapport randvoorwaarden woningbouw 2025 (October 2025), Figure 4, p. {page}'),
            {'name': 'Natura 2000 areas (join key nr), RVO via PDOK', 'url': 'public/data/natura2000.json',
             'licence': 'see data/raw/MANIFEST.json pdok-natura2000', 'retrieved': manifest('pdok-natura2000').get('retrieved')},
        ],
        'notes': [
            'Areas: RIVM Monitor 2026, deposition year 2024 (the monitor reference year, modelled with long-term average weather and calibrated to recent measurements); deposition is the mean over mapped relevant nitrogen-sensitive habitat, not over the whole area.',
            f'Areas: {len(area_rows)} of the {len(area_rows) + len(without)} areas in natura2000.json have monitor figures; the others have no nitrogen-sensitive habitat relevant for permitting.',
            "Areas: habitat counted only where RIVM marks it 'relevant' for permitting; ha = drawn area x cover. 'Approaching' is RIVM's 'naderende overbelasting', within 70 mol/ha/yr below the KDW. Exceedance classes are the excess above each habitat's own KDW.",
            f'Grid: {GRID_YEAR} with the actual weather of that year, so it differs from the monitor\'s average-weather 2024 means; the series also has {years[-1]}.',
            'Grid: values rounded to whole mol/ha/yr; null where RIVM gives no value (sea, outside NL).',
            "Pipeline: BAG units with status 'Verblijfsobject gevormd' and a residential use (gebruiksdoel contains woonfunctie, so mixed-use units count). total also holds units in buildings already in use or being altered (conversions and splits, stale records); permitOnly = building 'Bouwvergunning verleend', started = 'Bouw gestart'.",
            'Pipeline: BAG status lags reality; some formed units are years old and may never be built.',
            "Provinces: Groningen and Zeeland give no figure per distance ('raakt 30% tot 50%', 'raakt 30%'). homes = the province's Woondeal programme as printed in Figure 4 (Fryslân 20,406 there, 22,406 in the report's later table).",
        ],
    }
    OUT.write_text(json.dumps(doc, separators=(',', ':'), ensure_ascii=False))
    check = json.loads(OUT.read_text())
    print(OUT.relative_to(ROOT), f'{OUT.stat().st_size // 1024} KB')
    print('areas', len(check['areas']), 'national mean', doc['areaNational'], 'unmatched in natura2000.json:', unmatched)
    print('  N2K areas without monitor data:', len(without), without)
    d = [a['deposition'] for a in area_rows if a['deposition']]
    o = [a['overShare'] for a in area_rows if a['overShare'] is not None]
    print('  deposition', min(d), statistics.median(d), max(d), ' overShare', min(o), statistics.median(o), max(o),
          ' >0:', sum(v > 0 for v in o), ' >50:', sum(v > 50 for v in o))
    print('grid', {k: grid_out[k] for k in ('year', 'x0', 'y0', 'cols', 'rows')}, grid_stats, 'years', years[0], '-', years[-1])
    print('pipeline', {k: pipe[k] for k in ('extracted', 'total', 'permitOnly', 'started')}, 'cells', len(pipe['cells']), status)
    print('provinces p.', page, prov, prov_nat)


if __name__ == '__main__':
    main()
