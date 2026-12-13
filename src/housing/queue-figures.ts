/**
 * People standing in a queue, drawn as solid silhouettes for an isometric view. They face the door,
 * which is up and to the right of them, so each is drawn turned that way: in profile, front to the
 * right, widened a little for the three-quarter view an isometric camera has of them. A figure is
 * a few smooth outlines through landmarks of the body (the skull, the jaw, the chest, the small of
 * the back, the knees, the heels, the toes), two legs and two arms; clothes, hair, hats and what
 * they carry are shapes of their own. All are filled in one colour, so they merge into one.
 */

export interface Figure {
  /** height, metres */
  h: number
  /** the cut of the body */
  body: 'm' | 'f'
  /** heavier (>1) or slighter (<1) */
  build?: number
  hair?: 'short' | 'long' | 'bun' | 'pony' | 'curly' | 'bob'
  hat?: 'cap' | 'brim' | 'beanie'
  wear?: 'trousers' | 'skirt' | 'dress' | 'coat' | 'longcoat' | 'jacket'
  carry?: 'backpack' | 'shoulderbag' | 'tote' | 'cane' | 'suitcase' | 'phone' | 'handbag' | 'pockets'
  /** how far the head and shoulders come forward, metres */
  stoop?: number
  /** how far the back foot stands behind the front one, metres */
  stance?: number
}

type Pt = { x: number; y: number; corner?: boolean }

/** A closed curve through the points (Catmull–Rom, as Béziers); corners stay sharp. */
function smooth(p: Path2D, pts: Pt[], k = 1 / 6) {
  const n = pts.length
  p.moveTo(pts[0].x, pts[0].y)
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]
    const p1 = pts[i]
    const p2 = pts[(i + 1) % n]
    const p3 = pts[(i + 2) % n]
    const c1x = p1.corner ? p1.x : p1.x + (p2.x - p0.x) * k
    const c1y = p1.corner ? p1.y : p1.y + (p2.y - p0.y) * k
    const c2x = p2.corner ? p2.x : p2.x - (p3.x - p1.x) * k
    const c2y = p2.corner ? p2.y : p2.y - (p3.y - p1.y) * k
    p.bezierCurveTo(c1x, c1y, c2x, c2y, p2.x, p2.y)
  }
  p.closePath()
}

/** A limb: a capsule from a (radius ra) to b (radius rb). */
function limb(p: Path2D, ax: number, ay: number, ra: number, bx: number, by: number, rb: number) {
  const d = Math.hypot(bx - ax, by - ay) || 1e-6
  const ang = Math.atan2(by - ay, bx - ax)
  const th = Math.acos(Math.max(-1, Math.min(1, (ra - rb) / d)))
  p.moveTo(ax + ra * Math.cos(ang + th), ay + ra * Math.sin(ang + th))
  p.arc(ax, ay, ra, ang + th, ang + 2 * Math.PI - th)
  p.lineTo(bx + rb * Math.cos(ang - th), by + rb * Math.sin(ang - th))
  p.arc(bx, by, rb, ang - th, ang + th)
  p.closePath()
}

/**
 * The shapes of a figure, in metres: feet at 0,0, up negative, the front to the right. Each is
 * closed and filled on its own, so overlapping shapes merge.
 */
