"""
The roof shot from Vivarium (data/video/vivarium-roof.mp4: the man climbs a slate roof and the
camera rises over its ridge onto the endless street) for visual 10's opening. The page sets
"chapter three A way out" and "Forecasts" in the street behind the roof, so the rising camera
uncovers them from behind the ridge (src/housing/visual10.ts).

Nothing is cut out of the film. The type is drawn live on the page between the film and the roof,
which comes down to one curve per frame: the ridge. Per frame this script writes
  1. the ridge: the near roof's bright cap line, found column by column in a narrow window around
     the frame after's ridge (tracked backwards from the last frame, where it is cleanest), fitted
     with a parabola (the lens bends it) after dropping columns where the man or the chimney
     breaks it, then smoothed over time
  2. the street's drift: the houses just above the ridge move down too as the camera rises, more
     slowly than the roof. Their vertical shift from frame to frame, summed back from the last
     frame, lets the type ride with the street instead of sliding over it
  3. the sky: the page fills the paper above the film with the film's own sky, clouds left out, so
     the film's top edge melts into it. Per frame, nine colour stops across the width, read from
     the sky rows (below the encode's dark top rows, above the far horizon) with the clouds, which
     are brighter than the sky round them, dropped; and the horizon's height, which bounds how far
     down the page may blend the fill over the film
and packs the film the page plays (public/video/roof-film.mp4, no sound, starting on its first
whole frame) and a poster of its last frame for reduced motion.

  python3 scripts/video/roof-film.py [--check]   (--check also writes previews to .work/roof/)
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/video/vivarium-roof.mp4'
OUT = ROOT / 'public/video/roof-film.mp4'
POSTER = ROOT / 'public/images/roof-film-poster.jpg'
TRACK = ROOT / 'public/video/roof-film.json'
WORK = ROOT / '.work/roof'

W, H = 1280, 536
# seconds cut from the start of the shot (the user, 2026-12-13): the climb before the houses show
# is long, and the title should come sooner
TRIM = 3.0
FPS = 25
# where to look for the ridge in the last frame, the start of the tracking
LAST_SEARCH = (250, 470)
# how far the ridge may move between frames, in px
STEP = 10
# columns the fit reads: right of where the man climbs, left of the chimney
FIT_X = (400, 1090)
# the street band the drift is measured in: this many px above the ridge
BAND = (130, 10)


def decode() -> np.ndarray:
    """The film, re-encoded first: TRIM seconds cut, so frame 0 is a whole picture; as grey frames."""
    WORK.mkdir(parents=True, exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(SRC), '-ss', str(TRIM), '-an', '-vf', 'setpts=PTS-STARTPTS', '-c:v', 'libx264', '-crf', '18', '-preset', 'slow',
                    '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(OUT)], check=True)
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(OUT), '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W)


def ridge_in(g: np.ndarray, guess: np.ndarray) -> np.ndarray:
    """Parabola coefficients (in x/W) of the cap line within STEP of `guess` (one y per column)."""
    L = g.astype(np.float32)
    xs = np.arange(FIT_X[0], FIT_X[1], 6)
    ys = []
    for x in xs:
        col = L[:, x - 3:x + 3].mean(1)
        g0 = int(round(guess[x]))
        lo, hi = max(4, g0 - STEP), min(H - 9, g0 + STEP)
        if hi <= lo:
            ys.append(np.nan)
            continue
        # bright cap above, dark slate below
        sc = [col[y - 3:y].mean() - col[y + 2:y + 8].mean() for y in range(lo, hi + 1)]
        ys.append(lo + int(np.argmax(sc)))
    ys = np.array(ys, float)
    ok = ~np.isnan(ys)
    u = xs / W
    for _ in range(3):  # drop the columns the man or a chimney breaks
        p = np.polyfit(u[ok], ys[ok], 2)
        res = np.abs(np.polyval(p, u) - ys)
        ok = ok & (res < max(2.5, np.nanpercentile(res[ok], 70) * 2))
    return np.polyfit(u[ok], ys[ok], 2)


def drift(a: np.ndarray, b: np.ndarray, ridge: float) -> float:
    """How far the street moved down from frame a to frame b, in the band above the ridge."""
    y0, y1 = int(ridge - BAND[0]), int(ridge - BAND[1])
    y0 = max(y0, 70)  # below the sky's clouds, which drift on their own
    if y1 - y0 < 30:
        return np.nan
    pa = np.abs(np.diff(a[:, FIT_X[0]:FIT_X[1]].astype(np.float32), axis=0)).mean(1)
    pb = np.abs(np.diff(b[:, FIT_X[0]:FIT_X[1]].astype(np.float32), axis=0)).mean(1)
    ref = pa[y0:y1] - pa[y0:y1].mean()
    best, at = -1e9, 0.0
    for s in np.arange(-4, 4.01, 0.25):
        yy = np.arange(y0, y1) + s
        v = np.interp(yy, np.arange(len(pb)), pb)
        v = v - v.mean()
        c = (ref * v).sum() / (np.sqrt((ref ** 2).sum() * (v ** 2).sum()) + 1e-6)
        if c > best:
            best, at = c, s
    return at


# the encode's top rows are dark: the page crops them off, and the sky is read below them
TOP_CROP = 3
SKY_STOPS = 9


def sky_of(rgb: np.ndarray) -> tuple[list, int]:
    """The sky's colour stops across the width, clouds left out, and the far horizon's highest row."""
    L = rgb.astype(np.float32).mean(2)
    # the horizon: in the middle, where it bulges highest, the first row well darker than the sky
    prof = np.median(L[:, 400:880], axis=1)
    sky_l = np.median(prof[TOP_CROP + 1:TOP_CROP + 8])
    below = np.nonzero(prof[TOP_CROP + 1:] < sky_l * 0.85)[0]
    horizon = TOP_CROP + 1 + (int(below[0]) if len(below) else 20)
    rows = slice(TOP_CROP + 1, max(TOP_CROP + 3, min(horizon - 5, TOP_CROP + 25)))
    stops = []
    for i in range(SKY_STOPS):
        cx = int(round(i / (SKY_STOPS - 1) * (W - 1)))
        x0, x1 = max(0, cx - 50), min(W, cx + 50)
        px = rgb[rows, x0:x1].reshape(-1, 3).astype(np.float32)
        lum = px.mean(1)
        # clouds are brighter puffs: keep the darker half of the sky
        keep = lum <= np.median(lum)
        stops.append(np.median(px[keep], 0))
    return stops, horizon


def smooth(a: np.ndarray, r: int) -> np.ndarray:
    k = np.ones(2 * r + 1) / (2 * r + 1)
    p = np.pad(a, ((r, r),) + ((0, 0),) * (a.ndim - 1), mode='edge')
    return np.stack([np.convolve(p[:, i], k, 'valid') for i in range(a.shape[1])], 1) if a.ndim > 1 else np.convolve(p, k, 'valid')


def main():
    frames = decode()
    n = len(frames)
    xs = np.arange(W)
    coef = np.zeros((n, 3))
    # the last frame: the strongest cap edge across the fit columns, anywhere in LAST_SEARCH
    row = frames[-1][:, FIT_X[0]:FIT_X[1]].astype(np.float32).mean(1)
    sc = [row[y - 3:y].mean() - row[y + 2:y + 8].mean() for y in range(*LAST_SEARCH)]
    guess = np.full(W, float(LAST_SEARCH[0] + int(np.argmax(sc))))
    print('last ridge near', guess[0])
    for i in range(n - 1, -1, -1):
        coef[i] = ridge_in(frames[i], guess)
        guess = np.polyval(coef[i], xs / W)
    coef = smooth(coef, 3)
    mid = np.array([np.polyval(c, 0.5) for c in coef])

    # the street's drift, summed back from the last frame (0 there; negative earlier: higher up)
    d = np.zeros(n)
    for i in range(n - 2, -1, -1):
        s = drift(frames[i], frames[i + 1], mid[i])
        d[i] = s if not np.isnan(s) else 0.0
    street = -np.cumsum(d[::-1])[::-1] + d[-1]
    street = smooth(street, 6)

    # the sky, read from the colour frames
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(OUT), '-vf', 'crop=iw:80:0:0', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], check=True, capture_output=True).stdout
    tops = np.frombuffer(raw, np.uint8).reshape(-1, 80, W, 3)
    sk = [sky_of(f) for f in tops]
    stops = smooth(np.array([q[0] for q in sk]).reshape(n, -1), 12).reshape(n, SKY_STOPS, 3)
    horizon = smooth(np.array([q[1] for q in sk], float), 4)

    TRACK.write_text(json.dumps({
        'fps': FPS, 'width': W, 'height': H, 'frames': n,
        'note': 'per frame: ridge y = a*u^2 + b*u + c (u = x / width, px); street = the street behind the ridge, its shift from the last frame in px; sky = colour stops evenly across the width, clouds left out; horizon = the far horizon\'s highest row, px; topCrop = dark rows at the top to leave out',
        'ridge': [[round(v, 3) for v in c] for c in coef],
        'street': [round(float(v), 2) for v in street],
        'topCrop': TOP_CROP,
        'sky': [[[int(round(c)) for c in st] for st in fr] for fr in stops],
        'horizon': [round(float(v), 1) for v in horizon],
    }, separators=(',', ':')))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-sseof', '-0.1', '-i', str(OUT), '-frames:v', '1', '-q:v', '3', str(POSTER)], check=True)
    print('sky, first frame:', stops[0].astype(int).tolist(), 'horizon', horizon[0])
    print('sky, last frame:', stops[-1].astype(int).tolist(), 'horizon', horizon[-1])
    print(f'{n} frames; ridge at the middle {mid[0]:.0f} -> {mid[-1]:.0f}; street {street[0]:.1f} -> {street[-1]:.1f}')
    print(f'{OUT.relative_to(ROOT)} {OUT.stat().st_size / 1e6:.1f} MB, {TRACK.relative_to(ROOT)}, {POSTER.relative_to(ROOT)}')

    if '--check' in sys.argv:
        for i in list(range(0, n, 40)) + [n - 1]:
            im = Image.fromarray(frames[i]).convert('RGB')
            dr = ImageDraw.Draw(im)
            dr.line([(x, float(np.polyval(coef[i], x / W))) for x in range(0, W, 8)], fill=(255, 0, 0), width=2)
            yy = 250 + street[i]
            dr.line([(470, yy), (960, yy)], fill=(0, 255, 255), width=1)
            im.save(WORK / f'check-{i:03d}.jpg', quality=80)


if __name__ == '__main__':
    main()
