import * as d3 from 'd3'
import { El, type Box } from '../page/elements'
import { C, sans, serif } from './canvas/theme'
import { ForecastModel, type Levers, type ModelData, type Run } from './forecast-model'

/**
 * Visual 10's right page: when does the shortage get back to 2%, and what decides it.
 *
 * One model (forecast-model.ts), one set of levers, shared by every element on the page: the
 * headline year, the fan chart, the scenarios, the sliders, two key figures, and the method view
 * behind "How do we know?". Changing a lever runs the model at once; the chart glides from the old
 * answer to the new one.
 *
 * The colours are the film's sky on the facing page: its light blue for the forecast, its pink for
 * the 2% that counts as healthy. Everything is drawn on paper and opaque (the page texture greys
 * translucent pixels over bare paper), and no text needs a halo: labels sit clear of the data.
 */

/** the sky's blue: the forecast */
export const BLUE = '#3f7392'
const FAN = ['#e4edf2', '#cbdde8', '#adc9da']
/** the bands' edges: cyan, fading as confidence falls (9 in 10, 2 in 3, 1 in 3) */
const EDGE = ['#b7d9df', '#86c0cb', '#4fa3b3']
/** the sliders' scale: the film's sky, cyan to pink */
const SKY_FROM = '#6fbfcc'
const SKY_MID = '#ffffff'
const SKY_TO = '#e897b3'
const skyAt = d3.piecewise(d3.interpolateRgb, [SKY_FROM, SKY_MID, SKY_TO])
/** the sky's pink: a healthy 2% */
export const PINK = '#c4567a'
const GRID = '#e8eaed'
/** the counted years' ground: a breath warmer than the paper */
const PAST = '#f1f0ed'

export const LIGHT = (s: number) => sans(300, s)

/**
 * The two looks for the page's figures, for the editor to choose between (a tweak):
 * A, Playfair: the numerals in the spread's title face, Playfair Display, black, in ink;
 * B, Antonio: tall condensed numerals in the chapter label's face, the year in the sky's pink and
 * the figures in its blue.
 * Both share the chart, the sliders and the sizes of the words.
 */
export type ForecastLook = 'A' | 'B'
const LOOKS = {
  A: {
    year: (s: number) => `900 ${s}px "Playfair Display"`,
    yearSize: 188,
    yearTrack: -3,
    yearColor: () => C.ink,
    fig: (s: number) => `900 ${s}px "Playfair Display"`,
    figSize: 76,
    figTrack: -1.5,
    figColor: (_k: number) => C.ink,
    value: (s: number) => `700 ${s}px "Playfair Display"`,
  },
  B: {
    year: (s: number) => `600 ${s}px "Antonio"`,
    yearSize: 204,
    yearTrack: -2,
    yearColor: () => PINK,
    fig: (s: number) => `600 ${s}px "Antonio"`,
    figSize: 104,
    figTrack: -1,
    figColor: (k: number) => (k === 0 ? BLUE : C.ink),
    value: (s: number) => `600 ${s * 1.15}px "Antonio"`,
  },
}
let look = LOOKS.A
/** Chooses the look (before the page is drawn). */
export function setForecastLook(l: ForecastLook) {
  look = LOOKS[l]
}
const FACES = ['900 100px "Playfair Display"', '700 100px "Playfair Display"', '600 100px "Antonio"']
export const fmt = (n: number) => Math.round(n).toLocaleString('en-GB')
const fmtK = (n: number) => fmt(Math.round(n / 1000) * 1000)

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const GLIDE = REDUCED ? 1 : 520

// --- the shared state ------------------------------------------------------------------------------

type Calibration = { pace: number; year: number; pct: number; what: string; model: number | null }[]
type Backtest = { year: number; primos: number; model: number }[]

export const forecast = {
  model: null as ForecastModel | null,
  data: null as ModelData | null,
  levers: null as Levers | null,
  run: null as Run | null,
  /** the run the chart glides from */
  from: null as Run | null,
  changed: -1e9,
  calibration: null as Calibration | null,
  backtest: null as Backtest | null,
  /** homes a year needed for 2% in 2031, at the other levers */
  needed: null as number | null,
  /** the three less obvious levers shown */
  more: false,
  moreChanged: -1e9,
  els: new Set<El>(),
}

let loading: Promise<void> | null = null
/** Loads the data, calibrates the model, and runs it at the target's settings. */
export function loadForecast() {
  return (loading ??= Promise.all([fetch(import.meta.env.BASE_URL + 'data/v10.json').then((r) => r.json()), fetch(import.meta.env.BASE_URL + 'data/building.json').then((r) => r.json())]).then(([v10, building]) => {
    const m = new ForecastModel(v10.model as ModelData)
    forecast.calibration = m.calibrate()
    const net = new Map<number, number>(building.series.filter((r: { net: number | null }) => r.net != null).map((r: { year: number; net: number }) => [r.year, r.net]))
    forecast.backtest = m.backtest(net)
    forecast.model = m
    forecast.data = m.d
    setLevers(PRESETS[0].levers(m))
  }))
}

/** Changes levers; the model runs at once and every element of the page redraws. */
export function setLevers(change: Partial<Levers>) {
  const m = forecast.model
  if (!m) return
  forecast.from = forecast.run ? shownRun() : null
  forecast.levers = { ...(forecast.levers ?? m.central), ...change }
  forecast.run = m.run(forecast.levers)
  forecast.changed = performance.now()
  forecast.needed = neededIn(2031)
  for (const el of forecast.els) el.invalidate()
}

