import * as d3 from 'd3'
import { El, type Box, type GazeHit } from '../../page/elements'
import { affordability, cities, completions, ladder, provinceCompletions, provinces, RATIO_BINS, TARGET, TARGET_FROM, tenureSeries } from '../data'
import { focus } from './focus'
import { fadeAt, Map3D, type Fade, type MapView } from './map3d'
import { C, sans, serif } from './theme'

/**
 * Charts drawn straight onto the page canvas, in page units (the page re-renders at whatever
 * resolution the zoom needs). Type is small, as in print; the plots are large.
 *
 * `a(tags, only?)` is the alpha a mark draws at: 1 normally; while a phrase is hovered, 1 for
 * marks sharing its keys and faded for the rest. `only` marks stay hidden until lit.
 */
type Alpha = (tags: string, only?: boolean) => number
/**
 * Which part of a chart is at a local point, as its keys ('' / null for none). `slack` is the
 * eye tracker's margin in page units: targets reach that far past their marks.
 */
export type Gaze = (lx: number, ly: number, w: number, h: number, slack: number) => string | null
export type Paint = ((ctx: CanvasRenderingContext2D, a: Alpha, w: number, h: number) => void) & { gaze?: Gaze }

export class Chart extends El {
  private keys: string[] | null = null
  private readonly tags = new Set<string>()

  constructor(box: Box, private paint: Paint, tags?: string) {
    super(box)
    if (tags) tags.split(/\s+/).forEach((t) => t && this.tags.add(t))
    else {
      // dry run to learn which keys this chart answers to
      const probe = document.createElement('canvas').getContext('2d')!
      this.paint(probe, (t) => (t.split(/\s+/).forEach((k) => k && this.tags.add(k)), 1), this.w, this.h)
    }
    focus.on((keys) => {
      if (keys?.some((k) => this.tags.has(k))) {
        // switching straight from one lit part to another leaves `f` at 1: redraw anyway
        if (this.keys?.join() !== keys.join()) this.invalidate()
        this.keys = keys
        this.to({ f: 1 }, 200, 1)
      } else this.to({ f: 0 }, 200, 1)
    })
  }

  gaze(px: number, py: number, slack: number): GazeHit | null {
    const g = this.paint.gaze
    const pad = slack * 0.5
    if (!g || px < this.x - pad || px > this.x + this.w + pad || py < this.y - pad || py > this.y + this.h + pad) return null
    const keys = g(px - this.x, py - this.y, this.w, this.h, slack)
    return keys ? { id: keys, keys: keys.split(/\s+/), dist: 0 } : null
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const f = this.v('f')
    const keys = this.keys
    const a: Alpha = (tags, only = false) => {
      const lit = !!keys && f > 0.001 && tags.split(/\s+/).some((t) => keys.includes(t))
      if (only) return lit ? f : 0
      return lit ? 1 : 1 - 0.84 * f
    }
    this.paint(ctx, a, this.w, this.h)
    ctx.globalAlpha = 1
  }
}

// --- helpers ------------------------------------------------------------------------------

type Ctx = CanvasRenderingContext2D & { letterSpacing: string }

export function text(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'left',
  halo = false,
  tracking = 0,
) {
  ctx.font = font
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ;(ctx as Ctx).letterSpacing = `${tracking}px`
  if (halo) {
    ctx.lineJoin = 'round'
    ctx.strokeStyle = C.paper
    ctx.lineWidth = 3.5
    ctx.strokeText(s, x, y)
  }
  ctx.fillStyle = color
  ctx.fillText(s, x, y)
  ;(ctx as Ctx).letterSpacing = '0px'
}

const hline = (ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, color: string, weight = 0.75) => {
  ctx.fillStyle = color
  ctx.fillRect(x1, y - weight / 2, x2 - x1, weight)
}

/** A data dot ringed in paper, so it reads where it crosses a line. */
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) {
  ctx.beginPath()
  ctx.arc(x, y, r + 1.6, 0, Math.PI * 2)
  ctx.fillStyle = C.paper
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
}

const tick = (ctx: CanvasRenderingContext2D, s: string, x: number, y: number, align: CanvasTextAlign = 'left') =>
  text(ctx, s, x, y, sans(400, 9.5), C.ink3, align)

