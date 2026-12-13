"""Visual 7's ground: a long white block of social housing, across both pages, under a tall sky.

The photo (data/images/socialhousing.jpg, 2000 x 1334) shows the block's back: five bays between
drainpipes, a field in front, a blue sky with thin cloud. Its right end has pallets on the grass.
The spread is 2:1, so the block is lengthened and the sky raised:

1. Straighten. The block shrinks a little to the right (the roof falls from 408 to 400 px, the
   base from 882 to 870), so each column is stretched to put the roof and the base level.
2. Clean. The pallets and a board in the grass are covered with grass and cladding from further
   left, shifted by whole bays so the drainpipes line up.
3. Lengthen. The block continues bay by bay, cut at the drainpipes: the photo whole, then its bays
   again, eleven times in another order, some mirrored, their coloured panels turned to other colours so
   that no balcony shows twice; the photo's own right end closes it.
4. The field is quilted from patches of the photo's grass, joined along the seams where they
   differ least, and met to the block's base the same way.
5. The block is set low: the field's last rows are left off.
6. The sky is rebuilt over the whole width: its gradient fitted from the photo and carried upward
   toward a deeper blue, the photo's thin cloud widened over it, and fresh grain like the photo's.

Out: public/images/social/social-housing.webp, 3600 x 1800, the spread's two pages side by side.

    python3 -I scripts/images/socialhousing.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/images/socialhousing.jpg'
OUT = ROOT / 'public/images/social/social-housing.webp'
OUT_W, OUT_H = 3600, 1800
K = 0.62  # the photo's scale on the page: the block small and low under a big sky
BIG_W, BIG_H = round(OUT_W / K), round(OUT_H / K)  # the spread in the photo's own pixels
rng = np.random.default_rng(7)

a = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
H, W, _ = a.shape
grey = a.mean(2)


# --- helpers -------------------------------------------------------------------------------------

def blur(x: np.ndarray, sigma: float) -> np.ndarray:
    """Separable Gaussian blur over the first two axes."""
    r = int(3 * sigma) + 1
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    for axis in (0, 1):
        pad = [(0, 0)] * x.ndim
        pad[axis] = (r, r)
        xp = np.pad(x, pad, mode='reflect')
        out = np.zeros_like(x)
        for i, w in enumerate(k):
            out += w * np.take(xp, np.arange(i, i + x.shape[axis]), axis=axis)
        x = out
    return x


def seam(cost: np.ndarray, start_penalty: np.ndarray | None = None) -> np.ndarray:
    """The cheapest top-to-bottom path through cost (h x w), one column per row."""
    h, w = cost.shape
    e = cost.astype(np.float64).copy()
    if start_penalty is not None:
        e[0] += start_penalty
    back = np.zeros((h, w), np.int8)
    inf = np.full(1, np.inf)
    for i in range(1, h):
        prev = e[i - 1]
        options = np.stack([np.r_[inf, prev[:-1]], prev, np.r_[prev[1:], inf]])
        pick = options.argmin(0)
        e[i] += options[pick, np.arange(w)]
        back[i] = pick - 1
    path = np.zeros(h, int)
    path[-1] = int(e[-1].argmin())
    for i in range(h - 1, 0, -1):
        path[i - 1] = path[i] + back[i, path[i]]
    return path


def seam_mask(path: np.ndarray, w: int, feather: float = 2.0) -> np.ndarray:
    """Weight of the right-hand side of a vertical seam, per row and column."""
    cols = np.arange(w)[None, :]
    return np.clip((cols - path[:, None]) / (2 * feather) + 0.5, 0, 1)


def fit_line(xs: np.ndarray, ys: np.ndarray, deg: int = 2) -> np.poly1d:
    """A polynomial through samples, refitted without the ones more than 3 px off."""
    med = np.array([np.median(ys[max(0, i - 4):i + 5]) for i in range(len(ys))])
    keep = np.abs(ys - med) < 4  # weeds and pallets break the line here and there
    for _ in range(3):
        p = np.poly1d(np.polyfit(xs[keep], ys[keep], deg))
        keep = np.abs(ys - p(xs)) < 3
    return p


# --- 1. straighten -------------------------------------------------------------------------------

xs = np.arange(10, W - 10, 20)
roof = np.array([380 + np.diff(grey[380:430, x - 3:x + 4].mean(1)).argmin() + 0.5 for x in xs])
base = np.array([820 + np.diff(grey[820:920, x - 3:x + 4].mean(1)).argmin() + 0.5 for x in xs])
roof_at = fit_line(xs, roof)
base_at = fit_line(xs[xs < 1680], base[xs < 1680])  # right of 1680 the pallets hide it
R0, B0 = 402.0, 878.0  # where the roof edge and the base sit once level
cols = np.arange(W)
scale = (base_at(cols) - roof_at(cols)) / (B0 - R0)
ys = roof_at(cols)[None, :] + (np.arange(H)[:, None] - R0) * scale[None, :]
ys = np.clip(ys, 0, H - 1.001)
y0 = np.floor(ys).astype(int)
f = (ys - y0)[..., None]
src = a[y0, cols[None, :]] * (1 - f) + a[y0 + 1, cols[None, :]] * f

# the drainpipes, found again on the level image: the darkest narrow lines across the cladding
band = src[460:840].mean(2).mean(0)
PIPES = []
for guess in (133, 454, 777, 1096, 1418, 1734):
    win = band[guess - 8:guess + 9]
    PIPES.append(guess - 8 + int(win.argmin()))
print('drainpipes', PIPES)


# --- 2. clean ------------------------------------------------------------------------------------

def cover(x0: int, x1: int, y0: int, y1: int, shift: int, feather: int) -> None:
    """Paint src[y0:y1, x0:x1] with what lies `shift` px to its left, soft at the edges."""
    patch = src[y0:y1, x0 - shift:x1 - shift].copy()
    h, w = y1 - y0, x1 - x0
    wy = np.minimum(np.arange(h) + 1, np.arange(h)[::-1] + 1) / feather
    wx = np.minimum(np.arange(w) + 1, np.arange(w)[::-1] + 1) / feather
    if x1 >= W:  # the photo's edge needs no fade
        wx = (np.arange(w) + 1) / feather
    m = np.clip(np.minimum(wy[:, None], wx[None, :]), 0, 1)[..., None]
    src[y0:y1, x0:x1] = src[y0:y1, x0:x1] * (1 - m) + patch * m


# the pallets: three bays to the left the cladding and grass line up, pipe on pipe
cover(1660, W, 836, 1010, PIPES[5] - PIPES[2], 14)
# the board lying in the grass
cover(1262, 1440, 892, 926, 230, 10)


# --- 3. lengthen ---------------------------------------------------------------------------------

# the hues of the block's panels, measured: red, yellow, cyan, blue, purple (PIL's 0-255 circle)
PANEL_HUES = np.array([252, 34, 125, 169, 207])


def turn_colours(strip: np.ndarray, swap: tuple[int, ...]) -> np.ndarray:
    """Give the strongly coloured pixels of the cladding rows (panels, curtains) another of the
    block's panel colours: a pixel near PANEL_HUES[i] moves to PANEL_HUES[swap[i]]."""
    im = Image.fromarray(strip.clip(0, 255).astype(np.uint8)).convert('HSV')
    hsv = np.asarray(im).astype(np.int32)
    turned = hsv.copy()
    d = (hsv[..., 0, None] - PANEL_HUES + 128) % 256 - 128  # signed, around the circle
    near = np.abs(d).argmin(-1)
    off = np.take_along_axis(d, near[..., None], -1)[..., 0]
    turned[..., 0] = (PANEL_HUES[np.array(swap)[near]] + off) % 256
    rgb = np.asarray(Image.fromarray(turned.astype(np.uint8), 'HSV').convert('RGB')).astype(np.float32)
    w = np.clip((hsv[..., 1] - 80) / 60, 0, 1) * np.clip((hsv[..., 2] - 50) / 40, 0, 1)
    rows = np.clip((860 - np.arange(strip.shape[0])) / 20, 0, 1)  # not the grass
    w = (w * rows[:, None])[..., None]
    return strip * (1 - w) + rgb * w


