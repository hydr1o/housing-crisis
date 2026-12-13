/**
 * Visual 8, the price map ("The wave"): every municipality a block on a tilted map across the spread,
 * its height the average sale price and its colour how fast that price rose that year. A time slider
 * plays the years; the rise starts in Amsterdam and rolls outward. A switch shows rents on the same
 * map: what tenants pay (height) and the yearly rise (colour), which moves everywhere at once.
 *
 * Data: public/data/wave.json (scripts/data/v8-wave.py): CBS 83625, 85792, 85950, 83162.
 */
import { alpha, El, type Box } from '../page/elements'
import { HoverLayer } from './rent-sky'
import { ARCH, NARROW, NEWS7, say, wrap } from './visual7'

// --- data ------------------------------------------------------------------------------------------

interface Muni {
  id: string
  name: string
  prov: string
  cx: number
  cy: number
  km: number
  price: (number | null)[]
  rent: (number | null)[]
  rings: number[][]
}
interface Series {
  name: string
  years: Record<string, number>
  q?: Record<string, number>
}
export interface V8 {
  years: number[]
  rentYears: number[]
  m: Muni[]
  index: Record<string, Series>
  rentRise: Record<string, Series>
  wave: { bands: [number, number][]; n: number[]; rise: Record<string, (number | null)[]> }
  coast: number[][]
  rates: Record<string, number>
}

let data: V8 | null = null
let loading: Promise<void> | null = null
const waiting = new Set<El>()
function load(el: El) {
  if (data) return data
  waiting.add(el)
  loading ??= fetch(import.meta.env.BASE_URL + 'data/wave.json')
    .then((r) => r.json())
    .then((d: V8) => {
      data = d
      for (const e of waiting) e.invalidate()
      state.ready()
    })
  return null
}

export const BIG4 = ['GM0363', 'GM0599', 'GM0518', 'GM0344']
/** Places with so few sales that their average jumps from year to year. */
const FEW = new Set(['GM0088', 'GM0096', 'GM0060', 'GM0093', 'GM0277'])
export const BUY0 = 1996
export const BUY1 = 2025
export const RENT0 = 2015
export const RENT1 = 2024

// --- colour ----------------------------------------------------------------------------------------

export const PAPER = '#F4F0E8'
export const INK = '#2A2622'
export const INK2 = '#5E5850'
export const INK3 = '#948C80'
const NONE = '#D9D3C8'
/** The yearly rise: a cool grey-blue for falls, sand at nothing, deepening to oxblood. */
const STOPS: [number, [number, number, number]][] = [
  [-6, [143, 166, 191]],
  [0, [236, 226, 206]],
  [4, [242, 195, 139]],
  [8, [232, 137, 79]],
  [12, [200, 67, 43]],
  [16, [126, 36, 20]],
]
export const RAMP_TICKS = STOPS.map((s) => s[0])
export function heat(v: number): [number, number, number] {
  if (v <= STOPS[0][0]) return STOPS[0][1]
  for (let i = 1; i < STOPS.length; i++) {
    const [b, cb] = STOPS[i]
    if (v <= b) {
      const [a, ca] = STOPS[i - 1]
      const f = (v - a) / (b - a)
      return [0, 1, 2].map((j) => ca[j] + (cb[j] - ca[j]) * f) as [number, number, number]
    }
  }
  return STOPS[STOPS.length - 1][1]
}
const rgb = (c: [number, number, number], k = 1) => `rgb(${Math.round(c[0] * k)}, ${Math.round(c[1] * k)}, ${Math.round(c[2] * k)})`
const mixc = (a: [number, number, number], b: [number, number, number], t: number) => [0, 1, 2].map((j) => a[j] + (b[j] - a[j]) * t) as [number, number, number]

export const fmtEuro = (n: number) => `€${Math.round(n).toLocaleString('en-GB')}`
export const fmtK = (n: number) => (n >= 1e6 ? `€${(n / 1e6).toFixed(2)}m` : `€${Math.round(n / 1000)}k`)
export const signed = (v: number, d = 1) => `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(d)}%`

// --- the values shown -------------------------------------------------------------------------------

/** Price in a year (null if none). */
function priceIn(m: Muni, y: number) {
  return data ? m.price[y - data.years[0]] ?? null : null
}
/** The rise in a year, %, from the year before. */
export function riseIn(m: Muni, y: number) {
  const a = priceIn(m, y - 1)
  const b = priceIn(m, y)
  return a && b ? (b / a - 1) * 100 : null
}
/**
 * The colour's measure: the average yearly rise over the SPAN years to y. One year (the rise that
 * year) keeps the 2023 fall visible; three years smooth the noise of small places but hide it.
 */
export const SPAN = 1
export function trendIn(m: Muni, y: number) {
  const a = priceIn(m, y - SPAN)
  const b = priceIn(m, y)
  return a && b ? (Math.pow(b / a, 1 / SPAN) - 1) * 100 : null
}
function rentIn(m: Muni, y: number) {
  return data ? m.rent[y - data.rentYears[0]] ?? null : null
}
/** The rent rise that applied to a municipality: its own if a big city, else its province's. */
export function rentRiseIn(m: Muni, y: number) {
  if (!data) return null
  const s = data.rentRise[BIG4.includes(m.id) ? m.id : m.prov]
  return s?.years[String(y)] ?? null
}
export function rentRegion(m: Muni) {
  return data?.rentRise[BIG4.includes(m.id) ? m.id : m.prov]?.name ?? ''
}

/** Heights in world metres: the highest average price (€1.12m) stands about as tall as 40 km of map. */
const H_BUY = 24_000 / 1_150_000
const H_RENT = 24_000 / 1_000
const H_NONE = 500

// --- the state the map and its controls share ----------------------------------------------------------