/** Annotation: dot on the data, leader, bold lead and lighter lines, set in small sans. */
function note(ctx: CanvasRenderingContext2D, alpha: number, at: [number, number], to: [number, number], lines: string[], align: CanvasTextAlign = 'left') {
  ctx.globalAlpha = alpha
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 0.7
  ctx.beginPath()
  ctx.moveTo(at[0], at[1])
  ctx.lineTo(to[0], to[1])
  ctx.stroke()
  dot(ctx, at[0], at[1], 2.4, C.ink)
  const x = to[0] + (align === 'left' ? 4 : align === 'right' ? -4 : 0)
  const up = to[1] < at[1]
  const y0 = up ? to[1] - (lines.length - 1) * 13 - 2 : to[1] + 11
  lines.forEach((l, i) => text(ctx, l, x, y0 + i * 13, i === 0 ? sans(700, 10.5) : sans(400, 10.5), i === 0 ? C.ink : C.ink2, align, true))
  ctx.globalAlpha = 1
}

const rampColor = (ratio: number) => C.ramp[d3.bisectRight(RATIO_BINS, ratio)]

/** Which panel of a cols × rows grid a point falls in (gaps split between neighbours). */
function panelAt(lx: number, ly: number, w: number, h: number, cols: number, rows: number, gx: number, gy: number) {
  const pw = (w - gx * (cols - 1)) / cols
  const ph = (h - gy * (rows - 1)) / rows
  const c = Math.floor((lx + gx / 2) / (pw + gx))
  const r = Math.floor((ly + gy / 2) / (ph + gy))
  return c < 0 || c >= cols || r < 0 || r >= rows ? -1 : r * cols + c
}

/** A saturated version of a series colour, for the part the eyes are on. */
const SAT: Record<string, string> = { [C.price]: '#d8371a', [C.income]: '#1b5ea8', [C.private]: '#0c9f69' }

// --- 1. prices vs incomes ----------------------------------------------------------------

export const paintAffordability: Paint = (ctx, a, w, h) => {
  const m = { t: 18, r: 64, b: 22, l: 24 }
  const x = d3.scaleLinear([1995, 2025], [m.l, w - m.r])
  const y = d3.scaleLinear([80, 500], [h - m.b, m.t])
  const data = affordability
  const at = (yr: number) => data.find((d) => d.year === yr)!

  for (const v of [100, 200, 300, 400, 500]) {
    hline(ctx, m.l, w - m.r, y(v), v === 100 ? C.axis : C.grid, v === 100 ? 1 : 0.75)
    tick(ctx, v === 500 ? '500 index' : String(v), 0, y(v) + 3)
  }
  for (let yr = 1995; yr <= 2025; yr += 5) tick(ctx, String(yr), x(yr), h - 6, 'center')

  ctx.globalAlpha = a('crisis', true)
  ctx.fillStyle = C.band
  ctx.fillRect(x(2008), m.t, x(2013) - x(2008), h - m.b - m.t)

  ctx.globalAlpha = a('gap')
  ctx.beginPath()
  d3.area<(typeof data)[number]>().x((d) => x(d.year)).y0((d) => y(d.income)).y1((d) => y(d.price)).curve(d3.curveMonotoneX).context(ctx)(data)
  ctx.fillStyle = C.gap
  ctx.fill()

  const line = (pick: (d: (typeof data)[number]) => number, rows = data) => {
    ctx.beginPath()
    d3.line<(typeof data)[number]>().x((d) => x(d.year)).y((d) => y(pick(d))).curve(d3.curveMonotoneX).context(ctx)(rows)
  }
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.lineWidth = 2.6
  ctx.globalAlpha = a('incomes gap')
  line((d) => d.income)
  ctx.strokeStyle = C.income
  ctx.stroke()
  ctx.globalAlpha = a('prices gap crisis peak')
  line((d) => d.price)
  ctx.strokeStyle = C.price
  ctx.stroke()
  ctx.globalAlpha = a('crisis', true)
  line((d) => d.price, data.filter((d) => d.year >= 2008 && d.year <= 2013))
  ctx.lineWidth = 6
  ctx.stroke()

  const p08 = at(2008)
  const p13 = at(2013)
  const p22 = at(2022)
  note(ctx, a('crisis'), [x(2008), y(p08.price)], [x(2004.2), y(p08.price) - 70], ['2008: the crash', 'Prices fall for five', 'straight years'], 'right')
  note(ctx, a('crisis'), [x(2013), y(p13.price)], [x(2013), y(p13.price) + 46], ['2013: the bottom', 'Then mortgage rates', 'head to zero'], 'center')
  note(ctx, a('peak'), [x(2022), y(p22.price)], [x(2017.2), y(p22.price) - 30], ['2022: the peak', 'Bidding wars and', 'cheap money'], 'right')
  note(ctx, a('gap'), [x(2018), (y(at(2018).price) + y(at(2018).income)) / 2], [x(2019.6), y(130)], ['The gap', 'What a typical income', 'can no longer reach'], 'left')

  const last = data[data.length - 1]
  for (const e of [
    { tags: 'prices gap', v: last.price, color: C.price, name: 'Prices', value: `×${(last.price / 100).toFixed(1)}` },
    { tags: 'incomes gap', v: last.income, color: C.income, name: 'Incomes', value: `×${(last.income / 100).toFixed(1)}` },
  ]) {
    ctx.globalAlpha = a(e.tags)
    dot(ctx, x(2025), y(e.v), 4.2, e.color)
    text(ctx, e.name, x(2025) + 10, y(e.v) - 1, sans(700, 11.5), C.ink)
    text(ctx, e.value, x(2025) + 10, y(e.v) + 13, sans(400, 11), C.ink2)
  }
  ctx.globalAlpha = 1
}

