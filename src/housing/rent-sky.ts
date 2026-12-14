import { alpha, El } from '../page/elements'
import { focus } from './canvas/focus'
import {
  ASSOCIATION_RENT,
  BY_KIND,
  CPI_1900,
  CUT_2023,
  FLOWS_2024_25,
  INDEX_1996,
  INFLATION,
  INVESTORS,
  OWNERS_2012,
  OWNERS_2026,
  PRIVATE_STOCK,
  REACTIONS,
  RENT_INDEX,
  RISE,
  RULES_2026,
  SOCIAL_MAX,
} from './rent-data'
import { ARCH, Figure, NARROW, NEWS7, PHOTO, dot, fmt, load, measure, nearest, pct, polyline, say, tip, wrap, type Head, type Tone } from './visual7'

/**
 * Visual 7, rent, drawn on the photograph's sky: every figure in white, at three levels (the
 * story, context, grids and fills), told apart by stroke and marker, with one accent that always
 * means the 2024 law and what followed. Versions A and B of the spread use these
 * (research/rent-spread-versions.md).
 */

type Box = { x: number; y: number; w: number; h: number }

export const WHITE = '#FFFFFF'
export const W55 = 'rgba(255, 255, 255, 0.55)'
export const W22 = 'rgba(255, 255, 255, 0.22)'
const INK_ON_ACCENT = '#15181d'

/** The colours of a figure on the sky, with the spread's accent. */
export function skyTone(accent: string): Tone {
  return { ink: WHITE, ink2: 'rgba(255, 255, 255, 0.86)', ink3: 'rgba(255, 255, 255, 0.7)', faint: W22, accent, muted: W55 }
}

const INFL = new Map(INFLATION)
const RISE_OF = new Map(RISE)

/** The law's date as an upright in the accent, named at its top. */
function lawMark(ctx: CanvasRenderingContext2D, t: Tone, x: number, y0: number, y1: number, lit: boolean, label = 'Affordable Rent Act, 1 July 2024', align: CanvasTextAlign = 'right') {
  ctx.strokeStyle = t.accent
  ctx.lineWidth = lit ? 2.5 : 1.5
  ctx.setLineDash([5, 4])
  ctx.beginPath()
  ctx.moveTo(Math.round(x) + 0.5, y0)
  ctx.lineTo(Math.round(x) + 0.5, y1)
  ctx.stroke()
  ctx.setLineDash([])
  if (label) say(ctx, label, align === 'right' ? x - 6 : x + 6, y0 + 10, ARCH(700, 12), t.accent, align)
}

/** Choices drawn as words, the chosen one underlined; returns their hit boxes. */
function choices(ctx: CanvasRenderingContext2D, t: Tone, right: number, y: number, labels: string[], chosen: number) {
  ctx.font = ARCH(700, 12.5)
  const ws = labels.map((l) => ctx.measureText(l).width)
  const gap = 18
  let x = right - ws.reduce((a, b) => a + b, 0) - gap * (labels.length - 1)
  const boxes: { x0: number; x1: number; y0: number; y1: number }[] = []
  labels.forEach((l, i) => {
    say(ctx, l, x, y, ARCH(700, 12.5), i === chosen ? t.ink : t.muted)
    if (i === chosen) {
      ctx.fillStyle = t.ink
      ctx.fillRect(x, y + 4, ws[i], 1.5)
    }
    boxes.push({ x0: x - 6, x1: x + ws[i] + 6, y0: y - 16, y1: y + 8 })
    x += ws[i] + gap
  })
  return boxes
}
const inBox = (b: { x0: number; x1: number; y0: number; y1: number }, x: number, y: number) => x >= b.x0 && x <= b.x1 && y >= b.y0 && y <= b.y1

/** Diagonal hatching inside a rectangle. */
function hatch(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, step = 7) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  ctx.beginPath()
  for (let d = -h; d < w; d += step) {
    ctx.moveTo(x + d, y + h)
    ctx.lineTo(x + d + h, y)
  }
  ctx.stroke()
  ctx.restore()
}

// --- rents against prices: a staircase -------------------------------------------------------------

/**
 * Rents since 1996 as a staircase (they change once a year, on 1 July) or a line, against consumer
 * prices as a smooth line; both 100 in 1996, the gap between them as mist.
 */
export class RentStairs extends Figure<number> {
  constructor(box: Box, head: Head, t: Tone, private form: 'steps' | 'line') {
    super(box, head, t)
  }
  private g() {
    const x0 = 36
    const x1 = this.w - 104
    const y0 = this.top + 24
    const y1 = this.h - 26
    const n = INDEX_1996.length
    const step = (x1 - x0) / n
    return { x0, x1, y0, y1, n, step, mid: (i: number) => x0 + (i + 0.5) * step, y: (v: number) => y1 - ((v - 100) / 130) * (y1 - y0) }
  }
  protected pick(px: number) {
    const { x0, x1, n } = this.g()
    if (px < x0 - 10 || px > x1 + 10) return null
    return Math.max(0, Math.min(n - 1, Math.floor(((px - x0) / (x1 - x0)) * n)))
  }
  protected keysOf(i: number) {
    return [`v7r-year-${INDEX_1996[i][0]}`]
  }
  protected body(ctx: CanvasRenderingContext2D) {
    const { x0, x1, y0, y1, n, step, mid, y } = this.g()
    const lit = this.isLit('v7r-1996')
    for (const v of [100, 150, 200]) {
      ctx.fillStyle = v === 100 ? this.t.muted : this.t.faint
      ctx.fillRect(x0, Math.round(y(v)), x1 - x0, 1)
      say(ctx, String(v), x0 - 8, y(v) + 4, ARCH(400, 11.5), this.t.ink3, 'right')
    }
    INDEX_1996.forEach(([yr], i) => {
      if (yr % 5 === 0) say(ctx, String(yr), mid(i), y1 + 18, ARCH(500, 11.5), this.t.ink2, 'center')
    })
    // rents: a tread a year, from one July to the next
    const rent: [number, number][] = []
    INDEX_1996.forEach(([, r], i) => {
      if (this.form === 'steps') {
        rent.push([x0 + i * step, y(r)], [x0 + (i + 1) * step, y(r)])
      } else rent.push([mid(i), y(r)])
    })
    const prices = INDEX_1996.map(([, , p], i) => [mid(i), y(p)] as [number, number])
    ctx.beginPath()
    rent.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)))
    for (let i = prices.length - 1; i >= 0; i--) ctx.lineTo(prices[i][0], prices[i][1])
    ctx.closePath()
    ctx.fillStyle = lit ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.14)'
    ctx.fill()
    polyline(ctx, prices, W55, 2)
    polyline(ctx, rent, WHITE, 3)
    const [, r1, p1] = INDEX_1996[n - 1]
    say(ctx, `Rents +${Math.round(r1 - 100)}%`, x1 + 10, y(r1) + 5, ARCH(700, 15), WHITE)
    say(ctx, `Prices +${Math.round(p1 - 100)}%`, x1 + 10, y(p1) + 5, ARCH(700, 15), this.t.ink3)
    say(ctx, '1996 = 100', x0, y0 - 8, ARCH(500, 11.5), this.t.ink3)
    if (this.hot !== null) {
      const [yr, r, p] = INDEX_1996[this.hot]
      ctx.fillStyle = W55
      ctx.fillRect(Math.round(mid(this.hot)), y0, 1, y1 - y0)
      dot(ctx, mid(this.hot), y(r), 4.5, WHITE)
      const rows: [string, string][] = [['Rents since 1996', `+${(r - 100).toFixed(1)}%`], ['Prices since 1996', `+${(p - 100).toFixed(1)}%`]]
      if (this.hot > 0) rows.push(['Rent rise, 1 July', pct(RISE_OF.get(yr)!)], ['Inflation that year', pct(INFL.get(yr)!)])
      tip(ctx, mid(this.hot), y(r), String(yr), rows, this)
    }
  }
}

/** Rents after inflation: the July index over consumer prices, 1959 = 100 (to 2025, the last year with prices). */
const CPI = new Map(CPI_1900)
const REAL: [number, number][] = RENT_INDEX.filter(([y]) => CPI.has(y)).map(([y, v]) => [y, (v / CPI.get(y)!) * CPI.get(1959)!])
/** Years whose July rent rise was below that year's inflation. */
const BEHIND = RENT_INDEX.filter(([y], i) => i > 0 && CPI.has(y) && CPI.has(y - 1) && RISE_OF.get(y)! < (CPI.get(y)! / CPI.get(y - 1)! - 1) * 100).map(([y]) => y)

/**
 * Rents since 1959, a step each July, on a scale where each step up the side is a multiple: as
 * charged (faint), and with inflation taken out (bold). Before inflation they went up every year;
 * after it, they mostly still did.
 */
