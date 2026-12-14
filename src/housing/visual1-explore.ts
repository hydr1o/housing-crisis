import * as d3 from 'd3'
import { El } from '../page/elements'
import { PAGE_H, PAGE_W } from '../page/PageCanvas'
import { C, sans, serif } from './canvas/theme'
import { BLUE, densityColor } from './visual1'

/**
 * Visual 1's explorable map. The map starts small on the right page; hovering near it tilts it
 * toward the pointer and draws the Randstad in red; a click carries it across the spine to fill
 * the left page (the story there fades away, the title stays). Opened, hovering a municipality
 * fills a panel on the right page and slots the municipality into the EU bar chart where its
 * density would rank. "Back", or Escape, returns everything.
 *
 * The map is drawn by one element on each page, in spread coordinates (the left page is x 0 to
 * PAGE_W, the right PAGE_W to 2 PAGE_W), each clipped to its own page: so it can slide across.
 */

type Rect = { x: number; y: number; w: number; h: number }
interface Figures {
  people: number
  households: number
  homes: number
  land: number
  density: number
}
interface Muni extends Figures {
  id: string
  name: string
  province: string
  rings: number[][]
  box: [number, number, number, number]
  rank: number
}
interface Country {
  geo: string
  name: string
  density: number
}
interface Data {
  nl: Figures
  munis: Muni[]
  provinces: number[][]
  coast: number[][]
  bounds: [number, number, number, number]
  eu: Country[]
  euAverage: number
}

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const DURATION = REDUCED ? 1 : 620
const RED = '#c8432b'
const PALE = '#CBD5E5'
const NL_SOFT = '#7f9dd4'

const fmt = d3.format(',')
const clamp01 = (t: number) => Math.max(0, Math.min(1, t))
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const ordinal = (n: number) => {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}
const display = (name: string) => (name === "'s-Gravenhage" ? 'The Hague' : name.replace(/'/g, '’'))

// --- data ----------------------------------------------------------------------------------

let data: Data | null = null
let loading: Promise<Data> | null = null
function load(): Promise<Data> {
  loading ??= Promise.all([fetch(import.meta.env.BASE_URL + 'data/nl-map-2025.json').then((r) => r.json()), fetch(import.meta.env.BASE_URL + 'data/v1.json').then((r) => r.json())]).then(([map, v1]) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
    for (const l of map.coast as number[][])
      for (let i = 0; i < l.length; i += 2) {
        x0 = Math.min(x0, l[i])
        x1 = Math.max(x1, l[i])
        y0 = Math.min(y0, l[i + 1])
        y1 = Math.max(y1, l[i + 1])
      }
    const munis: Muni[] = map.municipalities.map((m: Omit<Muni, 'box' | 'rank'>) => {
      let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity
      for (const r of m.rings)
        for (let i = 0; i < r.length; i += 2) {
          a = Math.min(a, r[i])
          c = Math.max(c, r[i])
          b = Math.min(b, r[i + 1])
          d = Math.max(d, r[i + 1])
        }
      return { ...m, box: [a, b, c, d], rank: 0 }
    })
    ;[...munis].sort((p, q) => q.density - p.density).forEach((m, i) => (m.rank = i + 1))
    data = { nl: map.nl, munis, provinces: map.provinces, coast: map.coast, bounds: [x0, y0, x1, y1], eu: v1.eu, euAverage: v1.euAverage }
    touch()
    return data
  })
  return loading
}

/** The municipality under a point of the national grid (metres). */
function muniAt(x: number, y: number): Muni | null {
  if (!data) return null
  for (const m of data.munis) {
    const [a, b, c, d] = m.box
    if (x < a || x > c || y < b || y > d) continue
    let inside = false
    for (const r of m.rings)
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        const yi = r[i + 1], yj = r[j + 1]
        if (yi > y !== yj > y && x < ((r[j] - r[i]) * (y - yi)) / (yj - yi) + r[i]) inside = !inside
      }
    if (inside) return m
  }
  return null
}

// --- shared state ----------------------------------------------------------------------------

const state = {
  /** the open/closed animation: from, to and when it started */
  from: 0,
  to: 0,
  start: -1e9,
  closed: { x: 0, y: 0, w: 1, h: 1 } as Rect,
  open: { x: 0, y: 0, w: 1, h: 1 } as Rect,
  /** closed map: pointer on or near it, where (spread units), and the smoothed tilt */
  near: false,
  pointer: [0, 0] as [number, number],
  tilt: [0, 0] as [number, number],
  /** the Randstad loop, 0 to 1 drawn */
  loop: 0,
  /** opened map: the municipality last pointed at (it stays until another one is) */
  muni: null as Muni | null,
  /** whether the pointer is on that municipality now, not on water or off the map */
  over: false,
  /** page scale last drawn at, for warming the large map ahead of a click */
  texel: 1,
  last: 0,
  moving: false,
  /** when the shared animation last moved: both halves redraw for a moment after, whichever ticked it */
  movedAt: -1e9,
  els: new Set<El>(),
  /** the way back's box: the opened map leaves it to the link */
  back: { x: 0, y: 0, w: 0, h: 0 } as Rect,
  /** what a zoomed map must leave uncovered on its page: the title and the way back, the key */
  clear: [] as Rect[],
}

// --- zooming the opened map ------------------------------------------------------------------

/** The opened map's zoom: a point p of the map as it lies shows at p * k + (dx, dy), inside
 * state.open. Positions zoom; lines and labels keep their size, so it reads as a closer map,
 * not a bigger picture. */
const zoom = { k: 1, dx: 0, dy: 0 }
const isZoomed = () => zoom.k > 1
const toZoom = ([x, y]: [number, number]): [number, number] => [x * zoom.k + zoom.dx, y * zoom.k + zoom.dy]
const fromZoom = (x: number, y: number): [number, number] => [(x - zoom.dx) / zoom.k, (y - zoom.dy) / zoom.k]
const inOpen = (x: number, y: number) => {
  const r = state.open
  const within = (b: Rect) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h
  if (within(state.back) || (isZoomed() && state.clear.some(within))) return false
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h
}
function clampZoom() {
  if (zoom.k <= 1.0001) return Object.assign(zoom, { k: 1, dx: 0, dy: 0 })
  const { x, y, w, h } = state.open
  zoom.dx = Math.min(x - x * zoom.k, Math.max(x + w - (x + w) * zoom.k, zoom.dx))
  zoom.dy = Math.min(y - y * zoom.k, Math.max(y + h - (y + h) * zoom.k, zoom.dy))
}
function zoomBy(f: number, px: number, py: number) {
  const k = Math.max(1, Math.min(10, zoom.k * f))
  const r = k / zoom.k
  zoom.dx = px - (px - zoom.dx) * r
  zoom.dy = py - (py - zoom.dy) * r
  zoom.k = k
  clampZoom()
  touch()
}
function resetZoom() {
  Object.assign(zoom, { k: 1, dx: 0, dy: 0 })
  touch()
}
/** "Whole country": the way back from a zoom, in the opened map's lower right corner. */
let resetPill: Rect | null = null