type Mode = 'buy' | 'rent'
class WaveState {
  mode: Mode = 'buy'
  /** the year shown, fractional while moving; the year asked for */
  t = 2013
  target = 2013
  /** 0 = buy, 1 = rent, moving between */
  mix = 0
  /** heights grow from 0 in the opening */
  grow = 1
  hot: number | null = null
  playing = false
  private lastStep = 0
  private held = 0
  private last = -1
  private readonly els = new Set<El>()
  private readonly hotEls = new Set<{ hotChanged(): void }>()
  watch(el: El) {
    this.els.add(el)
  }
  watchHot(el: { hotChanged(): void }) {
    this.hotEls.add(el)
  }
  ready() {
    this.touch()
  }
  touch() {
    for (const e of this.els) e.invalidate()
  }
  get year() {
    return Math.round(this.t)
  }
  get range(): [number, number] {
    return this.mode === 'buy' ? [BUY0, BUY1] : [RENT0, RENT1]
  }
  go(year: number) {
    const [a, b] = this.range
    this.target = Math.max(a, Math.min(b, Math.round(year)))
    this.touch()
  }
  setMode(m: Mode) {
    if (m === this.mode) return
    this.mode = m
    this.go(this.target)
    this.touch()
  }
  play(on = !this.playing) {
    this.playing = on
    if (on && this.target >= this.range[1]) this.target = this.t = this.range[0]
    this.held = 0
    this.touch()
  }
  /** the page the pointer is on, where the card goes */
  hotSide: 0 | 1 = 0
  setHot(i: number | null, side: 0 | 1 = this.hotSide) {
    if (i === this.hot && side === this.hotSide) return
    this.hot = i
    this.hotSide = side
    for (const e of this.hotEls) e.hotChanged()
  }
  /** The spread's opening, run each frame before the rest (see waveSpread). */
  opening?: (time: number) => boolean
  /** Moves the shown year and the mode toward their targets; true if anything moved. */
  step(time: number) {
    if (time === this.last) return this.lastStep !== 0
    const dt = this.last < 0 ? 0 : Math.min(0.1, time - this.last)
    this.last = time
    let moved = this.opening?.(time) ?? false
    if (this.playing) {
      if (Math.abs(this.t - this.target) < 0.02) {
        this.held += dt
        if (this.held > 0.42) {
          this.held = 0
          if (this.target < this.range[1]) this.target++
          else this.playing = false
          moved = true
        }
      }
    }
    const d = this.target - this.t
    if (d !== 0) {
      this.t = Math.abs(d) < 0.003 ? this.target : this.t + d * (1 - Math.exp(-dt * 9))
      moved = true
    }
    const m = this.mode === 'rent' ? 1 : 0
    if (this.mix !== m) {
      const dm = m - this.mix
      this.mix = Math.abs(dm) < 0.004 ? m : this.mix + dm * (1 - Math.exp(-dt * 7))
      moved = true
    }
    this.lastStep = moved ? 1 : 0
    if (moved) this.touch()
    return moved
  }
}
export const state = new WaveState()

// --- projection ------------------------------------------------------------------------------------

/** The map turned so its long diagonal (Zeeland to Groningen) runs across, then laid back. */
const YAW = (20 * Math.PI) / 180
const PITCH = (52 * Math.PI) / 180
const DIST = 700_000
const C0 = [155_000, 463_000]

class Projection {
  k = 1
  ox = 0
  oy = 0
  private cy = Math.cos(YAW)
  private sy = Math.sin(YAW)
  private cp = Math.cos(PITCH)
  private sp = Math.sin(PITCH)
  /** a world point (RD metres, height z) to spread pixels; depth is larger further away */
  at(x: number, y: number, z: number, out: number[], o: number) {
    const dx = x - C0[0]
    const dy = y - C0[1]
    const X = dx * this.cy + dy * this.sy
    const Y = -dx * this.sy + dy * this.cy
    const up = Y * this.cp + z * this.sp
    const depth = Y * this.sp - z * this.cp
    const p = DIST / (DIST + depth)
    out[o] = this.ox + X * p * this.k
    out[o + 1] = this.oy - up * p * this.k
    return depth
  }
  /** The plane's normal direction toward the viewer, for a ring edge's outward normal (nx, ny). */
  facing(nx: number, ny: number) {
    return -(-nx * this.sy + ny * this.cy)
  }
  /** east-west component of an outward normal, after the turn (for light from the left) */
  side(nx: number, ny: number) {
    return nx * this.cy + ny * this.sy
  }
  fit(pts: number[][], box: Box, zTop: number) {
    this.k = 1
    this.ox = this.oy = 0
    let x0 = Infinity
    let x1 = -Infinity
    let y0 = Infinity
    let y1 = -Infinity
    const o = [0, 0]
    for (const r of pts)
      for (let i = 0; i < r.length; i += 2)
        for (const z of [0, zTop]) {
          this.at(r[i], r[i + 1], z, o, 0)
          x0 = Math.min(x0, o[0])
          x1 = Math.max(x1, o[0])
          y0 = Math.min(y0, o[1])
          y1 = Math.max(y1, o[1])
        }
    this.k = Math.min(box.w / (x1 - x0), box.h / (y1 - y0))
    this.ox = box.x + (box.w - (x1 - x0) * this.k) / 2 - x0 * this.k
    this.oy = box.y + (box.h - (y1 - y0) * this.k) / 2 - y0 * this.k
  }
}
export const proj = new Projection()

/** Where the map sits on the spread (both pages side by side, 2944 × 1472). */
export const MAP_BOX: Box = { x: 40, y: 150, w: 2440, h: 1250 }

// --- geometry computed once ---------------------------------------------------------------------------

interface Prism {
  m: Muni
  i: number
  /** base rings projected, and per ring the edge data */
  base: Float64Array[]
  edges: { face: Float32Array; shade: Uint8Array }[]
  depth: number
}
let prisms: Prism[] | null = null
let coast: Float64Array[] = []
function geometry() {
  if (prisms || !data) return prisms
  proj.fit(data.coast, MAP_BOX, 24_000)
  const o = [0, 0]
  coast = data.coast.map((r) => {
    const a = new Float64Array(r.length)
    for (let i = 0; i < r.length; i += 2) {
      proj.at(r[i], r[i + 1], 0, o, 0)
      a[i] = o[0]
      a[i + 1] = o[1]
    }
    return a
  })
  prisms = data.m.map((m, i) => {
    const base: Float64Array[] = []
    const edges: { face: Float32Array; shade: Uint8Array }[] = []
    for (const r of m.rings) {
      const n = r.length / 2
      const a = new Float64Array(r.length)
      for (let j = 0; j < r.length; j += 2) {
        proj.at(r[j], r[j + 1], 0, o, 0)
        a[j] = o[0]
        a[j + 1] = o[1]
      }
      base.push(a)
      let s = 0
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n
        s += r[2 * j] * r[2 * k + 1] - r[2 * k] * r[2 * j + 1]
      }
      const sign = s > 0 ? 1 : -1
      const face = new Float32Array(n)
      const shade = new Uint8Array(n)
      for (let j = 0; j < n; j++) {
        const k = (j + 1) % n
        const ex = r[2 * k] - r[2 * j]
        const ey = r[2 * k + 1] - r[2 * j + 1]
        const l = Math.hypot(ex, ey) || 1
        // outward normal of a counter-clockwise ring is (ey, -ex)
        const nx = (sign * ey) / l
        const ny = (-sign * ex) / l
        face[j] = proj.facing(nx, ny)
        const side = proj.side(nx, ny)
        shade[j] = side < -0.35 ? 0 : side > 0.35 ? 2 : 1
      }
      edges.push({ face, shade })
    }
    return { m, i, base, edges, depth: proj.at(m.cx, m.cy, 0, o, 0) }
  })
  prisms.sort((a, b) => b.depth - a.depth)
  return prisms
}