P = PIPES
# (first column, end column, mirrored, colour swap: red, yellow, cyan, blue, purple to)
SEGMENTS = [
    (0, P[5], False, None),       # the photo, up to its last full bay
    (P[2], P[3], False, (3, 4, 2, 0, 1)),  # the red balcony's bay, its colours swapped
    (P[1], P[2], True, (1, 4, 2, 0, 3)),
    (P[0], P[1], False, (4, 3, 1, 2, 0)),  # the blue balcony's bay
    (P[3], P[4], False, (2, 0, 1, 4, 3)),
    (P[4], P[5], True, (1, 2, 3, 4, 0)),   # with the street lamp
    (P[1], P[2], False, (2, 3, 4, 1, 0)),
    (P[2], P[3], True, (4, 2, 0, 1, 3)),
    (P[3], P[4], True, (3, 4, 1, 2, 0)),
    (P[0], P[1], True, (1, 0, 3, 4, 2)),
    (P[1], P[2], False, (0, 4, 3, 2, 1)),
    (P[2], P[3], False, (2, 1, 4, 0, 3)),
    (P[3], P[4], False, (4, 3, 2, 1, 0)),
    (P[5], W, False, None),       # the photo's own end
]
PAD = 4  # each seam is a soft 8 px, on a drainpipe
total = sum(e - s for s, e, _, _ in SEGMENTS)
print('lengthened to', total)
acc = np.zeros((H, total, 3), np.float32)
wsum = np.zeros((1, total, 1), np.float32)
x = 0
for s, e, mirrored, turn in SEGMENTS:
    n = e - s
    t = np.arange(-PAD, n + PAD)
    c = np.clip(e - 1 - t if mirrored else s + t, 0, W - 1)
    strip = src[:, c]
    if turn:
        strip = turn_colours(strip, turn)
    w = np.clip(np.minimum(t + PAD + 0.5, n + PAD - t - 0.5) / (2 * PAD), 0, 1)
    if x == 0:
        w[t < 0] = 0
        w[t < n - PAD] = 1
    if e == W and not mirrored:
        w[t >= n - PAD] = 1
    lo, hi = x - PAD, x + n + PAD
    keep = (np.arange(lo, hi) >= 0) & (np.arange(lo, hi) < total)
    acc[:, np.arange(lo, hi)[keep]] += strip[:, keep] * w[keep][None, :, None]
    wsum[:, np.arange(lo, hi)[keep]] += w[keep][None, :, None]
    x += n