/** How open the map is, 0 (small, right page) to 1 (left page), eased. */
export function openness(now = performance.now()) {
  return lerp(state.from, state.to, ease(clamp01((now - state.start) / DURATION)))
}
const transitioning = (now = performance.now()) => now - state.start < DURATION + 50

function touch() {
  for (const el of state.els) el.invalidate()
}

function setOpen(open: boolean) {
  const now = performance.now()
  state.from = openness(now)
  state.to = open ? 1 : 0
  state.start = now
  state.near = false
  if (!open) {
    state.muni = null
    Object.assign(zoom, { k: 1, dx: 0, dy: 0 })
  }
  touch()
}

if (typeof window !== 'undefined')
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.to === 1) setOpen(false)
  })

/** Steps the hover animations, once per frame however many elements ask. */
function tick(now = performance.now()) {
  if (now - state.last < 4) return state.moving
  const dt = Math.min(0.05, (now - state.last) / 1000)
  state.last = now
  const closed = openness(now) === 0 && state.to === 0
  let moving = false

  // tilt toward the pointer: the side it's on sinks away, as if pressed
  let tx = 0, ty = 0
  if (closed && state.near && data && !REDUCED) {
    const f = fit(state.closed)
    tx = Math.max(-1, Math.min(1, (state.pointer[0] - (f.x + f.w / 2)) / (f.w / 2)))
    ty = Math.max(-1, Math.min(1, (state.pointer[1] - (f.y + f.h / 2)) / (f.h / 2)))
  }
  const k = 1 - Math.exp(-dt * 9)
  for (const [i, t] of [tx, ty].entries()) {
    const next = state.tilt[i] + (t - state.tilt[i]) * k
    if (Math.abs(next - t) > 0.002) moving = true
    state.tilt[i] = Math.abs(next - t) > 0.002 ? next : t
  }

  // the Randstad loop draws itself in while the pointer is near, and lifts away after
  const want = closed && state.near ? 1 : 0
  if (state.loop !== want) {
    state.loop = want > state.loop ? Math.min(1, state.loop + dt / 0.9) : Math.max(0, state.loop - dt / 0.3)
    moving = true
  }
  state.moving = moving
  if (moving) state.movedAt = now
  return moving
}

/** Fades elements with the map: the story out as it opens, the explorer's furniture in. */
export function fadeWithMap(els: El[], show: 'closed' | 'open') {
  for (const el of els) {
    const opacity = () => {
      const k = openness()
      // the story clears in the first half of the move, the explorer arrives in the second
      return show === 'closed' ? 1 - clamp01(k * 1.8) : clamp01((k - 0.45) / 0.55)
    }
    el.set({ opacity: opacity(), ty: 0 })
    const own = el.ambient
    el.ambient = (t) => {
      const busy = own?.(t) ?? false
      const o = opacity()
      if (el.v('opacity') === o) return busy
      el.set({ opacity: o, ty: (1 - o) * (show === 'closed' ? -10 : 10) })
      return true
    }
  }
}

/**
 * Fades elements out as the opened map is zoomed in, past about 1.5×, and back as it zooms out:
 * the title gives way to a close map. Eased, as the zoom goes in steps.
 */
export function fadeWithZoom(els: El[]) {
  for (const el of els) {
    let want = 1
    const own = el.ambient
    el.ambient = (t) => {
      const busy = own?.(t) ?? false
      const k = state.to === 1 ? zoom.k : 1
      const next = 1 - clamp01((k - 1.4) / 0.9)
      if (next === want) return busy
      want = next
      el.to({ opacity: next }, 280, 1)
      return true
    }
  }
}

// --- the map ---------------------------------------------------------------------------------

type Box = Rect & { s: number }

/** The map's drawn box inside a rect: the country fitted, centred. */
function fit(r: Rect): Box {
  const [x0, y0, x1, y1] = data!.bounds
  const s = Math.min(r.w / (x1 - x0), r.h / (y1 - y0))
  const w = (x1 - x0) * s
  const h = (y1 - y0) * s
  return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h, s }
}

/** How far the opened map leans back, and the eye's distance: it lies on the page like a sheet
 * pushed away, hinged on its bottom edge, so the north recedes into the space beside the title. */
const PITCH = 0.34
const FOCAL = 1900

/** The opened map, before it leans back: as wide as its rect, standing on the rect's bottom edge.
 * (Leaning back shortens it, so it may start above the rect: the rect is where it ends up.) */
function fitOpen(): Box {
  const [x0, y0, x1, y1] = data!.bounds
  const r = state.open
  const s = r.w / (x1 - x0)
  const h = (y1 - y0) * s
  return { x: r.x, y: r.y + r.h - h, w: r.w, h, s }
}
const boxAt = (k: number): Box => {
  const a = fit(state.closed)
  if (k <= 0) return a
  const b = fitOpen()
  return { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k), s: lerp(a.s, b.s, k) }
}

/** Projects a point of the flat map (page units) as the map now lies: leaning back by `pitch`
 * about its bottom edge, then tilted toward the pointer by (rx, ry) about its centre. */
function projector(f: Box, pitch: number, rx = 0, ry = 0) {
  const cx = f.x + f.w / 2
  const base = f.y + f.h
  const sp = Math.sin(pitch), cp = Math.cos(pitch)
  // the hover tilt turns about the middle of the leaned map
  const cy = base - (f.h / 2) * cp
  return (x: number, y: number): [number, number] => {
    let X = x - cx
    let Y = y - base
    const s = FOCAL / (FOCAL - Y * sp)
    X *= s
    Y = base + Y * cp * s - cy
    if (rx === 0 && ry === 0) return [cx + X, cy + Y]
    const z = X * Math.sin(ry) + Y * Math.sin(rx)
    const t = 1500 / (1500 + z)
    return [cx + X * Math.cos(ry) * t, cy + Y * Math.cos(rx) * t]
  }
}