/** The height (world m) and colour of a municipality now. */
function look(m: Muni): { z: number; c: [number, number, number]; none: boolean } {
  const t = state.t
  const y0 = Math.floor(t)
  const f = t - y0
  const lerp = (a: number | null, b: number | null) => (a === null || b === null ? (f < 0.5 ? a : b) : a + (b - a) * f)
  // buy
  const yb = Math.max(BUY0, Math.min(BUY1, t))
  const b0 = Math.floor(yb)
  const fb = yb - b0
  const pb = (y: number) => priceIn(m, Math.min(BUY1, y))
  const priceNow = pb(b0) !== null && pb(b0 + 1) !== null ? pb(b0)! + (pb(b0 + 1)! - pb(b0)!) * fb : pb(Math.round(yb))
  const riseNow = (() => {
    const a = trendIn(m, b0)
    const b = trendIn(m, Math.min(BUY1, b0 + 1))
    return a !== null && b !== null ? a + (b - a) * fb : trendIn(m, Math.round(yb))
  })()
  // rent
  const yr = Math.max(RENT0, Math.min(RENT1, t))
  const r0 = Math.floor(yr)
  const fr = yr - r0
  const rr = (y: number) => rentIn(m, Math.min(RENT1, y))
  const rentNow = rr(r0) !== null && rr(r0 + 1) !== null ? rr(r0)! + (rr(r0 + 1)! - rr(r0)!) * fr : rr(Math.round(yr))
  const rq = (y: number) => rentRiseIn(m, Math.min(RENT1, y))
  const rRise = rq(r0) !== null && rq(r0 + 1) !== null ? rq(r0)! + (rq(r0 + 1)! - rq(r0)!) * fr : rq(Math.round(yr))
  void lerp
  void y0
  const mix = state.mix
  const zb = priceNow === null ? H_NONE : priceNow * H_BUY
  const zr = rentNow === null ? H_NONE : rentNow * H_RENT
  const cb = riseNow === null ? null : heat(riseNow)
  const cr = rRise === null ? null : heat(rRise)
  const none = mix < 0.5 ? cb === null || priceNow === null : cr === null || rentNow === null
  const c = cb && cr ? mixc(cb, cr, mix) : (mix < 0.5 ? cb : cr) ?? [217, 211, 200]
  return { z: (zb + (zr - zb) * mix) * state.grow, c, none }
}

// --- drawing ---------------------------------------------------------------------------------------

const SHADE = [0.9, 0.78, 0.66]
/** The top ring of each prism at the current heights, in spread px (for hit tests and the hover). */
const tops = new Map<number, Float64Array[]>()

function topRing(p: Prism, z: number) {
  const out: Float64Array[] = []
  const o = [0, 0]
  for (const r of p.m.rings) {
    const a = new Float64Array(r.length)
    for (let j = 0; j < r.length; j += 2) {
      proj.at(r[j], r[j + 1], z, o, 0)
      a[j] = o[0]
      a[j + 1] = o[1]
    }
    out.push(a)
  }
  return out
}

function ringPath(ctx: CanvasRenderingContext2D, a: Float64Array) {
  ctx.moveTo(a[0], a[1])
  for (let j = 2; j < a.length; j += 2) ctx.lineTo(a[j], a[j + 1])
  ctx.closePath()
}

let hatch: CanvasPattern | null = null as CanvasPattern | null
function hatchPattern(ctx: CanvasRenderingContext2D): CanvasPattern {
  if (hatch) return hatch
  const c = document.createElement('canvas')
  c.width = c.height = 8
  const g = c.getContext('2d')!
  g.fillStyle = NONE
  g.fillRect(0, 0, 8, 8)
  g.strokeStyle = 'rgba(42, 38, 34, 0.35)'
  g.lineWidth = 1
  g.beginPath()
  g.moveTo(-2, 10)
  g.lineTo(10, -2)
  g.stroke()
  hatch = ctx.createPattern(c, 'repeat')!
  return hatch
}

/** Draws the map's prisms that fall within [x0, x1] of the spread, back to front. */
function drawMap(ctx: CanvasRenderingContext2D, x0: number, x1: number) {
  const ps = geometry()
  if (!ps) return
  const o = [0, 0]
  tops.clear()
  for (const p of ps) {
    const { z, c, none } = look(p.m)
    const top = topRing(p, z)
    tops.set(p.i, top)
    // skip prisms off this page
    let lo = Infinity
    let hi = -Infinity
    for (const r of p.base) for (let j = 0; j < r.length; j += 2) (lo = Math.min(lo, r[j])), (hi = Math.max(hi, r[j]))
    if (hi < x0 - 4 || lo > x1 + 4) continue
    // walls facing the viewer, in three shades
    for (let s = 0; s < 3; s++) {
      ctx.beginPath()
      let any = false
      p.base.forEach((b, ri) => {
        const t = top[ri]
        const { face, shade } = p.edges[ri]
        const n = b.length / 2
        for (let j = 0; j < n; j++) {
          if (face[j] <= 0 || shade[j] !== s) continue
          const k = (j + 1) % n
          ctx.moveTo(b[2 * j], b[2 * j + 1])
          ctx.lineTo(b[2 * k], b[2 * k + 1])
          ctx.lineTo(t[2 * k], t[2 * k + 1])
          ctx.lineTo(t[2 * j], t[2 * j + 1])
          ctx.closePath()
          any = true
        }
      })
      if (any) {
        ctx.fillStyle = none ? rgb([217, 211, 200], SHADE[s]) : rgb(c, SHADE[s])
        ctx.fill()
      }
    }
    ctx.beginPath()
    for (const r of top) ringPath(ctx, r)
    ctx.fillStyle = none ? hatchPattern(ctx) : rgb(c)
    ctx.fill('evenodd')
    ctx.strokeStyle = 'rgba(42, 38, 34, 0.42)'
    ctx.lineWidth = 0.6
    ctx.stroke()
    void o
  }
}

/** The index of the prism whose top is under a spread point, front first. */
function pick(x: number, y: number) {
  const ps = geometry()
  if (!ps) return null
  for (let n = ps.length - 1; n >= 0; n--) {
    const top = tops.get(ps[n].i)
    if (!top) continue
    let inside = false
    for (const r of top) {
      for (let a = 0, b = r.length - 2; a < r.length; b = a, a += 2) {
        if (r[a + 1] > y !== r[b + 1] > y && x < ((r[b] - r[a]) * (y - r[a + 1])) / (r[b + 1] - r[a + 1]) + r[a]) inside = !inside
      }
    }
    if (inside) return ps[n].i
  }
  return null
}

/** One page's half of the map. Its box is the page; it draws the spread shifted by the page's offset. */
export class WaveMap extends El {
  constructor(private side: 0 | 1, w: number) {
    super({ x: 0, y: 0, w, h: 1472 })
    this.bleed = 0
    state.watch(this)
    this.ambient = (time) => state.step(time)
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
        if (!on) state.setHot(null)
      },
      move: (x, y) => state.setHot(pick(x + this.side * 1472, y), this.side),
    }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!load(this)) return
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, this.w, this.h)
    ctx.clip()
    ctx.translate(-this.side * 1472, 0)
    drawMap(ctx, this.side * 1472, this.side * 1472 + this.w)
    ctx.restore()
  }
}

// --- the hover: an outline on the block, and a card -------------------------------------------------

