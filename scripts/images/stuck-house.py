"""
Visual 5, the stuck-at-home grid: the house each young adult is stuck in.

From data/images/stuck-house-src.png (a suburban house photographed from the air, background
already removed; three houses on one sheet) this takes the back of the house with the pool and:

  1. cuts away the patio, the fence and the pool, down to the house's own foundation;
  2. paints the blue siding the green of the Vivarium houses, keeping its shading (the HELP
     house red, so the one in four stands out);
  3. takes out the two vent pipes on the roof, with the roof's own texture beside them;
  4. writes HELP on the roof: the chalk lifted from the Vivarium still (public/images/vivarium/
     chalk.png, from vivarium.py), laid onto the roof's plane with a perspective warp.

It writes a small plain house and a small HELP house, the same size, for the grid:

  python3 scripts/images/stuck-house.py  ->  public/images/vivarium/stuck-house.webp, stuck-house-help.webp
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/images/stuck-house-src.png'
CHALK = ROOT / 'public/images/vivarium/chalk.png'
OUT = ROOT / 'public/images/vivarium'

# the house with the pool, on the sheet; every coordinate below is inside this crop
CROP = (500, 420, 1538, 1023)
# the foot of the wall right of the sunroom, measured: x, then y
FOOT = ([636, 760, 832, 845, 877], [422, 408, 399, 384, 376])
# the roof's slope facing the camera, a quadrilateral: ridge left, ridge right, eave right, eave left
ROOF = [(106, 41), (535, 21), (611, 199), (186, 227)]
# HELP leans with the roof's rake only half way: fully, the letters look crooked at this size
LEAN = 0.5
# the letters in the Vivarium chalk (module px: left, top, right, bottom), and the part of the
# roof they fill (u across from the left rake, v down from the ridge)
LETTERS = (38, 42, 146, 82)
SPAN = ((0.07, 0.93), (0.17, 0.86))
BOLD = 1  # px (at 4x) the strokes are thickened by: not at all, the film's own width
# the vent pipes: centre and radius, and where to borrow roof from (dx along the roof)
VENTS = [((305, 121), 13, 32), ((390, 115), 13, -32)]
# the Vivarium houses' wall, median of the sunlit back wall in the still
GREEN = np.array([161.0, 189.0, 149.0])
# the HELP house's walls: a deep, saturated painted red, near chapter two's red (#A3201B) but
# still a touch lighter, so the shaded walls keep their detail
RED = np.array([168.0, 30.0, 24.0])
WIDTH = 720  # px wide: a house in the 2 × 2 grid is ~280 page units, drawn at 2x


def lum(a: np.ndarray) -> np.ndarray:
    return a[..., 0] * 0.299 + a[..., 1] * 0.587 + a[..., 2] * 0.114


def sat(a: np.ndarray) -> np.ndarray:
    mx = a[..., :3].max(-1)
    mn = a[..., :3].min(-1)
    return np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0)


def smooth(e0: float, e1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def cut_patio(px: np.ndarray) -> None:
    """Clear the patio, fence and pool: column by column, up from below to the first bit of house."""
    h, w = px.shape[:2]
    rgb = px[..., :3]
    a = px[..., 3]
    # patio concrete, its shadows, the fence and the door step: grey to black, little colour
    # (chroma, not saturation: in the dark, saturation is all noise)
    patio = (lum(rgb) < 125) & (rgb.max(-1) - rgb.min(-1) < 32)
    keep = np.ones((h, w), bool)
    for x in range(622, w):
        if x > 876:  # right of the house's corner nothing below the wall belongs
            keep[376:, x] = False
            continue
        y = 600 if x < 636 else 438  # under the sunroom the patio runs to the foot; beside it, from the fence's top
        while y > 300 and (patio[y, x] or a[y, x] < 100):
            y -= 1
        keep[y + 1 :, x] = False
        if x >= 636:  # and never below the foundation's foot (the fence's pickets against grass stop the scan early)
            keep[round(np.interp(x, *FOOT)) + 2 :, x] = False
    # the boundary, a touch soft so it isn't stepped
    k = Image.fromarray((keep * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(0.8))
    px[..., 3] *= np.asarray(k) / 255.0


def largest(px: np.ndarray) -> None:
    """Keep only the house: what is joined to the middle of its wall (drops the other house's driveway)."""
    m = Image.fromarray(((px[..., 3] > 40) * 255).astype(np.uint8)).copy()  # (a view of the array would not take the fill)
    ImageDraw.floodfill(m, (300, 300), 128)
    joined = np.asarray(m) == 128
    joined = np.asarray(Image.fromarray((joined * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(3))) > 0
    px[..., 3] *= joined


def unvent(px: np.ndarray) -> None:
    """Paint over each vent pipe with the roof beside it, feathered in."""
    h, w = px.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    slope = (ROOF[2][1] - ROOF[3][1]) / (ROOF[2][0] - ROOF[3][0])  # the shingle rows' tilt
    for (cx, cy), r, dx in VENTS:
        dy = round(dx * slope)
        d = np.hypot((xx - cx) / 1.0, (yy - cy) / 1.4)
        f = (1 - smooth(r * 0.75, r, d))[..., None]
        shifted = np.roll(np.roll(px[..., :3], -dy, 0), -dx, 1)
        px[..., :3] = px[..., :3] * (1 - f) + shifted * f


def paint(px: np.ndarray, colour: np.ndarray) -> None:
    """The siding from blue to `colour`: its brightness kept, eased so sunlit walls don't burn out."""
    rgb = px[..., :3]
    s = sat(rgb)
    hue_blue = (rgb[..., 2] > rgb[..., 1]) & (rgb[..., 1] > rgb[..., 0])
    w = smooth(0.36, 0.46, s) * hue_blue * smooth(25, 45, lum(rgb))
    ref = lum(np.array([50.0, 93.0, 141.0]))  # the siding in full light on the back wall
    r = lum(rgb) / ref
    out = colour[None, None, :] * (r ** 0.72)[..., None]
    px[..., :3] = rgb * (1 - w[..., None]) + np.clip(out, 0, 255) * w[..., None]


def homography(src: list[tuple[float, float]], dst: list[tuple[float, float]]) -> np.ndarray:
    A = []
    for (x, y), (u, v) in zip(src, dst):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y, -u])
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y, -v])
    _, _, vt = np.linalg.svd(np.array(A))
    H = vt[-1].reshape(3, 3)
    return H / H[2, 2]