/** The inverse of the opened map's projection: a page point back to the national grid. */
function unproject(px: number, py: number): [number, number] {
  const f = fitOpen()
  const cx = f.x + f.w / 2
  const base = f.y + f.h
  const sp = Math.sin(PITCH), cp = Math.cos(PITCH)
  const v = py - base
  const Y = (v * FOCAL) / (FOCAL * cp + v * sp)
  const s = FOCAL / (FOCAL - Y * sp)
  const X = (px - cx) / s
  const [x0, , , y1] = data!.bounds
  return [x0 + (cx + X - f.x) / f.s, y1 - (base + Y - f.y) / f.s]
}

/** The base map (fills, borders, coast) rendered once per size, in its own pixels. */
const caches = new Map<number, HTMLCanvasElement>()
function baseMap(widthPx: number): HTMLCanvasElement {
  const key = Math.max(64, Math.round(widthPx / 16) * 16)
  let c = caches.get(key)
  if (c) return c
  const d = data!
  const [x0, y0, x1, y1] = d.bounds
  const s = key / (x1 - x0)
  c = document.createElement('canvas')
  c.width = key
  c.height = Math.ceil((y1 - y0) * s)
  const ctx = c.getContext('2d')!
  // line widths in page units, at the size this cache is drawn
  const unit = key / 700
  const path = (pts: number[], close: boolean) => {
    ctx.moveTo((pts[0] - x0) * s, (y1 - pts[1]) * s)
    for (let i = 2; i < pts.length; i += 2) ctx.lineTo((pts[i] - x0) * s, (y1 - pts[i + 1]) * s)
    if (close) ctx.closePath()
  }
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const m of d.munis) {
    ctx.beginPath()
    for (const r of m.rings) path(r, true)
    ctx.fillStyle = densityColor(m.density)
    ctx.fill('evenodd')
  }
  ctx.beginPath()
  for (const m of d.munis) for (const r of m.rings) path(r, true)
  ctx.strokeStyle = 'rgba(70, 90, 125, 0.28)'
  ctx.lineWidth = 0.35 * unit
  ctx.stroke()
  ctx.beginPath()
  for (const l of d.provinces) path(l, false)
  ctx.strokeStyle = C.ink2
  ctx.lineWidth = 0.7 * unit
  ctx.stroke()
  ctx.beginPath()
  for (const l of d.coast) path(l, false)
  ctx.strokeStyle = C.ink3
  ctx.lineWidth = 0.6 * unit
  ctx.stroke()
  if (caches.size > 3) caches.delete(caches.keys().next().value!)
  caches.set(key, c)
  return c
}

/** The opened map drawn as vectors through its projection, once per scale: crisp at any zoom,
 * where the tiled image is only good enough while it moves. Returns the image and where it goes. */
/** one picture per resolution, two kept: the page draws at two while it re-renders for a zoom */
let openCaches: { key: number; img: HTMLCanvasElement; x: number; y: number; w: number; h: number }[] = []
function openMap(texel: number) {
  const key = Math.round(Math.min(texel, 3) * 8) / 8
  const had = openCaches.find((c) => c.key === key)
  if (had) return had
  const d = data!
  const f = fitOpen()
  const project = projector(f, PITCH)
  const [x0, , , y1] = d.bounds
  const top = project(f.x, f.y)[1]
  const box = { x: f.x - 4, y: top - 4, w: f.w + 8, h: f.y + f.h - top + 8 }
  const img = document.createElement('canvas')
  img.width = Math.ceil(box.w * key)
  img.height = Math.ceil(box.h * key)
  const ctx = img.getContext('2d')!
  ctx.setTransform(key, 0, 0, key, -box.x * key, -box.y * key)
  paintOpen(ctx, project)
  const pic = { key, img, ...box }
  openCaches = [pic, ...openCaches].slice(0, 2)
  return pic
}

/** The opened map's fills and lines, through a projection (page units); municipalities wholly
 * outside `view` (page units) are skipped, which is most of them on a close zoom. */
function paintOpen(ctx: CanvasRenderingContext2D, project: (x: number, y: number) => [number, number], view?: Rect) {
  const d = data!
  const f = fitOpen()
  const [x0, , , y1] = d.bounds
  const seen = (m: Muni) => {
    if (!view) return true
    const [a, b, c, e] = m.box
    const pts = [project(f.x + (a - x0) * f.s, f.y + (y1 - b) * f.s), project(f.x + (c - x0) * f.s, f.y + (y1 - e) * f.s), project(f.x + (a - x0) * f.s, f.y + (y1 - e) * f.s), project(f.x + (c - x0) * f.s, f.y + (y1 - b) * f.s)]
    const xs = pts.map((p) => p[0])
    const ys = pts.map((p) => p[1])
    return Math.max(...xs) >= view.x && Math.min(...xs) <= view.x + view.w && Math.max(...ys) >= view.y && Math.min(...ys) <= view.y + view.h
  }
  const munis = d.munis.filter(seen)
  const path = (pts: number[], close: boolean) => {
    for (let i = 0; i < pts.length; i += 2) {
      const [x, y] = project(f.x + (pts[i] - x0) * f.s, f.y + (y1 - pts[i + 1]) * f.s)
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
    }
    if (close) ctx.closePath()
  }
  const unit = f.w / 700
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (const m of munis) {
    ctx.beginPath()
    for (const r of m.rings) path(r, true)
    ctx.fillStyle = densityColor(m.density)
    ctx.fill('evenodd')
  }
  ctx.beginPath()
  for (const m of munis) for (const r of m.rings) path(r, true)
  ctx.strokeStyle = 'rgba(70, 90, 125, 0.28)'
  ctx.lineWidth = 0.3 * unit
  ctx.stroke()
  ctx.beginPath()
  for (const l of d.provinces) path(l, false)
  ctx.strokeStyle = C.ink2
  ctx.lineWidth = 0.55 * unit
  ctx.stroke()
  ctx.beginPath()
  for (const l of d.coast) path(l, false)
  ctx.strokeStyle = C.ink3
  ctx.lineWidth = 0.5 * unit
  ctx.stroke()
}

/**
 * The zoomed map: painted for its view a moment after the zoom settles (vectors, so it is sharp at
 * any zoom), and until then the last picture, scaled to the view.
 */