const CARD_W = 248
function sparkline(ctx: CanvasRenderingContext2D, m: Muni, x: number, y: number, w: number, h: number) {
  if (!data) return
  const ys = data.years
  const base = priceIn(m, 2013)
  const idx = data.index[BIG4.includes(m.id) ? m.id : m.prov]
  const ib = idx?.years['2013']
  const pts: [number, number][] = []
  const ipts: [number, number][] = []
  for (const yr of ys) {
    const v = priceIn(m, yr)
    if (v && base) pts.push([yr, (v / base) * 100])
    const iv = idx?.years[String(yr)]
    if (iv && ib) ipts.push([yr, (iv / ib) * 100])
  }
  const all = [...pts, ...ipts].map((p) => p[1])
  const lo = Math.min(...all, 50)
  const hi = Math.max(...all, 100)
  const X = (yr: number) => x + ((yr - ys[0]) / (ys[ys.length - 1] - ys[0])) * w
  const Y = (v: number) => y + h - ((v - lo) / (hi - lo)) * h
  ctx.strokeStyle = 'rgba(42, 38, 34, 0.12)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x, Math.round(Y(100)) + 0.5)
  ctx.lineTo(x + w, Math.round(Y(100)) + 0.5)
  ctx.stroke()
  const line = (p: [number, number][], color: string, width: number, dash: number[]) => {
    if (p.length < 2) return
    ctx.setLineDash(dash)
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    p.forEach(([a, b], i) => (i ? ctx.lineTo(X(a), Y(b)) : ctx.moveTo(X(a), Y(b))))
    ctx.stroke()
    ctx.setLineDash([])
  }
  line(ipts, INK3, 1.2, [3, 2])
  line(pts, INK, 1.6, [])
  const now = state.year
  const v = priceIn(m, now)
  if (v && base) {
    ctx.beginPath()
    ctx.arc(X(now), Y((v / base) * 100), 3, 0, Math.PI * 2)
    ctx.fillStyle = INK
    ctx.fill()
  }
  say(ctx, String(ys[0]), x, y + h + 12, ARCH(500, 10), INK3)
  say(ctx, String(ys[ys.length - 1]), x + w, y + h + 12, ARCH(500, 10), INK3, 'right')
}

function cardRows(m: Muni): { title: string; sub: string; rows: [string, string][]; notes: string[]; spark: boolean } {
  const y = state.year
  const notes: string[] = []
  if (state.mode === 'buy') {
    const p = priceIn(m, y)
    const r = riseIn(m, y)
    const p13 = priceIn(m, 2013)
    const rows: [string, string][] = []
    if (p) rows.push([`Average price, ${y}`, fmtEuro(p)])
    if (r !== null) rows.push([`Rise in ${y}`, signed(r)])
    const tr = trendIn(m, y)
    if (tr !== null && SPAN > 1) rows.push([`A year, ${y - SPAN}–${y}`, signed(tr)])
    if (p && p13 && y > 2013) rows.push(['Rise since 2013', signed((p / p13 - 1) * 100, 0)])
    if (r !== null && data) {
      const all = data.m.map((q) => riseIn(q, y)).filter((v): v is number => v !== null)
      const rank = all.filter((v) => v > r).length + 1
      rows.push(['Rank that year', `${rank} of ${all.length}`])
    }
    if (!p) {
      const first = data?.years.find((yr) => priceIn(m, yr))
      notes.push(first ? `No figure before ${first}: formed by a merger.` : 'No figure.')
    }
    if (FEW.has(m.id)) notes.push('Few homes sold here, so the average jumps.')
    return { title: m.name, sub: provName(m), rows, notes, spark: true }
  }
  const yr = Math.max(RENT0, Math.min(RENT1, y))
  const rent = rentIn(m, yr)
  const rr = rentRiseIn(m, yr)
  const rows: [string, string][] = []
  if (rent) rows.push([`Rent paid a month, ${yr}`, fmtEuro(rent)])
  if (rr !== null) rows.push([`Rent rise, ${rentRegion(m)}`, signed(rr)])
  if (!rent) notes.push('No figure for this municipality.')
  notes.push('Rent paid: average for tenant households, after rent allowance.')
  if (yr === 2024) notes.push('2024 figures are provisional.')
  return { title: m.name, sub: provName(m), rows, notes, spark: false }
}
function provName(m: Muni) {
  return data?.index[m.prov]?.name ?? ''
}

/** Measures (and with draw, paints) the card; returns its size. */
function card(ctx: CanvasRenderingContext2D, m: Muni, x: number, y: number, draw: boolean) {
  const c = cardRows(m)
  const pad = 12
  const noteLines = c.notes.flatMap((n) => wrap(n, ARCH(500, 11), CARD_W - 2 * pad))
  const h = pad + 16 + 16 + c.rows.length * 19 + (c.spark ? 88 : 0) + noteLines.length * 14 + pad
  if (!draw) return { w: CARD_W, h }
  ctx.beginPath()
  ctx.roundRect(x, y, CARD_W, h, 5)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = 'rgba(42, 38, 34, 0.16)'
  ctx.lineWidth = 1
  ctx.stroke()
  let cy = y + pad + 12
  say(ctx, c.title, x + pad, cy, ARCH(700, 14), INK)
  cy += 16
  say(ctx, c.sub, x + pad, cy, ARCH(500, 11.5), INK3)
  cy += 8
  for (const [l, v] of c.rows) {
    cy += 19
    say(ctx, l, x + pad, cy, ARCH(500, 12), INK2)
    say(ctx, v, x + CARD_W - pad, cy, ARCH(700, 12.5), INK, 'right')
  }
  if (c.spark) {
    cy += 14
    sparkline(ctx, m, x + pad, cy, CARD_W - 2 * pad, 34)
    cy += 66
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(x + pad, cy - 4)
    ctx.lineTo(x + pad + 14, cy - 4)
    ctx.stroke()
    say(ctx, 'average price', x + pad + 19, cy, ARCH(500, 10.5), INK2)
    ctx.setLineDash([3, 2])
    ctx.strokeStyle = INK3
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(x + pad + 104, cy - 4)
    ctx.lineTo(x + pad + 118, cy - 4)
    ctx.stroke()
    ctx.setLineDash([])
    say(ctx, 'CBS index, ' + (BIG4.includes(m.id) ? 'city' : 'province'), x + pad + 123, cy, ARCH(500, 10.5), INK2)
    say(ctx, '2013 = 100', x + CARD_W - pad, cy - 70, ARCH(500, 10), INK3, 'right')
  }
  cy += 4
  for (const l of noteLines) {
    cy += 14
    say(ctx, l, x + pad, cy, ARCH(500, 11), INK2)
  }
  return { w: CARD_W, h }
}

/**
 * The hover for one page: the pointed block outlined in ink, and its card beside the pointer side of
 * the block. A layer of its own, so pointing redraws only the block and the card.
 */
