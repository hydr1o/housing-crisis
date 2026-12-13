import { alpha, El } from '../page/elements'
import { focus } from './canvas/focus'
import { BURDEN, BY_KIND, INDEX_1996, INFLATION, REACTIONS, RISE } from './rent-data'

/**
 * Visual 7, rent. The left page is a photograph: a long white block of rented homes low along the
 * page under a deep sky (scripts/images/socialhousing.py), RENT in very tall, narrow capitals, the
 * story, and two figures in white. The right page is white: two figures over the same block, cut
 * from its sky. The figures are plain on purpose (lines, columns, bars), each with one accent:
 * red is rent.
 */

type Box = { x: number; y: number; w: number; h: number }

export const R = {
  white: '#FFFFFF',
  ink: '#15181d',
  ink2: '#4a4f57',
  ink3: '#7d828a',
  rule: '#d6d7da',
  faint: '#ececee',
  red: '#C0222A',
  redDeep: '#8E1219',
  redSoft: 'rgba(192, 34, 42, 0.1)',
  rise: '#a7acb3',
}

/** The colours a figure draws in: on the white page, or in white on the photograph's sky. */
export interface Tone {
  ink: string
  ink2: string
  ink3: string
  faint: string
  /** what a figure lights, and the share a renter pays */
  accent: string
  /** the share others pay */
  muted: string
}
export const PAPER: Tone = { ink: R.ink, ink2: R.ink2, ink3: R.ink3, faint: R.faint, accent: R.red, muted: R.ink2 }
export const SKY: Tone = {
  ink: '#FFFFFF',
  ink2: 'rgba(255, 255, 255, 0.86)',
  ink3: 'rgba(255, 255, 255, 0.72)',
  faint: 'rgba(255, 255, 255, 0.2)',
  accent: '#FFFFFF',
  muted: 'rgba(255, 255, 255, 0.5)',
}

export const ARCH = (weight: number, size: number) => `${weight} ${size}px "Archivo"`
export const NARROW = (weight: number, size: number) => `${weight} ${size}px "Archivo Narrow"`
export const NEWS7 = (weight: number, size: number, italic = false) => `${italic ? 'italic ' : ''}${weight} ${size}px "Newsreader"`
export const CAPS = (size: number) => `400 ${size}px "Six Caps"`

export const fmt = (n: number) => Math.round(n).toLocaleString('en-GB')
export const pct = (n: number) => `${n.toFixed(1)}%`

export const measure = document.createElement('canvas').getContext('2d')!

export function wrap(text: string, font: string, w: number): string[] {
  measure.font = font
  const out: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (line && measure.measureText(next).width > w) {
        out.push(line)
        line = word
      } else line = next
    }
    out.push(line)
  }
  return out
}

export function say(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
  ctx.font = font
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = color
  ctx.fillText(s, x, y)
}

/**
 * A tooltip: a small white card, a title and label–value rows. `clamp` keeps it between two heights
 * (a row of a figure); otherwise it stays within the figure's box.
 */
export function tip(ctx: CanvasRenderingContext2D, px: number, py: number, title: string, rows: [string, string][], bounds: { w: number; h: number }, clamp?: { top: number; bottom: number }, draw = true) {
  const pad = 9
  const TF = ARCH(700, 12.5)
  const LF = ARCH(500, 12)
  const VF = ARCH(700, 12.5)
  ctx.font = TF
  let tw = ctx.measureText(title).width
  ctx.font = LF
  const lw = Math.max(0, ...rows.map((r) => ctx.measureText(r[0]).width))
  ctx.font = VF
  const vw = Math.max(0, ...rows.map((r) => ctx.measureText(r[1]).width))
  tw = Math.max(tw, rows.length ? lw + 16 + vw : 0)
  const bw = tw + pad * 2
  const bh = pad * 2 + 12 + rows.length * 18
  let x = px + 12
  if (x + bw > bounds.w + 30) x = px - 12 - bw
  const lo = clamp ? clamp.top : -20
  const hi = clamp ? clamp.bottom - bh : bounds.h - bh + 20
  const y = Math.max(lo, Math.min(hi, py - bh / 2))
  const box = { x, y, w: bw, h: bh }
  if (!draw) return box
  ctx.beginPath()
  ctx.roundRect(x, y, bw, bh, 5)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = 'rgba(21, 24, 29, 0.14)'
  ctx.lineWidth = 1
  ctx.stroke()
  say(ctx, title, x + pad, y + pad + 10, TF, '#15181d')
  rows.forEach(([l, v], i) => {
    const ry = y + pad + 12 + 15 + i * 18
    say(ctx, l, x + pad, ry, LF, '#5b616b')
    say(ctx, v, x + bw - pad, ry, VF, '#15181d', 'right')
  })
  return box
}

