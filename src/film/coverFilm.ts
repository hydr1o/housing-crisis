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
 *   8. night falls: current crackles between the towns as blue light (an impression, not data)
 *   9. moves between municipalities as glowing arcs (moves.html's routes, drawn for the look)
 *  10. the wave, rolling out from Amsterdam, 2013 to 2025
 *  11. visual 11's white-card model, province by province, the four big cities' pipelines lit red
 *  12. a flip back through all of them, landing on the blue map, where the film rests
 *
 * Colours and data are each visual's own (see the files named at each painter); every map takes
 * the wave's province borders, which follow the land. The film is drawn on the magazine's paper; the
 * projector's weave, flicker and slips at the cuts are drawn here, and the grain plate is laid over
 * the land only (see mask), at its own pixels, by scripts/video/cover-film.mjs, which renders it.
 *
 * `frame(ctx, f)` paints frame f; the same f always gives the same picture.
 */
import * as d3 from 'd3'
import { C } from '../housing/canvas/theme'
import { densityColor } from '../housing/visual1'

export const SIZE = 1472
export const FPS = 24
export const SECONDS = 16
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
/** The projector's weave this frame, in frame pixels: the whole picture moves in the gate. */
let weave: [number, number] = [0, 0]

/** Base frame pixels to the camera's (a similarity: the base fit zoomed about the camera's centre). */
const camMatrix = (c: Cam) => [c.z, 0, 0, c.z, F0[0] * (1 - c.z) + c.z * S0 * (C0[0] - c.x) + weave[0], F0[1] * (1 - c.z) + c.z * S0 * (c.y - C0[1]) + weave[1]] as const
const toScreen = (c: Cam, x: number, y: number): [number, number] => [F0[0] + (x - c.x) * S0 * c.z + weave[0], F0[1] - (y - c.y) * S0 * c.z + weave[1]]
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

/** One offscreen canvas for light: drawn additively, then laid on with its bloom. */
const glowCanvas = document.createElement('canvas')
glowCanvas.width = glowCanvas.height = SIZE
const glow = glowCanvas.getContext('2d')!
function clearGlow(cam: Cam) {
  glow.setTransform(1, 0, 0, 1, 0, 0)
  glow.globalCompositeOperation = 'source-over'
  glow.globalAlpha = 1
  glow.clearRect(0, 0, SIZE, SIZE)
  glow.globalCompositeOperation = 'lighter'
  glow.lineCap = 'round'
  glow.lineJoin = 'round'
  setCam(glow, cam)
}
/**
 * The light onto the frame: a wide soft bloom, a tight one, then the light itself; on the land only,
 * so no haze reaches the paper around it.
 */
function layGlow(ctx: CanvasRenderingContext2D, cam: Cam, a = 1, bloom = 1) {
  ctx.save()
  setCam(ctx, cam)
  ctx.clip(wave.all)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalCompositeOperation = 'lighter'
  // two passes, not three: one wide bloom, then the light (each blur is a whole-frame filter)
  for (const [blur, k] of [
    [9, 1.2 * bloom],
    [0, 1],
  ] as const) {
    ctx.filter = blur ? `blur(${blur}px)` : 'none'
    ctx.globalAlpha = a * k
    ctx.drawImage(glowCanvas, 0, 0)
  }
  ctx.restore()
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
  id: string
  prov: string
  cx: number
  cy: number
  few: boolean
  price: (number | null)[]
  nb: [number, number][]
  path: Path2D
  /** how far from Amsterdam, 0 to 1: the wave rolls out in this order */
  far: number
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
/** A wire: a gentle curve between two towns, sampled, with its length so far at each sample. */
interface Wire {
  pts: number[]
  cum: number[]
  len: number
  n: number
  speed: number
  trunk: boolean
  born: number
}
interface Arc {
  a: [number, number]
  q: [number, number]
  b: [number, number]
  L: number
  rank: number
}

let munis: Muni[] = []
let coast: Path2D
let coastRings: { path: Path2D; len: number }[] = []
let areas: Area[] = []
let v3: V3Map
let grid: { dots: number[]; step: number; x0: number; y0: number }
let wave: { years: number[]; m: WaveMun[]; prov: Path2D; edge: Path2D; provShapes: { path: Path2D; x: number }[]; all: Path2D }
let waveColour: (RGB | null)[][] = []
let tiles: { nl: TileIndex; ams: TileIndex }
let marks: { x: number; y: number; r: number; born: number }[] = []
let wires: Wire[] = []
let towns: { x: number; y: number; r: number; seed: number }[] = []
let arcs: Arc[] = []
const plates = new Map<string, HTMLCanvasElement>()

/** Loads every map's data and paints the static ones. */
export async function load() {
  const get = (p: string) => fetch(BASE + p).then((r) => r.json())
  const [map, n2k, v3map, v4grid, wmap, nlTiles, amsTiles, moves, ...pipelines] = await Promise.all([
    get('data/nl-map-2025.json'),
    get('data/natura2000.json'),
    get('data/v3-map.json'),
    get('data/v4-grid.json'),
    get('data/wave-map.json'),
    get('v11/nl/tiles.json'),
    get('v11/amsterdam/tiles.json'),
    get('moves/moves-2025.json'),
    ...CITIES.map((c) => get(`v11/${c.id}/pipeline.json`)),
  ])

  // visual 1's map: CBS 2025 municipalities and the coast
  munis = map.municipalities.map((m: { density: string; province: string; rings: number[][] }) => ({ density: Number(m.density), province: m.province, path: pathOf(m.rings), rank: 0 }))
  ;[...munis].sort((a, b) => b.density - a.density).forEach((m, i) => (m.rank = i / (munis.length - 1)))
  coast = pathOf(map.coast)
  coastRings = (map.coast as number[][]).map((r) => ({ path: pathOf([r], false), len: lengthOf(r) }))

  // the nitrogen block: Natura 2000 (four areas far out at sea left off, as on the page)
  const OFFSHORE = new Set([164, 165, 166, 168])
  areas = n2k.areas.filter((a: { nr: number }) => !OFFSHORE.has(a.nr)).map((a: { nr: number; rings: number[][] }) => ({ nr: a.nr, rings: a.rings, path: pathOf(a.rings) }))
  v3 = v3map

  grid = { dots: v4grid.dots, step: v4grid.step, x0: v4grid.x0, y0: v4grid.y0 }

  // the wave, whose province borders (between municipalities, on land) every map takes
  const AMS = [121800, 487200]
  const wm: WaveMun[] = wmap.m.map((m: Omit<WaveMun, 'path' | 'far'> & { rings: number[][] }) => ({ ...m, path: pathOf(m.rings), far: Math.hypot(m.cx - AMS[0], m.cy - AMS[1]) }))
  const farthest = Math.max(...wm.map((m) => m.far))
  for (const m of wm) m.far /= farthest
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
  marks = cityMarks(pipelines)

  const centre = new Map(wm.map((m) => [m.id, [bx(m.cx), by(m.cy)] as [number, number]]))
  const people = new Map<string, number>(map.municipalities.map((m: { id: string; people: string }) => [m.id, Number(m.people)]))
  buildWires(wm.map((m) => ({ x: bx(m.cx), y: by(m.cy), people: people.get(m.id) ?? 0 })))
  buildArcs(moves, centre)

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

/** A static map painted once at 1.5 times the frame's resolution, in base pixels (the camera never
 * comes much closer than 1.2, and five plates at 2x weigh on the renderer's memory). */
const PL = 1.5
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
    ctx.stroke(wave.prov)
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
  c.stroke(wave.prov)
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

  c.strokeStyle = layer === 'provinces' ? 'rgba(29, 29, 27, 0.8)' : 'rgba(70, 80, 95, 0.35)'
  c.lineWidth = (layer === 'provinces' ? 1.1 : 0.7) * U
  c.stroke(wave.prov)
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

// --- night: the land in the dark -------------------------------------------------------------------

const NIGHT: RGB = [10, 17, 36]
function drawNight(ctx: CanvasRenderingContext2D, cam: Cam, a = 1) {
  if (a <= 0) return
  setCam(ctx, cam)
  ctx.globalAlpha = a
  ctx.fillStyle = css(NIGHT)
  ctx.fill(wave.all)
  ctx.strokeStyle = 'rgba(120, 160, 255, 0.16)'
  ctx.lineWidth = 0.8
  ctx.stroke(wave.prov)
  ctx.globalAlpha = 1
}

// --- 8. current between the towns ------------------------------------------------------------------

/** Wires between neighbouring towns, and trunk lines between the big cities, as gentle curves. */
function buildWires(nodes: { x: number; y: number; people: number }[]) {
  const pairs = new Map<string, [number, number, boolean]>()
  const add = (i: number, j: number, trunk: boolean) => {
    const k = i < j ? `${i}-${j}` : `${j}-${i}`
    const had = pairs.get(k)
    if (!had || trunk) pairs.set(k, [i, j, trunk || !!had?.[2]])
  }
  const near = (i: number, among: number[], k: number) =>
    among
      .filter((j) => j !== i)
      .sort((a, b) => Math.hypot(nodes[a].x - nodes[i].x, nodes[a].y - nodes[i].y) - Math.hypot(nodes[b].x - nodes[i].x, nodes[b].y - nodes[i].y))
      .slice(0, k)
  const ids = nodes.map((_, i) => i)
  for (const i of ids) for (const j of near(i, ids, 4)) add(i, j, false)
  const big = [...ids].sort((a, b) => nodes[b].people - nodes[a].people).slice(0, 16)
  for (const i of big) for (const j of near(i, big, 3)) add(i, j, true)

  wires = [...pairs.values()].map(([i, j, trunk], n) => {
    const a = nodes[i], b = nodes[j]
    const dx = b.x - a.x, dy = b.y - a.y
    const bend = (noise(n, 21) - 0.5) * (trunk ? 0.3 : 0.45)
    const qx = (a.x + b.x) / 2 - dy * bend, qy = (a.y + b.y) / 2 + dx * bend
    const pts: number[] = []
    const cum: number[] = []
    const N = 24
    let len = 0
    for (let s = 0; s <= N; s++) {
      const t = s / N, u = 1 - t
      const x = u * u * a.x + 2 * u * t * qx + t * t * b.x
      const y = u * u * a.y + 2 * u * t * qy + t * t * b.y
      if (s) len += Math.hypot(x - pts[pts.length - 2], y - pts[pts.length - 1])
      pts.push(x, y)
      cum.push(len)
    }
    // the wire is read from either end, so current runs both ways
    if (noise(n, 22) < 0.5) {
      const rp: number[] = []
      for (let s = N; s >= 0; s--) rp.push(pts[2 * s], pts[2 * s + 1])
      return { pts: rp, cum: cum.map((c) => len - c).reverse(), len, n, speed: (trunk ? 300 : 170) * (0.8 + 0.4 * noise(n, 23)), trunk, born: 0 }
    }
    return { pts, cum, len, n, speed: (trunk ? 300 : 170) * (0.8 + 0.4 * noise(n, 23)), trunk, born: 0 }
  })
  // wires come on from Amsterdam outward
  const ax = bx(121800), ay = by(487200)
  const far = Math.max(...wires.map((w) => Math.hypot(w.pts[0] - ax, w.pts[1] - ay)))
  for (const w of wires) w.born = (Math.hypot(w.pts[0] - ax, w.pts[1] - ay) / far) * 0.7 + noise(w.n, 24) * 0.15
  towns = big.map((i, k) => ({ x: nodes[i].x, y: nodes[i].y, r: 1.4 + Math.sqrt(nodes[i].people) / 420, seed: k }))
}
function pointOn(w: Wire, d: number): [number, number] {
  const c = w.cum
  let lo = 0, hi = c.length - 1
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1
    if (c[m] < d) lo = m
    else hi = m
  }
  const f = (d - c[lo]) / Math.max(1e-6, c[hi] - c[lo])
  return [lerp(w.pts[2 * lo], w.pts[2 * hi], f), lerp(w.pts[2 * lo + 1], w.pts[2 * hi + 1], f)]
}
/** `s`: seconds since the current came on; `a`: its strength (for fading out). */
function drawPower(ctx: CanvasRenderingContext2D, cam: Cam, s: number, a = 1) {
  clearGlow(cam)
  const g = glow
  // the wires, drawn on from Amsterdam, faint
  for (const trunk of [false, true]) {
    const p = new Path2D()
    for (const w of wires) {
      if (w.trunk !== trunk) continue
      const k = clamp01((s - w.born) / 0.35)
      if (k <= 0) continue
      const end = w.len * easeOut(k)
      p.moveTo(w.pts[0], w.pts[1])
      for (let i = 1; i < w.cum.length && w.cum[i] <= end; i++) p.lineTo(w.pts[2 * i], w.pts[2 * i + 1])
      const [ex, ey] = pointOn(w, end)
      p.lineTo(ex, ey)
    }
    g.strokeStyle = trunk ? 'rgba(70, 140, 255, 0.34)' : 'rgba(60, 120, 255, 0.2)'
    g.lineWidth = trunk ? 0.9 : 0.55
    g.stroke(p)
  }
  // the current: sparks with tails, each at its own pace, crackling sideways as it runs; a wire
  // surges and drops out in fits, a few times a second
  const fr = Math.floor(s * 24)
  const J = 9
  const tails = Array.from({ length: J }, () => new Path2D())
  const heads = new Path2D()
  for (const w of wires) {
    const on = s - w.born - 0.2
    if (on <= 0) continue
    const surge = noise(w.n, 50 + Math.floor(s * 7))
    const level = surge > 0.9 ? 1.6 : 0.25 + 0.85 * surge
    const count = w.trunk ? 7 : 2 + Math.floor(noise(w.n, 25) * 4)
    for (let q = 0; q < count; q++) {
      if (noise(w.n * 7 + q, 60 + Math.floor(s * 9)) > level) continue
      const pace = w.speed * (0.55 + 1.0 * noise(w.n, 70 + q))
      const tail = (w.trunk ? 46 : 28) * (0.6 + 0.9 * noise(w.n, 80 + q)) * (surge > 0.9 ? 1.5 : 1)
      const cycle = w.len + tail + 20 + 60 * noise(w.n, 26 + q)
      const d = (on * pace + (q / count + noise(w.n, 27 + q)) * cycle) % cycle
      if (d - tail > w.len) continue
      // the tail's points, each thrown off the wire a little, more at the head, new every frame
      const pts: [number, number][] = []
      for (let j = 0; j <= J; j++) {
        const dd = Math.max(0, Math.min(w.len, d - (tail * j) / J))
        const [x, y] = pointOn(w, dd)
        const amp = (2.6 * (1 - j / J) + 0.5) * (surge > 0.9 ? 1.8 : 1)
        pts.push([x + (noise(w.n * 13 + q * 3 + j, fr) - 0.5) * amp, y + (noise(w.n * 17 + q * 5 + j, fr + 0.5) - 0.5) * amp])
      }
      for (let j = 0; j < J; j++) {
        if (d - (tail * j) / J <= 0 || d - (tail * (j + 1)) / J >= w.len) continue
        tails[j].moveTo(pts[j + 1][0], pts[j + 1][1])
        tails[j].lineTo(pts[j][0], pts[j][1])
      }
      if (d <= w.len) {
        const r = 1.1 + 1.2 * noise(w.n + q, fr * 3)
        heads.moveTo(pts[0][0] + r, pts[0][1])
        heads.arc(pts[0][0], pts[0][1], r, 0, Math.PI * 2)
      }
    }
  }
  tails.forEach((p, j) => {
    const k = 1 - j / J
    g.strokeStyle = `rgba(${lerp(50, 160, k) | 0}, ${lerp(110, 215, k) | 0}, 255, ${k ** 1.5})`
    g.lineWidth = 0.7 + 1.6 * k
    g.stroke(p)
  })
  g.fillStyle = 'rgba(225, 240, 255, 1)'
  g.fill(heads)

  // arcing: for a frame, a jagged bolt jumps along a few wires at random
  const bolts = new Path2D()
  for (let b = 0; b < 7; b++) {
    if (noise(fr, 90 + b) > 0.55) continue
    const w = wires[Math.floor(noise(fr, 100 + b) * wires.length)]
    if (s - w.born < 0.4) continue
    const steps = 10
    for (let i = 0; i <= steps; i++) {
      const [x, y] = pointOn(w, (w.len * i) / steps)
      const ends = i === 0 || i === steps
      const x2 = x + (ends ? 0 : (noise(fr * 11 + b, i) - 0.5) * 7)
      const y2 = y + (ends ? 0 : (noise(fr * 13 + b, i + 0.5) - 0.5) * 9)
      if (i) bolts.lineTo(x2, y2)
      else bolts.moveTo(x2, y2)
    }
  }
  g.strokeStyle = 'rgba(190, 225, 255, 0.85)'
  g.lineWidth = 1.1
  g.stroke(bolts)

  // the big towns: a glow that stutters, throwing sparks off
  const sparks = new Path2D()
  for (const t of towns) {
    const k = clamp01((s - 0.15) / 0.4) * (0.55 + 0.45 * noise(t.seed, fr) + (noise(t.seed, fr + 0.3) > 0.93 ? 0.5 : 0))
    const r = t.r * (2.6 + 0.6 * k)
    const grad = g.createRadialGradient(t.x, t.y, 0, t.x, t.y, r * 3)
    grad.addColorStop(0, `rgba(200, 228, 255, ${Math.min(1, 0.95 * k)})`)
    grad.addColorStop(0.25, `rgba(90, 160, 255, ${0.5 * k})`)
    grad.addColorStop(1, 'rgba(40, 90, 255, 0)')
    g.fillStyle = grad
    g.beginPath()
    g.arc(t.x, t.y, r * 3, 0, Math.PI * 2)
    g.fill()
    if (s < 0.4) continue
    for (let i = 0; i < 9; i++) {
      const burst = Math.floor(s * 2 + noise(t.seed, i))
      if (noise(t.seed * 3 + i, burst) > 0.7) continue
      const life = (s * (0.9 + noise(t.seed, 110 + i)) + noise(t.seed, 120 + i)) % 1
      const ang = noise(t.seed, 130 + i + burst) * Math.PI * 2
      const dist = r * 0.8 + life * (14 + 26 * noise(t.seed, 140 + i))
      const x = t.x + Math.cos(ang) * dist, y = t.y + Math.sin(ang) * dist + life * life * 6
      const back = 3 + 4 * (1 - life)
      sparks.moveTo(x - Math.cos(ang) * back, y - Math.sin(ang) * back)
      sparks.lineTo(x, y)
    }
  }
  g.strokeStyle = 'rgba(170, 210, 255, 0.7)'
  g.lineWidth = 0.9
  g.stroke(sparks)
  layGlow(ctx, cam, a)
}

// --- 9. moves between municipalities (moves.html) ----------------------------------------------------

const LOSS: RGB = [255, 77, 94]
const GAIN: RGB = [47, 220, 134]
const SEG = 4
const DIR = Array.from({ length: SEG }, (_, k) => mix(LOSS, GAIN, k / (SEG - 1)))

/** The busiest routes, drawn as moves.html draws them: bent right of travel, red where they leave. */
function buildArcs(D: { nodes: { c: string; flag: unknown }[]; edges: number[] }, centre: Map<string, [number, number]>) {
  const list: { a: number; b: number; n: number }[] = []
  for (let i = 0; i < D.edges.length; i += 3) list.push({ a: D.edges[i], b: D.edges[i + 1], n: D.edges[i + 2] })
  const ok = (i: number) => !D.nodes[i].flag && centre.has(D.nodes[i].c)
  const top = list.filter((e) => ok(e.a) && ok(e.b) && e.a !== e.b).sort((x, y) => y.n - x.n).slice(0, 3200)
  const maxL = Math.log10(5000)
  arcs = top.map((e, i) => {
    const A = centre.get(D.nodes[e.a].c)!, Bp = centre.get(D.nodes[e.b].c)!
    const dx = Bp[0] - A[0], dy = Bp[1] - A[1]
    return { a: A, b: Bp, q: [(A[0] + Bp[0]) / 2 - dy * 0.22, (A[1] + Bp[1]) / 2 + dx * 0.22], L: Math.min(1, Math.log10(e.n + 1) / maxL), rank: i / (top.length - 1) }
  })
  arcs.reverse() // small first, big on top
}
/** The part of an arc from t0 to t1 (blossoming the quadratic), into a path. */
function subArc(p: Path2D, e: Arc, t0: number, t1: number) {
  const [A, Q, Bp] = [e.a, e.q, e.b]
  const u0 = 1 - t0, u1 = 1 - t1
  p.moveTo(u0 * u0 * A[0] + 2 * u0 * t0 * Q[0] + t0 * t0 * Bp[0], u0 * u0 * A[1] + 2 * u0 * t0 * Q[1] + t0 * t0 * Bp[1])
  p.quadraticCurveTo(
    u0 * u1 * A[0] + (u0 * t1 + t0 * u1) * Q[0] + t0 * t1 * Bp[0],
    u0 * u1 * A[1] + (u0 * t1 + t0 * u1) * Q[1] + t0 * t1 * Bp[1],
    u1 * u1 * A[0] + 2 * u1 * t1 * Q[0] + t1 * t1 * Bp[0],
    u1 * u1 * A[1] + 2 * u1 * t1 * Q[1] + t1 * t1 * Bp[1],
  )
}
/** `s`: seconds since the arcs began; they grow from where people left, the busiest first. */
function drawMoves(ctx: CanvasRenderingContext2D, cam: Cam, s: number, a = 1) {
  clearGlow(cam)
  const g = glow
  const buckets = new Map<string, { rgb: RGB; alpha: number; width: number; p: Path2D }>()
  const bucket = (rgb: RGB, alpha: number, width: number) => {
    const al = Math.round(alpha * 30) / 30, wd = Math.round(width * 4) / 4
    const key = `${rgb.join()}|${al}|${wd}`
    let b = buckets.get(key)
    if (!b) buckets.set(key, (b = { rgb, alpha: al, width: wd, p: new Path2D() }))
    return b.p
  }
  const comets = new Path2D()
  for (const e of arcs) {
    const start = 0.05 + 0.85 * Math.pow(e.rank, 0.8)
    const p = easeOut((s - start) / 0.55)
    if (p <= 0) continue
    const alpha = 0.03 + 0.4 * e.L * e.L
    const width = 0.4 + 1.8 * e.L * e.L
    for (let k = 0; k < SEG; k++) {
      const t0 = k / SEG, t1 = Math.min((k + 1) / SEG, p)
      if (t1 > t0) subArc(bucket(DIR[k], alpha, width), e, t0, t1)
    }
    // a light running along the busiest routes, and the tip of every arc still growing
    if (p < 1 && e.rank < 0.25) subArc(comets, e, Math.max(0, p - 0.06), p)
    else if (p >= 1 && e.rank < 0.035) {
      const u = (s * 0.55 + noise(e.rank * 977, 31)) % 1.4
      if (u < 1) subArc(comets, e, Math.max(0, u - 0.1), u)
    }
  }
  for (const b of buckets.values()) {
    g.strokeStyle = `rgba(${b.rgb.join()},${b.alpha})`
    g.lineWidth = b.width
    g.stroke(b.p)
  }
  g.strokeStyle = 'rgba(255, 236, 220, 0.4)'
  g.lineWidth = 1.2
  g.stroke(comets)
  layGlow(ctx, cam, a, 0.7)
}

// --- 10. the wave (wave.ts) ------------------------------------------------------------------------

const DUSK = ['#4a3d8c', '#5b56a6', '#7d8cc4', '#bdb9c4', '#c9b06a', '#d8a03f', '#c9573c'].map(hex)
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
/**
 * Each municipality's colour each year: its area's yearly rise against the middle municipality's,
 * then eased between neighbouring years (a quarter each side), so the film's quick run of years
 * moves in swells rather than jumps.
 */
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
  const raw = agg.map((row) => row.map((v, i) => (v == null || mid[i] == null ? null : RAMP[stepOf(v - mid[i]!)])))
  return raw.map((row) =>
    row.map((c, i) => {
      if (!c) return null
      let acc: RGB = [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5]
      let w = 0.5
      for (const j of [i - 1, i + 1]) {
        const n = row[j]
        if (!n) continue
        acc = [acc[0] + n[0] * 0.25, acc[1] + n[1] * 0.25, acc[2] + n[2] * 0.25]
        w += 0.25
      }
      return [acc[0] / w, acc[1] / w, acc[2] / w] as RGB
    }),
  )
}
const Y2013 = 18
/**
 * `roll` 0–1: the colours rolling out from Amsterdam over the night (or whatever is under);
 * `year`: the year index shown, eased between two as on the wave's own page.
 */
function drawWave(ctx: CanvasRenderingContext2D, cam: Cam, roll = 1, year = wave.years.length - 1) {
  setCam(ctx, cam)
  const i0 = Math.floor(year)
  const f = year - i0
  const i1 = Math.min(wave.years.length - 1, i0 + 1)
  wave.m.forEach((m, i) => {
    const k = ease((roll * 1.5 - m.far) / 0.5)
    if (k <= 0) return
    const a = waveColour[i][i0]
    const b = f > 0.001 ? waveColour[i][i1] : a
    const c: RGB = a && b ? mix(a, b, f) : ((f < 0.5 ? a : b) ?? NONE)
    ctx.globalAlpha = k
    ctx.fillStyle = css(c)
    ctx.fill(m.path)
  })
  ctx.globalAlpha = clamp01(roll * 1.5 - 0.5)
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
  ctx.globalAlpha = 1
}

// --- 11. the white-card model (visual11.ts) ------------------------------------------------------------

/** The four big cities in visual 11, with their BAG municipality codes; they light up in this order. */
const CITIES = [
  { id: 'amsterdam', bag: '0363' },
  { id: 'rotterdam', bag: '0599' },
  { id: 'den-haag', bag: '0518' },
  { id: 'utrecht', bag: '0344' },
]
/**
 * The big cities' pipelines (each city's own buildings, as visual 11 keeps them), as marks large
 * enough to read with the whole country in view.
 */
const MARK_RED = '#f2190f'
type PipelineFile = { origin: [number, number]; buildings: { id: string; homes: number; p: number[] }[] }
function cityMarks(files: PipelineFile[]) {
  return files
    .flatMap((file, ci) =>
      file.buildings
        .filter((b) => b.id.startsWith(CITIES[ci].bag) && b.homes > 0)
        .map((b, n) => {
          let x = 0, y = 0
          const k = b.p.length / 2
          for (let i = 0; i < b.p.length; i += 2) {
            x += file.origin[0] + b.p[i] / 10
            y += file.origin[1] + b.p[i + 1] / 10
          }
          return { x: x / k, y: y / k, r: 2 + Math.sqrt(b.homes) * 0.17, born: ci * 0.17 + noise(n + ci * 5000, 5) * 0.45 }
        }),
    )
    .sort((a, b) => b.r - a.r)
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
const modelTiles = (cam: Cam) => [...tilesFor('nl', cam), ...tilesFor('amsterdam', cam, AMS_UP_TO)]

/**
 * The model, clipped to the municipalities (`clip` narrows it further, e.g. to the provinces
 * switched so far); `lit` 0–1: the big cities' pipelines coming up in red, Amsterdam first.
 */
function drawModel(ctx: CanvasRenderingContext2D, cam: Cam, lit: number, clip: Path2D = wave.all) {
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
  ctx.restore()
  if (lit > 0) drawMarks(ctx, cam, lit)
}
function drawMarks(ctx: CanvasRenderingContext2D, cam: Cam, lit: number) {
  const dots = new Path2D()
  for (const m of marks) {
    const k = easeOut((lit * 1.5 - m.born * 0.5) / 0.4)
    if (k <= 0) continue
    const [x, y] = toScreen(cam, m.x, m.y)
    const r = m.r * (k < 1 ? k * (1 + 0.6 * (1 - k)) : 1)
    dots.moveTo(x + r, y)
    dots.arc(x, y, r, 0, Math.PI * 2)
  }
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  // a red haze under the marks, so the city reads as one red place from afar
  ctx.filter = 'blur(10px)'
  ctx.globalAlpha = 0.8 * clamp01(lit * 2)
  ctx.fillStyle = MARK_RED
  ctx.fill(dots)
  ctx.filter = 'none'
  ctx.globalAlpha = 1
  ctx.fill(dots)
  ctx.restore()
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
  power: 7.2,
  moves: 9.3,
  wave: 11.3,
  model: 13.4,
  recap: 14.7,
  rest: 15.6,
}
/** The grid's red, cleared to this year. */
const gridYear = (t: number) => (t < T.grid + 0.8 ? 0 : 2025.5 + ((t - T.grid - 0.8) / 0.85) * 11)
/** The wave's year: 2013 while it rolls out, then on to 2025, slowing into each end. */
const waveYear = (t: number) => Y2013 + ease((t - T.wave - 0.55) / 1.45) * (wave.years.length - 1 - Y2013)

/** Hard cuts: the camera gives a small push, and the print slips in the gate for a frame. */
const CUTS = [T.provinces, T.grid, T.recap]
/** Where the camera leans at the end: the Randstad, its four cities lit red. */
const AMS: [number, number] = [104000, 464000]

/** The camera at second t: a slow push in over the maps, a lean towards the Randstad, the landing. */
function camera(t: number): Cam {
  if (t >= T.recap) return { ...REST, z: 1 + 0.012 * (1 - easeOut((t - T.recap) / (SECONDS - T.recap - 1 / FPS))) }
  const R: [number, number] = [121000, 470000]
  const k = clamp01(t / T.model)
  let z = 1 + 0.06 * k
  for (const p of CUTS) if (t >= p) z += 0.022 * Math.exp(-(t - p) / 0.22)
  const c: Cam = { x: lerp(C0[0], R[0], 0.12 * k), y: lerp(C0[1], R[1], 0.12 * k), z }
  if (t >= T.model) {
    const u = ease((t - T.model) / (T.recap - T.model))
    c.x = lerp(c.x, AMS[0], 0.25 * u)
    c.y = lerp(c.y, AMS[1], 0.25 * u)
    c.z *= 1 + 0.12 * u
  }
  return c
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
  power: (c, cam) => (drawNight(c, cam), drawPower(c, cam, 1.6)),
  moves: (c, cam) => (drawNight(c, cam), drawMoves(c, cam, 3)),
  wave: (c, cam) => drawWave(c, cam),
  model: (c, cam) => drawModel(c, cam, 1),
}
/** The flip back: each map for a couple of frames, landing on the first. */
const RECAP: [string, number][] = [
  ['model', 2],
  ['wave', 2],
  ['moves', 2],
  ['power', 2],
  ['grid', 2],
  ['provinces', 2],
  ['homes', 2],
  ['depo', 2],
  ['overload', 2],
  ['natura', 3],
]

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
  if (t >= T.model - 0.1 && t < T.recap) for (const x of modelTiles(camera(t))) keys.push(x.key)
  if (t >= T.recap) for (const x of modelTiles(camera(t))) keys.push(x.key)
  await Promise.all(keys.map((k) => images.get(k)))
}

/** The projector: the print weaves in the gate and the lamp breathes; at a cut, a frame slips. */
function projector(f: number, t: number) {
  let wx = 0.7 * Math.sin(f * 0.37) + 0.6 * (noise(f, 41) - 0.5)
  let wy = 0.6 * Math.sin(f * 0.23 + 1.1) + 0.6 * (noise(f, 42) - 0.5)
  const cut = CUTS.some((c) => Math.abs(t - c) < 0.5 / FPS)
  if (cut) {
    wx += 3
    wy -= 9
  }
  // the last frame is the still the cover rests on: square in the gate
  weave = f < FRAMES - 1 ? [wx, wy] : [0, 0]
  return { flicker: 0.035 * (noise(f, 43) - 0.5) + (noise(f, 44) > 0.94 ? 0.03 : 0) + (cut ? 0.06 : 0) }
}

/**
 * The grain's mask for frame f: the land white, all else black, where the camera and the gate put
 * it. The grain is laid on the country only; the paper around it stays clean.
 */
export function mask(ctx: CanvasRenderingContext2D, f: number) {
  const t = f / FPS
  projector(f, t)
  const cam = camera(t)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.filter = 'none'
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, SIZE, SIZE)
  setCam(ctx, cam)
  // it comes in with the first map's ink
  ctx.globalAlpha = clamp01(t / 0.8)
  ctx.fillStyle = '#fff'
  ctx.fill(wave.all)
  ctx.globalAlpha = 1
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  weave = [0, 0]
}