export class WaveHover extends HoverLayer {
  constructor(private side: 0 | 1, private limit: number) {
    super()
    state.watchHot(this)
  }
  hotChanged() {
    const i = state.hot
    const top = i === null ? null : tops.get(i)
    if (i === null || !top || !data) return this.place(null)
    const m = data.m[i]
    const off = this.side * 1472
    let x0 = Infinity
    let x1 = -Infinity
    let y0 = Infinity
    let y1 = -Infinity
    for (const r of top) for (let j = 0; j < r.length; j += 2) (x0 = Math.min(x0, r[j])), (x1 = Math.max(x1, r[j])), (y0 = Math.min(y0, r[j + 1])), (y1 = Math.max(y1, r[j + 1]))
    const own = state.hotSide === this.side
    const size = own ? card(measureCtx, m, 0, 0, false) : { w: 0, h: 0 }
    // the card goes right of the block, or left if it would run past the page's map area
    let cx = x1 + 18 - off
    if (cx + size.w > this.limit) cx = x0 - 18 - size.w - off
    cx = Math.max(16, cx)
    const cyy = Math.max(120, Math.min(1472 - 40 - size.h, (y0 + y1) / 2 - size.h / 2))
    const bx0 = (own ? Math.min(x0 - off, cx) : x0 - off) - 4
    const bx1 = (own ? Math.max(x1 - off, cx + size.w) : x1 - off) + 4
    const by0 = (own ? Math.min(y0, cyy) : y0) - 4
    const by1 = (own ? Math.max(y1, cyy + size.h) : y1) + 4
    if (bx1 < 0 || bx0 > 1472) return this.place(null)
    this.place({ x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 }, (ctx) => {
      ctx.translate(-bx0, -by0)
      ctx.save()
      ctx.translate(-off, 0)
      ctx.beginPath()
      for (const r of top) ringPath(ctx, r)
      ctx.strokeStyle = INK
      ctx.lineWidth = 2.2
      ctx.lineJoin = 'round'
      ctx.stroke()
      ctx.restore()
      if (own) card(ctx, m, cx, cyy, true)
    })
  }
}
const measureCtx = document.createElement('canvas').getContext('2d')!

// --- annotations on the map ---------------------------------------------------------------------------

interface Note {
  from: number
  to: number
  at: string
  text: string[]
  /** where the label sits relative to the block, in spread px */
  dx: number
  dy: number
}
/** Each note is true of the CBS price index for the region named (85792). */
const NOTES: Note[] = [
  { from: 2014, to: 2017, at: 'GM0363', text: ['Amsterdam first:', 'the fastest rise of any', 'region, 2014 to 2017'], dx: -40, dy: -190 },
  { from: 2019, to: 2021, at: 'GM0363', text: ['Amsterdam now', 'the slowest region,', '2019 to 2021'], dx: -40, dy: -190 },
  { from: 2020, to: 2020, at: 'GM0014', text: ['Groningen: the fastest', 'province in 2020'], dx: 30, dy: -150 },
  { from: 2021, to: 2022, at: 'GM0034', text: ['Flevoland: the fastest', 'province in 2021 and 2022'], dx: 150, dy: -150 },
  { from: 2023, to: 2023, at: 'GM0363', text: ['Down everywhere,', 'most around Amsterdam'], dx: -40, dy: -190 },
  { from: 2025, to: 2025, at: 'GM0363', text: ['Amsterdam: the slowest', 'region again'], dx: -40, dy: -190 },
]

/** The notes for the year shown, on both pages: a pen line from a dot on the block to the words. */
export class WaveNotes extends El {
  constructor(private side: 0 | 1, w: number) {
    super({ x: 0, y: 0, w, h: 1472 })
    this.bleed = 0
    this.hit = () => false
    state.watch(this)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!data || state.mode !== 'buy' || state.mix > 0.5) return
    const ps = geometry()
    if (!ps) return
    const y = state.t
    ctx.save()
    ctx.translate(-this.side * 1472, 0)
    for (const n of NOTES) {
      const a = Math.max(0, Math.min(1, 1 - Math.max(n.from - 0.5 - y, y - (n.to + 0.5)) * 2.5))
      if (a <= 0) continue
      const i = data.m.findIndex((m) => m.id === n.at)
      const m = data.m[i]
      const z = look(m).z
      const o = [0, 0]
      proj.at(m.cx, m.cy, z, o, 0)
      const lx = o[0] + n.dx
      const ly = o[1] + n.dy
      ctx.globalAlpha = alpha(a)
      ctx.strokeStyle = INK
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(o[0], o[1])
      ctx.quadraticCurveTo(o[0] + n.dx * 0.1, ly + 20, lx + (n.dx < 0 ? 0 : 0), ly + 8 + (n.text.length - 1) * 17)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(o[0], o[1], 3.2, 0, Math.PI * 2)
      ctx.fillStyle = INK
      ctx.fill()
      ctx.font = ARCH(700, 14)
      const tw = Math.max(...n.text.map((t, k) => ((ctx.font = k === 0 ? ARCH(700, 14) : ARCH(500, 13.5)), ctx.measureText(t).width)))
      const bx = n.dx < 0 ? lx - tw - 6 : lx - 6
      ctx.fillStyle = 'rgba(244, 240, 232, 0.9)'
      ctx.beginPath()
      ctx.roundRect(bx, ly - 16, tw + 12, n.text.length * 17 + 8, 4)
      ctx.fill()
      n.text.forEach((s, k) => say(ctx, s, lx, ly + k * 17 - (n.text.length - 1) * 0, k === 0 ? ARCH(700, 14) : ARCH(500, 13.5), INK, n.dx < 0 ? 'right' : 'left'))
    }
    ctx.restore()
  }
}

// --- the controls: the year, the slider, play, and buy / rent -------------------------------------------

