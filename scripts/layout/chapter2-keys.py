"""Places the keys on chapter 2's opening spread: evenly over the whole paper, with one generous
gap between neighbours, some upright and some lying across.

Every key is a box (its cut-out's footprint at its drawn length, upright or turned across). The
boxes push each other apart: the cost of a pair is exp(-gap / TAU), where gap is the clear distance
between the boxes, so the smallest gaps cost by far the most and the layout settles where the gaps
are as even as they can be. The paper's edges and the keyhole with its label push the same way, so
the margins come out as generous as the gaps. Keys may not cross the fold. Simulated annealing
moves one key at a time and sometimes turns one or swaps two.

Each page holds about as many upright keys as keys lying across. Two softer terms keep the mix
even too: keys of the same colour (gold, rust, silver) and the four
modern keys push each other apart across the spread, so no corner gathers one kind.

Neighbours are rewarded for sharing a line (an edge or a centre on either axis), so the layout
organises itself around a few unseen lines without becoming a grid. Then a tidying pass: two keys whose centres or edges nearly share a line are snapped onto it, if
the gaps around them stay generous. Every bit is turned toward the lock: keys lying across point at
the spine, upright ones at the keyhole's height.

    python3 scripts/layout/chapter2-keys.py   # -> src/housing/chapter2-layout.json
"""
import json
import math
import random
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
IMAGES = ROOT / 'public/images/keys'
OUT = ROOT / 'src/housing/chapter2-layout.json'
ALTERNATES = ROOT / 'src/housing/chapter2-alternates.json'
N_ALTERNATES = 5  # the arrangements the keys flick through when the spread opens

W, H = 2944, 1472
SPINE = W / 2
FOLD = 70  # no key comes closer than this to the fold
MIN_EDGE = 96  # the least margin to the paper's edge
TAU = 55.0  # how sharply small gaps are punished
LOCK_EASE = 50  # the lock is one large object and reads as farther off than its box: keys may come this much closer
ALIGN = 0.025  # what sharing a line is worth: about 50 units of evenness at the usual gap
ALIGN_NEAR = 1000  # only neighbours this close (centre to centre) are seen as lined up
SEEDS = 24  # annealing runs; the one with the largest smallest gap is kept
GRID = 4  # positions are snapped to this, in spread units

# the keyhole (chapter2.ts: KEYHOLE_TOP 545, 460 tall, 244 wide) with "chapter two" just above it,
# and "Demand" set over the keyhole (Playfair Display 700 at 138: about 500 wide, centred on the plate)
LOCK = (SPINE - 122, 462, SPINE + 122, 1005)
TITLE = (SPINE - 260, 710, SPINE + 260, 840)
VOID_Y = 545 + 460 * (0.367 + 0.698) / 2

# name, era, colour, drawn length bow to bit
KEYS = [
    ('clover-bronze', 'old', 'rust', 390),
    ('verdigris-scroll', 'old', 'rust', 380),
    ('oval-rust', 'old', 'rust', 360),
    ('gilt-fleur', 'old', 'gold', 350),
    ('gold-pendant', 'old', 'gold', 340),
    ('clover-gold', 'old', 'gold', 350),
    ('brass-oval', 'old', 'gold', 280),
    ('filigree-silver', 'old', 'silver', 300),
    ('caveo-blue', 'new', 'blue', 300),
    ('best-brass', 'new', 'gold', 280),
    ('era-lever', 'new', 'silver', 310),
    ('ring-flat', 'new', 'silver', 310),
]


def aspect(name):
    with Image.open(IMAGES / f'{name}.webp') as im:
        return im.width / im.height


class Key:
    def __init__(self, name, era, colour, length):
        self.name, self.era, self.colour, self.len = name, era, colour, length
        self.t = length * aspect(name)
        self.across = False
        self.x = self.y = 0.0

    def size(self):
        return (self.len, self.t) if self.across else (self.t, self.len)

    def box(self):
        w, h = self.size()
        return (self.x - w / 2, self.y - h / 2, self.x + w / 2, self.y + h / 2)