let zoomPic: { sig: string; texel: number; view: typeof zoom; img: HTMLCanvasElement } | null = null
let zoomWait: { sig: string; timer: number } | null = null
function drawZoomed(ctx: CanvasRenderingContext2D, texel: number) {
  const r = state.open
  const tx = Math.min(texel, 3)
  const sig = `${zoom.k}|${zoom.dx}|${zoom.dy}|${tx}`
  if (zoomPic?.sig === sig) return ctx.drawImage(zoomPic.img, r.x, r.y, r.w, r.h)
  // until the close picture is painted: the whole country, scaled to the view, so nothing is ever
  // blank; then the last close picture over it, scaled too, for what it covers
  const o = openMap(texel)
  ctx.drawImage(o.img, o.x * zoom.k + zoom.dx, o.y * zoom.k + zoom.dy, o.w * zoom.k, o.h * zoom.k)
  if (zoomPic) {
    const q = zoom.k / zoomPic.view.k
    ctx.drawImage(zoomPic.img, (r.x - zoomPic.view.dx) * q + zoom.dx, (r.y - zoomPic.view.dy) * q + zoom.dy, r.w * q, r.h * q)
  }
  if (zoomWait?.sig === sig) return
  if (zoomWait) clearTimeout(zoomWait.timer)
  const timer = window.setTimeout(() => {
    zoomWait = null
    if (!isZoomed()) return
    const img = document.createElement('canvas')
    img.width = Math.ceil(r.w * tx)
    img.height = Math.ceil(r.h * tx)
    const c = img.getContext('2d')!
    c.setTransform(tx, 0, 0, tx, -r.x * tx, -r.y * tx)
    const project = projector(fitOpen(), PITCH)
    paintOpen(c, (x, y) => toZoom(project(x, y)), r)
    zoomPic = { sig, texel: tx, view: { ...zoom }, img }
    touch()
  }, 110)
  zoomWait = { sig, timer }
}

/** Cities named on the map, in the national grid (metres): name, x, y, label side, dx, dy. */
const CITIES: [string, number, number, CanvasTextAlign, number, number][] = [
  ['Amsterdam', 121400, 487400, 'left', 9, -4],
  ['The Hague', 81200, 455300, 'right', -9, -3],
  ['Rotterdam', 92600, 437600, 'right', -9, 13],
  ['Utrecht', 136400, 455800, 'left', 9, 5],
  ['Groningen', 233700, 582000, 'left', 9, 5],
  ['Eindhoven', 161200, 383400, 'left', 9, 5],
]

/** The Randstad, drawn as a loose loop around the ring of cities (national grid, clockwise
 * from IJmuiden): an annotation, not an administrative border, which the Randstad doesn't have. */
const RANDSTAD: [number, number][] = [
  [101500, 498500], [116000, 502000], [128500, 492500], [140500, 472000], [145500, 456000], [139000, 444500],
  [122000, 433500], [105000, 423500], [93500, 427000], [72500, 441500], [78500, 459500], [90000, 474500], [98500, 489000],
]
function catmull(pts: [number, number][], per = 18): [number, number][] {
  const out: [number, number][] = []
  const n = pts.length
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]
    for (let j = 0; j < per; j++) {
      const t = j / per, t2 = t * t, t3 = t2 * t
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3)
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])])
    }
  }
  out.push(out[0])
  return out
}
const LOOP = catmull(RANDSTAD)

function label(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', halo = 0) {
  ctx.font = font
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  if (halo) {
    ctx.lineJoin = 'round'
    ctx.lineWidth = halo
    ctx.strokeStyle = C.paper
    ctx.strokeText(s, x, y)
  }
  ctx.fillStyle = color
  ctx.fillText(s, x, y)
}

/** Draws the map as it is now, in spread coordinates. Moving between its places it goes fast, and
 * blurs with its speed, as the eye sees a thing in motion: most in mid-flight, sharp as it lands.
 * The map is drawn in tiles, so each frame is drawn whole offscreen and blurred as one image. */
let flight: { canvas: HTMLCanvasElement; k: number; texel: number; box: Rect } | null = null
function drawMap(ctx: CanvasRenderingContext2D) {
  const k = openness()
  const t = clamp01((performance.now() - state.start) / DURATION)
  // the eased move's speed, 1 at its fastest (the cubic's slope peaks at 3, half way)
  const speed = k > 0 && k < 1 ? (t < 0.5 ? 12 * t * t : 12 * (1 - t) * (1 - t)) / 3 : 0
  const blur = 16 * speed
  if (!data || blur < 0.6 || typeof ctx.filter !== 'string') return drawFlat(ctx)
  const texel = Math.hypot(ctx.getTransform().a, ctx.getTransform().b)
  // drawn at a third of the page's resolution: the blur hides it, and it's a third of the work
  const lo = texel / 3
  // both pages draw the same frame: render it once
  if (!flight || flight.k !== k || flight.texel !== lo) {
    const f = boxAt(k)
    const pad = 4
    const box = { x: f.x - pad, y: f.y - pad, w: f.w + 2 * pad, h: f.h + 2 * pad }
    // one canvas, big enough for the opened map, kept for every flight
    let canvas = flight?.canvas
    const big = fitOpen()
    const cw = Math.ceil((big.w + 2 * pad) * lo), ch = Math.ceil((big.h + 2 * pad) * lo)
    if (!canvas || canvas.width < cw || canvas.height < ch) {
      canvas = document.createElement('canvas')
      canvas.width = cw
      canvas.height = ch
    }
    const off = canvas.getContext('2d')!
    off.setTransform(1, 0, 0, 1, 0, 0)
    off.clearRect(0, 0, canvas.width, canvas.height)
    off.setTransform(lo, 0, 0, lo, -box.x * lo, -box.y * lo)
    drawFlat(off, true)
    flight = { canvas, k, texel: lo, box }
  }
  const { canvas, box } = flight
  ctx.save()
  // (a filter's lengths are in the canvas's pixels, not its transformed units)
  ctx.filter = `blur(${(blur * texel).toFixed(1)}px)`
  ctx.drawImage(canvas, 0, 0, Math.ceil(box.w * lo), Math.ceil(box.h * lo), box.x, box.y, box.w, box.h)
  ctx.restore()
}

/** The image the map moves as: one size whatever the scale it's drawn at, so it is rendered once
 * (warm() makes it before the first click). */
const movingMap = () => baseMap(Math.min(fitOpen().w * state.texel, 1800))