/** The year in big numerals, a slider of the years, a play button, and the Buy / Rent switch. */
export class WaveControls extends El {
  private px = 0
  private py = 0
  private readonly TRACK_Y = 136
  constructor(box: Box) {
    super(box)
    this.bleed = 12
    state.watch(this)
    this.interaction = {
      cursor: 'pointer',
      move: (x, y) => {
        this.px = x
        this.py = y
      },
      click: () => this.press(),
      grab: (x, y) => {
        if (Math.abs(y - this.TRACK_Y) > 18) return false
        state.play(false)
        state.go(this.yearAt(x))
        return true
      },
      drag: (x) => state.go(this.yearAt(x)),
    }
  }
  private track() {
    const [a, b] = state.range
    return { x0: 44, x1: this.w - 8, a, b }
  }
  private yearAt(x: number) {
    const { x0, x1, a, b } = this.track()
    return a + ((x - x0) / (x1 - x0)) * (b - a)
  }
  private press() {
    const { px, py } = this
    if (py > this.TRACK_Y - 18 && py < this.TRACK_Y + 18) {
      if (px < 34) state.play()
      else {
        state.play(false)
        state.go(this.yearAt(px))
      }
      return
    }
    if (py < 40 && px > this.w - 190) state.setMode(px > this.w - 92 ? 'rent' : 'buy')
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    // buy / rent
    const sw = 184
    const sx = this.w - sw
    ctx.beginPath()
    ctx.roundRect(sx, 2, sw, 34, 17)
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.2
    ctx.stroke()
    const kx = sx + 2 + state.mix * (sw / 2 - 2)
    ctx.beginPath()
    ctx.roundRect(kx, 4, sw / 2 - 2, 30, 15)
    ctx.fillStyle = INK
    ctx.fill()
    const on = (m: number) => (Math.abs(state.mix - m) < 0.5 ? PAPER : INK)
    say(ctx, 'Buy', sx + sw / 4, 24, ARCH(700, 14), on(0), 'center')
    say(ctx, 'Rent', sx + (3 * sw) / 4, 24, ARCH(700, 14), on(1), 'center')
    // the year
    say(ctx, String(state.year), 0, 104, NARROW(700, 104), INK)
    say(ctx, state.mode === 'buy' ? 'Average sale prices' : 'Rents', 0, 2 + 22, ARCH(600, 13), INK2)
    // the slider
    const { x0, x1, a, b } = this.track()
    const X = (y: number) => x0 + ((y - a) / (b - a)) * (x1 - x0)
    const ty = this.TRACK_Y
    ctx.fillStyle = 'rgba(42, 38, 34, 0.25)'
    ctx.fillRect(x0, ty - 1, x1 - x0, 2)
    for (let y = a; y <= b; y++) {
      const major = y % 5 === 0 || y === a || y === b
      ctx.fillStyle = major ? INK2 : INK3
      ctx.fillRect(Math.round(X(y)) - 0.5, ty + 4, 1, major ? 8 : 4)
      if (major) say(ctx, String(y), X(y), ty + 26, ARCH(500, 11), INK2, 'center')
    }
    ctx.fillStyle = INK
    ctx.fillRect(x0, ty - 1.5, X(state.t) - x0, 3)
    ctx.beginPath()
    ctx.arc(X(state.t), ty, 8, 0, Math.PI * 2)
    ctx.fill()
    // play / pause
    ctx.beginPath()
    ctx.arc(14, ty, 14, 0, Math.PI * 2)
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.2
    ctx.stroke()
    ctx.fillStyle = INK
    if (state.playing) {
      ctx.fillRect(9, ty - 6, 3.5, 12)
      ctx.fillRect(15.5, ty - 6, 3.5, 12)
    } else {
      ctx.beginPath()
      ctx.moveTo(10, ty - 7)
      ctx.lineTo(20, ty)
      ctx.lineTo(10, ty + 7)
      ctx.closePath()
      ctx.fill()
    }
  }
}

// --- the wave in one picture: distance from Amsterdam by year ------------------------------------------

/**
 * Rows of distance from Amsterdam, columns of years, each cell the median rise of the municipalities
 * in that ring: the wave shows as the dark cells moving down the rows. The year shown is boxed.
 */
export class WaveStrip extends El {
  private hotCell: [number, number] | null = null
  constructor(box: Box) {
    super(box)
    this.bleed = 60
    state.watch(this)
    this.interaction = {
      cursor: 'pointer',
      move: (x, y) => {
        const c = this.cellAt(x, y)
        if (c?.[0] !== this.hotCell?.[0] || c?.[1] !== this.hotCell?.[1]) {
          this.hotCell = c
          this.invalidate()
        }
      },
      hover: (on) => {
        if (!on && this.hotCell) {
          this.hotCell = null
          this.invalidate()
        }
      },
      click: () => {
        if (this.hotCell) {
          state.setMode('buy')
          state.play(false)
          state.go(this.hotCell[0])
        }
      },
    }
  }
  private g() {
    const x0 = 66
    const years = BUY1 - 2005 + 1
    const cw = (this.w - x0) / years
    return { x0, top: 34, rh: 21, cw, first: 2005 }
  }
  private cellAt(x: number, y: number): [number, number] | null {
    const { x0, top, rh, cw, first } = this.g()
    const c = Math.floor((x - x0) / cw)
    const r = Math.floor((y - top) / rh)
    if (c < 0 || r < 0 || r > 4 || first + c > BUY1) return null
    return [first + c, r]
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (state.mix > 0.5) ctx.globalAlpha = alpha(0.4)
    say(ctx, state.mix > 0.5 ? 'For comparison, prices: how far from Amsterdam they rose fastest' : 'How far from Amsterdam prices rose fastest', 0, 13, ARCH(700, 14), INK)
    say(ctx, 'Median yearly rise of the municipalities in each ring', 0, 28, ARCH(500, 11.5), INK2)
    if (!data) return
    const { x0, top, rh, cw, first } = this.g()
    const bands = data.wave.bands
    bands.forEach(([lo, hi], r) => {
      say(ctx, r === bands.length - 1 ? `${lo}+ km` : `${lo}–${hi} km`, x0 - 8, top + r * rh + rh / 2 + 4, ARCH(500, 11), INK2, 'right')
      for (let y = first; y <= BUY1; y++) {
        const v = data!.wave.rise[String(y)]?.[r]
        ctx.fillStyle = v === null || v === undefined ? NONE : rgb(heat(v))
        ctx.fillRect(x0 + (y - first) * cw + 0.5, top + r * rh + 0.5, cw - 1, rh - 1)
      }
    })
    for (const y of [2005, 2010, 2015, 2020, 2025]) say(ctx, String(y), x0 + (y - first + 0.5) * cw, top + 5 * rh + 14, ARCH(500, 10.5), INK2, 'center')
    if (state.mode === 'buy' && state.year >= first) {
      ctx.strokeStyle = INK
      ctx.lineWidth = 2
      ctx.strokeRect(x0 + (state.year - first) * cw - 0.5, top - 1.5, cw + 1, 5 * rh + 3)
    }
    if (this.hotCell) {
      const [y, r] = this.hotCell
      const v = data.wave.rise[String(y)]?.[r]
      const [lo, hi] = bands[r]
      const label = `${y}, ${r === bands.length - 1 ? `${lo} km or more` : `${lo}–${hi} km`}: ${v === null || v === undefined ? 'no figure' : signed(v)}`
      ctx.font = ARCH(600, 12)
      const w = ctx.measureText(label).width + 16
      const cx = Math.max(0, Math.min(this.w - w, x0 + (y - first + 0.5) * cw - w / 2))
      const cy = top + r * rh - 30
      ctx.beginPath()
      ctx.roundRect(cx, cy, w, 24, 4)
      ctx.fillStyle = '#FFFFFF'
      ctx.fill()
      ctx.strokeStyle = 'rgba(42, 38, 34, 0.16)'
      ctx.lineWidth = 1
      ctx.stroke()
      say(ctx, label, cx + 8, cy + 16, ARCH(600, 12), INK)
    }
  }
}

// --- the moments: three short paragraphs, the one for the year shown in full ink ----------------------

interface Moment {
  from: number
  to: number
  head: string
  body: string
}
export class Moments extends El {
  constructor(box: Box, private items: Moment[], private rent: Moment) {
    super(box)
    state.watch(this)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    let y = 0
    const list = state.mix > 0.5 ? [this.rent] : this.items
    for (const it of list) {
      const lit = state.mix > 0.5 || (state.year >= it.from && state.year <= it.to)
      const c = lit ? INK : INK3
      say(ctx, it.head, 0, y + 15, ARCH(700, 15), c)
      y += 22
      for (const l of wrap(it.body, NEWS7(400, 16), this.w)) {
        y += 21
        say(ctx, l, 0, y, NEWS7(400, 16), c)
      }
      y += 18
    }
  }
}

