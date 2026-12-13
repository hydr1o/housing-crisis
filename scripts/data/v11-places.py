"""
Visual 11: the comparison tags. Land area and people for the municipalities the map labels, with an
RD point to pin each to (the municipality's largest polygon's representative point).

  ~/.venvs/magazine-v11/bin/python scripts/data/v11-places.py

From data/raw: CBS 86165NED (Kerncijfers wijken en buurten; people 1 Jan, land area) and PDOK's
generalised municipalities 2025. Writes public/v11/places.json.
"""
import json
from pathlib import Path

from pyproj import Transformer
from shapely.geometry import shape

ROOT = Path(__file__).resolve().parents[2]
NAMES = {
    'GM0363': 'Amsterdam', 'GM0599': 'Rotterdam', 'GM0518': 'The Hague', 'GM0344': 'Utrecht', 'GM0772': 'Eindhoven',
    'GM0014': 'Groningen', 'GM0034': 'Almere', 'GM0995': 'Lelystad', 'GM0080': 'Leeuwarden', 'GM0106': 'Assen',
    'GM0114': 'Emmen', 'GM0193': 'Zwolle', 'GM0687': 'Middelburg', 'GM0718': 'Vlissingen', 'GM0664': 'Goes',
    'GM0917': 'Heerlen', 'GM0935': 'Maastricht', 'GM0268': 'Nijmegen', 'GM0202': 'Arnhem', 'GM0153': 'Enschede',
    'GM0855': 'Tilburg', 'GM0758': 'Breda', 'GM0392': 'Haarlem', 'GM0546': 'Leiden', 'GM0362': 'Amstelveen',
    'GM0118': 'Hoogeveen', 'GM0405': 'Hoorn', 'GM0388': 'Enkhuizen', 'GM0385': 'Edam-Volendam', 'GM0307': 'Amersfoort',
}


def main():
    keys = {r['WijkenEnBuurten'].strip(): r for r in json.loads((ROOT / 'data/raw/cbs-86165NED-area-gm.json').read_text())}
    gem = json.loads((ROOT / 'data/raw/pdok-gemeente-2025.json').read_text())
    crs = (gem.get('crs') or {}).get('properties', {}).get('name', '')
    to_rd = None if '28992' in crs else Transformer.from_crs(4326, 28992, always_xy=True)
    out = []
    for f in gem['features']:
        code = f['properties']['statcode']
        if code not in NAMES or code not in keys:
            continue
        g = shape(f['geometry'])
        if g.geom_type == 'MultiPolygon':
            g = max(g.geoms, key=lambda p: p.area)
        p = g.representative_point()
        x, y = (p.x, p.y) if to_rd is None else to_rd.transform(p.x, p.y)
        row = keys[code]
        out.append({'code': code, 'name': NAMES[code], 'x': round(x), 'y': round(y), 'people': row['AantalInwoners_5'], 'km2': round(row['OppervlakteLand_116'] / 100, 1)})
    out.sort(key=lambda r: -r['people'])
    missing = set(NAMES) - {r['code'] for r in out}
    dest = ROOT / 'public/v11/places.json'
    dest.write_text(json.dumps({'source': 'CBS 86165NED (1 Jan 2025), PDOK gemeenten 2025', 'places': out}, indent=0))
    print(len(out), 'places; missing', missing)
    for r in out[:6]:
        print(r)


if __name__ == '__main__':
    main()
