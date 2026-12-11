"""
Takes the sky out of the house shot from The House That Jack Built (data/video/jack-house.ts),
keeping the translucent sheet that hangs from the building.

Frame by frame (the camera slowly pulls back, so nothing can be shared between frames):
  1. sky: smooth, bright, bluish pixels above the lake (the lake is bright and bluish too)
  2. the clean sky behind everything, as a smooth field filled in from the sky pixels around it
  3. brighter than that sky, where the sheet flies: the sheet. Its opacity grows with how much
     brighter, and it keeps its own colour (the sky through it): a white sheet on white paper
     would vanish, a pale blue-grey film reads. Elsewhere, brighter is only cloud
  4. darker than the sky at the sky's edge: the building and the treeline, with soft edges
     unmixed the same way
Writes RGBA PNG frames, and previews of the matte over the magazine's paper.

Then, with --pack, the loop the magazine plays (public/video/jack-house.mp4):
  5. the camera's slow pull-back taken out: the building is measured at eight points in every
     frame, and each frame scaled back to the first, so only the sheet moves
  6. the last half second cross-faded into the first, so it loops without a jump
  7. colour and alpha stacked in one H.264 video, colour above, alpha below as grey: plays in every
     browser, where a video with its own alpha channel doesn't (Safari)

  python3 scripts/video/jack-house.py [out_dir] [frame numbers...]
  python3 scripts/video/jack-house.py --pack
"""
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/video/jack-house.ts'

# the sky ends before this row, everything below it stays (the lake, as bright and blue as the sky,
# starts at about 545 in the middle; the lowest sky, in the building's upper openings, ends near 470)
SKY_FLOOR = 520
# where the sheet flaps over the whole clip (x0, y0, x1, y1), and its feather
SHEET = (270, 215, 610, 505)
FEATHER = 30


def box(a, r):
    """Mean over a (2r+1) square, edges clamped, via cumulative sums."""
    if r < 1:
        return a
    p = np.pad(a, ((r + 1, r), (r + 1, r)) + ((0, 0),) * (a.ndim - 2), mode='edge')
    c = p.cumsum(0)
    c = c[2 * r + 1:] - c[:-2 * r - 1]
    c = c.cumsum(1)
    c = c[:, 2 * r + 1:] - c[:, :-2 * r - 1]
    return c / (2 * r + 1) ** 2


def blur(a, r):
    """Close to a Gaussian: three boxes."""
    for _ in range(3):
        a = box(a, r)
    return a


def filled(img, mask, r):
    """img where mask is set, smoothly filled from the masked pixels around it elsewhere."""
    m = mask.astype(np.float32)
    num = blur(img * m[..., None], r)
    den = blur(m, r)[..., None]
    out = num / np.maximum(den, 1e-4)
    # where even the wide blur saw no sky, widen again
    if (den < 1e-3).any():
        num2, den2 = blur(img * m[..., None], r * 3), blur(m, r * 3)[..., None]
        out = np.where(den < 1e-3, num2 / np.maximum(den2, 1e-4), out)
    return out


def dilate(m, r):
    return box(m.astype(np.float32), r) > 1e-3


