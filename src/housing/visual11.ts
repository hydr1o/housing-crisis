/**
 * Visual 11, "Room for 384,000": a map across both pages in the look of an architect's white-card
 * model, a long slider under it that takes the shortage from 4.6% to 0%, and a neutral panel (DM Sans,
 * DM Mono) with three answers to "where to build". New homes rise as red blocks, like red foam on a
 * planning model.
 *
 * The grey city is a tile pyramid rendered offline (scripts/data/v11-tiles.py, public/v11/<city>/);
 * only the red blocks are drawn live. Each page draws its half of one spread-sized picture.
 *
 * BIG CITIES: Amsterdam, Rotterdam, The Hague and Utrecht, the real pipeline (BAG panden permitted or
 * under construction, December 2026) then generated districts. WONINGDAM: a generated round city in
 * the Markermeer (scripts/data/v11-woningdam.py). SMALLER CITIES: still to come.
 */
import { alpha, El, type Box } from '../page/elements'
import { PAGE_H, PAGE_W } from '../page/PageCanvas'
import { downloadMap, mapPack, mapReady, tileSrc } from './mapPack'

const SW = PAGE_W * 2
const SH = PAGE_H
/** The map plate, in spread units: the right of the left page and the right page, with the slider's bar under it. */
const MAP = { x0: 1000, y0: 64, x1: SW - 64, y1: SH - 250 }
const MW = MAP.x1 - MAP.x0
const MH = MAP.y1 - MAP.y0
const MCX = (MAP.x0 + MAP.x1) / 2
const MCY = (MAP.y0 + MAP.y1) / 2
/** The panel on the left page. */
const PANEL = { x: 64, w: 872 }

const INK = '#1d1b18'
const MUTED = '#7b756b'
const CARD = '#FBFAF6'
const GROUND = '#D8D3CA'
const RED = '#E2412F'
const RED_WALL = '#A42619'
/** generated blocks: the same red, a shade lighter, so the scenario reads apart from what is real */
const GEN = '#EE6E52'
const GEN_WALL = '#B23E28'
const SHADOW = 'rgba(40, 30, 20, 0.27)'


// --- figures (public/data/v11.json; Primos 2026, CBS 86165) -----------------------------------

const SHORT = 384_000
const PCT = 4.6
const HEALTHY = 2
const PER_HOME: [number, number] = [1.5, 2.18]
/** The four big cities and their people (CBS 86165, 1 Jan 2025); RD centres for the camera. */
const CITIES = [
  { id: 'amsterdam', name: 'Amsterdam', people: 934_526, x: 121_800, y: 487_200, bag: '0363' },
  { id: 'rotterdam', name: 'Rotterdam', people: 672_960, x: 92_600, y: 437_400, bag: '0599' },
  { id: 'den-haag', name: 'The Hague', people: 568_945, x: 81_200, y: 455_100, bag: '0518' },
  { id: 'utrecht', name: 'Utrecht', people: 376_757, x: 136_200, y: 456_000, bag: '0344' },
]
const BIG4 = CITIES.reduce((s, c) => s + c.people, 0)
/** Until Primos's regional shortage is in, each city takes homes by its share of the four's people. */
const share = (c: (typeof CITIES)[number]) => c.people / BIG4

/** Woningdam: the share of the slider spent making the land before a home is built */
const LAND = 0.18

type Mode = 'woningdam' | 'cities' | 'small'
const MODES: { id: Mode; word: string; line: string }[] = [
  { id: 'woningdam', word: 'WONINGDAM', line: 'A new province in the Markermeer' },
  { id: 'cities', word: 'BIG CITIES', line: 'Amsterdam, Rotterdam, The Hague, Utrecht' },
  { id: 'small', word: 'SMALLER CITIES', line: 'Leeuwarden, Groningen, Drenthe, Zeeland' },
]

// --- the camera and the shared state ------------------------------------------------------------

/** Centre in RD metres and metres per spread unit. */
interface Cam {
  x: number
  y: number
  m: number
}
const HOME: Record<Mode, Cam> = {
  // the Randstad: all four cities in view
  cities: { x: 109_500, y: 462_300, m: Math.max(70_000 / MW, 62_000 / MH) },
  woningdam: { x: 135_000, y: 494_000, m: 14 },
  small: { x: 210_000, y: 540_000, m: 70 },
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))

class Controller {
  mode: Mode = 'cities'
  /** the slider: 0 today, 1 all 384,000 built */
  t = 0
  cam: Cam = { ...HOME.cities }
  focus = CITIES[0]
  private fly: { from: Cam; to: Cam; start: number; dur: number; bump: number } | null = null
  private els = new Set<El>()
  now = 0
  private last = -1
  private animating = false
  private last0 = -1

  watch(...els: El[]) {
    for (const e of els) this.els.add(e)
  }
  touch() {
    for (const e of this.els) e.invalidate()
  }

  /** Called by every element's ambient each frame; does the work once per frame. */
  tick(time: number): boolean {
    if (time !== this.last) {
      this.last = time
      this.now = time
      this.animating = false
      if (this.fly) {
        const f = this.fly
        const k = clamp((time - f.start) / f.dur)
        const e = ease(k)
        const lm = Math.log(f.from.m) + (Math.log(f.to.m) - Math.log(f.from.m)) * e + f.bump * Math.sin(Math.PI * e)
        this.cam = { x: f.from.x + (f.to.x - f.from.x) * e, y: f.from.y + (f.to.y - f.from.y) * e, m: Math.exp(lm) }
        if (k >= 1) this.fly = null
        this.animating = true
      }
      for (const r of reds) if (r.settling(time)) this.animating = true
      if (dam.settling(time)) this.animating = true
    }
    return this.animating
  }

  flyTo(to: Cam, dur = 1.5) {
    const from = { ...this.cam }
    const dist = Math.hypot(to.x - from.x, to.y - from.y)
    const view = MW * Math.max(from.m, to.m)
    // out and back in, so a long move passes over the country instead of sliding at street level
    const bump = Math.max(0, Math.log(Math.max(1, (dist / view) * 1.6)))
    this.fly = { from, to, start: this.now, dur: dist > view * 2 ? dur * 1.25 : dur, bump }
    this.touch()
  }

  setMode(m: Mode) {
    if (m === this.mode) return
    this.mode = m
    this.flyTo(HOME[m])
  }

  goToCity(c: (typeof CITIES)[number]) {
    this.focus = c
    this.flyTo({ x: c.x, y: c.y, m: 6 })
  }

  /** Woningdam: the slider's first stretch makes the land, 0..1 */
  land() {
    return this.mode === 'woningdam' ? clamp(this.t / LAND) : 1
  }
  /** where the slider's homes start */
  t0() {
    return this.mode === 'woningdam' ? LAND : 0
  }
  homes() {
    const t0 = this.t0()
    return SHORT * clamp((this.t - t0) / (1 - t0))
  }
  pct() {
    return PCT * (1 - this.homes() / SHORT)
  }
}
const ctl = new Controller()

// --- tiles -----------------------------------------------------------------------------------------

interface TileIndex {
  extent: [number, number, number, number]
  tile: number
  levels: { m: number; cols: number; rows: number }[]
  /** sparse pyramids list the tiles that exist, per level */
  have?: Record<string, string[]>
}

/** Decoded tile images kept across every pyramid; past this, the longest unseen go. */
const TILE_CAP = 220
let tileClock = 0
const allTiles: { img: HTMLImageElement; seen: number; drop: () => void }[] = []
function trimTiles() {
  if (allTiles.length <= TILE_CAP + 40) return
  // only tiles not wanted in this frame go
  allTiles.sort((a, b) => b.seen - a.seen)
  const keep = Math.max(TILE_CAP, allTiles.filter((t) => t.seen >= tileClock).length)
  for (const t of allTiles.splice(keep)) t.drop()
}

/** When the tiles arrive (a download, or the check finding them), the ones that failed load again. */
mapPack.listeners.add(() => {
  if (!mapReady()) return
  for (const t of allTiles.splice(0)) t.drop()
  ctl.touch()
})

class Tiles {
  index: TileIndex | null = null
  private images = new Map<string, { img: HTMLImageElement; seen: number; drop: () => void }>()
  private have: Map<number, Set<string>> | null = null
  /** detail tiles fade into the national map; they're skipped when zoomed out past `upTo` m a texel */
  constructor(public city: string, private upTo = Infinity) {
    void fetch(`${import.meta.env.BASE_URL}v11/${city}/tiles.json`)
      .then((r) => r.json())
      .then((d: TileIndex) => {
        this.index = d
        if (d.have) this.have = new Map(Object.entries(d.have).map(([m, list]) => [Number(m), new Set(list)]))
        ctl.touch()
      })
  }

  private image(m: number, c: number, r: number): HTMLImageElement | null {
    if (this.have && !this.have.get(m)?.has(`${c}_${r}`)) return null
    const key = `${m}/${c}_${r}`
    let e = this.images.get(key)
    if (!e) {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => ctl.touch()
      tileSrc(img, `v11/${this.city}/${key}.webp`)
      const entry = {
        img,
        seen: tileClock,
        drop: () => {
          img.onload = null
          img.src = ''
          this.images.delete(key)
        },
      }
      e = entry
      this.images.set(key, entry)
      allTiles.push(entry)
      trimTiles()
    }
    e.seen = tileClock
    return e.img.complete && e.img.naturalWidth ? e.img : null
  }

