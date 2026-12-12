"""
Visual 5, the shortage: the Netherlands against the rest of the EU, two ways, for the right page.

  burden   Private renters (tenants at market price) spending over 40% of their disposable
           income on housing, % (Eurostat ilc_lvho07c, tenure RENT_MKT), 2010 onward: every member
           reports from 2010. The Dutch figure jumps in 2021 with no break flagged.
  income   House prices against disposable income per head, 2015 = 100 (OECD analytical house
           price database, HPI_YDH), 2010 onward. Cyprus and Malta are not in it; the reference
           line is the euro area, as the OECD has no EU aggregate.

Raw files: data/raw/eurostat-ilc_lvho07c.json (scripts/data/fetch.mjs) and
data/raw/oecd-house-prices-ydh.csv, from
https://sdmx.oecd.org/public/rest/data/OECD.ECO.MPD,DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES,1.0/.A.HPI_YDH..?startPeriod=2005
with Accept: application/vnd.sdmx.data+csv.

  python3 scripts/data/v5-europe.py  ->  public/data/v5-europe.json
"""

import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'public/data/v5-europe.json'
FIRST = 2010

EU27 = 'AT BE BG CY CZ DE DK EE EL ES FI FR HR HU IE IT LT LU LV MT NL PL PT RO SE SI SK'.split()
NAMES = {
    'AT': 'Austria', 'BE': 'Belgium', 'BG': 'Bulgaria', 'CY': 'Cyprus', 'CZ': 'Czechia', 'DE': 'Germany',
    'DK': 'Denmark', 'EE': 'Estonia', 'EL': 'Greece', 'ES': 'Spain', 'FI': 'Finland', 'FR': 'France',
    'HR': 'Croatia', 'HU': 'Hungary', 'IE': 'Ireland', 'IT': 'Italy', 'LT': 'Lithuania', 'LU': 'Luxembourg',
    'LV': 'Latvia', 'MT': 'Malta', 'NL': 'Netherlands', 'PL': 'Poland', 'PT': 'Portugal', 'RO': 'Romania',
    'SE': 'Sweden', 'SI': 'Slovenia', 'SK': 'Slovakia',
}
ISO3 = {
    'AUT': 'AT', 'BEL': 'BE', 'BGR': 'BG', 'CYP': 'CY', 'CZE': 'CZ', 'DEU': 'DE', 'DNK': 'DK', 'EST': 'EE',
    'GRC': 'EL', 'ESP': 'ES', 'FIN': 'FI', 'FRA': 'FR', 'HRV': 'HR', 'HUN': 'HU', 'IRL': 'IE', 'ITA': 'IT',
    'LTU': 'LT', 'LUX': 'LU', 'LVA': 'LV', 'MLT': 'MT', 'NLD': 'NL', 'POL': 'PL', 'PRT': 'PT', 'ROU': 'RO',
    'SWE': 'SE', 'SVN': 'SI', 'SVK': 'SK',
}


def burden():
    raw = json.loads((ROOT / 'data/raw/eurostat-ilc_lvho07c.json').read_text())
    ids, size = raw['id'], raw['size']
    stride = [1] * len(size)
    for i in range(len(size) - 2, -1, -1):
        stride[i] = stride[i + 1] * size[i + 1]
    idx = lambda dim, key: raw['dimension'][dim]['category']['index'].get(key)
    years = sorted(int(t) for t in raw['dimension']['time']['category']['index'] if int(t) >= FIRST)

    def value(geo, year):
        i = idx('tenure', 'RENT_MKT') * stride[ids.index('tenure')] + idx('geo', geo) * stride[ids.index('geo')] + idx('time', str(year)) * stride[ids.index('time')]
        v = raw['value'].get(str(i))
        return None if v is None else round(float(v), 1)

    series = [{'geo': g, 'name': NAMES[g], 'values': [value(g, y) for y in years]} for g in EU27 if idx('geo', g) is not None]
    series.append({'geo': 'EU', 'name': 'EU', 'values': [value('EU27_2020', y) for y in years]})
    return {'source': 'Eurostat, ilc_lvho07c (tenure RENT_MKT)', 'updated': raw.get('updated'), 'years': years, 'series': series}


def income():
    rows = list(csv.DictReader((ROOT / 'data/raw/oecd-house-prices-ydh.csv').open()))
    years = sorted({int(r['TIME_PERIOD']) for r in rows if int(r['TIME_PERIOD']) >= FIRST})
    by = {(r['REF_AREA'], int(r['TIME_PERIOD'])): round(float(r['OBS_VALUE']), 1) for r in rows if r['OBS_VALUE']}
    series = []
    for iso3, g in ISO3.items():
        vals = [by.get((iso3, y)) for y in years]
        if any(v is not None for v in vals):
            series.append({'geo': g, 'name': NAMES[g], 'values': vals})
    series.append({'geo': 'EU', 'name': 'Euro area', 'values': [by.get(('EA', y)) for y in years]})
    return {'source': 'OECD, analytical house price database, HPI_YDH (2015 = 100)', 'years': years, 'series': series}


def rank(block, geo='NL'):
    last = len(block['years']) - 1
    vals = sorted((s['values'][last], s['geo']) for s in block['series'] if s['geo'] != 'EU' and s['values'][last] is not None)[::-1]
    return [i + 1 for i, (_, g) in enumerate(vals) if g == geo][0], len(vals), vals[:4]


def main():
    out = {'burden': burden(), 'income': income()}
    OUT.write_text(json.dumps(out, separators=(',', ':')) + '\n')
    for k, b in out.items():
        print(k, b['years'][0], b['years'][-1], len(b['series']), 'NL rank', rank(b))
        nl = next(s for s in b['series'] if s['geo'] == 'NL')
        eu = next(s for s in b['series'] if s['geo'] == 'EU')
        print('  NL', nl['values'])
        print('  EU', eu['values'])


if __name__ == '__main__':
    main()
