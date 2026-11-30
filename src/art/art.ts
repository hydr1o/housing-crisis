import { clamp, fbm, mix, rng, smoothstep } from './noise'

/**
 * Placeholder collage material, generated in code so the prototype needs no assets. In
 * production these become real cutout PNGs (transparent photos, scanned torn paper); the
 * page code only needs a CanvasImageSource, so the swap is one line per element.
 */

export const PALETTE = {
  cream: '#FAF3F0',
  sage: '#D4E2D4',
  blush: '#FFCACC',
  lavender: '#DBC4F0',
}

export function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = Math.ceil(w)
  c.height = Math.ceil(h)
  return [c, c.getContext('2d', { willReadFrequently: false })!]
}

let grainTile: HTMLCanvasElement | null = null

/** Print grain laid over whatever is already drawn (only where it's opaque). */
function addGrain(ctx: CanvasRenderingContext2D, w: number, h: number, strength = 1) {
  if (!grainTile) {
    const [c, g] = canvas(256, 256)
    const img = g.createImageData(256, 256)
    const r = rng(99)
    for (let i = 0; i < 256 * 256; i++) {
      const dark = r() < 0.6
      const v = dark ? 30 : 255
      img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v
      img.data[i * 4 + 3] = dark ? r() * 26 : r() * 34
    }
    g.putImageData(img, 0, 0)
    grainTile = c
  }
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  ctx.globalAlpha = strength
  ctx.fillStyle = ctx.createPattern(grainTile, 'repeat')!
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

export interface TornOptions {
  /** Which edges are torn: top, right, bottom, left. Others are cut clean. */
  edges?: [boolean, boolean, boolean, boolean]
  /** How ragged, in px. */
  amp?: number
  /** Colour of the fibrous rim along torn edges, or false for none. */
  fiber?: string | false
}

/** A piece of torn paper filling the box. */
export function torn(w: number, h: number, color: string, seed: number, options: TornOptions = {}) {
  const edges = options.edges ?? [true, true, true, true]
  const amp = options.amp ?? 7
  const r = rng(seed)
  const [c, ctx] = canvas(w, h)
  const m = amp + 4
  const corners = [[m, m], [w - m, m], [w - m, h - m], [m, h - m]]
  const normals = [[0, -1], [1, 0], [0, 1], [-1, 0]]
  const pts: { x: number; y: number; nx: number; ny: number; f: number }[] = []
  for (let e = 0; e < 4; e++) {
    const [ax, ay] = corners[e]
    const [bx, by] = corners[(e + 1) % 4]
    const [nx, ny] = normals[e]
    const steps = edges[e] ? Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 6)) : 1
    let off = 0
    for (let s = 0; s < steps; s++) {
      const t = s / steps
      let o = 0
      if (edges[e]) {
        off = clamp(off * 0.55 + (r() - 0.5) * amp * 1.5, -amp, amp)
        o = off - (r() < 0.025 ? amp * 0.9 : 0)
      }
      pts.push({ x: ax + (bx - ax) * t + nx * o, y: ay + (by - ay) * t + ny * o, nx, ny, f: edges[e] ? 1.5 + r() * 3 : 0 })
    }
  }
  const path = (grow: number) => {
    ctx.beginPath()
    pts.forEach((p, i) => {
      const x = p.x + p.nx * p.f * grow
      const y = p.y + p.ny * p.f * grow
      if (i) ctx.lineTo(x, y)
      else ctx.moveTo(x, y)
    })
    ctx.closePath()
  }
  if (options.fiber !== false) {
    path(1)
    ctx.fillStyle = options.fiber ?? 'rgba(255, 253, 250, 0.88)'
    ctx.fill()
  }
  path(0)
  ctx.fillStyle = color
  ctx.fill()
  addGrain(ctx, w, h)
  return c
}