export function toggleMore() {
  forecast.more = !forecast.more
  forecast.moreChanged = performance.now()
  for (const el of forecast.els) el.invalidate()
}
/** 0–1: how far the three further levers are shown */
export function moreLevel(now = performance.now()) {
  const t = Math.min(1, (now - forecast.moreChanged) / (REDUCED ? 1 : 380))
  const e = t * t * (3 - 2 * t)
  return forecast.more ? e : 1 - e
}

/** The pace that reaches 2% within `year`, at the other levers; null if none can (building can only speed up so fast). */
function neededIn(year: number): number | null {
  const m = forecast.model!
  const L = forecast.levers!
  const ok = (pace: number) => {
    const h = m.run({ ...L, pace }).healthy
    return h != null && h < year + 1
  }
  let lo = 20000
  let hi = 300000
  if (!ok(hi)) return null
  if (ok(lo)) return lo
  while (hi - lo > 500) {
    const mid = (lo + hi) / 2
    if (ok(mid)) hi = mid
    else lo = mid
  }
  return Math.ceil(hi / 1000) * 1000
}

const ease = (t: number) => 1 - (1 - t) ** 3
/** The run as drawn now: gliding from the last answer to the new one. */
function shownRun(now = performance.now()): Run | null {
  const r = forecast.run
  const f = forecast.from
  if (!r) return null
  const t = Math.min(1, (now - forecast.changed) / GLIDE)
  if (!f || t >= 1) return r
  const k = ease(t)
  const mix = (a: number[], b: number[]) => a.map((v, i) => v + (b[i] - v) * k)
  return { ...r, shortage: mix(f.shortage, r.shortage), pct: mix(f.pct, r.pct), lo67: mix(f.lo67, r.lo67), hi67: mix(f.hi67, r.hi67), lo95: mix(f.lo95, r.lo95), hi95: mix(f.hi95, r.hi95) }
}

/** Base for every element on the page: registers with the state, redraws while the chart glides. */
abstract class ForecastEl extends El {
  constructor(box: Box) {
    super(box)
    forecast.els.add(this)
    void loadForecast().then(() => this.invalidate())
    void Promise.all(FACES.map((f) => document.fonts.load(f, '2034'))).then(() => this.invalidate())
    this.ambient = (now) => now - forecast.changed < GLIDE + 40
  }
}

// --- drawing helpers ---------------------------------------------------------------------------------

function say(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', tracking = 0) {
  ctx.font = font
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = color
  ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tracking}px`
  ctx.fillText(s, x, y)
  ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px'
}
function width(ctx: CanvasRenderingContext2D, s: string, font: string) {
  ctx.font = font
  return ctx.measureText(s).width
}
function wrapText(ctx: CanvasRenderingContext2D, text: string, font: string, w: number): string[] {
  ctx.font = font
  const out: string[] = []
  let line = ''
  for (const word of text.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > w) {
      out.push(line)
      line = word
    } else line = next
  }
  if (line) out.push(line)
  return out
}
/** small capitals, tracked: the page's section labels */
export function kicker(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, color: string = C.ink3, align: CanvasTextAlign = 'left') {
  say(ctx, s.toUpperCase(), x, y, sans(600, 11.5), color, align, 1.3)
}
const yearOf = (y: number | null) => (y == null ? null : Math.floor(y))
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
/** 2033.73 → "Sep 2033" */
const monthYear = (y: number) => `${MONTHS[Math.min(11, Math.floor((y - Math.floor(y)) * 12))]} ${Math.floor(y)}`
/** the normal quantile for a central range holding `p` */
const Z = (p: number) => {
  // Acklam's rational approximation is overkill for three values: these are exact to 3 decimals
  return ({ 0.33: 0.426, 0.67: 0.974, 0.9: 1.645 } as Record<number, number>)[p]
}

// --- the headline -------------------------------------------------------------------------------------

/**
 * "Back to a healthy market in 2034": the year the central path reaches 2%, its likely range, and on
 * what. In two parts, so the year can stand alone on the page while the film plays: `year` is the
 * big figure, `rest` the label above it and the lines beside it.
 */
export class HealthyBy extends ForecastEl {
  constructor(
    box: Box,
    private part: 'year' | 'rest',
  ) {
    super(box)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const L = forecast.levers
    const r = forecast.run
    if (!r || !L) return
    const y = yearOf(r.healthy)
    const big = y == null ? 'Not by 2050' : String(y)
    const size = y == null ? look.yearSize * 0.55 : look.yearSize
    // the year's cap height sits on the same line in both looks
    const foot = 214
    if (this.part === 'year') {
      say(ctx, big, -6, foot, look.year(size), look.yearColor(), 'left', look.yearTrack)
      return
    }
    ctx.font = look.year(size)
    // the kicker a little above the year's figures, whatever their face
    const cap = ctx.measureText('2034').actualBoundingBoxAscent || size * 0.7
    ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${look.yearTrack}px`
    const x = ctx.measureText(big).width + 48
    ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px'
    kicker(ctx, 'The shortage back to a healthy 2%', 0, foot - cap - 26, C.ink2)
    const early = yearOf(r.healthyEarly)
    const late = yearOf(r.healthyLate)
    const range =
      early == null ? 'Even with luck, not by 2050' : late == null ? `Likely not before ${early}, and perhaps not by 2050` : early === late ? `Likely in ${early}` : `Likely between ${early} and ${late}`
    // the range and its assumptions, hung so their last line sits on the year's baseline
    const lines = wrapText(ctx, assumptions(L), sans(400, 18), this.w - x).slice(0, 2)
    const ly = foot - (lines.length - 1) * 25
    say(ctx, range, x, ly - 40, serif(400, 34), C.ink)
    lines.forEach((s, i) => say(ctx, s, x, ly + i * 25, sans(400, 18), C.ink2))
  }
}