// --- the title ---------------------------------------------------------------------------------------

/**
 * A word in very tall, narrow capitals, sized so its capitals fill the box's height exactly. With
 * `grow`, it starts squat and stretches up from its baseline to full height when its spread opens.
 */
export class TallWord extends El {
  private k = 1
  constructor(box: Box, private word: string, private color = R.white, grow?: { clock: { at(time: number): number }; from: number; dur: number; k0: number }) {
    super(box)
    if (grow) {
      this.k = grow.k0
      this.ambient = (time) => {
        const u = Math.max(0, Math.min(1, (grow.clock.at(time) - grow.from) / grow.dur))
        // ease in and out: a slow start, a long stretch, a soft landing
        const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
        const k = grow.k0 + (1 - grow.k0) * e
        if (k === this.k) return false
        this.k = k
        return true
      }
    }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    measure.font = CAPS(100)
    const m = measure.measureText(this.word)
    const cap = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent || 70
    ctx.font = CAPS((100 * this.h) / cap)
    const mm = ctx.measureText(this.word)
    ctx.fillStyle = this.color
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    if (this.k !== 1) {
      ctx.translate(0, this.h)
      ctx.scale(1, this.k)
      ctx.translate(0, -this.h)
    }
    ctx.fillText(this.word, mm.actualBoundingBoxLeft, mm.actualBoundingBoxAscent)
  }
}

// --- a figure: its head, and what the pointer and the page light ---------------------------------

export interface Head {
  title: string
  sub: string
  source: string
}

/**
 * A figure on the white page: a rule, the title, a line or two of what it shows and its source;
 * below, the figure itself, from `top`. Keeps what the pointer is over, and what the page has lit
 * through `focus`.
 */
export abstract class Figure<T> extends El {
  protected hot: T | null = null
  protected lit: string[] = []
  /** the keys this figure has asked about while drawing: only changes to these redraw it */
  private asked = new Set<string>()
  protected top: number
  /** where the pointer last was, for clicks (which carry no position) */
  protected px = 0
  protected py = 0
  private sub: string[]
  constructor(box: Box, private head: Head, protected t: Tone = PAPER) {
    super(box)
    this.bleed = 60
    measure.font = ARCH(500, 11.5)
    const sw = measure.measureText(head.source).width
    this.sub = wrap(head.sub, ARCH(400, 13.5), box.w - sw - 24)
    this.top = 50 + this.sub.length * 18 + 16
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
        if (!on && this.hot !== null) {
          this.hot = null
          focus.set(null)
          this.hotChanged()
        }
      },
      move: (x, y) => {
        this.px = x
        this.py = y
        const hot = this.pick(x, y)
        if (JSON.stringify(hot) !== JSON.stringify(this.hot)) {
          focus.set(hot === null ? null : this.keysOf(hot))
          this.hot = hot
          this.hotChanged()
        }
      },
      click: () => this.press(),
    }
    focus.on((keys) => {
      const touches = (ks: string[]) => ks.some((k) => this.asked.has(k))
      const was = touches(this.lit)
      this.lit = keys ?? []
      if (was || touches(this.lit)) this.invalidate()
    })
  }
  /** What the pointer is over changed. Figures whose hover marks are costly to redraw override this. */
  protected hotChanged() {
    this.invalidate()
  }
  /** a click, at (px, py); figures with controls take it */
  protected press() {}
  protected abstract pick(x: number, y: number): T | null
  protected abstract keysOf(t: T): string[]
  protected abstract body(ctx: CanvasRenderingContext2D): void
  protected isLit(...keys: string[]) {
    for (const k of keys) this.asked.add(k)
    return this.lit.some((k) => keys.includes(k))
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = this.t.ink
    ctx.fillRect(0, 0, this.w, 2)
    say(ctx, this.head.title, 0, 30, ARCH(700, 19), this.t.ink)
    say(ctx, this.head.source, this.w, 30, ARCH(500, 11.5), this.t.ink3, 'right')
    this.sub.forEach((l, i) => say(ctx, l, 0, 52 + i * 18, ARCH(400, 13.5), this.t.ink2))
    this.body(ctx)
  }
}