/** A flat printed disk. */
export function disk(d: number, color: string) {
  const [c, ctx] = canvas(d, d)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(d / 2, d / 2, d / 2 - 1, 0, Math.PI * 2)
  ctx.fill()
  addGrain(ctx, d, d)
  return c
}

/** Grayscale mountain range cutout with snow and low mist. */
export function mountain(w: number, h: number, seed: number) {
  const [c, ctx] = canvas(w, h)
  const img = ctx.createImageData(w, h)
  const d = img.data
  const r = rng(seed)
  const peaks = [
    { x: 0.36, y: 0.04, s: 1.0 },
    { x: 0.66, y: 0.2, s: 1.15 },
    { x: 0.1, y: 0.4, s: 0.85 },
    { x: 0.9, y: 0.32, s: 1 },
  ]
  const aspect = w / h
  const ridge = new Float32Array(w)
  const owner = new Int8Array(w)
  const bottom = new Float32Array(w)
  for (let x = 0; x < w; x++) {
    const u = x / w
    let best = 9
    peaks.forEach((p, i) => {
      const y = p.y + p.s * Math.abs(u - p.x) * aspect * 0.62
      if (y < best) {
        best = y
        owner[x] = i
      }
    })
    ridge[x] = best + (fbm(u * 6, 0.5, seed) - 0.5) * 0.07 + (fbm(u * 40, 2.5, seed + 3) - 0.5) * 0.018
    bottom[x] = 0.88 + (fbm(u * 5, 7.5, seed + 9) - 0.5) * 0.12
  }
  const ridged = (x: number, y: number) => 1 - Math.abs(2 * fbm(x, y, seed + 5, 6) - 1)
  for (let y = 0; y < h; y++) {
    const vy = y / h
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const below = vy - ridge[x]
      if (below < -1 / h || vy > bottom[x] + 0.06) continue
      const u = x / w
      // the lit/shaded split runs down from each peak but wanders, like a real ridge line
      const wander = (fbm(vy * 9, u * 3, seed + 21, 4) - 0.5) * 0.16 * clamp(below * 3)
      // and fades out lower down, so valleys don't read as vertical seams
      const faces = 1 - smoothstep(0.02, 0.3, below)
      const side = mix(0.5, smoothstep(-0.03, 0.03, u - peaks[owner[x]].x + wander), faces)
      // scale detail to the cutout so a small one doesn't turn into rock texture
      const f = 9 / w
      const sx = x * f
      const sy = y * f
      const r0 = ridged(sx, sy)
      const gx = (ridged(sx + f, sy) - r0) * 0.6 / f
      const gy = (ridged(sx, sy + f) - r0) * 0.6 / f
      const detail = clamp(0.5 + gx * 0.9 - gy * 0.5)
      // big lit and shaded faces carry the form; detail only breaks them up
      let g = mix(0.26, 0.76, side) * 0.62 + detail * 0.46 - 0.08
      g *= 0.85 + 0.3 * fbm(x * 0.05, y * 0.006, seed + 11, 3)
      const snowLine = 0.16 + 0.14 * fbm(u * 8, vy * 3, seed + 13, 3)
      if (below < snowLine) {
        const snow = smoothstep(0.36, 0.56, detail * 0.5 + side * 0.5) * (1 - smoothstep(snowLine * 0.6, snowLine, below))
        g = mix(g, 0.97, snow)
      }
      const mist = smoothstep(0.5, 0.92, vy) * (0.55 + 0.45 * fbm(x * 0.006, y * 0.018, seed + 17, 4))
      g = clamp(mix(g, 0.93, mist) + (r() - 0.5) * 0.05)
      const v = g * 255
      d[i] = d[i + 1] = d[i + 2] = v
      d[i + 3] = 255 * clamp(below * h) * clamp((bottom[x] - vy) * h / 40 + 0.5)
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

/** Grayscale moon, lit from the top left. */
export function moon(d: number, seed: number) {
  const [c, ctx] = canvas(d, d)
  const img = ctx.createImageData(d, d)
  const data = img.data
  const R = d / 2 - 1
  const r = rng(seed)
  for (let y = 0; y < d; y++) {
    for (let x = 0; x < d; x++) {
      const nx = (x + 0.5 - d / 2) / R
      const ny = (y + 0.5 - d / 2) / R
      const rr = nx * nx + ny * ny
      if (rr > 1 + 2 / R) continue
      const nz = Math.sqrt(Math.max(0, 1 - rr))
      const lam = clamp(nx * -0.5 + ny * -0.55 + nz * 0.67)
      const u = x / d
      const v = y / d
      const mare = smoothstep(0.52, 0.66, fbm(u * 3.2, v * 3.2, seed, 4))
      const crater = smoothstep(0.62, 0.75, fbm(u * 14, v * 14, seed + 3, 3))
      const tex = 0.86 - 0.28 * mare + 0.18 * (fbm(u * 28, v * 28, seed + 7, 3) - 0.5) + crater * 0.12
      const g = clamp((0.06 + 0.94 * Math.pow(lam, 0.9)) * tex * (0.75 + 0.25 * nz) + (r() - 0.5) * 0.03)
      const i = (y * d + x) * 4
      data[i] = data[i + 1] = data[i + 2] = g * 255
      data[i + 3] = 255 * clamp((1 - Math.sqrt(rr)) * R)
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

/** Grayscale leaf with veins, tip up. */
export function leaf(w: number, h: number, seed: number) {
  const [c, ctx] = canvas(w, h)
  const r = rng(seed)
  const top = h * 0.03
  const base = h * 0.8
  const L = base - top
  const W = w * 0.46
  const bend = (r() - 0.5) * 0.1 + 0.05
  const mid = (t: number) => w / 2 + Math.sin(t * Math.PI) * w * bend
  const half = (t: number) => W * Math.pow(Math.sin(Math.PI * clamp(t)), 0.7) * (1 - 0.3 * t)

  ctx.beginPath()
  for (let i = 0; i <= 60; i++) ctx.lineTo(mid(i / 60) + half(i / 60), top + (i / 60) * L)
  for (let i = 60; i >= 0; i--) ctx.lineTo(mid(i / 60) - half(i / 60) * 0.92, top + (i / 60) * L)
  ctx.closePath()
  const g = ctx.createLinearGradient(0, 0, w, 0)
  g.addColorStop(0, '#454545')
  g.addColorStop(0.46, '#9c9c9c')
  g.addColorStop(0.54, '#cbcbcb')
  g.addColorStop(1, '#6a6a6a')
  ctx.fillStyle = g
  ctx.fill()

  ctx.save()
  ctx.clip()
  const shade = ctx.createLinearGradient(0, top, 0, base)
  shade.addColorStop(0, 'rgba(255,255,255,0.18)')
  shade.addColorStop(1, 'rgba(0,0,0,0.25)')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, w, h)
  ctx.strokeStyle = 'rgba(240,240,240,0.5)'
  ctx.lineWidth = 2
  for (let t = 0.12; t < 0.92; t += 0.075) {
    for (const side of [-1, 1]) {
      const y0 = top + t * L
      const x0 = mid(t)
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      ctx.quadraticCurveTo(x0 + side * half(t) * 0.5, y0 - L * 0.02, x0 + side * half(t - 0.06) * 1.05, y0 - L * 0.09)
      ctx.stroke()
    }
  }
  ctx.strokeStyle = 'rgba(236,236,236,0.8)'
  ctx.lineWidth = 4
  ctx.beginPath()
  for (let i = 0; i <= 40; i++) ctx.lineTo(mid(i / 40), top + (i / 40) * L)
  ctx.stroke()
  ctx.restore()

  ctx.strokeStyle = '#575757'
  ctx.lineWidth = 7
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(mid(1), base - 4)
  ctx.quadraticCurveTo(mid(1) + w * 0.05, (base + h) / 2, mid(1) - w * 0.03, h * 0.97)
  ctx.stroke()
  addGrain(ctx, w, h, 0.8)
  return c
}

/** Grayscale stone surface on a torn edge. */
export function stone(w: number, h: number, seed: number) {
  const [c, ctx] = canvas(w, h)
  const img = ctx.createImageData(w, h)
  const d = img.data
  const r = rng(seed)
  const n = (x: number, y: number) => fbm(x, y, seed, 6)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sx = x * 0.02
      const sy = y * 0.02
      const n0 = n(sx, sy)
      const gx = (n(sx + 0.02, sy) - n0) * 40
      const gy = (n(sx, sy + 0.02) - n0) * 40
      const crack = 1 - smoothstep(0, 0.025, Math.abs(fbm(x * 0.008, y * 0.008, seed + 3, 4) - 0.5))
      const g = clamp(0.56 + gx - gy + (fbm(x * 0.004, y * 0.004, seed + 9, 3) - 0.5) * 0.35 - crack * 0.3 + (r() - 0.5) * 0.06)
      const i = (y * w + x) * 4
      d[i] = d[i + 1] = d[i + 2] = g * 255
      d[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(torn(w, h, '#000', seed, { fiber: false, amp: 9 }), 0, 0)
  return c
}

// --- pencil paths, in page px -------------------------------------------------------------

type Pt = [number, number]

export function ellipsePoint(cx: number, cy: number, rx: number, ry: number, tilt: number, t: number): Pt {
  const ex = Math.cos(t) * rx
  const ey = Math.sin(t) * ry
  return [cx + ex * Math.cos(tilt) - ey * Math.sin(tilt), cy + ex * Math.sin(tilt) + ey * Math.cos(tilt)]
}

/** A loose hand-drawn loop, a little more than once around. */
export function loop(cx: number, cy: number, rx: number, ry: number, { turns = 1.12, tilt = 0, seed = 1, start = 0 } = {}): Pt[] {
  const r = rng(seed)
  const n = Math.round(120 * turns)
  const phase = r() * 6.28
  const pts: Pt[] = []
  for (let i = 0; i <= n; i++) {
    const t = start + (i / n) * turns * Math.PI * 2
    const k = 1 + 0.05 * Math.sin(3 * t + phase) + 0.04 * (i / n)
    const [x, y] = ellipsePoint(cx, cy, rx * k, ry * k, tilt, t)
    pts.push([x + (r() - 0.5) * 1.2, y + (r() - 0.5) * 1.2])
  }
  return pts
}

/** A wavy scribbled stroke from one point to another. */
export function scrawl(x1: number, y1: number, x2: number, y2: number, seed: number, amp = 10, waves = 3): Pt[] {
  const r = rng(seed)
  const len = Math.hypot(x2 - x1, y2 - y1)
  const nx = -(y2 - y1) / len
  const ny = (x2 - x1) / len
  const pts: Pt[] = []
  for (let i = 0; i <= 60; i++) {
    const t = i / 60
    const o = Math.sin(t * Math.PI * 2 * waves) * amp * (0.6 + 0.4 * Math.sin(t * 7)) + (r() - 0.5) * 1.5
    pts.push([x1 + (x2 - x1) * t + nx * o, y1 + (y2 - y1) * t + ny * o])
  }
  return pts
}

/** A quick underline that hooks back on itself. */
export function underline(x: number, y: number, w: number, seed: number): Pt[] {
  const r = rng(seed)
  const pts: Pt[] = []
  for (let i = 0; i <= 40; i++) {
    const t = i / 40
    pts.push([x + w * t, y + Math.sin(t * Math.PI) * -6 + (r() - 0.5) * 1.2])
  }
  for (let i = 1; i <= 16; i++) {
    const t = i / 16
    pts.push([x + w - w * 0.8 * t, y + 8 + 6 * t + (r() - 0.5) * 1.2])
  }
  return pts
}