function drawFlat(ctx: CanvasRenderingContext2D, offscreen = false) {
  const d = data
  if (!d) return
  const t = ctx.getTransform()
  const texel = Math.hypot(t.a, t.b)
  // the page's own scale; the blurred flight frame is drawn smaller and mustn't change it
  if (!offscreen) state.texel = texel
  const k = openness()
  const f = boxAt(k)
  const [x0, , , y1] = d.bounds
  const moving = transitioning()

  // the map leans back as it opens; closed, it tilts a touch toward the pointer
  const [rx, ry] = [state.tilt[1] * 0.11, state.tilt[0] * 0.11]
  // it leans back as it goes
  const lean = projector(f, PITCH * k, rx, ry)
  const zoomOn = k === 1 && !moving && isZoomed()
  const project = zoomOn ? (x: number, y: number) => toZoom(lean(x, y)) : lean
  const toPage = (X: number, Y: number) => project(f.x + (X - x0) * f.s, f.y + (y1 - Y) * f.s)

  ctx.imageSmoothingQuality = 'high'
  ctx.save()
  if (zoomOn) {
    // the opened map's rect, less the title and the key, which a closer map must not cover
    const r = state.open
    ctx.beginPath()
    ctx.rect(r.x, r.y, r.w, r.h)
    for (const c of state.clear) ctx.rect(c.x, c.y, c.w, c.h)
    ctx.clip('evenodd')
  }
  if (zoomOn) drawZoomed(ctx, texel)
  else if (k === 1 && !moving) {
    const o = openMap(texel)
    ctx.drawImage(o.img, o.x, o.y, o.w, o.h)
  } else if (k === 0 && rx === 0 && ry === 0) ctx.drawImage(baseMap(f.w * texel), f.x, f.y, f.w, f.h)
  else {
    // while it moves: the flat map as an image, each tile drawn through its projected corners
    const img = moving ? movingMap() : baseMap(f.w * texel)
    const N = k > 0 ? 10 : 12
    const NY = k > 0 ? 30 : 12
    const sw = img.width / N, sh = img.height / NY
    for (let i = 0; i < N; i++)
      for (let j = 0; j < NY; j++) {
        const u0 = f.x + (i / N) * f.w, u1 = f.x + ((i + 1) / N) * f.w
        const v0 = f.y + (j / NY) * f.h, v1 = f.y + ((j + 1) / NY) * f.h
        const p00 = project(u0, v0), p10 = project(u1, v0), p01 = project(u0, v1)
        ctx.save()
        ctx.transform(p10[0] - p00[0], p10[1] - p00[1], p01[0] - p00[0], p01[1] - p00[1], p00[0], p00[1])
        // a hair of overlap hides the seams between tiles
        ctx.drawImage(img, i * sw, j * sh, sw, sh, 0, 0, 1.01, 1.01)
        ctx.restore()
      }
  }

  // the Randstad, drawn in while the pointer is near the small map
  if (state.loop > 0 && k < 0.05) {
    const pts = LOOP.map(([x, y]) => toPage(x, y))
    const n = Math.max(2, Math.round(ease(state.loop) * (pts.length - 1)) + 1)
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    // two passes, a hair apart, as a pen goes round twice
    for (const [w, a, wob] of [[3, 0.95, 0], [1.5, 0.55, 2.2]] as const) {
      ctx.beginPath()
      for (let i = 0; i < n; i++) {
        const [x, y] = pts[i]
        const o = wob * Math.sin(i * 0.37)
        i ? ctx.lineTo(x + o, y - o * 0.6) : ctx.moveTo(x + o, y - o * 0.6)
      }
      ctx.strokeStyle = RED
      ctx.globalAlpha = a
      ctx.lineWidth = w
      ctx.stroke()
    }
    ctx.globalAlpha = clamp01((state.loop - 0.6) / 0.4)
    const [lx, ly] = toPage(84000, 495000)
    label(ctx, 'Randstad', lx - 8, ly, serif(400, 34, true), RED, 'right', 6)
    ctx.restore()
  }

  // the hovered municipality, outlined, with its name by the pointer
  const m = state.muni
  if (m && k > 0.98) {
    ctx.beginPath()
    for (const r of m.rings) {
      for (let i = 0; i < r.length; i += 2) {
        const [x, y] = toPage(r[i], r[i + 1])
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)
      }
      ctx.closePath()
    }
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 4.5
    ctx.stroke()
    ctx.strokeStyle = RED
    ctx.lineWidth = 2.2
    ctx.stroke()
  }

  const big = k > 0.5
  const taken: Rect[] = []
  for (const [name, x, y, align, dx, dy] of CITIES) {
    const [px, py] = toPage(x, y)
    ctx.font = sans(600, big ? 17 : 13)
    const lw = ctx.measureText(name).width
    const lx = px + dx * (big ? 1.35 : 1)
    taken.push({ x: align === 'right' ? lx - lw : lx, y: py + dy * (big ? 1.35 : 1) - 16, w: lw, h: 20 })
    taken.push({ x: px - 5, y: py - 5, w: 10, h: 10 })
    ctx.beginPath()
    ctx.arc(px, py, big ? 3.6 : 2.6, 0, Math.PI * 2)
    ctx.fillStyle = C.ink
    ctx.fill()
    ctx.lineWidth = 1.2
    ctx.strokeStyle = '#fff'
    ctx.stroke()
    label(ctx, name, px + dx * (big ? 1.35 : 1), py + dy * (big ? 1.35 : 1), sans(600, big ? 17 : 13), C.ink, align, 4)
  }

  // its name in a small tag beside the pointer, unless a city label already gives it
  if (m && state.over && k > 0.98 && !CITIES.some(([c]) => c === display(m.name))) {
    const [px, py] = state.pointer
    const s = display(m.name)
    ctx.font = sans(600, 14)
    const w = ctx.measureText(s).width + 18
    // beside the pointer, on whichever side leaves the city names clear
    const spots = [[px + 18, py - 34], [px - 18 - w, py - 34], [px + 18, py + 12], [px - 18 - w, py + 12]]
    const clear = (x: number, y: number) => !taken.some((r) => x < r.x + r.w && x + w > r.x && y < r.y + r.h && y + 26 > r.y)
    const [x, y] = spots.find(([x, y]) => clear(x, y)) ?? spots[0]
    ctx.save()
    ctx.shadowColor = 'rgba(20, 30, 50, 0.16)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 2
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.roundRect(x, y, w, 26, 6)
    ctx.fill()
    ctx.restore()
    label(ctx, s, x + 9, y + 18, sans(600, 14), C.ink)
  }
  ctx.restore()

  // the way back from a zoom
  resetPill = null
  if (zoomOn && !offscreen) {
    const r = state.open
    ctx.font = sans(600, 15)
    const w = ctx.measureText('Whole country').width + 30
    // inside the left page, clear of the fold
    const x = Math.min(r.x + r.w, PAGE_W - 40) - w - 10
    const y = r.y + r.h - 44
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)'
    ctx.beginPath()
    ctx.roundRect(x, y, w, 32, 16)
    ctx.fill()
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 1.4
    ctx.stroke()
    label(ctx, 'Whole country', x + 15, y + 21, sans(600, 15), BLUE)
    label(ctx, `${zoom.k.toFixed(1).replace('.0', '')}×, drag to move`, x - 10, y + 21, sans(400, 13), C.ink3, 'right', 4)
    resetPill = { x, y, w, h: 32 }
  }
}