export class LongStairs extends Figure<number> {
  private g() {
    const x0 = 54
    const x1 = this.w - 190
    const y0 = this.top + 44
    const y1 = this.h - 28
    const n = RENT_INDEX.length
    const step = (x1 - x0) / n
    const l0 = Math.log(80)
    const l1 = Math.log(2200)
    return { x0, x1, y0, y1, n, step, y: (v: number) => y1 - ((Math.log(v) - l0) / (l1 - l0)) * (y1 - y0) }
  }
  protected pick(px: number) {
    const { x0, x1, n } = this.g()
    if (px < x0 || px > x1) return null
    return Math.max(0, Math.min(n - 1, Math.floor(((px - x0) / (x1 - x0)) * n)))
  }
  protected keysOf(i: number) {
    return [`v7r-year-${RENT_INDEX[i][0]}`]
  }
  protected body(ctx: CanvasRenderingContext2D) {
    const { x0, x1, y0, y1, step, y } = this.g()
    const t = this.t
    for (const v of [100, 200, 500, 1000, 2000]) {
      ctx.fillStyle = v === 100 ? t.muted : t.faint
      ctx.fillRect(x0, Math.round(y(v)), x1 - x0, 1)
      say(ctx, fmt(v), x0 - 8, y(v) + 4, ARCH(400, 11.5), t.ink3, 'right')
    }
    RENT_INDEX.forEach(([yr], i) => {
      if (yr % 10 === 0) say(ctx, String(yr), x0 + (i + 0.5) * step, y1 + 18, ARCH(500, 11.5), t.ink2, 'center')
    })
    // the years rents rose less than prices: a mark under the bold staircase
    for (const yr of BEHIND) {
      const i = RENT_INDEX.findIndex(([y2]) => y2 === yr)
      ctx.fillStyle = 'rgba(255,255,255,0.16)'
      ctx.fillRect(x0 + i * step + 1, y0, step - 2, y1 - y0)
    }
    const stairs = (series: [number, number][]) => {
      const pts: [number, number][] = []
      series.forEach(([yr, v]) => {
        const i = RENT_INDEX.findIndex(([y2]) => y2 === yr)
        pts.push([x0 + i * step, y(v)], [x0 + (i + 1) * step, y(v)])
      })
      return pts
    }
    polyline(ctx, stairs(RENT_INDEX), W55, 2, [4, 3])
    polyline(ctx, stairs(REAL), WHITE, 3.5)
    const lastN = RENT_INDEX[RENT_INDEX.length - 1]
    const lastR = REAL[REAL.length - 1]
    say(ctx, `×${(lastN[1] / 100).toFixed(1)} as charged`, x1 + 12, y(lastN[1]) + 5, ARCH(700, 15), t.ink2)
    say(ctx, `to ${lastN[0]}`, x1 + 12, y(lastN[1]) + 22, ARCH(500, 12), t.ink3)
    say(ctx, `×${(lastR[1] / 100).toFixed(1)} after inflation`, x1 + 12, y(lastR[1]) + 5, ARCH(800, 15), WHITE)
    say(ctx, `to ${lastR[0]}, in ${lastR[0]} prices`, x1 + 12, y(lastR[1]) + 22, ARCH(500, 12), t.ink3)
    // the key
    let kx = x0
    const ky = y0 - 22
    polyline(ctx, [[kx, ky - 4], [kx + 24, ky - 4]], WHITE, 3.5)
    say(ctx, 'Rents after inflation', kx + 32, ky, ARCH(600, 12), WHITE)
    kx += 32 + 140
    polyline(ctx, [[kx, ky - 4], [kx + 24, ky - 4]], W55, 2, [4, 3])
    say(ctx, 'Rents as charged', kx + 32, ky, ARCH(600, 12), WHITE)
    kx += 32 + 116
    ctx.fillStyle = 'rgba(255,255,255,0.3)'
    ctx.fillRect(kx, ky - 11, 10, 12)
    say(ctx, `A year rents rose less than prices (${BEHIND.length} of ${REAL.length - 1})`, kx + 18, ky, ARCH(600, 12), WHITE)
  }

  /** The year under the pointer: a line, a dot on each staircase and a card, on a layer of their own. */
  readonly layer = new HoverLayer()
  constructor(box: Box, head: Head, t: Tone) {
    super(box, head, t)
    const { x0, y0, y1 } = this.g()
    this.layer.place({ x: this.x + x0, y: this.y + y0, w: 2, h: y1 - y0 })
  }
  protected hotChanged() {
    if (this.hot === null) return this.layer.place(null)
    const { x0, x1, y0, y1, step, y } = this.g()
    const i = this.hot
    const [yr, v] = RENT_INDEX[i]
    const real = REAL.find(([y2]) => y2 === yr)
    const cx = x0 + (i + 0.5) * step
    const rise = RISE_OF.get(yr)
    const infl = CPI.has(yr) && CPI.has(yr - 1) ? (CPI.get(yr)! / CPI.get(yr - 1)! - 1) * 100 : null
    const rows: [string, string][] = []
    if (rise !== undefined) rows.push(['Rents rose on 1 July', pct(rise)])
    if (infl !== null) rows.push(['Prices rose that year', pct(infl)])
    if (rise !== undefined && infl !== null) {
      const net = ((1 + rise / 100) / (1 + infl / 100) - 1) * 100
      rows.push(['After inflation', `${net >= 0 ? '+' : '−'}${Math.abs(net).toFixed(1)}%`])
    }
    if (!rows.length) rows.push(['Rents', 'the base year, 100'])
    if (infl === null && rise !== undefined) rows.push(['Prices', 'not yet published'])
    const ay = real ? y(real[1]) : y(v)
    const clamp = { top: y0, bottom: y1 }
    const box = tip(measure as CanvasRenderingContext2D, cx, ay - 70, String(yr), rows, { w: x1, h: this.h }, clamp, false)
    const bx0 = Math.min(cx - 8, box.x - 2)
    const bx1 = Math.max(cx + 8, box.x + box.w + 2)
    const by0 = Math.min(y0, box.y - 2)
    const by1 = Math.max(y1, box.y + box.h + 2)
    this.layer.place({ x: this.x + bx0, y: this.y + by0, w: bx1 - bx0, h: by1 - by0 }, (ctx) => {
      ctx.translate(-bx0, -by0)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)'
      ctx.fillRect(Math.round(cx) - 0.75, y0, 1.5, y1 - y0)
      dot(ctx, cx, y(v), 4, WHITE)
      if (real) dot(ctx, cx, y(real[1]), 5.5, WHITE)
      tip(ctx, cx, ay - 70, String(yr), rows, { w: x1, h: this.h }, clamp)
    })
  }
}

// --- the rule: points and the rent they allow ------------------------------------------------------

type Band = 'social' | 'mid' | 'free'

/**
 * Points above, euros below. Three bands of points (social up to 143, mid-rent to 186, free above),
 * and below them the highest rent each band allows, joined to its cut-point; the average rent
 * associations charge is marked on the euro scale. A switch shows the rule before 1 July 2024, when
 * everything above 143 points was free.
 */
export class RentRuler extends Figure<Band | 'avg'> {
  before = false
  private boxes: { x0: number; x1: number; y0: number; y1: number }[] = []
  private g() {
    const x0 = 0
    const x1 = this.w
    const ptsY = this.top + 60
    const bandH = 56
    const eurY = ptsY + bandH + 70
    const P = (p: number) => x0 + (p / 250) * (x1 - x0)
    const E = (e: number) => x0 + (e / 1600) * (x1 - x0)
    return { x0, x1, ptsY, bandH, eurY, P, E }
  }
  private bands(): { key: Band; from: number; to: number }[] {
    return this.before
      ? [
          { key: 'social', from: 0, to: 143 },
          { key: 'free', from: 143, to: 250 },
        ]
      : [
          { key: 'social', from: 0, to: 143 },
          { key: 'mid', from: 143, to: 186 },
          { key: 'free', from: 186, to: 250 },
        ]
  }
  protected press() {
    this.boxes.forEach((b, i) => {
      if (inBox(b, this.px, this.py)) {
        this.before = i === 1
        this.invalidate()
      }
    })
  }
  protected pick(px: number, py: number): Band | 'avg' | null {
    const { ptsY, bandH, eurY, P, E } = this.g()
    if (Math.abs(py - eurY) < 18 && Math.abs(px - E(ASSOCIATION_RENT)) < 14) return 'avg'
    if (py < ptsY || py > ptsY + bandH) return null
    for (const b of this.bands()) if (px >= P(b.from) && px < P(b.to)) return b.key
    return null
  }
  protected keysOf(b: Band | 'avg') {
    return b === 'mid' ? ['v7r-law'] : b === 'social' ? ['v7r-cap'] : [`v7r-band-${b}`]
  }
  protected body(ctx: CanvasRenderingContext2D) {
    const { x0, x1, ptsY, bandH, eurY, P, E } = this.g()
    const t = this.t
    this.boxes = choices(ctx, t, this.w, this.top + 4, ['Since 1 July 2024', 'Before'], this.before ? 1 : 0)
    // the points scale
    say(ctx, 'Points', x0, ptsY - 32, ARCH(700, 12), t.ink3)
    // the points themselves, a dot for every five, red at none to green at the most
    for (let p = 0; p <= 250; p += 5) {
      const u = p / 250
      dot(ctx, Math.min(x1 - 6, Math.max(x0 + 6, P(p))), ptsY - 14, 2.4 + 2.6 * u, ramp(u))
    }
    for (const b of this.bands()) {
      const bx = P(b.from)
      const bw = P(b.to) - bx
      const on = this.hot === b.key || (b.key === 'mid' && this.isLit('v7r-law')) || (b.key === 'social' && this.isLit('v7r-cap'))
      if (b.key === 'social') {
        ctx.fillStyle = on ? 'rgba(255, 255, 255, 0.34)' : 'rgba(255, 255, 255, 0.2)'
        ctx.fillRect(bx, ptsY, bw - 2, bandH)
      } else if (b.key === 'mid') {
        ctx.fillStyle = t.accent
        ctx.globalAlpha = alpha(on ? 1 : 0.88)
        ctx.fillRect(bx, ptsY, bw - 2, bandH)
        ctx.globalAlpha = alpha(1)
      } else {
        hatch(ctx, bx, ptsY, bw, bandH, on ? 'rgba(255, 255, 255, 0.6)' : 'rgba(255, 255, 255, 0.34)')
      }
      const name = b.key === 'social' ? 'Social rent' : b.key === 'mid' ? 'Mid-rent' : 'Free sector'
      const range = b.key === 'social' ? 'up to 143' : b.key === 'mid' ? '144 to 186' : this.before ? 'above 143' : 'above 186'
      const ink = b.key === 'mid' ? INK_ON_ACCENT : WHITE
      say(ctx, name, bx + 12, ptsY + 24, ARCH(800, 16), ink)
      say(ctx, range, bx + 12, ptsY + 43, ARCH(500, 12.5), ink)
    }
    ;[0, 50, 100, 150, 200, 250].forEach((p) => say(ctx, String(p), P(p), ptsY + bandH + 16, ARCH(400, 11), t.ink3, p === 0 ? 'left' : p === 250 ? 'right' : 'center'))
    // the euro scale
    ctx.fillStyle = t.muted
    ctx.fillRect(x0, eurY, x1 - x0, 1.5)
    for (let e = 0; e <= 1500; e += 500) {
      ctx.fillRect(Math.round(E(e)), eurY, 1, 6)
      say(ctx, `€${fmt(e)}`, E(e), eurY + 22, ARCH(400, 11), t.ink3, e === 0 ? 'left' : 'center')
    }
    say(ctx, 'Highest rent a month', x0, eurY - 12, ARCH(700, 12), t.ink3)
    // each cut-point joined to the rent it allows
    const join = (pts: number, eur: number, label: string, color: string) => {
      ctx.strokeStyle = color
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(P(pts), ptsY + bandH + 22)
      ctx.lineTo(E(eur), eurY - 14)
      ctx.lineTo(E(eur), eurY)
      ctx.stroke()
      dot(ctx, E(eur), eurY, 5, color)
      say(ctx, label, E(eur), eurY + 40, NARROW(700, 15), color === t.accent ? t.accent : WHITE, 'center')
    }
    if (this.before) join(143, RULES_2026.limit2024, `€${RULES_2026.limit2024.toFixed(2)} (2024)`, WHITE)
    else {
      join(143, RULES_2026.socialCap, `€${RULES_2026.socialCap.toFixed(2)}`, WHITE)
      join(186, RULES_2026.midCap, `€${fmt(Math.floor(RULES_2026.midCap))}.${String(Math.round((RULES_2026.midCap % 1) * 100)).padStart(2, '0')}`, t.accent)
    }
    // above the last cap: no maximum
    const fx = E(this.before ? RULES_2026.limit2024 : RULES_2026.midCap) + 70
    polyline(ctx, [[fx, eurY - 10], [x1 - 6, eurY - 10]], W55, 1.5, [3, 4])
    polyline(ctx, [[x1 - 14, eurY - 16], [x1 - 6, eurY - 10], [x1 - 14, eurY - 4]], W55, 1.5)
    say(ctx, 'no maximum: the landlord sets the rent', x1, eurY + 62, ARCH(500, 12), t.ink3, 'right')
    // what associations actually charge
    const ax = E(ASSOCIATION_RENT)
    ctx.beginPath()
    ctx.arc(ax, eurY, 6, 0, Math.PI * 2)
    ctx.strokeStyle = WHITE
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.fillStyle = WHITE
    ctx.fillRect(Math.round(ax), eurY + 7, 1, 26)
    say(ctx, `average association rent, €${ASSOCIATION_RENT}`, ax + 6, eurY + 44, ARCH(600, 12), WHITE, 'right')
    if (this.hot) {
      const rows: Record<Band | 'avg', [string, [string, string][]]> = {
        social: ['Social rent', this.before
          ? [['Points', 'up to 143'], ['Highest rent, 2024', `€${RULES_2026.limit2024.toFixed(2)}`]]
          : [['Points', 'up to 143'], ['Highest rent, 2026', `€${RULES_2026.socialCap.toFixed(2)}`], ['Highest rise, 2026', pct(RULES_2026.rise.social)], ['Most of these homes', 'housing associations']]],
        mid: ['Mid-rent, since 1 July 2024', [['Points', '144 to 186'], ['Highest rent, 2026', `€${RULES_2026.midCap.toFixed(2)}`], ['Highest rise, 2026', pct(RULES_2026.rise.mid)], ['Applies to', 'contracts since 1 July 2024']]],
        free: ['Free sector', this.before
          ? [['Points', 'above 143'], ['Highest rent', 'none']]
          : [['Points', 'above 186'], ['Highest rent', 'none'], ['Highest rise, 2026', pct(RULES_2026.rise.free)]]],
        avg: ['Housing associations', [['Average rent, end 2025', `€${ASSOCIATION_RENT}`], ['Share of the points maximum', '63%']]],
      }
      const [title, r] = rows[this.hot]
      const hx = this.hot === 'avg' ? E(ASSOCIATION_RENT) : this.hot === 'social' ? P(100) : this.hot === 'mid' ? P(186) : P(200)
      tip(ctx, hx, this.hot === 'avg' ? eurY : ptsY + bandH / 2, title, r, this)
    }
  }
}