/** The levers in a sentence. */
function assumptions(L: Levers): string {
  const d = forecast.data!
  const c = forecast.model!.central
  const parts = [`At ${fmtK(L.pace)} homes a year`]
  parts.push(Math.abs(L.migration - c.migration) < 1500 ? 'with migration as CBS expects' : `with net migration of ${fmtK(L.migration)} a year`)
  const other: string[] = []
  if (Math.abs(L.growth - 1) > 0.01) other.push('household growth')
  if (Math.abs(L.alone - c.alone) > 0.001) other.push('living alone')
  if (L.hidden > 0) other.push(`${fmtK(L.hidden * d.youngAtHome * d.youngStuck)} young adults at home`)
  const s = `${parts.join(' and ')}${other.length ? `; your settings for ${other.join(', ')}` : ''}.`
  return s
}

// --- the fan chart ----------------------------------------------------------------------------------------

const FROM = 2018
const TO = 2050
const HEAD = 52

/**
 * The shortage as a share of all homes, 2018 to 2050: Primos's count to 2026 in ink, then the
 * model's central path in blue inside a fan of how likely each level is (1 in 3, 2 in 3, 9 in 10);
 * the 2% line in pink, and the year it is reached marked on the axis. Pointing at a year reads it
 * off in the line above the plot.
 */
export class ForecastFan extends ForecastEl {
  private hover: number | null = null
  constructor(box: Box) {
    super(box)
    this.interaction = {
      cursor: 'crosshair',
      move: (mx) => {
        const next = this.timeAt(mx)
        if (next !== this.hover) {
          this.hover = next
          this.invalidate()
        }
      },
      hover: (on) => {
        if (!on && this.hover !== null) {
          this.hover = null
          this.invalidate()
        }
      },
    }
  }
  /**
   * The moment pointed at, as a fractional year. Primos counts on 1 January, so counted years snap
   * to their 1 January; the projection is read month by month, and close to where the path reaches
   * 2% it snaps there, so the read-out and the marked year agree.
   */
  private timeAt(mx: number): number | null {
    const d = forecast.data
    const reach = forecast.run?.healthy
    if (!d || mx < 44) return null
    const t = Math.max(FROM, Math.min(TO, this.xs().invert(mx)))
    if (t < d.base + 0.04) return Math.round(t)
    if (reach != null && Math.abs(this.xs()(t) - this.xs()(reach)) < 6) return reach
    return Math.min(TO, Math.floor(t * 12) / 12)
  }
  private xs = () => d3.scaleLinear([FROM, TO], [52, this.w - 8])
  private ys = () => d3.scaleLinear([0, 0.07], [this.h - 36, HEAD + 22])