/** Warms the large map's cache while the reader is still looking at the small one. */
let warmed = false
function warm() {
  if (warmed || !data) return
  warmed = true
  const go = () => {
    movingMap()
    setTimeout(() => openMap(state.texel), 0)
  }
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 600 })
  else setTimeout(go, 200)
}

let dragging: { x: number; y: number; dx: number; dy: number } | null = null

/** One page's share of the map. */
class MapHalf extends El {
  constructor(private side: 0 | 1) {
    super({ x: 0, y: 0, w: PAGE_W, h: PAGE_H })
    state.els.add(this)
    this.ambient = () => tick() || transitioning() || performance.now() - state.movedAt < 80
    this.interaction = {
      cursor: 'pointer',
      hover: (on) => {
        if (!on) {
          state.near = false
          state.over = false
          touch()
        }
      },
      move: (x, y) => {
        const sx = x + this.side * PAGE_W
        state.pointer = [sx, y]
        if (state.to === 0) {
          state.near = true
          warm()
        } else if (data) {
          const m = dragging ? null : muniAt(...unproject(...fromZoom(sx, y)))
          if (m) state.muni = m
          state.over = !!m
        }
        const onPill = resetPill && sx >= resetPill.x && sx <= resetPill.x + resetPill.w && y >= resetPill.y && y <= resetPill.y + resetPill.h
        this.interaction!.cursor = state.to === 0 || onPill ? 'pointer' : dragging ? 'grabbing' : isZoomed() ? 'grab' : 'crosshair'
        touch()
      },
      click: () => {
        if (state.to === 0 && !transitioning()) setOpen(true)
        const [px, py] = state.pointer
        const p = resetPill
        if (state.to === 1 && p && px >= p.x && px <= p.x + p.w && py >= p.y && py <= p.y + p.h) resetZoom()
      },
      // opened: the wheel and pinch zoom the map, and a drag moves a zoomed one
      wheel: (x, y, e) => {
        const sx = x + this.side * PAGE_W
        if (state.to !== 1 || transitioning() || !inOpen(sx, y)) return false
        if (e.zoom) zoomBy(e.zoom, sx, y)
        else if (e.pan && isZoomed()) {
          zoom.dx -= e.pan[0]
          zoom.dy -= e.pan[1]
          clampZoom()
          touch()
        } else return false
        return true
      },
      grab: (x, y) => {
        const sx = x + this.side * PAGE_W
        if (state.to !== 1 || !isZoomed() || !inOpen(sx, y)) return false
        dragging = { x: sx, y, dx: zoom.dx, dy: zoom.dy }
        return true
      },
      drag: (x, y) => {
        if (!dragging) return
        const sx = x + this.side * PAGE_W
        zoom.dx = dragging.dx + (sx - dragging.x)
        zoom.dy = dragging.dy + (y - dragging.y)
        clampZoom()
        touch()
      },
      release: () => {
        dragging = null
      },
    }
  }

  hit(px: number, py: number) {
    if (!data || transitioning()) return false
    const open = state.to === 1
    if (open !== (this.side === 0)) return false
    const sx = px + this.side * PAGE_W
    if (open) return inOpen(sx, py) || muniAt(...unproject(...fromZoom(sx, py))) !== null
    const f = fit(state.closed)
    const pad = 50
    return sx >= f.x - pad && sx <= f.x + f.w + pad && py >= f.y - pad && py <= f.y + f.h + pad
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    if (!data) return
    const f = boxAt(openness())
    const lo = this.side * PAGE_W
    if (f.x > lo + PAGE_W + 60 || f.x + f.w < lo - 60) return
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, PAGE_W, PAGE_H)
    ctx.clip()
    ctx.translate(-lo, 0)
    drawMap(ctx)
    ctx.restore()
  }
}

// --- the EU bar chart --------------------------------------------------------------------------

/** The capped scale's top: about 40% above the second-densest country (the Netherlands). */
const capOf = (eu: { density: number }[]) => (eu[1]?.density ?? eu[0].density) * 1.4

/** EU countries by density, densest first. Hover highlights one and mutes the rest, with a
 * tooltip; the Netherlands is the one shown otherwise. With the map open, the municipality last
 * pointed at slides into the row where its density would rank. */
class Bars extends El {
  private hover: number | null = null
  /** animated: each column's x, the slot's x and width, each column's emphasis */
  private xs: number[] = []
  private slotX = 0
  private slotW = 0
  /** the density at the top of the chart, eased when a municipality outgrows the countries */
  private scaleMax = 0
  private emph: number[] = []
  private last = 0