// --- drawing shared by the figures -----------------------------------------------------------------

/** Horizontal gridlines, the lowest one darker, with their values at the plot's left edge. */
export function grid(ctx: CanvasRenderingContext2D, t: Tone, x0: number, x1: number, ticks: number[], y: (v: number) => number, label: (v: number) => string) {
  ticks.forEach((v, i) => {
    ctx.fillStyle = i === 0 ? t.ink3 : t.faint
    ctx.fillRect(x0, Math.round(y(v)), x1 - x0, 1)
    say(ctx, label(v), x0 - 8, y(v) + 4, ARCH(400, 11.5), t.ink3, 'right')
  })
}

export function polyline(ctx: CanvasRenderingContext2D, pts: [number, number][], color: string, width: number, dash: number[] = []) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.setLineDash(dash)
  ctx.beginPath()
  pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.stroke()
  ctx.setLineDash([])
}

/** A point on a line. */
export function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = color
  ctx.fill()
}

/** A dashed upright for the Affordable Rent Act, named at its top. */
export function lawLine(ctx: CanvasRenderingContext2D, t: Tone, x: number, y0: number, y1: number, lit: boolean, align: CanvasTextAlign = 'left') {
  ctx.strokeStyle = lit ? t.accent : t.ink2
  ctx.lineWidth = lit ? 1.5 : 1
  ctx.setLineDash([4, 3])
  ctx.beginPath()
  ctx.moveTo(Math.round(x) + 0.5, y0)
  ctx.lineTo(Math.round(x) + 0.5, y1)
  ctx.stroke()
  ctx.setLineDash([])
  say(ctx, 'Affordable Rent Act, 1 July 2024', align === 'left' ? x + 6 : x - 6, y0 + 9, ARCH(600, 11.5), lit ? t.accent : t.ink2, align)
}

/** A legend in one row: swatches (a block, or a line) and their names. */
export function legend(ctx: CanvasRenderingContext2D, t: Tone, x: number, y: number, items: { name: string; color: string; kind: 'block' | 'line' }[]) {
  for (const it of items) {
    if (it.kind === 'block') {
      ctx.fillStyle = it.color
      ctx.fillRect(x, y - 9, 10, 10)
    } else polyline(ctx, [[x, y - 4], [x + 18, y - 4]], it.color, 2)
    const sx = x + (it.kind === 'block' ? 16 : 24)
    say(ctx, it.name, sx, y, ARCH(500, 12.5), t.ink2)
    ctx.font = ARCH(500, 12.5)
    x = sx + ctx.measureText(it.name).width + 22
  }
}

/** Index of the nearest of `n` evenly spaced points from x0 to x1, or null off the plot. */
export function nearest(x: number, x0: number, x1: number, n: number) {
  if (x < x0 - 24 || x > x1 + 24) return null
  return Math.max(0, Math.min(n - 1, Math.round(((x - x0) / (x1 - x0)) * (n - 1))))
}

// --- 1. rents against prices -----------------------------------------------------------------------

const INFL = new Map(INFLATION)
const RISE_OF = new Map(RISE)