  /** Draws the tiles under spread box (sx0..sx1, 0..SH), in spread units, for metres-per-texel mt. */
  draw(ctx: CanvasRenderingContext2D, cam: Cam, sx0: number, sx1: number, mt: number) {
    const d = this.index
    if (!d || mt > this.upTo) return
    const [ex0, ey0, ex1, ey1] = d.extent
    const levels = [...d.levels].sort((a, b) => b.m - a.m)
    // the coarsest under everything (it's small and always ready), then the sharpest that pays
    const fine = levels.filter((l) => l.m <= Math.max(mt * 1.4, levels[levels.length - 1].m)).pop() ?? levels[levels.length - 1]
    const pick = [levels[0], ...(fine !== levels[0] ? [fine] : [])]
    const rx0 = cam.x + (Math.max(sx0, MAP.x0) - MCX) * cam.m
    const rx1 = cam.x + (Math.min(sx1, MAP.x1) - MCX) * cam.m
    const ry1 = cam.y + (MCY - MAP.y0) * cam.m
    const ry0 = cam.y - (MAP.y1 - MCY) * cam.m
    if (rx1 < ex0 || rx0 > ex1 || ry1 < ey0 || ry0 > ey1) return
    for (const l of pick) {
      const span = d.tile * l.m
      const c0 = Math.max(0, Math.floor((rx0 - ex0) / span))
      const c1 = Math.min(l.cols - 1, Math.floor((rx1 - ex0) / span))
      const r0 = Math.max(0, Math.floor((ey1 - ry1) / span))
      const r1 = Math.min(l.rows - 1, Math.floor((ey1 - ry0) / span))
      const size = span / cam.m
      for (let c = c0; c <= c1; c++) {
        for (let r = r0; r <= r1; r++) {
          const img = this.image(l.m, c, r)
          if (!img) continue
          const x = MCX + (ex0 + c * span - cam.x) / cam.m
          const y = MCY - (ey1 - r * span - cam.y) / cam.m
          // a hair of overlap hides the seams between tiles drawn at fractional positions
          ctx.drawImage(img, x, y, size + 0.6, size + 0.6)
        }
      }
    }
  }
}
const nl = new Tiles('nl')
/** building-level detail where we have it, over the national map */
const detail = ['amsterdam', 'rotterdam', 'den-haag', 'utrecht'].map((c) => new Tiles(c, 26))

/** A camera kept within the rendered map, so its edge never shows. */
function inside(cam: Cam): Cam {
  const d = nl.index
  if (!d) return cam
  const [ex0, ey0, ex1, ey1] = d.extent
  const m = Math.min(cam.m, (ex1 - ex0) / MW, (ey1 - ey0) / MH)
  const hw = (MW / 2) * m
  const hh = (MH / 2) * m
  return { m, x: clamp(cam.x, ex0 + hw, ex1 - hw), y: clamp(cam.y, ey0 + hh, ey1 - hh) }
}

// --- the red blocks ---------------------------------------------------------------------------

const hash = (s: string) => {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return (h >>> 0) / 4294967296
}

/** Things that come in with the slider, in the order they come: geometry is built once, in metres. */
interface Item {
  c: number // homes before it is in
  born: number // time it appeared, or -1
  bx: [number, number, number, number] // RD box
}
interface Block extends Item {
  id: string
  gen: boolean // generated, not a real building
  ring: number[] // metres from the city's origin, wound anticlockwise
  homes: number
  h: number
  started: boolean
}
interface Lot extends Item {
  k: number // 0 street block, 1 square, 2 basin
  ring: number[]
}
interface Trees extends Item {
  a: [number, number, number, number]
}

const DROP = 0.6
/** generated districts' ground: streets, squares, basins */
const LOT_FILL = ['#E9E5DD', '#B7BF9F', '#9FB0BA']
/** A slider jump animates at most this many blocks; the rest are simply there. */
const ANIMATE_MAX = 260
const CHUNK = 96

/** Outline of a polygon (metres), into a path. */
function ringTo(p: Path2D | CanvasRenderingContext2D, r: number[], dx = 0, dy = 0) {
  p.moveTo(r[0] + dx, r[1] + dy)
  for (let i = 2; i < r.length; i += 2) p.lineTo(r[i] + dx, r[i + 1] + dy)
  p.closePath()
}

/** The polygon swept along (dx, dy): itself, its copy and one quad per edge, all wound alike (fill nonzero). */
function sweepTo(p: Path2D | CanvasRenderingContext2D, r: number[], dx: number, dy: number) {
  ringTo(p, r)
  const n = r.length
  for (let i = 0; i < n; i += 2) {
    const ax = r[i], ay = r[i + 1], bx = r[(i + 2) % n], by = r[(i + 3) % n]
    // the quad a, b, b+d, a+d is anticlockwise when the edge faces away from d
    if ((bx - ax) * dy - (by - ay) * dx > 0) {
      p.moveTo(ax, ay); p.lineTo(bx, by); p.lineTo(bx + dx, by + dy); p.lineTo(ax + dx, ay + dy)
    } else {
      p.moveTo(ax, ay); p.lineTo(ax + dx, ay + dy); p.lineTo(bx + dx, by + dy); p.lineTo(bx, by)
    }
    p.closePath()
  }
  ringTo(p, r, dx, dy)
}

const area2 = (r: number[]) => {
  let a = 0
  for (let i = 0; i < r.length; i += 2) {
    const j = (i + 2) % r.length
    a += r[i] * r[j + 1] - r[j] * r[i + 1]
  }
  return a
}

/** The low sun of the tiles, in metres per metre of height: shadow down-right on the page, roofs lifted up it. */
const SUN = { sx: 0.9, sy: -0.81, up: 0.55 }

/**
 * Items in slider order, drawn in two parts: the settled prefix from cached paths in chunks, and
 * the few still animating one by one.
 */
class Prefix<T extends Item> {
  items: T[] = []
  /** items [0, settled) are in and done animating */
  private settled = 0
  private chunks = new Map<number, Map<string, Path2D>>()

  constructor(private build: (items: T[], key: string) => Path2D) {}

  /** Marks items in or out for `want` homes; true while any is moving. */
  settle(want: number, time: number, stagger: (t: T) => number): boolean {
    let moving = false
    let fresh = 0
    let i = 0
    const items = this.items
    for (; i < items.length && items[i].c < want; i++) {
      const it = items[i]
      if (it.born < 0) it.born = fresh++ < ANIMATE_MAX ? time + stagger(it) : time - DROP
      else if (time - it.born < DROP) moving = true
    }
    if (fresh > 0) moving = true
    for (let j = i; j < items.length && items[j].born >= 0; j++) items[j].born = -1
    this.settled = Math.min(this.settled, i)
    while (this.settled < i && time - items[this.settled].born >= DROP) this.settled++
    return moving
  }

  /** Cached path of chunk `n`'s layer `key`. */
  private chunk(n: number, key: string): Path2D {
    let m = this.chunks.get(n)
    if (!m) this.chunks.set(n, (m = new Map()))
    let p = m.get(key)
    if (!p) m.set(key, (p = this.build(this.items.slice(n * CHUNK, (n + 1) * CHUNK), key)))
    return p
  }

  /** Fills layer `key` for the settled items, in whole chunks and then the rest one by one. */
  fill(ctx: CanvasRenderingContext2D, key: string, view: [number, number, number, number]) {
    const full = Math.floor(this.settled / CHUNK)
    for (let n = 0; n < full; n++) ctx.fill(this.chunk(n, key))
    const rest = this.items.slice(full * CHUNK, this.settled).filter((it) => !(it.bx[2] < view[0] || it.bx[0] > view[2] || it.bx[3] < view[1] || it.bx[1] > view[3]))
    if (rest.length) ctx.fill(this.build(rest, key))
  }

  /** The items in but still animating, with their progress 0..1. */
  moving(now: number): { it: T; k: number }[] {
    const out: { it: T; k: number }[] = []
    for (let i = this.settled; i < this.items.length; i++) {
      const it = this.items[i]
      if (it.born < 0) break
      if (now < it.born) continue
      out.push({ it, k: clamp((now - it.born) / DROP) })
    }
    return out
  }

  count() {
    return this.settled
  }

  private whole: { n: number; p: Path2D } | null = null
  /** The settled prefix as one path, under the key '' (used for outlines: rebuilt only when it grows) */
  settledPath(): Path2D {
    if (!this.whole || this.whole.n !== this.settled) this.whole = { n: this.settled, p: this.build(this.items.slice(0, this.settled), '') }
    return this.whole.p
  }
}

class Red {
  /** RD origin of the city's paths */
  ox = 0
  oy = 0
  total = 0 // the real pipeline's homes
  started = 0
  generated = 0
  lotHa = 1
  ready = false
  blocks = new Prefix<Block>((list, key) => this.blockPath(list, key))
  lots = new Prefix<Lot>((list, key) => this.lotPath(list, key))
  trees = new Prefix<Trees>((list, key) => this.treePath(list, key))
  private moving = false

