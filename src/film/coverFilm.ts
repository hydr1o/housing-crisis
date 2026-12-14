/**
 * The cover film: every map in the issue, one after another, on the same Netherlands.
 *
 * All the maps are on the Dutch national grid (RD New, metres), so they share one camera here and
 * the country never moves between them: only its skin changes. In order:
 *
 *   1. density by municipality, visual 1's blue, inked in from the densest town out
 *   2. Natura 2000 and the 5 km zone around it, the nitrogen block's small map (scan wipe)
 *   3–6. the four layers of the nitrogen deep dive: overload per area (dissolve), nitrogen per km²
 *      (diagonal wipe), homes waiting nearby (iris from the Veluwe), the provinces' plans (cut)
 *   7. the grid block's dots (stippled in), whose red clears by the year each fix is expected
 *   8. the wave, its tubes flickering on, then 1996 to 2025 in under two seconds
 *   9. visual 11's white-card model, province by province, then a dive into Amsterdam, where the
 *      homes in the pipeline rise as red blocks, and back out to the whole country
 *  10. a flip back through all of them, landing on the blue map, where the film rests
 *
 * Colours, line weights and data are each visual's own (see the files named at each painter). The
 * film is drawn on the magazine's paper and has no grain: the page lays the grain over the film and
 * the title together (layFilmGrain). scripts/video/cover-film.mjs renders it.
 *
 * `frame(ctx, f)` paints frame f; the same f always gives the same picture.
 */
import * as d3 from 'd3'
import { C } from '../housing/canvas/theme'
import { densityColor } from '../housing/visual1'

export const SIZE = 1472
export const FPS = 24
export const SECONDS = 15
export const FRAMES = SECONDS * FPS

const BASE = import.meta.env.BASE_URL

// --- the frame: the country, the same in every map ------------------------------------------------

/** The coast's bounds (nl-map-2025.json), in RD metres. */
const B = { x0: 13575, y0: 306850, x1: 278025, y1: 619225 }
const S0 = 1250 / (B.y1 - B.y0)
const W0 = (B.x1 - B.x0) * S0
/** The country sits right of the middle, so the North Sea at top left takes the title. */
const OX = SIZE - 86 - W0
const OY = 132
const C0: [number, number] = [(B.x0 + B.x1) / 2, (B.y0 + B.y1) / 2]
const F0: [number, number] = [OX + W0 / 2, OY + ((B.y1 - B.y0) * S0) / 2]
const bx = (x: number) => OX + (x - B.x0) * S0
const by = (y: number) => OY + (B.y1 - y) * S0
/** Line weights: the maps' own, a little heavier for the larger country. */
const U = 1.3

interface Cam {
  x: number
  y: number
  z: number
}
const REST: Cam = { x: C0[0], y: C0[1], z: 1 }

/** Base frame pixels to the camera's (a similarity: the base fit zoomed about the camera's centre). */
const camMatrix = (c: Cam) => [c.z, 0, 0, c.z, F0[0] * (1 - c.z) + c.z * S0 * (C0[0] - c.x), F0[1] * (1 - c.z) + c.z * S0 * (c.y - C0[1])] as const
const toScreen = (c: Cam, x: number, y: number): [number, number] => [F0[0] + (x - c.x) * S0 * c.z, F0[1] - (y - c.y) * S0 * c.z]
function setCam(ctx: CanvasRenderingContext2D, c: Cam) {
  const [a, b, cc, d, e, f] = camMatrix(c)
  ctx.setTransform(a, b, cc, d, e, f)
}

// --- small helpers --------------------------------------------------------------------------------

type RGB = [number, number, number]
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const ease = (v: number) => {
  const u = clamp01(v)
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
}
const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3)
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const noise = (i: number, k: number) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}
const mix = (a: RGB, b: RGB, f: number): RGB => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]
const css = (c: RGB) => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]

/** A ring of RD coordinates into a path in base pixels. */
function ring(p: Path2D, r: number[], close = true) {
  p.moveTo(bx(r[0]), by(r[1]))
  for (let i = 2; i < r.length; i += 2) p.lineTo(bx(r[i]), by(r[i + 1]))
  if (close) p.closePath()
}
const pathOf = (rings: number[][], close = true) => {
  const p = new Path2D()
  for (const r of rings) ring(p, r, close)
  return p
}
const lengthOf = (r: number[]) => {
  let l = 0
  for (let i = 2; i < r.length; i += 2) l += Math.hypot(bx(r[i]) - bx(r[i - 2]), by(r[i + 1]) - by(r[i - 1]))
  return l
}

// --- the data ---------------------------------------------------------------------------------------

interface Muni {
  density: number
  province: string
  path: Path2D
  rank: number
}
interface Area {
  nr: number
  rings: number[][]
  path: Path2D
}
interface WaveMun {
  prov: string
  cx: number
  cy: number
  few: boolean
  price: (number | null)[]
  nb: [number, number][]
  path: Path2D
}
interface V3Map {
  areas: { nr: number; overShare: number }[]
  grid: { x0: number; y0: number; cell: number; cols: number; rows: number; values: (number | null)[] }
  pipeline: { cell: number; cells: [number, number, number, number, number][] }
  provinces: { name: string; within5: number }[]
}
interface TileIndex {
  extent: [number, number, number, number]
  tile: number
  levels: { m: number; cols: number; rows: number }[]
}
interface Block {
  ring: number[]
  h: number
  born: number
}