paintAffordability.gaze = (lx, ly, w, h, slack) => {
  const m = { t: 18, r: 64, b: 22, l: 24 }
  if (lx < m.l - slack || lx > w + slack || ly < m.t - slack || ly > h - m.b + slack) return null
  const x = d3.scaleLinear([1995, 2025], [m.l, w - m.r])
  const y = d3.scaleLinear([80, 500], [h - m.b, m.t])
  const yr = Math.round(Math.min(2025, Math.max(1995, x.invert(lx))))
  const d = affordability.find((r) => r.year === yr)!
  const near = 26 + slack * 0.6
  if (Math.abs(ly - y(d.price)) < near) return yr >= 2008 && yr <= 2013 ? 'crisis' : yr >= 2020 && yr <= 2024 ? 'peak' : 'prices'
  if (Math.abs(ly - y(d.income)) < near) return 'incomes'
  if (ly > y(d.price) && ly < y(d.income)) return 'gap'
  return null
}

// --- 1b. price index by province (small multiples) -----------------------------------------

export const paintProvinceLines: Paint = (ctx, a, w, h) => {
  const cols = 6
  const rows = 2
  const gx = 16
  const gy = 26
  const pw = (w - gx * (cols - 1)) / cols
  const ph = (h - gy * (rows - 1)) / rows
  const sorted = [...provinces].sort((p, q) => q.ratio - p.ratio)
  sorted.forEach((p, i) => {
    const ox = (i % cols) * (pw + gx)
    const oy = Math.floor(i / cols) * (ph + gy)
    const top = oy + 18
    const x = d3.scaleLinear([1995, 2025], [ox, ox + pw])
    const y = d3.scaleLinear([80, 620], [oy + ph, top])
    const factor = 0.62 + (p.ratio - 5) * 0.1
    const series = affordability.map((d) => ({ year: d.year, v: 100 + (d.price - 100) * factor }))
    ctx.globalAlpha = a(`${p.id} ${p.keys}`)
    text(ctx, p.name, ox, oy + 9, sans(700, 10), C.ink)
    hline(ctx, ox, ox + pw, y(100), C.axis, 0.6)
    hline(ctx, ox, ox + pw, y(400), C.grid, 0.6)
    ctx.beginPath()
    d3.line<{ year: number; v: number }>().x((d) => x(d.year)).y((d) => y(100 + (d.v - 100) / factor)).curve(d3.curveMonotoneX).context(ctx)(series)
    ctx.strokeStyle = C.axis
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.beginPath()
    d3.line<{ year: number; v: number }>().x((d) => x(d.year)).y((d) => y(d.v)).curve(d3.curveMonotoneX).context(ctx)(series)
    ctx.strokeStyle = C.price
    ctx.lineWidth = 1.6
    ctx.stroke()
    const end = series[series.length - 1]
    dot(ctx, x(2025), y(end.v), 2.2, C.price)
    text(ctx, `×${(end.v / 100).toFixed(1)}`, ox + pw, y(end.v) - 6, sans(600, 9.5), C.ink, 'right')
    if (i === 0) {
      tick(ctx, '400', ox, y(400) - 3)
      tick(ctx, '100', ox, y(100) - 3)
    }
  })
  ctx.globalAlpha = 1
}

paintProvinceLines.gaze = (lx, ly, w, h) => {
  const i = panelAt(lx, ly, w, h, 6, 2, 16, 26)
  return i < 0 ? null : [...provinces].sort((p, q) => q.ratio - p.ratio)[i].id
}

// --- 2. completions vs target ------------------------------------------------------------