// --- who owns the homes: a facade of 100 windows ---------------------------------------------------

type Kind = 'associations' | 'individuals' | 'companies' | 'organisations' | 'landlords' | 'owners'

/** Where each group's lines start in the wide key: private landlords take two more lines. */
const KEY_AT = [0, 76, 196]
/** Associations, private landlords (of whatever kind) or owners. */
type Group = 'associations' | 'landlords' | 'owners'
const groupOf = (k: Kind): Group => (k === 'associations' || k === 'owners' ? k : 'landlords')

/**
 * One hundred windows, each one in every hundred homes, by who owns them. Narrow, one block with a
 * switch between 2026 and 2012; wide, both blocks side by side, 2012 then 2026, an arrow between.
 */
export class Facade extends Figure<Kind | Group> {
  year: 2026 | 2012 = 2026
  private boxes: { x0: number; x1: number; y0: number; y1: number }[] = []
  private get pair() {
    return this.w >= 1000
  }
  private kinds(year = this.year): { key: Kind; n: number; name: string; homes: number }[] {
    if (year === 2012) {
      const o = OWNERS_2012
      const known = o.owners + o.associations + o.landlords
      const a = Math.round((o.associations / known) * 100)
      const l = Math.round((o.landlords / known) * 100)
      return [
        { key: 'associations', n: a, name: 'Housing associations', homes: o.associations },
        { key: 'landlords', n: l, name: 'Private landlords', homes: o.landlords },
        { key: 'owners', n: 100 - a - l, name: 'Owners living in them', homes: o.owners },
      ]
    }
    const o = OWNERS_2026
    const n = (v: number) => Math.round((v / o.total) * 100)
    const list = [
      { key: 'associations' as Kind, n: n(o.associations), name: 'Housing associations', homes: o.associations },
      { key: 'individuals' as Kind, n: n(o.individuals), name: 'Private: individuals', homes: o.individuals },
      { key: 'companies' as Kind, n: n(o.companies), name: 'Private: companies', homes: o.companies },
      { key: 'organisations' as Kind, n: n(o.organisations), name: 'Private: other organisations', homes: o.organisations },
    ]
    const used = list.reduce((a, b) => a + b.n, 0)
    return [...list, { key: 'owners', n: 100 - used, name: 'Owners living in them', homes: o.owners }]
  }
  private g() {
    const cols = 10
    const gap = 5
    const fy = this.top + 34
    const room = this.h - fy - 26
    const cw = Math.min((room - 20 - 10 * gap) / 12, (this.w * 0.5 - 24 - (cols - 1) * gap) / cols)
    const ch = cw * 1.2
    const fw = 24 + cols * cw + (cols - 1) * gap
    return { fw, cols, gap, cw, ch, fy, lx: fw + 34 }
  }
  private cell(i: number) {
    const { cols, gap, cw, ch, fy } = this.g()
    return { x: 12 + (i % cols) * (cw + gap), y: fy + 14 + Math.floor(i / cols) * (ch + gap), w: cw, h: ch }
  }
  protected press() {
    this.boxes.forEach((b, i) => {
      if (inBox(b, this.px, this.py)) {
        this.year = i === 0 ? 2026 : 2012
        this.invalidate()
      }
    })
  }
  protected pick(px: number, py: number): Kind | Group | null {
    if (this.pair) return this.pickPair(px, py)
    const { lx } = this.g()
    const kinds = this.kinds()
    if (px >= lx) {
      const i = Math.floor((py - this.top - 46) / 46)
      return i >= 0 && i < kinds.length ? kinds[i].key : null
    }
    let k = 0
    for (const kd of kinds)
      for (let j = 0; j < kd.n; j++, k++) {
        const c = this.cell(k)
        if (px >= c.x && px <= c.x + c.w && py >= c.y && py <= c.y + c.h) return kd.key
      }
    return null
  }
  protected keysOf(k: Kind | Group) {
    return k === 'associations' ? ['v7r-assoc'] : k === 'owners' ? ['v7r-owners'] : ['v7r-private']
  }