let munis: Muni[] = []
let coast: Path2D
let coastRings: { path: Path2D; len: number }[] = []
let provLines: Path2D
let areas: Area[] = []
let v3: V3Map
let grid: { dots: number[]; step: number; x0: number; y0: number }
let wave: { years: number[]; m: WaveMun[]; prov: Path2D; edge: Path2D; provShapes: { path: Path2D; x: number }[]; all: Path2D }
let waveColour: (RGB | null)[][] = []
let tiles: { nl: TileIndex; ams: TileIndex }
let blocks: Block[] = []
const plates = new Map<string, HTMLCanvasElement>()

/** Loads every map's data and paints the static ones. */
export async function load() {
  const get = (p: string) => fetch(BASE + p).then((r) => r.json())
  const [map, n2k, v3map, v4grid, wmap, nlTiles, amsTiles, pipeline] = await Promise.all([
    get('data/nl-map-2025.json'),
    get('data/natura2000.json'),
    get('data/v3-map.json'),
    get('data/v4-grid.json'),
    get('data/wave-map.json'),
    get('v11/nl/tiles.json'),
    get('v11/amsterdam/tiles.json'),
    get('v11/amsterdam/pipeline.json'),
  ])

  // visual 1's map: CBS 2025 municipalities, provinces and the coast
  munis = map.municipalities.map((m: { density: string; province: string; rings: number[][] }) => ({ density: Number(m.density), province: m.province, path: pathOf(m.rings), rank: 0 }))
  ;[...munis].sort((a, b) => b.density - a.density).forEach((m, i) => (m.rank = i / (munis.length - 1)))
  coast = pathOf(map.coast)
  coastRings = (map.coast as number[][]).map((r) => ({ path: pathOf([r], false), len: lengthOf(r) }))
  provLines = pathOf(map.provinces, false)

  // the nitrogen block: Natura 2000 (four areas far out at sea left off, as on the page)
  const OFFSHORE = new Set([164, 165, 166, 168])
  areas = n2k.areas.filter((a: { nr: number }) => !OFFSHORE.has(a.nr)).map((a: { nr: number; rings: number[][] }) => ({ nr: a.nr, rings: a.rings, path: pathOf(a.rings) }))
  v3 = v3map

  grid = { dots: v4grid.dots, step: v4grid.step, x0: v4grid.x0, y0: v4grid.y0 }

  // the wave
  const wm: WaveMun[] = wmap.m.map((m: Omit<WaveMun, 'path'> & { rings: number[][] }) => ({ ...m, path: pathOf(m.rings) }))
  const byProv = new Map<string, { path: Path2D; sx: number; n: number }>()
  const all = new Path2D()
  for (const m of wm) {
    const q = byProv.get(m.prov) ?? { path: new Path2D(), sx: 0, n: 0 }
    q.path.addPath(m.path)
    q.sx += m.cx
    q.n++
    byProv.set(m.prov, q)
    all.addPath(m.path)
  }
  wave = {
    years: wmap.years,
    m: wm,
    prov: pathOf(wmap.borders.prov, false),
    edge: pathOf(wmap.borders.edge, false),
    provShapes: [...byProv.values()].map((q) => ({ path: q.path, x: q.sx / q.n })).sort((a, b) => a.x - b.x),
    all,
  }
  waveColour = waveColours()

  tiles = { nl: nlTiles, ams: amsTiles }
  blocks = amsterdamBlocks(pipeline)

  for (const [key, paint] of [
    ['natura', paintNatura],
    ['overload', (c: CanvasRenderingContext2D) => paintLayer(c, 'overload')],
    ['depo', (c: CanvasRenderingContext2D) => paintLayer(c, 'grid')],
    ['homes', (c: CanvasRenderingContext2D) => paintLayer(c, 'homes')],
    ['provinces', (c: CanvasRenderingContext2D) => paintLayer(c, 'provinces')],
  ] as const) {
    plates.set(key, plate(paint))
  }
}

/** A static map painted once at twice the frame's resolution, in base pixels. */
const PL = 2
function plate(paint: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE * PL
  const c = canvas.getContext('2d')!
  c.setTransform(PL, 0, 0, PL, 0, 0)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  paint(c)
  return canvas
}
function drawPlate(ctx: CanvasRenderingContext2D, key: string, cam: Cam) {
  setCam(ctx, cam)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(plates.get(key)!, 0, 0, SIZE, SIZE)
}

// --- 1. density (visual1-explore.ts, baseMap) -----------------------------------------------------

/** `k` 0–1: how far the ink has come, densest first; the coast draws itself on ahead of it. */
function drawDensity(ctx: CanvasRenderingContext2D, cam: Cam, k = 1) {
  setCam(ctx, cam)
  const unit = W0 / 700
  for (const m of munis) {
    const a = clamp01((k * 1.15 - m.rank * 0.85 - 0.06) / 0.18)
    if (a <= 0) continue
    ctx.globalAlpha = a
    ctx.fillStyle = densityColor(m.density)
    ctx.fill(m.path, 'evenodd')
  }
  ctx.globalAlpha = clamp01((k - 0.55) / 0.3)
  if (ctx.globalAlpha > 0) {
    ctx.strokeStyle = 'rgba(70, 90, 125, 0.28)'
    ctx.lineWidth = 0.35 * unit
    for (const m of munis) ctx.stroke(m.path)
    ctx.strokeStyle = C.ink2
    ctx.lineWidth = 0.7 * unit
    ctx.stroke(provLines)
  }
  ctx.globalAlpha = 1
  ctx.strokeStyle = C.ink3
  ctx.lineWidth = 0.6 * unit
  const d = clamp01(k / 0.6)
  for (const r of coastRings) {
    if (d < 1) ctx.setLineDash([r.len * d, r.len + 10])
    ctx.stroke(r.path)
  }
  ctx.setLineDash([])
}