export const paintCompletions: Paint = (ctx, a, w, h) => {
  const m = { t: 22, r: 2, b: 20, l: 26 }
  const x = d3.scaleBand(completions.map((d) => d.year), [m.l, w - m.r]).paddingInner(0.28).paddingOuter(0.06)
  const y = d3.scaleLinear([0, 110], [h - m.b, m.t])
  const bw = Math.min(30, x.bandwidth())
  const cx = (yr: number) => x(yr)! + x.bandwidth() / 2

  for (const v of [25, 50, 75, 100]) {
    hline(ctx, m.l, w - m.r, y(v), C.grid)
    tick(ctx, `${v}K`, 0, y(v) + 3)
  }
  hline(ctx, m.l, w - m.r, y(0), C.axis, 1)
  for (const yr of [2010, 2015, 2020, 2025]) tick(ctx, String(yr), cx(yr), h - 5, 'center')

  for (const d of completions) {
    const recent = d.year >= TARGET_FROM
    const tags = ['bars all', `y${d.year}`, recent ? 'recent' : '', d.year === 2014 ? 'low2014' : ''].join(' ')
    ctx.globalAlpha = a(tags)
    ctx.fillStyle = recent ? C.income : C.muted
    ctx.beginPath()
    ctx.roundRect(cx(d.year) - bw / 2, y(d.homes), bw, y(0) - y(d.homes), [3, 3, 0, 0])
    ctx.fill()
  }
  for (const [yr, label, tags] of [
    [2014, '45K', 'low2014 bars'],
    [2024, '82K', 'y2024 recent bars'],
  ] as const) {
    ctx.globalAlpha = a(tags)
    text(ctx, label, cx(yr), y(completions.find((c) => c.year === yr)!.homes) - 5, sans(700, 10.5), C.ink, 'center')
  }
  // every bar's value, shown only when the eyes (or the text) pick that year
  for (const d of completions) {
    if (d.year === 2014 || d.year === 2024) continue
    ctx.globalAlpha = a(`y${d.year}`, true)
    if (ctx.globalAlpha > 0) {
      text(ctx, `${d.homes}K`, cx(d.year), y(d.homes) - 5, sans(700, 10.5), C.ink, 'center', true)
      text(ctx, String(d.year), cx(d.year), y(d.homes) - 18, sans(400, 9), C.ink2, 'center', true)
    }
  }
  ctx.globalAlpha = a('target recent')
  hline(ctx, x(TARGET_FROM)! - 4, w - m.r, y(TARGET), C.price, 2.2)
  text(ctx, 'Target: 100,000 a year', w - m.r, y(TARGET) - 7, sans(700, 10.5), C.ink, 'right', true)
  ctx.globalAlpha = 1
}

paintCompletions.gaze = (lx, ly, w, h, slack) => {
  const m = { t: 22, r: 2, b: 20, l: 26 }
  if (ly < m.t - 30 - slack || ly > h + slack) return null
  const x = d3.scaleBand(completions.map((d) => d.year), [m.l, w - m.r]).paddingInner(0.28).paddingOuter(0.06)
  const step = x.step()
  let best: number | null = null
  let dist = Infinity
  for (const d of completions) {
    const c = x(d.year)! + x.bandwidth() / 2
    if (Math.abs(lx - c) < dist) {
      dist = Math.abs(lx - c)
      best = d.year
    }
  }
  return best !== null && dist <= step / 2 + slack * 0.25 ? `y${best}` : null
}

// --- 2b. completions by province (small multiples) -----------------------------------------

export const paintProvinceBars: Paint = (ctx, a, w, h) => {
  const cols = 3
  const rows = 4
  const gx = 22
  const gy = 30
  const pw = (w - gx * (cols - 1)) / cols
  const ph = (h - gy * (rows - 1)) / rows
  const sorted = [...provinceCompletions].sort((p, q) => d3.sum(q.values, (v) => v.homes) - d3.sum(p.values, (v) => v.homes))
  sorted.forEach((p, i) => {
    const meta = provinces.find((q) => q.id === p.id)!
    const ox = (i % cols) * (pw + gx)
    const oy = Math.floor(i / cols) * (ph + gy)
    const top = oy + 20
    const max = Math.max(...p.values.map((v) => v.homes)) * 1.45
    const x = d3.scaleBand(p.values.map((v) => v.year), [ox, ox + pw]).paddingInner(0.25)
    const y = d3.scaleLinear([0, max], [oy + ph - 12, top])
    const share = (TARGET * p.values[0].homes) / completions[0].homes
    ctx.globalAlpha = a(`${p.id} ${meta.keys}`)
    text(ctx, p.name, ox, oy + 10, sans(700, 10.5), C.ink)
    text(ctx, `${d3.sum(p.values, (v) => v.homes).toFixed(0)}K since 2010`, ox + pw, oy + 10, sans(400, 9.5), C.ink2, 'right')
    hline(ctx, ox, ox + pw, y(0), C.axis, 0.75)
    for (const v of p.values) {
      ctx.fillStyle = v.year >= TARGET_FROM ? C.income : C.muted
      ctx.beginPath()
      ctx.roundRect(x(v.year)!, y(v.homes), x.bandwidth(), y(0) - y(v.homes), [1.5, 1.5, 0, 0])
      ctx.fill()
    }
    ctx.globalAlpha = a(`${p.id} ${meta.keys} target recent`)
    hline(ctx, x(TARGET_FROM)!, ox + pw, y(share), C.price, 1.4)
    tick(ctx, '2010', ox, oy + ph, 'left')
    tick(ctx, '2025', ox + pw, oy + ph, 'right')
  })
  ctx.globalAlpha = 1
}

