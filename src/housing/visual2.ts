import * as d3 from 'd3'
import { El, Text, type Box } from '../page/elements'
import { PageCanvas, PAGE_H, PAGE_W } from '../page/PageCanvas'
import { RichText, textHeight } from './canvas/text'
import { C, sans, serif } from './canvas/theme'
import { FilmLoop } from './film'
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
interface Data {
  years: { year: number; homes: number }[]
  costs: CostYear[]
}

let loading: Promise<Data> | null = null
const load = () =>
  (loading ??= Promise.all([fetch('/data/building.json').then((r) => r.json()), fetch('/data/v2.json').then((r) => r.json())]).then(([b, v2]) => ({
    years: (b.series as Year[]).filter((d) => d.newBuild != null).map((d) => ({ year: d.year, homes: d.newBuild! })),
    costs: v2.years.years as CostYear[],
  })))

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
  { key: 'materials', name: 'Materials', scale: 15, mark: 'max' },
  { key: 'wages', name: 'Wages, nearly half the cost', scale: 15, mark: 'max' },
  { key: 'permits', name: 'Homes permitted', scale: 40, mark: 'min', counts: 'homes permitted' },
  { key: 'starts', name: 'Homes started', scale: 40, mark: 'min', before: 'counted only since 2015', counts: 'homes started' },
]

/** Two stretches the text talks about, bracketed under the axis. */
const EPISODES = [
  { name: 'After the 2008 crash', from: 2009, to: 2014 },
  { name: '2022 shock', from: 2022, to: 2023 },
]

/**
 * Thirty years, a cell a year, four heatmap strips on one axis: materials and wages (CBS 80444),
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
    else lines.push([s.key === 'materials' ? 'Building materials' : 'Construction wages', sans(400, 13.5), C.ink2])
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
  { name: 'War', from: 1940, to: 1945 },
  { name: 'Rebuilding', from: 1946, to: 1963, phase: 'After the war' },
  { name: 'The peak', from: 1964, to: 1990, phase: 'The 100,000 years' },
  { name: 'The slowdown', from: 1991, to: 2014, phase: 'The state steps back' },
  { name: 'Short of the target', from: 2015, to: 2025, phase: 'Stuck in the pipeline' },
]
const TARGET = { homes: 100000, from: 2022 }

/**
 * New homes completed each year, 1926–2025. Years of 100,000 or more in a darker grey; the years
 * since the 100,000 target in orange, under its line. Pointing at a bar gives its year; pointing
 * at an era below the axis, or at its note under the chart, lights its bars and totals them.
 */