/** Paints frame f. */
export function frame(ctx: CanvasRenderingContext2D, f: number) {
  const t = f / FPS
  const { flicker } = projector(f, t)
  const cam = camera(t)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.filter = 'none'
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = C.paper
  ctx.fillRect(0, 0, SIZE, SIZE)
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  const L = (name: string) => () => LOOKS[name](ctx, cam)

  if (t < T.natura) {
    // the density map, inked in from the densest town out
    drawDensity(ctx, cam, clamp01(t / 1.05))
  } else if (t < T.overload) {
    // a scan, top to bottom
    const y = SIZE * ease((t - T.natura) / 0.42)
    L('density')()
    within(ctx, (c) => c.rect(0, 0, SIZE, y), L('natura'))
  } else if (t < T.depo) {
    // a dissolve
    const a = ease((t - T.overload) / 0.3)
    faded(ctx, 1 - a, L('natura'))
    faded(ctx, a, L('overload'))
  } else if (t < T.homes) {
    // a diagonal wipe, from the north-west
    const k = ease((t - T.depo) / 0.3) * SIZE * 2.1 - 0.05 * SIZE
    L('overload')()
    within(ctx, (c) => (c.moveTo(0, 0), c.lineTo(k, 0), c.lineTo(k - SIZE, SIZE), c.lineTo(0, SIZE), c.closePath()), L('depo'))
  } else if (t < T.provinces) {
    // an iris, opening from the Veluwe
    const [cx, cy] = toScreen(cam, 182000, 465000)
    const r = ease((t - T.homes) / 0.34) * SIZE * 1.5
    L('depo')()
    within(ctx, (c) => c.arc(cx, cy, r, 0, Math.PI * 2), L('homes'))
  } else if (t < T.grid) {
    // a hard cut
    L('provinces')()
  } else if (t < T.power) {
    // the dots stipple in over the provinces, which go; then the red clears, year by year
    const s = t - T.grid
    faded(ctx, 1 - ease(s / 0.45), L('provinces'))
    drawGrid(ctx, cam, clamp01(s / 0.5), gridYear(t))
  } else if (t < T.moves) {
    // night falls over the dots, and the current comes on
    const s = t - T.power
    faded(ctx, 1 - ease((s - 0.1) / 0.35), () => drawGrid(ctx, cam, 1, 2037))
    drawNight(ctx, cam, ease(s / 0.4))
    drawPower(ctx, cam, s - 0.25)
  } else if (t < T.wave) {
    // the current fades as the arcs grow
    const s = t - T.moves
    drawNight(ctx, cam)
    const fade = 1 - ease(s / 0.6)
    if (fade > 0) drawPower(ctx, cam, s + (T.moves - T.power - 0.25), fade)
    drawMoves(ctx, cam, s)
  } else if (t < T.model) {
    // the wave rolls out from Amsterdam over the night, then the years run
    const s = t - T.wave
    drawNight(ctx, cam, 1 - ease((s - 0.45) / 0.5))
    const fade = 1 - ease(s / 0.55)
    if (fade > 0) drawMoves(ctx, cam, s + (T.wave - T.moves), fade)
    drawWave(ctx, cam, clamp01(s / 0.75), waveYear(t))
  } else if (t < T.recap) {
    // the model, province by province, west to east; then the big cities' pipelines light up red
    const s = t - T.model
    drawWave(ctx, cam, 1, waveYear(t))
    const clip = new Path2D()
    const n = wave.provShapes.length
    wave.provShapes.forEach((p, i) => {
      if (s >= 0.035 * i + 0.1 * noise(i, 4)) clip.addPath(p.path)
    })
    drawModel(ctx, cam, clamp01((s - 0.45) / 0.7), s < 0.035 * n + 0.1 ? clip : wave.all)
  } else if (t < T.rest) {
    let k = Math.floor((t - T.recap) * FPS + 1e-6)
    const at = RECAP.find(([, n]) => (k -= n) < 0)
    L(at ? at[0] : 'density')()
  } else {
    L('density')()
  }

  // the lamp: a breath of light or shade over the whole frame (none on the last frame, the still)
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.filter = 'none'
  ctx.globalCompositeOperation = 'source-over'
  if (f < FRAMES - 1 && Math.abs(flicker) > 0.002) {
    ctx.globalAlpha = Math.abs(flicker)
    ctx.fillStyle = flicker > 0 ? '#ffffff' : '#20242c'
    ctx.fillRect(0, 0, SIZE, SIZE)
  }
  ctx.globalAlpha = 1
  weave = [0, 0]
}