def erode(m, r):
    return box(m.astype(np.float32), r) > 1 - 1e-3


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def matte(rgb):
    I = rgb.astype(np.float32)
    H, W, _ = I.shape
    L = I @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    blue = I[..., 2] - I[..., 0]
    tex = np.sqrt(np.maximum(box(L * L, 2) - box(L, 2) ** 2, 0))
    rows = np.arange(H)[:, None] < SKY_FLOOR

    # 1. sky, and the sheet with it (it is bright, smooth and bluish too)
    sky = rows & (L > 135) & (blue > 14) & (tex < 4)
    sky = dilate(erode(sky, 1), 1)  # drop specks of grain

    # 2. the clean sky: fill from sky pixels that are not sheet (sheet is brighter); twice, as the
    # first estimate is pulled up by the sheet
    B = filled(I, sky, 14)
    for _ in range(2):
        Bl = B @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
        pure = sky & (L < Bl + 3)
        B = filled(I, pure, 14)
    Bl = B @ np.array([0.299, 0.587, 0.114], dtype=np.float32)

    # where the sky can be: the sky pixels and a rim around them, for the edges
    near = dilate(sky, 3) & rows
    d = L - Bl

    # 3. the sheet: brighter than the sky, inside where it flies (its densest folds are about 20
    # levels over the sky; grain and cloud streaks stay under about 4 there)
    x0, y0, x1, y1 = SHEET
    xs, ys = np.arange(W)[None, :], np.arange(H)[:, None]
    zone = smoothstep(0, FEATHER, np.minimum(xs - x0, x1 - xs)) * smoothstep(0, FEATHER, np.minimum(ys - y0, y1 - ys))
    a_sheet = box(smoothstep(4, 17, d), 1) * zone

    # 4. edges of what's in front: darker than the sky, toward the building's grey
    dark = 80.0
    a_edge = np.clip((Bl - L) / np.maximum(Bl - dark, 1), 0, 1)
    a_edge = smoothstep(0.08, 0.6, a_edge)

    a = np.ones((H, W), np.float32)
    a = np.where(near & (d >= 0), a_sheet, a)
    a = np.where(near & (d < 0), a_edge, a)

    # colour: edges unmixed from the sky; the sheet as filmed
    F = (I - (1 - a[..., None]) * B) / np.maximum(a[..., None], 1e-3)
    F = np.where((a[..., None] > 0.02) & (d[..., None] < 0), F, I)
    F = np.clip(F, 0, 255)
    return np.dstack([F, a * 255]).round().astype(np.uint8)