  protected draw(ctx: CanvasRenderingContext2D) {
    const r = shownRun()
    const d = forecast.data
    const final = forecast.run
    if (!r || !d || !final) return
    const x = this.xs()
    const y = this.ys()
    const [, yMax] = y.domain()
    const top = y(yMax)
    const base = y(0)
    const yrs = r.years
    const hist = d.primos.series.map((p) => ({ year: p.year, pct: p.shortage / stockAt(d, p.year), homes: p.shortage }))
    ctx.fillStyle = C.paper
    ctx.fillRect(0, 0, this.w, this.h)

    // the counted years on a warmer ground, the projection on the paper
    ctx.fillStyle = PAST
    ctx.fillRect(x(FROM), top, x(d.base) - x(FROM), base - top)
    // the grid: hairlines every point, the scale beside them
    for (let v = 0; v <= yMax + 1e-9; v += 0.01) {
      if (v > 0) {
        ctx.fillStyle = GRID
        ctx.fillRect(x(FROM), Math.round(y(v)), x(TO) - x(FROM), 1)
      }
      say(ctx, `${Math.round(v * 100)}%`, x(FROM) - 12, y(v) + 5, sans(400, 14), C.ink3, 'right')
    }
    // the year the path reaches 2%, which takes its place on the axis
    const reach = final.healthy != null && final.healthy <= TO ? final.healthy : null
    for (let yr = 2020; yr <= TO; yr += 5) {
      if (reach != null && Math.abs(x(yr) - x(reach)) < 40) continue
      ctx.fillStyle = C.ink3
      ctx.fillRect(Math.round(x(yr)), base, 1, 6)
      say(ctx, String(yr), x(yr), base + 26, sans(400, 14.5), C.ink2, 'center')
    }
    // now: counted to the left, projected to the right
    say(ctx, 'COUNTED', x(d.base) - 10, top + 16, sans(600, 11.5), C.ink3, 'right', 1.4)
    say(ctx, 'PROJECTED', x(d.base) + 10, top + 16, sans(600, 11.5), C.ink3, 'left', 1.4)

    ctx.save()
    ctx.beginPath()
    ctx.rect(x(FROM), top, x(TO) - x(FROM), base - top + 0.5)
    ctx.clip()
    // the fan: outer to inner
    const sd = r.hi95.map((h, i) => (h - r.pct[i]) / 1.96)
    const clamp = (v: number) => Math.max(0, Math.min(yMax + 0.01, v))
    for (const [i, p] of ([0.9, 0.67, 0.33] as const).entries()) {
      const z = Z(p)
      ctx.beginPath()
      yrs.forEach((yr, j) => ctx.lineTo(x(yr), y(clamp(r.pct[j] + z * sd[j]))))
      for (let j = yrs.length - 1; j >= 0; j--) ctx.lineTo(x(yrs[j]), y(clamp(r.pct[j] - z * sd[j])))
      ctx.closePath()
      ctx.fillStyle = FAN[i]
      ctx.fill()
    }
    // the inner band's edges, a fine line each side; broken where they leave the plot
    for (const [i, p] of ([0.9, 0.67, 0.33] as const).entries()) {
      const z = Z(p)
      if (i < 2) continue
      for (const side of [1, -1]) {
        ctx.beginPath()
        let pen = false
        yrs.forEach((yr, j) => {
          const v = r.pct[j] + side * z * sd[j]
          if (v <= 0 || v > yMax || yr < d.base) return (pen = false)
          if (pen) ctx.lineTo(x(yr), y(v))
          else ctx.moveTo(x(yr), y(v))
          pen = true
        })
        ctx.strokeStyle = EDGE[i]
        ctx.lineWidth = 1
        ctx.lineJoin = 'round'
        ctx.stroke()
      }
    }
    // 2%
    ctx.fillStyle = PINK
    ctx.fillRect(x(FROM), Math.round(y(d.healthy)) - 0.5, x(TO) - x(FROM), 1.25)
    // the counted shortage
    ctx.beginPath()
    hist.forEach((p, i) => (i ? ctx.lineTo(x(p.year), y(p.pct)) : ctx.moveTo(x(p.year), y(p.pct))))
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 2
    ctx.lineJoin = 'round'
    ctx.stroke()
    // each count, on 1 January, as a point
    for (const p of hist) {
      ctx.beginPath()
      ctx.arc(x(p.year), y(p.pct), p.year === d.base ? 4.5 : 2.6, 0, Math.PI * 2)
      ctx.fillStyle = C.ink
      ctx.fill()
    }
    // the central path, thinner and dashed once past 2% (it says nothing about a surplus)
    const path = (from: number, to: number) => {
      ctx.beginPath()
      for (let j = 0; j < yrs.length; j++) if (yrs[j] >= from - 1 && yrs[j] <= to + 1) ctx.lineTo(x(yrs[j]), y(r.pct[j]))
    }
    ctx.save()
    if (reach != null) {
      ctx.beginPath()
      ctx.rect(0, 0, x(reach), this.h)
      ctx.clip()
    }
    path(d.base, TO)
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 2.75
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.restore()
    if (reach != null) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(x(reach), 0, this.w, this.h)
      ctx.clip()
      path(d.base, TO)
      ctx.strokeStyle = BLUE
      ctx.lineWidth = 1
      ctx.setLineDash([3, 4])
      ctx.stroke()
      ctx.restore()
    }
    ctx.restore()

    // 2%, named at the right end, under the line
    say(ctx, '2%: a healthy market', x(TO), y(d.healthy) + 21, sans(600, 14.5), PINK, 'right')
    // today's count, named beside its point
    const now = hist[hist.length - 1]
    if (now && this.hover == null) {
      say(ctx, `${fmtK(now.homes)} short`, x(now.year) - 12, y(now.pct) + 32, sans(700, 14.5), C.ink, 'right')
      say(ctx, `${(now.pct * 100).toFixed(1)}% of homes, ${now.year}`, x(now.year) - 12, y(now.pct) + 50, sans(400, 13.5), C.ink2, 'right')
    }
    // the central path, named where it leaves today
    if (this.hover == null) {
      const j = yrs.indexOf(d.base + 3)
      if (j >= 0) say(ctx, 'most likely', x(yrs[j]) + 10, y(r.pct[j]) - 12, serif(400, 17, true), BLUE, 'left')
    }
    // where the path reaches it, carried down to the axis
    if (reach != null) {
      const hx = x(reach)
      ctx.fillStyle = PINK
      for (let ty = y(d.healthy) + 8; ty < base + 6; ty += 6) ctx.fillRect(Math.round(hx) - 0.5, ty, 1.5, 3)
      ctx.beginPath()
      ctx.arc(hx, y(d.healthy), 6.5, 0, Math.PI * 2)
      ctx.fillStyle = C.paper
      ctx.fill()
      ctx.beginPath()
      ctx.arc(hx, y(d.healthy), 4.5, 0, Math.PI * 2)
      ctx.fillStyle = PINK
      ctx.fill()
      say(ctx, String(Math.floor(reach)), hx, base + 26, sans(700, 15), PINK, 'center')
    }