/** Rents and consumer prices since 1996, both 1996 = 100: two lines, the gap between them shaded. */
export class RentIndex extends Figure<number> {
  private g() {
    const x0 = 40
    const x1 = this.w - 150
    const y0 = this.top + 36
    const y1 = this.h - 26
    const n = INDEX_1996.length
    return { x0, x1, y0, y1, n, x: (i: number) => x0 + (i * (x1 - x0)) / (n - 1), y: (v: number) => y1 - ((v - 100) / 130) * (y1 - y0) }
  }
  protected pick(px: number) {
    const { x0, x1, n } = this.g()
    return nearest(px, x0, x1, n)
  }
  protected keysOf(i: number) {
    return [`v7r-year-${INDEX_1996[i][0]}`]
  }
  protected body(ctx: CanvasRenderingContext2D) {
    const { x0, x1, y0, y1, n, x, y } = this.g()
    const lit = this.isLit('v7r-1996')
    grid(ctx, this.t, x0, x1, [100, 150, 200], y, (v) => String(v))
    INDEX_1996.forEach(([yr], i) => {
      if (yr % 5 === 0 || i === 0) say(ctx, String(yr), x(i), y1 + 18, ARCH(500, 11.5), this.t.ink2, 'center')
    })
    const rent = INDEX_1996.map(([, r], i) => [x(i), y(r)] as [number, number])
    const prices = INDEX_1996.map(([, , p], i) => [x(i), y(p)] as [number, number])
    // the gap: how far rents ran ahead of prices
    ctx.beginPath()
    rent.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)))
    for (let i = prices.length - 1; i >= 0; i--) ctx.lineTo(prices[i][0], prices[i][1])
    ctx.closePath()
    ctx.fillStyle = lit ? 'rgba(192, 34, 42, 0.2)' : 'rgba(192, 34, 42, 0.1)'
    ctx.fill()
    if (this.hot !== null) {
      ctx.fillStyle = R.rule
      ctx.fillRect(Math.round(x(this.hot)), y0, 1, y1 - y0)
    }
    polyline(ctx, prices, R.ink, 2.5)
    polyline(ctx, rent, R.red, 3.5)
    const [, r1, p1] = INDEX_1996[n - 1]
    dot(ctx, x(n - 1), y(r1), 4.5, R.red)
    dot(ctx, x(n - 1), y(p1), 4, R.ink)
    say(ctx, `Rents +${Math.round(r1 - 100)}%`, x1 + 14, y(r1) + 5, ARCH(700, 14), R.red)
    say(ctx, `Prices +${Math.round(p1 - 100)}%`, x1 + 14, y(p1) + 5, ARCH(700, 14), R.ink)
    say(ctx, 'Index, 1996 = 100', x0 - 8, y0 - 6, ARCH(500, 11.5), this.t.ink3)
    if (this.hot !== null) {
      const [yr, r, p] = INDEX_1996[this.hot]
      dot(ctx, x(this.hot), y(r), 4.5, R.red)
      dot(ctx, x(this.hot), y(p), 4, R.ink)
      const rows: [string, string][] = [['Rents since 1996', `+${(r - 100).toFixed(1)}%`], ['Prices since 1996', `+${(p - 100).toFixed(1)}%`]]
      if (this.hot > 0) rows.push(['Rent increase, 1 July', pct(RISE_OF.get(yr)!)], ['Inflation that year', pct(INFL.get(yr)!)])
      tip(ctx, x(this.hot), y(r), String(yr), rows, this)
    }
  }
}

// --- 2. who raised rents most ----------------------------------------------------------------------

const KIND_STYLE: Record<string, { color: string; width: number; name: string }> = {
  social: { color: R.red, width: 3.5, name: 'Associations' },
  free: { color: R.ink, width: 2.5, name: 'Free sector' },
  otherRegulated: { color: R.rise, width: 2.5, name: 'Other regulated' },
}