def gap(a, b):
    """Clear distance between two boxes; negative when they overlap."""
    dx = max(a[0] - b[2], b[0] - a[2])
    dy = max(a[1] - b[3], b[1] - a[3])
    if dx < 0 and dy < 0:
        return max(dx, dy)
    return math.hypot(max(dx, 0), max(dy, 0))


def aligned(a, b):
    """The reward for two boxes sharing a line: start, centre or end, on each axis."""
    r = 0.0
    for i0, i1 in ((0, 2), (1, 3)):
        ca, cb = (a[i0] + a[i1]) / 2, (b[i0] + b[i1]) / 2
        best = min(abs(a[i0] - b[i0]), abs(a[i1] - b[i1]), abs(ca - cb))
        r += ALIGN * math.exp(-((best / 10) ** 2))
    return r


def legal(k):
    x0, y0, x1, y1 = k.box()
    if x0 < MIN_EDGE or y0 < MIN_EDGE or x1 > W - MIN_EDGE or y1 > H - MIN_EDGE:
        return False
    return x1 <= SPINE - FOLD or x0 >= SPINE + FOLD


def cost_of(k, keys):
    b = k.box()
    c = 0.0
    for o in keys:
        if o is k:
            continue
        g = gap(b, o.box())
        c += math.exp(-g / TAU) if g > 0 else 50 + -g
        d = math.hypot(k.x - o.x, k.y - o.y)
        if d < ALIGN_NEAR:
            c -= aligned(b, o.box())
        if o.colour == k.colour:
            c += 0.15 * math.exp(-d / 500)
        if o.era == 'new' and k.era == 'new':
            c += 0.15 * math.exp(-d / 600)
    for obstacle in (LOCK, TITLE):
        g = gap(b, obstacle) + LOCK_EASE
        c += math.exp(-g / TAU) if g > 0 else 50 + -g
    # the paper's edges: the margin may be a little more generous than the gaps
    for e in (b[0], b[1], W - b[2], H - b[3]):
        c += math.exp(-(e - 30) / TAU)
    return c


def mix(keys):
    """Each page should hold upright keys and keys lying across in about equal number."""
    c = 0.0
    for page in (lambda k: k.x < SPINE, lambda k: k.x >= SPINE):
        on = [k for k in keys if page(k)]
        across = sum(k.across for k in on)
        c += 4.0 * max(0, abs(2 * across - len(on)) - 1)
    # and the two pages the same number of keys
    left = sum(k.x < SPINE for k in keys)
    c += 4.0 * abs(2 * left - len(keys))
    return c


def total(keys):
    return sum(cost_of(k, keys) for k in keys) / 2


def anneal(seed, steps=60000):
    rnd = random.Random(seed)
    keys = [Key(*spec) for spec in KEYS]
    for i, k in enumerate(keys):
        k.across = i % 2 == 0
        while True:
            k.x = rnd.uniform(MIN_EDGE, W - MIN_EDGE)
            k.y = rnd.uniform(MIN_EDGE, H - MIN_EDGE)
            if legal(k):
                break
    temp0, temp1 = 2.0, 0.002
    for step in range(steps):
        f = step / steps
        temp = temp0 * (temp1 / temp0) ** f
        sigma = 220 * (1 - f) + 6
        k = rnd.choice(keys)
        before = cost_of(k, keys) + mix(keys)
        saved = (k.x, k.y, k.across)
        r = rnd.random()
        partner = None
        if r < 0.08:
            k.across = not k.across
            n_across = sum(o.across for o in keys)
            if not 5 <= n_across <= 7:
                k.across = saved[2]
                continue
        elif r < 0.14:
            partner = rnd.choice(keys)
            if partner is k:
                continue
            before += cost_of(partner, keys)
            psaved = (partner.x, partner.y, partner.across)
            k.x, k.y, partner.x, partner.y = partner.x, partner.y, k.x, k.y
        else:
            k.x += rnd.gauss(0, sigma)
            k.y += rnd.gauss(0, sigma)
        if not legal(k) or (partner and not legal(partner)):
            k.x, k.y, k.across = saved
            if partner:
                partner.x, partner.y, partner.across = psaved
            continue
        after = cost_of(k, keys) + (cost_of(partner, keys) if partner else 0) + mix(keys)
        if after > before and rnd.random() > math.exp((before - after) / temp):
            k.x, k.y, k.across = saved
            if partner:
                partner.x, partner.y, partner.across = psaved
    return keys