  constructor(box: Rect) {
    super(box)
    state.els.add(this)
    this.ambient = () => this.animate() || transitioning()
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
        if (!on) {
          this.hover = null
          this.invalidate()
        }
      },
      move: (x) => {
        if (!data) return
        let best = 0, dist = Infinity
        this.xs.forEach((cx, i) => {
          const d = Math.abs(cx + this.pitch() / 2 - x)
          if (d < dist) [best, dist] = [i, d]
        })
        if (best !== this.hover) {
          this.hover = best
          this.invalidate()
        }
      },
    }
  }

  private pitch() {
    return this.w / ((data?.eu.length ?? 27) + (this.slotOn() ? 1 : 0))
  }
  private slotOn() {
    return state.to === 1 && state.muni !== null
  }
  private slotIndex() {
    const m = state.muni
    return m && data ? data.eu.filter((c) => c.density > m.density).length : 0
  }
  private active() {
    if (this.hover !== null) return this.hover
    if (this.slotOn()) return null
    return data ? data.eu.findIndex((c) => c.geo === 'NL') : null
  }

  /** Eases columns toward their places and emphasis. Returns true while anything moves. */
  private animate() {
    const d = data
    if (!d) return false
    const now = performance.now()
    const dt = Math.min(0.05, (now - this.last) / 1000)
    this.last = now
    const k = 1 - Math.exp(-dt * 12)
    const pitch = this.pitch()
    const slot = this.slotIndex()
    const on = this.slotOn()
    const active = this.active()
    let moving = false
    const step = (cur: number, target: number) => {
      if (Math.abs(cur - target) < 0.05) return target
      moving = true
      return cur + (target - cur) * k
    }
    d.eu.forEach((c, i) => {
      const target = (i + (on && i >= slot ? 1 : 0)) * pitch
      this.xs[i] = this.xs[i] === undefined ? target : step(this.xs[i], target)
      const e = i === active ? 1 : this.hover !== null || on ? 0.35 : 0.75
      this.emph[i] = this.emph[i] === undefined ? e : Math.abs(this.emph[i] - e) < 0.01 ? e : ((moving = true), this.emph[i] + (e - this.emph[i]) * k)
    })
    this.slotX = step(this.slotX, slot * pitch)
    this.slotW = step(this.slotW, on ? 1 : 0)
    // Malta (1,817) would dwarf the rest and hide that the Netherlands is nearly five times the EU
    // average: the scale stops a little above the second country and Malta's bar is broken. A
    // municipality denser than Malta lifts the cap: every bar at its true height.
    const muni = on && state.muni ? state.muni.density : 0
    const most = muni > d.eu[0].density ? muni : capOf(d.eu)
    this.scaleMax = this.scaleMax ? step(this.scaleMax, most) : most
    return moving
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const d = data
    if (!d) return
    if (!this.xs.length) this.animate()
    const top = 30
    const base = this.h - 92
    // one scale for every bar; a bar above it (Malta, or a municipality) is cut at the top with a
    // break and its value. It grows to take in a municipality denser than Malta, uncapped.
    const y = (v: number) => base - (Math.min(v, this.scaleMax) / this.scaleMax) * (base - top)
    const broken: { x: number; w: number; v: number; color: string }[] = []
    const pitch = this.pitch()
    const bw = pitch * 0.56
    const active = this.active()
    const nl = d.eu.findIndex((c) => c.geo === 'NL')

    d.eu.forEach((c, i) => {
      const x = this.xs[i] + (pitch - bw) / 2
      const e = this.emph[i]
      const isActive = i === active
      ctx.globalAlpha = 0.35 + 0.65 * Math.min(1, e / 0.75)
      ctx.fillStyle = isActive ? BLUE : i === nl ? NL_SOFT : PALE
      ctx.fillRect(x, y(c.density), bw, base - y(c.density))
      if (c.density > this.scaleMax * 1.01) broken.push({ x, w: bw, v: c.density, color: isActive ? BLUE : C.ink2 })
      else if (isActive && this.hover === null) label(ctx, fmt(Math.round(c.density)), x + bw / 2, y(c.density) - 7, sans(700, 12.5), BLUE, 'center', 3)
      ctx.globalAlpha = 1
      // the name, tilted
      ctx.save()
      ctx.translate(x + bw / 2 + 3, base + 12)
      ctx.rotate(-Math.PI / 4)
      ctx.globalAlpha = 0.45 + 0.55 * Math.min(1, e / 0.75)
      label(ctx, c.name, 0, 0, sans(isActive ? 700 : 400, 12.5), isActive ? C.ink : C.ink2, 'right')
      ctx.restore()
    })

    // the municipality's slot
    const m = state.muni
    if (m && this.slotW > 0.02) {
      const x = this.slotX + (pitch - bw * this.slotW) / 2
      ctx.globalAlpha = this.slotW
      ctx.fillStyle = RED
      ctx.fillRect(x, y(m.density), bw * this.slotW, base - y(m.density))
      if (m.density > this.scaleMax * 1.01) broken.push({ x, w: bw * this.slotW, v: m.density, color: RED })
      ctx.save()
      ctx.translate(x + bw / 2 + 3, base + 12)
      ctx.rotate(-Math.PI / 4)
      label(ctx, display(m.name), 0, 0, sans(700, 12.5), RED, 'right')
      ctx.restore()
      ctx.globalAlpha = 1
    }

    // the broken bars: two paper-coloured cuts near the top, and the true value over the bar
    for (const b of broken) {
      const cy = top + 16
      ctx.save()
      ctx.strokeStyle = C.paper
      ctx.lineWidth = 2.6
      for (const dy of [-3.5, 3.5]) {
        ctx.beginPath()
        ctx.moveTo(b.x - 3, cy + dy + 4)
        ctx.lineTo(b.x + b.w + 3, cy + dy - 4)
        ctx.stroke()
      }
      ctx.restore()
      label(ctx, fmt(Math.round(b.v)), b.x + b.w / 2, top - 8, sans(700, 12.5), b.color, 'center', 3)
    }

    // the EU average
    const ay = y(d.euAverage)
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 0.9
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(0, ay)
    ctx.lineTo(this.w, ay)
    ctx.stroke()
    ctx.setLineDash([])
    label(ctx, `EU average, ${Math.round(d.euAverage)}`, this.w, ay - 7, sans(500, 13), C.ink, 'right', 4)
    ctx.fillStyle = C.ink
    ctx.fillRect(0, base, this.w, 0.8)

    // the tooltip: a country pointed at, or the municipality in its slot (the Netherlands, shown
    // when nothing is pointed at, is only highlighted)
    if (active !== null && this.hover !== null) {
      const c = d.eu[active]
      const r = c.density / d.euAverage
      this.tooltip(ctx, this.xs[active] + (pitch + bw) / 2, y(c.density), [
        [c.name, sans(700, 15), C.ink],
        [`${fmt(Math.round(c.density))} people per km²`, sans(400, 13.5), C.ink2],
        [`${ordinal(active + 1)} of ${d.eu.length} EU countries`, sans(400, 13.5), C.ink2],
        [r >= 1 ? `${r.toFixed(1)} times the EU average` : `${Math.round(r * 100)}% of the EU average`, sans(400, 13.5), C.ink2],
      ], base)
    } else if (m && this.slotW > 0.6) {
      const slot = this.slotIndex()
      this.tooltip(ctx, this.slotX + (pitch + bw) / 2, y(m.density), [
        [display(m.name), sans(700, 15), RED],
        [`${fmt(m.density)} people per km²`, sans(400, 13.5), C.ink2],
        [slot === 0 ? 'Denser than every EU country' : `Would rank ${ordinal(slot + 1)} among EU countries`, sans(400, 13.5), C.ink2],
      ], base)
    }
  }

  private tooltip(ctx: CanvasRenderingContext2D, ax: number, ay: number, lines: [string, string, string][], base: number) {
    const pad = 12
    const lh = 19
    let w = 0
    for (const [s, font] of lines) {
      ctx.font = font
      w = Math.max(w, ctx.measureText(s).width)
    }
    w += 2 * pad
    const h = lines.length * lh + 2 * pad - 4
    let x = ax + 8
    if (x + w > this.w) x = ax - w - 8 - this.pitch() * 0.56
    const y = Math.max(-10, Math.min(base - h - 6, ay - 8))
    ctx.save()
    ctx.shadowColor = 'rgba(20, 30, 50, 0.14)'
    ctx.shadowBlur = 16
    ctx.shadowOffsetY = 4
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, 7)
    ctx.fill()
    ctx.restore()
    ctx.strokeStyle = 'rgba(70, 90, 125, 0.18)'
    ctx.lineWidth = 0.8
    ctx.beginPath()
    ctx.roundRect(x + 0.4, y + 0.4, w - 0.8, h - 0.8, 7)
    ctx.stroke()
    lines.forEach(([s, font, color], i) => label(ctx, s, x + pad, y + pad + 13 + i * lh, font, color))
  }
}

