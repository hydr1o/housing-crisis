"""
Chapter three's film: details of Bruegel's Tower of Babel (Vienna, 1563), in 2.4:1.

Each shot is a slow pan across one small detail of the 30000 × 21952 Google Art Project scan, and
dissolves into the next. The last shot dissolves back into the first, so the film loops. A scanned
35mm grain plate (Rocketstock Emulsion, 35mm Medium Grain 01) is blended over the result as an
overlay.

The painting is decoded once into a raw array (--decode); every shot then reads only its own region.

  python3 scripts/video/babel-film.py --decode            # once: the scan -> .work/babel.npy
  python3 scripts/video/babel-film.py --stills DIR        # first and last frame of every shot
  python3 scripts/video/babel-film.py --at 4,22.5 DIR     # the finished frame (before grain) at those times
  python3 scripts/video/babel-film.py                     # public/video/babel-film.mp4 + poster
  python3 scripts/video/babel-film.py --frames 96         # a short test render
"""

import os
import subprocess
import sys

import numpy as np
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SCAN = os.environ.get('SCAN', '/Volumes/A055/Pieter_Bruegel_the_Elder_-_The_Tower_of_Babel_(Vienna)_-_Google_Art_Project_-_edited.jpg')
RAW = os.path.join(ROOT, '.work', 'babel.npy')
GRAIN = os.environ.get('GRAIN', '/Volumes/A055/anamorphic/Rocketstock - Emulsion 4K Film Grain Overlays/rocketstock-emulsion-film-grain-overlays-packs/35mm Medium Grain 01.mov')
BURN = os.environ.get('BURN', '/Volumes/A055/KFM_FILM_GRAIN_SAMPLE_PACK/KFM_FILMBURN_1.mov')
OUT = os.environ.get('OUT', os.path.join(ROOT, 'public', 'video', 'babel-film.mp4'))
POSTER = os.path.join(ROOT, 'public', 'images', 'babel-film-poster.jpg')

W, H = 1920, 800  # 2.4:1
# the patch of the 4K grain scan that fills the frame: the same size as the frame, so the 35mm grain
# keeps its own size (the 16mm plate was enlarged 1.5x, a 1280 x 534 patch)
GW, GH = int(os.environ.get('GRAIN_W', 1920)), int(os.environ.get('GRAIN_H', 800))
FPS = 24
SHOT = 7.5  # seconds a shot is on screen, dissolves included, unless it gives its own `dur`
FADE = 1.5  # seconds of dissolve between shots
GRAIN_MIX = float(os.environ.get('GRAIN_MIX', 1.0))
# the 35mm plate's grain is fine and faint: overlaid on the painting's light passages it moves the
# picture by only a few levels, which the encoder throws away. Its contrast is raised about mid grey
# by this much, keeping its size and structure, so it survives into the film.
GRAIN_GAIN = float(os.environ.get('GRAIN_GAIN', 2.5))
# when the poster is taken, in seconds
POSTER_AT = float(os.environ.get('POSTER_AT', 5))

# The light leak: the first 2.75 s of the film burn plate (frames 0-65; after them it flares to
# white), a blue-violet glow coming in at the gate's edge. It plays forward and back so its loop
# doesn't jump, and is laid on a shot by screen, under the grain. The plate's own edge, a hard
# white line, is cut off, and a narrow slice of its left side fills the frame, so the glow reaches
# further in than it does in the 4K plate.
BURN_FRAMES = 66
BURN_CROP = (60, 700, 1600, 667)  # x, y, w, h in the 4K plate
BURN_SIZE = (960, 400)  # held at half size: the glow is soft
# the faint glow is lifted about BURN_GAIN times; its flares level off toward BURN_MAX (of 255), so
# they tint the painting instead of blowing it out
BURN_GAIN = float(os.environ.get('BURN_GAIN', 4.0))
BURN_MAX = float(os.environ.get('BURN_MAX', 180))

