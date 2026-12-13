import * as d3 from 'd3'
import { El, Text, type Box, alpha } from '../page/elements'
import { PageCanvas, PAGE_H, PAGE_W } from '../page/PageCanvas'
import { RichText, textHeight } from './canvas/text'
import { C, sans, serif } from './canvas/theme'
import { BackLink, Door, escapeTo, hand, INK, penPath, stage, type Stage } from './doors'
import { FilmLoop } from './film'
import { openNewspaper } from './newspaper'
import { ChapterLabel } from './visual1'

/**
 * Visual 2, "Construction of the Netherlands". The left page: the chapter label, the title in a
 * heavy sans (Syne) on one line, two columns of text and, beside them, what building costs did
 * year by year since 1997, with the pipeline (CBS 80444, CBS permits and starts, as change on a
 * year earlier); Jack's loop
 * along its foot. The right page: every year's new homes since 1926 (CBS 82235), with the eras
 * of Dutch building to point at.
 */

const M = 60
const W = PAGE_W - 2 * M

/** The heatmaps' orange, also the target's colour in the bar chart. */
const ORANGE = '#d4661c'
/** Bars: an ordinary year, a year of 100,000 homes or more. */
const BAR = '#c5c8cd'
const BAR_STRONG = '#7c8087'

const fmt = d3.format(',')
const signed = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// --- data -------------------------------------------------------------------------------------

interface Year {
  year: number
  newBuild: number | null
}
/** A change on a year earlier; `count` for flows; `months` < 12 for the year still running. */
interface Change {
  change: number
  count?: number
  months: number
}
/** One year of the cost and pipeline series (scripts/data/spreads/v2.mjs, buildYears). */
interface CostYear {
  year: number
  materials: Change | null
  wages: Change | null
  permits: Change | null
  starts: Change | null
}
/** One month of CBS 86098; `rolling` holds 12-month totals (null for the first 11 months). */
interface Month {
  month: string
  permits: number
  starts: number
  completions: number
  cancelled: number
  noStart: number
}
interface Rolling {
  month: string
  permits: number | null
  starts: number | null
  completions: number | null
}
/** How far the best delay holds up (scripts/data/spreads/stats.mjs, lagRobustness). */
interface Robust {
  neff: number
  t: number
  p: number
  autocorr: { driver: number; starts: number }
  prewhitened: { r: number; band: number; n: number }
  early: { until: string; r: number; n: number }
}
interface LagTest {
  results: { lag: number; r: number | null; n: number }[]
  best: { lag: number; r: number; n: number }
}
interface Monthly {
  months: Month[]
  rolling: Rolling[]
  gap: {
    from: number
    to: number
    permitted: number
    completed: number
    difference: number
    cancelled: number
    remainder: number
    noStart: number
    lead: Record<'2015' | '2025', { mean: number; median: number }>
    inPipe: { '2015': number; '2025': number; growth: number }
  }
  drivers: {
    window: number
    months: string[]
    starts: (number | null)[]
    materials: (number | null)[]
    rates: (number | null)[]
    rateLevel: (number | null)[]
    tests: { materials: LagTest & { robust: Robust } }
  }
}
interface Sizes {
  year: number
  classes: { label: string; share: number }[]
}
interface Data {
  years: { year: number; homes: number }[]
  costs: CostYear[]
  monthly: Monthly
  sizes: Sizes[]
}

/** Homes permitted minus homes finished, January 2015 to December 2025 (CBS 86098), as
 * v2.json's monthly.gap.difference. The left page sets it before the data arrives; load() checks it. */
const GAP_EXACT = 119922

let loading: Promise<Data> | null = null
const load = () =>
  (loading ??= Promise.all([fetch(import.meta.env.BASE_URL + 'data/building.json').then((r) => r.json()), fetch(import.meta.env.BASE_URL + 'data/v2.json').then((r) => r.json())]).then(([b, v2]) => ({
    years: (b.series as Year[]).filter((d) => d.newBuild != null).map((d) => ({ year: d.year, homes: d.newBuild! })),
    costs: v2.years.years as CostYear[],
    monthly: v2.monthly as Monthly,
    sizes: v2.sizes as Sizes[],
  })).then((d) => {
    if (d.monthly.gap.difference !== GAP_EXACT) console.warn(`visual2: the gap is ${d.monthly.gap.difference} in the data, ${GAP_EXACT} on the page`)
    return d
  }))

/** Draws once the data is in; until then, nothing. */
abstract class WithData extends El {
  protected data: Data | null = null
  constructor(box: Box) {
    super(box)
    void load().then((d) => {
      this.data = d
      this.ready(d)
      this.invalidate()
    })
  }
  protected ready(_d: Data) {}
  protected draw(ctx: CanvasRenderingContext2D) {
    if (this.data) this.paint(ctx, this.data)
  }
  protected abstract paint(ctx: CanvasRenderingContext2D, d: Data): void
}

// --- drawing helpers ----------------------------------------------------------------------------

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

/** A white card with a soft shadow, as on the EU chart in visual 1. Anchored right of `ax`, or
 * left of `flipX` when it would run past `maxX`. */
function tooltip(ctx: CanvasRenderingContext2D, ax: number, ay: number, lines: [string, string, string][], maxX: number, flipX = ax, minY = -10, maxY = Infinity) {
  const pad = 12
  const lh = 19
  let w = 0
  for (const [s, font] of lines) {
    ctx.font = font
    w = Math.max(w, ctx.measureText(s).width)
  }
  w += 2 * pad
  const h = lines.length * lh + 2 * pad - 4
  let x = ax + 10
  if (x + w > maxX) x = flipX - w - 10
  const y = Math.max(minY, Math.min(maxY - h, ay - 8))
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

function txt(p: PageCanvas, x: number, y: number, w: number, text: string, font: string, lineHeight: number, color: string = C.ink, align: CanvasTextAlign = 'left') {
  const h = textHeight(text, font, lineHeight, w)
  p.add(new Text({ x, y, w, h }, { text, font, lineHeight, color, align }))
  return y + h
}

// --- the title ----------------------------------------------------------------------------------

/** Syne ExtraBold, loaded for the title only. */
const SYNE_URL = 'https://fonts.googleapis.com/css2?family=Syne:wght@800&display=block'
const syne = (size: number) => `800 ${size}px "Syne"`
let syneReady: Promise<unknown> | null = null
function loadSyne() {
  return (syneReady ??= new Promise((resolve) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = SYNE_URL
    link.addEventListener('load', resolve, { once: true })
    link.addEventListener('error', resolve, { once: true })
    document.head.append(link)
  }).then(() => document.fonts.load(syne(40), 'Construction')))
}

/**
 * The title on one line in Syne, sized to the box's width. The box's top is the top of the
 * capitals, so the gap above it is exactly the gap the layout asks for.
 */
class Title extends El {
  private loaded = false
  constructor(box: Box, private text: string) {
    super(box)
    void loadSyne().then(() => {
      this.loaded = true
      this.invalidate()
    })
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!this.loaded) return
    ctx.font = syne(100)
    const size = (100 * this.w) / ctx.measureText(this.text).width
    ctx.font = syne(size)
    label(ctx, this.text, 0, ctx.measureText('H').actualBoundingBoxAscent, syne(size), C.ink)
  }
}

// --- the cost strips ----------------------------------------------------------------------------

/**
 * Change on a year earlier, as a share of a strip's own scale (−1…1): blue when it fell, paper
 * at no change, orange deepening as it rose (the same orange as the target in the bar chart).
 */
const change = d3
  .scaleLinear<string>()
  .domain([-1, -0.45, 0, 0.25, 0.6, 1])
  .range(['#2f6aa6', '#93bfe3', '#eef0f2', '#f3c592', '#e0782c', '#87370c'])
  .interpolate(d3.interpolateLab)
  .clamp(true)

interface Strip {
  key: 'materials' | 'wages' | 'permits' | 'starts'
  name: string
  /** the change that gets the deepest colour */
  scale: number
  /** which extreme to mark: the biggest rise or the deepest fall */
  mark: 'max' | 'min'
  /** what the strip says before its series begins */
  before?: string
  /** a count, for the tooltip: "homes permitted" */
  counts?: string
}

const STRIPS: Strip[] = [
  { key: 'materials', name: 'Material prices', scale: 15, mark: 'max' },
  { key: 'permits', name: 'Homes permitted', scale: 40, mark: 'min', counts: 'homes permitted' },
  { key: 'starts', name: 'Homes started', scale: 40, mark: 'min', before: 'counted only since 2015', counts: 'homes started' },
]

/** Two stretches the text talks about, bracketed under the axis. */
const EPISODES = [
  { name: 'After the 2008 crash', from: 2009, to: 2014 },
  { name: '2022 shock', from: 2022, to: 2023 },
]

/**
 * Thirty years, a cell a year, three heatmap strips on one axis: the price of building materials (CBS 80444),
 * homes permitted and homes started (CBS 37548, 83668, 86098). Each is coloured by its change on
 * a year earlier, on its own scale. Pointing at a cell gives that strip's year in its own card.
 *
 * The strips themselves are drawn once into an image at the page's resolution: the film on this
 * page redraws it 24 times a second, and only the pointer's cell and card are drawn live.
 */
class Strips extends WithData {
  private hover: { row: number; i: number } | null = null
  private readonly strip = 34
  private readonly pitch = 64
  private readonly first = 24
  private cache: { k: number; canvas: HTMLCanvasElement } | null = null

  constructor(box: Box) {
    super(box)
    this.interaction = {
      cursor: 'crosshair',
      hover: (on) => {
        if (!on && this.hover) {
          this.hover = null
          this.invalidate()
        }
      },
      move: (x, y) => {
        const n = this.data?.costs.length ?? 0
        const row = STRIPS.findIndex((_, r) => y >= this.top(r) - 4 && y <= this.top(r) + this.strip + 4)
        const i = Math.floor((x / this.w) * n)
        const next = n && row >= 0 && i >= 0 && i < n && this.data!.costs[i][STRIPS[row].key] ? { row, i } : null
        if (next?.row !== this.hover?.row || next?.i !== this.hover?.i) {
          this.hover = next
          this.invalidate()
        }
      },
    }
  }

