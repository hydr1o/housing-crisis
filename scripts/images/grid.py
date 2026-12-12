"""The grid block's left page: power pylons at dusk, cut to the page's square.

The photo is 2121 x 1414, wires and pylons on the right and open sky on the left. The page takes
the left square at full height (x 0-1414): the most sky the frame has, deep blue over the page's
top-left corner where the white title sits, the far pylons along its foot, and the first big pylon
standing near the spine. Kept at the source's 1414 px; the page draws it 1472 units wide.

    python3 scripts/images/grid.py   # data/images/grid.jpg -> public/images/grid-left.webp
"""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/images/grid.jpg'
OUT = ROOT / 'public/images/grid-left.webp'

im = Image.open(SRC).convert('RGB')
side = im.height
im.crop((0, 0, side, side)).save(OUT, 'WEBP', quality=90, method=6)
print(OUT, side)