def gaps(keys):
    """Each key's gap to its nearest neighbour (keys and the lock)."""
    out = []
    for k in keys:
        b = k.box()
        out.append(min([gap(b, o.box()) for o in keys if o is not k] + [gap(b, LOCK), gap(b, TITLE)]))
    return out


def tidy(keys, reach=40):
    """Snaps near-shared lines: centres, and edges on the same side."""
    floor = min(gaps(keys)) * 0.92
    for _ in range(3):
        for a in keys:
            for b in keys:
                if a is b:
                    continue
                for axis in ('x', 'y'):
                    ab, bb = a.box(), b.box()
                    i0, i1 = (0, 2) if axis == 'x' else (1, 3)
                    for da in (
                        getattr(b, axis) - getattr(a, axis),  # centres
                        bb[i0] - ab[i0],  # start edges
                        bb[i1] - ab[i1],  # end edges
                    ):
                        if 0 < abs(da) <= reach:
                            old = getattr(a, axis)
                            setattr(a, axis, old + da)
                            if not legal(a) or min(gaps(keys)) < floor:
                                setattr(a, axis, old)
                            else:
                                break
    for k in keys:
        k.x = round(k.x / GRID) * GRID
        k.y = round(k.y / GRID) * GRID


def bit(k):
    if k.across:
        return 'right' if k.x < SPINE else 'left'
    return 'down' if k.y < VOID_Y else 'up'


def main():
    best = None
    for seed in range(SEEDS):
        keys = anneal(seed)
        if mix(keys) > 0:
            continue
        g = gaps(keys)
        score = (min(g), -statistics_sd(g))
        if best is None or score > best[0]:
            best = (score, seed, keys)
    _, seed, keys = best
    tidy(keys)
    g = gaps(keys)
    print(f'seed {seed}: nearest gaps min {min(g):.0f}, mean {sum(g) / len(g):.0f}, max {max(g):.0f}')
    out = [
        {'name': k.name, 'era': k.era, 'len': k.len, 'bit': bit(k), 'cx': k.x, 'cy': k.y}
        for k in sorted(keys, key=lambda k: (k.x, k.y))
    ]
    OUT.write_text(json.dumps(out, indent=2) + '\n')
    for o in out:
        print(f"  {o['name']:18s} {o['bit']:5s} {o['cx']:6.0f} {o['cy']:6.0f}")


def statistics_sd(xs):
    m = sum(xs) / len(xs)
    return math.sqrt(sum((x - m) ** 2 for x in xs) / len(xs))


def alternates():
    """The arrangements the opening flicks through before the keys settle: the best few runs, each
    a full, even placement of its own. chapter2-layout.json (the one they settle on) is untouched."""
    runs = []
    for seed in range(100, 100 + SEEDS):
        keys = anneal(seed)
        if mix(keys) > 0:
            continue
        tidy(keys)
        g = gaps(keys)
        runs.append(((min(g), -statistics_sd(g)), seed, keys))
    runs.sort(key=lambda r: r[0], reverse=True)
    out = []
    for score, seed, keys in runs[:N_ALTERNATES]:
        print(f'seed {seed}: nearest gaps min {score[0]:.0f}')
        out.append([{'name': k.name, 'era': k.era, 'len': k.len, 'bit': bit(k), 'cx': k.x, 'cy': k.y} for k in sorted(keys, key=lambda k: (k.x, k.y))])
    ALTERNATES.write_text(json.dumps(out, indent=1) + '\n')


if __name__ == '__main__':
    import sys

    # python3 scripts/layout/chapter2-keys.py --alternates   # -> src/housing/chapter2-alternates.json
    alternates() if '--alternates' in sys.argv else main()