paintProvinceBars.gaze = (lx, ly, w, h) => {
  const i = panelAt(lx, ly, w, h, 3, 4, 22, 30)
  if (i < 0) return null
  return [...provinceCompletions].sort((p, q) => d3.sum(q.values, (v) => v.homes) - d3.sum(p.values, (v) => v.homes))[i].id
}

// --- 3. province ranking -----------------------------------------------------------------

export const paintRanking: Paint = (ctx, a, w, h) => {
  const rows = [...provinces].sort((p, q) => q.ratio - p.ratio)
  const rowH = h / rows.length
  const left = 96
  const x = d3.scaleLinear([0, 12], [left, w - 34])
  for (const v of [0, 4, 8, 12]) {
    ctx.fillStyle = C.grid
    ctx.fillRect(x(v) - 0.4, 0, 0.8, h)
  }
  rows.forEach((p, i) => {
    const cy = i * rowH + rowH / 2
    ctx.globalAlpha = a(`${p.id} ${p.keys}`)
    text(ctx, p.name, left - 8, cy + 3.5, sans(500, 10.5), C.ink, 'right')
    ctx.fillStyle = rampColor(p.ratio)
    ctx.beginPath()
    ctx.roundRect(x(0), cy - rowH * 0.3, x(p.ratio) - x(0), rowH * 0.6, [0, 3, 3, 0])
    ctx.fill()
    text(ctx, p.ratio.toFixed(1), x(p.ratio) + 5, cy + 3.5, sans(600, 10.5), C.ink)
  })
  ctx.globalAlpha = 1
}

paintRanking.gaze = (_lx, ly, _w, h) => {
  const rows = [...provinces].sort((p, q) => q.ratio - p.ratio)
  const i = Math.floor(ly / (h / rows.length))
  return i >= 0 && i < rows.length ? rows[i].id : null
}

// --- 3b. the map -------------------------------------------------------------------------

export function paintMap3D(view: MapView, options: { labels: boolean; cityLabels?: string[]; fade?: Fade }): Paint {
  const map = new Map3D(view)
  const fade = options.fade ?? { right: 0.16, bottom: 0.15 }
  const paint: Paint = (ctx, a, w, h) => {
    const t = ctx.getTransform()
    const s = Math.hypot(t.a, t.b) || 1
    if (s < 0.05 || w * s < 40) return // the dry run / a far-away page
    const pw = w * s
    const ph = h * s
    const img = map.render(
      pw,
      ph,
      {
        presence: (id) => a(`${id} ${provinces.find((p) => p.id === id)!.keys}`),
        color: (id) => rampColor(provinces.find((p) => p.id === id)!.ratio),
      },
      fade,
    )
    ctx.drawImage(img, 0, 0, w, h)
    if (options.labels) {
      for (const { id, at } of map.centres(pw, ph)) {
        const [px, py] = [at[0] / s, at[1] / s]
        const keep = fadeAt(px / w, py / h, fade)
        if (keep < 0.35) continue
        const p = provinces.find((q) => q.id === id)!
        ctx.globalAlpha = a(`${id} ${p.keys}`) * keep
        text(ctx, p.name.toUpperCase(), px, py, sans(700, 8.5), C.ink, 'center', false, 1)
        text(ctx, `${p.ratio.toFixed(1)} yrs`, px, py + 11, sans(400, 9), C.ink, 'center')
      }
    }
    for (const id of options.cityLabels ?? []) {
      const c = cities.find((k) => k.id === id)!
      const at = map.city(id, pw, ph)
      const [px, py] = [at[0] / s, at[1] / s]
      const keep = fadeAt(px / w, py / h, fade)
      if (keep < 0.35) continue
      ctx.globalAlpha = a(`${c.id} ${c.group} all`) * keep
      dot(ctx, px, py, 2.4, C.ink)
      const left = c.side === 'l'
      text(ctx, c.name, px + (left ? -6 : 6), py + 3.5, sans(600, 10), C.ink, left ? 'right' : 'left', true)
    }
    ctx.globalAlpha = 1
  }
  // the eyes pick the province whose roof centre is nearest, within a generous radius
  paint.gaze = (lx, ly, w, h, slack) => {
    let best: string | null = null
    let dist = 90 + slack
    for (const { id, at } of map.centres(w, h)) {
      const d = Math.hypot(at[0] - lx, at[1] - ly)
      if (d < dist && fadeAt(at[0] / w, at[1] / h, fade) > 0.35) {
        dist = d
        best = id
      }
    }
    return best
  }
  return paint
}