  private top(row: number) {
    return this.first + row * this.pitch
  }

  protected paint(ctx: CanvasRenderingContext2D, d: Data) {
    const t = ctx.getTransform()
    const k = Math.hypot(t.a, t.b)
    if (!this.cache || Math.abs(this.cache.k - k) > 0.01) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(this.w * k)
      canvas.height = Math.ceil(this.h * k)
      const c = canvas.getContext('2d')!
      c.scale(k, k)
      this.still(c, d)
      this.cache = { k, canvas }
    }
    ctx.drawImage(this.cache.canvas, 0, 0, this.cache.canvas.width / k, this.cache.canvas.height / k)
    if (this.hover) this.pointer(ctx, d, this.hover.row, this.hover.i)
  }

  /** Everything but the pointer. */
  private still(ctx: CanvasRenderingContext2D, d: Data) {
    const ys = d.costs
    const cw = this.w / ys.length
    const at = (y: number) => ys.findIndex((r) => r.year === y)

    STRIPS.forEach((s, r) => {
      const top = this.top(r)
      label(ctx, s.name, 0, top - 8, sans(700, 14), C.ink)
      let first = -1
      ys.forEach((row, i) => {
        const v = row[s.key]
        if (!v) return
        if (first < 0) first = i
        ctx.fillStyle = change(v.change / s.scale)
        ctx.fillRect(i * cw, top, cw, this.strip)
      })
      // years apart, as paper hairlines
      ctx.fillStyle = C.paper
      for (let i = Math.max(1, first + 1); i < ys.length; i++) ctx.fillRect(i * cw - 0.5, top, 1, this.strip)
      if (first > 0 && s.before) {
        ctx.fillStyle = C.rule
        ctx.fillRect(0, top + this.strip / 2 - 0.4, first * cw - 6, 0.8)
        label(ctx, s.before, 4, top + this.strip / 2 - 5, sans(400, 12), C.ink3, 'left', 5)
      }
      // its biggest rise or deepest fall, over whole years
      let ex = -1
      ys.forEach((row, i) => {
        const v = row[s.key]
        if (!v || v.months < 12) return
        if (ex < 0 || (s.mark === 'max' ? v.change > ys[ex][s.key]!.change : v.change < ys[ex][s.key]!.change)) ex = i
      })
      const px = (ex + 0.5) * cw
      const right = px > this.w - 120
      ctx.fillStyle = C.ink
      ctx.fillRect(px - 0.4, top - 5, 0.8, 5)
      label(ctx, `${signed(ys[ex][s.key]!.change)}, ${ys[ex].year}`, px + (right ? -5 : 5), top - 8, sans(500, 12.5), C.ink2, right ? 'right' : 'left')
    })

    // the shared axis, under the last strip
    const axisY = this.top(STRIPS.length - 1) + this.strip
    ys.forEach((row, i) => {
      if (row.year % 5) return
      ctx.fillStyle = C.ink3
      ctx.fillRect((i + 0.5) * cw - 0.3, axisY, 0.6, 5)
      label(ctx, String(row.year), (i + 0.5) * cw, axisY + 20, sans(400, 12.5), C.ink2, 'center')
    })

    // the two episodes the text is about
    const ey = axisY + 34
    for (const e of EPISODES) {
      const x1 = at(e.from) * cw + 1
      const x2 = (at(e.to) + 1) * cw - 1
      ctx.fillStyle = C.ink3
      ctx.fillRect(x1, ey, x2 - x1, 0.8)
      ctx.fillRect(x1, ey - 4, 0.8, 4)
      ctx.fillRect(x2 - 0.8, ey - 4, 0.8, 4)
      label(ctx, e.name, (x1 + x2) / 2, ey + 17, sans(500, 12.5), C.ink2, 'center')
    }

    // the key
    const ky = ey + 44
    const kw = 220
    const grad = ctx.createLinearGradient(0, 0, kw, 0)
    for (let i = 0; i <= 20; i++) grad.addColorStop(i / 20, change(i / 10 - 1))
    ctx.fillStyle = grad
    ctx.fillRect(0, ky, kw, 10)
    label(ctx, 'fell', 0, ky + 27, sans(400, 12), C.ink2)
    label(ctx, 'no change', kw / 2, ky + 27, sans(400, 12), C.ink2, 'center')
    label(ctx, 'rose', kw, ky + 27, sans(400, 12), C.ink2, 'right')
    label(ctx, 'on a year earlier; each strip on its own scale', kw + 14, ky + 10, sans(400, 12.5), C.ink2)
  }

  /** The cell pointed at, outlined, and its card. */
  private pointer(ctx: CanvasRenderingContext2D, d: Data, row: number, i: number) {
    const s = STRIPS[row]
    const y = d.costs[i]
    const v = y[s.key]!
    const cw = this.w / d.costs.length
    const top = this.top(row)
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.5
    ctx.strokeRect(i * cw + 0.75, top + 0.75, cw - 1.5, this.strip - 1.5)
    const partial = v.months < 12
    const span = partial ? `January–${MONTHS[v.months - 1]} ${y.year}` : String(y.year)
    const against = partial ? `the same months of ${y.year - 1}` : String(y.year - 1)
    const lines: [string, string, string][] = [[span, sans(700, 15), C.ink]]
    if (s.counts && v.count != null) lines.push([`${fmt(v.count)} ${s.counts}`, sans(400, 13.5), C.ink2])
    else lines.push([s.key === 'materials' ? 'Price of building materials' : 'Construction wages', sans(400, 13.5), C.ink2])
    lines.push([`${signed(v.change)} on ${against}`, sans(600, 13.5), C.ink])
    tooltip(ctx, (i + 1) * cw, top + this.strip + 6, lines, this.w, i * cw, -10, this.h)
  }
}

// --- the century of building ----------------------------------------------------------------------

interface Era {
  name: string
  from: number
  to: number
  /** a phase the text below the chart describes, not just a stretch of years */
  phase?: string
}

const ERAS: Era[] = [
  { name: 'Between the wars', from: 1926, to: 1939 },
  { name: 'WW2', from: 1940, to: 1945 },
  { name: 'Rebuilding', from: 1946, to: 1963, phase: 'After the war' },
  { name: 'The peak', from: 1964, to: 1990, phase: 'The 100,000 years' },
  { name: 'The slowdown', from: 1991, to: 2014, phase: 'The state steps back' },
  { name: 'Short of the target', from: 2015, to: 2025, phase: 'Stuck in the pipeline' },
]
const TARGET = { homes: 100000, from: 2022 }

/** The chart's key, top right: what each grey and the orange mean. */
const KEY: [string, string, 'bar' | 'line'][] = [
  ['Under 100,000', BAR, 'bar'],
  ['100,000 or more', BAR_STRONG, 'bar'],
  ['Since the target', ORANGE, 'bar'],
  ['Target', ORANGE, 'line'],
]

function key(ctx: CanvasRenderingContext2D, items: [string, string, 'bar' | 'line'][], right: number, y: number) {
  ctx.font = sans(500, 13)
  const widths = items.map(([s, , k]) => (k === 'line' ? 22 : 12) + 7 + ctx.measureText(s).width)
  let x = right - widths.reduce((a, b) => a + b, 0) - 20 * (items.length - 1)
  items.forEach(([s, color, k], i) => {
    ctx.fillStyle = color
    if (k === 'line') ctx.fillRect(x, y - 5.5, 22, 2.4)
    else ctx.fillRect(x, y - 11, 12, 12)
    label(ctx, s, x + (k === 'line' ? 22 : 12) + 7, y, sans(500, 13), C.ink2)
    x += widths[i] + 20
  })
}

/**
 * New homes completed each year, 1926–2025. Years of 100,000 or more in a darker grey; the years
 * since the 100,000 target in orange, under its line. Pointing at a bar gives its year; pointing
 * at an era below the axis, or at its note under the chart, lights its bars and totals them. A pen
 * line runs from the record year to a note that ends in the door "Why?".
 */
class CenturyBars extends WithData {
  private hoverYear: number | null = null
  private hoverEra: number | null = null
  /** the era a note under the chart points at */
  noteEra: number | null = null
  private readonly gutter = 64
  private readonly top = 44
  /** where the note's door sits, in page units; set once the scale is known */
  onPlace?: (x: number, baseline: number) => void
  private get base() {
    return this.h - 96
  }