  // --- both years, side by side
  private gp() {
    const cols = 10
    const gap = 5
    const fy = this.top + 70
    const room = this.h - fy - 60
    const cw = Math.min((room - 20 - 10 * gap) / 12, (this.w * 0.3 - 24 - (cols - 1) * gap) / cols)
    const ch = cw * 1.2
    const fw = 24 + cols * cw + (cols - 1) * gap
    const wallH = 14 + 10 * (ch + gap) + 6
    const bx = fw + 170
    return { cols, gap, cw, ch, fw, fy, wallH, ax: 0, bx, kx: bx + fw + 56 }
  }
  private cellAt(ox: number, i: number) {
    const { cols, gap, cw, ch, fy } = this.gp()
    return { x: ox + 12 + (i % cols) * (cw + gap), y: fy + 14 + Math.floor(i / cols) * (ch + gap), w: cw, h: ch }
  }
  private pickPair(px: number, py: number): Group | null {
    const { ax, bx, kx } = this.gp()
    if (px >= kx) {
      const y = py - this.top - 50
      const i = KEY_AT.findIndex((at, j) => y >= at - 4 && y < (KEY_AT[j + 1] ?? at + 70) - 4)
      return i >= 0 ? (['associations', 'landlords', 'owners'] as Group[])[i] : null
    }
    for (const [ox, year] of [[ax, 2012], [bx, 2026]] as [number, 2012 | 2026][]) {
      let k = 0
      for (const kd of this.kinds(year))
        for (let j = 0; j < kd.n; j++, k++) {
          const c = this.cellAt(ox, k)
          if (px >= c.x && px <= c.x + c.w && py >= c.y && py <= c.y + c.h) return groupOf(kd.key)
        }
    }
    return null
  }
  private bodyPair(ctx: CanvasRenderingContext2D) {
    const t = this.t
    const { fw, fy, wallH, ax, bx, kx } = this.gp()
    const hot = this.hot === null ? null : groupOf(this.hot as Kind)
    const lit = (g: Group) => hot === g || (g === 'associations' && this.isLit('v7r-assoc')) || (g === 'landlords' && this.isLit('v7r-private'))
    const any = hot !== null || this.isLit('v7r-assoc', 'v7r-private')
    const totals = { 2012: OWNERS_2012.total, 2026: OWNERS_2026.total }
    for (const [ox, year] of [[ax, 2012], [bx, 2026]] as [number, 2012 | 2026][]) {
      say(ctx, String(year), ox + fw / 2, fy - 18, NARROW(700, 32), WHITE, 'center')
      ctx.strokeStyle = W55
      ctx.lineWidth = 1.5
      ctx.strokeRect(ox + 0.75, fy + 0.75, fw - 1.5, wallH)
      ctx.fillStyle = W55
      ctx.fillRect(ox - 6, fy - 3, fw + 12, 3)
      let k = 0
      for (const kd of this.kinds(year))
        for (let j = 0; j < kd.n; j++, k++) {
          const g = groupOf(kd.key)
          ctx.globalAlpha = alpha(any && !lit(g) ? 0.35 : 1)
          this.fill(ctx, kd.key, this.cellAt(ox, k), lit(g))
          ctx.globalAlpha = alpha(1)
        }
      say(ctx, `${(totals[year] / 1e6).toFixed(2)} million homes`, ox + fw / 2, fy + wallH + 24, ARCH(600, 13), WHITE, 'center')
    }
    // the arrow between the years
    const ay = fy + wallH / 2
    const a0 = ax + fw + 26
    const a1 = bx - 26
    ctx.strokeStyle = WHITE
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(a0, ay)
    ctx.lineTo(a1, ay)
    ctx.moveTo(a1 - 10, ay - 7)
    ctx.lineTo(a1, ay)
    ctx.lineTo(a1 - 10, ay + 7)
    ctx.stroke()
    say(ctx, '14 years', (a0 + a1) / 2, ay - 12, ARCH(700, 12.5), WHITE, 'center')
    say(ctx, `+${fmt(OWNERS_2026.total - OWNERS_2012.total)} homes`, (a0 + a1) / 2, ay + 22, ARCH(500, 12), t.ink3, 'center')
    // the key: each group, then and now
    const k12 = this.kinds(2012)
    const k26 = this.kinds(2026)
    const sum = (ks: typeof k12, g: Group, f: 'n' | 'homes') => ks.filter((d) => groupOf(d.key) === g).reduce((a, d) => a + d[f], 0)
    const groups: [Group, string, Kind[]][] = [
      ['associations', 'Housing associations', ['associations']],
      ['landlords', 'Private landlords', ['landlords', 'companies', 'organisations']],
      ['owners', 'Owners living in them', ['owners']],
    ]
    groups.forEach(([g, name, swatches], i) => {
      const ky = this.top + 50 + KEY_AT[i]
      ctx.globalAlpha = alpha(any && !lit(g) ? 0.4 : 1)
      swatches.forEach((sk, j) => this.fill(ctx, sk, { x: kx + j * 20, y: ky + 2, w: 15, h: 19 }, lit(g)))
      const tx = kx + swatches.length * 20 + 10
      say(ctx, name, tx, ky + 14, ARCH(700, 13.5), WHITE)
      say(ctx, `${sum(k12, g, 'n')} → ${sum(k26, g, 'n')} in every 100 homes`, tx, ky + 34, NARROW(700, 17), WHITE)
      say(ctx, `${(sum(k12, g, 'homes') / 1e6).toFixed(2)} → ${(sum(k26, g, 'homes') / 1e6).toFixed(2)} million homes`, tx, ky + 52, ARCH(500, 12), t.ink3)
      if (g === 'landlords') {
        const n = (k: Kind) => k26.find((d) => d.key === k)!.n
        say(ctx, `2026: ${n('individuals')} individuals (solid), ${n('companies')} companies (hatched),`, tx, ky + 68, ARCH(500, 12), t.ink3)
        say(ctx, `${n('organisations')} other organisations (outlined)`, tx, ky + 83, ARCH(500, 12), t.ink3)
      }
      ctx.globalAlpha = alpha(1)
    })
    const fy2 = this.top + 50 + KEY_AT[2] + 90
    wrap(`2012 comes from an older CBS table, counted differently, and leaves out ${fmt(OWNERS_2012.total - OWNERS_2012.owners - OWNERS_2012.associations - OWNERS_2012.landlords)} homes with no known owner: compare with care.`, ARCH(400, 12), this.w - kx).forEach((l, i) =>
      say(ctx, l, kx, fy2 + i * 16, ARCH(400, 12), t.ink3),
    )
  }
  private fill(ctx: CanvasRenderingContext2D, key: Kind, c: Box, on: boolean) {
    const t = this.t
    ctx.globalAlpha = alpha(on ? 1 : 0.92)
    if (key === 'associations') {
      ctx.fillStyle = WHITE
      ctx.fillRect(c.x, c.y, c.w, c.h)
    } else if (key === 'owners') {
      ctx.strokeStyle = W55
      ctx.lineWidth = 1.4
      ctx.strokeRect(c.x + 0.7, c.y + 0.7, c.w - 1.4, c.h - 1.4)
    } else if (key === 'individuals' || key === 'landlords') {
      ctx.fillStyle = t.accent
      ctx.fillRect(c.x, c.y, c.w, c.h)
    } else if (key === 'companies') {
      ctx.strokeStyle = t.accent
      ctx.lineWidth = 2
      ctx.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2)
      hatch(ctx, c.x, c.y, c.w, c.h, t.accent, 5)
    } else {
      ctx.strokeStyle = t.accent
      ctx.lineWidth = 2
      ctx.strokeRect(c.x + 1, c.y + 1, c.w - 2, c.h - 2)
    }
    ctx.globalAlpha = alpha(1)
  }
  protected body(ctx: CanvasRenderingContext2D) {
    if (this.pair) return this.bodyPair(ctx)
    const { fw, cols, gap, cw, ch, fy, lx } = this.g()
    const t = this.t
    this.boxes = choices(ctx, t, this.w, this.top + 4, ['2026', '2012'], this.year === 2026 ? 0 : 1)
    // the block: a roof, a wall, a ground line
    const wallH = 14 + 10 * (this.g().ch + gap) + 6
    ctx.strokeStyle = W55
    ctx.lineWidth = 1.5
    ctx.strokeRect(0.75, fy + 0.75, fw - 1.5, wallH)
    ctx.fillStyle = W55
    ctx.fillRect(-6, fy - 3, fw + 12, 3)
    void cols
    void cw
    void ch
    const kinds = this.kinds()
    const lit = (key: Kind) =>
      (this.hot as Kind | null) === key || (key === 'associations' && this.isLit('v7r-assoc')) || (key !== 'associations' && key !== 'owners' && this.isLit('v7r-private'))
    const any = this.hot !== null || this.isLit('v7r-assoc', 'v7r-private')
    let k = 0
    for (const kd of kinds)
      for (let j = 0; j < kd.n; j++, k++) {
        const c = this.cell(k)
        ctx.globalAlpha = alpha(any && !lit(kd.key) ? 0.35 : 1)
        this.fill(ctx, kd.key, c, lit(kd.key))
        ctx.globalAlpha = alpha(1)
      }
    // the key, beside the block
    kinds.forEach((kd, i) => {
      const ky = this.top + 46 + i * 46
      const sw = { x: lx, y: ky + 4, w: 16, h: 20 }
      ctx.globalAlpha = alpha(any && !lit(kd.key) ? 0.4 : 1)
      this.fill(ctx, kd.key, sw, lit(kd.key))
      say(ctx, `${kd.n}`, lx + 26, ky + 22, NARROW(700, 22), WHITE)
      say(ctx, kd.name, lx + 58, ky + 13, ARCH(600, 12.5), WHITE)
      say(ctx, `${(kd.homes / 1e6).toFixed(2)} million homes`, lx + 58, ky + 29, ARCH(400, 12), t.ink3)
      ctx.globalAlpha = alpha(1)
    })
    if (this.year === 2012) say(ctx, 'CBS changed how it counts after 2018: compare 2012 with care.', lx, this.top + 46 + kinds.length * 46 + 14, ARCH(400, 11.5), t.ink3)
  }
}

// --- the rules over time: rent rises by kind ---------------------------------------------------------

const KIND_LOOK: Record<string, { name: string; color: string; width: number; dash: number[] }> = {
  social: { name: 'Housing associations', color: WHITE, width: 3.5, dash: [] },
  otherRegulated: { name: 'Private, capped', color: W55, width: 2.5, dash: [7, 5] },
  free: { name: 'Free sector', color: WHITE, width: 1.75, dash: [2, 4] },
}

/**
 * The rise on 1 July by kind of rent, 2015–2026, with the government's ceiling for social rents
 * drawn behind as short bars, and the two years social rents were held down named.
 */
export class RuleLines extends Figure<number> {
  private g() {
    const x0 = 34
    const x1 = this.w - 170
    const y0 = this.top + 34
    const y1 = this.h - 50
    const n = BY_KIND.years.length
    return { x0, x1, y0, y1, n, x: (c: number) => x0 + (c * (x1 - x0)) / (n - 1), y: (v: number) => y1 - (v / 6.5) * (y1 - y0) }
  }
  protected pick(px: number) {
    const { x0, x1, n } = this.g()
    return nearest(px, x0, x1, n)
  }
  protected keysOf(c: number) {
    return [`v7r-year-${BY_KIND.years[c]}`]
  }
  protected body(ctx: CanvasRenderingContext2D) {
    const { x0, x1, y0, y1, n, x, y } = this.g()
    const t = this.t
    for (const v of [0, 2, 4, 6]) {
      ctx.fillStyle = v === 0 ? t.muted : t.faint
      ctx.fillRect(x0, Math.round(y(v)), x1 - x0, 1)
      say(ctx, `${v}%`, x0 - 8, y(v) + 4, ARCH(400, 11.5), t.ink3, 'right')
    }
    BY_KIND.years.forEach((yr, c) => say(ctx, `’${String(yr).slice(2)}`, x(c), y1 + 18, ARCH(500, 11.5), t.ink2, 'center'))
    lawMark(ctx, t, x(BY_KIND.years.indexOf(2024)), y0 - 24, y1, this.isLit('v7r-law'))
    // the ceiling for social rents
    const cw = (x1 - x0) / (n - 1) / 2.6
    for (const [yr, m] of SOCIAL_MAX) {
      const c = BY_KIND.years.indexOf(yr)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
      ctx.fillRect(x(c) - cw, y(m) - 1, cw * 2, 3)
    }
    const c24 = BY_KIND.years.indexOf(2024)
    say(ctx, 'highest rise allowed', x(c24) - cw - 6, y(5.8) - 6, ARCH(500, 11.5), t.ink3, 'right')
    if (this.hot !== null) {
      ctx.fillStyle = W22
      ctx.fillRect(Math.round(x(this.hot)), y0, 1, y1 - y0)
    }
    const rows = ['otherRegulated', 'free', 'social'].map((k) => BY_KIND.rows.find((r) => r.key === k)!)
    for (const row of rows) {
      const lk = KIND_LOOK[row.key]
      polyline(ctx, row.values.map((v, c) => [x(c), y(v)] as [number, number]), lk.color, lk.width, lk.dash)
    }
    const social = BY_KIND.rows.find((r) => r.key === 'social')!
    const held = this.isLit('v7r-hold')
    // the two years social rents were held down, named under the axis
    const note = (yr: number, text: string, align: CanvasTextAlign) => {
      const c = BY_KIND.years.indexOf(yr)
      const v = social.values[c]
      dot(ctx, x(c), y(v), held ? 6 : 4.5, WHITE)
      ctx.fillStyle = held ? WHITE : W55
      ctx.fillRect(Math.round(x(c)), y1 + 24, 1, 8)
      say(ctx, text, align === 'left' ? x(c) - 4 : x(c) + 4, y1 + 46, ARCH(700, 12), WHITE, align)
    }
    note(2021, '2021: frozen', 'right')
    note(2023, `2023: cut to €${Math.round(CUT_2023)} for low incomes`, 'left')
    // names at the ends, kept apart
    const ends = rows.map((row) => ({ row, ly: y(row.values[n - 1]) })).sort((a, b) => a.ly - b.ly)
    for (let i = 1; i < ends.length; i++) ends[i].ly = Math.max(ends[i].ly, ends[i - 1].ly + 17)
    const shift = (ends.map((e) => y(e.row.values[n - 1])).reduce((a, b) => a + b, 0) - ends.reduce((a, e) => a + e.ly, 0)) / ends.length
    for (const e of ends) {
      const lk = KIND_LOOK[e.row.key]
      say(ctx, `${lk.name} ${pct(e.row.values[n - 1])}`, x1 + 12, e.ly + shift + 4, ARCH(700, 12.5), lk.color === W55 ? t.ink2 : WHITE)
    }
    if (this.hot !== null) {
      const c = this.hot
      const r: [string, string][] = rows
        .slice()
        .reverse()
        .map((row) => [KIND_LOOK[row.key].name, pct(row.values[c])])
      const m = SOCIAL_MAX.find(([yr]) => yr === BY_KIND.years[c])
      if (m) r.push(['Highest allowed, social', pct(m[1])])
      tip(ctx, x(c), y0 + 40, `1 July ${BY_KIND.years[c]}`, r, this)
    }
  }
}