// --- the key ------------------------------------------------------------------------------------------

export class WaveKey extends El {
  constructor(box: Box) {
    super(box)
    state.watch(this)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const buy = state.mix < 0.5
    say(ctx, buy ? 'Colour: how much the average sale price rose that year' : 'Colour: rent rise to 1 July, by province and big city', 0, 12, ARCH(700, 12.5), INK)
    const w = this.w
    const x0 = 0
    const lo = RAMP_TICKS[0]
    const hi = RAMP_TICKS[RAMP_TICKS.length - 1]
    for (let i = 0; i < w; i++) {
      ctx.fillStyle = rgb(heat(lo + ((hi - lo) * i) / w))
      ctx.fillRect(x0 + i, 20, 1.2, 12)
    }
    for (const t of RAMP_TICKS) say(ctx, `${t > 0 ? '+' : t < 0 ? '−' : ''}${Math.abs(t)}%${t === hi ? '+' : ''}`, x0 + ((t - lo) / (hi - lo)) * w, 46, ARCH(500, 10.5), INK2, t === lo ? 'left' : t === hi ? 'right' : 'center')
    say(ctx, buy ? 'Height: the average sale price' : 'Height: rent paid a month, after rent allowance', 0, 72, ARCH(700, 12.5), INK)
    say(ctx, buy ? 'the tallest, Bloemendaal in 2022: €1.12m' : 'from about €420 to €900 a month in 2024', 0, 88, ARCH(500, 11.5), INK2)
    ctx.fillStyle = hatchPattern(ctx)
    ctx.fillRect(0, 100, 22, 12)
    say(ctx, buy ? 'No figure: municipalities formed by a merger, before it' : 'No figure for that municipality', 30, 110, ARCH(500, 11.5), INK2)
  }
}

// development: the state, for checks from the console and headless tests
if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__wave = state

// --- how to read the map ------------------------------------------------------------------------------

/** One block drawn large, with what its height and colour mean, and what to do. */
export class HowToRead extends El {
  constructor(box: Box) {
    super(box)
    this.hit = () => false
    state.watch(this)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const buy = state.mix < 0.5
    say(ctx, 'How to read the map', 0, 16, ARCH(700, 15), INK)
    // a block: front, side and top
    const bx = 8
    const by = 52
    const bw = 70
    const bh = 78
    const d = 26
    const c = heat(buy ? 9 : 4)
    ctx.fillStyle = rgb(c, 0.78)
    ctx.fillRect(bx, by + d, bw, bh)
    ctx.beginPath()
    ctx.moveTo(bx + bw, by + d)
    ctx.lineTo(bx + bw + d * 0.9, by)
    ctx.lineTo(bx + bw + d * 0.9, by + bh)
    ctx.lineTo(bx + bw, by + d + bh)
    ctx.closePath()
    ctx.fillStyle = rgb(c, 0.66)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(bx, by + d)
    ctx.lineTo(bx + d * 0.9, by)
    ctx.lineTo(bx + bw + d * 0.9, by)
    ctx.lineTo(bx + bw, by + d)
    ctx.closePath()
    ctx.fillStyle = rgb(c)
    ctx.fill()
    ctx.strokeStyle = 'rgba(42, 38, 34, 0.5)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    // height arrow
    const ax = bx - 0
    ctx.strokeStyle = INK
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(bx + bw + d + 14, by + 2)
    ctx.lineTo(bx + bw + d + 14, by + bh - 2)
    ctx.stroke()
    void ax
    const tx = bx + bw + d + 30
    say(ctx, 'Height', tx, by + 14, ARCH(700, 13), INK)
    say(ctx, buy ? 'the average price of a home' : 'rent paid a month', tx, by + 30, ARCH(500, 12.5), INK2)
    say(ctx, buy ? 'sold that year' : 'after rent allowance', tx, by + 45, ARCH(500, 12.5), INK2)
    say(ctx, 'Colour', tx, by + 72, ARCH(700, 13), INK)
    say(ctx, buy ? 'how much that price rose' : 'how much rents rose', tx, by + 88, ARCH(500, 12.5), INK2)
    say(ctx, buy ? 'on the year before' : 'that July', tx, by + 103, ARCH(500, 12.5), INK2)
    say(ctx, 'One block for each of the 342 municipalities. Play the years,', 0, by + bh + d + 34, ARCH(500, 12.5), INK2)
    say(ctx, 'or drag the slider; point at a block for its figures.', 0, by + bh + d + 50, ARCH(500, 12.5), INK2)
  }
}

// --- the views behind the doors ---------------------------------------------------------------------

function viewHead(ctx: CanvasRenderingContext2D, title: string, text: string, w: number) {
  say(ctx, title, 0, 22, ARCH(700, 21), INK)
  let y = 30
  for (const l of wrap(text, NEWS7(400, 16), w)) {
    y += 21
    say(ctx, l, 0, y, NEWS7(400, 16), INK)
  }
  return y + 18
}