block = acc / np.maximum(wsum, 1e-6)


# --- 4. the field --------------------------------------------------------------------------------

G0 = 880  # the field's rows: from the base of the block down
field = np.zeros((H - G0, total, 3), np.float32)
CLEAN = 1680  # the photo's grass is clean left of this
field[:, :CLEAN] = src[G0:, :CLEAN]
grass = src[G0:]
PW, OV = 600, 120
end, used = CLEAN, []
while end < total:
    have = field[::2, end - OV:end]
    best = []
    for sx in range(260, CLEAN - PW, 8):  # left of 260 the sun reaches further into the shadow
        for mirrored in (False, True):
            cand = grass[::2, sx:sx + OV] if not mirrored else grass[::2, sx + PW - OV:sx + PW][:, ::-1]
            cost = float(((have - cand) ** 2).mean())
            if any(abs(sx - u) < 320 and m == mirrored for u, m in used):
                cost *= 4
            best.append((cost, sx, mirrored))
    best.sort()
    _, sx, mirrored = best[int(rng.integers(0, 3))]
    used.append((sx, mirrored))
    patch = grass[:, sx:sx + PW]
    if mirrored:
        patch = patch[:, ::-1]
    x0 = end - OV
    w = min(PW, total - x0)
    patch = patch[:, :w]
    cost = ((field[:, x0:x0 + OV] - patch[:, :OV]) ** 2).sum(2)
    m = seam_mask(seam(blur(cost[..., None], 2)[..., 0]), OV)[..., None]
    field[:, x0:x0 + OV] = field[:, x0:x0 + OV] * (1 - m) + patch[:, :OV] * m
    field[:, x0 + OV:x0 + w] = patch[:, OV:w]
    end = x0 + w
    print('grass patch', sx, 'mirrored' if mirrored else '', '->', x0)