export const MAP_TAGS = provinces.map((p) => `${p.id} ${p.keys}`).join(' ') + ' ' + cities.map((c) => `${c.id} ${c.group}`).join(' ')

// --- 4. before / after -------------------------------------------------------------------

export const paintLadder: Paint = (ctx, a, w, h) => {
  const rows = ladder.map((id) => cities.find((c) => c.id === id)!).sort((p, q) => q.r2025 - p.r2025)
  const m = { t: 22, r: 30, b: 4, l: 84 }
  const rowH = (h - m.t - m.b) / rows.length
  const x = d3.scaleLinear([3, 13], [m.l, w - m.r])
  for (const v of [4, 6, 8, 10, 12]) {
    ctx.fillStyle = C.grid
    ctx.fillRect(x(v) - 0.4, m.t - 6, 0.8, h - m.t + 6)
    tick(ctx, v === 12 ? '12 years' : String(v), x(v), m.t - 10, 'center')
  }
  rows.forEach((c, i) => {
    const cy = m.t + i * rowH + rowH / 2
    const tags = `${c.id} ${c.group} all`
    ctx.globalAlpha = a(tags)
    text(ctx, c.name, m.l - 12, cy + 3.5, sans(400, 10.5), C.ink, 'right')
    ctx.strokeStyle = C.axis
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x(c.r2010), cy)
    ctx.lineTo(x(c.r2025), cy)
    ctx.stroke()
    dot(ctx, x(c.r2010), cy, 3.8, C.muted)
    dot(ctx, x(c.r2025), cy, 4.2, C.price)
    ctx.globalAlpha = i === 0 ? a(tags) : a(tags, true)
    text(ctx, c.r2025.toFixed(1), x(c.r2025) + 9, cy + 3.5, sans(700, 10.5), C.ink)
  })
  ctx.globalAlpha = 1
}

paintLadder.gaze = (_lx, ly, _w, h) => {
  const rows = ladder.map((id) => cities.find((c) => c.id === id)!).sort((p, q) => q.r2025 - p.r2025)
  const m = { t: 22, b: 4 }
  const i = Math.floor((ly - m.t) / ((h - m.t - m.b) / rows.length))
  return i >= 0 && i < rows.length ? rows[i].id : null
}

// --- 5. tenure since 1970, across the spread ---------------------------------------------

/**
 * A 100% stacked area drawn across both pages of a spread: each page paints its half of one
 * plot `total` wide, `offset` from its left edge.
 */
