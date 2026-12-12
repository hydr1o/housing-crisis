"""
Visual 5, the shortage: cuts the Vivarium (2019) street into modules that tile without end.

The still (data/images/vivarium.jpg, 1600 x 653) is a top-down street of identical houses in
four horizontal bands, each repeating at its own spacing, the rows nearer the camera wider:

  a  the far row: front gardens and doors          y   0-152   every 162 px
  s  the street: asphalt, lamps, trees, shadows    y 152-233   every ~345 px (lamps)
  b  the middle row: roofs, back walls, gardens    y 233-460   every 187 px   (HELP is here)
  c  the fence and the near row of roofs           y 460-653   every 212 px

Each band is cut to one module, its left edge where it best meets its right; repeated, the
modules make a street as long as the page wants. Band b also gets a second module, the one with
HELP on the roof, cut at the same phase so it can drop in anywhere. The car is left out.

  python3 scripts/images/vivarium.py   ->  public/images/vivarium/{a,s,b,c,help,chalk}.png + modules.json
"""

import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/images/vivarium.jpg'
OUT = ROOT / 'public/images/vivarium'

# band: (top, bottom, period, leftmost x its module may start at)
BANDS = {
    'a': (0, 152, 162, 1000),
    's': (152, 233, 345, 890),  # right of the car and its shadow
    'b': (233, 460, 187, 850),  # the house right of HELP; HELP is one module left
    'c': (460, 653, 212, 900),
}


# the rows of band b the HELP roof's letters lie in
ROOF = (270, 330)


def seam_cost(band: np.ndarray, x: int, p: int) -> float:
    """How badly column x meets column x + p (with a column either side)."""
    a = band[:, x - 1 : x + 2]
    b = band[:, x + p - 1 : x + p + 2]
    return float(np.abs(a - b).mean())


def offset(px: np.ndarray, xa: int, xb: int, y0: int, y1: int, w: int) -> float:
    """How far down the strip at xb sits from the one at xa, to a fraction of a pixel."""
    grey = px.mean(2)
    m = 14
    ref = grey[y0 + m : y1 - m, xa + 8 : xa + w - 8]
    cost = [np.abs(grey[y0 + m + dy : y1 - m + dy, xb + 8 : xb + w - 8] - ref).mean() for dy in range(-m, m + 1)]
    i = int(np.argmin(cost))
    if 0 < i < len(cost) - 1:  # a parabola through the best three
        a, b, c = cost[i - 1 : i + 2]
        return i - m + 0.5 * (a - c) / (a - 2 * b + c)
    return float(i - m)


def sample(px: np.ndarray, x0: int, y0: int, y1: int, p: int, start: float, slope: float) -> np.ndarray:
    """Columns x0 … x0+p, column x read from y + start + slope·x (linear between rows)."""
    out = np.empty((y1 - y0, p, 3))
    ys = np.arange(y0, y1)
    for x in range(p):
        y = np.clip(ys + start + slope * x, 0, px.shape[0] - 1.001)
        i = np.floor(y).astype(int)
        f = (y - i)[:, None]
        out[:, x] = px[i, x0 + x] * (1 - f) + px[i + 1, x0 + x] * f
    return out


def level(px: np.ndarray, x0: int, y0: int, y1: int, p: int, start: float, slope: float) -> Image.Image:
    """
    The module from x0, straightened and evened. The street isn't quite level in the still (its
    rows climb to the right), so each column is read along the tilt; and the light is uneven, so
    each row is tilted by a ramp that makes its last column run on into its first, as the next
    column in the photo does.
    """
    tile = sample(px, x0, y0, y1, p, start, slope)
    after = sample(px, x0 + p, y0, y1, 3, start + slope * p, slope).mean(1)
    d = after - tile[:, :3].mean(1)  # rows x RGB
    # smoothed down the band, so one bright pixel doesn't streak its row
    k = np.exp(-0.5 * (np.arange(-8, 9) / 3.0) ** 2)
    k /= k.sum()
    d = np.stack([np.convolve(np.pad(d[:, c], 8, mode='edge'), k, mode='valid') for c in range(3)], 1)
    tile -= d[:, None, :] * (np.arange(p) / p)[None, :, None]
    return Image.fromarray(np.clip(tile, 0, 255).astype(np.uint8))


def main():
    im = Image.open(SRC).convert('RGB')
    px = np.asarray(im).astype(float)
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {'source': 'Vivarium (2019), dir. Lorcan Finnegan', 'bands': {}}
    for name, (y0, y1, p, lo) in BANDS.items():
        band = px[y0:y1]
        xs = range(lo, min(lo + p, px.shape[1] - p - 2))
        x0 = min(xs, key=lambda x: seam_cost(band, x, p))
        # the next house along sits this far lower: read the module along that slope
        slope = offset(px, x0, x0 + p, y0, y1, p) / p
        level(px, x0, y0, y1, p, 0, slope).save(OUT / f'{name}.png')
        meta['bands'][name] = {'y': y0, 'h': y1 - y0, 'w': p, 'x0': x0, 'slope': round(slope, 4), 'cost': round(seam_cost(band, x0, p), 1)}
        if name == 'b':
            # HELP: only the chalk, lifted off its roof one house to the left and laid on the
            # module's own roof, so it matches its neighbours and can go on any house
            clean = np.asarray(Image.open(OUT / 'b.png')).astype(float)
            xh = x0 - p
            dy = offset(px, x0, xh, y0, y1, p)
            hs = offset(px, xh, x0, y0, y1, p) / p
            roof = sample(px, xh, y0, y1, p, dy, hs)
            lum = lambda a: a @ np.array([0.3, 0.59, 0.11])
            chalk = np.clip((lum(roof) - lum(clean) - 30) / 45, 0, 1)
            chalk[: ROOF[0] - y0] = 0
            chalk[ROOF[1] - y0 :] = 0
            chalk = chalk[:, :, None]
            help_ = clean * (1 - chalk) + roof * chalk
            Image.fromarray(np.clip(help_, 0, 255).astype(np.uint8)).save(OUT / 'help.png')
            # the chalk alone, white on transparent, to write on any roof
            rgba = np.dstack([roof, chalk * 255])
            Image.fromarray(np.clip(rgba, 0, 255).astype(np.uint8), 'RGBA').save(OUT / 'chalk.png')
            meta['bands'][name] |= {'help': xh, 'helpDy': round(dy, 2), 'roof': ROOF}
    (OUT / 'modules.json').write_text(json.dumps(meta, indent=2) + '\n')
    print(json.dumps(meta, indent=2))


if __name__ == '__main__':
    main()