// --- landlords selling: the tide -----------------------------------------------------------------------

/** Homes investors bought (above the line) and sold (below), per quarter, 2019–2025. */
export class Tide extends Figure<number> {
  private g() {
    const x0 = 46
    const x1 = this.w
    const y0 = this.top + 26
    const y1 = this.h - 26
    const mid = (y0 + y1) / 2
    const n = INVESTORS.length
    const qw = (x1 - x0) / n
    const k = (y1 - y0) / 2 / 37_000
    return { x0, x1, y0, y1, mid, n, qw, k, cx: (i: number) => x0 + (i + 0.5) * qw }
  }
  protected pick(px: number) {
    const { x0, qw, n } = this.g()
    const i = Math.floor((px - x0) / qw)
    return i >= 0 && i < n ? i : null
  }
  protected keysOf(i: number) {
    return INVESTORS[i].q.endsWith('2025') ? ['v7r-sold'] : [`v7r-q-${i}`]
  }
  protected body(ctx: CanvasRenderingContext2D) {
    const { x0, x1, y0, y1, mid, n, qw, k, cx } = this.g()
    const t = this.t
    const law = INVESTORS.findIndex((d) => d.q === 'Q3 2024')
    const sold25 = this.isLit('v7r-sold')
    for (const v of [-30_000, -15_000, 15_000, 30_000]) {
      ctx.fillStyle = t.faint
      ctx.fillRect(x0, Math.round(mid - v * k), x1 - x0, 1)
      say(ctx, `${fmt(Math.abs(v) / 1000)}k`, x0 - 8, mid - v * k + 4, ARCH(400, 11), t.ink3, 'right')
    }
    const bw = qw * 0.66
    INVESTORS.forEach((d, i) => {
      const after = i >= law
      const on = this.hot === i || (sold25 && d.q.endsWith('2025'))
      ctx.globalAlpha = alpha(sold25 && !d.q.endsWith('2025') ? 0.4 : 1)
      ctx.fillStyle = on ? WHITE : W55
      ctx.fillRect(cx(i) - bw / 2, mid - d.bought * k, bw, d.bought * k)
      ctx.fillStyle = after ? t.accent : WHITE
      ctx.fillRect(cx(i) - bw / 2, mid + 1, bw, d.sold * k)
      if (on) {
        ctx.strokeStyle = WHITE
        ctx.lineWidth = 1.5
        ctx.strokeRect(cx(i) - bw / 2 - 1.5, mid - d.bought * k - 1.5, bw + 3, (d.bought + d.sold) * k + 4)
      }
      ctx.globalAlpha = alpha(1)
      if (d.q.startsWith('Q1')) say(ctx, d.q.slice(3), x0 + i * qw + 2, y1 + 18, ARCH(500, 11.5), t.ink2)
    })
    ctx.fillStyle = WHITE
    ctx.fillRect(x0, Math.round(mid), x1 - x0, 1)
    say(ctx, 'bought', x0 + 4, y0 + 10, ARCH(700, 12.5), t.ink2)
    say(ctx, 'sold', x0 + 4, y1 - 6, ARCH(700, 12.5), WHITE)
    lawMark(ctx, t, x0 + law * qw - 1, y0 - 18, y1, this.isLit('v7r-law'))
    // the spike of late 2020, explained
    const q20 = INVESTORS.findIndex((d) => d.q === 'Q4 2020')
    say(ctx, 'Q4 2020: buying before the', cx(q20) + bw / 2 + 6, mid - 31_000 * k, ARCH(500, 11.5), t.ink3)
    say(ctx, 'transfer tax rose in 2021', cx(q20) + bw / 2 + 6, mid - 31_000 * k + 15, ARCH(500, 11.5), t.ink3)
    const s25 = INVESTORS.filter((d) => d.q.endsWith('2025'))
    const sold = s25.reduce((a, d) => a + d.sold, 0)
    const bought = s25.reduce((a, d) => a + d.bought, 0)
    say(ctx, `2025: ${fmt(sold)} sold`, x1, mid + 24_000 * k + 18, ARCH(800, 14), t.accent, 'right')
    say(ctx, `${fmt(bought)} bought`, x1, mid - 10_000 * k - 8, ARCH(700, 12.5), t.ink2, 'right')
    if (this.hot !== null) {
      const d = INVESTORS[this.hot]
      tip(ctx, cx(this.hot) + bw / 2, mid, d.q, [['Bought by investors', fmt(d.bought)], ['Sold by investors', fmt(d.sold)]], this)
    }
  }
}

// --- where the homes went: net moves between owners ------------------------------------------------

type FlowKey = 'io' | 'oo' | 'ig'

/** A small Sankey of net moves between kinds of owner, 2024 and 2025 together. */
export class Flows extends Figure<FlowKey> {
  private g() {
    const lx = 0
    const rx = this.w - 230
    const nw = 14
    const y0 = this.top + 40
    const k = (this.h - y0 - 90) / (FLOWS_2024_25.individualsToOwners + FLOWS_2024_25.individualsToOrganisations + FLOWS_2024_25.organisationsToOwners + 40_000)
    return { lx, rx, nw, y0, k }
  }
  private layout() {
    const { lx, rx, nw, y0, k } = this.g()
    const f = FLOWS_2024_25
    const gap = 40
    const ind = { x: lx + 210, y: y0, h: (f.individualsToOwners + f.individualsToOrganisations) * k }
    const org = { x: lx + 210, y: y0 + ind.h + gap * 1.5, h: f.organisationsToOwners * k }
    // companies on top at the right, so no band crosses another
    const orgR = { x: rx, y: y0, h: f.individualsToOrganisations * k }
    const own = { x: rx, y: orgR.y + orgR.h + gap * 1.5, h: (f.individualsToOwners + f.organisationsToOwners) * k }
    const bands: { key: FlowKey; v: number; a: [number, number]; b: [number, number]; accent: boolean }[] = [
      { key: 'ig', v: f.individualsToOrganisations, a: [ind.x + nw, ind.y], b: [orgR.x, orgR.y], accent: false },
      { key: 'io', v: f.individualsToOwners, a: [ind.x + nw, ind.y + f.individualsToOrganisations * k], b: [own.x, own.y], accent: true },
      { key: 'oo', v: f.organisationsToOwners, a: [org.x + nw, org.y], b: [own.x, own.y + f.individualsToOwners * k], accent: true },
    ]
    return { ind, org, own, orgR, bands, nw, k }
  }
  protected pick(px: number, py: number): FlowKey | null {
    const { bands, k } = this.layout()
    for (const b of bands) {
      if (px < b.a[0] || px > b.b[0]) continue
      const u = (px - b.a[0]) / (b.b[0] - b.a[0])
      const e = u * u * (3 - 2 * u)
      const top = b.a[1] + (b.b[1] - b.a[1]) * e
      if (py >= top && py <= top + b.v * k) return b.key
    }
    return null
  }
  protected keysOf(f: FlowKey) {
    return [`v7r-flow-${f}`]
  }
  protected body(ctx: CanvasRenderingContext2D) {
    const t = this.t
    const { ind, org, own, orgR, bands, nw, k } = this.layout()
    for (const b of bands) {
      const h = b.v * k
      const [ax, ay] = b.a
      const [bx, by] = b.b
      const mx = (ax + bx) / 2
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.bezierCurveTo(mx, ay, mx, by, bx, by)
      ctx.lineTo(bx, by + h)
      ctx.bezierCurveTo(mx, by + h, mx, ay + h, ax, ay + h)
      ctx.closePath()
      const on = this.hot === b.key
      ctx.fillStyle = b.accent ? t.accent : WHITE
      ctx.globalAlpha = alpha(on ? 0.95 : b.accent ? 0.7 : 0.35)
      ctx.fill()
      ctx.globalAlpha = alpha(1)
    }
    for (const b of bands) say(ctx, fmt(b.v), b.b[0] - 12, b.b[1] + (b.v * k) / 2 + 6, NARROW(700, 17), b.accent ? INK_ON_ACCENT : WHITE, 'right')
    const node = (n: { x: number; y: number; h: number }, label: string, sub: string, right: boolean) => {
      ctx.fillStyle = WHITE
      ctx.fillRect(n.x, n.y, nw, n.h)
      const tx = right ? n.x + nw + 12 : n.x - 12
      say(ctx, label, tx, n.y + 14, ARCH(700, 13.5), WHITE, right ? 'left' : 'right')
      say(ctx, sub, tx, n.y + 31, ARCH(400, 12), t.ink3, right ? 'left' : 'right')
    }
    node(ind, 'Let by individuals', 'private landlords', false)
    node(org, 'Let by companies', 'and other organisations', false)
    node(own, 'Lived in by owners', 'bought to live in', true)
    node(orgR, 'Let by companies', 'and other organisations', true)
    const fy = this.h - 40
    wrap('Net moves over 2024 and 2025 together. New homes are left out: in those two years 62,115 new homes went to owners, 69,620 to companies and organisations, and 8,975 to individual landlords.', ARCH(400, 12.5), this.w).forEach((l, i) =>
      say(ctx, l, 0, fy + i * 17, ARCH(400, 12.5), t.ink3),
    )
    if (this.hot) {
      const b = bands.find((x) => x.key === this.hot)!
      const name = this.hot === 'io' ? 'From individual landlords to owners' : this.hot === 'oo' ? 'From companies to owners' : 'From individuals to companies'
      tip(ctx, (b.a[0] + b.b[0]) / 2, (b.a[1] + b.b[1]) / 2, name, [['Homes, net, 2024–2025', fmt(b.v)]], this)
    }
  }
}