  constructor(public city: (typeof CITIES)[number]) {
    type File = { origin: [number, number]; lotHa?: number; lots?: { c: number; k: number; p: number[] }[]; trees?: { c: number; p: number[] }[]; buildings: { id: string; s: number; homes: number; h: number; p: number[] }[] }
    this.ox = city.x
    this.oy = city.y
    const get = (f: string) => fetch(`${import.meta.env.BASE_URL}v11/${city.id}/${f}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    void Promise.all([get('pipeline.json'), get('generated.json')]).then(([real, gen]: [File | null, File | null]) => {
      if (!real && !gen) return
      // the real pipeline first, the city's own (BAG ids start with its municipality code), under
      // construction before permitted, shuffled so blocks rise all over the city; then the generated
      // districts, out from the city's edge
      const own = (real?.buildings ?? []).filter((b) => b.id.startsWith(city.bag) && b.homes > 0)
      own.sort((a, b) => b.s - a.s || hash(a.id) - hash(b.id))
      this.lotHa = gen?.lotHa ?? 1
      let cum = 0
      const ring = (o: [number, number], p: number[]): { r: number[]; bx: [number, number, number, number] } => {
        const r: number[] = []
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
        for (let i = 0; i < p.length; i += 2) {
          const x = o[0] + p[i] / 10
          const y = o[1] + p[i + 1] / 10
          r.push(x - this.ox, y - this.oy)
          x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y)
        }
        if (area2(r) < 0) {
          // anticlockwise, so sweeps fill without holes
          const rev: number[] = []
          for (let i = r.length - 2; i >= 0; i -= 2) rev.push(r[i], r[i + 1])
          return { r: rev, bx: [x0, y0, x1, y1] }
        }
        return { r, bx: [x0, y0, x1, y1] }
      }
      for (const [file, list] of [[real, own], [gen, gen?.buildings ?? []]] as [File | null, File['buildings']][]) {
        if (!file) continue
        for (const b of list) {
          const { r, bx } = ring(file.origin, b.p)
          this.blocks.items.push({ id: b.id, ring: r, homes: b.homes, h: b.h, started: b.s === 1, gen: b.s === 2, c: cum, bx, born: -1 })
          cum += b.homes
        }
      }
      this.total = own.reduce((s, b) => s + b.homes, 0)
      this.generated = cum - this.total
      this.started = own.filter((b) => b.s).reduce((s, b) => s + b.homes, 0)
      if (gen) {
        for (const l of gen.lots ?? []) {
          const { r, bx } = ring(gen.origin, l.p)
          this.lots.items.push({ c: this.total + l.c, k: l.k, ring: r, bx, born: -1 })
        }
        this.lots.items.sort((a, b) => a.c - b.c)
        const [gx, gy] = gen.origin
        for (const t of gen.trees ?? []) {
          const a: [number, number, number, number] = [gx + t.p[0] / 10 - this.ox, gy + t.p[1] / 10 - this.oy, gx + t.p[2] / 10 - this.ox, gy + t.p[3] / 10 - this.oy]
          this.trees.items.push({ c: this.total + t.c, a, bx: [Math.min(a[0], a[2]) + this.ox, Math.min(a[1], a[3]) + this.oy, Math.max(a[0], a[2]) + this.ox, Math.max(a[1], a[3]) + this.oy], born: -1 })
        }
        this.trees.items.sort((a, b) => a.c - b.c)
      }
      this.ready = true
      ctl.touch()
    })
  }

  /** Homes the slider gives this city now. */
  wanted() {
    return ctl.mode === 'cities' ? ctl.homes() * share(this.city) : 0
  }

  settling(time: number): boolean {
    const want = this.wanted()
    const m = this.blocks.settle(want, time, (b) => hash(b.id) * 0.3)
    const l = this.lots.settle(want, time, () => 0)
    const t = this.trees.settle(want, time, () => 0)
    const was = this.moving
    this.moving = m || l || t
    return this.moving || was
  }

  /** Real homes shown, and generated homes and land. */
  shown(): { real: number; gen: number; ha: number } {
    const want = this.wanted()
    let real = 0, gen = 0, lots = 0
    for (const b of this.blocks.items) {
      if (b.c >= want) break
      if (b.gen) gen += b.homes
      else real += b.homes
    }
    for (const l of this.lots.items) {
      if (l.c >= want) break
      if (l.k === 0) lots++
    }
    return { real, gen, ha: lots * this.lotHa }
  }

  private blockPath(list: Block[], key: string): Path2D {
    const p = new Path2D()
    for (const b of list) {
      if (key === 'shadow') sweepTo(p, b.ring, SUN.sx * b.h, SUN.sy * b.h)
      else if (key === 'wallGen' || key === 'wallReal') {
        if (b.gen === (key === 'wallGen')) sweepTo(p, b.ring, 0, SUN.up * b.h)
      } else if (key === 'roofGen' || key === 'roofReal') {
        if (b.gen === (key === 'roofGen')) ringTo(p, b.ring, 0, SUN.up * b.h)
      } else if (key === 'area') {
        // far away: a disc of the land its homes would take at 100 homes a hectare
        if (!b.gen) {
          const r = Math.sqrt((b.homes * 100) / Math.PI)
          const cx = (b.bx[0] + b.bx[2]) / 2 - this.ox
          const cy = (b.bx[1] + b.bx[3]) / 2 - this.oy
          p.moveTo(cx + r, cy)
          p.arc(cx, cy, r, 0, Math.PI * 2)
        }
      }
    }
    return p
  }

  private lotPath(list: Lot[], key: string): Path2D {
    const p = new Path2D()
    const k = Number(key)
    for (const l of list) if (l.k === k) ringTo(p, l.ring)
    if (key === 'squareTrees') {
      for (const l of list) {
        if (l.k !== 1) continue
        const [x0, y0, x1, y1] = l.bx
        let seed = Math.floor(x0 * 7 + y0 * 13)
        const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
        for (let i = 0; i < 26; i++) {
          const tx = x0 + 14 + rnd() * (x1 - x0 - 28) - this.ox
          const ty = y0 + 14 + rnd() * (y1 - y0 - 28) - this.oy
          p.rect(tx - 4, ty - 4, 8, 8)
        }
      }
    }
    return p
  }

  private treePath(list: Trees[], _key: string): Path2D {
    // avenue trees: a dot every 9 m
    const p = new Path2D()
    for (const t of list) {
      const [ax, ay, bx, by] = t.a
      const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 9))
      for (let i = 0; i <= n; i++) p.rect(ax + ((bx - ax) * i) / n - 3, ay + ((by - ay) * i) / n - 3, 6, 6)
    }
    return p
  }

  draw(ctx: CanvasRenderingContext2D, cam: Cam, sx0: number, sx1: number) {
    if (!this.ready) return
    const m = cam.m
    const view: [number, number, number, number] = [
      cam.x + (Math.max(sx0, MAP.x0) - MCX) * m - 400,
      cam.y - (MAP.y1 - MCY) * m - 400,
      cam.x + (Math.min(sx1, MAP.x1) - MCX) * m + 400,
      cam.y + (MCY - MAP.y0) * m + 400,
    ]
    // nothing of this city in view
    const first = this.blocks.items[0]
    if (!first || first.born < 0) return
    if (this.ox + 30000 < view[0] || this.ox - 30000 > view[2] || this.oy + 30000 < view[1] || this.oy - 30000 > view[3]) return
    const now = ctl.now
    ctx.save()
    ctx.translate(MCX + (this.ox - cam.x) / m, MCY - (this.oy - cam.y) / m)
    ctx.scale(1 / m, -1 / m)
    // from afar, each new home is drawn by the land it takes, so the red is felt at the scale of the map
    const far = clamp((m - 6) / 4)
    const near = 1 - far
    if (near > 0) {
      ctx.globalAlpha = alpha(1)
      for (const k of [0, 1, 2]) {
        ctx.fillStyle = LOT_FILL[k]
        this.lots.fill(ctx, String(k), view)
      }
      if (m < 4) {
        ctx.fillStyle = '#8E9B74'
        this.lots.fill(ctx, 'squareTrees', view)
        this.trees.fill(ctx, 'trees', view)
      }
      for (const { it, k } of this.lots.moving(now)) {
        ctx.globalAlpha = alpha(k)
        ctx.fillStyle = LOT_FILL[it.k]
        ctx.beginPath()
        ringTo(ctx, it.ring)
        ctx.fill()
      }
      ctx.globalAlpha = alpha(near)
      ctx.fillStyle = SHADOW
      this.blocks.fill(ctx, 'shadow', view)
      ctx.fillStyle = GEN_WALL
      this.blocks.fill(ctx, 'wallGen', view)
      ctx.fillStyle = RED_WALL
      this.blocks.fill(ctx, 'wallReal', view)
      ctx.fillStyle = GEN
      this.blocks.fill(ctx, 'roofGen', view)
      ctx.fillStyle = RED
      this.blocks.fill(ctx, 'roofReal', view)
    }
    if (far > 0) {
      ctx.globalAlpha = alpha(far)
      ctx.fillStyle = GEN
      this.lots.fill(ctx, '0', view)
      ctx.fillStyle = RED
      this.blocks.fill(ctx, 'area', view)
    }
    // the blocks still dropping in, one by one
    for (const { it: b, k } of this.blocks.moving(now)) {
      const e = ease(k)
      const h = b.h * e
      ctx.globalAlpha = alpha(Math.min(1, k * 2.5))
      if (far >= 1) {
        ctx.fillStyle = b.gen ? GEN : RED
        ctx.beginPath()
        ringTo(ctx, b.ring)
        ctx.fill()
        continue
      }
      // dropped in from a little above, like a block set down on the model
      const fall = (1 - e) * 26 * m
      ctx.fillStyle = SHADOW
      ctx.beginPath()
      sweepTo(ctx, b.ring, SUN.sx * h, SUN.sy * h)
      ctx.fill()
      ctx.fillStyle = b.gen ? GEN_WALL : RED_WALL
      ctx.beginPath()
      sweepTo(ctx, b.ring.map((v, i) => (i % 2 ? v + fall : v)), 0, SUN.up * b.h)
      ctx.fill()
      ctx.fillStyle = b.gen ? GEN : RED
      ctx.beginPath()
      ringTo(ctx, b.ring, 0, SUN.up * b.h + fall)
      ctx.fill()
    }
    ctx.globalAlpha = alpha(1)
    ctx.restore()
  }
}
const reds = CITIES.map((c) => new Red(c))
const redOf = (id: string) => reds.find((r) => r.city.id === id)!


// --- woningdam: a round new city in the Markermeer, its land made first, then built -------------------

interface DamDistrict extends Item {
  homes: number
  ha: number
  k: number // 0 homes, 1 business, 2 facilities, 3 park
  ring: number[] // metres from the origin, anticlockwise
  b: number[][] // buildings: [height, x0, y0, x1, y1, ...]
  g: number[][] // gardens, yards, squares
  t: number[] // trees: x, y
  w: number[][] // ponds
  r: number // distance of its first vertex from the centre, for the land's growth
}
interface DamFile {
  origin: [number, number]
  lakeKm2: number
  polderKm2: number
  cityKm2: number
  rLand: number
  dike: number[]
  links: number[][]
  water: { ring: number[] }[]
  roads: { w: number; cls: number; p: number[] }[]
  districts: Omit<DamDistrict, 'born' | 'bx' | 'r'>[]
}

const DAM_GARDEN = ['#C3C9AA', '#DAD5CB', '#EFEBE3', '#B7BF9F']
/** far away, a district is one colour: homes red */
const DAM_FAR = ['#E8917A', '#DAD5CB', '#E8E4DC', '#B7BF9F']
const POLDER = '#CFCDB8'
const ROAD = '#EFECE6'
const WATER = '#9FB0BA'
const TREE = '#8E9B74'
const ROOF = '#F5F3EE'
const WALL = '#C7C1B6'
const SAND = '#E2DAC4'

class Woningdam {
  d: DamFile | null = null
  dist = new Prefix<DamDistrict>((list) => {
    const p = new Path2D()
    for (const x of list) ringTo(p, x.ring)
    return p
  })
  private land = new Tiles('woningdam/land')
  private city = new Tiles('woningdam/city')
  private moving = false

  constructor() {
    void fetch(import.meta.env.BASE_URL + 'v11/woningdam/plan.json')
      .then((r) => r.json())
      .then((d: DamFile) => {
        // only what the reveal needs: each district's outline, homes and land
        const [ox, oy] = d.origin
        for (const x of d.districts) {
          let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
          for (let i = 0; i < x.ring.length; i += 2) {
            x0 = Math.min(x0, x.ring[i]); x1 = Math.max(x1, x.ring[i])
            y0 = Math.min(y0, x.ring[i + 1]); y1 = Math.max(y1, x.ring[i + 1])
          }
          this.dist.items.push({ c: x.c, homes: x.homes, ha: x.ha, k: x.k, ring: x.ring, b: [], g: [], t: [], w: [], bx: [x0 + ox, y0 + oy, x1 + ox, y1 + oy], born: -1, r: 0 })
        }
        d.districts = []
        this.d = d
        HOME.woningdam = { x: ox, y: oy, m: (d.rLand * 2.3) / Math.min(MW, MH) }
        if (ctl.mode === 'woningdam') ctl.flyTo(HOME.woningdam, 0.8)
        ctl.touch()
      })
  }

  wanted() {
    return ctl.mode === 'woningdam' && ctl.land() >= 1 ? ctl.homes() : 0
  }

  settling(time: number): boolean {
    const m = this.dist.settle(this.wanted(), time, (x) => hash(String(x.c + x.ring[0])) * 0.3)
    const was = this.moving
    this.moving = m
    return m || was
  }

  built(): { homes: number; ha: number; green: number } {
    const want = this.wanted()
    let homes = 0, ha = 0, green = 0
    for (const x of this.dist.items) {
      if (x.born < 0) break
      if (ctl.now < x.born) continue
      homes += x.homes
      ha += x.ha
      if (x.k === 3) green += x.ha
    }
    return { homes: Math.min(homes, want), ha, green }
  }

  draw(ctx: CanvasRenderingContext2D, cam: Cam, sx0: number, sx1: number, mt: number) {
    const d = this.d
    if (!d || ctl.mode !== 'woningdam' || ctl.t <= 0) return
    const m = cam.m
    const [ox, oy] = d.origin
    const now = ctl.now
    const view: [number, number, number, number] = [
      cam.x + (Math.max(sx0, MAP.x0) - MCX) * m - 300,
      cam.y - (MAP.y1 - MCY) * m - 300,
      cam.x + (Math.min(sx1, MAP.x1) - MCX) * m + 300,
      cam.y + (MCY - MAP.y0) * m + 300,
    ]
    if (ox + d.rLand < view[0] || ox - d.rLand > view[2] || oy + d.rLand < view[1] || oy - d.rLand > view[3]) return
    const base = ctx.getTransform()
    const toMetres = () => {
      ctx.translate(MCX + (ox - cam.x) / m, MCY - (oy - cam.y) / m)
      ctx.scale(1 / m, -1 / m)
    }
    ctx.globalAlpha = alpha(1)

    // the land, growing out from a spot in the middle until it meets the dike
    const L = ctl.land()
    const front = new Path2D()
    if (L < 1) {
      const r = d.rLand * (0.03 + 0.97 * (1 - (1 - L) ** 2))
      for (let i = 0; i <= 96; i++) {
        const th = (i / 96) * Math.PI * 2
        const rr = r * (1 + 0.06 * Math.sin(3 * th + 1.3) + 0.04 * Math.sin(5 * th + 0.4))
        if (i === 0) front.moveTo(rr * Math.cos(th), rr * Math.sin(th))
        else front.lineTo(rr * Math.cos(th), rr * Math.sin(th))
      }
      front.closePath()
    }
    ctx.save()
    if (L < 1) {
      toMetres()
      ctx.clip(front)
      ctx.setTransform(base)
    }
    this.land.draw(ctx, cam, sx0, sx1, mt)
    ctx.restore()
    ctx.save()
    toMetres()
    ctx.lineCap = 'round'
    if (L < 1) {
      // the sand being pumped up at the land's edge
      ctx.strokeStyle = SAND
      ctx.lineWidth = Math.max(140, 5 * m)
      ctx.stroke(front)
      ctx.restore()
      return
    }
    // the dams to the shore
    ctx.strokeStyle = '#F1EEE7'
    ctx.lineWidth = Math.max(90, 2.4 * m)
    ctx.beginPath()
    for (const [a, b, c, e] of d.links) {
      ctx.moveTo(a, b)
      ctx.lineTo(c, e)
    }
    ctx.stroke()
    ctx.restore()

    // the city: its picture, shown through the districts that are in; new ones fade up
    const reveal = (path: Path2D, a: number) => {
      ctx.save()
      toMetres()
      ctx.clip(path)
      ctx.setTransform(base)
      ctx.globalAlpha = alpha(a)
      this.city.draw(ctx, cam, sx0, sx1, mt)
      ctx.restore()
    }
    if (this.dist.count() > 0) reveal(this.dist.settledPath(), 1)
    const groups = new Map<number, Path2D>()
    for (const { it, k } of this.dist.moving(now)) {
      const q = Math.max(1, Math.round(k * 4)) / 4
      let p = groups.get(q)
      if (!p) groups.set(q, (p = new Path2D()))
      ringTo(p, it.ring)
    }
    for (const [q, p] of groups) reveal(p, q)
    ctx.globalAlpha = alpha(1)
  }
}
const dam = new Woningdam()


// --- type and the neutral palette of the panel, tags and bar -----------------------------------------

// the magazine's own faces: Libre Franklin for the working type, Newsreader for reading, Playfair
// Display for the title and the big figure, as on The Future across the chapter
const SANS = (size: number, weight = 400) => `${weight} ${size}px "Libre Franklin"`
/** small heads and figures: the working sans a step heavier and smaller (once a mono) */
const MONO = (size: number, weight = 400) => `${Math.min(700, weight + 100)} ${(size * 0.9).toFixed(1)}px "Libre Franklin"`
const SERIF = (size: number, weight = 400, italic = false) => `${italic ? 'italic ' : ''}${weight} ${size}px "Newsreader"`
const DISPLAY = (size: number, weight = 700) => `${weight} ${size}px "Playfair Display"`
const GOLD = '#CB9006'
const GRAPHITE = '#2a2723'
const SOFT = '#8a8378'
const LINE = '#d9d3c8'
const PAPER = '#F5F3EE'
const HEALTHY_GREEN = '#3f6b3a'

void Promise.all(['400 20px "Libre Franklin"', '500 20px "Libre Franklin"', '600 20px "Libre Franklin"', '700 20px "Libre Franklin"', '400 20px "Newsreader"', '600 20px "Newsreader"', '700 20px "Playfair Display"', '900 20px "Playfair Display"', '600 20px "Antonio"', 'italic 400 20px "IM Fell English"'].map((f) => document.fonts.load(f))).then(() => ctl.touch())

/** Letter-spaced caps, for small heads. */
function caps(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, spacing = 0.1) {
  const size = parseFloat(ctx.font.split('px')[0].split(' ').pop() ?? '16')
  ctx.letterSpacing = `${(size * spacing).toFixed(1)}px`
  ctx.fillText(s.toUpperCase(), x, y)
  ctx.letterSpacing = '0px'
}

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB')
const round = (n: number, to: number) => Math.round(n / to) * to
const people = (homes: number) => {
  const [lo, hi] = PER_HOME
  return `${fmt(round(homes * lo, 1000))}–${fmt(round(homes * hi, 1000))}`
}

// --- places: the comparison tags ---------------------------------------------------------------------

interface Place {
  name: string
  x: number
  y: number
  people: number
  km2: number
}
let places: Place[] = []
void fetch(import.meta.env.BASE_URL + 'v11/places.json')
  .then((r) => r.json())
  .then((d: { places: Place[] }) => {
    places = d.places
    ctl.touch()
  })
const place = (name: string) => places.find((p) => p.name === name)
/** Around the Markermeer, pinned in Woningdam mode; and the far cities it is held up against. */
const LAKE_TOWNS = ['Amsterdam', 'Almere', 'Lelystad', 'Hoorn', 'Enkhuizen', 'Edam-Volendam', 'Amstelveen', 'Haarlem']
const COMPARE = ['Utrecht', 'Rotterdam', 'The Hague', 'Groningen', 'Leeuwarden', 'Eindhoven']

/** Woningdam is finished: every home in and settled. */
const damDone = () => ctl.mode === 'woningdam' && ctl.homes() >= SHORT - 1 && dam.built().homes >= SHORT - 1

interface Tag {
  id: string
  name: string
  lines: string[]
  x: number // the point, spread units
  y: number
  edge: boolean // off the map: placed on the frame, toward it
  arrow: string
  strong: boolean // highlighted for comparison
  red: boolean
  go?: Cam // where a click flies
  box: { x: number; y: number; w: number; h: number }
}

const INSET = 28
const ARROWS = ['→', '↘', '↓', '↙', '←', '↖', '↑', '↗']

function tags(ctx: CanvasRenderingContext2D): Tag[] {
  const { cam } = ctl
  const want: { id: string; name: string; x: number; y: number; lines: string[]; strong: boolean; red: boolean; offscreen: boolean; go?: Cam }[] = []
  const fig = (p: Place) => [`${p.km2.toFixed(0)} km²`, `${fmt(p.people)} people`]
  if (ctl.mode === 'cities') {
    for (const c of CITIES) {
      const p = place(c.name)
      want.push({ id: c.id, name: c.name, x: c.x, y: c.y, lines: p ? fig(p) : [], strong: true, red: false, offscreen: true, go: { x: c.x, y: c.y, m: 6 } })
    }
  } else if (ctl.mode === 'woningdam') {
    const done = damDone()
    for (const n of LAKE_TOWNS) {
      const p = place(n)
      if (p) want.push({ id: n, name: n, x: p.x, y: p.y, lines: done ? fig(p) : [], strong: done, red: false, offscreen: false })
    }
    if (done) {
      for (const n of COMPARE) {
        const p = place(n)
        if (p) want.push({ id: n, name: n, x: p.x, y: p.y, lines: fig(p), strong: true, red: false, offscreen: true, go: { x: p.x, y: p.y, m: 30 } })
      }
      const d = dam.d
      if (d) want.push({ id: 'woningdam', name: 'Woningdam', x: d.origin[0], y: d.origin[1], lines: [`${d.cityKm2.toFixed(0)} km²`, `${people(SHORT)} people`], strong: true, red: true, offscreen: false })
    }
  }
  const out: Tag[] = []
  const cx = (MAP.x0 + MAP.x1) / 2
  const cy = (MAP.y0 + MAP.y1) / 2
  for (const w of want) {
    const sx = MCX + (w.x - cam.x) / cam.m
    const sy = MCY - (w.y - cam.y) / cam.m
    ctx.font = SANS(w.red ? 30 : 24, 600)
    let tw = ctx.measureText(w.name).width
    ctx.font = MONO(18)
    for (const l of w.lines) tw = Math.max(tw, ctx.measureText(l).width)
    const bw = tw + 30 + (w.offscreen ? 0 : 0)
    const bh = (w.red ? 44 : 38) + w.lines.length * 25
    const inView = sx > MAP.x0 + INSET && sx < MAP.x1 - INSET && sy > MAP.y0 + INSET && sy < MAP.y1 - INSET
    if (inView) {
      // above and right of the point, unless that leaves the map
      const bx = sx + 14 + bw > MAP.x1 - INSET ? sx - 14 - bw : sx + 14
      const by = sy - bh - 18 < MAP.y0 + INSET ? sy + 18 : sy - bh - 18
      out.push({ ...w, x: sx, y: sy, edge: false, arrow: '', box: { x: bx, y: by, w: bw, h: bh } })
    } else if (w.offscreen) {
      const dx = sx - cx
      const dy = sy - cy
      const x0 = MAP.x0 + INSET, x1 = MAP.x1 - INSET, y0 = MAP.y0 + INSET, y1 = MAP.y1 - INSET
      const tx = dx ? ((dx > 0 ? x1 : x0) - cx) / dx : Infinity
      const ty = dy ? ((dy > 0 ? y1 : y0) - cy) / dy : Infinity
      const t = Math.min(tx, ty)
      const oct = (Math.round((Math.atan2(dy, dx) / (Math.PI * 2)) * 8) + 8) % 8
      const bwe = bw + 34
      const ex = clamp(cx + dx * t - bwe / 2, x0, x1 - bwe)
      const ey = clamp(cy + dy * t - bh / 2, y0, y1 - bh)
      out.push({ ...w, x: sx, y: sy, edge: true, arrow: ARROWS[oct], box: { x: ex, y: ey, w: bwe, h: bh } })
    }
  }
  // edge tags that land on one another slide apart along the frame
  const edges = out.filter((t) => t.edge)
  for (let pass = 0; pass < 4; pass++) {
    for (const a of edges) {
      for (const b of edges) {
        if (a === b) continue
        const A = a.box, B = b.box
        if (A.x < B.x + B.w + 8 && B.x < A.x + A.w + 8 && A.y < B.y + B.h + 8 && B.y < A.y + A.h + 8) {
          const vertical = A.x <= MAP.x0 + INSET + 1 || A.x + A.w >= MAP.x1 - INSET - 1
          if (vertical) B.y = clamp(A.y + A.h + 10, MAP.y0 + INSET, MAP.y1 - INSET - B.h)
          else B.x = clamp(A.x + A.w + 10, MAP.x0 + INSET, MAP.x1 - INSET - B.w)
        }
      }
    }
  }
  return out
}

function drawTag(ctx: CanvasRenderingContext2D, t: Tag, hot: boolean) {
  const { box } = t
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  if (!t.edge) {
    // the point and a hairline leader up to the tag
    ctx.strokeStyle = GRAPHITE
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(t.x, t.y)
    ctx.lineTo(box.x < t.x ? box.x + box.w : box.x, box.y > t.y ? box.y : box.y + box.h)
    ctx.stroke()
    ctx.fillStyle = t.red ? RED : t.strong ? GRAPHITE : SOFT
    ctx.beginPath()
    ctx.arc(t.x, t.y, t.red ? 9 : 6, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = PAPER
    ctx.lineWidth = 2
    ctx.stroke()
  }
  // a paper label, no frame: a rule down its left side, red for the imagined city or when pointed at
  ctx.fillStyle = 'rgba(247, 245, 240, 0.93)'
  ctx.fillRect(box.x, box.y, box.w, box.h)
  ctx.fillStyle = hot || t.red ? RED : t.strong ? GRAPHITE : LINE
  ctx.fillRect(box.x, box.y, hot || t.red ? 3 : 2, box.h)
  const x = box.x + 15
  let y = box.y + (t.red ? 36 : 30)
  ctx.fillStyle = t.strong ? GRAPHITE : SOFT
  ctx.font = SERIF(t.red ? 31 : 25, 600)
  ctx.fillText(t.name, x, y)
  if (t.edge) {
    ctx.textAlign = 'right'
    ctx.fillStyle = hot ? RED : SOFT
    ctx.font = MONO(22, 500)
    ctx.fillText(t.arrow, box.x + box.w - 13, box.y + 30)
    ctx.textAlign = 'left'
  }
  ctx.font = MONO(18)
  ctx.fillStyle = SOFT
  for (const l of t.lines) {
    y += 25
    ctx.fillText(l, x, y)
  }
}

/** A scale bar of a round length, bottom left in the map. */
function scaleBar(ctx: CanvasRenderingContext2D, m: number) {
  const target = 240 * m
  const p = 10 ** Math.floor(Math.log10(target))
  const len = [1, 2, 5, 10].map((k) => k * p).filter((v) => v <= target).pop() ?? p
  const w = len / m
  const x = MAP.x0 + INSET
  const y = MAP.y1 - INSET
  ctx.fillStyle = 'rgba(247, 245, 240, 0.9)'
  ctx.fillRect(x - 10, y - 46, w + 120, 56)
  ctx.fillStyle = GRAPHITE
  for (let i = 0; i < 4; i++) {
    if (i % 2 === 0) ctx.fillRect(x + (w / 4) * i, y - 12, w / 4, 6)
  }
  ctx.strokeStyle = GRAPHITE
  ctx.lineWidth = 1
  ctx.strokeRect(x, y - 12, w, 6)
  ctx.font = MONO(17)
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('0', x - 4, y - 20)
  ctx.fillText(len >= 1000 ? `${len / 1000} km` : `${len} m`, x + w - 8, y - 20)
}

// --- the map, half per page -----------------------------------------------------------------------

class MapHalf extends El {
  private hot: string | null = null
  private press: { x: number; y: number; cam: Cam } | null = null
  private last: Tag[] = []
  private at = { x: 0, y: 0 }

  constructor(private side: 0 | 1) {
    super({ x: 0, y: 0, w: PAGE_W, h: PAGE_H })
    this.bleed = 0
    this.ambient = (time) => ctl.tick(time)
    ctl.watch(this)
    const self = this
    this.on({
      get cursor() {
        return self.hot ? 'pointer' : 'grab'
      },
      move: (x, y) => {
        this.at = { x, y }
        const t = this.tagAt(x, y)
        const id = t?.go ? t.id : null
        if (id !== this.hot) {
          this.hot = id
          ctl.touch()
        }
      },
      hover: (on) => {
        if (!on && this.hot) {
          this.hot = null
          ctl.touch()
        }
      },
      click: () => {
        const t = this.tagAt(this.at.x, this.at.y)
        if (t?.go) {
          const c = CITIES.find((c) => c.id === t.id)
          if (c) ctl.focus = c
          ctl.flyTo(t.go)
        }
      },
      wheel: (x, y, e) => {
        const cam = ctl.cam
        if (e.zoom) {
          const sx = x + this.side * PAGE_W
          const px = cam.x + (sx - MCX) * cam.m
          const py = cam.y - (y - MCY) * cam.m
          const m = clamp(cam.m / e.zoom, 0.7, 160)
          ctl.cam = { x: px - (sx - MCX) * m, y: py + (y - MCY) * m, m }
        } else if (e.pan) {
          ctl.cam = { ...cam, x: cam.x + e.pan[0] * cam.m, y: cam.y - e.pan[1] * cam.m }
        }
        ctl.touch()
        return true
      },
      grab: (x, y) => {
        if (this.tagAt(x, y)?.go) return false
        this.press = { x, y, cam: { ...ctl.cam } }
        return true
      },
      drag: (x, y) => {
        if (!this.press) return
        const { cam } = this.press
        ctl.cam = { ...cam, x: cam.x - (x - this.press.x) * cam.m, y: cam.y + (y - this.press.y) * cam.m }
        ctl.touch()
      },
      release: () => {
        this.press = null
      },
    })
  }

  protected solid(lx: number, ly: number) {
    const sx = lx + this.side * PAGE_W
    return sx >= MAP.x0 && sx <= MAP.x1 && ly >= MAP.y0 && ly <= MAP.y1
  }

  private tagAt(x: number, y: number): Tag | null {
    const sx = x + this.side * PAGE_W
    return this.last.find((t) => sx >= t.box.x && sx <= t.box.x + t.box.w && y >= t.box.y && y <= t.box.y + t.box.h) ?? null
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const { cam } = ctl
    const tpu = Math.abs(ctx.getTransform().a) || 1 // texels per spread unit, zoom included
    ctx.save()
    ctx.translate(-this.side * PAGE_W, 0)
    const sx0 = this.side * PAGE_W
    const sx1 = sx0 + PAGE_W
    if (sx1 <= MAP.x0) return ctx.restore()
    ctx.save()
    ctx.beginPath()
    ctx.rect(MAP.x0, MAP.y0, MW, MH)
    ctx.clip()
    ctx.fillStyle = GROUND
    ctx.globalAlpha = alpha(1)
    ctx.fillRect(MAP.x0, MAP.y0, MW, MH)
    tileClock++
    nl.draw(ctx, cam, sx0, sx1, cam.m / tpu)
    for (const t of detail) t.draw(ctx, cam, sx0, sx1, cam.m / tpu)
    if (ctl.mode === 'cities') for (const r of reds) r.draw(ctx, cam, sx0, sx1)
    if (ctl.mode === 'woningdam') dam.draw(ctx, cam, sx0, sx1, cam.m / tpu)
    this.drawOverlay(ctx)
    ctx.restore()
    // the plate's edge: one graphite hairline
    ctx.globalAlpha = alpha(1)
    ctx.strokeStyle = GRAPHITE
    ctx.lineWidth = 1.5
    ctx.strokeRect(MAP.x0, MAP.y0, MW, MH)
    ctx.restore()
  }

  private drawOverlay(ctx: CanvasRenderingContext2D) {
    const { cam } = ctl
    this.last = tags(ctx)
    // the small points first, the comparison tags over them
    for (const t of [...this.last].sort((a, b) => Number(a.strong) - Number(b.strong) || Number(a.red) - Number(b.red))) drawTag(ctx, t, this.hot === t.id)
    scaleBar(ctx, cam.m)
    // where the view is, as a planning drawing would say it
    ctx.font = MONO(16)
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'right'
    const s = `RD ${fmt(cam.x).replace(/,/g, ' ')} · ${fmt(cam.y).replace(/,/g, ' ')}   ${cam.m < 10 ? cam.m.toFixed(1) : Math.round(cam.m)} m/unit`
    const w = ctx.measureText(s).width
    ctx.fillStyle = 'rgba(245, 243, 238, 0.9)'
    ctx.fillRect(MAP.x1 - INSET - w - 12, MAP.y1 - INSET - 26, w + 22, 34)
    ctx.fillStyle = SOFT
    ctx.fillText(s, MAP.x1 - INSET, MAP.y1 - INSET - 3)
    // north
    ctx.fillStyle = GRAPHITE
    ctx.font = MONO(18, 500)
    ctx.textAlign = 'center'
    ctx.fillText('N', MAP.x1 - INSET - 14, MAP.y0 + INSET + 44)
    ctx.beginPath()
    ctx.moveTo(MAP.x1 - INSET - 14, MAP.y0 + INSET)
    ctx.lineTo(MAP.x1 - INSET - 22, MAP.y0 + INSET + 22)
    ctx.lineTo(MAP.x1 - INSET - 6, MAP.y0 + INSET + 22)
    ctx.closePath()
    ctx.fill()
    ctx.textAlign = 'left'
    this.drawLegend(ctx)
  }

  /** What the colours mean, top left in the map. */
  private drawLegend(ctx: CanvasRenderingContext2D) {
    let rows: [string, string][] = []
    if (ctl.mode === 'cities') rows = [[RED, 'Permitted or being built (BAG)'], [GEN, 'Imagined districts']]
    else if (ctl.mode === 'woningdam') rows = [[GEN, 'Homes'], ['#DAD5CB', 'Business parks'], ['#EFEBE3', 'Facilities'], ['#B7BF9F', 'Parks and sport']]
    if (!rows.length) return
    ctx.font = SANS(19)
    const w = Math.max(...rows.map(([, s]) => ctx.measureText(s).width)) + 66
    const x = MAP.x0 + INSET
    const y = MAP.y0 + INSET
    ctx.fillStyle = 'rgba(245, 243, 238, 0.92)'
    ctx.fillRect(x, y, w, 20 + rows.length * 30)
    ctx.strokeStyle = LINE
    ctx.lineWidth = 1
    ctx.strokeRect(x, y, w, 20 + rows.length * 30)
    rows.forEach(([c, s], i) => {
      ctx.fillStyle = c
      ctx.fillRect(x + 16, y + 17 + i * 30, 18, 14)
      ctx.strokeStyle = 'rgba(42, 39, 35, 0.25)'
      ctx.strokeRect(x + 16, y + 17 + i * 30, 18, 14)
      ctx.fillStyle = GRAPHITE
      ctx.fillText(s, x + 46, y + 31 + i * 30)
    })
  }
}

// --- the bar under the map: the long slider ---------------------------------------------------------

const BAR = { x0: MAP.x0, x1: MAP.x1, y: SH - 118, top: MAP.y1 + 24, bottom: SH - 40 }
/** where the slider's 2% (healthy) sits for the mode */
const notchT = () => ctl.t0() + (1 - ctl.t0()) * ((PCT - HEALTHY) / PCT)

class Bar extends El {
  private dragging = false
  private over = false

  constructor(private side: 0 | 1) {
    super({ x: 0, y: 0, w: PAGE_W, h: PAGE_H })
    this.bleed = 0
    ctl.watch(this)
    this.on({
      cursor: 'ew-resize',
      hover: (on) => {
        this.over = on
        ctl.touch()
      },
      grab: (x) => {
        this.dragging = true
        this.setT(x + this.side * PAGE_W)
        return true
      },
      drag: (x) => this.dragging && this.setT(x + this.side * PAGE_W),
      release: () => {
        this.dragging = false
      },
      wheel: () => false,
    })
  }

  protected solid(lx: number, ly: number) {
    const sx = lx + this.side * PAGE_W
    return sx >= BAR.x0 - 20 && sx <= BAR.x1 + 20 && ly >= BAR.y - 50 && ly <= BAR.y + 40
  }

  private setT(sx: number) {
    let t = clamp((sx - BAR.x0) / (BAR.x1 - BAR.x0))
    const notch = notchT()
    if (Math.abs(t - notch) < 0.008) t = notch // a soft stop at healthy
    if (Math.abs(t - ctl.t0()) < 0.006) t = ctl.t0()
    ctl.t = t
    ctl.touch()
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.save()
    ctx.translate(-this.side * PAGE_W, 0)
    const { x0, x1, y } = BAR
    const W = x1 - x0
    const t = ctl.t
    const t0 = ctl.t0()
    const X = (k: number) => x0 + W * k
    ctx.globalAlpha = alpha(1)
    ctx.textBaseline = 'alphabetic'
    // the head of the bar
    ctx.font = MONO(16, 500)
    ctx.fillStyle = SOFT
    caps(ctx, 'Homes built', x0, BAR.top + 18)
    ctx.textAlign = 'right'
    caps(ctx, 'drag the bar ⟷', x1, BAR.top + 18)
    ctx.textAlign = 'left'
    // track, the land's stretch, the built part
    ctx.fillStyle = LINE
    ctx.fillRect(x0, y - 3, W, 6)
    if (t0 > 0) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(x0, y - 10, W * t0, 20)
      ctx.clip()
      ctx.fillStyle = PAPER
      ctx.fillRect(x0, y - 10, W * t0, 20)
      ctx.strokeStyle = SOFT
      ctx.lineWidth = 1.5
      ctx.beginPath()
      for (let hx = x0 - 20; hx < X(t0) + 20; hx += 8) {
        ctx.moveTo(hx, y + 10)
        ctx.lineTo(hx + 20, y - 10)
      }
      ctx.stroke()
      ctx.restore()
      ctx.strokeStyle = SOFT
      ctx.lineWidth = 1
      ctx.strokeRect(x0, y - 10, W * t0, 20)
      ctx.fillStyle = GRAPHITE
      ctx.fillRect(x0, y - 10, W * Math.min(t, t0), 20)
      ctx.font = MONO(15, 500)
      ctx.fillStyle = SOFT
      ctx.textAlign = 'center'
      caps(ctx, 'Building land', X(t0 / 2), y + 40)
      ctx.textAlign = 'left'
    }
    if (t > t0) {
      ctx.fillStyle = RED
      ctx.fillRect(X(t0), y - 3, W * (t - t0), 6)
    }
    // stops
    const stops: [number, string, string][] = [
      [t0, `${PCT}%`, t0 > 0 ? 'first homes' : 'today'],
      [notchT(), `${HEALTHY}%`, 'healthy'],
      [1, '0%', 'no shortage'],
    ]
    for (const [k, a, b] of stops) {
      const sx = X(k)
      ctx.fillStyle = GRAPHITE
      ctx.fillRect(sx - 1, y - 16, 2, 32)
      ctx.textAlign = k === 1 ? 'right' : k === 0 ? 'left' : 'center'
      ctx.font = MONO(19, 500)
      ctx.fillText(a, sx, y + 40)
      ctx.font = MONO(15)
      ctx.fillStyle = SOFT
      ctx.fillText(b, sx, y + 60)
    }
    // the knob, and what it has built above it
    const kx = X(t)
    ctx.fillStyle = this.dragging || this.over ? GRAPHITE : RED
    ctx.fillRect(kx - 7, y - 22, 14, 44)
    ctx.strokeStyle = PAPER
    ctx.lineWidth = 2
    ctx.strokeRect(kx - 7, y - 22, 14, 44)
    const homes = ctl.homes()
    const label =
      ctl.mode === 'woningdam' && ctl.land() < 1
        ? t > 0
          ? `making land · ${Math.round(ctl.land() * 100)}%`
          : 'nothing built yet'
        : homes < 1
          ? 'nothing built yet'
          : `${fmt(round(homes, 100))} homes · ${people(homes)} people`
    ctx.font = MONO(19, 500)
    const lw = ctx.measureText(label).width
    ctx.fillStyle = GRAPHITE
    ctx.textAlign = 'left'
    ctx.fillText(label, clamp(kx - lw / 2, x0, x1 - lw), y - 34)
    ctx.restore()
  }
}

// --- the panel: the left page, left of the map -------------------------------------------------------

/** Kicker, title, the mode switch and the method. */
class Head extends El {
  private over: Mode | null = null
  private at = { x: 0, y: 0 }
  private static readonly SEG = { y: 262, h: 64 }

  constructor(box: Box) {
    super(box)
    this.bleed = 10
    ctl.watch(this)
    this.on({
      move: (x, y) => {
        this.at = { x, y }
        const id = this.segAt(x, y)
        if (id !== this.over) {
          this.over = id
          this.invalidate()
        }
      },
      hover: (on) => {
        if (!on) {
          this.over = null
          this.invalidate()
        }
      },
      click: () => {
        const id = this.segAt(this.at.x, this.at.y)
        if (id) ctl.setMode(id)
      },
      get cursor() {
        return 'pointer'
      },
    })
  }

  private segAt(x: number, y: number): Mode | null {
    const { y: sy, h } = Head.SEG
    if (y < sy || y > sy + h || x < 0 || x > this.w) return null
    return MODES[Math.min(2, Math.floor((x / this.w) * 3))].id
  }

  protected solid(lx: number, ly: number) {
    return this.segAt(lx, ly) !== null
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    // the chapter, as on The Future: "chapter three" in Antonio, "A way out" in gold IM Fell italic
    ctx.fillStyle = GRAPHITE
    ctx.font = '600 26px "Antonio"'
    ctx.fillText('chapter three', 0, 28)
    const cw0 = ctx.measureText('chapter three ').width
    ctx.fillStyle = GOLD
    ctx.font = 'italic 400 28px "IM Fell English"'
    ctx.fillText('A way out', cw0 + 4, 28)
    ctx.fillStyle = GRAPHITE
    ctx.font = DISPLAY(88)
    ctx.letterSpacing = '-1px'
    ctx.fillText('Room for 384,000', -3, 128)
    ctx.letterSpacing = '0px'
    ctx.font = SERIF(27)
    ctx.fillStyle = GRAPHITE
    ctx.fillText('Where the missing homes could go, and what it would take.', 0, 180)
    // the three answers, as words on a rule: the one in view in ink, underlined in red
    const { y, h } = Head.SEG
    const cw = this.w / 3
    ctx.fillStyle = LINE
    ctx.fillRect(0, y + h - 1, this.w, 1)
    MODES.forEach((m, i) => {
      const x = i * cw
      const on = ctl.mode === m.id
      const hot = this.over === m.id && !on
      ctx.font = SANS(22, on ? 700 : 500)
      ctx.fillStyle = on || hot ? GRAPHITE : SOFT
      const word = m.word.charAt(0) + m.word.slice(1).toLowerCase()
      ctx.fillText(word, x, y + h - 18)
      const tw = ctx.measureText(word).width
      if (on || hot) {
        ctx.fillStyle = on ? RED : GRAPHITE
        ctx.fillRect(x, y + h - 4, tw, on ? 3 : 1)
      }
    })
    // the method, for the mode
    const text: Record<Mode, string> = {
      woningdam:
        'A ring dike in the Markermeer holds all 384,000 homes at once: a round city of 277 km² at the national average of 32 homes a hectare, with business parks, parks and roads in the shares a Dutch city has. The land is made first, then the city grows out from its centre. The whole lake is protected nature (Natura 2000): this is a test of scale, not a plan.',
      cities:
        'The four largest cities take the homes in proportion to their population. Dark red: homes with a permit or under construction (BAG, December 2026). When those run out, lighter red districts fill the nearest open land outside protected nature. Zoomed out, each home is drawn with the land it takes.',
      small:
        'The homes go to smaller cities with room to grow: Leeuwarden, Groningen, Assen, Emmen, Zwolle and the Zeeland towns. This view is still being built.',
    }
    ctx.fillStyle = GRAPHITE
    ctx.font = SERIF(22)
    let ty = 384
    for (const line of wrapText(ctx, text[ctl.mode], this.w)) {
      ctx.fillText(line, 0, ty)
      ty += 32
    }
  }
}

function wrapText(ctx: CanvasRenderingContext2D, s: string, w: number) {
  const out: string[] = []
  let line = ''
  for (const word of s.split(' ')) {
    const t = line ? `${line} ${word}` : word
    if (ctx.measureText(t).width > w && line) {
      out.push(line)
      line = word
    } else line = t
  }
  if (line) out.push(line)
  return out
}

/** The readout: the share short, big, on a mini scale; then the figures for the mode, as a table. */
class Readout extends El {
  constructor(box: Box) {
    super(box)
    ctl.watch(this)
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const W = this.w
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    ctx.fillStyle = LINE
    ctx.fillRect(0, 0, W, 1.5)
    ctx.font = MONO(17, 500)
    ctx.fillStyle = SOFT
    caps(ctx, 'Homes short, share of all homes', 0, 40)
    const pct = ctl.pct()
    const ok = pct <= HEALTHY + 0.001
    // Playfair's figures are old-style: the baseline sits high enough for a 4's tail to clear the table
    ctx.font = DISPLAY(140, 900)
    ctx.letterSpacing = '-3px'
    ctx.fillStyle = ok ? HEALTHY_GREEN : GRAPHITE
    ctx.fillText(pct.toFixed(1), -6, 168)
    const nw = ctx.measureText(pct.toFixed(1)).width
    ctx.letterSpacing = '0px'
    ctx.font = DISPLAY(60, 700)
    ctx.fillText('%', nw + 2, 168)
    // a mini scale: 4.6 to 0, healthy marked
    const sx = 400, sw = W - sx
    const k = 1 - pct / PCT
    ctx.fillStyle = LINE
    ctx.fillRect(sx, 150, sw, 6)
    ctx.fillStyle = ok ? HEALTHY_GREEN : RED
    ctx.fillRect(sx, 150, sw * k, 6)
    const hk = (PCT - HEALTHY) / PCT
    ctx.fillStyle = GRAPHITE
    ctx.fillRect(sx + sw * hk - 1, 140, 2, 26)
    ctx.font = MONO(15)
    ctx.fillStyle = SOFT
    ctx.fillText('4.6 today', sx, 190)
    ctx.textAlign = 'center'
    ctx.fillText('2.0 healthy', sx + sw * hk, 190)
    ctx.textAlign = 'right'
    ctx.fillText('0', sx + sw, 190)
    ctx.textAlign = 'left'
    ctx.font = SANS(19)
    ctx.font = SERIF(21, 400, true)
    ctx.fillStyle = GRAPHITE
    ctx.fillText(ok ? 'A healthy market: enough homes to move.' : `${fmt(round(SHORT * (pct / PCT), 1000))} homes still missing`, sx, 120)

    // the table
    let y = 236
    const row = (k: string, v: string, color = GRAPHITE, sw?: string) => {
      ctx.fillStyle = LINE
      ctx.fillRect(0, y, W, 1)
      ctx.font = SANS(21)
      ctx.fillStyle = GRAPHITE
      if (sw) {
        ctx.fillStyle = sw
        ctx.fillRect(0, y + 14, 14, 14)
        ctx.fillStyle = GRAPHITE
      }
      ctx.fillText(k, sw ? 24 : 0, y + 28)
      ctx.font = MONO(21)
      ctx.fillStyle = color
      ctx.textAlign = 'right'
      ctx.fillText(v, W, y + 28)
      ctx.textAlign = 'left'
      y += 42
    }
    if (ctl.mode === 'woningdam') {
      const d = dam.d
      const b = dam.built()
      const L = ctl.land()
      row('New homes', fmt(round(b.homes, 100)), GEN_WALL, GEN)
      row('New residents', b.homes < 1 ? '0' : people(b.homes))
      row('Land made', d ? `${(d.polderKm2 * L).toFixed(1)} of ${d.polderKm2.toFixed(0)} km²` : '–')
      row('City built', `${(b.ha / 100).toFixed(1)} km²`)
      row('Of it parks and sport', `${(b.green / 100).toFixed(1)} km²`)
      row('Share of the Markermeer', d ? `${Math.round(((d.polderKm2 * L) / d.lakeKm2) * 100)}%` : '–')
    } else if (ctl.mode === 'cities') {
      const cols = [W * 0.42, W * 0.62, W * 0.8, W]
      ctx.font = MONO(15, 500)
      ctx.fillStyle = SOFT
      ctx.textAlign = 'left'
      caps(ctx, 'City', 0, y - 10, 0.1)
      ctx.textAlign = 'right'
      ;['New homes', 'Real', 'Imagined', 'New land'].forEach((h, i) => caps(ctx, h, cols[i], y - 10, 0.1))
      ctx.textAlign = 'left'
      let tot = [0, 0, 0, 0]
      for (const r of reds) {
        const sh = r.shown()
        const v = [r.wanted(), sh.real, sh.gen, sh.ha]
        tot = tot.map((a, i) => a + v[i])
        ctx.fillStyle = LINE
        ctx.fillRect(0, y, W, 1)
        ctx.font = SANS(21)
        ctx.fillStyle = GRAPHITE
        ctx.fillText(r.city.name, 0, y + 28)
        ctx.font = MONO(20)
        ctx.textAlign = 'right'
        const cells: [string, string][] = [
          [fmt(round(v[0], 100)), GRAPHITE],
          [fmt(round(v[1], 100)), RED],
          [fmt(round(v[2], 100)), GEN_WALL],
          [`${(v[3] / 100).toFixed(1)} km²`, GRAPHITE],
        ]
        cells.forEach(([s, c], i) => {
          ctx.fillStyle = c
          ctx.fillText(s, cols[i], y + 28)
        })
        ctx.textAlign = 'left'
        y += 42
      }
      ctx.fillStyle = GRAPHITE
      ctx.fillRect(0, y, W, 1.5)
      ctx.font = SANS(21, 600)
      ctx.fillText('Four cities', 0, y + 28)
      ctx.font = MONO(20, 500)
      ctx.textAlign = 'right'
      ;[fmt(round(tot[0], 100)), fmt(round(tot[1], 100)), fmt(round(tot[2], 100)), `${(tot[3] / 100).toFixed(1)} km²`].forEach((s, i) => ctx.fillText(s, cols[i], y + 28))
      ctx.textAlign = 'left'
    } else {
      row('Smaller cities', 'in preparation', SOFT)
    }
  }
}

/** Sources, at the foot of the panel. */
class Sources extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = LINE
    ctx.fillRect(0, 0, this.w, 1)
    ctx.font = MONO(14)
    ctx.fillStyle = SOFT
    ctx.textBaseline = 'alphabetic'
    const lines = wrapText(
      ctx,
      'Shortage: Primos 2026 (ABF Research). People, land: CBS 86165, 1 Jan 2025. Pipeline: BAG, December 2026. Buildings: 3D BAG. Map: TOP10NL, TOP100NL (Kadaster). Imagined districts and Woningdam are generated: a model, not a plan.',
      this.w,
    )
    lines.forEach((l, i) => ctx.fillText(l, 0, 26 + i * 21))
  }
}

/**
 * On the published site the tiles are an extra download: until they are here, the map's middle
 * offers it, then shows its progress. Gone once the map has its tiles.
 */
class MapDownload extends El {
  constructor(box: Box) {
    super(box)
    mapPack.listeners.add(() => this.invalidate())
    this.interaction = {
      get cursor() {
        return mapPack.state === 'missing' || mapPack.state === 'error' ? 'pointer' : undefined
      },
      click: () => {
        if (mapPack.state === 'missing' || mapPack.state === 'error') void downloadMap(() => ctl.touch())
      },
    }
  }
  hit(x: number, y: number) {
    return !mapReady() && mapPack.state !== 'checking' && super.hit(x, y)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const st = mapPack.state
    if (mapReady() || st === 'checking') return
    const W = this.w
    const H = this.h
    ctx.fillStyle = 'rgba(247, 245, 240, 0.96)'
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = GRAPHITE
    ctx.fillRect(0, 0, 3, H)
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    ctx.font = SERIF(34, 600)
    ctx.fillStyle = GRAPHITE
    ctx.fillText('The map is a separate download', 36, 66)
    ctx.font = SERIF(21)
    ctx.fillStyle = SOFT
    const mb = (n: number) => `${Math.round(n / 1e6)} MB`
    const note =
      st === 'downloading'
        ? `Downloading the map: ${mb(mapPack.got)}${mapPack.total ? ` of ${mb(mapPack.total)}` : ''}. It stays in this browser for next time.`
        : st === 'error'
          ? `The download stopped (${mapPack.error}). Click to try again.`
          : 'Its tiles are about 80 MB, so they are not part of the page. Download them once; this browser keeps them.'
    let y = 108
    for (const line of wrapText(ctx, note, W - 72)) {
      ctx.fillText(line, 36, y)
      y += 30
    }
    if (st === 'downloading') {
      const k = mapPack.total ? Math.min(1, mapPack.got / mapPack.total) : 0
      ctx.fillStyle = LINE
      ctx.fillRect(36, H - 58, W - 72, 10)
      ctx.fillStyle = RED
      ctx.fillRect(36, H - 58, (W - 72) * k, 10)
    } else {
      // the button
      ctx.font = SANS(22, 700)
      const label = st === 'error' ? 'Try again' : 'Download the map'
      const bw = ctx.measureText(label).width + 56
      ctx.fillStyle = GRAPHITE
      ctx.fillRect(36, H - 84, bw, 56)
      ctx.fillStyle = PAPER
      ctx.fillText(label, 64, H - 48)
    }
  }
}

// --- the spread -------------------------------------------------------------------------------------

/** The elements of each page: [left, right]. */
export function whereToBuild(): [El[], El[]] {
  const P = (y: number, h: number): Box => ({ x: PANEL.x, y, w: PANEL.w, h })
  const left = [new MapHalf(0), new Bar(0), new Head(P(64, 620)), new Readout(P(700, 560)), new Sources(P(SH - 150, 90))]
  // the download, in the middle of the map's part of the right page
  const dw = 760, dh = 290
  const dx = (Math.max(MAP.x0, PAGE_W) + MAP.x1) / 2 - PAGE_W - dw / 2
  const dy = (MAP.y0 + MAP.y1) / 2 - dh / 2
  const right = [new MapHalf(1), new Bar(1), new MapDownload({ x: dx, y: dy, w: dw, h: dh })]
  return [left, right]
}