# Every shot: the window's left and top at its start and at its end, and its width (the height is
# width / 2.4), all in the scan's pixels. First the tower itself, from further off than the rest, so
# the reader knows what the details belong to; then the painting from the bottom to the top: the
# masons, Nimrod and his court, the town, the harbour, the cranes, the red tiers, the summit.
# Keep clear of the yellow scan stripes in the town's lower left (x 1100-2100, y 15000-15700).
# `burn`: the light leak comes in from that side of the frame. It is blue-violet, so it goes on warm
# shots (stone, faces, brick); on the harbour's water or the summit's sky it only reads as more blue.
SHOTS = [
    # the tower, from its white tiers up to the summit, held longer than the rest
    dict(name='tower', a=(6900, 7000), b=(6900, 0), w=17500, dur=10, burn='left'),
    # a mason with his jug, then the boy with his mallet and chisels
    dict(name='masons', a=(0, 19600), b=(1400, 19600), w=3600),
    # the mason kneeling before the king, his cap on the grass
    dict(name='kneeling', a=(8000, 19250), b=(6900, 19250), w=3300),
    # Nimrod and his court
    dict(name='nimrod', a=(3500, 16700), b=(4800, 16700), w=2700, burn='right'),
    # the town: the river, the bridge, the gabled houses
    dict(name='town', a=(1700, 12450), b=(2900, 12450), w=3600),
    # ships in the harbour
    dict(name='harbour', a=(25300, 16550), b=(25990, 16900), w=4000),
    # the treadwheel crane at the quay, tilting up the wall
    dict(name='treadwheel', a=(21300, 14700), b=(21300, 13800), w=3000),
    # the great crane on the tier, workers on ladders
    dict(name='crane', a=(18900, 10050), b=(20000, 10050), w=3200, burn='left'),
    # the red upper tiers in scaffolding
    dict(name='tiers', a=(15400, 2900), b=(16600, 2900), w=3800, burn='right'),
    # the summit in its cloud
    dict(name='summit', a=(13300, 380), b=(14100, 0), w=4000),
]
DURS = [s.get('dur', SHOT) for s in SHOTS]
# each shot starts as the one before begins to dissolve away
STARTS = [sum(d - FADE for d in DURS[:i]) for i in range(len(SHOTS))]
LENGTH = sum(d - FADE for d in DURS)  # the loop: the last shot's dissolve wraps into the first


def decode():
    Image.MAX_IMAGE_PIXELS = None
    im = Image.open(SCAN)
    im.load()
    a = np.asarray(im)
    os.makedirs(os.path.dirname(RAW), exist_ok=True)
    mm = np.lib.format.open_memmap(RAW, mode='w+', dtype=np.uint8, shape=a.shape)
    mm[:] = a
    mm.flush()


def ease(t):
    """Mostly a steady drift, eased a little at both ends."""
    s = t * t * (3 - 2 * t)
    return 0.7 * t + 0.3 * s


def shrink(scan, x0, y0, x1, y1, k):
    """The region, box-averaged by a whole factor when it is to be shrunk a lot, a band of rows at
    a time, so a wide shot never holds the full-resolution region in memory."""
    f = max(1, int(1 / k / 1.5))
    if f == 1:
        return Image.fromarray(np.ascontiguousarray(scan[y0:y1, x0:x1]))
    wr = (x1 - x0) // f
    hr = (y1 - y0) // f
    out = np.empty((hr, wr, 3), np.uint8)
    rows = 256
    for r in range(0, hr, rows):
        n = min(rows, hr - r)
        band = scan[y0 + r * f:y0 + (r + n) * f, x0:x0 + wr * f].astype(np.float32)
        out[r:r + n] = (band.reshape(n, f, wr, f, 3).mean(axis=(1, 3)) + 0.5).astype(np.uint8)
    return Image.fromarray(out)