export function paintTenureSpread(offset: number, total: number): Paint {
  const geometry = (h: number) => {
    const m = { t: 4, r: 44, b: 22, l: 30 }
    const x = d3.scaleLinear([1970, 2025], [m.l, total - m.r])
    const y = d3.scaleLinear([0, 100], [h - m.b, m.t])
    return { m, x, y }
  }
  type Key = 'owner' | 'social' | 'private'
  const stack = d3.stack<(typeof tenureSeries)[number]>().keys(['owner', 'social', 'private'])(tenureSeries)
  const fills: Record<Key, string> = { owner: C.income, social: C.price, private: C.private }
  const names: Record<Key, string> = { owner: 'Owner-occupied', social: 'Social rent', private: 'Private rent' }

  const paint: Paint = (ctx, a, w, h) => {
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, -20, w, h + 40)
    ctx.clip()
    ctx.translate(-offset, 0)
    const { m, x, y } = geometry(h)
    const area = (layer: (typeof stack)[number]) => {
      ctx.beginPath()
      d3.area<d3.SeriesPoint<(typeof tenureSeries)[number]>>()
        .x((d) => x(d.data.year))
        .y0((d) => y(d[0]) - (d[0] > 0 ? 1 : 0))
        .y1((d) => y(d[1]) + (d[1] < 100 ? 1 : 0))
        .curve(d3.curveMonotoneX)
        .context(ctx)(layer)
    }
    for (const layer of stack) {
      const key = layer.key as Key
      // big areas never fade to nothing: the others stay as context at a third
      ctx.globalAlpha = 0.34 + 0.66 * a(key)
      area(layer)
      ctx.fillStyle = fills[key]
      ctx.fill()
      // the area the eyes are on deepens
      const lit = a(key, true)
      if (lit > 0) {
        ctx.globalAlpha = lit * 0.75
        ctx.fillStyle = SAT[fills[key]]
        ctx.fill()
      }
    }
    ctx.globalAlpha = 1
    for (const v of [25, 50, 75]) {
      ctx.fillStyle = 'rgba(255,255,255,0.35)'
      ctx.fillRect(m.l, y(v) - 0.4, total - m.l - m.r, 0.8)
    }
    for (const v of [0, 25, 50, 75, 100]) tick(ctx, `${v}%`, m.l - 6, y(v) + 3, 'right')
    for (let yr = 1970; yr <= 2025; yr += 5) tick(ctx, String(yr), x(yr), h - 6, 'center')

    const mid = (key: Key, yr: number) => {
      const d = stack.find((l) => l.key === key)!.find((p) => p.data.year === yr)!
      return { cy: (y(d[0]) + y(d[1])) / 2, top: y(d[1]), v: d.data[key] }
    }
    // labels inside the bands, white on the fills
    const inside = (key: Key, yr: number) => {
      const { cy, v } = mid(key, yr)
      ctx.globalAlpha = 0.34 + 0.66 * a(key)
      text(ctx, names[key], x(yr), cy + 2, sans(700, 15), '#ffffff', 'center')
      text(ctx, `${v.toFixed(0)}%`, x(yr), cy + 18, sans(400, 12), '#ffffff', 'center')
    }
    inside('owner', 1978)
    inside('social', 1983)
    inside('private', 1972)
    inside('owner', 2012)
    inside('social', 2015)
    inside('private', 2021)

    const peak = tenureSeries.reduce((p, q) => (q.social > p.social ? q : p))
    const low = tenureSeries.reduce((p, q) => (q.private < p.private ? q : p))
    callout(ctx, a('social'), [x(peak.year), mid('social', peak.year).top], [x(peak.year) + 26, 18], [`${peak.year}: social renting peaks`, 'Four in ten homes, owned by', 'non-profit associations'])
    callout(ctx, a('private'), [x(low.year), mid('private', low.year).cy], [x(low.year) + 26, 40], [`${low.year}: private renting bottoms out`, 'Then buy-to-let returns'])

    // what the eyes are on: a callout with the change across the whole period
    const first = tenureSeries[0]
    const last = tenureSeries[tenureSeries.length - 1]
    const story: Record<Key, [number, string[]]> = {
      owner: [1992, ['Owner-occupied', `${first.owner.toFixed(0)}% in 1970 → ${last.owner.toFixed(0)}% in 2025`, 'Owning became the norm']],
      social: [1976, ['Social rent', `${peak.social.toFixed(0)}% at the ${peak.year} peak → ${last.social.toFixed(0)}% now`, 'Sold off or never replaced']],
      private: [2008, ['Private rent', `${low.private.toFixed(0)}% in ${low.year} → ${last.private.toFixed(0)}% in 2025`, 'The most expensive way to live']],
    }
    for (const key of ['owner', 'social', 'private'] as Key[]) {
      const lit = a(key, true)
      if (lit <= 0) continue
      const [yr, lines] = story[key]
      const { cy } = mid(key, yr)
      box(ctx, lit, x(yr), cy, lines)
    }
    ctx.restore()
  }
  paint.gaze = (lx, ly, _w, h) => {
    const { x, y } = geometry(h)
    const yr = Math.round(Math.min(2025, Math.max(1970, x.invert(lx + offset))))
    const v = y.invert(ly)
    if (v < -6 || v > 106) return null
    const d = tenureSeries.find((r) => r.year === yr)!
    return v < d.owner ? 'owner' : v < d.owner + d.social ? 'social' : 'private'
  }
  return paint
}

/** A note on a coloured area: leader to a small paper box, so the type never sits on the fill. */
function callout(ctx: CanvasRenderingContext2D, alpha: number, at: [number, number], to: [number, number], lines: string[]) {
  ctx.globalAlpha = alpha
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 0.7
  ctx.beginPath()
  ctx.moveTo(at[0], at[1])
  ctx.lineTo(to[0], to[1] + 6)
  ctx.stroke()
  dot(ctx, at[0], at[1], 2.4, C.ink)
  box(ctx, alpha, to[0], to[1] + 6, lines, 'left')
}

/** Paper box with a bold first line, centred on (x, y) or starting at x. */
function box(ctx: CanvasRenderingContext2D, alpha: number, x: number, y: number, lines: string[], align: 'center' | 'left' = 'center') {
  ctx.globalAlpha = alpha
  ctx.font = sans(400, 10.5)
  const widths = lines.map((l, i) => {
    ctx.font = i === 0 ? sans(700, 10.5) : sans(400, 10.5)
    return ctx.measureText(l).width
  })
  const bw = Math.max(...widths) + 14
  const bh = lines.length * 13 + 9
  const bx = align === 'center' ? x - bw / 2 : x
  const by = y - bh / 2
  ctx.fillStyle = 'rgba(252, 250, 246, 0.94)'
  ctx.beginPath()
  ctx.roundRect(bx, by, bw, bh, 3)
  ctx.fill()
  lines.forEach((l, i) => text(ctx, l, bx + 7, by + 15 + i * 13, i === 0 ? sans(700, 10.5) : sans(400, 10.5), i === 0 ? C.ink : C.ink2))
  ctx.globalAlpha = 1
}

