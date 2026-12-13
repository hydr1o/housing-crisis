"""THE WAVE, flat: municipalities from above, coloured by how fast the average sale price rose.

Reads public/data/wave.json (v8-wave.py: prices, CBS index) and public/data/nl-map-2025.json
(outlines, CBS/PDOK, generalised; neighbours share their border points exactly). Writes
public/data/wave-map.json:

  m        each municipality: its outline as given, its average sale prices (CBS 83625), and its
           neighbours for the aggregated view: the municipalities whose centres lie within 15 km,
           each with a Gaussian weight (sigma 6 km; itself 1). The page takes the weighted median.
           The islands with few sales are nobody's neighbour.
  borders  province borders and the country's edge, traced from the municipalities' shared edges
           so they follow the same line as the municipal outlines.
  prov     for each province the CBS price index: its yearly rise and rank among the 12, and its
           rise since 2013 and rank by that.
  nl       the CBS index for the whole country, yearly rise.
"""
import json, math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

w = json.loads((ROOT / 'public/data/wave.json').read_text())
geo = json.loads((ROOT / 'public/data/nl-map-2025.json').read_text())
YEARS = w['years']
FEW = {'GM0088', 'GM0093', 'GM0096', 'GM0060', 'GM0277'}


ms = w['m']
idx = {m['id']: i for i, m in enumerate(ms)}
rings = {g['id']: g['rings'] for g in geo['municipalities']}
SIG, CUT = 6000.0, 15000.0
out_m = []
for m in ms:
    nb = []
    if m['id'] not in FEW:
        for o in ms:
            if o['id'] in FEW:
                continue
            d = math.hypot(o['cx'] - m['cx'], o['cy'] - m['cy'])
            if d < CUT:
                nb.append([idx[o['id']], round(math.exp(-d * d / (2 * SIG * SIG)), 3)])
    out_m.append({'id': m['id'], 'name': m['name'], 'prov': m['prov'], 'cx': m['cx'], 'cy': m['cy'], 'few': m['id'] in FEW,
                  'price': m['price'], 'nb': nb, 'rings': rings[m['id']]})

# borders: every edge belongs to one municipality (the coast, the frontier) or two; it is a
# province border where the two lie in different provinces
owners = {}
provOf = {m['id']: m['prov'] for m in ms}
for m in ms:
    for r in rings[m['id']]:
        pts = list(zip(r[0::2], r[1::2]))
        if pts[0] != pts[-1]:
            pts.append(pts[0])
        for a_, b_ in zip(pts, pts[1:]):
            if a_ != b_:
                owners.setdefault(tuple(sorted((a_, b_))), []).append(m['id'])


def chains(segs):
    adj = {}
    for a_, b_ in segs:
        adj.setdefault(a_, []).append(b_)
        adj.setdefault(b_, []).append(a_)
    used = set()
    out = []
    # start at ends and junctions first, then whatever loops remain
    starts = [p for p, n in adj.items() if len(n) != 2] + list(adj)
    for s0 in starts:
        for nxt in adj[s0]:
            e = tuple(sorted((s0, nxt)))
            if e in used:
                continue
            line = [s0, nxt]
            used.add(e)
            cur, prev = nxt, s0
            while len(adj[cur]) == 2:
                n2 = adj[cur][0] if adj[cur][1] == prev else adj[cur][1]
                e2 = tuple(sorted((cur, n2)))
                if e2 in used:
                    break
                used.add(e2)
                line.append(n2)
                prev, cur = cur, n2
            out.append([c for p in line for c in p])
    return out


provEdges = [e for e, o in owners.items() if len(o) >= 2 and len({provOf[x] for x in o}) > 1]
edge = [e for e, o in owners.items() if len(o) == 1]
borders = {'prov': chains(provEdges), 'edge': chains(edge)}

prov = {}
for key, v in w['index'].items():
    if key.startswith('PV'):
        ys = v['years']
        prov[key] = {'name': v['name'], 'rise': [round(100 * (ys[str(y)] / ys[str(y - 1)] - 1), 2) if str(y - 1) in ys and str(y) in ys else None for y in YEARS]}
for i in range(len(YEARS)):
    vals = sorted(((p['rise'][i], k) for k, p in prov.items() if p['rise'][i] is not None), key=lambda t: -t[0])
    for n, (_, k) in enumerate(vals):
        prov[k].setdefault('rank', [None] * len(YEARS))[i] = n + 1
# rank by the rise since 2013, the low point after the crash: steadier than year by year
B = '2013'
for key, p in prov.items():
    ys = w['index'][key]['years']
    p['since'] = [round(100 * (ys[str(y)] / ys[B] - 1), 1) if y > 2013 and str(y) in ys else None for y in YEARS]
for i in range(len(YEARS)):
    vals = sorted(((p['since'][i], k) for k, p in prov.items() if p['since'][i] is not None), key=lambda t: -t[0])
    for n, (_, k) in enumerate(vals):
        prov[k].setdefault('sinceRank', [None] * len(YEARS))[i] = n + 1
nl = w['index']['NL01']['years']

out = {
    'years': YEARS,
    'nl': [round(100 * (nl[str(y)] / nl[str(y - 1)] - 1), 2) if str(y - 1) in nl else None for y in YEARS],
    'm': out_m,
    'borders': borders,
    'prov': prov,
}
(ROOT / 'public/data/wave-map.json').write_text(json.dumps(out, separators=(',', ':')))
print('written', (ROOT / 'public/data/wave-map.json').stat().st_size // 1024, 'KB;', len(borders['prov']), 'province border lines,', len(borders['edge']), 'edge lines')
for k in ('PV27', 'PV20', 'PV24', 'PV26', 'PV22'):
    p = prov[k]
    print(p['name'], [(YEARS[i], p['sinceRank'][i], p['since'][i]) for i in range(YEARS.index(2014), len(YEARS))])