// --- 2. Natura 2000, the small map (visual3.ts, NatureMap) ---------------------------------------

const NATURE = '#5f9a45'
const NATURE_EDGE = '#3f7330'
const allAreas = () => {
  const p = new Path2D()
  for (const a of areas) p.addPath(a.path)
  return p
}
function paintNatura(c: CanvasRenderingContext2D) {
  const zone = allAreas()
  c.fillStyle = C.land
  c.fill(coast, 'evenodd')
  // the 5 km zone, on land: the areas stroked 10 km wide
  c.save()
  c.clip(coast, 'evenodd')
  c.fillStyle = c.strokeStyle = '#efc9bf'
  c.lineWidth = 10000 * S0
  c.stroke(zone)
  c.fill(zone)
  c.restore()
  c.strokeStyle = 'rgba(70, 80, 95, 0.35)'
  c.lineWidth = 0.7 * U
  c.stroke(provLines)
  c.fillStyle = NATURE
  c.fill(zone, 'evenodd')
  c.strokeStyle = NATURE_EDGE
  c.lineWidth = 0.5 * U
  c.stroke(zone)
  c.strokeStyle = C.ink3
  c.lineWidth = 0.6 * U
  c.stroke(coast)
}

// --- 3–6. the nitrogen deep dive's four layers (visual3.ts, FullMap.paintLayer) ------------------

const OVER = d3.scaleLinear<string>([0, 25, 50, 75, 100], ['#f3ece2', '#efc6ab', '#e08f68', '#c8432b', '#7e2414'])
const NO_DATA = '#d6dccf'
const DEPO = d3.scaleLinear<string>([400, 900, 1300, 1800, 2500], ['#f6f1e1', '#ead59c', '#d9a453', '#b0652a', '#5f3515']).clamp(true)
const SHARE = d3.scaleLinear<string>([0, 50, 100], ['#f0ede6', '#a9a49a', '#45423d'])

/** Which pipeline cells lie within 5 km of overloaded nature (as FullMap.derive). */
function inZone(byNr: Map<number, { overShare: number }>) {
  const RES = 250
  const pad = 8000
  const cw = Math.ceil((B.x1 - B.x0 + 2 * pad) / RES)
  const ch = Math.ceil((B.y1 - B.y0 + 2 * pad) / RES)
  const c = document.createElement('canvas')
  c.width = cw
  c.height = ch
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.beginPath()
  for (const a of areas) {
    if (!((byNr.get(a.nr)?.overShare ?? 0) > 0)) continue
    for (const r of a.rings) {
      g.moveTo((r[0] - B.x0 + pad) / RES, (B.y1 + pad - r[1]) / RES)
      for (let i = 2; i < r.length; i += 2) g.lineTo((r[i] - B.x0 + pad) / RES, (B.y1 + pad - r[i + 1]) / RES)
      g.closePath()
    }
  }
  g.fillStyle = g.strokeStyle = '#000'
  g.lineWidth = 10000 / RES
  g.lineJoin = 'round'
  g.stroke()
  g.fill('evenodd')
  const img = g.getImageData(0, 0, cw, ch).data
  const half = v3.pipeline.cell / 2
  return v3.pipeline.cells.map((cell) => {
    const px = Math.floor((cell[0] + half - B.x0 + pad) / RES)
    const py = Math.floor((B.y1 + pad - cell[1] - half) / RES)
    return px >= 0 && py >= 0 && px < cw && py < ch && img[(py * cw + px) * 4 + 3] > 127
  })
}