// --- 6. rent or buy (a static calculator panel) -------------------------------------------

/** One slider row of the calculator: a histogram of outcomes with the chosen value marked. */
export function paintRentRow(opts: { pick: number; values: number[]; labels: [number, string][]; tag: string; key: string }): Paint {
  const paint: Paint = (ctx, a, w, h) => {
    const n = opts.values.length
    const axisW = 40
    const x = d3.scaleBand(d3.range(n), [0, w - axisW]).paddingInner(0.18)
    const max = 3200
    const y = d3.scaleLinear([0, max], [h - 16, 6])
    for (const v of [1000, 2000, 3000]) {
      hline(ctx, 0, w - axisW + 6, y(v), C.grid, 0.6)
      tick(ctx, `€${v / 1000}K`, w, y(v) + 3, 'right')
    }
    ctx.globalAlpha = a(opts.key)
    opts.values.forEach((v, i) => {
      ctx.fillStyle = i === opts.pick ? C.income : '#dcd7cf'
      ctx.fillRect(x(i)!, y(v), x.bandwidth(), y(0) - y(v))
    })
    hline(ctx, 0, w - axisW, y(0), C.axis, 1)
    for (const [i, label] of opts.labels) tick(ctx, label, x(i)! + x.bandwidth() / 2, h - 3, 'center')
    const px = x(opts.pick)! + x.bandwidth() / 2
    const py = y(opts.values[opts.pick])
    ctx.fillStyle = C.income
    ctx.beginPath()
    ctx.roundRect(px - 20, py - 22, 40, 15, 2)
    ctx.fill()
    text(ctx, opts.tag, px, py - 11, sans(700, 10), '#ffffff', 'center')
    ctx.globalAlpha = 1
  }
  paint.gaze = () => opts.key
  return paint
}

/** The calculator's answer box and cost table. */
export const paintRentAnswer: Paint = (ctx, a, w) => {
  ctx.globalAlpha = a('breakeven')
  text(ctx, 'If you can rent a similar home', w / 2, 14, sans(700, 13), C.ink, 'center')
  text(ctx, 'for less than …', w / 2, 30, sans(700, 13), C.ink, 'center')
  ctx.fillStyle = C.income
  ctx.beginPath()
  ctx.roundRect(0, 42, w, 58, 3)
  ctx.fill()
  text(ctx, '€1,450', w / 2 - 22, 81, sans(700, 28), '#ffffff', 'center')
  text(ctx, 'PER', w / 2 + 48, 74, sans(600, 9), '#ffffff', 'left', false, 1)
  text(ctx, 'MONTH', w / 2 + 48, 85, sans(600, 9), '#ffffff', 'left', false, 1)
  text(ctx, '… then renting is better.', w / 2, 120, sans(700, 13), C.ink, 'center')
  ctx.globalAlpha = 1
  const rows: [string, string, string][] = [
    ['Initial costs', '€1,450', '€38,200'],
    ['Recurring costs', '€171,900', '€149,300'],
    ['Opportunity costs', '€11,800', '€52,600'],
    ['Net proceeds', '−€1,450', '−€92,400'],
  ]
  let yy = 150
  text(ctx, 'Costs after 9 years', 0, yy, sans(400, 10), C.ink2)
  text(ctx, 'Rent', w * 0.72, yy, sans(400, 10), C.ink2, 'right')
  text(ctx, 'Buy', w, yy, sans(400, 10), C.ink2, 'right')
  yy += 8
  hline(ctx, 0, w, yy, C.rule, 0.8)
  for (const [k, r, b] of rows) {
    yy += 16
    text(ctx, k, 0, yy, sans(400, 10), C.ink)
    text(ctx, r, w * 0.72, yy, sans(400, 10), C.ink, 'right')
    text(ctx, b, w, yy, sans(400, 10), C.ink, 'right')
  }
  yy += 9
  hline(ctx, 0, w, yy, C.rule, 0.8)
  yy += 16
  text(ctx, 'Total', 0, yy, sans(700, 10), C.ink)
  text(ctx, '€183,700', w * 0.72, yy, sans(700, 10), C.ink, 'right')
  text(ctx, '€147,700', w, yy, sans(700, 10), C.ink, 'right')
}

paintRentAnswer.gaze = () => 'breakeven'

export { serif }