class CenturyBars extends WithData {
  private hoverYear: number | null = null
  private hoverEra: number | null = null
  /** the era a note under the chart points at */
  noteEra: number | null = null
  private readonly gutter = 64
  private readonly top = 44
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
        else if (x >= this.gutter) year = Math.max(this.first, Math.min(this.last, yr))
        if (era === -1) era = null
        if (year !== this.hoverYear || era !== this.hoverEra) {
          this.hoverYear = year
          this.hoverEra = era
          this.invalidate()
        }
      },
    }
  }

  private first = 1926
  private last = 2025
  private x0 = d3.scaleLinear([1926, 2026], [64, 1])

  protected ready(d: Data) {
    this.first = d.years[0].year
    this.last = d.years[d.years.length - 1].year
    this.x0 = d3.scaleLinear([this.first, this.last + 1], [this.gutter, this.w])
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
      ctx.globalAlpha = lit(b.year) ? 1 : 0.3
      ctx.fillStyle = b.year === this.hoverYear ? C.ink : target ? ORANGE : b.homes >= 100000 ? BAR_STRONG : BAR
      // at least a sliver, so the war's handful of homes still reads as a year
      const top = Math.min(y(b.homes), base - 1.2)
      ctx.fillRect(bx, top, bw, base - top)
    }
    ctx.globalAlpha = 1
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
    label(ctx, 'war', x(1943) + pitch / 2, y(14000), serif(400, 16, true), C.ink2, 'center', 4)
    const last = d.years[d.years.length - 1]
    // above the tallest of the target years, so it never sits on a bar
    const highest = d3.max(d.years.filter((b) => b.year >= TARGET.from), (b) => b.homes) ?? last.homes
    label(ctx, `${last.year}: ${fmt(last.homes)}`, x(last.year) + pitch, y(highest) - 10, sans(600, 14), ORANGE, 'right', 5)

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
      const name = e.name === 'War' || x2 - x1 > 120 ? e.name : ''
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
      tooltip(ctx, bx, Math.min(y(b.homes), base - 60), lines, this.w, bx - bw, 0, base)
    } else if (era !== null) {
      const e = ERAS[era]
      const inEra = d.years.filter((b) => b.year >= e.from && b.year <= e.to)
      const sum = d3.sum(inEra, (b) => b.homes)
      const ex = x(e.to + 1)
      tooltip(ctx, ex, this.top + 40, [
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

// --- the spread -------------------------------------------------------------------------------------

const ALT =
  'Construction of the Netherlands. Text on a century of Dutch house building, beside four heatmap strips, a cell a year since 1997: materials, wages, homes permitted and homes started. After 2008 permits collapsed while costs stayed flat; in 2022 materials jumped and starts fell a year later. Along the foot, a loop from The House That Jack Built. On the right, new homes completed each year since 1926: a peak of 157,460 in 1973, about 69,000 now, against a target of 100,000.'

export function constructionSpread(): [PageCanvas, PageCanvas] {
  const L = new PageCanvas(5, { alt: ALT, text: 'Construction of the Netherlands.' })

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
    'Today the country builds about 69,000 homes a year, against a government target of 100,000. Permits are not what holds it back: since 2015 about 120,000 more homes were permitted than finished, and a home now takes about 23 months from permit to keys, up from 16 in 2015.',
    'Costs matter less than they seem. After the 2008 crash, building costs barely moved and mortgage rates fell, yet permits dropped by more than two-thirds, from 87,000 homes in 2008 to 27,000 in 2013. House prices fell five years in a row, and buyers held back.',
    'In 2022 costs and credit struck together. Materials cost 15 percent more than a year before, and mortgage rates doubled, from 1.7 to 3.4 percent. The homes finished that year had been started earlier; the blow fell on new projects, and starts dropped by a fifth in 2023. Materials have since calmed, but wages, nearly half the cost of a home, rose 6 to 7 percent a year, so costs never came back down. Since 1996 the cost of building a home has roughly doubled; house prices rose 4.6 times.',
  ]
  // balance the two columns: set the text once in one long column, then split it at half height
  const style = { font: serif(400, 16), lineHeight: 23, color: C.ink, paraGap: 9 }
  const probe = new RichText(M, top, colW, paras, { ...style, columns: { count: 1, gap, height: 1e5 } })
  const half = Math.ceil((probe.lines[probe.lines.length - 1].y + style.lineHeight) / 2 / style.lineHeight) * style.lineHeight + style.paraGap
  const rt = new RichText(M, top, colW, paras, { ...style, columns: { count: 2, gap, height: half } })
  L.add(rt)
  if (rt.overflow) console.warn('constructionSpread: the text runs past its columns')
  if (top + half > filmTop - 40) console.warn('constructionSpread: the text runs into the film')

  // the heatmaps in the right corner, beside the text
  const hx = M + 2 * colW + gap + 80
  const hw = PAGE_W - M - hx
  let hy = txt(L, hx, top - 4, hw, 'Costs and the pipeline', sans(700, 18), 23)
  hy = txt(L, hx, hy + 3, hw, 'Year by year since 1997: what building a home cost, and how many homes were permitted and started. Point at a year in any strip.', sans(400, 14), 19, C.ink2)
  L.add(new Strips({ x: hx, y: hy + 16, w: hw, h: 380 }))

  L.add(new FilmLoop({ x: 0, y: filmTop, w: PAGE_W, h: fh }, '/video/jack-wall.mp4', 1))
  txt(L, PAGE_W - M - 400, filmTop - 30, 400, 'Lars von Trier, The House That Jack Built, 2018', serif(400, 12.5, true), 16, C.ink3, 'right')

  // the right page: a century of building
  const R = new PageCanvas(6, { alt: ALT, text: 'A century of building. New homes completed each year since 1926.' })
  let ry = txt(R, M, 112, W, 'A century of building', sans(700, 20), 25)
  ry = txt(R, M, ry + 4, W, 'New homes completed in the Netherlands each year, 1926–2025. Point at a year, or at an era below the axis.', sans(400, 15), 20, C.ink2)
  const chart = new CenturyBars({ x: M, y: ry + 20, w: W, h: 900 })
  R.add(chart)

  // the four phases, under the chart, each pointing back at its bars
  const notes: [number, string][] = [
    [2, 'The war left the country short of homes, and a baby boom followed. Most new homes were built with state money.'],
    [3, 'Smaller households and generous subsidies kept building above 100,000 a year. New towns took the overflow of the cities.'],
    [4, 'Subsidies shrank, and housing associations were made to stand on their own. After the 2008 crash, building fell to its lowest since the 1940s.'],
    [5, 'Building recovered to about 70,000 a year, short of the target of 100,000 set in 2022. Permits run ahead of what gets finished.'],
  ]
  const ny = chart.y + chart.h + 34
  const nGap = 40
  const nw = (W - 3 * nGap) / 4
  notes.forEach(([era, s], i) => {
    const e = ERAS[era]
    const nx = M + i * (nw + nGap)
    let yy = txt(R, nx, ny, nw, `${e.from}–${e.to}`, sans(600, 13), 17, C.ink3)
    yy = txt(R, nx, yy + 2, nw, e.phase!, sans(700, 18), 23)
    yy = txt(R, nx, yy + 6, nw, s, serif(400, 16), 23)
    R.add(new EraNote({ x: nx - 8, y: ny - 8, w: nw + 16, h: yy - ny + 16 }, chart, era))
  })
  txt(R, M, PAGE_H - M - 14, W, 'Sources: CBS (82235, new homes; 80444, input prices for new homes; 37548, 83668 and 86098, permits, starts and completions; 86260, lead times; 85773, house prices); ECB (MIR, mortgage rates, the Netherlands); Nationale Woonagenda 2022–2030.', sans(400, 11), 14, C.ink3)
  return [L, R]
}
