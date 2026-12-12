import json, os, sys
import numpy as np
from PIL import Image, ImageFilter

SRC, OUT, SPEC = sys.argv[1], sys.argv[2], sys.argv[3]
only = sys.argv[4:]  # optional sheet filter
spec = json.load(open(SPEC))


LEVELS = {'plan12.jpg': (0.2, 0.8, 1.2), 'plan7.png': (0.2, 0.8, 1.0), 'plan5.jpg': (0.1, 0.95, 2.0)}


def whiten(rgb, lv=(0.12, 0.93, 1.4)):
    """Divide by an estimated paper background, then push paper to pure white."""
    a = np.asarray(rgb).astype(np.float32)
    h, w = a.shape[:2]
    f = max(1, round(max(w, h) / 600))
    small = rgb.resize((max(1, w // f), max(1, h // f)), Image.BILINEAR)
    bg = small.filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(12))
    bg = np.asarray(bg.resize((w, h), Image.BILINEAR)).astype(np.float32)
    n = np.clip(a / np.maximum(bg, 1), 0, 1.2)
    lo, hi, g = lv
    n = np.clip((n - lo) / (hi - lo), 0, 1) ** g
    return n


def trim(n, pad_frac=0.03):
    """Tighten to ink: drop edge rows/cols with very little dark ink."""
    ink = n.min(axis=2) < 0.6
    h, w = ink.shape
    rows = ink.sum(1); cols = ink.sum(0)
    rmin = max(2, w * 0.004); cmin = max(2, h * 0.004)
    r = np.where(rows >= rmin)[0]; c = np.where(cols >= cmin)[0]
    if len(r) == 0 or len(c) == 0:
        return n
    y0, y1, x0, x1 = r[0], r[-1] + 1, c[0], c[-1] + 1
    cut = n[y0:y1, x0:x1]
    p = round(max(cut.shape[:2]) * pad_frac)
    return np.pad(cut, ((p, p), (p, p), (0, 0)), constant_values=1.0)


for sheet, items in spec.items():
    if only and sheet not in only:
        continue
    im = Image.open(os.path.join(SRC, sheet)).convert('RGB')
    W, H = im.size
    color = np.asarray(im).astype(np.int16)
    sat = np.abs(color - color.mean(2, keepdims=True)).max()
    od = os.path.join(OUT, sheet.split('.')[0]); os.makedirs(od, exist_ok=True)
    for it in items:
        x0, y0, x1, y1 = it['box']
        box = (round(W * x0 / 100), round(H * y0 / 100), round(W * x1 / 100), round(H * y1 / 100))
        crop = im.crop(box)
        if it.get('raw'):
            crop.save(os.path.join(od, it['name'] + '.png'), optimize=True)
            print(sheet, it['name'], crop.size, 'raw'); continue
        n = whiten(crop, LEVELS.get(sheet, (0.12, 0.93, 1.4)))
        for mx0, my0, mx1, my1 in it.get('mask', []):
            a = (round(W * mx0 / 100) - box[0], round(H * my0 / 100) - box[1],
                 round(W * mx1 / 100) - box[0], round(H * my1 / 100) - box[1])
            n[max(0, a[1]):max(0, a[3]), max(0, a[0]):max(0, a[2])] = 1.0
        if not it.get('scene'):
            n = trim(n)
        out = Image.fromarray((n * 255).round().astype(np.uint8))
        # grayscale sheets save as L; tinted ones (red sections, coloured ink) keep RGB
        ink_sat = np.abs(n - n.mean(2, keepdims=True)).max()
        if ink_sat < 0.12:
            out = out.convert('L')
        out.save(os.path.join(od, it['name'] + '.png'), optimize=True)
        print(sheet, it['name'], out.size, out.mode)