  constructor(box: Box) {
    super(box)
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
        if (!on && (this.hoverYear !== null || this.hoverEra !== null)) {
          this.hoverYear = this.hoverEra = null
          this.invalidate()
        }
      },
      move: (x, y) => {
        if (!this.data) return
        let year: number | null = null
        let era: number | null = null
        const yr = Math.floor(this.x0.invert(x))
        if (y > this.base + 28) era = ERAS.findIndex((e) => yr >= e.from && yr <= e.to)
        // the note's corner is not a bar
        else if (x >= this.gutter && !(y < this.noteBottom && x > this.noteX - 20)) year = Math.max(this.first, Math.min(this.last, yr))
        if (era === -1) era = null
        if (year !== this.hoverYear || era !== this.hoverEra) {
          this.hoverYear = year
          this.hoverEra = era
          this.invalidate()
        }
      },
    }
    // the pen line draws itself in the first time the page shows
    let drawn = false
    this.ambient = () => {
      if (drawn || !this.data) return false
      drawn = true
      this.to({ pen: 1 }, 30, 1)
      return true
    }
  }

  private first = 1926
  private last = 2025
  private x0 = d3.scaleLinear([1926, 2026], [64, 1])
  private get noteX() {
    return this.x0(1981.6)
  }
  private readonly noteBottom = 118

  protected ready(d: Data) {
    this.first = d.years[0].year
    this.last = d.years[d.years.length - 1].year
    this.x0 = d3.scaleLinear([this.first, this.last + 1], [this.gutter, this.w])
    this.onPlace?.(this.x + this.noteX, this.y + 106)
  }

  /** Points the chart at an era (from a note under it), or at nothing. */
  point(era: number | null) {
    if (era === this.noteEra) return
    this.noteEra = era
    this.invalidate()
  }

  protected paint(ctx: CanvasRenderingContext2D, d: Data) {
    const base = this.base
    const x = this.x0
    const y = d3.scaleLinear([0, 160000], [base, this.top])
    const pitch = x(this.first + 1) - x(this.first)
    const bw = pitch * 0.74
    const era = this.hoverEra ?? this.noteEra
    const lit = (yr: number) => (era === null ? true : yr >= ERAS[era].from && yr <= ERAS[era].to)

    // grid
    for (const v of [50000, 100000, 150000]) {
      ctx.fillStyle = C.grid
      ctx.fillRect(this.gutter, y(v) - 0.4, this.w - this.gutter, 0.8)
      label(ctx, fmt(v), this.gutter - 12, y(v) + 4.5, sans(400, 13), C.ink3, 'right')
    }
    label(ctx, '0', this.gutter - 12, base + 4.5, sans(400, 13), C.ink3, 'right')

    // bars
    for (const b of d.years) {
      const bx = x(b.year) + (pitch - bw) / 2
      const target = b.year >= TARGET.from
      ctx.globalAlpha = alpha(lit(b.year) ? 1 : 0.3)
      ctx.fillStyle = b.year === this.hoverYear ? C.ink : target ? ORANGE : b.homes >= 100000 ? BAR_STRONG : BAR
      // at least a sliver, so the war's handful of homes still reads as a year
      const top = Math.min(y(b.homes), base - 1.2)
      ctx.fillRect(bx, top, bw, base - top)
    }
    ctx.globalAlpha = alpha(1)
    ctx.fillStyle = C.ink
    ctx.fillRect(this.gutter, base, this.w - this.gutter, 0.9)

    // the target: from the year it was set, at 100,000
    const tx = x(TARGET.from)
    const ty = y(TARGET.homes)
    ctx.fillStyle = ORANGE
    ctx.fillRect(tx, ty - 1.2, this.w - tx, 2.4)
    label(ctx, 'Target: 100,000 a year', this.w, ty - 12, sans(600, 15), C.ink, 'right', 5)

    // the record, the war, the latest year
    const peak = d.years.reduce((a, b) => (b.homes > a.homes ? b : a))
    label(ctx, `${peak.year}: ${fmt(peak.homes)}`, x(peak.year) + pitch / 2, y(peak.homes) - 10, sans(600, 15), C.ink, 'center', 5)
    label(ctx, 'WW2', x(1943) + pitch / 2, y(14000), sans(600, 14), C.ink2, 'center', 4)
    const last = d.years[d.years.length - 1]
    // above the tallest of the target years, so it never sits on a bar
    const highest = d3.max(d.years.filter((b) => b.year >= TARGET.from), (b) => b.homes) ?? last.homes
    label(ctx, `${last.year}: ${fmt(last.homes)}`, x(last.year) + pitch, y(highest) - 10, sans(600, 14), ORANGE, 'right', 5)

    // the key, top right
    key(ctx, KEY, this.w, 4)

    // the note on the record: a pen line from beside the peak up to it; its last line is the door
    const nx = this.noteX
    const after = y(d.years.find((b) => b.year === peak.year + 1)?.homes ?? peak.homes)
    penPath(ctx, [[x(peak.year + 1) + pitch * 0.7, after - 12], [x(peak.year + 4), after - 26], [nx - 12, 58]], Math.min(1, this.v('pen')), INK, 1.8)
    label(ctx, 'The unbeaten record', nx, 54, sans(700, 15), C.ink)
    label(ctx, 'State money, new towns and a baby boom leaving home.', nx, 75, sans(400, 15), C.ink2)

    // decades along the axis
    for (let yr = 1930; yr <= this.last; yr += 10) {
      ctx.fillStyle = C.ink3
      ctx.fillRect(x(yr) + pitch / 2 - 0.3, base, 0.6, 5)
      label(ctx, String(yr), x(yr) + pitch / 2, base + 22, sans(400, 13.5), C.ink2, 'center')
    }

    // the eras, as brackets under the years
    const ey = base + 44
    ERAS.forEach((e, i) => {
      const x1 = x(e.from) + 1.5
      const x2 = x(e.to + 1) - 1.5
      const on = i === era
      ctx.fillStyle = on ? C.ink : C.ink3
      ctx.fillRect(x1, ey, x2 - x1, on ? 1.6 : 0.8)
      ctx.fillRect(x1, ey - 4, on ? 1.6 : 0.8, 4)
      ctx.fillRect(x2 - (on ? 1.6 : 0.8), ey - 4, on ? 1.6 : 0.8, 4)
      const name = e.name === 'WW2' || x2 - x1 > 120 ? e.name : ''
      label(ctx, name, (x1 + x2) / 2, ey + 21, sans(on ? 700 : 500, 13.5), on ? C.ink : C.ink2, 'center')
    })

    // what is pointed at
    if (this.hoverYear !== null) {
      const b = d.years.find((v) => v.year === this.hoverYear)!
      const lines: [string, string, string][] = [
        [String(b.year), sans(700, 15), C.ink],
        [`${fmt(b.homes)} new homes`, sans(400, 13.5), C.ink2],
      ]
      if (b.year >= TARGET.from) lines.push([`${fmt(TARGET.homes - b.homes)} short of the target`, sans(400, 13.5), C.ink2])
      else if (b === peak) lines.push(['The record', sans(400, 13.5), C.ink2])
      else lines.push([`${Math.round((b.homes / peak.homes) * 100)}% of the ${peak.year} record`, sans(400, 13.5), C.ink2])
      const bx = x(b.year) + (pitch + bw) / 2
      tooltip(ctx, bx, Math.max(this.noteBottom + 8, Math.min(y(b.homes), base - 60)), lines, this.w, bx - bw, 0, base)
    } else if (era !== null) {
      const e = ERAS[era]
      const inEra = d.years.filter((b) => b.year >= e.from && b.year <= e.to)
      const sum = d3.sum(inEra, (b) => b.homes)
      const ex = x(e.to + 1)
      tooltip(ctx, ex, this.noteBottom + 20, [
        [`${e.name}, ${e.from}–${e.to}`, sans(700, 15), C.ink],
        [`${fmt(sum)} homes in ${inEra.length} years`, sans(400, 13.5), C.ink2],
        [`${fmt(Math.round(sum / inEra.length / 100) * 100)} a year on average`, sans(400, 13.5), C.ink2],
      ], this.w, x(e.from), 0, base)
    }
  }
}

/** A note on one era under the chart; pointing at it lights that era's bars. */
class EraNote extends El {
  constructor(box: Box, chart: CenturyBars, era: number) {
    super(box)
    this.interaction = { cursor: 'default', hover: (on) => chart.point(on ? era : null) }
  }
  protected draw() {}
}

// --- new homes are getting smaller ------------------------------------------------------------------

/** CBS 86084's floor-area classes, small to large: the two below 75 m² in orange. */
const SIZE_COLORS = ['#b8531a', '#eba06a', '#d9dbdf', '#b3b7bd', '#8c9097', '#62666d']
const SIZE_NAMES = ['under 50 m²', '50–75 m²', '75–100 m²', '100–150 m²', '150–250 m²', '250 m² or more']

/**
 * Each year's new homes by floor area, one 100% bar a year, 2018–2024 (CBS 86084), small classes
 * on the left. The column on the right adds up the two below 75 m². Point at a segment for its share.
 */
class SizesChart extends WithData {
  private hover: { row: number; cls: number } | null = null
  private readonly lw = 56
  private readonly rw = 190
  private readonly keyH = 40