    // the line above the plot: what it shows, or the year pointed at
    if (this.hover != null) this.readout(ctx, r, hist, x, y)
    else {
      say(ctx, 'Housing shortage, % of all homes', 52, 20, sans(700, 19), C.ink)
      this.legend(ctx)
    }
  }

  private legend(ctx: CanvasRenderingContext2D) {
    const items: [string, string][] = [
      [FAN[2], '1 in 3'],
      [FAN[1], '2 in 3'],
      [FAN[0], '9 in 10'],
    ]
    let x = this.w - 8
    for (let i = items.length - 1; i >= 0; i--) {
      const [c, s] = items[i]
      const w = width(ctx, s, sans(500, 14))
      say(ctx, s, x, 20, sans(500, 14), C.ink2, 'right')
      x -= w + 8
      ctx.fillStyle = c
      ctx.fillRect(x - 22, 7, 22, 15)
      if (i === 2) {
        ctx.fillStyle = EDGE[2]
        ctx.fillRect(x - 22, 7, 22, 1)
        ctx.fillRect(x - 22, 21, 22, 1)
      }
      x -= 22 + 20
    }
    say(ctx, 'Chance it falls in each band', x + 8, 20, sans(400, 14), C.ink3, 'right')
  }

  private readout(ctx: CanvasRenderingContext2D, r: Run, hist: { year: number; pct: number; homes: number }[], x: d3.ScaleLinear<number, number>, y: d3.ScaleLinear<number, number>) {
    const t = this.hover!
    const d = forecast.data!
    const counted = t <= d.base && Number.isInteger(t)
    let pct: number
    let homes: number
    let lo = 0
    let hi = 0
    let when: string
    if (counted) {
      const h = hist.find((p) => p.year === t)
      if (!h) return
      pct = h.pct
      homes = h.homes
      when = `1 January ${t}`
    } else {
      // between two 1 January values, straight
      const i = Math.min(r.years.length - 2, Math.max(0, Math.floor(t) - r.years[0]))
      const f = t - r.years[i]
      const at = (s: number[]) => s[i] + (s[i + 1] - s[i]) * f
      pct = at(r.pct)
      homes = at(r.shortage)
      const sd = (at(r.hi95) - pct) / 1.96
      lo = pct - Z(0.67) * sd
      hi = pct + Z(0.67) * sd
      when = monthYear(t)
    }
    const hx = x(t)
    ctx.fillStyle = C.ink3
    ctx.fillRect(Math.round(hx), y(y.domain()[1]), 1, y(0) - y(y.domain()[1]))
    ctx.beginPath()
    ctx.arc(hx, y(Math.max(0, pct)), 4, 0, Math.PI * 2)
    ctx.fillStyle = counted ? C.ink : BLUE
    ctx.fill()
    // the line above the plot
    let s = homes >= 0 ? `${fmtK(homes)} homes short, ${(pct * 100).toFixed(1)}% of all homes` : `${fmtK(-homes)} homes to spare`
    if (counted) s = `${fmt(homes)} homes short, ${(pct * 100).toFixed(1)}% of all homes, counted by Primos`
    say(ctx, when, 52, 20, sans(700, 17), counted ? C.ink : BLUE)
    const yw = 52 + width(ctx, when, sans(700, 17)) + 14
    say(ctx, s, yw, 20, sans(400, 17), C.ink)
    if (!counted) {
      const range = lo <= 0 ? `2 in 3 chance: up to ${(hi * 100).toFixed(1)}%, or none at all` : `2 in 3 chance: ${(lo * 100).toFixed(1)}% to ${(hi * 100).toFixed(1)}%`
      say(ctx, range, this.w - 8, 20, sans(400, 15), C.ink2, 'right')
    }
  }
}

/** The stock on 1 January of a year up to 2026 (CBS 82235: the stock at the end of the year before). */
function stockAt(d: ModelData, year: number) {
  let s = d.stock
  for (let y = d.base - 1; y >= year; y--) s -= d.netHistory.find((n) => n.year === y)?.net ?? 0
  return s
}

// --- scenarios ----------------------------------------------------------------------------------------

type Preset = { label: string; levers: (m: ForecastModel) => Levers }
export const PRESETS: Preset[] = [
  { label: 'The target, 100,000 a year', levers: (m) => ({ ...m.central, pace: 100000 }) },
  { label: 'Today’s pace', levers: (m) => ({ ...m.central, pace: m.d.netToday.net }) },
  { label: 'As fast as 1973', levers: (m) => ({ ...m.central, pace: m.d.netRecord.net }) },
  { label: 'No net migration', levers: (m) => ({ ...m.central, pace: 100000, migration: 0 }) },
]

/** The scenarios as a row of quiet links; the one the levers match is underlined in pink. */
export class Scenarios extends ForecastEl {
  private parts: { i: number; x0: number; x1: number }[] = []
  private at = -1
  constructor(box: Box) {
    super(box)
    this.interaction = {
      cursor: 'pointer',
      move: (mx) => {
        const p = this.parts.find((q) => mx >= q.x0 - 8 && mx <= q.x1 + 8)
        const next = p ? p.i : -1
        if (next !== this.at) {
          this.at = next
          this.invalidate()
        }
      },
      hover: (on) => {
        if (!on) {
          this.at = -1
          this.invalidate()
        }
      },
      click: () => {
        const m = forecast.model
        if (m && this.at >= 0) setLevers(PRESETS[this.at].levers(m))
      },
    }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const m = forecast.model
    const L = forecast.levers
    if (!m || !L) return
    kicker(ctx, 'Scenarios', 0, 24)
    const font = sans(500, 17)
    let x = 124
    this.parts = []
    PRESETS.forEach((p, i) => {
      const w = width(ctx, p.label, font)
      const P = p.levers(m)
      const on = (Object.keys(P) as (keyof Levers)[]).every((k) => Math.abs(P[k] - L[k]) < 1e-6)
      say(ctx, p.label, x, 24, on ? sans(600, 17) : font, on ? C.ink : this.at === i ? BLUE : C.ink2)
      if (on || this.at === i) {
        ctx.fillStyle = on ? PINK : BLUE
        ctx.fillRect(x, 32, w, on ? 2.5 : 1)
      }
      this.parts.push({ i, x0: x, x1: x + w })
      x += w + 34
    })
  }
}

// --- the levers -------------------------------------------------------------------------------------------