function paintLayer(c: CanvasRenderingContext2D, layer: 'overload' | 'grid' | 'homes' | 'provinces') {
  const byNr = new Map(v3.areas.map((a) => [a.nr, a]))
  c.fillStyle = C.land
  c.fill(coast, 'evenodd')

  if (layer === 'overload') {
    for (const a of areas) {
      const f = byNr.get(a.nr)
      c.fillStyle = f ? OVER(f.overShare) : NO_DATA
      c.fill(a.path, 'evenodd')
      c.strokeStyle = 'rgba(70, 40, 30, 0.45)'
      c.lineWidth = 0.5 * U
      c.stroke(a.path)
    }
  }

  if (layer === 'grid') {
    const g = v3.grid
    const cs = g.cell * S0 + 0.4
    const steps = d3.range(64).map((i) => DEPO(400 + (i / 63) * 2100))
    for (let r = 0; r < g.rows; r++)
      for (let col = 0; col < g.cols; col++) {
        const v = g.values[r * g.cols + col]
        if (v === null) continue
        c.fillStyle = steps[Math.max(0, Math.min(63, Math.round(((v - 400) / 2100) * 63)))]
        c.fillRect(bx(g.x0 + col * g.cell), by(g.y0 - r * g.cell), cs, cs)
      }
    c.strokeStyle = 'rgba(38, 84, 30, 0.85)'
    c.lineWidth = 0.9 * U
    c.stroke(allAreas())
  }

  if (layer === 'homes') {
    const over = new Path2D()
    for (const a of areas) if ((byNr.get(a.nr)?.overShare ?? 0) > 0) over.addPath(a.path)
    c.save()
    c.clip(coast, 'evenodd')
    c.fillStyle = c.strokeStyle = '#f2dbd2'
    c.lineWidth = 10000 * S0
    c.stroke(over)
    c.fill(over)
    c.restore()
    c.fillStyle = '#c3d9b2'
    c.fill(allAreas(), 'evenodd')
    const zone = inZone(byNr)
    const cells = v3.pipeline.cells
    const order = cells.map((_, i) => i).filter((i) => cells[i][3] > 0)
    order.sort((a, b) => cells[a][3] - cells[b][3])
    const half = v3.pipeline.cell / 2
    for (const i of order) {
      const cell = cells[i]
      c.beginPath()
      c.arc(bx(cell[0] + half), by(cell[1] + half), Math.max(0.9, Math.sqrt(cell[3]) * 0.21) * U, 0, Math.PI * 2)
      c.fillStyle = zone[i] ? 'rgba(200, 67, 43, 0.62)' : 'rgba(110, 118, 130, 0.5)'
      c.fill()
    }
  }

  if (layer === 'provinces') {
    const share = new Map(v3.provinces.map((p) => [p.name, p.within5]))
    for (const m of munis) {
      const v = share.get(m.province)
      c.fillStyle = v == null ? '#ffffff' : SHARE(v)
      c.fill(m.path, 'evenodd')
      if (v == null) {
        // no figure: hatched
        c.save()
        c.clip(m.path, 'evenodd')
        c.strokeStyle = 'rgba(90, 90, 90, 0.35)'
        c.lineWidth = 1
        c.beginPath()
        for (let t = -SIZE; t < SIZE; t += 6) {
          c.moveTo(t, SIZE)
          c.lineTo(t + SIZE, 0)
        }
        c.stroke()
        c.restore()
      }
    }
    c.fillStyle = 'rgba(95, 154, 69, 0.4)'
    c.fill(allAreas(), 'evenodd')
  }

  c.save()
  c.clip(coast, 'evenodd')
  c.strokeStyle = layer === 'provinces' ? 'rgba(29, 29, 27, 0.8)' : 'rgba(70, 80, 95, 0.35)'
  c.lineWidth = (layer === 'provinces' ? 1.1 : 0.7) * U
  c.stroke(provLines)
  c.restore()
  c.strokeStyle = C.ink3
  c.lineWidth = 0.6 * U
  c.stroke(coast)
}

// --- 7. the grid block (visual4.ts, GridMap) -------------------------------------------------------

const GRID_RED = '#c8432b'
const CLASS_COLOR: Record<number, string> = { 3: GRID_RED, 2: '#eba795', 1: '#c3c7ce', 0: '#dde0e5', [-1]: '#eceef1' }
const CLEARED = [...Array(6)].map((_, i) => css(mix(hex(GRID_RED), hex('#dde0e5'), i / 5)))

/**
 * `pop` 0–1: the dots coming in, each at its own moment; `year`: the red cleared up to then, where
 * the operators expect each area's shortage solved (none cleared before 2026).
 */
function drawGrid(ctx: CanvasRenderingContext2D, cam: Cam, pop = 1, year = 0) {
  setCam(ctx, cam)
  const d = grid.dots
  const r = grid.step * S0 * 0.44
  const buckets = new Map<string, Path2D>()
  for (let i = 0, n = 0; i < d.length; i += 4, n++) {
    const a = clamp01((pop * 1.4 - noise(n, 3) * 1.0) / 0.4)
    if (a <= 0) continue
    // a pop: over-large for a moment, then its size
    const rr = r * (a < 1 ? easeOut(a) * (1 + 0.5 * (1 - a)) : 1)
    let colour = CLASS_COLOR[d[i + 2]]
    if (d[i + 2] >= 2 && d[i + 3] > 0 && year > 0) {
      const k = clamp01((year - d[i + 3]) / 0.9)
      if (k > 0) colour = CLEARED[Math.round(k * 5)]
    }
    const x = bx(grid.x0 + d[i] * grid.step)
    const y = by(grid.y0 - d[i + 1] * grid.step)
    let p = buckets.get(colour)
    if (!p) buckets.set(colour, (p = new Path2D()))
    p.moveTo(x + rr, y)
    p.arc(x, y, rr, 0, Math.PI * 2)
  }
  for (const [colour, p] of buckets) {
    ctx.fillStyle = colour
    ctx.fill(p)
  }
}

// --- 8. the wave (wave.ts) -------------------------------------------------------------------------