  constructor(box: Box) {
    super(box)
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
        if (!on && this.hover) {
          this.hover = null
          this.invalidate()
        }
      },
      move: (x, y) => {
        if (!this.data) return
        const rows = this.data.sizes
        const rh = (this.h - this.keyH) / rows.length
        const row = Math.floor((y - this.keyH) / rh)
        let next = null as { row: number; cls: number } | null
        if (row >= 0 && row < rows.length && x >= this.lw && x <= this.w - this.rw) {
          const bw = this.w - this.lw - this.rw
          let at = this.lw
          for (const [i, c] of rows[row].classes.slice(0, 6).entries()) {
            const w = (c.share / 100) * bw
            if (x >= at && x < at + w) next = { row, cls: i }
            at += w
          }
        }
        if (next?.row !== this.hover?.row || next?.cls !== this.hover?.cls) {
          this.hover = next
          this.invalidate()
        }
      },
    }
  }

  protected paint(ctx: CanvasRenderingContext2D, d: Data) {
    const rows = d.sizes
    const bw = this.w - this.lw - this.rw
    const rh = (this.h - this.keyH) / rows.length
    const barH = Math.min(26, rh * 0.62)

    // the key, along the top
    let kx = this.lw
    SIZE_NAMES.forEach((s, i) => {
      ctx.fillStyle = SIZE_COLORS[i]
      ctx.fillRect(kx, 8, 12, 12)
      label(ctx, s, kx + 18, 19, sans(i < 2 ? 600 : 500, 13), i < 2 ? C.ink : C.ink2)
      ctx.font = sans(600, 13)
      kx += 18 + ctx.measureText(s).width + 22
    })
    label(ctx, 'under 75 m²', this.w, 19, sans(700, 13), ORANGE, 'right')

    rows.forEach((r, ri) => {
      const top = this.keyH + ri * rh + (rh - barH) / 2
      label(ctx, String(r.year), 0, top + barH / 2 + 5, sans(600, 14), C.ink)
      let at = this.lw
      const most = r.classes.slice(0, 6).reduce((a, c, i, all) => (c.share > all[a].share ? i : a), 0)
      r.classes.slice(0, 6).forEach((c, i) => {
        const w = (c.share / 100) * bw
        const on = this.hover?.row === ri && this.hover.cls === i
        ctx.globalAlpha = alpha(this.hover && !on ? 0.55 : 1)
        ctx.fillStyle = SIZE_COLORS[i]
        ctx.fillRect(at, top, w, barH)
        ctx.globalAlpha = alpha(1)
        if (on) {
          ctx.strokeStyle = C.ink
          ctx.lineWidth = 1.5
          ctx.strokeRect(at + 0.75, top + 0.75, w - 1.5, barH - 1.5)
        }
        // the share inside the segment, where it fits; the year's most common size in bold
        if (w > 44) label(ctx, `${Math.round(c.share)}%`, at + w / 2, top + barH / 2 + 5, sans(i === most ? 700 : 500, 13), i === 0 || i >= 4 ? '#fff' : C.ink, 'center')
        at += w
      })
      // the paper between the segments
      ctx.fillStyle = C.paper
      at = this.lw
      for (const c of r.classes.slice(0, 5)) {
        at += (c.share / 100) * bw
        ctx.fillRect(at - 0.6, top, 1.2, barH)
      }
      const small = r.classes[0].share + r.classes[1].share
      label(ctx, `${small.toFixed(0)}%`, this.w, top + barH / 2 + 7, sans(700, 19), ORANGE, 'right')
    })

    // the overtaking, said on the last row
    const lastTop = this.keyH + (rows.length - 1) * rh + (rh - barH) / 2
    const r0 = rows[rows.length - 1]
    const x5075 = this.lw + ((r0.classes[0].share + r0.classes[1].share / 2) / 100) * bw
    label(ctx, '50–75 m² is now the most common size; in 2018 it was 100–150 m²', x5075 - 40, lastTop + barH + 20, sans(500, 13), C.ink2)

    if (this.hover) {
      const r = rows[this.hover.row]
      const c = r.classes[this.hover.cls]
      let at = this.lw
      for (let i = 0; i < this.hover.cls; i++) at += (r.classes[i].share / 100) * bw
      const top = this.keyH + this.hover.row * rh + (rh - barH) / 2
      tooltip(ctx, at + ((c.share / 100) * bw) / 2, top - 70, [
        [`${r.year}, ${SIZE_NAMES[this.hover.cls]}`, sans(700, 15), C.ink],
        [`${c.share.toFixed(1)}% of new homes`, sans(400, 13.5), C.ink2],
      ], this.w, at, -40, this.h)
    }
  }
}

// --- the pipeline, month by month ---------------------------------------------------------------------