class Shot:
    """One shot's region of the scan, resampled once so its window is exactly W wide."""

    def __init__(self, spec, scan):
        self.spec = spec
        w = spec['w']
        h = w / 2.4
        (ax, ay), (bx, by) = spec['a'], spec['b']
        self.k = W / w
        pad = 8
        x0 = int(max(0, min(ax, bx) - pad))
        y0 = int(max(0, min(ay, by) - pad))
        x1 = int(min(scan.shape[1], max(ax, bx) + w + pad))
        y1 = int(min(scan.shape[0], max(ay, by) + h + pad))
        assert max(ax, bx) + w <= scan.shape[1] and max(ay, by) + h <= scan.shape[0], spec['name']
        size = (round((x1 - x0) * self.k), round((y1 - y0) * self.k))
        self.image = shrink(scan, x0, y0, x1, y1, self.k).resize(size, Image.LANCZOS)
        self.origin = (x0, y0)

    def frame(self, t):
        """The window at t in [0, 1] of the shot, as an RGB float array."""
        u = ease(t)
        (ax, ay), (bx, by) = self.spec['a'], self.spec['b']
        x = (ax + (bx - ax) * u - self.origin[0]) * self.k
        y = (ay + (by - ay) * u - self.origin[1]) * self.k
        im = self.image.transform((W, H), Image.AFFINE, (1, 0, x, 0, 1, y), resample=Image.BICUBIC)
        return np.asarray(im, dtype=np.float32)


_leak = None


def leak_frames():
    """The leak's frames, half size, as uint8: (BURN_FRAMES, h, w, 3)."""
    global _leak
    if _leak is None:
        x, y, w, h = BURN_CROP
        bw, bh = BURN_SIZE
        raw = subprocess.run([
            'ffmpeg', '-hide_banner', '-loglevel', 'error', '-i', BURN,
            '-vf', f'crop={w}:{h}:{x}:{y},scale={bw}:{bh}:flags=area', '-frames:v', str(BURN_FRAMES),
            '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-',
        ], check=True, capture_output=True).stdout
        _leak = np.frombuffer(raw, np.uint8).reshape(-1, bh, bw, 3)
    return _leak


def leak(local, side, offset):
    """The leak at `local` seconds into a shot, full size, as float 0-255."""
    frames = leak_frames()
    n = len(frames)
    i = (round(local * FPS) + offset) % (2 * n - 2)
    f = frames[i if i < n else 2 * n - 2 - i]
    if side == 'right':
        f = f[:, ::-1]
    return np.asarray(Image.fromarray(np.ascontiguousarray(f)).resize((W, H), Image.BILINEAR), dtype=np.float32)


def frame_at(shots, time):
    """The film at `time` seconds: one shot, or two dissolving."""
    layers = []
    for start, dur, shot in zip(STARTS, DURS, shots):
        local = (time - start) % LENGTH
        if local < dur:
            # how far into its fade-in: 0 at its start, 1 once the dissolve is done
            k = min(1.0, local / FADE)
            layers.append((local, shot, local / dur, k))
    # the earlier-started shot underneath, the incoming one on top
    layers.sort(key=lambda l: -l[2])
    out = None
    for local, shot, t, k in layers:
        img = shot.frame(t)
        side = shot.spec.get('burn')
        if side:
            # it comes up after the shot is in and dies before it goes
            dur = shot.spec.get('dur', SHOT)
            e = max(0.0, min(1.0, (local - 0.3) / FADE, (dur - local - 0.3) / FADE))
            e = e * e * (3 - 2 * e)
            b = leak(local, side, offset=shots.index(shot) * 17)
            b = BURN_MAX * (1 - np.exp(-BURN_GAIN * b / BURN_MAX)) * e
            img = 255 - (255 - img) * (255 - b) / 255
        if out is None:
            out = img
        else:
            a = k * k * (3 - 2 * k)
            out = out * (1 - a) + img * a
    return np.clip(out + 0.5, 0, 255).astype(np.uint8)


