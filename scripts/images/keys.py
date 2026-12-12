"""Keys and the keyhole for the chapter 2 opening (Demand), cut out of their product photos.

Most sources already carry an alpha channel. The ones shot on white (`_removebg` in the name, and
the escutcheon) are cut by distance from the backdrop: the backdrop colour is the median of the
image's border, and only backdrop that is connected to the border is taken away, so white
highlights inside polished metal stay. The matte is soft between LO and HI levels of distance, and
edge pixels are unmixed (the backdrop taken out of them) so no white fringe shows on the paper.

Single keys are then straightened: the principal axis of the matte is turned upright, bow up, so
the layout only has to place and turn them by right angles. Rings keep their own pose.

    python3 scripts/images/keys.py   # data/images/keys/* -> public/images/keys/*.webp (RGBA)
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/images/keys'
OUT = ROOT / 'public/images/keys'

LO, HI = 7, 30  # backdrop distance, in levels: transparent below LO, opaque above HI
MAX_SIDE = 1100
VOID_REACH = 41  # how far from the keyhole's opening its shadowed wall reaches, in source pixels
HOLE = 9  # an enclosed patch must be at least this many source pixels across to count as a hole  # the spread shows a key at most about 520 units long; this keeps 2x zoom sharp

# source, name, cut from white?, straighten?, extra turn in degrees (counter-clockwise, after
# straightening), crop box (l, t, r, b) in source pixels or None
KEYS = [
    ('keys1.avif', 'ring-flat', False, False, 0, None),
    ('keys2.png', 'cylinder-mauer', False, True, 0, None),
    ('keys3.png', 'ring-three', False, False, 40, None),  # ring up, keys hanging like the other rings
    ('keys5.webp', 'best-brass', False, True, 0, None),
    ('keys6_antique.png', 'clover-bronze', False, True, 0, None),
    ('keys7_antique_removebg.webp', 'verdigris-scroll', True, True, 0, None),
    ('keys8.webp', 'oval-rust', False, True, 0, None),
    ('keys9_removebg.jpg', 'ring-rust', True, False, 0, None),
    ('keys10.png', 'ring-mixed', False, False, 0, None),
    ('keys11_removebg.jpeg', 'brass-oval', True, True, 0, None),
    ('keys11_removebg.webp', 'filigree-silver', True, True, 0, None),
    ('keys12_removebg.jpg', 'clover-gold', True, True, 0, None),
    ('keys13_removebg.jpg', 'gilt-fleur', True, True, 0, None),
    ('keys14.png', 'era-lever', False, True, 0, None),
    ('keys14_removebg.jpg', 'gold-pendant', True, True, 0, None),
    ('keys15_removebg.webp', 'caveo-blue', True, True, 0, None),
    # the escutcheon: the seller's watermark sits in the bottom-right corner, well clear of it
    ('lock_removebg.jpg', 'keyhole', True, False, 0, (300, 150, 1200, 1400)),
]


def cut_white(rgb: np.ndarray) -> np.ndarray:
    """Alpha for an RGB photo on a pale backdrop: soft, and only where connected to the border."""
    h, w, _ = rgb.shape
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    base = np.median(border, 0)
    d = np.abs(rgb - base).max(2)
    near = d < HI
    # flood the near-backdrop region from a 1 px frame around the image
    m = np.zeros((h + 2, w + 2), np.uint8)
    m[1:-1, 1:-1] = near * 255
    m[0, :] = m[-1, :] = m[:, 0] = m[:, -1] = 255
    img = Image.fromarray(m).copy()  # floodfill leaves a fromarray image untouched
    ImageDraw.floodfill(img, (0, 0), 128, thresh=0)
    outside = (np.asarray(img)[1:-1, 1:-1] == 128)
    # enclosed backdrop: the eye of a bow, the inside of a ring, the keyhole. A highlight on metal
    # is a thin streak; a hole is a broad patch of nearly the backdrop itself. So only patches
    # that are very close to the backdrop and survive an erosion seed the hole, which then grows
    # back over the near-backdrop pixels around it.
    inside = near & ~outside
    seed = inside & (d < LO + 4)
    seed = np.asarray(Image.fromarray(seed.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(HOLE)), bool)
    grown = seed
    for _ in range(400):
        nxt = np.asarray(Image.fromarray(grown.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3)), bool) & inside
        if (nxt == grown).all():
            break
        grown = nxt
    outside |= grown
    t = np.clip((d - LO) / (HI - LO), 0, 1)
    soft = t * t * (3 - 2 * t)
    alpha = np.where(outside, soft, 1.0)
    # lone specks of backdrop noise: an opening then a closing on the solid part
    solid = Image.fromarray((alpha > 0.5).astype(np.uint8) * 255)
    opened = solid.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    keep = np.asarray(opened.filter(ImageFilter.MaxFilter(5)), np.float32) / 255
    alpha *= keep
    # unmix the backdrop out of the soft edge
    a = np.clip(alpha, 1e-3, 1)[..., None]
    rgb = np.clip((rgb - (1 - a) * base) / a, 0, 255)
    return rgb, alpha


def straighten(img: Image.Image) -> Image.Image:
    """Turns the key's long axis upright, bow (the wider end) up."""
    a = np.asarray(img)[..., 3].astype(np.float32) / 255
    ys, xs = np.nonzero(a > 0.5)
    pts = np.stack([xs, ys], 1).astype(np.float64)
    c = pts.mean(0)
    cov = np.cov((pts - c).T)
    vals, vecs = np.linalg.eigh(cov)
    vx, vy = vecs[:, 1]  # the long axis
    angle = np.degrees(np.arctan2(vy, vx))  # image y is down
    # rotate so the axis is vertical: PIL turns counter-clockwise on screen
    turned = img.rotate(angle - 90 if angle > 0 else angle + 90, resample=Image.BICUBIC, expand=True)
    turned = turned.crop(turned.getbbox())
    # bow up: the wider of the two end quarters is the bow
    a = np.asarray(turned)[..., 3] > 127
    q = max(1, a.shape[0] // 4)
    if a[-q:].any(0).sum() > a[:q].any(0).sum():
        turned = turned.rotate(180, expand=True)
    return turned


def clear_void(rgb: np.ndarray, alpha: np.ndarray) -> np.ndarray:
    """The keyhole's opening shows the backdrop in the plate's shadow: a neutral grey crescent
    along its walls, too dark to read as backdrop. Seen through a real keyhole it would be dark,
    so near the opening every neutral, pale pixel goes too. The bronze rim is yellow, so it stays."""
    h, w = alpha.shape
    hole = Image.fromarray(((alpha < 0.5) * 255).astype(np.uint8)).copy()
    ImageDraw.floodfill(hole, (w // 2, int(h * 0.62)), 128, thresh=0)
    void = np.asarray(hole) == 128
    near = np.asarray(Image.fromarray(void.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(VOID_REACH)), bool)
    sat = rgb.max(2) - rgb.min(2)
    lum = rgb.mean(2)
    t = np.clip((lum - 120) / 40, 0, 1) * np.clip((26 - sat) / 10, 0, 1)
    return np.where(near, alpha * (1 - t), alpha)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for src, name, white, upright, turn, crop in KEYS:
        im = Image.open(SRC / src)
        if crop:
            im = im.crop(crop)
        if white:
            rgb = np.asarray(im.convert('RGB')).astype(np.float32)
            rgb, alpha = cut_white(rgb)
            if name == 'keyhole':
                alpha = clear_void(rgb, alpha)
            arr = np.dstack([rgb, alpha * 255]).round().astype(np.uint8)
            im = Image.fromarray(arr, 'RGBA')
        else:
            im = im.convert('RGBA')
        im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())
        if upright:
            im = straighten(im)
        if turn:
            im = im.rotate(turn, resample=Image.BICUBIC, expand=True)
            im = im.crop(im.getbbox())
        if max(im.size) > MAX_SIDE:
            k = MAX_SIDE / max(im.size)
            im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        im.save(OUT / f'{name}.webp', quality=92, method=6)
        print(f'{name:18s} {im.width:4d} x {im.height:4d}')


if __name__ == '__main__':
    main()