type LeverSpec = {
  key: keyof Levers
  title: string
  note: string
  min: number
  max: number
  step: number
  value: (L: Levers) => string
  marks: (d: ModelData, m: ForecastModel) => { at: number; label: string; strong?: boolean }[]
  /** a shaded stretch of the track (CBS's 95% range for migration) */
  range?: (d: ModelData) => [number, number, string]
}

export const LEVERS: LeverSpec[] = [
  {
    key: 'pace',
    title: 'Homes added a year',
    note: 'New homes and conversions, less demolitions, from 2028. The years before are mostly built already.',
    min: 40000,
    max: 160000,
    step: 1000,
    value: (L) => fmt(L.pace),
    marks: (d) => [
      { at: d.netToday.net, label: `${d.netToday.year}` },
      { at: 100000, label: 'Target', strong: true },
      { at: d.netRecord.net, label: `Record, ${d.netRecord.year}` },
    ],
  },
  {
    key: 'migration',
    title: 'Net migration a year',
    note: 'People arriving minus people leaving: about 48 households for every 100 people.',
    min: -20000,
    max: 200000,
    step: 1000,
    value: (L) => `${L.migration < 0 ? '−' : ''}${fmt(Math.round(Math.abs(L.migration) / 100) * 100)}`,
    marks: (d) => [{ at: d.migrationMean, label: 'CBS forecast', strong: true }],
    range: (d) => [d.migrationLo, d.migrationHi, 'CBS range, 19 in 20'],
  },
  {
    key: 'growth',
    title: 'Household growth among people already here',
    note: 'Ageing, leaving home, couples parting, against CBS’s forecast.',
    min: 0.5,
    max: 1.5,
    step: 0.05,
    value: (L) => (Math.abs(L.growth - 1) < 0.01 ? 'As CBS expects' : `${L.growth > 1 ? '+' : '−'}${Math.round(Math.abs(L.growth - 1) * 100)}%`),
    marks: () => [{ at: 1, label: 'CBS', strong: true }],
  },
  {
    key: 'alone',
    title: 'Households of one person in 2050',
    note: 'Each one more leaves a household of 2.8 people.',
    min: 0.38,
    max: 0.5,
    step: 0.001,
    value: (L) => `${(L.alone * 100).toFixed(1)}%`,
    marks: (d, m) => {
      const a = d.actual.find((x) => x.year === d.base)!
      return [
        { at: a.alone / a.households, label: 'Today' },
        { at: m.central.alone, label: 'CBS', strong: true },
      ]
    },
  },
  {
    key: 'hidden',
    title: 'Young adults who want to leave home',
    note: 'Aged 20 to 34, unable to find a home. Primos doesn’t count them.',
    min: 0,
    max: 1,
    step: 0.05,
    value: (L) => {
      const d = forecast.data!
      return L.hidden ? fmtK(L.hidden * d.youngAtHome * d.youngStuck) : 'None'
    },
    marks: (d) => [
      { at: 0, label: 'Primos', strong: true },
      { at: 1, label: `All ${fmtK(d.youngAtHome * d.youngStuck)}` },
    ],
  },
]