/** The rent increase on 1 July by kind of rent, 2015–2026: one line each, named at its end. */
export class KindLines extends Figure<number> {
  private g() {
    const x0 = 34
    const x1 = this.w - 150
    const y0 = this.top + 34
    const y1 = this.h - 26
    const n = BY_KIND.years.length
    return { x0, x1, y0, y1, n, x: (c: number) => x0 + (c * (x1 - x0)) / (n - 1), y: (v: number) => y1 - (v / 6) * (y1 - y0) }
  }
  protected pick(x: number) {
    const { x0, x1, n } = this.g()
    return nearest(x, x0, x1, n)
  }
  protected keysOf(c: number) {
    return [`v7r-year-${BY_KIND.years[c]}`]
  }
  protected body(ctx: CanvasRenderingContext2D) {
    const { x0, x1, y0, y1, n, x, y } = this.g()
    const held = this.isLit('v7r-hold')
    grid(ctx, this.t, x0, x1, [0, 2, 4, 6], y, (v) => `${v}%`)
    BY_KIND.years.forEach((yr, c) => say(ctx, `’${String(yr).slice(2)}`, x(c), y1 + 18, ARCH(500, 11.5), this.t.ink2, 'center'))
    lawLine(ctx, this.t, x(BY_KIND.years.indexOf(2024)), y0 - 26, y1, this.isLit('v7r-law'), 'right')
    if (this.hot !== null) {
      ctx.fillStyle = R.rule
      ctx.fillRect(Math.round(x(this.hot)), y0, 1, y1 - y0)
    }
    // the lines, the accent last so it sits on top
    const rows = ['otherRegulated', 'free', 'social'].map((k) => BY_KIND.rows.find((r) => r.key === k)!)
    for (const row of rows) {
      const st = KIND_STYLE[row.key]
      polyline(ctx, row.values.map((v, c) => [x(c), y(v)] as [number, number]), st.color, st.width)
      dot(ctx, x(n - 1), y(row.values[n - 1]), st.width + 0.5, st.color)
      if (this.hot !== null) dot(ctx, x(this.hot), y(row.values[this.hot]), st.width + 0.5, st.color)
    }
    // the two years social rents were held almost still
    const social = BY_KIND.rows.find((r) => r.key === 'social')!
    for (const yr of [2021, 2023]) {
      const c = BY_KIND.years.indexOf(yr)
      const v = social.values[c]
      if (held) {
        ctx.strokeStyle = R.red
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.arc(x(c), y(v), 9, 0, Math.PI * 2)
        ctx.stroke()
      }
      say(ctx, pct(v), x(c) - 9, y(v) + 4, ARCH(700, 11.5), R.red, 'right')
    }
    // names at the ends, kept apart
    const ends = rows.map((row) => ({ row, ly: y(row.values[n - 1]) })).sort((a, b) => a.ly - b.ly)
    for (let i = 1; i < ends.length; i++) ends[i].ly = Math.max(ends[i].ly, ends[i - 1].ly + 17)
    const mid = (ends[0].ly + ends[ends.length - 1].ly) / 2
    const centre = ends.map((e) => y(e.row.values[n - 1])).reduce((a, b) => a + b, 0) / ends.length
    for (const e of ends) {
      const st = KIND_STYLE[e.row.key]
      const ly = e.ly + (centre - mid)
      say(ctx, `${st.name} ${pct(e.row.values[n - 1])}`, x1 + 12, ly + 4, ARCH(700, 12.5), st.color === R.rise ? R.ink2 : st.color)
    }
    if (this.hot !== null) {
      const c = this.hot
      tip(ctx, x(c), y0 + 40, `1 July ${BY_KIND.years[c]}`, rows.slice().reverse().map((r) => [KIND_STYLE[r.key].name, pct(r.values[c])] as [string, string]), this)
    }
  }
}

// --- 3. what a home takes of an income -------------------------------------------------------------

/** Housing costs as a share of income, 2024: one bar for each kind of household. */
export class IncomeShare extends Figure<number> {
  private g() {
    const lw = 200
    const rowH = 36
    return { lw, rowH, bx: lw, bw: this.w - lw - 44, y: (i: number) => this.top + 10 + i * rowH }
  }
  protected pick(_x: number, y: number) {
    const { rowH } = this.g()
    const i = Math.floor((y - this.top - 10) / rowH)
    return i >= 0 && i < BURDEN.length ? i : null
  }
  protected keysOf(i: number) {
    return [`v7r-burden-${BURDEN[i].key}`]
  }
  protected body(ctx: CanvasRenderingContext2D) {
    const { lw, rowH, bx, bw, y } = this.g()
    const any = this.hot !== null || this.isLit(...BURDEN.map((b) => `v7r-burden-${b.key}`))
    BURDEN.forEach((b, i) => {
      const on = this.hot === i || this.isLit(`v7r-burden-${b.key}`)
      const renter = b.key !== 'owners' && b.key !== 'all'
      const ty = y(i) + rowH / 2
      ctx.globalAlpha = alpha(any && !on ? 0.4 : 1)
      say(ctx, b.label, 0, ty + 4, ARCH(on ? 700 : 500, 13), this.t.ink)
      ctx.fillStyle = renter ? this.t.accent : this.t.muted
      const len = (b.share / 50) * bw
      ctx.fillRect(bx, ty - 7, len, 14)
      say(ctx, `${Math.round(b.share)}%`, bx + len + 8, ty + 5, NARROW(700, 15), this.t.ink)
      ctx.globalAlpha = alpha(1)
    })
    void lw
    if (this.hot !== null) {
      const b = BURDEN[this.hot]
      tip(ctx, bx + (b.share / 50) * bw, y(this.hot) + rowH / 2, b.label, [['Housing costs, share of income', pct(b.share)]], this)
    }
  }
}

// --- 4. reactions to one listing -------------------------------------------------------------------

/** Quarters counted from Q1 2021. */
const quarter = (label: string) => {
  const [q, yr] = label.split(' ')
  return (Number(yr) - 2021) * 4 + Number(q.slice(1)) - 1
}