// --- the panel -------------------------------------------------------------------------------

/** What the opened map is pointing at: the Netherlands until a municipality is hovered. */
class Panel extends El {
  private shown: Muni | null = null
  private since = 0
  constructor(box: Rect) {
    super(box)
    state.els.add(this)
    this.ambient = () => {
      if (state.muni !== this.shown) {
        this.shown = state.muni
        this.since = performance.now()
      }
      return performance.now() - this.since < 200
    }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const d = data
    if (!d) return
    const m = state.muni
    const f: Figures = m ?? d.nl
    ctx.globalAlpha *= REDUCED ? 1 : 0.5 + 0.5 * clamp01((performance.now() - this.since) / 180)

    label(ctx, m ? 'Municipality' : 'Point at a municipality on the map', 0, 16, sans(500, 15), C.ink3)
    label(ctx, m ? display(m.name) : 'The Netherlands', -2, 76, sans(700, 50), C.ink)
    const sub = m
      ? `${m.name === "'s-Gravenhage" ? '’s-Gravenhage, ' : ''}${m.province}, ${fmt(Math.round(m.land))} km² of land`
      : `12 provinces and ${d.munis.length} municipalities, ${fmt(Math.round(d.nl.land))} km² of land`
    label(ctx, sub, 0, 110, serif(400, 19), C.ink2)
    ctx.fillStyle = C.rule
    ctx.fillRect(0, 138, this.w, 1)

    const cells: [string, string][] = [
      [fmt(f.people), 'people'],
      [fmt(f.density), 'people per km² of land'],
      m ? [ordinal(m.rank), `densest of ${d.munis.length} municipalities`] : ['2nd', 'densest country in the EU, after Malta'],
      [fmt(f.homes), 'homes'],
      [fmt(f.households), 'households'],
      [String(Math.round((f.households / f.homes) * 100)), 'households for every 100 homes'],
    ]
    const cw = this.w / 3
    cells.forEach(([v, cap], i) => {
      const x = (i % 3) * cw
      const y = 196 + Math.floor(i / 3) * 112
      label(ctx, v, x, y, sans(700, 38), i === 1 && m ? RED : C.ink)
      label(ctx, cap, x, y + 26, serif(400, 15), C.ink2)
    })

    ctx.fillStyle = C.rule
    ctx.fillRect(0, 370, this.w, 1)
    const slot = m ? d.eu.filter((c) => c.density > m.density).length : 1
    const above = d.eu[slot - 1]
    const below = d.eu[slot]
    const line = !m
      ? 'Among EU countries, only Malta is more crowded.'
      : slot === 0
        ? `As a country, ${display(m.name)} would be denser than every EU member, Malta included.`
        : slot >= d.eu.length
          ? `As a country, ${display(m.name)} would be emptier than every EU member.`
          : `As a country, ${display(m.name)} would sit between ${above.name} and ${below.name}.`
    label(ctx, line, 0, 410, serif(400, 20), C.ink)
  }
}

// --- back --------------------------------------------------------------------------------------

/** "‹ Back", large enough to read at the fitted view: closes the map. */
class Back extends El {
  constructor(box: Rect) {
    super(box)
    state.els.add(this)
    this.interaction = {
      cursor: 'pointer',
      hover: () => this.invalidate(),
      click: () => {
        if (state.to === 1 && !transitioning()) setOpen(false)
      },
    }
  }
  hit(px: number, py: number) {
    return state.to === 1 && !transitioning() && super.hit(px, py)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const h = this.h
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    // rimmed in paper, so it reads over a zoomed map as well as on the page
    for (const [color, width] of [[C.paper, 8], [BLUE, 3]] as const) {
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(h * 0.42, h * 0.22)
      ctx.lineTo(h * 0.14, h * 0.5)
      ctx.lineTo(h * 0.42, h * 0.78)
      ctx.stroke()
    }
    label(ctx, 'Back', h * 0.62, h * 0.7, sans(600, h * 0.62), BLUE, 'left', 6)
    if (this.hovered) {
      ctx.font = sans(600, h * 0.62)
      ctx.fillStyle = BLUE
      ctx.fillRect(h * 0.62, h * 0.82, ctx.measureText('Back').width, 2)
    }
  }
}

// --- assembly ----------------------------------------------------------------------------------

/**
 * The explorer's elements. `closed` is where the small map sits (spread units, right page),
 * `open` where it opens to (left page); `bars` and `panel` are boxes on the right page, `back`
 * on the left.
 */
export function explorer(boxes: { closed: Rect; open: Rect; bars: Rect; panel: Rect; back: Rect; clear?: Rect[] }) {
  state.closed = boxes.closed
  state.open = boxes.open
  state.back = boxes.back
  state.clear = boxes.clear ?? []
  void load()
  const panel = new Panel(boxes.panel)
  const back = new Back(boxes.back)
  fadeWithMap([panel, back], 'open')
  return { left: new MapHalf(0), right: new MapHalf(1), bars: new Bars(boxes.bars), panel, back }
}