export function figureParts(f: Figure): Path2D[] {
  const H = f.h
  const b = f.build ?? 1
  const fem = f.body === 'f'
  const wear = f.wear ?? 'trousers'
  const skirted = wear === 'skirt' || wear === 'dress'
  const out: Path2D[] = []
  // a three-quarter view shows more than a profile's depth
  const W = 1.22
  const Y = (frac: number) => -frac * H
  const stoop = f.stoop ?? 0
  const lean = (frac: number) => stoop * Math.max(0, (frac - 0.55) / 0.45) ** 1.6
  const P = (x: number, frac: number, corner = false, leanIt = true): Pt => ({ x: x * W + (leanIt ? lean(frac) : 0), y: Y(frac), corner })
  const shape = (pts: Pt[]) => {
    const p = new Path2D()
    smooth(p, pts)
    out.push(p)
  }
  const fill = (fn: (p: Path2D) => void) => {
    const p = new Path2D()
    fn(p)
    out.push(p)
  }
  const belly = (fem ? 0 : 0.035) * Math.max(0, b - 1) * 10
  const chest = (fem ? 0.112 : 0.11) * b
  const back = 0.1 * b

  // the head, neck and trunk, down to the tops of the legs
  shape([
    P(0.0, 1.0),
    P(0.058, 0.978),
    P(0.08, 0.94),
    // the face, turned away: the line of the cheek and jaw, no nose
    P(0.082, 0.905),
    P(0.066, 0.878),
    P(0.046, 0.862),
    P(0.05, 0.842),
    P(0.075 * b, 0.812),
    P(chest, 0.752),
    ...(fem ? [P(chest + 0.012, 0.732), P(chest - 0.01, 0.7)] : [P(chest - 0.008, 0.7)]),
    P(0.092 * b + belly, 0.635),
    P(0.086 * b + belly * 0.6, 0.585),
    P(0.088 * b + belly * 0.3, 0.53),
    P(0.08, 0.47, false, false),
    P(-0.07, 0.45, false, false),
    P(-(fem ? 0.115 : 0.1) * b, 0.5, false, false),
    P(-0.082 * b, 0.6),
    P(-back, 0.7),
    P(-back - 0.006, 0.772),
    P(-0.085 * b, 0.822),
    P(-0.062, 0.856),
    P(-0.07, 0.88),
    P(-0.088, 0.915),
    P(-0.072, 0.966),
  ])
  // the ear
  fill((p) => p.ellipse(-0.012 * W + lean(0.915), Y(0.915), 0.016, 0.028, 0.15, 0, Math.PI * 2))

  // the legs: the nearer, and the further a little behind it
  const stance = f.stance ?? 0.07
  const leg = (dx: number, slim: number) => {
    const L = (x: number, frac: number, k: number, corner = false): Pt => ({ x: (x * slim + dx * k) * W, y: Y(frac), corner })
    shape([
      L(0.085, 0.49, 0),
      L(0.08, 0.4, 0.3),
      L(0.064, 0.29, 0.6),
      L(0.054, 0.17, 0.85),
      L(0.044, 0.065, 1),
      L(0.082, 0.045, 1),
      L(0.15, 0.016, 1),
      L(0.145, 0, 1, true),
      L(-0.062, 0, 1, true),
      L(-0.068, 0.03, 1),
      L(-0.044, 0.075, 1),
      L(-0.07, 0.2, 0.85),
      L(-0.05, 0.29, 0.6),
      L(-0.072, 0.41, 0.3),
      L(-0.085, 0.49, 0),
    ])
  }
  const slim = skirted ? 0.72 : 1
  leg(-stance, slim)
  leg(0.01, slim)

  // skirts and coats
  if (wear !== 'trousers') {
    const top = wear === 'skirt' ? 0.6 : 0.72
    const hem = skirted ? 0.3 : wear === 'longcoat' ? 0.26 : wear === 'coat' ? 0.37 : 0.46
    const fl = skirted ? 0.16 : wear === 'longcoat' ? 0.15 : wear === 'coat' ? 0.13 : 0.11
    shape([
      P(chest - 0.004, top),
      P(0.094 * b + belly, 0.6),
      P(0.1 * b, 0.5),
      P(fl, hem + 0.004, true),
      P(0.0, hem - 0.008),
      P(-fl - 0.02, hem + 0.004, true),
      P(-(fem ? 0.122 : 0.108) * b, 0.5),
      P(-0.088 * b, 0.6),
      P(-back - 0.004, top),
    ])
  }

  // the arms: the far one a little forward, the near one a little back, both relaxed
  const armR = (fem ? 0.038 : 0.046) * b ** 0.5
  const arm = (sh: [number, number], el: [number, number], wr: [number, number], tip: [number, number]) => {
    const pt = ([x, frac]: [number, number]) => [x * W + lean(frac), Y(frac)] as const
    const [sx, sy] = pt(sh)
    const [ex, ey] = pt(el)
    const [wx, wy] = pt(wr)
    const [tx, ty] = pt(tip)
    fill((p) => limb(p, sx, sy, armR * 1.15, ex, ey, armR * 0.85))
    fill((p) => limb(p, ex, ey, armR * 0.85, wx, wy, armR * 0.62))
    fill((p) => limb(p, wx, wy, armR * 0.7, tx, ty, armR * 0.5))
  }
  const carry = f.carry
  // the far arm
  if (carry === 'phone') arm([0.02, 0.79], [0.06, 0.64], [0.13, 0.72], [0.15, 0.76])
  else if (carry === 'handbag') arm([0.02, 0.79], [0.0, 0.63], [0.12, 0.6], [0.16, 0.6])
  else if (carry === 'cane') arm([0.02, 0.79], [0.06, 0.63], [0.13, 0.51], [0.15, 0.46])
  else if (carry === 'pockets') arm([0.02, 0.79], [-0.04, 0.63], [0.03, 0.53], [0.05, 0.5])
  else arm([0.02, 0.79], [0.05, 0.62], [0.085, 0.49], [0.095, 0.41])
  // the near arm
  if (carry === 'suitcase') arm([-0.03, 0.79], [-0.09, 0.62], [-0.16, 0.5], [-0.18, 0.44])
  else if (carry === 'pockets') arm([-0.03, 0.79], [-0.11, 0.63], [-0.04, 0.53], [-0.01, 0.5])
  else arm([-0.03, 0.79], [-0.095, 0.62], [-0.08, 0.49], [-0.07, 0.41])

  // hair and hats, from the crown
  const hx = lean(0.94)
  const H0 = Y(1)
  const hb = (pts: [number, number, boolean?][]) => shape(pts.map(([x, y, c]) => ({ x: hx + x * W, y: H0 + y, corner: c })))
  if (f.hair === 'long') {
    hb([[0.0, -0.008], [0.06, 0.02], [0.07, 0.07], [0.02, 0.09], [-0.03, 0.2], [-0.07, 0.3], [-0.12, 0.3], [-0.12, 0.2], [-0.115, 0.08], [-0.08, 0.02]])
  } else if (f.hair === 'bob') {
    hb([[0.0, -0.01], [0.065, 0.02], [0.08, 0.08], [0.04, 0.16], [-0.06, 0.18], [-0.12, 0.15], [-0.122, 0.07], [-0.08, 0.01]])
  } else if (f.hair === 'curly') {
    hb([[0.0, -0.03], [0.07, 0.0], [0.095, 0.06], [0.08, 0.12], [-0.11, 0.13], [-0.13, 0.06], [-0.1, 0.0]])
  } else if (f.hair === 'bun') {
    fill((p) => p.ellipse(hx - 0.075 * W, H0 + 0.03, 0.042, 0.038, 0, 0, Math.PI * 2))
  } else if (f.hair === 'pony') {
    hb([[-0.06, 0.03], [-0.098, 0.045], [-0.118, 0.1], [-0.122, 0.2], [-0.106, 0.215], [-0.098, 0.12], [-0.075, 0.08]])
  }
  if (f.hat === 'cap') {
    hb([[-0.09, 0.07], [-0.095, 0.02], [-0.04, -0.015], [0.04, -0.01], [0.08, 0.03], [0.17, 0.055], [0.165, 0.07, true], [0.06, 0.07]])
  } else if (f.hat === 'beanie') {
    hb([[-0.1, 0.075], [-0.1, 0.01], [-0.04, -0.035], [0.04, -0.03], [0.09, 0.02], [0.09, 0.075]])
  } else if (f.hat === 'brim') {
    hb([[-0.075, 0.035], [-0.07, -0.03], [-0.02, -0.05], [0.05, -0.045], [0.07, 0.035], [0.15, 0.05], [0.14, 0.07, true], [-0.15, 0.07, true], [-0.16, 0.05]])
  }

  // what they carry
  const box = (x: number, frac: number, w: number, h: number, r: number) => fill((p) => p.roundRect(x * W + lean(frac), Y(frac), w, h, r))
  if (carry === 'backpack') {
    shape([P(-back + 0.01, 0.8), P(-back - 0.09, 0.79), P(-back - 0.14, 0.72), P(-back - 0.14, 0.62), P(-back - 0.08, 0.575, true), P(-back + 0.02, 0.58, true)])
  } else if (carry === 'shoulderbag') {
    box(-0.17, 0.57, 0.16, 0.13, 0.03)
  } else if (carry === 'tote') {
    // from the near hand
    shape([P(-0.15, 0.41, true, false), P(0.01, 0.41, true, false), P(0.02, 0.2, true, false), P(-0.16, 0.2, true, false)])
    fill((p) => limb(p, -0.12 * W, Y(0.41), 0.008, -0.085 * W, Y(0.445), 0.008))
    fill((p) => limb(p, -0.02 * W, Y(0.41), 0.008, -0.06 * W, Y(0.445), 0.008))
  } else if (carry === 'suitcase') {
    // a case on wheels behind them, its handle in the near hand
    const x = -0.52
    fill((p) => p.roundRect(x, -0.55, 0.26, 0.52, 0.04))
    fill((p) => p.roundRect(x + 0.02, -0.035, 0.05, 0.035, 0.015))
    fill((p) => p.roundRect(x + 0.19, -0.035, 0.05, 0.035, 0.015))
    fill((p) => limb(p, x + 0.2, -0.55, 0.012, -0.2 * W, Y(0.445), 0.012))
  } else if (carry === 'cane') {
    const hx2 = 0.15 * W + lean(0.46)
    fill((p) => limb(p, hx2, Y(0.47), 0.012, hx2 + 0.1, -0.004, 0.011))
    fill((p) => limb(p, hx2 - 0.04, Y(0.475), 0.013, hx2 + 0.01, Y(0.47), 0.013))
  } else if (carry === 'handbag') {
    box(0.1, 0.62, 0.14, 0.13, 0.03)
  } else if (carry === 'phone') {
    box(0.135, 0.79, 0.028, 0.07, 0.006)
  }
  return out
}

/** Draws a figure with its feet at x, y, `scale` page units to the metre, in the context's fill. */
export function drawFigure(ctx: CanvasRenderingContext2D, f: Figure, x: number, y: number, scale: number, parts = figureParts(f)) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  for (const p of parts) ctx.fill(p)
  ctx.restore()
}