// --- a view of words: title, paragraphs, and a table ------------------------------------------------

/** A stage view that explains: a title, paragraphs, and an optional two-column table. */
export class Explainer extends El {
  constructor(box: Box, private title: string, private paras: string[], private table: [string, string][] = [], private tableTitle = '') {
    super(box)
    this.bleed = 20
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    say(ctx, this.title, 0, 30, ARCH(800, 30), WHITE)
    let y = 74
    const colW = this.table.length ? this.w * 0.56 : this.w
    for (const p of this.paras) {
      for (const l of wrap(p, NEWS7(400, 19), colW)) {
        say(ctx, l, 0, y, NEWS7(400, 19), WHITE)
        y += 28
      }
      y += 12
    }
    if (this.table.length) {
      const tx = colW + 60
      const tw = this.w - tx
      let ty = 74
      if (this.tableTitle) {
        say(ctx, this.tableTitle, tx, ty - 6, ARCH(700, 13), 'rgba(255,255,255,0.75)')
        ty += 16
      }
      for (const [a, b] of this.table) {
        ctx.fillStyle = W22
        ctx.fillRect(tx, ty - 22, tw, 1)
        const lines = wrap(a, ARCH(500, 14), tw - 110)
        lines.forEach((l, i) => say(ctx, l, tx, ty + i * 18, ARCH(500, 14), WHITE))
        say(ctx, b, tx + tw, ty, NARROW(700, 17), WHITE, 'right')
        ty += Math.max(1, lines.length) * 18 + 20
      }
    }
  }
}

// --- version B: four rows on one time axis ---------------------------------------------------------

/** Quarters from Q1 2019, the axis of version B. */
const Q0 = 2019
const qOf = (label: string) => {
  const [q, yr] = label.split(' ')
  return (Number(yr) - Q0) * 4 + Number(q.slice(1)) - 1
}
const NQ = 32
const LAW_Q = qOf('Q3 2024')
/** The rows' shares of the height. */
const ROW_W = [1, 1, 0.85, 1]

type LegendKey = 'line' | 'dash' | 'dot' | 'cap' | 'pale' | 'solid' | 'accent' | 'circle' | 'circleAccent' | 'person' | 'personAccent'

/** A head and shoulders, `s` tall, standing on (x, y). */
function person(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, color: string) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y - s * 0.7, s * 0.24, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(x, y, s * 0.4, s * 0.38, 0, Math.PI, Math.PI * 2)
  ctx.fill()
}

/** A row's key, in one line: a small mark, then its words. Returns where it ends. */
function key(ctx: CanvasRenderingContext2D, t: Tone, x: number, y: number, items: [LegendKey, string][]) {
  for (const [k, label] of items) {
    const my = y - 4
    if (k === 'line' || k === 'dash' || k === 'dot') {
      const look = k === 'line' ? KIND_LOOK.social : k === 'dash' ? KIND_LOOK.otherRegulated : KIND_LOOK.free
      polyline(ctx, [[x, my], [x + 22, my]], look.color, look.width, look.dash)
      x += 28
    } else if (k === 'cap') {
      ctx.fillStyle = 'rgba(255,255,255,0.45)'
      ctx.fillRect(x, my - 1, 16, 3)
      x += 22
    } else if (k === 'pale' || k === 'solid' || k === 'accent') {
      ctx.fillStyle = k === 'pale' ? W55 : k === 'solid' ? WHITE : t.accent
      ctx.fillRect(x, my - 6, 9, 12)
      x += 15
    } else if (k === 'circle' || k === 'circleAccent') {
      dot(ctx, x + 5, my, 5, k === 'circle' ? WHITE : t.accent)
      x += 16
    } else {
      person(ctx, x + 5, my + 6, 12, k === 'person' ? WHITE : t.accent)
      x += 15
    }
    say(ctx, label, x, y, ARCH(600, 11.5), 'rgba(255,255,255,0.86)')
    ctx.font = ARCH(600, 11.5)
    x += ctx.measureText(label).width + 20
  }
  return x
}

/** A short note inside a figure. */
const note = (ctx: CanvasRenderingContext2D, text: string, x: number, y: number, align: CanvasTextAlign = 'left', color = 'rgba(255,255,255,0.86)') => say(ctx, text, x, y, ARCH(600, 11.5), color, align)

/**
 * Four rows on one time axis, Q1 2019 to Q4 2026: the rise on 1 July by kind of rent; homes investors
 * bought and sold; homes let by private landlords; reactions per listing. One upright
 * at 1 July 2024 runs through all four; the pointer moves one line through them and each row shows
 * its value for that quarter.
 */
export class BeforeAfter extends Figure<number> {
  private g() {
    const x0 = 290
    const x1 = this.w - 20
    const qw = (x1 - x0) / NQ
    const rowsTop = this.top + 30
    const avail = this.h - rowsTop - 30
    const sum = ROW_W.reduce((a, b) => a + b, 0)
    let at = rowsTop
    const rows = ROW_W.map((wt) => {
      const h = (avail * wt) / sum
      const r = { start: at, top: at + 48, bottom: at + h - 22, h }
      at += h
      return r
    })
    return { x0, x1, qw, rowsTop, rows, x: (q: number) => x0 + (q + 0.5) * qw, qx: (q: number) => x0 + q * qw }
  }
  /** Where a row's words begin, in page units, for the doors beside it. */
  rowTop(i: number) {
    return this.y + this.g().rows[i].start + 18
  }
  /** The quarter and the row under the pointer, as one number: row × NQ + quarter. */
  protected pick(px: number, py: number) {
    const { x0, x1, qw, rowsTop, rows } = this.g()
    if (px < x0 || px > x1 || py < rowsTop - 10) return null
    const q = Math.max(0, Math.min(NQ - 1, Math.floor((px - x0) / qw)))
    const i = rows.findIndex((r) => py < r.start + r.h)
    return (i === -1 ? rows.length - 1 : i) * NQ + q
  }
  protected keysOf(hot: number) {
    return [`v7r-q-${hot % NQ}`]
  }
  protected body(ctx: CanvasRenderingContext2D) {
    const { x0, x1, qw, rowsTop, rows, x, qx } = this.g()
    const t = this.t
    const names: [string, string][] = [
      ['The rules', 'How far rents rose on 1 July, by kind of landlord'],
      ['The sell-off', 'Homes investors bought and sold, each quarter'],
      ['The stock', 'Homes let by private landlords, on 1 January'],
      ['The search', 'Reactions to one free-sector listing on Pararius'],
    ]
    const rowLit = [this.isLit('v7r-cap', 'v7r-hold', 'v7r-points'), this.isLit('v7r-sold'), this.isLit('v7r-private'), this.isLit('v7r-reactions')]
    const anyLit = rowLit.some(Boolean)
    const dim = (i: number) => (ctx.globalAlpha = alpha(anyLit && !rowLit[i] ? 0.3 : 1))
    const bottom = this.h - 30
    // the row names, a line between rows, the years along the foot
    names.forEach(([a, b], i) => {
      const r = rows[i]
      ctx.fillStyle = W22
      ctx.fillRect(0, Math.round(r.start), this.w, 1)
      say(ctx, a, 0, r.start + 22, ARCH(800, 17), WHITE)
      wrap(b, ARCH(400, 12.5), x0 - 34).forEach((l, j) => say(ctx, l, 0, r.start + 42 + j * 16, ARCH(400, 12.5), t.ink3))
    })
    for (let yr = Q0; yr <= 2026; yr++) {
      const sx = qx((yr - Q0) * 4)
      ctx.fillStyle = 'rgba(255,255,255,0.1)'
      ctx.fillRect(Math.round(sx), rowsTop, 1, bottom - rowsTop)
      say(ctx, String(yr), sx + 2 * qw, this.h - 8, ARCH(600, 12.5), t.ink2, 'center')
    }

    // 1. the rules
    dim(0)
    {
      const r = rows[0]
      const y = (v: number) => r.bottom - (v / 6.5) * (r.bottom - r.top)
      const qx2 = (yr: number) => x((yr - Q0) * 4 + 2)
      key(ctx, t, x0, r.start + 22, [['line', 'Housing associations'], ['dash', 'Other landlords, regulated'], ['dot', 'Free sector'], ['cap', 'Most a social rent could rise']])
      for (const v of [0, 3, 6]) {
        ctx.fillStyle = v === 0 ? W55 : t.faint
        ctx.fillRect(x0, Math.round(y(v)), x1 - x0, 1)
        say(ctx, `${v}%`, x0 - 8, y(v) + 4, ARCH(500, 11), t.ink3, 'right')
      }
      for (const [yr, m] of SOCIAL_MAX) {
        ctx.fillStyle = 'rgba(255,255,255,0.45)'
        ctx.fillRect(qx2(yr) - qw * 1.2, y(m) - 1, qw * 2.4, 3)
      }
      const yrs = BY_KIND.years.map((yr, c) => ({ yr, c })).filter((d) => d.yr >= Q0)
      for (const k of ['otherRegulated', 'free', 'social']) {
        const rw = BY_KIND.rows.find((d) => d.key === k)!
        const lk = KIND_LOOK[k]
        polyline(ctx, yrs.map((d) => [qx2(d.yr), y(rw.values[d.c])] as [number, number]), lk.color, lk.width, lk.dash)
      }
      const social = BY_KIND.rows.find((d) => d.key === 'social')!
      for (const [yr, text] of [[2021, '2021: frozen'], [2023, '2023: cut for low incomes']] as [number, string][]) {
        const v = social.values[BY_KIND.years.indexOf(yr)]
        dot(ctx, qx2(yr), y(v), 4.5, WHITE)
        note(ctx, text, qx2(yr), y(0) + 15, 'center')
      }
      note(ctx, '5.8% allowed', qx2(2024) + qw * 1.4, y(5.8) - 6)
    }

    // 2. the sell-off
    dim(1)
    {
      const r = rows[1]
      const mid = (r.top + r.bottom) / 2
      const k = (r.bottom - r.top) / 2 / 37_000
      const bw = qw * 0.66
      key(ctx, t, x0, r.start + 22, [['pale', 'Bought by investors (up)'], ['solid', 'Sold (down)'], ['accent', 'Sold after the law']])
      for (const v of [-30_000, 30_000]) {
        ctx.fillStyle = t.faint
        ctx.fillRect(x0, Math.round(mid - v * k), x1 - x0, 1)
        say(ctx, `${Math.abs(v) / 1000}k`, x0 - 8, mid - v * k + 4, ARCH(500, 11), t.ink3, 'right')
      }
      ctx.fillStyle = W55
      ctx.fillRect(x0, Math.round(mid), x1 - x0, 1)
      INVESTORS.forEach((d) => {
        const q = qOf(d.q)
        ctx.fillStyle = W55
        ctx.fillRect(x(q) - bw / 2, mid - d.bought * k, bw, d.bought * k)
        ctx.fillStyle = q >= LAW_Q ? t.accent : WHITE
        ctx.fillRect(x(q) - bw / 2, mid + 1, bw, d.sold * k)
      })
      const g0 = qx(28)
      hatch(ctx, g0, r.top, x1 - g0, r.bottom - r.top, 'rgba(255,255,255,0.1)', 9)
      note(ctx, '2026: no totals', g0 + 8, mid + 4, 'left', t.ink3)
      const q20 = qOf('Q4 2020')
      note(ctx, 'Q4 2020: buying before', x(q20) + bw / 2 + 6, mid - 26_000 * k)
      note(ctx, 'a tax rise for investors', x(q20) + bw / 2 + 6, mid - 26_000 * k + 14)
      const sold25 = INVESTORS.filter((d) => d.q.endsWith('2025')).reduce((a, d) => a + d.sold, 0)
      note(ctx, `2025: ${fmt(sold25)} sold, a record`, qx(28) - 6, mid + 34_000 * k, 'right', t.accent)
    }

    // 3. the stock
    dim(2)
    {
      const r = rows[2]
      const y = (v: number) => r.bottom - ((v - 950_000) / 260_000) * (r.bottom - r.top)
      key(ctx, t, x0, r.start + 22, [['circle', 'Homes let by private landlords'], ['circleAccent', 'After the law']])
      for (const v of [1_000_000, 1_100_000, 1_200_000]) {
        ctx.fillStyle = t.faint
        ctx.fillRect(x0, Math.round(y(v)), x1 - x0, 1)
        say(ctx, `${(v / 1e6).toFixed(1)}m`, x0 - 8, y(v) + 4, ARCH(500, 11), t.ink3, 'right')
      }
      const pts = PRIVATE_STOCK.map(([yr, v]) => [x((yr - Q0) * 4), y(v)] as [number, number])
      polyline(ctx, pts, W55, 1.5, [3, 4])
      PRIVATE_STOCK.forEach(([yr, v], i) => {
        const [px, py] = pts[i]
        dot(ctx, px, py, 5.5, (yr - Q0) * 4 > LAW_Q ? t.accent : WHITE)
        if (yr === 2019) note(ctx, `${(v / 1e6).toFixed(2)}m`, px, py + 20, 'center', WHITE)
        if (yr === 2024) note(ctx, `${(v / 1e6).toFixed(2)}m, the peak`, px, py - 12, 'center', WHITE)
        if (yr === 2026) note(ctx, `${(v / 1e6).toFixed(2)}m: 22,000 fewer in 2025`, px + 10, py + 20, 'right', WHITE)
      })
    }

    // 4. the search
    dim(3)
    {
      const r = rows[3]
      const y = (v: number) => r.bottom - (v / 50) * (r.bottom - r.top)
      key(ctx, t, x0, r.start + 22, [['circle', 'Reactions per listing, on average'], ['circleAccent', 'After the law']])
      note(ctx, 'Only quarters with a published figure', x1, r.start + 22, 'right', t.ink3)
      ctx.fillStyle = W55
      ctx.fillRect(x0, Math.round(y(0)), x1 - x0, 1)
      REACTIONS.forEach(([label, v]) => {
        const q = qOf(label)
        const color = q >= LAW_Q ? t.accent : WHITE
        ctx.fillStyle = W55
        ctx.fillRect(Math.round(x(q)), y(v), 1.5, y(0) - y(v))
        dot(ctx, x(q), y(v), 6, color)
        say(ctx, String(v), x(q) + 10, y(v) + 5, NARROW(700, 17), WHITE)
        ctx.font = NARROW(700, 17)
        person(ctx, x(q) + 10 + ctx.measureText(String(v)).width + 9, y(v) + 5, 14, WHITE)
      })
      const firstAfter = REACTIONS.find(([l]) => qOf(l) >= LAW_Q)!
      void firstAfter
      note(ctx, 'Pararius: fewer reactions need not mean less competition;', qx(LAW_Q) - 10, r.top + 14, 'right')
      note(ctx, 'more of the homes on offer are dearer ones.', qx(LAW_Q) - 10, r.top + 28, 'right')
    }
    ctx.globalAlpha = alpha(1)
    lawMark(ctx, t, qx(LAW_Q), rowsTop - 18, bottom, this.isLit('v7r-law'))
  }

