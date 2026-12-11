"""
Takes the sky out of the wall shot from The House That Jack Built (data/video/jack-wall.mp4, the
first 101 frames: the shot ends there), keeping the land, the snowy mountain, and the man where he
rises into the sky. Packs the clip the magazine plays (public/video/jack-wall.mp4).

The camera is locked off, so the land's edge is found once:
  1. a clean plate: per pixel, one of the brightest frames of the shot (the man is dark: he drops out)
  2. the horizon: per column, the first run of dark land from the top of the plate; the snowy
     mountain is as bright as the clouds behind it, so its outline is traced by hand (MOUNTAIN)
  3. in a band around the horizon, sky-coloured pixels clear (bright, neutral): treetops keep
     their branches, the sky between them goes
Then per frame:
  4. the man: in the sky, pixels much darker than the plate, kept only where joined to the land
  5. colour unmixed from the sky at soft edges, so no cloud-white fringe is left on the paper
  6. colour and alpha stacked in one H.264 video, the shot straight through: the page plays it
     twice and holds the last frame, Jack reading his notes (src/housing/film.ts)

  python3 scripts/video/jack-wall.py
"""
import importlib.util
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/video/jack-wall.mp4'
OUT = ROOT / 'public/video/jack-wall.mp4'

# the shared matte helpers (box blur, smooth fill, smoothstep, dilate, erode)
_spec = importlib.util.spec_from_file_location('jack_house', Path(__file__).with_name('jack-house.py'))
jh = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(jh)
box, filled, smoothstep, dilate, erode = jh.box, jh.filled, jh.smoothstep, jh.dilate, jh.erode

W, H = 1920, 804
FRAMES = 101  # the wall shot; the film cuts to another after this
OUT_W, OUT_H = 1664, 696
LUMA = np.array([0.299, 0.587, 0.114], dtype=np.float32)

# the snowy mountain's top edge, and the pale far hills after it, traced on the plate (x, y): both
# are too light for the land test
MOUNTAIN = [(660, 276), (668, 273), (680, 270), (693, 267), (707, 257), (720, 245), (733, 241), (750, 240), (763, 243),
            (773, 252), (787, 267), (807, 277), (827, 287), (853, 298), (880, 305), (907, 309), (940, 311), (957, 313),
            (985, 313), (1012, 312), (1040, 314), (1062, 315), (1075, 316), (1090, 313)]
# where the man moves (x range); outside it nothing in the sky is kept
MAN_X = (1150, W)