# meet the block's base: the cheapest line across rows 884-930, kept near the top
top, bottom = 884, 930
diff = ((block[top:bottom] - field[top - G0:bottom - G0]) ** 2).sum(2)
diff = blur(diff[..., None], 2)[..., 0] + np.arange(bottom - top)[:, None] * 6.0
path = seam(diff.T)  # one row per column
m = seam_mask(path, bottom - top, 1.5).T[..., None]  # 1 below the line
ground = block.copy()
ground[top:bottom] = block[top:bottom] * (1 - m) + field[top - G0:bottom - G0] * m
ground[bottom:] = field[bottom - G0:]


# --- 4b. the children ----------------------------------------------------------------------------
# Two copies of the photo in which an image generator added children on the field (made for this
# spread): only the children, their shadows and the ball are taken, where the copy differs from
# the photo; the field around them stays the photo's. They are levelled like the photo and set
# down at the same depth, so they keep their size against the block: the boys on the left page,
# the girls on the right.

KIDS = [  # file, the generated copy's box around them (x0, y0, x1, y1), where they go (spread column)
    ('socialhousing_boys.jpeg', (360, 505, 625, 615), 1450),
    ('socialhousing_girls.jpeg', (390, 535, 540, 612), 3500),
]
KID_SCALE = 1.2
small = np.asarray(Image.open(SRC).convert('RGB').resize((1247, 832), Image.LANCZOS)).astype(np.float32)


def level(img: np.ndarray) -> np.ndarray:
    """The photo's own straightening (step 1), for another image of the same size."""
    return img[y0, cols[None, :]] * (1 - f) + img[y0 + 1, cols[None, :]] * f


for name, (bx0, by0, bx1, by1), centre in KIDS:
    gen = np.asarray(Image.open(SRC.parent / name).convert('RGB'))
    assert gen.shape[:2] == small.shape[:2], name
    d = np.abs(gen.astype(np.float32) - small).mean(2)
    box = np.zeros_like(d)
    box[by0:by1, bx0:bx1] = 1
    m = (blur((d > 16).astype(np.float32)[..., None], 1.0)[..., 0] > 0.32) * box  # closed, hardly wider
    m = blur(m[..., None].astype(np.float32), 0.8)[..., 0]
    up = lambda x: np.asarray(Image.fromarray(x).resize((W, H), Image.LANCZOS)).astype(np.float32)
    big = up(gen)
    mk = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((W, H), Image.BILINEAR)).astype(np.float32)[..., None] / 255
    big, mk = level(big), level(mk)
    # the copy's colour, matched to the photo's on the field around them
    ring = (blur(mk, 6) > 0.02) & (mk < 0.01)
    rr = ring[..., 0]
    gain = level(a)[rr].mean(0) / np.maximum(big[rr].mean(0), 1)
    big *= gain
    ys_, xs_ = np.nonzero(mk[..., 0] > 0.01)
    r0, r1, c0_, c1_ = ys_.min(), ys_.max() + 1, xs_.min(), xs_.max() + 1
    # a little larger, standing where they stood, and a little clearer: they carry the spread
    pc, mm = big[r0:r1, c0_:c1_], mk[r0:r1, c0_:c1_, 0]
    ph, pw = round((r1 - r0) * KID_SCALE), round((c1_ - c0_) * KID_SCALE)
    pc = np.asarray(Image.fromarray(pc.clip(0, 255).astype(np.uint8)).resize((pw, ph), Image.LANCZOS)).astype(np.float32)
    mm = np.asarray(Image.fromarray((mm * 255).astype(np.uint8)).resize((pw, ph), Image.BILINEAR)).astype(np.float32)[..., None] / 255
    grey_ = pc.mean(2, keepdims=True)
    pc = grey_ + (pc - grey_) * 1.18  # the colour of their clothes
    pc = pc.mean((0, 1)) + (pc - pc.mean((0, 1))) * 1.08  # and their contrast
    # the photo's grain over the generated pixels, which are softer
    pc += blur(rng.normal(0, 1, pc.shape).astype(np.float32), 0.6) * 3.0
    top_, left_ = r1 - ph, centre - pw // 2
    ground[top_:r1, left_:left_ + pw] = ground[top_:r1, left_:left_ + pw] * (1 - mm) + pc * mm
    r0, c0_, shift = top_, left_, 0
    print('children', name, 'rows', r0, r1, 'columns', c0_, c0_ + pw, 'gain', gain.round(3))


