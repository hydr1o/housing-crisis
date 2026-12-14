"""
Packs visual 11's map tiles (public/v11/**/*.webp, 1.1 GB, not in git) for the published site.

The tiles go into stored (uncompressed) zip parts of at most PART bytes each, plus a manifest, in
an output folder. Pushed to the repository's `map-data` branch, they are served with CORS by
raw.githubusercontent.com, so the page's "Download the map" button can fetch them, unpack them in
the browser and keep them (src/housing/mapPack.ts, public/map-sw.js).

    python3 scripts/data/v11-pack.py OUT_DIR

Stored, not deflated: the tiles are WebP already, and a stored entry can be cut straight out of the
downloaded part without a decompressor.
"""

import json
import os
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'public' / 'v11'
# under GitHub's 50 MB warning and far under its 100 MB limit per file
PART = 45 * 1024 * 1024


def tiles():
    for dirpath, dirnames, filenames in os.walk(SRC):
        dirnames[:] = sorted(d for d in dirnames if not d.startswith('._'))
        for name in sorted(filenames):
            # macOS writes ._ shadow files on external drives: not tiles
            if name.endswith('.webp') and not name.startswith('._'):
                yield Path(dirpath) / name


def main(out: Path):
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob('part-*.zip'):
        old.unlink()
    parts = []
    current = None
    size = 0
    count = 0
    total = 0

    def close():
        nonlocal current
        if current is not None:
            current[0].close()
            path = current[1]
            parts.append({'name': path.name, 'bytes': path.stat().st_size, 'files': current[2]})
            current = None

    for f in tiles():
        n = f.stat().st_size
        if current is None or size + n > PART:
            close()
            path = out / f'part-{len(parts) + 1:02d}.zip'
            current = [zipfile.ZipFile(path, 'w', compression=zipfile.ZIP_STORED), path, 0]
            size = 0
        # paths inside the zip as the site serves them, under v11/
        current[0].write(f, 'v11/' + f.relative_to(SRC).as_posix())
        current[2] += 1
        size += n + 100
        count += 1
        total += n
    close()
    manifest = {'version': 1, 'files': count, 'bytes': sum(p['bytes'] for p in parts), 'parts': parts}
    (out / 'manifest.json').write_text(json.dumps(manifest, indent=1))
    print(f'{count} tiles, {total / 1e9:.2f} GB, in {len(parts)} parts -> {out}')


if __name__ == '__main__':
    main(Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'map-data')