const DUSK = ['#4a3d8c', '#5b56a6', '#7d8cc4', '#bdb9c4', '#c9b06a', '#d8a03f', '#c9573c'].map(hex)
const GREY: RGB = [214, 215, 219]
const NONE: RGB = [228, 229, 232]
const STEPS = 50
const KNOTS = [-9, -6, -3, -1, 1, 3, 6, 9]
const RAMP: RGB[] = Array.from({ length: STEPS }, (_, j) => {
  const u = Math.max(0, Math.min(6, ((j + 0.5) / STEPS) * 7 - 0.5))
  const k = Math.min(5, Math.floor(u))
  return mix(DUSK[k], DUSK[k + 1], u - k)
})
function stepOf(v: number) {
  let p: number
  if (v <= KNOTS[0]) p = 0
  else if (v >= KNOTS[7]) p = 1
  else {
    let k = 0
    while (v > KNOTS[k + 1]) k++
    p = (k + (v - KNOTS[k]) / (KNOTS[k + 1] - KNOTS[k])) / 7
  }
  return Math.min(STEPS - 1, Math.floor(p * STEPS))
}
/** Each municipality's colour each year: its area's yearly rise against the middle municipality's. */
function waveColours(): (RGB | null)[][] {
  const wmed = (p: [number, number][]) => {
    p.sort((a, b) => a[0] - b[0])
    const tot = p.reduce((s, q) => s + q[1], 0)
    let acc = 0
    for (const [v, k] of p) if ((acc += k) >= tot / 2) return v
    return null
  }
  const own = wave.m.map((m) => wave.years.map((_, i) => (m.few ? null : i > 0 && m.price[i] && m.price[i - 1] ? 100 * (m.price[i]! / m.price[i - 1]! - 1) : null)))
  const agg = wave.m.map((m) =>
    wave.years.map((_, i) => {
      const q = m.nb.map(([j, k]) => [own[j][i], k]).filter((x) => x[0] != null) as [number, number][]
      return q.length ? wmed(q) : null
    }),
  )
  const mid = wave.years.map((_, i) => {
    const v = own.map((o) => o[i]).filter((x) => x != null).sort((a, b) => a! - b!) as number[]
    return v.length ? v[v.length >> 1] : null
  })
  return agg.map((row) => row.map((v, i) => (v == null || mid[i] == null ? null : RAMP[stepOf(v - mid[i]!)])))
}
const FLICKERS = [
  [[0, 0], [0.15, 0.55], [0.25, 0.32], [0.45, 0.85], [0.55, 0.66], [0.75, 1], [1, 1]],
  [[0, 0], [0.2, 0.42], [0.32, 0.22], [0.55, 0.9], [0.65, 0.76], [0.85, 1], [1, 1]],
  [[0, 0], [0.3, 0.7], [0.42, 0.5], [0.7, 1], [1, 1]],
  [[0, 0], [0.5, 0.62], [0.6, 0.46], [0.9, 1], [1, 1]],
]
function flicker(u: number, f: number[][]) {
  if (u <= 0) return 0
  if (u >= 1) return 1
  let k = 0
  while (u > f[k + 1][0]) k++
  const [a, va] = f[k]
  const [b, vb] = f[k + 1]
  const e = (u - a) / (b - a)
  return va + e * e * (3 - 2 * e) * (vb - va)
}
/**
 * `on`: seconds since the tubes were switched on (each municipality comes on at its own moment, in
 * its own stutter, from grey); `year`: the year index shown, fractional between two.
 */
function drawWave(ctx: CanvasRenderingContext2D, cam: Cam, on = 9, year = wave.years.length - 1) {
  setCam(ctx, cam)
  const i0 = Math.floor(year)
  const f = year - i0
  const i1 = Math.min(wave.years.length - 1, i0 + 1)
  wave.m.forEach((m, i) => {
    const a = waveColour[i][i0]
    const b = f > 0.001 ? waveColour[i][i1] : a
    let c: RGB = a && b ? mix(a, b, f) : ((f < 0.5 ? a : b) ?? NONE)
    const start = 0.05 + noise(i, 1) * 0.4
    const u = (on - start) / (0.3 + noise(i, 2) * 0.2)
    c = mix(GREY, c, flicker(u, FLICKERS[Math.floor(noise(i, 3) * FLICKERS.length)]))
    ctx.fillStyle = css(c)
    ctx.fill(m.path)
  })
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 0.6
  for (const m of wave.m) ctx.stroke(m.path)
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'
  ctx.lineWidth = 1.3
  ctx.stroke(wave.prov)
  ctx.strokeStyle = 'rgba(21,24,29,0.22)'
  ctx.lineWidth = 0.8
  ctx.stroke(wave.edge)
}

// --- 9. the white-card model (visual11.ts) ------------------------------------------------------------

const RED = '#E2412F'
const RED_WALL = '#A42619'
const SHADOW = 'rgba(40, 30, 20, 0.27)'
const SUN = { sx: 0.9, sy: -0.81, up: 0.55 }
/** Amsterdam's pipeline is drawn about here, to keep its numbers small at close range. */
const ORIGIN: [number, number] = [121800, 487200]

function amsterdamBlocks(file: { origin: [number, number]; buildings: { id: string; homes: number; h: number; p: number[] }[] }): Block[] {
  const area2 = (r: number[]) => {
    let a = 0
    for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length
      a += r[i] * r[j + 1] - r[j] * r[i + 1]
    }
    return a
  }
  return file.buildings
    .filter((b) => b.id.startsWith('0363') && b.homes > 0)
    .map((b, n) => {
      let r: number[] = []
      for (let i = 0; i < b.p.length; i += 2) r.push(file.origin[0] + b.p[i] / 10 - ORIGIN[0], file.origin[1] + b.p[i + 1] / 10 - ORIGIN[1])
      if (area2(r) < 0) {
        const rev: number[] = []
        for (let i = r.length - 2; i >= 0; i -= 2) rev.push(r[i], r[i + 1])
        r = rev
      }
      return { ring: r, h: b.h, born: noise(n, 5) }
    })
}
function ringTo(p: Path2D, r: number[], dx = 0, dy = 0) {
  p.moveTo(r[0] + dx, r[1] + dy)
  for (let i = 2; i < r.length; i += 2) p.lineTo(r[i] + dx, r[i + 1] + dy)
  p.closePath()
}
function sweepTo(p: Path2D, r: number[], dx: number, dy: number) {
  ringTo(p, r)
  const n = r.length
  for (let i = 0; i < n; i += 2) {
    const ax = r[i], ay = r[i + 1], bx2 = r[(i + 2) % n], by2 = r[(i + 3) % n]
    if ((bx2 - ax) * dy - (by2 - ay) * dx > 0) {
      p.moveTo(ax, ay); p.lineTo(bx2, by2); p.lineTo(bx2 + dx, by2 + dy); p.lineTo(ax + dx, ay + dy)
    } else {
      p.moveTo(ax, ay); p.lineTo(ax + dx, ay + dy); p.lineTo(bx2 + dx, by2 + dy); p.lineTo(bx2, by2)
    }
    p.closePath()
  }
  ringTo(p, r, dx, dy)
}