def frames():
    p = subprocess.Popen(['ffmpeg', '-v', 'quiet', '-i', str(SRC), '-an', '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    W, H = 1920, 804
    n = W * H * 3
    while True:
        buf = p.stdout.read(n)
        if len(buf) < n:
            break
        yield np.frombuffer(buf, np.uint8).reshape(H, W, 3)


def preview(rgba, paper=(236, 238, 241)):
    a = rgba[..., 3:4] / 255.0
    bg = np.empty_like(rgba[..., :3], dtype=np.float32)
    bg[:] = paper
    return (rgba[..., :3] * a + bg * (1 - a)).round().astype(np.uint8)


# --- the loop ---------------------------------------------------------------------------------

# points on the building that hold still in the film's world: tower top, roof end, beam ends,
# column feet and tops (in the 1920 by 804 frame)
ANCHORS = [(590, 60), (1340, 220), (500, 505), (1345, 505), (660, 760), (1310, 760), (1041, 300), (900, 505)]
FADE = 12  # frames cross-faded at the loop's seam
OUT_W, OUT_H = 1664, 696


def gradient(rgb):
    a = rgb.astype(np.float32) @ np.array([0.299, 0.587, 0.114], dtype=np.float32)
    gx, gy = np.zeros_like(a), np.zeros_like(a)
    gx[:, 1:-1] = a[:, 2:] - a[:, :-2]
    gy[1:-1] = a[2:] - a[:-2]
    return np.hypot(gx, gy)


def shift(p, q):
    """Where p's content sits in q, to a fraction of a pixel (phase correlation)."""
    w = np.outer(np.hanning(p.shape[0]), np.hanning(p.shape[1]))
    R = np.fft.fft2((p - p.mean()) * w) * np.conj(np.fft.fft2((q - q.mean()) * w))
    r = np.fft.ifft2(R / (np.abs(R) + 1e-9)).real
    y, x = np.unravel_index(r.argmax(), r.shape)
    h, w = r.shape
    sub = lambda a, b, c: 0 if a - 2 * b + c == 0 else 0.5 * (a - c) / (a - 2 * b + c)
    dy = sub(r[(y - 1) % h, x], r[y, x], r[(y + 1) % h, x])
    dx = sub(r[y, (x - 1) % w], r[y, x], r[y, (x + 1) % w])
    return -((x if x < w / 2 else x - w) + dx), -((y if y < h / 2 else y - h) + dy)


def pullback(raw):
    """Per frame (scale, tx, ty) mapping the first frame's geometry into that frame, smoothed."""
    r = 56
    g1 = gradient(raw[0])
    fits = []
    for f in raw:
        g = gradient(f)
        pts = []
        for x, y in ANCHORS:
            dx, dy = shift(g1[y - r:y + r, x - r:x + r], g[y - r:y + r, x - r:x + r])
            pts.append((x, y, x + dx, y + dy))
        pts = np.array(pts)
        # one scale for both axes (it's a zoom), a shift for each: least squares, worst point dropped
        for _ in range(2):
            A = np.zeros((2 * len(pts), 3))
            A[0::2, 0], A[0::2, 1] = pts[:, 0], 1
            A[1::2, 0], A[1::2, 2] = pts[:, 1], 1
            b = pts[:, 2:].reshape(-1)
            m = np.linalg.lstsq(A, b, rcond=None)[0]
            res = np.abs(A @ m - b).reshape(-1, 2).max(1)
            if res.max() < 1.5 or len(pts) < 6:
                break
            pts = pts[res < res.max()]
        fits.append(m)
    fits = np.array(fits)
    # the move is a steady pull-back: a gentle curve through it removes the jitter of single fits
    t = np.arange(len(fits))
    return np.stack([np.polyval(np.polyfit(t, fits[:, k], 3), t) for k in range(3)], 1)


def pack():
    src = ROOT / 'data/video/jack-house-rgba'
    out = ROOT / 'public/video/jack-house.mp4'
    out.parent.mkdir(parents=True, exist_ok=True)
    raw = list(frames())
    moves = pullback(raw)
    print('pull-back, first to last frame: scale', moves[-1][0].round(4), 'shift', moves[-1][1:].round(1))

    def steady(i):
        s_, tx, ty = moves[i]
        im = Image.open(src / f'{i + 1:04d}.png').convert('RGBa')  # premultiplied, for clean edges
        im = im.transform(im.size, Image.AFFINE, (s_, 0, tx, 0, s_, ty), resample=Image.BICUBIC)
        return np.asarray(im.resize((OUT_W, OUT_H), Image.LANCZOS), dtype=np.float32)

    n = len(raw)
    loop = n - FADE
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OUT_W}x{OUT_H * 2}', '-r', '24', '-i', '-',
                           '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out)], stdin=subprocess.PIPE)
    for t in range(loop):
        # the seam: the clip's end fades into its start
        if t < FADE:
            k = (t + 1) / (FADE + 1)
            pm = steady(t + loop) * (1 - k) + steady(t) * k
        else:
            pm = steady(t)
        a = pm[..., 3:4] / 255
        rgb = pm[..., :3] / np.maximum(a, 1e-3)
        # where it's clear, carry the colour of what's near: the video's colour is shared between
        # neighbouring pixels, and the sky's would tint the edges
        rgb = np.where(a > 0.5, rgb, filled(rgb, a[..., 0] > 0.5, 6))
        frame = np.concatenate([rgb, np.repeat(a * 255, 3, -1)], 0)
        ff.stdin.write(np.clip(frame, 0, 255).round().astype(np.uint8).tobytes())
        print(t, end=' ', flush=True)
    ff.stdin.close()
    ff.wait()
    print('\n', out, out.stat().st_size // 1024, 'KB,', loop, 'frames')


if __name__ == '__main__' and sys.argv[1:2] == ['--pack']:
    pack()
elif __name__ == '__main__':
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'data/video/jack-house-rgba'
    only = {int(x) for x in sys.argv[2:]}
    out.mkdir(parents=True, exist_ok=True)
    for i, f in enumerate(frames(), 1):
        if only and i not in only:
            continue
        m = matte(f)
        Image.fromarray(m, 'RGBA').save(out / f'{i:04d}.png')
        if only:
            Image.fromarray(preview(m)).save(out / f'{i:04d}-paper.jpg', quality=92)
        print(i, end=' ', flush=True)
    print()