def chalk_on(px: np.ndarray) -> None:
    """
    HELP from the Vivarium roof, carried onto this roof: the film's letters in the film's chalk,
    solid, its strokes the film's width, its edge soft only by a pixel, set larger across the roof.
    """
    k = 4  # work on the chalk enlarged, so the edge stays smooth
    src = np.asarray(Image.open(CHALK).convert('RGBA')).astype(float)
    alpha = src[..., 3].copy()
    alpha[:, :36] = 0  # specks off the letters
    alpha[:, 150:] = 0
    size = (src.shape[1] * k, src.shape[0] * k)
    a = Image.fromarray(alpha.astype(np.uint8)).resize(size, Image.LANCZOS)
    if BOLD > 1:
        a = a.filter(ImageFilter.MaxFilter(BOLD))
    # solid inside, soft only at the edge
    a = smooth(118, 178, np.asarray(a.filter(ImageFilter.GaussianBlur(0.7))).astype(float)) * 255
    # the chalk's own colour: the film's fill at its brighter end (this roof is lighter than the
    # film's, and its median chalk reads dull here), with a little of the still's grain in it
    thick = alpha > 240
    chalk = src[thick][:, :3]
    fill = np.percentile(chalk, 80, axis=0)
    grain = np.where(thick[..., None], src[..., :3] - np.median(chalk, 0), 0) * 0.4
    rgb = fill + grain
    rgb = np.asarray(Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).resize(size, Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.5))).astype(float)
    l, t, r, b = (v * k for v in LETTERS)
    # the roof's quad, leaning only part way with the rake, and the letters' place inside it
    (x0, y0), (x1, y1), br, bl = ROOF
    shift = (1 - LEAN) * (bl[0] - x0)
    tl, tr = np.array((x0 + shift, y0)), np.array((x1 + shift, y1))
    br, bl = np.array(br), np.array(bl)

    def at(u: float, v: float) -> tuple[float, float]:
        top = tl + (tr - tl) * u
        bot = bl + (br - bl) * u
        p = top + (bot - top) * v
        return (float(p[0]), float(p[1]))

    (u0, u1), (v0, v1) = SPAN
    quad = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]
    H = homography(quad, [(l, t), (r, t), (r, b), (l, b)])
    coeffs = tuple((H.flatten() / H[2, 2])[:8])
    h, w = px.shape[:2]
    warp = lambda im: np.asarray(im.transform((w, h), Image.PERSPECTIVE, coeffs, Image.BICUBIC)).astype(float)
    wa = np.clip(warp(Image.fromarray(a.astype(np.uint8))) / 255, 0, 1)[..., None]
    col = warp(Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)))
    px[..., :3] = px[..., :3] * (1 - wa) + col * wa


def save(px: np.ndarray, box: tuple[int, int, int, int], name: str) -> None:
    im = Image.fromarray(np.clip(px, 0, 255).astype(np.uint8), 'RGBA').crop(box)
    im = im.resize((WIDTH, round(im.height * WIDTH / im.width)), Image.LANCZOS)
    im.save(OUT / name, quality=88, method=6)
    print(name, im.size, f'{(OUT / name).stat().st_size // 1024} KB')


def main() -> None:
    px = np.asarray(Image.open(SRC).convert('RGBA').crop(CROP)).astype(float)
    cut_patio(px)
    largest(px)
    unvent(px)
    ys, xs = np.where(px[..., 3] > 8)
    box = (int(xs.min()) - 2, int(ys.min()) - 2, int(xs.max()) + 3, int(ys.max()) + 3)
    plain = px.copy()
    paint(plain, GREEN)
    save(plain, box, 'stuck-house.webp')
    paint(px, RED)
    chalk_on(px)
    save(px, box, 'stuck-house-help.webp')

main()