// tiles: loaded on demand, each frame waits for its own
const images = new Map<string, Promise<HTMLImageElement | null>>()
const ready = new Map<string, HTMLImageElement | null>()
function tile(city: string, m: number, c: number, r: number) {
  const key = `${city}/${m}/${c}_${r}`
  if (!images.has(key)) {
    const img = new Image()
    img.src = `${BASE}v11/${key}.webp`
    images.set(
      key,
      img.decode().then(
        () => (ready.set(key, img), img),
        () => (ready.set(key, null), null),
      ),
    )
  }
  return key
}
/** The tiles of one pyramid the camera needs: the coarsest under all, the sharpest that pays. */
function tilesFor(city: 'nl' | 'amsterdam', cam: Cam, upTo = Infinity) {
  const d = city === 'nl' ? tiles.nl : tiles.ams
  const mt = 1 / (S0 * cam.z)
  if (mt > upTo) return []
  const [ex0, ey0, ex1, ey1] = d.extent
  const levels = [...d.levels].sort((a, b) => b.m - a.m)
  const fine = levels.filter((l) => l.m <= Math.max(mt * 1.4, levels[levels.length - 1].m)).pop() ?? levels[levels.length - 1]
  const pick = [levels[0], ...(fine !== levels[0] ? [fine] : [])]
  const half = SIZE / 2 / (S0 * cam.z)
  const rx0 = cam.x - (F0[0] / SIZE) * 2 * half, rx1 = cam.x + ((SIZE - F0[0]) / SIZE) * 2 * half
  const ry1 = cam.y + (F0[1] / SIZE) * 2 * half, ry0 = cam.y - ((SIZE - F0[1]) / SIZE) * 2 * half
  if (rx1 < ex0 || rx0 > ex1 || ry1 < ey0 || ry0 > ey1) return []
  const out: { key: string; x: number; y: number; span: number }[] = []
  for (const l of pick) {
    const span = d.tile * l.m
    const c0 = Math.max(0, Math.floor((rx0 - ex0) / span)), c1 = Math.min(l.cols - 1, Math.floor((rx1 - ex0) / span))
    const r0 = Math.max(0, Math.floor((ey1 - ry1) / span)), r1 = Math.min(l.rows - 1, Math.floor((ey1 - ry0) / span))
    for (let c = c0; c <= c1; c++) for (let r = r0; r <= r1; r++) out.push({ key: tile(city, l.m, c, r), x: ex0 + c * span, y: ey1 - r * span, span })
  }
  return out
}
const AMS_UP_TO = 16 * 1.4
function modelTiles(cam: Cam) {
  return [...tilesFor('nl', cam), ...tilesFor('amsterdam', cam, AMS_UP_TO)]
}

/**
 * The model, clipped to the municipalities (`clip` narrows it further, e.g. to the provinces
 * switched so far); `rise` 0–1 per block: Amsterdam's pipeline rising as red blocks.
 */
function drawModel(ctx: CanvasRenderingContext2D, cam: Cam, rise: number, clip: Path2D = wave.all) {
  ctx.save()
  setCam(ctx, cam)
  ctx.clip(clip)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.imageSmoothingQuality = 'high'
  for (const t of modelTiles(cam)) {
    const img = ready.get(t.key)
    if (!img) continue
    const [x, y] = toScreen(cam, t.x, t.y)
    const size = t.span * S0 * cam.z
    ctx.drawImage(img, x, y, size + 0.6, size + 0.6)
  }
  if (rise > 0) drawBlocks(ctx, cam, rise)
  ctx.restore()
}
function drawBlocks(ctx: CanvasRenderingContext2D, cam: Cam, rise: number) {
  const k = S0 * cam.z
  const [ox, oy] = toScreen(cam, ORIGIN[0], ORIGIN[1])
  ctx.setTransform(k, 0, 0, -k, ox, oy)
  const m = 1 / k
  // view in metres about ORIGIN, with room for shadows
  const vx0 = (0 - ox) * m - 200, vx1 = (SIZE - ox) * m + 200
  const vy0 = -(SIZE - oy) * m - 200, vy1 = -(0 - oy) * m + 200
  const inView = (r: number[]) => r[0] > vx0 && r[0] < vx1 && r[1] > vy0 && r[1] < vy1
  const far = clamp01((m - 6) / 4)
  const shown = blocks.filter((b) => inView(b.ring))
  // each block: dropped in at its own moment, its height easing up
  const grown = shown.map((b) => ({ b, e: easeOut((rise * 1.6 - b.born * 0.6) / 0.35) })).filter((g) => g.e > 0)
  if (far < 1) {
    ctx.globalAlpha = 1 - far
    const shadow = new Path2D(), wall = new Path2D(), roof = new Path2D()
    for (const { b, e } of grown) {
      const h = b.h * e
      sweepTo(shadow, b.ring, SUN.sx * h, SUN.sy * h)
      sweepTo(wall, b.ring, 0, SUN.up * h)
      ringTo(roof, b.ring, 0, SUN.up * h)
    }
    ctx.fillStyle = SHADOW
    ctx.fill(shadow)
    ctx.fillStyle = RED_WALL
    ctx.fill(wall)
    ctx.fillStyle = RED
    ctx.fill(roof)
  }
  if (far > 0) {
    ctx.globalAlpha = far
    const area = new Path2D()
    for (const { b } of grown) ringTo(area, b.ring)
    ctx.fillStyle = RED
    ctx.fill(area)
    // from afar a block is less than a pixel: a mark that stays visible
    ctx.lineWidth = 1.2 * m
    ctx.strokeStyle = RED
    ctx.stroke(area)
  }
  ctx.globalAlpha = 1
}