/**
 * Reactions per free-sector listing on Pararius, for the quarters confirmed: columns on a true time
 * axis, so the gaps between them show.
 */
export class Reactions extends Figure<number> {
  private g() {
    const x0 = 0
    const x1 = this.w
    const y0 = this.top + 40
    const y1 = this.h - 64
    const qw = (x1 - x0) / 24
    return { x0, x1, y0, y1, qw, x: (q: number) => x0 + (q + 0.5) * qw, y: (v: number) => y1 - (v / 50) * (y1 - y0) }
  }
  protected pick(px: number, py: number) {
    const { x, qw, y0, y1 } = this.g()
    if (py < y0 - 30 || py > y1 + 30) return null
    const i = REACTIONS.findIndex(([l]) => Math.abs(px - x(quarter(l))) < qw)
    return i < 0 ? null : i
  }
  protected keysOf(i: number) {
    return i === 2 || i === 4 ? ['v7r-reactions'] : [`v7r-react-${i}`]
  }
  protected body(ctx: CanvasRenderingContext2D) {
    const { x0, x1, y0, y1, qw, x, y } = this.g()
    const lit = this.isLit('v7r-reactions')
    lawLine(ctx, this.t, x0 + quarter('Q3 2024') * qw, y0 - 30, y1, this.isLit('v7r-law'), 'right')
    ctx.fillStyle = this.t.ink3
    ctx.fillRect(x0, y1, x1 - x0, 1)
    for (let yr = 2021; yr <= 2026; yr++) {
      const sx = x0 + (yr - 2021) * 4 * qw
      ctx.fillStyle = this.t.ink3
      ctx.fillRect(Math.round(sx), y1, 1, 6)
      say(ctx, String(yr), sx + 2 * qw, y1 + 34, ARCH(500, 11.5), this.t.ink2, 'center')
    }
    const bw = Math.min(26, qw * 1.3)
    REACTIONS.forEach(([label, v], i) => {
      const on = this.hot === i || (lit && (i === 2 || i === 4))
      const cx = x(quarter(label))
      ctx.globalAlpha = alpha((this.hot !== null || lit) && !on ? 0.4 : 1)
      ctx.fillStyle = this.t.accent
      ctx.fillRect(cx - bw / 2, y(v), bw, y1 - y(v))
      say(ctx, String(v), cx, y(v) - 7, NARROW(700, 16), this.t.ink, 'center')
      say(ctx, label.split(' ')[0], cx, y1 + 17, ARCH(500, 11), this.t.ink3, 'center')
      ctx.globalAlpha = alpha(1)
    })
    const fy = y1 + 58
    say(ctx, 'Quarters without a confirmed figure are left out.', 0, fy, ARCH(400, 12), this.t.ink3)
    if (this.hot !== null) {
      const [label, v] = REACTIONS[this.hot]
      tip(ctx, x(quarter(label)) + bw / 2, y(v), label, [['Reactions per listing, average', String(v)]], this)
    }
  }
}

// --- the photograph --------------------------------------------------------------------------------

export const PHOTO = import.meta.env.BASE_URL + 'images/social/social-housing.webp'
/** The right half of the photograph with its sky taken away (scripts/images/socialhousing.py, step 7). */
const BLOCK = import.meta.env.BASE_URL + 'images/social/rent-block.webp'
const shared = new Map<string, Promise<HTMLImageElement>>()
export const load = (src: string) => {
  if (!shared.has(src))
    shared.set(src, new Promise((resolve, reject) => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => resolve(img)
      img.onerror = reject
      img.src = src
    }))
  return shared.get(src)!
}

/** The photo, edge to edge: `side` 0 draws the left half of the spread's image, 1 the right. */
export class SocialPhoto extends El {
  private img: HTMLImageElement | null = null
  constructor(box: Box, private side: 0 | 1) {
    super(box)
    load(PHOTO).then((img) => {
      this.img = img
      this.invalidate()
    })
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!this.img) return
    const half = this.img.naturalWidth / 2
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.img, this.side * half, 0, half, this.img.naturalHeight, 0, 0, this.w, this.h)
  }
}

/** The block of homes and its field, on the white page: the photograph's right half without its sky. */
export class BlockCutout extends El {
  private img: HTMLImageElement | null = null
  constructor(box: Box) {
    super(box)
    load(BLOCK).then((img) => {
      this.img = img
      this.invalidate()
    })
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!this.img) return
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.img, 0, 0, this.w, this.h)
  }
}