/** One lever: its name, value and note, and a track to drag along. `small` for the further three. */
export class LeverRow extends ForecastEl {
  private held = false
  private over = false
  constructor(
    box: Box,
    private spec: LeverSpec,
    private small = false,
  ) {
    super(box)
    const set = (mx: number) => {
      const v = this.valueAt(mx)
      if (forecast.levers && v !== forecast.levers[this.spec.key]) setLevers({ [this.spec.key]: v } as Partial<Levers>)
    }
    this.interaction = {
      cursor: 'ew-resize',
      hover: (on) => {
        this.over = on
        this.invalidate()
      },
      grab: (mx, my) => {
        if (my < this.trackY() - 20 || my > this.trackY() + 20) return false
        this.held = true
        set(mx)
        return true
      },
      drag: (mx) => set(mx),
      release: () => {
        this.held = false
        this.invalidate()
      },
      click: () => {},
    }
  }
  private x0 = () => 10
  private x1 = () => this.w - 10
  private trackY = () => this.h - 38
  private xOf = (v: number) => this.x0() + ((v - this.spec.min) / (this.spec.max - this.spec.min)) * (this.x1() - this.x0())
  private valueAt(mx: number) {
    const s = this.spec
    const t = Math.max(0, Math.min(1, (mx - this.x0()) / (this.x1() - this.x0())))
    return Math.round((s.min + t * (s.max - s.min)) / s.step) * s.step
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const L = forecast.levers
    const d = forecast.data
    const m = forecast.model
    if (!L || !d || !m) return
    const s = this.spec
    const big = !this.small
    ctx.fillStyle = C.paper
    ctx.fillRect(0, 0, this.w, this.h)
    say(ctx, s.title, 0, big ? 22 : 19, sans(700, big ? 20 : 17), C.ink)
    say(ctx, s.value(L), this.w, big ? 24 : 21, look.value(big ? 26 : 21), BLUE, 'right')
    say(ctx, s.note, 0, big ? 46 : 41, sans(400, big ? 15 : 14), C.ink3)
    const ty = this.trackY()
    const x0 = this.x0()
    const x1 = this.x1()
    const bh = big ? 12 : 10
    const kx = this.xOf(L[s.key])
    // the track: the film's sky end to end, cyan to pink, on both sides of the knob from the start
    const g = ctx.createLinearGradient(x0, 0, x1, 0)
    g.addColorStop(0, SKY_FROM)
    g.addColorStop(0.5, SKY_MID)
    g.addColorStop(1, SKY_TO)
    const bar = () => {
      ctx.beginPath()
      ctx.roundRect(x0, ty - bh / 2, x1 - x0, bh, bh / 2)
    }
    bar()
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(17, 18, 20, 0.14)'
    ctx.lineWidth = 1
    ctx.stroke()
    // CBS's range, bracketed under the track
    if (s.range) {
      const [a, b, label] = s.range(d)
      const ry = ty + bh / 2 + 5
      ctx.fillStyle = C.axis
      ctx.fillRect(this.xOf(a), ry, this.xOf(b) - this.xOf(a), 1)
      ctx.fillRect(this.xOf(a), ry - 4, 1, 5)
      ctx.fillRect(this.xOf(b) - 1, ry - 4, 1, 5)
      say(ctx, label, this.xOf(b), ty + 30, sans(400, 13), C.ink3, 'right')
    }
    // marks, as notches through the track, labelled below
    for (const mk of s.marks(d, m)) {
      const mx = this.xOf(mk.at)
      ctx.fillStyle = mk.strong ? C.ink2 : 'rgba(17, 18, 20, 0.35)'
      ctx.fillRect(Math.round(mx) - 0.5, ty - bh / 2 - 4, 1.5, bh + 8)
      say(ctx, mk.label, mx, ty + 30, sans(mk.strong ? 600 : 400, 13), mk.strong ? C.ink2 : C.ink3, mk.at <= s.min ? 'left' : mk.at >= s.max ? 'right' : 'center')
    }
    // the knob, ringed in the colour it sits on
    const t = (kx - x0) / (x1 - x0)
    const kr = (big ? 12 : 10) + (this.held ? 2 : this.over ? 1 : 0)
    ctx.beginPath()
    ctx.arc(kx, ty, kr + 1, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(17, 18, 20, 0.12)'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(kx, ty, kr, 0, Math.PI * 2)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.lineWidth = 3
    ctx.strokeStyle = skyAt(Math.max(0, Math.min(1, t)))
    ctx.beginPath()
    ctx.arc(kx, ty, kr - 3.5, 0, Math.PI * 2)
    ctx.stroke()
    ctx.lineWidth = 1
    ctx.strokeStyle = 'rgba(17, 18, 20, 0.3)'
    ctx.beginPath()
    ctx.arc(kx, ty, kr, 0, Math.PI * 2)
    ctx.stroke()
  }
}

/** "More assumptions": shows or hides the three further levers. */
export class MoreToggle extends ForecastEl {
  constructor(box: Box) {
    super(box)
    this.interaction = { cursor: 'pointer', click: () => toggleMore(), hover: () => this.invalidate() }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const L = forecast.levers
    const m = forecast.model
    if (!L || !m) return
    const c = m.central
    const changed = [Math.abs(L.growth - 1) > 0.01, Math.abs(L.alone - c.alone) > 0.001, L.hidden > 0].filter(Boolean).length
    ctx.fillStyle = C.paper
    ctx.fillRect(0, 0, this.w, this.h)
    const s = forecast.more ? 'Fewer assumptions' : `More assumptions${changed ? ` (${changed} changed)` : ''}`
    say(ctx, s, 0, 20, sans(600, 16), BLUE)
    const w = width(ctx, s, sans(600, 16))
    // a small chevron, turning
    const k = moreLevel()
    ctx.save()
    ctx.translate(w + 14, 15)
    ctx.rotate(Math.PI * k)
    ctx.beginPath()
    ctx.moveTo(-4, -2)
    ctx.lineTo(0, 2)
    ctx.lineTo(4, -2)
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.restore()
    if (this.hovered) {
      ctx.fillStyle = BLUE
      ctx.fillRect(0, 26, w, 1)
    }
  }
}

/** Two figures beside the levers: homes short in 2030, and the pace that would reach 2% in 2031. */
export class KeyFigures extends ForecastEl {
  protected draw(ctx: CanvasRenderingContext2D) {
    const r = forecast.run
    const d = forecast.data
    if (!r || !d) return
    ctx.fillStyle = C.paper
    ctx.fillRect(0, 0, this.w, this.h)
    const i = r.years.indexOf(2030)
    const short = r.shortage[i]
    const blocks: [string, string, string][] = [
      [short > 0 ? fmtK(short) : 'None', 'homes short in 2030', short > 0 ? `${(r.pct[i] * 100).toFixed(1)}% of all homes; ${fmtK(d.shortage)} now` : `down from ${fmtK(d.shortage)} now`],
      forecast.needed == null
        ? ['Out of reach', '2% in 2031', 'building can’t speed up that fast']
        : [fmt(forecast.needed), 'homes a year for 2% in 2031', `from 2028; the record is ${fmt(d.netRecord.net)} (${d.netRecord.year})`],
    ]
    kicker(ctx, 'What it means', 0, 12)
    const fs = look.figSize
    const step = fs + 106
    blocks.forEach(([big, what, sub], k) => {
      const y = 30 + k * step
      ctx.fillStyle = k ? C.rule : C.ink
      ctx.fillRect(0, y, this.w, k ? 1 : 1.5)
      const by = y + 16 + fs * 0.74
      say(ctx, big, -3, by, look.fig(fs), look.figColor(k), 'left', look.figTrack)
      say(ctx, what, 0, by + 34, sans(700, 18), C.ink)
      wrapText(ctx, sub, sans(400, 15), this.w)
        .slice(0, 2)
        .forEach((line, i) => say(ctx, line, 0, by + 58 + i * 20, sans(400, 15), C.ink3))
    })
  }
}

// --- the method, behind "How do we know?" ----------------------------------------------------------------

/** How the model works, whether it gives Primos's answers, and how it would have done since 2018. */
export class MethodView extends ForecastEl {
  protected draw(ctx: CanvasRenderingContext2D) {
    const m = forecast.model
    const cal = forecast.calibration
    const bt = forecast.backtest
    if (!m || !cal || !bt) return
    ctx.fillStyle = C.paper
    ctx.fillRect(0, 0, this.w, this.h)
    const gap = 56
    const colW = (this.w - 2 * gap) / 3
    const para = (text: string, x: number, y: number) => {
      const lines = wrapText(ctx, text, serif(400, 15.5), colW)
      lines.forEach((l, i) => say(ctx, l, x, y + i * 22, serif(400, 15.5), C.ink2))
      return y + lines.length * 22 + 12
    }

    // 1. the sum
    kicker(ctx, 'The sum', 0, 12)
    const sum = ['Next year’s shortage', '= this year’s', '+ new households', `+ ${fmt(m.k)} a year of other demand`, '− homes added']
    sum.forEach((s, i) => say(ctx, s, 0, 50 + i * 30, serif(400, 21), C.ink))
    let y = 50 + sum.length * 30 + 14
    y = para('It is the arithmetic Primos itself rests on. The shortage starts at Primos’s 384,000 on 1 January 2026; households start at CBS’s count that day, and grow as CBS’s forecast says.', 0, y)
    y = para(`Primos’s demand grows faster than CBS’s households: it rests on its own population forecast and its own count of who needs a home. The ${fmt(m.k)} a year stands for that gap, fitted so the model gives Primos’s own answers.`, 0, y)
    para('The fan is CBS’s range for households, mostly migration, with the usual scatter of building around any pace.', 0, y)

    // 2. calibration
    const cx = colW + gap
    kicker(ctx, 'At Primos’s inputs, Primos’s answers', cx, 12)
    say(ctx, 'Homes a year', cx, 46, sans(600, 12.5), C.ink2)
    say(ctx, 'Primos', cx + colW * 0.4, 46, sans(600, 12.5), C.ink2)
    say(ctx, 'This model', cx + colW, 46, sans(600, 12.5), C.ink2, 'right')
    ctx.fillStyle = C.ink2
    ctx.fillRect(cx, 54, colW, 1)
    cal.forEach((c, i) => {
      const yy = 86 + i * 58
      say(ctx, fmt(c.pace), cx, yy, sans(500, 18), C.ink)
      say(ctx, `${c.pct}% in ${c.year}`, cx + colW * 0.4, yy, sans(400, 15), C.ink)
      say(ctx, c.model == null ? 'never' : `${c.pct}% by ${monthYear(c.model)}`, cx + colW, yy, sans(600, 15), BLUE, 'right')
      say(ctx, wrapText(ctx, c.what, sans(400, 12), colW)[0], cx, yy + 19, sans(400, 12), C.ink3)
      ctx.fillStyle = C.rule
      ctx.fillRect(cx, yy + 32, colW, 1)
    })
    para('Primos’s scenarios assume each pace from 2026; on the page the model also builds in the homes already under way, and the limit on how fast building can speed up: 20,000 a year more at most.', cx, 86 + cal.length * 58 + 10)

    // 3. the backtest
    const bx = 2 * (colW + gap)
    kicker(ctx, 'Had it run since 2018', bx, 12)
    const top = 40
    const h = 220
    const x = d3.scaleLinear([bt[0].year, bt[bt.length - 1].year], [bx + 36, bx + colW - 4])
    const yv = d3.scaleLinear([200000, 500000], [top + h, top])
    for (const v of [200000, 300000, 400000, 500000]) {
      ctx.fillStyle = v === 200000 ? C.ink2 : GRID
      ctx.fillRect(bx + 36, Math.round(yv(v)), colW - 40, 1)
      say(ctx, `${v / 1000}k`, bx + 28, yv(v) + 4, sans(400, 11.5), C.ink3, 'right')
    }
    for (const yr of [2018, 2022, 2026]) say(ctx, String(yr), x(yr), top + h + 18, sans(400, 11.5), C.ink2, 'center')
    const plot = (k: 'primos' | 'model', color: string, w: number, dash: number[]) => {
      ctx.beginPath()
      bt.forEach((p, i) => (i ? ctx.lineTo(x(p.year), yv(p[k])) : ctx.moveTo(x(p.year), yv(p[k]))))
      ctx.strokeStyle = color
      ctx.lineWidth = w
      ctx.setLineDash(dash)
      ctx.stroke()
      ctx.setLineDash([])
    }
    plot('primos', C.ink, 1.75, [])
    plot('model', BLUE, 1.75, [4, 3])
    const lastB = bt[bt.length - 1]
    say(ctx, 'Primos counted', x(lastB.year), yv(lastB.primos) + 18, sans(600, 12), C.ink, 'right')
    say(ctx, 'The model', x(lastB.year), yv(lastB.model) - 10, sans(600, 12), BLUE, 'right')
    const miss = bt.map((p) => p.model - p.primos)
    const worst = miss[miss.length - 1]
    const early = Math.max(...miss.slice(0, 6).map(Math.abs))
    para(
      `From Primos’s 2018 count, with the households and homes actually added each year. It stays within ${fmtK(early)} of Primos to 2023, then runs high: CBS counted 104,000 new households in 2024, more than Primos counted as new demand. By 2026 it is ${fmtK(Math.abs(worst))} ${worst > 0 ? 'over' : 'under'}. Migration years are where any such model misses, which is why the forecast is a fan.`,
      bx,
      top + h + 46,
    )
  }
}