# --- 5. the sky ----------------------------------------------------------------------------------

DROP = 240  # the photo's bottom rows of grass left off, so the block sits lower on the page
LIFT = BIG_H - (H - DROP)  # rows of new sky over the photo's top
SKY_END = 330  # the photo's rows of open sky
sky = src[6:SKY_END]
yy, xx = np.mgrid[6:SKY_END, 0:W]
clear = (sky[..., 2] - sky[..., 0]) > 30  # thin cloud is whiter; fit the gradient on blue sky


def terms(u: np.ndarray, v: np.ndarray) -> np.ndarray:
    return np.stack([np.ones_like(u), u, u ** 2, u ** 3, v, u * v, u * u * v], -1)


sel = clear[::4, ::4]
T = terms(xx[::4, ::4][sel] / W, yy[::4, ::4][sel] / H)
coef = np.linalg.lstsq(T, sky[::4, ::4][sel], rcond=None)[0]
resid = sky - terms(xx / W, yy / H) @ coef
cloud = blur(resid, 1.6)
grain_sd = float((resid - cloud)[clear].mean(1).std())
print('sky grain sd', round(grain_sd, 2))

rows = LIFT + 400  # new sky reaches down to the photo's row 400, behind the roof
yo = np.arange(rows)[:, None] - LIFT  # in the photo's rows
xo = np.arange(total)[None, :]
v = yo / H
v = np.where(v < 0, -0.32 * (1 - np.exp(v / 0.32)), v)  # deeper toward the top, gently
sky_out = terms(np.broadcast_to(xo / total, (rows, total)), np.broadcast_to(v, (rows, total))) @ coef
# the photo's cloud, widened to the new width; above the photo, mirrored upward and thinning
cy = yo[:, 0].astype(float) - 6
period = 2 * (SKY_END - 7)
cy = np.abs(((cy + period) % (2 * period)) - period)
cy = np.minimum(cy, SKY_END - 7)
fade = np.where(yo[:, 0] < 0, np.exp(yo[:, 0] / 320), 1.0)  # clear toward the top
cx = np.arange(total) * (W - 1) / (total - 1)
c0 = np.floor(cx).astype(int)
cf = (cx - c0)[None, :, None]
c1 = np.minimum(c0 + 1, W - 1)
ci = cy.astype(int)
ri = np.minimum(ci + 1, cloud.shape[0] - 1)
rf = (cy - ci)[:, None, None]
cl = (cloud[ci][:, c0] * (1 - cf) + cloud[ci][:, c1] * cf) * (1 - rf) + (cloud[ri][:, c0] * (1 - cf) + cloud[ri][:, c1] * cf) * rf
sky_out += cl * fade[:, None, None]
noise = blur(rng.normal(0, 1, (rows, total, 1)).astype(np.float32), 0.6)
noise *= grain_sd / noise.std()
sky_out += noise