def frames():
    p = subprocess.Popen(['ffmpeg', '-v', 'quiet', '-i', str(SRC), '-an', '-frames:v', str(FRAMES), '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], stdout=subprocess.PIPE)
    out = []
    while len(out) < FRAMES:
        buf = p.stdout.read(W * H * 3)
        if len(buf) < W * H * 3:
            break
        out.append(np.frombuffer(buf, np.uint8).reshape(H, W, 3))
    return np.stack(out)


def plate(st):
    """Per pixel, the frame at the 95th percentile of brightness (the man stands still in one place for
    a fifth of the shot: lower percentiles keep him), taken in strips to spare memory."""
    out = np.empty((H, W, 3), np.uint8)
    for y in range(0, H, 100):
        s = st[:, y:y + 100]
        L = s.astype(np.float32) @ LUMA
        idx = np.argsort(L, axis=0)[int(0.95 * (len(st) - 1))]
        out[y:y + 100] = np.take_along_axis(s, idx[None, ..., None].repeat(3, -1), 0)[0]
    return out


def horizon(pl):
    """Per column, the row where the land begins."""
    P = box(pl.astype(np.float32), 1)
    L = P @ LUMA
    sat = P.max(-1) - P.min(-1)
    # land is dark and coloured (forest, fields, rock); the darkest cloud undersides are grey
    land = (L < 150) & ((sat > 20) | (L < 95))
    run = land[:-6] & land[1:-5] & land[2:-4] & land[3:-3] & land[4:-2] & land[5:-1]
    hz = np.full(W, H - 1)
    for x in range(W):
        ys = np.nonzero(run[40:560, x])[0]
        if len(ys):
            hz[x] = ys[0] + 40
    # a lone white birch trunk drops the horizon in a column or two: a median over seven columns
    # closes those slits, not the real gaps between trees
    pad = np.pad(hz, 3, mode='edge')
    hz = np.median(np.stack([pad[i:i + W] for i in range(7)]), 0).astype(int)
    # the mountain: its traced edge, where higher than what the dark land gives
    mx = np.array([p[0] for p in MOUNTAIN])
    my = np.array([p[1] for p in MOUNTAIN])
    xs = np.arange(mx[0], mx[-1] + 1)
    hz[xs] = np.minimum(hz[xs], np.interp(xs, mx, my).round().astype(int))
    return hz


def main(test=None):
    st = frames()
    n = len(st)
    print(n, 'frames')
    pl = plate(st)
    plL = pl.astype(np.float32) @ LUMA
    hz = horizon(pl)
    rows = np.arange(H)[:, None]
    above = rows < hz[None, :]
    # just around the horizon, where land and sky interleave (the horizon already follows each
    # treetop column by column; wider, it would catch low cloud)
    # (and shallow below it: deeper, white birch trunks would read as sky)
    band = (rows > hz[None, :] - 6) & (rows < hz[None, :] + 5)
    mount = np.zeros((H, W), bool)
    mx0, mx1 = MOUNTAIN[0][0], MOUNTAIN[-1][0]
    mount[:, mx0:mx1 + 1] = ~above[:, mx0:mx1 + 1]

    def matte(I8):
        I = I8.astype(np.float32)
        L = I @ LUMA
        sat = I.max(-1) - I.min(-1)
        # sky: bright and nearly grey (the clouds and the pale blue between them)
        skyish = smoothstep(150, 175, L) * (1 - smoothstep(30, 48, sat))
        a = np.where(above, 0.0, 1.0)
        a = np.where(band & ~mount, 1 - skyish, a)
        # the mountain's edge, softened (its top is veiled in cloud)
        a = np.maximum(a, box(mount.astype(np.float32), 2) * (rows > hz[None, :] - 4))
        # the man against the sky: darker than the plate, joined to the land
        # (worked in the part of the frame he moves through, the rest can't hold him)
        x0, y1 = MAN_X[0], int(hz[MAN_X[0]:].max()) + 20
        d = (plL - L)[:y1, x0:]
        ab = above[:y1, x0:]
        man = dilate(erode((d > 28) & ab, 1), 1)
        grown = man & ~dilate(ab, 30)[:, :] | (man & (rows[:y1] > hz[None, x0:] - 30))
        for _ in range(300):
            nxt = dilate(grown, 3) & man
            if (nxt == grown).all():
                break
            grown = nxt
        # his outline, closed and filled: the sheen on his hair is brighter than the sky behind it
        body = dilate(grown, 2)
        inner = erode(erode(dilate(body, 9), 9), 2)
        a_man = np.zeros((H, W), np.float32)
        a_man[:y1, x0:] = np.maximum(smoothstep(12, 40, box(d, 1)) * body, inner)
        a = np.maximum(a, a_man)
        a = np.clip(a, 0, 1)
        # unmix soft edges from the sky behind them
        sky = (a < 0.03) & (L > 140)
        B = filled(I, sky, 10)
        F = (I - (1 - a[..., None]) * B) / np.maximum(a[..., None], 1e-3)
        F = np.where((a[..., None] > 0.02) & (a[..., None] < 0.98), F, I)
        return np.dstack([np.clip(F, 0, 255), a * 255])

    def small(rgba):
        # premultiplied for the resize, so edges don't pick up colour from clear pixels
        im = Image.fromarray(rgba.round().astype(np.uint8), 'RGBA').convert('RGBa').resize((OUT_W, OUT_H), Image.LANCZOS)
        return np.asarray(im, np.float32)

    if test:
        for i in test:
            m = matte(st[i])
            Image.fromarray(m.round().astype(np.uint8), 'RGBA').save(f'{test_dir}/{i:03d}.png')
        return
    mats = []
    for i in range(n):
        mats.append(small(matte(st[i])))
        print(i, end=' ', flush=True)
    print()

    OUT.parent.mkdir(parents=True, exist_ok=True)
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OUT_W}x{OUT_H * 2}', '-r', '24', '-i', '-',
                           '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(OUT)], stdin=subprocess.PIPE)
    for pm in mats:
        a = pm[..., 3:4] / 255
        rgb = pm[..., :3] / np.maximum(a, 1e-3)
        rgb = np.where(a > 0.5, rgb, filled(rgb, a[..., 0] > 0.5, 6))
        frame = np.concatenate([rgb, np.repeat(a * 255, 3, -1)], 0)
        ff.stdin.write(np.clip(frame, 0, 255).round().astype(np.uint8).tobytes())
    ff.stdin.close()
    ff.wait()
    print(OUT, OUT.stat().st_size // 1024, 'KB,', n, 'frames')


if __name__ == '__main__':
    import sys
    test_dir = sys.argv[1] if len(sys.argv) > 2 else None
    main([int(a) for a in sys.argv[2:]] if test_dir else None)