  /** The crosshair and the pointed row's card go on a layer of their own: moving them redraws a strip, not the figure. */
  readonly layer = new HoverLayer()
  constructor(box: Box, head: Head, t: Tone) {
    super(box, head, t)
    // start the layer where it will draw, so its first move redraws a strip, not the page from its corner
    const { x, rowsTop } = this.g()
    this.layer.place({ x: this.x + x(0), y: this.y + rowsTop, w: 2, h: this.h - 30 - rowsTop })
  }
  protected hotChanged() {
    const hot = this.hot
    if (hot === null) return this.layer.place(null)
    const { x, rows, rowsTop } = this.g()
    const q = hot % NQ
    const row = Math.floor(hot / NQ)
    const r = rows[row]
    const clamp = { top: r.start + 4, bottom: r.start + r.h - 4 }
    let card: { px: number; py: number; title: string; rows: [string, string][] } | null = null
    if (row === 0) {
      const yr = Q0 + Math.floor(q / 4)
      const c = BY_KIND.years.indexOf(yr)
      if (c >= 0) {
        const v = (k: string) => pct(BY_KIND.rows.find((d) => d.key === k)!.values[c])
        const m = SOCIAL_MAX.find(([y2]) => y2 === yr)
        const rs: [string, string][] = [['Housing associations', v('social')], ['Other landlords, regulated', v('otherRegulated')], ['Free sector', v('free')]]
        if (m) rs.push(['Most allowed, social', pct(m[1])])
        card = { px: x(q), py: (r.top + r.bottom) / 2, title: `Rise on 1 July ${yr}`, rows: rs }
      }
    } else if (row === 1 && q < INVESTORS.length) {
      const d = INVESTORS[q]
      card = { px: x(q), py: (r.top + r.bottom) / 2, title: d.q, rows: [['Bought by investors', fmt(d.bought)], ['Sold by investors', fmt(d.sold)]] }
    } else if (row === 2) {
      const yr = Q0 + Math.floor(q / 4)
      const s = PRIVATE_STOCK.find(([y2]) => y2 === yr)
      const y = (v: number) => r.bottom - ((v - 950_000) / 260_000) * (r.bottom - r.top)
      if (s) card = { px: x((yr - Q0) * 4), py: y(s[1]), title: `1 January ${yr}`, rows: [['Homes let by private landlords', fmt(s[1])]] }
    } else if (row === 3) {
      const hit = REACTIONS.find(([l]) => qOf(l) === q)
      const y = (v: number) => r.bottom - (v / 50) * (r.bottom - r.top)
      if (hit) card = { px: x(q), py: y(hit[1]) + 24, title: hit[0], rows: [['Reactions per listing', String(hit[1])]] }
    }
    const lx = x(q)
    const top = rowsTop
    const bottom = this.h - 30
    // the layer's box: the crosshair and the card, in page units
    let x0 = lx - 2
    let x1 = lx + 2
    let y0 = top
    let y1 = bottom
    const box = card ? tip(measure as CanvasRenderingContext2D, card.px, card.py, card.title, card.rows, this, clamp, false) : null
    if (box) {
      x0 = Math.min(x0, box.x - 2)
      x1 = Math.max(x1, box.x + box.w + 2)
      y0 = Math.min(y0, box.y - 2)
      y1 = Math.max(y1, box.y + box.h + 2)
    }
    const fx = this.x
    const fy = this.y
    this.layer.place({ x: fx + x0, y: fy + y0, w: x1 - x0, h: y1 - y0 }, (ctx) => {
      ctx.translate(-x0, -y0)
      ctx.fillStyle = WHITE
      ctx.fillRect(Math.round(lx), top, 1, bottom - top)
      if (card) tip(ctx, card.px, card.py, card.title, card.rows, this, clamp)
    })
  }
}

/** A thin layer over a figure for what follows the pointer; its box is just what it draws. */
export class HoverLayer extends El {
  private paint: ((ctx: CanvasRenderingContext2D) => void) | null = null
  constructor() {
    super({ x: 0, y: 0, w: 1, h: 1 })
    this.bleed = 4
    this.hit = () => false
  }
  place(box: Box | null, paint?: (ctx: CanvasRenderingContext2D) => void) {
    this.paint = box ? paint ?? null : null
    if (box) Object.assign(this, { x: box.x, y: box.y, w: box.w, h: box.h })
    this.invalidate()
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    this.paint?.(ctx)
  }
}

// --- points: what they measure, and what they allow ---------------------------------------------