# lay the photo (lengthened) under the sky: the sky shows wherever the photo is open blue
out = np.zeros((BIG_H, total, 3), np.float32)
out[:rows] = sky_out
photo_rows = slice(LIFT, BIG_H)
g = ground[:H - DROP]
blue = g[..., 2] - g[..., 0]
open_sky = np.clip((blue - 14) / 18, 0, 1)
open_sky[:SKY_END] = 1
open_sky[400:] = 0
open_sky = open_sky[..., None]
under = out[photo_rows].copy()
out[photo_rows] = np.where(np.arange(H - DROP)[:, None, None] < 400, under * open_sky + g * (1 - open_sky), g)

# where the sky is: all of it above the photo, and the photo's open blue above its row 400
sky_w = np.zeros((BIG_H, total), np.float32)
sky_w[:LIFT] = 1
sky_w[LIFT:LIFT + 400] = open_sky[:400, :, 0]
sky_col = out[:rows].copy()  # the sky alone, before the deepening: to take it back out of the roof's edge

# --- 6. a deeper sky, so white type reads on it down to the roof ---------------------------------

DEEP = np.array([34, 78, 134], np.float32)  # a slate blue, about 8.5:1 under white: the sky moves toward it
PAGE_PX = BIG_H / 1472  # the photo's rows per page pixel


def lin(c: np.ndarray) -> np.ndarray:
    c = c / 255
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def luminance(c: np.ndarray) -> np.ndarray:
    l = lin(c)
    return 0.2126 * l[..., 0] + 0.7152 * l[..., 1] + 0.0722 * l[..., 2]


for r in range(rows):
    wr = sky_w[r] > 0.5
    if not wr.any():
        continue
    page_y = r / PAGE_PX
    contrast = 6.0 - 1.3 * min(1.0, max(0.0, page_y / 1110))  # white on the sky: 6:1 at the top, 4.7:1 at the roof
    target = 1.05 / contrast - 0.05
    px = out[r, wr]
    lo, hi = 0.0, 1.0
    for _ in range(18):
        t = (lo + hi) / 2
        if luminance(px + (DEEP - px) * t).mean() > target:
            lo = t
        else:
            hi = t
    out[r] += (DEEP - out[r]) * hi * sky_w[r][:, None]

OUT.parent.mkdir(parents=True, exist_ok=True)
img = Image.fromarray(out[:, :BIG_W].clip(0, 255).astype(np.uint8)).resize((OUT_W, OUT_H), Image.LANCZOS)
img.save(OUT, 'WEBP', quality=88, method=6)
print(OUT, img.size)

# --- 7. the block alone, for the right page: its sky taken away -----------------------------------

CUT = ROOT / 'public/images/social/rent-block.webp'
a_ = 1 - sky_w[:, :BIG_W]
rgb = out[:, :BIG_W].copy()
edge = (a_ > 0.08) & (a_ < 0.999)
edge[rows:] = False
# un-mix the sky from the roof's edge, so no blue fringe shows on white
er = np.nonzero(edge)
mix = sky_w[:, :BIG_W][er][:, None]
rgb[er] = np.clip((rgb[er] - sky_col[:, :BIG_W][er] * mix) / (1 - mix), 0, 255)
# what sky still clings to the vents and the roof's edge: no bluer than the roof itself
near = np.zeros_like(a_, bool)
near[:rows] = blur(sky_w[:rows, :BIG_W], 3) > 0.02
cap = np.maximum(rgb[..., 0], rgb[..., 1]) + 6
rgb[..., 2] = np.where(near, np.minimum(rgb[..., 2], cap), rgb[..., 2])
a_ = np.clip((a_ - 0.62) / 0.3, 0, 1)  # haze the mask half-counted as roof goes with the sky
rgba = np.dstack([rgb, a_[..., None] * 255]).clip(0, 255).astype(np.uint8)
cut = Image.fromarray(rgba, 'RGBA').resize((OUT_W, OUT_H), Image.LANCZOS).crop((OUT_W // 2, 0, OUT_W, OUT_H))
cut.save(CUT, 'WEBP', quality=88, method=6)
print(CUT, cut.size)