// --- the cut ---------------------------------------------------------------------------------------

/** When each part starts, in seconds. */
const T = {
  natura: 1.5,
  overload: 2.6,
  depo: 3.3,
  homes: 4.0,
  provinces: 4.7,
  grid: 5.4,
  wave: 7.3,
  model: 9.6,
  dive: 10.3,
  hold: 11.6,
  back: 12.4,
  recap: 13.6,
  rest: 14.4,
}
/** The red blocks: the share of their rise by second t. */
const rise = (t: number) => clamp01((t - T.dive - 0.9) / 1.4)
/** The wave's year at second t: 1996 for its tubes, then a year every 0.05 s. */
const waveYear = (t: number) => 1 + clamp01((t - T.wave - 0.6) / 1.5) * (wave.years.length - 2)
/** The grid's red, cleared to this year. */
const gridYear = (t: number) => (t < T.grid + 0.9 ? 0 : 2025.5 + ((t - T.grid - 0.9) / 0.9) * 11)

/** Hard cuts, where the camera gives a small push. */
const PUNCHES = [T.provinces, T.grid, T.wave]
/** Where the dive goes: south-east Amsterdam, where most of its pipeline is. */
const DIVE: [number, number] = [125000, 480500]
const DIVE_Z = 125

/** The camera at second t: a slow push in over the maps, the dive, the way back, the landing. */
function camera(t: number): Cam {
  const R: [number, number] = [121000, 470000]
  const drift = (s: number): Cam => {
    const k = clamp01(s / T.dive)
    let z = 1 + 0.05 * k
    for (const p of PUNCHES) if (s >= p) z += 0.022 * Math.exp(-(s - p) / 0.22)
    return { x: lerp(C0[0], R[0], 0.12 * k), y: lerp(C0[1], R[1], 0.12 * k), z }
  }
  if (t < T.dive) return drift(t)
  // a dive towards one point: its place on screen moves to the middle while the zoom runs in log
  const dive = (from: Cam, to: number, u: number, pFrom: [number, number], pTo: [number, number]): Cam => {
    const z = Math.exp(lerp(Math.log(from.z), Math.log(to), u))
    const k = ease(Math.min(1, u * 1.25))
    const px = lerp(pFrom[0], pTo[0], k), py = lerp(pFrom[1], pTo[1], k)
    return { x: DIVE[0] - (px - F0[0]) / (S0 * z), y: DIVE[1] + (py - F0[1]) / (S0 * z), z }
  }
  const start = drift(T.dive)
  const mid: [number, number] = [SIZE / 2, SIZE / 2]
  if (t < T.hold) return dive(start, DIVE_Z, ease((t - T.dive) / (T.hold - T.dive)), toScreen(start, ...DIVE), mid)
  // held, drifting a little across the blocks as they rise
  const hold = (s: number): Cam => {
    const k = (s - T.hold) / (T.back - T.hold)
    return { x: DIVE[0] + 220 * k, y: DIVE[1] + 60 * k, z: DIVE_Z * (1 + 0.1 * k) }
  }
  if (t < T.back) return hold(t)
  const top = hold(T.back)
  if (t < T.recap) {
    const u = ease((t - T.back) / (T.recap - T.back))
    // reversed: from the middle back to where the point lies on the resting country
    const z = Math.exp(lerp(Math.log(top.z), 0, u))
    const pFrom = toScreen(top, ...DIVE), pTo = toScreen(REST, ...DIVE)
    const k = ease(Math.max(0, u * 1.25 - 0.25))
    const px = lerp(pFrom[0], pTo[0], k), py = lerp(pFrom[1], pTo[1], k)
    return { x: DIVE[0] - (px - F0[0]) / (S0 * z), y: DIVE[1] + (py - F0[1]) / (S0 * z), z }
  }
  // the landing: a touch close, settling to rest on the last frame
  return { ...REST, z: 1 + 0.012 * (1 - easeOut((t - T.recap) / (SECONDS - T.recap - 1 / FPS))) }
}

type Look = (ctx: CanvasRenderingContext2D, cam: Cam) => void
const LOOKS: Record<string, Look> = {
  density: (c, cam) => drawDensity(c, cam),
  natura: (c, cam) => drawPlate(c, 'natura', cam),
  overload: (c, cam) => drawPlate(c, 'overload', cam),
  depo: (c, cam) => drawPlate(c, 'depo', cam),
  homes: (c, cam) => drawPlate(c, 'homes', cam),
  provinces: (c, cam) => drawPlate(c, 'provinces', cam),
  grid: (c, cam) => drawGrid(c, cam, 1, 2037),
  wave: (c, cam) => drawWave(c, cam),
  model: (c, cam) => drawModel(c, cam, 1),
}
/** The flip back: each map for a few frames, faster towards the end, landing on the first. */
const RECAP: [string, number][] = [
  ['model', 3],
  ['wave', 3],
  ['grid', 2],
  ['provinces', 2],
  ['homes', 2],
  ['depo', 2],
  ['overload', 2],
  ['natura', 3],
]