const STOPS: [number, number, number][] = [
  [229, 72, 77],
  [242, 179, 61],
  [61, 190, 122],
]
/** Red at no points, through amber, to green at the most. */
function ramp(t: number) {
  const u = Math.max(0, Math.min(1, t)) * (STOPS.length - 1)
  const i = Math.min(STOPS.length - 2, Math.floor(u))
  const f = u - i
  const c = STOPS[i].map((a, j) => Math.round(a + (STOPS[i + 1][j] - a) * f))
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`
}
const PMAX = 250
const euro = (n: number) => `€${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/**
 * Shown while the reader points at "a home's points" in the story, over the column beside it: a dial
 * of points in dots from red to green, cut where social rent and mid-rent end; what earns points; and
 * two facts about them. It paints the sky back over the column it covers, and stays while the pointer
 * is on it.
 */
export class PointsCard extends El {
  private img: HTMLImageElement | null = null
  private wanted = false
  private hovering = false
  private needle: number | null = null
  private timer = 0
  constructor(box: Box, private pageSize: number, private key = 'v7r-points') {
    super(box)
    this.bleed = 30
    this.set({ o: 0, sweep: 0 })
    load(PHOTO).then((img) => {
      this.img = img
      this.invalidate()
    })
    focus.on((keys) => {
      this.wanted = !!keys?.includes(this.key)
      this.update()
    })
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
        this.hovering = on
        if (!on) this.needle = null
        this.update()
        this.invalidate()
      },
      move: (x, y) => {
        const n = this.pointAt(x - 14, y - 16)
        if (n !== this.needle) {
          this.needle = n
          this.invalidate()
        }
      },
    }
    const hit = this.hit.bind(this)
    this.hit = (x, y) => this.v('o') > 0.5 && hit(x, y)
  }
  private update() {
    clearTimeout(this.timer)
    if (this.wanted || this.hovering) {
      this.to({ o: 1 }, 220, 1)
      this.to({ sweep: 1 }, 45, 1)
    } else {
      this.timer = window.setTimeout(() => {
        if (this.wanted || this.hovering) return
        this.to({ o: 0 }, 260, 1)
        this.to({ sweep: 0 }, 200, 1)
      }, 450)
    }
  }
  private dial() {
    const w = this.w - 28
    return { cx: w / 2, cy: 250, R: 150 }
  }
  private pointAt(x: number, y: number): number | null {
    const { cx, cy, R } = this.dial()
    const d = Math.hypot(x - cx, y - cy)
    if (y > cy + 12 || d < R - 70 || d > R + 34) return null
    let a = Math.atan2(y - cy, x - cx)
    if (a < 0) a += Math.PI * 2
    if (a < Math.PI) a = x < cx ? Math.PI : Math.PI * 2
    return Math.round(((a - Math.PI) / Math.PI) * PMAX)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const o = this.v('o')
    if (o <= 0.001) return
    ctx.globalAlpha = alpha(o)
    // the sky back over the column
    if (this.img) {
      const s = this.img.naturalHeight / this.pageSize
      ctx.drawImage(this.img, this.x * s, this.y * s, this.w * s, this.h * s, 0, 0, this.w, this.h)
    }
    ctx.save()
    ctx.translate(14, 16)
    const w = this.w - 28
    const { cx, cy, R } = this.dial()
    ctx.fillStyle = WHITE
    ctx.fillRect(0, -12, w, 2)
    say(ctx, 'How a home earns points', 0, 14, ARCH(700, 19), WHITE)
    wrap('The better the home, the more points it scores, and the higher the rent its landlord may ask.', ARCH(400, 13.5), w).forEach((l, i) => say(ctx, l, 0, 36 + i * 18, ARCH(400, 13.5), 'rgba(255,255,255,0.86)'))
    // the dial: a dot for every five points
    const ang = (p: number) => Math.PI + (p / PMAX) * Math.PI
    const sweep = this.v('sweep')
    const n = PMAX / 5
    for (let i = 0; i <= n; i++) {
      const p = i * 5
      const tt = p / PMAX
      if (tt > sweep + 1e-6) break
      const a = ang(p)
      const near = this.needle !== null && Math.abs(this.needle - p) < 2.5
      dot(ctx, cx + R * Math.cos(a), cy + R * Math.sin(a), (near ? 2.5 : 0) + 2.6 + 3 * tt, ramp(tt))
    }
    // where social rent and mid-rent end
    for (const p of [143, 186]) {
      const a = ang(p)
      ctx.strokeStyle = WHITE
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(cx + (R - 16) * Math.cos(a), cy + (R - 16) * Math.sin(a))
      ctx.lineTo(cx + (R + 16) * Math.cos(a), cy + (R + 16) * Math.sin(a))
      ctx.stroke()
      say(ctx, String(p), cx + (R + 28) * Math.cos(a), cy + (R + 28) * Math.sin(a) + 4, ARCH(700, 11.5), WHITE, 'center')
    }
    const band = (p: number, name: string, cap: string) => {
      const a = ang(p)
      const r = R - 44
      say(ctx, name, cx + r * Math.cos(a), cy + r * Math.sin(a), ARCH(700, 12.5), WHITE, 'center')
      say(ctx, cap, cx + r * Math.cos(a), cy + r * Math.sin(a) + 15, ARCH(500, 11.5), 'rgba(255,255,255,0.72)', 'center')
    }
    band(70, 'Social rent', `up to ${euro(RULES_2026.socialCap)}`)
    band(166, 'Mid-rent', `up to ${euro(RULES_2026.midCap)}`)
    band(226, 'Free', 'no maximum')
    say(ctx, '0', cx - R, cy + 20, ARCH(600, 11.5), 'rgba(255,255,255,0.72)', 'center')
    say(ctx, `${PMAX} points`, cx + R, cy + 20, ARCH(600, 11.5), 'rgba(255,255,255,0.72)', 'center')
    // the needle, or the invitation
    if (this.needle !== null) {
      const p = this.needle
      const a = ang(p)
      ctx.strokeStyle = WHITE
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.moveTo(cx + (R - 24) * Math.cos(a), cy + (R - 24) * Math.sin(a))
      ctx.lineTo(cx + (R + 12) * Math.cos(a), cy + (R + 12) * Math.sin(a))
      ctx.stroke()
      say(ctx, `${p} points`, cx, cy - 28, NARROW(700, 24), WHITE, 'center')
      const what = p <= 143 ? `Social rent: at most ${euro(RULES_2026.socialCap)}` : p <= 186 ? `Mid-rent: at most ${euro(RULES_2026.midCap)}` : 'Free sector: no maximum'
      say(ctx, what, cx, cy - 8, ARCH(600, 12.5), WHITE, 'center')
    } else {
      say(ctx, 'Point at the dial', cx, cy - 10, ARCH(600, 12), 'rgba(255,255,255,0.72)', 'center')
    }
    say(ctx, 'Maximum rents a month, 2026.', cx, cy + 20, ARCH(500, 11.5), 'rgba(255,255,255,0.72)', 'center')
    // what earns points
    const fy = cy + 58
    say(ctx, 'Points are given for', 0, fy, ARCH(700, 13), WHITE)
    const chips: [string, (x: number, y: number) => void][] = [
      ['Floor area', (x, y) => {
        ctx.strokeStyle = WHITE
        ctx.lineWidth = 1.6
        ctx.strokeRect(x - 8, y - 8, 16, 16)
        ctx.strokeRect(x - 8, y - 8, 7, 7)
      }],
      ['Energy label', (x, y) => {
        ;['#3DBE7A', '#9BCB4C', '#F2D33D', '#F29B3D', '#E5484D'].forEach((c, i) => {
          ctx.fillStyle = c
          ctx.fillRect(x - 9, y - 9 + i * 4, 8 + i * 2.5, 3)
        })
      }],
      ['Kitchen and bathroom', (x, y) => {
        ctx.fillStyle = WHITE
        ctx.beginPath()
        ctx.moveTo(x, y - 10)
        ctx.bezierCurveTo(x + 8, y - 1, x + 7, y + 8, x, y + 8)
        ctx.bezierCurveTo(x - 7, y + 8, x - 8, y - 1, x, y - 10)
        ctx.fill()
      }],
      ['Outdoor space', (x, y) => {
        ctx.fillStyle = WHITE
        ctx.fillRect(x - 1, y, 2, 9)
        ctx.beginPath()
        ctx.arc(x, y - 3, 7, 0, Math.PI * 2)
        ctx.fill()
      }],
      ['Value of the home', (x, y) => say(ctx, '€', x, y + 6, ARCH(700, 17), WHITE, 'center')],
    ]
    const step = w / chips.length
    chips.forEach(([label, icon], i) => {
      const x = step * (i + 0.5)
      const y = fy + 38
      ctx.strokeStyle = 'rgba(255,255,255,0.55)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.arc(x, y, 20, 0, Math.PI * 2)
      ctx.stroke()
      icon(x, y)
      wrap(label, ARCH(600, 11.5), step - 6).forEach((l, j) => say(ctx, l, x, y + 38 + j * 14, ARCH(600, 11.5), WHITE, 'center'))
    })
    // two facts
    let ty = fy + 128
    for (const f of [
      `Housing associations ask on average 63% of what their homes’ points allow: €${ASSOCIATION_RENT} a month at the end of 2025.`,
      'Since 1 July 2024 a landlord must state a home’s points; since 2025 municipalities can fine landlords who break the rent rules.',
    ]) {
      for (const l of wrap(f, NEWS7(400, 15.5), w)) {
        say(ctx, l, 0, ty, NEWS7(400, 15.5), WHITE)
        ty += 21
      }
      ty += 8
    }
    ctx.restore()
  }
}

/** Points the eye at where a door is: a short white line under a figure's title, used by doors on the sky. */
export function textWidth(text: string, font: string) {
  measure.font = font
  return measure.measureText(text).width
}


// --- the spread's opening ---------------------------------------------------------------------

/** Seconds since the spread's opening began: `delay` after `page` last came into view. */
export function introClock(page: { visibleSince: number; resetWhenHidden?: boolean }, delay = 0.6) {
  // the opening starts from empty every time: never from the last state it was left in
  page.resetWhenHidden = true
  if (page.visibleSince === 0) page.visibleSince = Infinity
  return {
    at(time: number) {
      return time - page.visibleSince - delay
    },
  }
}

/**
 * Fades an element in during the opening: from `from` seconds, over `dur`, rising a little as it
 * comes. `base` is the opacity it should have once in (a stage's level, for elements a door hides);
 * after the opening the element is left to whatever else sets its opacity.
 */
export function fadeIn(el: El, clock: { at(time: number): number }, from: number, dur: number, base: () => number = () => 1, drift = 14) {
  const own = el.ambient
  let done = false
  // hidden until the opening reaches it, even in a page drawn ahead of being seen
  el.set({ opacity: 0, ty: drift })
  el.ambient = (time) => {
    const busy = own?.(time) ?? false
    const u = Math.max(0, Math.min(1, (clock.at(time) - from) / dur))
    if (u >= 1) {
      if (done) return busy
      done = true
      el.set({ opacity: base(), ty: 0 })
      return true
    }
    done = false
    const e = 1 - Math.pow(1 - u, 3)
    const o = base() * e
    const ty = (1 - e) * drift
    if (el.v('opacity') === o && el.v('ty') === ty) return busy
    el.set({ opacity: o, ty })
    return true
  }
}