def grain_plate(path):
    """The grain plate three times over (as it is, mirrored, upside down), a patch of its 4K scan.
    Each piece is made on its own and then joined, so the 4K frames are never held in memory."""
    parts = []
    for i, flip in enumerate(('null', 'hflip', 'vflip')):
        part = f'{path}.{i}.mp4'
        subprocess.run([
            'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-i', GRAIN,
            '-vf', f'crop={GW}:{GH},scale={W}:{H}:flags=bicubic,fps={FPS},{flip},format=yuv444p,'
                   f"lutyuv=y='clip((val-128)*{GRAIN_GAIN}+128,0,255)':u=128:v=128",
            '-c:v', 'libx264', '-crf', '8', '-preset', 'veryfast', part,
        ], check=True)
        parts.append(part)
    listing = f'{path}.txt'
    with open(listing, 'w') as f:
        f.writelines(f"file '{os.path.abspath(p)}'\n" for p in parts)
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', listing,
                    '-c', 'copy', path], check=True)
    for p in parts + [listing]:
        os.remove(p)


def main():
    if '--decode' in sys.argv:
        decode()
        return
    scan = np.load(RAW, mmap_mode='r')
    print('cutting', len(SHOTS), 'shots', file=sys.stderr)
    shots = [Shot(s, scan) for s in SHOTS]

    if '--stills' in sys.argv:
        out = sys.argv[sys.argv.index('--stills') + 1]
        os.makedirs(out, exist_ok=True)
        for i, s in enumerate(shots):
            for t in (0, 1):
                Image.fromarray(s.frame(t).astype(np.uint8)).resize((W // 2, H // 2), Image.LANCZOS).save(
                    os.path.join(out, f'{i + 1:02d}-{s.spec["name"]}-{"ab"[t]}.jpg'), quality=85)
        return

    if '--at' in sys.argv:
        out = sys.argv[sys.argv.index('--at') + 2]
        os.makedirs(out, exist_ok=True)
        for t in sys.argv[sys.argv.index('--at') + 1].split(','):
            Image.fromarray(frame_at(shots, float(t))).save(os.path.join(out, f'at-{float(t):05.1f}.jpg'), quality=88)
        return

    n = round(LENGTH * FPS)
    if '--frames' in sys.argv:
        n = min(n, int(sys.argv[sys.argv.index('--frames') + 1]))
    print(f'{n} frames, {n / FPS:.1f} s of {LENGTH:.1f} s', file=sys.stderr)

    tmp = os.path.join(ROOT, '.work')
    # one plate per grain and patch size, so a change of either makes a new one
    plate = os.path.join(tmp, f'grain-{os.path.splitext(os.path.basename(GRAIN))[0].replace(" ", "-")}-{GW}x{GH}-x{GRAIN_GAIN:g}.mp4')
    if not os.path.exists(plate):
        grain_plate(plate)

    ff = subprocess.Popen([
        'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y',
        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
        '-stream_loop', '-1', '-i', plate,
        '-filter_complex',
        f'[0:v]format=gbrp[film];[1:v]format=gbrp[g];[film][g]blend=all_mode=overlay:all_opacity={GRAIN_MIX}:shortest=1,'
        'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]',
        '-map', '[v]', '-frames:v', str(n),
        '-c:v', 'libx264', '-preset', 'slow', '-crf', os.environ.get('CRF', '30'), '-tune', os.environ.get('TUNE', 'grain'),
        '-profile:v', 'high', '-movflags', '+faststart', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
        OUT,
    ], stdin=subprocess.PIPE)
    for f in range(n):
        ff.stdin.write(frame_at(shots, f / FPS).tobytes())
        if f % 48 == 0:
            print(f'  {f}/{n}', file=sys.stderr)
    ff.stdin.close()
    if ff.wait() != 0:
        raise SystemExit('ffmpeg failed')

    os.makedirs(os.path.dirname(POSTER), exist_ok=True)
    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-ss', str(min(POSTER_AT, n / FPS - 0.1)), '-i', OUT,
                    '-frames:v', '1', '-q:v', '3', POSTER], check=True)
    print('wrote', OUT, POSTER, file=sys.stderr)


if __name__ == '__main__':
    main()