/** Mortgage rates against the yearly change in prices, 2018 to now. */
export class FallView extends El {
  constructor(box: Box) {
    super(box)
    this.hit = () => false
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!load(this) || !data) return
    const w = this.w
    let y = viewHead(
      ctx,
      'Why did prices fall in 2023?',
      'The rate on a new mortgage rose from 1.65% in September 2021 to 4.13% in November 2023. At a higher rate the same income borrows less. Prices peaked in the third quarter of 2022 and were 5.8% lower by the second quarter of 2023. By the end of 2024 they were rising 11% a year again.',
      w,
    )
    const x0 = 44
    const x1 = w - 10
    const t0 = 2018
    const t1 = 2026.75
    const X = (t: number) => x0 + ((t - t0) / (t1 - t0)) * (x1 - x0)
    // rates
    say(ctx, 'Rate on a new mortgage, the Netherlands, %', 0, y + 4, ARCH(700, 12.5), INK)
    const r0 = y + 18
    const rh = 120
    const RY = (v: number) => r0 + rh - (v / 5) * rh
    for (const v of [0, 1, 2, 3, 4, 5]) {
      ctx.fillStyle = v === 0 ? 'rgba(42, 38, 34, 0.45)' : 'rgba(42, 38, 34, 0.1)'
      ctx.fillRect(x0, Math.round(RY(v)), x1 - x0, 1)
      say(ctx, `${v}%`, x0 - 6, RY(v) + 4, ARCH(500, 10.5), INK2, 'right')
    }
    const pts = Object.entries(data.rates)
      .map(([k, v]) => [Number(k.slice(0, 4)) + (Number(k.slice(5, 7)) - 0.5) / 12, v] as [number, number])
      .filter(([t]) => t >= t0)
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.beginPath()
    pts.forEach(([t, v], i) => (i ? ctx.lineTo(X(t), RY(v)) : ctx.moveTo(X(t), RY(v))))
    ctx.stroke()
    const mark = (t: number, v: number, label: string, align: CanvasTextAlign, dy: number) => {
      ctx.beginPath()
      ctx.arc(X(t), RY(v), 3.5, 0, Math.PI * 2)
      ctx.fillStyle = INK
      ctx.fill()
      say(ctx, label, X(t) + (align === 'right' ? -8 : align === 'left' ? 8 : 0), RY(v) + dy, ARCH(700, 11.5), INK, align)
    }
    mark(2021 + 8.5 / 12, 1.65, '1.65%, Sep 2021', 'center', 18)
    mark(2023 + 10.5 / 12, 4.13, '4.13%, Nov 2023', 'center', -10)
    y = r0 + rh + 34
    // prices, change on a year earlier, by quarter
    say(ctx, 'House prices, change on a year earlier, by quarter (CBS index), %', 0, y, ARCH(700, 12.5), INK)
    const p0 = y + 16
    const ph = 150
    const lo = -8
    const hi = 22
    const PY = (v: number) => p0 + ph - ((v - lo) / (hi - lo)) * ph
    for (const v of [-5, 0, 5, 10, 15, 20]) {
      ctx.fillStyle = v === 0 ? 'rgba(42, 38, 34, 0.45)' : 'rgba(42, 38, 34, 0.1)'
      ctx.fillRect(x0, Math.round(PY(v)), x1 - x0, 1)
      say(ctx, `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%`, x0 - 6, PY(v) + 4, ARCH(500, 10.5), INK2, 'right')
    }
    const q = data.index.NL01.q ?? {}
    const bw = ((x1 - x0) / (t1 - t0)) * 0.25 * 0.8
    for (const [k, v] of Object.entries(q)) {
      const yr = Number(k.slice(0, 4))
      const qq = Number(k.slice(5))
      const prev = q[`${yr - 1}Q${qq}`]
      const t = yr + (qq - 0.5) / 4
      if (t < t0 || !prev) continue
      const ch = (v / prev - 1) * 100
      ctx.fillStyle = rgb(heat(ch))
      const ya = PY(Math.max(0, ch))
      const yb = PY(Math.min(0, ch))
      ctx.fillRect(X(t) - bw / 2, ya, bw, Math.max(1, yb - ya))
    }
    say(ctx, '+20.0%, Q1 2022', X(2022.125) + 10, PY(20) + 4, ARCH(700, 11.5), INK)
    say(ctx, '−5.4%, Q2 2023', X(2023.375), PY(-5.4) + 16, ARCH(700, 11.5), INK, 'center')
    for (let t = 2018; t <= 2026; t += 2) say(ctx, String(t), X(t + 0.5), p0 + ph + 16, ARCH(500, 10.5), INK2, 'center')
    say(ctx, 'Sources: ECB, interest rates on new loans for house purchase (MIR); CBS, price index of existing homes (85792).', 0, p0 + ph + 40, ARCH(400, 10.5), INK2)
  }
}

/** The average sale price against the CBS index, in the four cities where CBS publishes both. */
export class AverageView extends El {
  constructor(box: Box) {
    super(box)
    this.hit = () => false
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!load(this) || !data) return
    const d = data
    const w = this.w
    const y = viewHead(
      ctx,
      'Is an average price fair?',
      'Not quite. An average moves with which homes happen to sell, and CBS says its change is no measure of how prices develop. Its index compares sales with the official value of every home. Where CBS publishes both, in the four big cities, they tell the same story; since 2013 the average rose a little less in Den Haag and Utrecht.',
      w,
    )
    const cols = 2
    const gap = 30
    const cw = (w - gap) / cols
    const ch = 132
    BIG4.forEach((id, i) => {
      const m = d.m.find((q) => q.id === id)!
      const s = d.index[id]
      const cx = (i % cols) * (cw + gap)
      const cy = y + Math.floor(i / cols) * (ch + 46)
      say(ctx, s.name.replace(' (city)', ''), cx, cy + 12, ARCH(700, 13), INK)
      const top = cy + 22
      const X = (yr: number) => cx + ((yr - 1995) / 30) * (cw - 52)
      const b = priceIn(m, 2013)!
      const ib = s.years['2013']
      const Y = (v: number) => top + ch - (v / 270) * ch
      for (const v of [0, 100, 200]) {
        ctx.fillStyle = v === 100 ? 'rgba(42, 38, 34, 0.3)' : 'rgba(42, 38, 34, 0.1)'
        ctx.fillRect(cx, Math.round(Y(v)), cw - 52, 1)
      }
      const series = (get: (yr: number) => number | null, color: string, dash: number[], width: number) => {
        ctx.setLineDash(dash)
        ctx.strokeStyle = color
        ctx.lineWidth = width
        ctx.beginPath()
        let on = false
        for (let yr = 1995; yr <= 2025; yr++) {
          const v = get(yr)
          if (v === null) continue
          on ? ctx.lineTo(X(yr), Y(v)) : ctx.moveTo(X(yr), Y(v))
          on = true
        }
        ctx.stroke()
        ctx.setLineDash([])
      }
      series((yr) => (s.years[String(yr)] ? (s.years[String(yr)] / ib) * 100 : null), INK3, [4, 3], 1.6)
      series((yr) => (priceIn(m, yr) ? (priceIn(m, yr)! / b) * 100 : null), INK, [], 2)
      const ea = (priceIn(m, 2025)! / b) * 100
      const ei = (s.years['2025'] / ib) * 100
      const sep = Math.abs(Y(ea) - Y(ei)) < 14 ? 7 : 0
      say(ctx, `×${(ea / 100).toFixed(2)}`, X(2025) + 6, Y(ea) + 4 + (ea >= ei ? -sep : sep), ARCH(700, 11.5), INK)
      say(ctx, `×${(ei / 100).toFixed(2)}`, X(2025) + 6, Y(ei) + 4 + (ei > ea ? -sep : sep), ARCH(600, 11.5), INK3)
      say(ctx, '1995', cx, top + ch + 14, ARCH(500, 10), INK3)
      say(ctx, '2013', X(2013), top + ch + 14, ARCH(500, 10), INK3, 'center')
      say(ctx, '2025', X(2025), top + ch + 14, ARCH(500, 10), INK3, 'center')
    })
    const ky = y + 2 * (ch + 46) + 4
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(0, ky - 4)
    ctx.lineTo(18, ky - 4)
    ctx.stroke()
    say(ctx, 'average sale price', 24, ky, ARCH(500, 11.5), INK2)
    ctx.setLineDash([4, 3])
    ctx.strokeStyle = INK3
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(140, ky - 4)
    ctx.lineTo(158, ky - 4)
    ctx.stroke()
    ctx.setLineDash([])
    say(ctx, 'CBS price index; both 2013 = 100; ×: 2025 against 2013', 164, ky, ARCH(500, 11.5), INK2)
    say(ctx, 'Sources: CBS, average sale prices (83625) and price index (85792) of existing homes.', 0, ky + 22, ARCH(400, 10.5), INK2)
  }
}