/** A wipe's edge: a thin rule of ink along it. */
function rule(ctx: CanvasRenderingContext2D, draw: (c: CanvasRenderingContext2D) => void, a = 0.75) {
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = a
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 1.4
  ctx.beginPath()
  draw(ctx)
  ctx.stroke()
  ctx.globalAlpha = 1
}
/** Draws `look` inside a screen-space clip. */
function within(ctx: CanvasRenderingContext2D, clip: (c: CanvasRenderingContext2D) => void, look: () => void) {
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.beginPath()
  clip(ctx)
  ctx.clip()
  look()
  ctx.restore()
}
function faded(ctx: CanvasRenderingContext2D, a: number, look: () => void) {
  if (a <= 0) return
  ctx.save()
  ctx.globalAlpha = a
  look()
  ctx.restore()
}

/** Everything frame f needs that loads (tiles), so the frame draws complete. */
export async function prepare(f: number) {
  const t = f / FPS
  const keys: string[] = []
  if (t >= T.model - 0.1 && t < T.recap + 1) for (const x of modelTiles(camera(t))) keys.push(x.key)
  if (t >= T.recap) for (const x of modelTiles(REST)) keys.push(x.key)
  await Promise.all(keys.map((k) => images.get(k)))
}

/** Paints frame f. */
export function frame(ctx: CanvasRenderingContext2D, f: number) {
  const t = f / FPS
  const cam = camera(t)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.fillStyle = C.paper
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const L = (name: string) => () => LOOKS[name](ctx, cam)

  if (t < T.natura) {
    // the density map, inked in from the densest town out
    drawDensity(ctx, cam, clamp01(t / 1.05))
  } else if (t < T.overload) {
    // a scan, top to bottom: Natura 2000 under the rule
    const y = SIZE * ease((t - T.natura) / 0.42)
    L('density')()
    within(ctx, (c) => c.rect(0, 0, SIZE, y), L('natura'))
    if (y > 0 && y < SIZE) rule(ctx, (c) => (c.moveTo(0, y), c.lineTo(SIZE, y)))
  } else if (t < T.depo) {
    // a dissolve
    const a = ease((t - T.overload) / 0.3)
    faded(ctx, 1 - a, L('natura'))
    faded(ctx, a, L('overload'))
  } else if (t < T.homes) {
    // a diagonal wipe, from the north-west
    const k = ease((t - T.depo) / 0.3) * SIZE * 2.1 - 0.05 * SIZE
    L('overload')()
    const diag = (c: CanvasRenderingContext2D) => (c.moveTo(k, 0), c.lineTo(k - SIZE, SIZE))
    within(ctx, (c) => (c.moveTo(0, 0), c.lineTo(k, 0), c.lineTo(k - SIZE, SIZE), c.lineTo(0, SIZE), c.closePath()), L('depo'))
    if (k > 0 && k < 2 * SIZE) rule(ctx, diag)
  } else if (t < T.provinces) {
    // an iris, opening from the Veluwe
    const [cx, cy] = toScreen(cam, 182000, 465000)
    const r = ease((t - T.homes) / 0.34) * SIZE * 1.5
    L('depo')()
    within(ctx, (c) => c.arc(cx, cy, r, 0, Math.PI * 2), L('homes'))
    if (r > 0 && r < SIZE * 1.5) rule(ctx, (c) => c.arc(cx, cy, r, 0, Math.PI * 2))
  } else if (t < T.grid) {
    // a hard cut
    L('provinces')()
  } else if (t < T.wave) {
    // the dots stipple in over the provinces, which go; then the red clears, year by year
    const s = t - T.grid
    faded(ctx, 1 - ease(s / 0.45), L('provinces'))
    drawGrid(ctx, cam, clamp01(s / 0.5), gridYear(t))
  } else if (t < T.model) {
    // the wave: grey over the dots, the tubes coming on, then the years
    const s = t - T.wave
    faded(ctx, 1 - ease(s / 0.18), () => drawGrid(ctx, cam, 1, 2037))
    faded(ctx, ease(s / 0.12), () => drawWave(ctx, cam, s * 1.0, waveYear(t)))
  } else if (t < T.dive) {
    // the model, province by province, west to east
    const s = t - T.model
    drawWave(ctx, cam, 9, waveYear(t))
    const clip = new Path2D()
    const n = wave.provShapes.length
    wave.provShapes.forEach((p, i) => {
      if (s >= 0.035 * i + 0.1 * noise(i, 4)) clip.addPath(p.path)
    })
    if (s < 0.035 * n + 0.1) drawModel(ctx, cam, 0, clip)
    else drawModel(ctx, cam, 0)
  } else if (t < T.recap) {
    // the dive into Amsterdam, the blocks rising, and back
    drawModel(ctx, cam, rise(t))
  } else if (t < T.rest) {
    let k = Math.floor((t - T.recap) * FPS + 1e-6)
    const at = RECAP.find(([, n]) => (k -= n) < 0)
    L(at ? at[0] : 'density')()
  } else {
    L('density')()
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
}