type Lens = 'cost' | 'gap'
const DRIVER = { strip: 'Price of building materials, change on a year earlier', scale: 15 }
const minus = (v: number, d = 2) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toFixed(d).replace('-', '−')
const STARTED = '#7c8087'
const ONWAY = '#8fa6c2'
const ONWAY_FILL = 'rgba(95, 128, 170, 0.18)'
const monthName = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`

/**
 * Permits, starts and completions since 2015, as 12-month rolling totals, with two lenses. The cost
 * lens lays heat strips of material prices and of starts under the chart, on the same months, with
 * the figures that are certain beside them (a delay test was tried and dropped: it didn't hold up).
 * The gap lens shades what was permitted and not finished, counts it up, and splits the gap into
 * permits cancelled and homes still on their way.
 */
class PipelineView extends WithData {
  lens: Lens = 'cost'
  private region: string | null = null
  private month: number | null = null

  private readonly G = 70
  private readonly R = 124
  private readonly PT = 176
  private readonly PB = 556
  private readonly PANEL = 640
  /** the cancellation bars end here (gap lens), and the gap lens's panel starts under them */
  private readonly CB = 556 + 62 + 66
  private readonly GP = 556 + 62 + 66 + 46

  constructor(box: Box) {
    super(box)
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
        if (!on) {
          this.region = null
          this.month = null
          this.invalidate()
        }
      },
      move: (x, y) => this.move(x, y),
      click: () => this.press(),
    }
  }

  setLens(lens: Lens) {
    this.lens = lens
    this.month = null
    this.invalidate()
  }

  private get n() {
    return this.data?.monthly.months.length ?? 142
  }
  private get mw() {
    return (this.w - this.G - this.R) / this.n
  }
  private xm(i: number) {
    return this.G + (i + 0.5) * this.mw
  }

  // --- pointer ---------------------------------------------------------------------------------

  private tabs(ctx?: CanvasRenderingContext2D) {
    const c = ctx ?? document.createElement('canvas').getContext('2d')!
    c.font = sans(600, 15)
    const a = c.measureText('Did costs hold building back?').width + 36
    const b = c.measureText(`Where are the ${fmt(GAP_EXACT)}?`).width + 36
    return { cost: { x: 0, w: a }, gap: { x: a + 10, w: b } }
  }

  private move(x: number, y: number) {
    const d = this.data
    if (!d) return
    let region: string | null = null
    let month: number | null = null
    const t = this.tabs()
    if (y >= 0 && y <= 40) {
      if (x >= t.cost.x && x <= t.cost.x + t.cost.w) region = 'tab:cost'
      else if (x >= t.gap.x && x <= t.gap.x + t.gap.w) region = 'tab:gap'
    } else if (y >= this.PT - 10 && y <= this.PB + 24 && x >= this.G && x <= this.w - this.R) {
      region = 'chart'
      month = Math.max(0, Math.min(this.n - 1, Math.floor((x - this.G) / this.mw)))
    } else if (this.lens === 'gap' && y > this.PB + 24 && y <= this.CB + 6 && x >= this.G && x <= this.w - this.R) {
      // the cancellation bars
      region = 'cancel'
      month = Math.max(0, Math.min(this.n - 1, Math.floor((x - this.G) / this.mw)))
    } else if (this.lens === 'gap') {
      const sy = this.GP + 110
      if (y >= sy - 6 && y <= sy + 40 && x >= 0 && x <= this.w - this.R) {
        const g = d.monthly.gap
        const split = (g.cancelled / g.difference) * (this.w - this.R)
        region = x < split ? 'seg:cancelled' : 'seg:onway'
      }
    }
    this.interaction!.cursor = region === 'chart' || region === 'cancel' ? 'crosshair' : region ? 'pointer' : 'default'
    if (region !== this.region || month !== this.month) {
      this.region = region
      this.month = month
      this.invalidate()
    }
  }

  private press() {
    const r = this.region
    if (!r) return
    if (r === 'tab:cost' || r === 'tab:gap') this.setLens(r.slice(4) as Lens)
    this.invalidate()
  }

  // --- drawing ---------------------------------------------------------------------------------

  protected paint(ctx: CanvasRenderingContext2D, d: Data) {
    const M = d.monthly
    this.drawTabs(ctx)
    const title = this.lens === 'cost' ? 'Did costs hold building back?' : `Where are the ${fmt(GAP_EXACT)}?`
    label(ctx, title, 0, 92, sans(800, 30), C.ink)
    label(ctx, 'Homes permitted, started and finished. Each point is the total of the 12 months up to that month.', 0, 120, sans(400, 15), C.ink2)
    key(ctx, [['Permitted', C.ink, 'line'], ['Started', STARTED, 'line'], ['Finished', ORANGE, 'line']], this.w - this.R + 110, 152)
    this.drawChart(ctx, M)
    if (this.lens === 'cost') this.drawCost(ctx, M)
    else this.drawGap(ctx, M)
    if (this.month !== null && this.region === 'cancel') this.drawCancelled(ctx, M, this.month)
    else if (this.month !== null) this.drawPointer(ctx, M, this.month)
  }

  private drawTabs(ctx: CanvasRenderingContext2D) {
    const t = this.tabs(ctx)
    for (const [lens, s] of [['cost', 'Did costs hold building back?'], ['gap', `Where are the ${fmt(GAP_EXACT)}?`]] as const) {
      const r = t[lens]
      const on = this.lens === lens
      const hover = this.region === `tab:${lens}`
      ctx.beginPath()
      ctx.roundRect(r.x, 2, r.w, 36, 18)
      if (on) {
        ctx.fillStyle = C.ink
        ctx.fill()
      } else {
        ctx.strokeStyle = hover ? INK : C.axis
        ctx.lineWidth = 1.2
        ctx.stroke()
      }
      label(ctx, s, r.x + r.w / 2, 25, sans(600, 15), on ? '#fff' : hover ? INK : C.ink2, 'center')
    }
  }

  private drawChart(ctx: CanvasRenderingContext2D, M: Monthly) {
    const y = d3.scaleLinear([0, 125000], [this.PB, this.PT])
    const right = this.w - this.R
    for (const v of [25000, 50000, 75000, 100000, 125000]) {
      ctx.fillStyle = C.grid
      ctx.fillRect(this.G, y(v) - 0.4, right - this.G, 0.8)
      label(ctx, fmt(v), this.G - 10, y(v) + 4.5, sans(400, 12.5), C.ink3, 'right')
    }
    label(ctx, '0', this.G - 10, this.PB + 4.5, sans(400, 12.5), C.ink3, 'right')

    // the 2022 shock, as a band, in the cost lens
    if (this.lens === 'cost') {
      const i0 = M.months.findIndex((m) => m.month === '2022-01')
      const x1 = this.G + i0 * this.mw
      ctx.fillStyle = 'rgba(212, 102, 28, 0.08)'
      ctx.fillRect(x1, this.PT, 12 * this.mw, this.PB - this.PT)
      label(ctx, '2022: costs and rates jump', x1 + 6, this.PT + 16, sans(600, 12.5), ORANGE)
    }

    const R = M.rolling
    // the gap: permitted above finished, shaded
    if (this.lens === 'gap') {
      const lit = this.region === 'seg:onway'
      ctx.fillStyle = lit ? 'rgba(95, 128, 170, 0.34)' : ONWAY_FILL
      for (let i = 1; i < R.length; i++) {
        const a = R[i - 1], b = R[i]
        if (a.permits == null || a.completions == null || b.permits == null || b.completions == null) continue
        ctx.beginPath()
        ctx.moveTo(this.xm(i - 1), y(a.permits))
        ctx.lineTo(this.xm(i), y(b.permits))
        ctx.lineTo(this.xm(i), y(Math.min(b.permits, b.completions)))
        ctx.lineTo(this.xm(i - 1), y(Math.min(a.permits, a.completions)))
        ctx.closePath()
        ctx.fill()
      }
    }

    const series: [keyof Rolling, string, number][] = [
      ['starts', STARTED, 1.8],
      ['completions', ORANGE, 2.4],
      ['permits', C.ink, 2.6],
    ]
    for (const [k, color, lw] of series) {
      ctx.strokeStyle = color
      ctx.lineWidth = lw
      ctx.lineJoin = 'round'
      ctx.beginPath()
      let started = false
      R.forEach((r, i) => {
        const v = r[k] as number | null
        if (v == null) return
        if (started) ctx.lineTo(this.xm(i), y(v))
        else ctx.moveTo(this.xm(i), y(v))
        started = true
      })
      ctx.stroke()
      const lastV = R[R.length - 1][k] as number
      const dy = k === 'permits' ? 0 : k === 'starts' ? 14 : -10
      label(ctx, `${fmt(Math.round(lastV / 1000))}k`, right + 8, y(lastV) + 5 + dy, sans(700, 13.5), color)
    }

    // the target, from 2022
    const ti = M.months.findIndex((m) => m.month === '2022-01')
    ctx.strokeStyle = ORANGE
    ctx.lineWidth = 1.2
    ctx.setLineDash([6, 4])
    ctx.beginPath()
    ctx.moveTo(this.G + ti * this.mw, y(100000))
    ctx.lineTo(right, y(100000))
    ctx.stroke()
    ctx.setLineDash([])

    // June 2026: one month of permits lifts the line; why, in CBS's words (20 November 2026)
    const ji = M.months.findIndex((m) => m.month === '2026-06')
    const jv = R[ji]?.permits
    if (ji >= 0 && jv != null) {
      const [jx, jy] = [this.xm(ji), y(jv)]
      ctx.beginPath()
      ctx.arc(jx, jy, 4.5, 0, Math.PI * 2)
      ctx.fillStyle = C.ink
      ctx.fill()
      const lx = jx - 14
      penPath(ctx, [[jx - 5, jy + 2], [jx - 10, jy + 10], [lx, jy + 14]], 1, C.ink2, 1.1)
      label(ctx, `June 2026: ${fmt(M.months[ji].permits)} permits in one month`, lx - 4, jy + 18, sans(700, 12.5), C.ink, 'right', 4)
      label(ctx, 'Councils registered them early, ahead of new rules', lx - 4, jy + 34, sans(400, 12.5), C.ink2, 'right', 4)
      label(ctx, 'on grid connections from 1 July. CBS: most look valid.', lx - 4, jy + 50, sans(400, 12.5), C.ink2, 'right', 4)
    }

    // years
    ctx.fillStyle = C.ink
    ctx.fillRect(this.G, this.PB, right - this.G, 0.9)
    M.months.forEach((m, i) => {
      if (!m.month.endsWith('-01')) return
      ctx.fillStyle = C.ink3
      ctx.fillRect(this.G + i * this.mw, this.PB, 0.7, 5)
      label(ctx, m.month.slice(0, 4), this.G + (i + 6) * this.mw, this.PB + 20, sans(400, 12.5), C.ink2, 'center')
    })

    // permits cancelled, month by month, under the axis (gap lens): point at a month for its count
    if (this.lens === 'gap') {
      const h = 66
      const top = this.CB - h
      const max = d3.max(M.months, (m) => m.cancelled) ?? 1
      const ceil = Math.ceil(max / 250) * 250
      const lit = this.region === 'seg:cancelled'
      ctx.fillStyle = C.grid
      ctx.fillRect(this.G, top - 0.4, right - this.G, 0.8)
      label(ctx, fmt(ceil), this.G - 10, top + 4.5, sans(400, 12), C.ink3, 'right')
      label(ctx, '0', this.G - 10, this.CB + 4, sans(400, 12), C.ink3, 'right')
      ctx.globalAlpha = alpha(this.region === 'seg:onway' ? 0.35 : 1)
      M.months.forEach((m, i) => {
        const bh = (m.cancelled / ceil) * h
        const on = this.region === 'cancel' && this.month === i
        ctx.fillStyle = on ? INK : lit ? C.ink : '#55585e'
        ctx.fillRect(this.G + i * this.mw + 0.6, this.CB - bh, Math.max(0.8, this.mw - 1.2), bh)
      })
      ctx.globalAlpha = alpha(1)
      ctx.fillStyle = C.ink
      ctx.fillRect(this.G, this.CB, right - this.G, 0.8)
      label(ctx, 'Permits cancelled each month', this.G, top - 8, sans(700, 13), C.ink)
      label(ctx, 'point at a bar', this.G + 196, top - 8, sans(400, 12.5), C.ink3)
    }
  }

  /** The card for one month's cancellations. */
  private drawCancelled(ctx: CanvasRenderingContext2D, M: Monthly, i: number) {
    const m = M.months[i]
    const year = M.months.filter((x) => x.month.slice(0, 4) === m.month.slice(0, 4))
    const total = year.reduce((t, x) => t + x.cancelled, 0)
    const x = this.xm(i)
    tooltip(
      ctx,
      x + 8,
      this.CB - 150,
      [
        [monthName(m.month), sans(700, 15), C.ink],
        [`${fmt(m.cancelled)} permits cancelled`, sans(600, 13.5), C.ink],
        [`against ${fmt(m.permits)} granted that month`, sans(400, 13), C.ink2],
        [`${fmt(total)} cancelled in ${m.month.slice(0, 4)}${year.length < 12 ? ' so far' : ''}`, sans(400, 12.5), C.ink3],
      ],
      this.w - this.R + 100,
      x - 8,
      this.CB - 150,
      this.CB,
    )
  }

  // the cost lens: prices and starts on the same months, and what the figures show for sure
  private drawCost(ctx: CanvasRenderingContext2D, M: Monthly) {
    const D = M.drivers
    const P = this.PANEL
    const right = this.w - this.R
    const years = this.data!.costs
    const yr = (y: number) => years.find((c) => c.year === y)

    label(ctx, 'Material prices against homes started', this.G - 70, P + 21, sans(700, 17), C.ink)
    const strip = 30
    const s1 = P + 76
    const s2 = s1 + 74
    const cell = (v: number, scale: number) => change(v / scale)
    label(ctx, DRIVER.strip, this.G, s1 - 9, sans(700, 14), C.ink)
    label(ctx, 'Homes started, change on a year earlier (three-month totals)', this.G, s2 - 9, sans(700, 14), C.ink)
    D.materials.forEach((v, i) => {
      if (v == null) return
      ctx.fillStyle = cell(v, DRIVER.scale)
      ctx.fillRect(this.G + i * this.mw, s1, this.mw + 0.3, strip)
    })
    D.starts.forEach((v, i) => {
      if (v == null) return
      ctx.fillStyle = cell(v, 40)
      ctx.fillRect(this.G + i * this.mw, s2, this.mw + 0.3, strip)
    })
    label(ctx, 'orange: rose · blue: fell', right + 8, s1 + 20, sans(500, 12), C.ink2)

    // the figures, each from its table
    const m22 = yr(2022)?.materials?.change
    const st22 = yr(2022)?.starts?.count
    const st23 = yr(2023)?.starts
    const p08 = yr(2008)?.permits?.count
    const p13 = yr(2013)?.permits?.count
    const calm = Math.max(...[2009, 2010, 2011, 2012, 2013].map((y) => Math.abs(yr(y)?.materials?.change ?? 0)))
    const rate = (m: string) => D.rateLevel[D.months.indexOf(m)]
    const r0 = rate('2022-01')
    const r1 = rate('2022-12')
    if (m22 == null || st22 == null || !st23 || p08 == null || p13 == null || r0 == null || r1 == null) return
    const pctS = (v: number) => `${v > 0 ? '+' : '−'}${Math.abs(v).toFixed(1).replace('.0', '')}%`
    const notes: [string, string][] = [
      [pctS(m22), 'Building materials cost this much more in 2022 than in 2021.'],
      [pctS(st23.change!), `Homes started in 2023 against 2022: ${fmt(st23.count!)} against ${fmt(st22)}.`],
      [`${r0.toFixed(1)}% → ${r1.toFixed(1)}%`, 'Mortgage rates on new loans doubled over 2022, in the same months. These figures can’t separate the two.'],
      [`${fmt(p08)} → ${fmt(p13)}`, `Homes permitted in 2008 and in 2013. Material prices moved by ${calm.toFixed(1)}% a year at most.`],
    ]
    const ny = s2 + strip + 90
    label(ctx, 'What the figures show', 0, ny - 34, sans(700, 17), C.ink)
    const gap = 28
    const cw = (this.w - 3 * gap) / 4
    notes.forEach(([big, body], i) => {
      const x = i * (cw + gap)
      label(ctx, big, x, ny + 4, sans(800, 30), C.ink)
      wrapLines(ctx, body, serif(400, 15.5), cw).forEach((t, j) => label(ctx, t, x, ny + 34 + j * 22, serif(400, 15.5), C.ink))
    })
    label(ctx, 'Material prices: CBS 80444, input prices for new homes. Homes: CBS 86098 and 37548. Mortgage rates: ECB, new loans to households in the Netherlands.', 0, ny + 150, sans(400, 12), C.ink3)
  }

  // the gap lens: the count, where it went, why starts run low
  private drawGap(ctx: CanvasRenderingContext2D, M: Monthly) {
    const g = M.gap
    const P = this.GP - 10
    const right = this.w - this.R
    // the count, up to the month pointed at
    let upto = M.months.findIndex((m) => m.month === '2025-12')
    if (this.month !== null) upto = this.month
    let sum = 0
    for (let i = 0; i <= upto; i++) sum += M.months[i].permits - M.months[i].completions
    label(ctx, fmt(sum), 0, P + 40, sans(800, 52), C.ink)
    ctx.font = sans(800, 52)
    const nw = ctx.measureText(fmt(sum)).width
    label(ctx, 'more homes permitted than finished,', nw + 18, P + 14, sans(500, 17), C.ink2)
    label(ctx, `January 2015 to ${monthName(M.months[upto].month)}${this.month === null ? '' : ' (point at the chart to count)'}`, nw + 18, P + 38, sans(500, 17), C.ink2)

    // where they are
    const sy = this.GP + 110
    const sw = right
    const split = (g.cancelled / g.difference) * sw
    label(ctx, 'Not lost: where they are', 0, sy - 12, sans(700, 17), C.ink)
    ctx.globalAlpha = alpha(this.region === 'seg:onway' ? 0.4 : 1)
    ctx.fillStyle = C.ink2
    ctx.fillRect(0, sy, split - 1, 34)
    ctx.globalAlpha = alpha(this.region === 'seg:cancelled' ? 0.4 : 1)
    ctx.fillStyle = ONWAY
    ctx.fillRect(split + 1, sy, sw - split - 1, 34)
    ctx.globalAlpha = alpha(1)
    label(ctx, `${fmt(g.cancelled)} cancelled`, 12, sy + 23, sans(700, 15), '#fff')
    label(ctx, `about ${fmt(Math.round(g.remainder / 500) * 500)} still on their way`, split + 12, sy + 23, sans(700, 15), C.ink)

    // the two halves, explained
    const cy = sy + 72
    const colW = (this.w - 60) / 2
    const col = (x: number, head: string, body: string, fine?: string) => {
      label(ctx, head, x, cy, sans(700, 16), C.ink)
      const ls = wrapLines(ctx, body, serif(400, 15.5), colW - 20)
      ls.forEach((s, i) => label(ctx, s, x, cy + 26 + i * 22, serif(400, 15.5), C.ink))
      if (fine) wrapLines(ctx, fine, sans(400, 12), colW - 20).forEach((s, i) => label(ctx, s, x, cy + 34 + ls.length * 22 + i * 16, sans(400, 12), C.ink3))
    }
    col(0, `Cancelled: ${fmt(g.cancelled)}`, 'Permits withdrawn, or taken out of the building register and entered again. CBS counts both as cancelled; the dark bars under the chart show them month by month.')
    col(
      colW + 60,
      `Still on their way: about ${fmt(Math.round(g.remainder / 500) * 500)}`,
      `Building got slower. On average a home now takes ${Math.round(g.lead['2025'].mean)} months from permit to keys, up from ${Math.round(g.lead['2015'].mean)} in 2015. A longer pipe holds more homes at once: about ${fmt(Math.round(g.inPipe['2025'] / 1000) * 1000)} now, against ${fmt(Math.round(g.inPipe['2015'] / 1000) * 1000)} in 2015. That is ${fmt(Math.round(g.inPipe.growth / 1000) * 1000)} more, close to what is left of the gap.`,
      'Our estimate: homes under way = homes finished a year × years in the pipe (CBS 86098, 86260).',
    )

    // starts, read with care
    const ny = cy + 190
    ctx.fillStyle = C.rule
    ctx.fillRect(0, ny - 28, this.w, 1)
    label(ctx, 'Why does “started” run below “finished”?', 0, ny, sans(700, 15), C.ink)
    label(ctx, `For ${fmt(g.noStart)} of the ${fmt(g.completed)} homes finished since 2015, no start was ever registered. Read the starts line for its shape, not its level.`, 0, ny + 24, serif(400, 15.5), C.ink)
  }

  private drawPointer(ctx: CanvasRenderingContext2D, M: Monthly, i: number) {
    const r = M.rolling[i]
    const x = this.xm(i)
    ctx.fillStyle = C.ink3
    ctx.fillRect(x - 0.4, this.PT, 0.8, this.PB - this.PT)
    const lines: [string, string, string][] = [[monthName(r.month), sans(700, 15), C.ink]]
    if (r.permits == null) lines.push(['The first 12-month totals', sans(400, 13.5), C.ink2], ['start in December 2015', sans(400, 13.5), C.ink2])
    else {
      lines.push([`${fmt(r.permits)} permitted`, sans(600, 13.5), C.ink], [`${fmt(r.starts!)} started`, sans(400, 13.5), C.ink2], [`${fmt(r.completions!)} finished`, sans(400, 13.5), ORANGE])
      lines.push(['in the 12 months to this month', sans(400, 12.5), C.ink3])
    }
    if (this.lens === 'gap') lines.push([`${fmt(M.months[i].cancelled)} permits cancelled this month`, sans(400, 12.5), C.ink2])
    tooltip(ctx, x + 6, this.PT + 30, lines, this.w - this.R + 100, x - 6, this.PT, this.PB)
  }
}

/**
 * The film's one mountain, which the Netherlands doesn't have: brought near, a red pen circles it
 * and says so in the magazine's hand; taken away, the ring and the words fade. Only a pointer
 * close to the peak sets it off.
 */
class MountainNote extends El {
  private readonly rx = 104
  private readonly ry = 42
  constructor(private cx: number, private cy: number) {
    // the box: the ring, and the words above and to the right of it
    super({ x: cx - 150, y: cy - 120, w: 560, h: 200 })
    this.set({ p: 0 })
    const near = (x: number, y: number) => Math.hypot((x + this.x - this.cx) / this.rx, (y + this.y - this.cy) / this.ry) < 1.6
    let on = false
    const show = (v: boolean) => {
      if (v === on) return
      on = v
      this.to({ p: v ? 1 : 0 }, v ? 900 : 420, 1)
    }
    this.interaction = {
      cursor: 'default',
      hover: (h) => {
        if (!h) show(false)
      },
      move: (x, y) => show(near(x, y)),
    }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const p = this.v('p')
    if (p <= 0.002) return
    const cx = this.cx - this.x
    const cy = this.cy - this.y
    // a pen goes round once and a little more, not quite closing, starting top right
    const pts: [number, number][] = []
    for (let i = 0; i <= 40; i++) {
      const a = -0.5 + (i / 40) * Math.PI * 2.12
      const w = 1 + 0.05 * Math.sin(i * 0.7)
      pts.push([cx + Math.cos(a) * this.rx * w, cy + Math.sin(a) * this.ry * w * (1 + i / 400)])
    }
    const a0 = ctx.globalAlpha
    ctx.globalAlpha = a0 * Math.min(1, p * 1.6)
    penPath(ctx, pts, Math.min(1, p * 1.25), MOUNTAIN_RED, 2.6)
    // the words come once the ring is mostly drawn
    ctx.globalAlpha = a0 * clamp01((p - 0.45) / 0.45)
    const tx = cx + this.rx * 0.8
    const ty = cy - this.ry - 34
    penPath(ctx, [[cx + this.rx * 0.62, cy - this.ry * 0.78], [tx + 4, ty + 22], [tx + 16, ty + 8]], clamp01((p - 0.4) / 0.4), MOUNTAIN_RED, 1.8)
    label(ctx, 'Mountain in the Netherlands.', tx + 22, ty + 8, hand(34), MOUNTAIN_RED, 'left', 5)
    ctx.globalAlpha = a0
  }
}
const MOUNTAIN_RED = '#d22a1e'
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))

/** Greedy wrap for text drawn inside a chart. */
function wrapLines(ctx: CanvasRenderingContext2D, s: string, font: string, w: number) {
  ctx.font = font
  const out: string[] = []
  let line = ''
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > w) {
      out.push(line)
      line = word
    } else line = next
  }
  if (line) out.push(line)
  return out
}

// --- the 1974 clipping ---------------------------------------------------------------------------------

const FELL = (size: number, italic = false) => `${italic ? 'italic ' : ''}400 ${size}px "IM Fell English"`
const ANTONIO = (size: number) => `600 ${size}px "Antonio"`
const NEWS = '#1d1d1b'
const NEWSPRINT = '#e7e4dc'

/** The broadsheet's size: a little taller than wide, as a newspaper page is. */
export const NEWS_W = 1472
export const NEWS_H = 1840

/** The photographs, with captions that say only what each picture shows. */
const PHOTOS = {
  aerial: { src: import.meta.env.BASE_URL + 'images/newspaper/construction4.jpg', caption: 'From the air: a new district on open land, street by street.' },
  lelystad: { src: import.meta.env.BASE_URL + 'images/newspaper/construction6.jpg', caption: 'Lelystad: on bare sand, a sign and a spade.' },
  woonwijk: { src: import.meta.env.BASE_URL + 'images/newspaper/construction3.jpg', caption: 'A sign for the new “Woonwijk” goes up by a row of new houses.' },
  works: { src: import.meta.env.BASE_URL + 'images/newspaper/construction1.jpg', caption: 'Cranes over a deep cutting in the city.' },
  frame: { src: import.meta.env.BASE_URL + 'images/newspaper/construction2.jpg', caption: 'A concrete frame rises, floor by floor.' },
  flats: { src: import.meta.env.BASE_URL + 'images/newspaper/construction5.jpg', caption: 'New flats along a city street.' },
}
type PhotoKey = keyof typeof PHOTOS

/**
 * A newspaper page from January 1974, which takes the magazine's place when "Why?" is asked:
 * grey newsprint, black ink, archive photographs. It is a reconstruction, and says so in its
 * footer (the magazine says so too, beside it): the paper and its masthead are invented; every
 * number in it is CBS's (82235).
 */
class Clipping extends WithData {
  private grain: { k: number; canvas: HTMLCanvasElement } | null = null
  constructor(box: Box, private photos: Record<PhotoKey, HTMLImageElement>) {
    super(box)
  }

  /** Newsprint: the sheet with fibres and specks, drawn once per scale. */
  private sheet(k: number) {
    if (this.grain?.k === k) return this.grain.canvas
    const c = document.createElement('canvas')
    c.width = Math.ceil(this.w * k)
    c.height = Math.ceil(this.h * k)
    const g = c.getContext('2d')!
    g.scale(k, k)
    g.fillStyle = NEWSPRINT
    g.fillRect(0, 0, this.w, this.h)
    const rnd = d3.randomLcg(7)
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = `rgba(60, 55, 45, ${0.03 + rnd() * 0.05})`
      g.fillRect(rnd() * this.w, rnd() * this.h, 0.6 + rnd() * 1.6, 0.6 + rnd() * 0.8)
    }
    this.grain = { k, canvas: c }
    return c
  }

  protected paint(ctx: CanvasRenderingContext2D, d: Data) {
    const t = ctx.getTransform()
    const k = Math.min(2.5, Math.hypot(t.a, t.b))
    ctx.drawImage(this.sheet(k), 0, 0, this.w, this.h)
    const homes = (y: number) => fmt(d.years.find((b) => b.year === y)?.homes ?? 0)
    const P = 56
    const W = this.w - 2 * P
    const gut = 28

    // the masthead
    label(ctx, 'The Building Year', this.w / 2, 120, FELL(104), NEWS, 'center')
    ctx.fillStyle = NEWS
    ctx.fillRect(P, 146, W, 3)
    ctx.fillRect(P, 152, W, 1)
    label(ctx, 'AMSTERDAM', P, 174, sans(600, 13), NEWS)
    label(ctx, 'SATURDAY 12 JANUARY 1974', this.w / 2, 174, sans(600, 13), NEWS, 'center')
    label(ctx, 'HOUSING · BUILDING · TOWNS', this.w - P, 174, sans(600, 13), NEWS, 'right')
    ctx.fillRect(P, 186, W, 1)

    // the headline and the deck
    label(ctx, `${homes(1973)} NEW HOMES IN ONE YEAR`, P, 288, ANTONIO(92), NEWS)
    label(ctx, 'A record. Never has the country built so fast, and still the waiting lists have not gone.', P, 336, FELL(31, true), NEWS)

    // the lead photo, and the story beside it, then on down the first column
    const lead = { x: P, y: 370, w: 840, h: 500 }
    this.photo(ctx, 'aerial', lead.x, lead.y, lead.w, lead.h)
    const col = (W - 2 * gut) / 3
    const cx = [P, P + col + gut, P + 2 * (col + gut)]
    const rowB = lead.y + lead.h + 64
    const rowC = 1418
    const body = [
      `AMSTERDAM. The Netherlands finished ${homes(1973)} new homes last year, more than in any year before. In 1945, at the end of the war, it completed ${homes(1945)}. Ten years ago, in 1963, it finished ${homes(1963)}.`,
      'Since the war ministers have called the housing shortage public enemy number one, and building it away has been national policy. Much of last year’s building was done with state support: housing-act homes, let by housing associations and municipalities, and premium homes for buyers.',
      'Demand keeps growing. The children of the baby boom that followed the war are in their twenties now and setting up homes of their own, and households keep getting smaller.',
      'New towns take the overflow of the crowded cities. Zoetermeer, a village near The Hague, is turning into a town. Lelystad is rising on the new polder, and on Southern Flevoland, dry land since 1968, plans are being drawn for a new city.',
      'Builders are less cheerful about the year ahead. The oil crisis has made for a hard winter of car-free Sundays and rising prices, and money for building is getting dearer.',
    ]
    // the story runs beside the lead photo, then on at the head of the first column
    const frames = [
      { x: lead.x + lead.w + gut, y: lead.y + 20, w: W - lead.w - gut, bottom: lead.y + lead.h + 10 },
      { x: cx[0], y: rowB, w: col, bottom: rowC - 60 },
    ]
    const font = serif(400, 19)
    const lh = 27
    let f = 0
    let y = frames[0].y
    for (const para of body) {
      let rest = para
      while (rest && f < frames.length) {
        if (y > frames[f].bottom) {
          f++
          if (f >= frames.length) break
          y = frames[f].y
        }
        const fr = frames[f]
        const line = wrapLines(ctx, rest, font, fr.w)[0]
        label(ctx, line, fr.x, y, font, NEWS)
        rest = rest.slice(line.length).trimStart()
        y += lh
      }
      y += 10
    }
    if (f >= frames.length) console.warn('broadsheet: the story runs out of room')

    // column rules
    ctx.fillStyle = NEWS
    for (const x of [cx[1] - gut / 2, cx[2] - gut / 2]) ctx.fillRect(x - 0.4, rowB - 24, 0.8, rowC - 40 - (rowB - 24))
    ctx.fillRect(lead.x + lead.w + gut / 2 - 0.4, lead.y, 0.8, lead.h + 30)

    // the first column: the figures, under the end of the story
    let fy = (f === 0 ? rowB : y) + 30
    label(ctx, 'HOMES FINISHED', cx[0], fy, ANTONIO(30), NEWS)
    ctx.fillStyle = NEWS
    ctx.fillRect(cx[0], fy + 10, col, 2)
    fy += 40
    for (const yr of [1945, 1950, 1955, 1963, 1968, 1972, 1973]) {
      label(ctx, String(yr), cx[0], fy, serif(yr === 1973 ? 600 : 400, 19), NEWS)
      label(ctx, homes(yr), cx[0] + col, fy, serif(yr === 1973 ? 600 : 400, 19), NEWS, 'right')
      ctx.fillStyle = 'rgba(29, 29, 27, 0.35)'
      ctx.fillRect(cx[0], fy + 9, col, 0.6)
      fy += 28
    }
    label(ctx, 'Central Bureau of Statistics', cx[0], fy + 8, FELL(15, true), NEWS)

    // the middle column: Lelystad, tall; the right: the sign going up, and the shortage set large
    this.photo(ctx, 'lelystad', cx[1], rowB - 8, col, 400)
    this.photo(ctx, 'woonwijk', cx[2], rowB - 8, col, 272)
    const qy = rowB - 8 + 272 + 74
    ctx.fillStyle = NEWS
    ctx.fillRect(cx[2], qy, col, 2)
    wrapLines(ctx, 'Public enemy number one: the housing shortage', FELL(38, true), col).forEach((s, i) => label(ctx, s, cx[2], qy + 46 + i * 42, FELL(38, true), NEWS))

    // along the foot, three more pictures of the building
    ctx.fillStyle = NEWS
    ctx.fillRect(P, rowC - 30, W, 2)
    label(ctx, 'THE COUNTRY AT WORK', P, rowC + 2, ANTONIO(26), NEWS)
    const ph = 292
    this.photo(ctx, 'works', cx[0], rowC + 22, col, ph)
    this.photo(ctx, 'frame', cx[1], rowC + 22, col, ph)
    this.photo(ctx, 'flats', cx[2], rowC + 22, col, ph)

    // the footer: what this is
    ctx.fillStyle = NEWS
    ctx.fillRect(P, this.h - 44, W, 1)
    label(ctx, 'A reconstruction made for The Housing Issue, 2026: not a real newspaper. The figures are CBS’s (82235).', P, this.h - 22, sans(500, 12.5), NEWS)
  }

  /** A photograph, cropped to fill its frame, with its caption under it. */
  private photo(ctx: CanvasRenderingContext2D, key: PhotoKey, x: number, y: number, w: number, h: number) {
    const img = this.photos[key]
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight)
    const sw = w / s
    const sh = h / s
    ctx.save()
    // newsprint takes ink darker and flatter than a print
    ctx.filter = 'grayscale(1) contrast(1.08) brightness(0.96)'
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h)
    ctx.restore()
    ctx.fillStyle = 'rgba(231, 228, 220, 0.12)'
    ctx.fillRect(x, y, w, h)
    ctx.strokeStyle = NEWS
    ctx.lineWidth = 1
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
    wrapLines(ctx, PHOTOS[key].caption, FELL(16, true), w).forEach((s, i) => label(ctx, s, x, y + h + 20 + i * 19, FELL(16, true), NEWS))
  }
}

/**
 * The broadsheet, ready to draw: its photographs and the data are loaded first. Returns a drawer
 * for a canvas at a given scale, and the figures the magazine's note beside it quotes.
 */
export async function broadsheet() {
  const img = (src: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = reject
      i.src = src
    })
  const keys = Object.keys(PHOTOS) as PhotoKey[]
  const [d, ...images] = await Promise.all([load(), ...keys.map((k) => img(PHOTOS[k].src))])
  const photos = Object.fromEntries(keys.map((k, i) => [k, images[i]])) as Record<PhotoKey, HTMLImageElement>
  const el = new Clipping({ x: 0, y: 0, w: NEWS_W, h: NEWS_H }, photos)
  const homes = (y: number) => fmt(d.years.find((b) => b.year === y)?.homes ?? 0)
  return {
    draw(ctx: CanvasRenderingContext2D, scale: number) {
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.clearRect(0, 0, NEWS_W, NEWS_H)
      el.render(ctx)
    },
    after: `1974: ${homes(1974)}\n1980: ${homes(1980)}\n1990: ${homes(1990)}`,
  }
}

// --- the spread -------------------------------------------------------------------------------------

const ALT =
  'Construction of the Netherlands. Text on a century of Dutch house building, beside three heatmap strips, a cell a year since 1997: the price of building materials, homes permitted and homes started. 119,922 more homes were permitted than finished since 2015. Along the foot, a loop from The House That Jack Built. On the right, new homes completed each year since 1926: a peak of 157,460 in 1973, about 69,000 now, against a target of 100,000; and below it, new homes by floor area since 2018, with homes under 75 m² rising from a quarter to 44%. Handwritten questions open more: why the 1973 peak (a reconstructed 1974 newspaper), whether costs held building back, and where those homes are.'

type View = 'bars' | 'pipe'

export function constructionSpread(): [PageCanvas, PageCanvas] {
  const L = new PageCanvas(5, { alt: ALT, text: 'Construction of the Netherlands.' })
  const R = new PageCanvas(6, { alt: ALT, text: 'A century of building. New homes completed each year since 1926.' })
  const stageR: Stage<View> = stage<View>('bars')
  escapeTo(stageR, 'bars')
  const pipeline = new PipelineView({ x: M, y: 150, w: W, h: PAGE_H - 150 - M - 30 })
  const openPipe = (lens: Lens) => {
    pipeline.setLens(lens)
    stageR.go('pipe')
  }

  // the chapter's label, as on visual 1, then the title on one line, close under it: Syne at
  // the full measure is about 53 px, its capitals about 34 tall
  L.add(new ChapterLabel({ x: M, y: 112, w: 600, h: 30 }))
  const titleTop = 152
  L.add(new Title({ x: M, y: titleTop, w: W, h: 40 }, 'Construction of the Netherlands'))

  // the film along the foot: its frame, 1664 by 696, across the page's full width
  const fh = Math.round((PAGE_W * 696) / 1664)
  const filmTop = PAGE_H - fh

  // two columns of text on the left, as on visual 1
  const top = titleTop + 108
  const colW = 330
  const gap = 32
  const paras = [
    'In 1945 the Netherlands finished 389 new homes. Ten years later it was finishing 60,000 a year, and in 1973 more than 157,000, a record that still stands. From 1964 to 1990 the country built 100,000 homes or more in all but one year.',
    'It could, because the state paid. After the war the housing shortage was called “public enemy number one”, and governments answered it with subsidies, building programmes and whole new towns: Zoetermeer, Lelystad, Almere. As the baby boomers left home, households grew smaller, so every year needed more homes than the last.',
    'From the 1990s the state stepped back. Building was left to developers, and to housing associations that now had to pay their own way, and output slid. After the financial crisis of 2008 it fell to 45,170 homes in 2014, the fewest since 1949.',
    'Today the country builds about 69,000 homes a year, against a target of 100,000. Permits are not what holds it back: they are at a record, yet since 2015 about 120,000 more homes were permitted than finished.',
    'The homes that do get finished are smaller: in 2024, 44 in every 100 had less than 75 m² of floor space, against a quarter in 2018. That suits the households that grow fastest, people living alone: about seven in ten of the extra households expected by 2050.',
    'Costs matter less than they seem. After the 2008 crash, building costs barely moved and mortgage rates fell, yet permits dropped by more than two-thirds, from 87,000 homes in 2008 to 27,000 in 2013. House prices fell five years in a row, and buyers held back.',
    'In 2022 costs and credit struck together. Building materials cost 15 percent more than a year before, and mortgage rates doubled, from 1.7 to 3.4 percent. The blow fell on new projects: starts dropped by a fifth in 2023. Wages, nearly half the cost of a home, have since risen 6 to 7 percent a year, so costs never came back down. Since 1996 the cost of building a home has roughly doubled; house prices rose 4.6 times.',
  ]
  // balance the two columns: set the text once in one long column, then split it at half height
  const style = { font: serif(400, 16), lineHeight: 23, color: C.ink, paraGap: 9 }
  const probe = new RichText(M, top, colW, paras, { ...style, columns: { count: 1, gap, height: 1e5 } })
  const half = Math.ceil((probe.lines[probe.lines.length - 1].y + style.lineHeight) / 2 / style.lineHeight) * style.lineHeight + style.paraGap
  const rt = new RichText(M, top, colW, paras, { ...style, columns: { count: 2, gap, height: half } })
  L.add(rt)
  if (rt.overflow) console.warn('constructionSpread: the text runs past its columns')
  const textEnd = top + Math.max(...rt.lines.map((l) => l.y)) + style.lineHeight
  if (textEnd > filmTop - 30) console.warn('constructionSpread: the text runs into the film')

  // the heatmaps in the right corner, beside the text
  const hx = M + 2 * colW + gap + 80
  const hw = PAGE_W - M - hx
  let hy = txt(L, hx, top - 4, hw, 'Costs and the pipeline', sans(700, 18), 23)
  hy = txt(L, hx, hy + 3, hw, 'Year by year since 1997: the price of building materials, and how many homes were permitted and started. Point at a year in any strip.', sans(400, 14), 19, C.ink2)
  const strips = new Strips({ x: hx, y: hy + 16, w: hw, h: 316 })
  L.add(strips)
  // "Influence?" beside the materials strip's name
  const mctx = document.createElement('canvas').getContext('2d')!
  mctx.font = sans(700, 14)
  L.add(new Door(hx + mctx.measureText('Material prices').width + 12, strips.y + 17, 'Influence?', () => openPipe('cost'), { id: 'v2-influence', size: 25, delay: 0.5 }))

  // the pipeline gap, set large, with its door
  const gy = strips.y + 316 + 4
  // the exact count, not a round one
  const big = fmt(GAP_EXACT)
  mctx.font = sans(800, 54)
  const bigW = mctx.measureText(big).width
  txt(L, hx, gy, bigW + 10, big, sans(800, 54), 56)
  txt(L, hx + bigW + 20, gy + 6, hw - bigW - 20, 'more homes permitted than finished since 2015 (CBS 86098)', sans(500, 15), 19, C.ink2)
  L.add(new Door(hx + bigW + 20, gy + 72, 'Where are they?', () => openPipe('gap'), { id: 'v2-gap', size: 27, delay: 1 }))

  L.add(new FilmLoop({ x: 0, y: filmTop, w: PAGE_W, h: fh }, import.meta.env.BASE_URL + 'video/jack-wall.mp4', 1))
  // the snowy peak at the top of the film, at (650, 224) in the clip's 1664 × 696 picture
  const k = PAGE_W / 1664
  L.add(new MountainNote(675 * k, filmTop + 238 * k))
  txt(L, PAGE_W - M - 400, filmTop - 30, 400, 'Lars von Trier, The House That Jack Built, 2018', serif(400, 12.5, true), 16, C.ink3, 'right')

  // --- the right page: the stage ---
  const home = R.elements.length
  let ry = txt(R, M, 112, W, 'A century of building', sans(700, 20), 25)
  ry = txt(R, M, ry + 4, W, 'New homes completed in the Netherlands each year, 1926–2025. Point at a year, or at an era below the axis.', sans(400, 15), 20, C.ink2)
  const chart = new CenturyBars({ x: M, y: ry + 20, w: W, h: 600 })
  R.add(chart)
  const why = new Door(M + 900, chart.y + 106, 'Why?', () => openNewspaper(), { id: 'v2-why', size: 32, delay: 0 })
  chart.onPlace = (x, b) => why.place(x, b)
  R.add(why)

  // the four phases, under the chart, each pointing back at its bars
  const notes: [number, string][] = [
    [2, 'The war left the country short of homes, and a baby boom followed. Most new homes were built with state money.'],
    [3, 'Smaller households and generous subsidies kept building above 100,000 a year. New towns took the overflow of the cities.'],
    [4, 'Subsidies shrank, and housing associations were made to stand on their own. After the 2008 crash, building fell to its lowest since the 1940s.'],
    [5, 'Building recovered to about 70,000 a year, short of the target of 100,000 set in 2022. Permits run ahead of what gets finished.'],
  ]
  const ny = chart.y + chart.h + 26
  const nGap = 40
  const nw = (W - 3 * nGap) / 4
  let notesEnd = ny
  notes.forEach(([era, s], i) => {
    const e = ERAS[era]
    const nx = M + i * (nw + nGap)
    let yy = txt(R, nx, ny, nw, `${e.from}–${e.to}`, sans(600, 13), 17, C.ink3)
    yy = txt(R, nx, yy + 2, nw, e.phase!, sans(700, 17), 22)
    yy = txt(R, nx, yy + 4, nw, s, serif(400, 15), 21)
    R.add(new EraNote({ x: nx - 8, y: ny - 8, w: nw + 16, h: yy - ny + 16 }, chart, era))
    notesEnd = Math.max(notesEnd, yy)
  })

  // new homes are getting smaller
  let sy = txt(R, M, notesEnd + 40, W, 'New homes are getting smaller', sans(700, 20), 25)
  sy = txt(R, M, sy + 4, W, 'New homes by floor area, share of each year’s total, 2018–2024 (CBS 86084). Point at a segment.', sans(400, 15), 20, C.ink2)
  const sizesH = PAGE_H - M - 50 - (sy + 14)
  R.add(new SizesChart({ x: M, y: sy + 14, w: W, h: sizesH }))
  if (sizesH < 230) console.warn('constructionSpread: the sizes chart is squeezed', sizesH)
  stageR.bind(R.elements.slice(home), ['bars'])

  // the pipeline view
  const pipeAt = R.elements.length
  R.add(new BackLink({ x: M - 8, y: 92, w: 300, h: 40 }, 'Back to the century', () => stageR.go('bars')))
  R.add(pipeline)
  stageR.bind(R.elements.slice(pipeAt), ['pipe'], 14)

  txt(R, M, PAGE_H - M - 14, W, 'Sources: CBS (82235, new homes; 80444, input prices for new homes; 37548, 83668 and 86098, permits, starts, completions and cancellations; 86260, lead times; 86084, floor area; 85773, house prices); ECB (MIR, mortgage rates, the Netherlands); Nationale Woonagenda 2022–2030. June 2026 permits: CBS, 20 November 2026; ACM grid-priority rules.', sans(400, 11), 14, C.ink3)
  return [L, R]
}
