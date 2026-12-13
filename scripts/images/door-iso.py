"""Visual 7's door: the closed panelled door from an isometric sheet of doors (data/images/doors.jpg,
top middle), cut out of its white ground, mirrored so that it faces down and to the right, and
painted red. Its grey turns red by luminance, so its panels, bevels and shading stay; the brass
hinges and knob stay brass.

Writes public/images/social/door-iso.webp, and prints the door's foot corners in its pixels.
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / 'data/images/doors.jpg'
OUT = ROOT / 'public/images/social/door-iso.webp'

im = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
X0, X1, Y0, Y1 = 800, 1100, 80, 860
crop = im[Y0:Y1, X0:X1]
h, w = crop.shape[:2]

# the door only: above a line just under its foot, clear of the open door's frame below it
xs = np.arange(w) + X0
foot = 800 + (654 - 800) * (xs - 822) / (1078 - 822)
rows = np.arange(h)[:, None] + Y0
keep = rows < foot[None, :] + 40

# alpha from how far a pixel is from the white ground
lum = crop @ np.array([0.2126, 0.7152, 0.0722], np.float32)
alpha = np.clip((246 - crop.min(2)) / 46, 0, 1) * keep
# only the door: pixels at most two away from its dark paint or its brass, which drops the pale
# shade the sheet draws on the floor under it, and keeps the soft edge
mx0, mn0 = crop.max(2), crop.min(2)
ink = ((lum < 150) | (((mx0 - mn0) / np.maximum(mx0, 1) > 0.35) & (mx0 > 120))) & keep
near = ink.copy()
for dy in (-2, -1, 0, 1, 2):
    for dx in (-2, -1, 0, 1, 2):
        near |= np.roll(np.roll(ink, dy, 0), dx, 1)
alpha *= near
# colour without the white it was blended with
a = np.maximum(alpha, 1e-3)[..., None]
rgb = np.clip((crop - 255 * (1 - a)) / a, 0, 255)

# grey to red by luminance; brass stays
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
mx, mn = rgb.max(2), rgb.min(2)
sat = (mx - mn) / np.maximum(mx, 1)
brass = (sat > 0.35) & (r > g) & (g > b)
L = rgb @ np.array([0.2126, 0.7152, 0.0722], np.float32)
body = L[(alpha > 0.95) & ~brass]
ref = float(np.median(body))
RED = np.array([184, 30, 38], np.float32)
t = (L / ref)[..., None]
red = np.where(t <= 1, RED * t, RED + (255 - RED) * np.clip((t - 1) * 0.55, 0, 1))
out = np.where(brass[..., None], rgb, red)

rgba = np.dstack([out, alpha * 255]).clip(0, 255).astype(np.uint8)
img = Image.fromarray(rgba, 'RGBA')
bbox = img.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
img = img.crop(bbox).transpose(Image.FLIP_LEFT_RIGHT)
OUT.parent.mkdir(parents=True, exist_ok=True)
img.save(OUT, 'WEBP', quality=92, method=6)

# the foot of the door, mirrored: its corners on the ground, in the output's pixels
A = np.asarray(img.getchannel('A')) > 128
cols = [c for c in range(A.shape[1]) if A[:, c].any()]
first, last = cols[0], cols[-1]
low = lambda c: int(np.nonzero(A[:, c])[0].max())
print(OUT.relative_to(ROOT), img.size, 'median grey', round(ref, 1))
print('foot: left', (first, low(first + 2)), 'right', (last, low(last - 2)))
