import * as d3 from 'd3'
import { El, type Box } from '../page/elements'
import { C, sans } from './canvas/theme'

/**
 * How many homes will be built: new homes completed each year since 2022 (CBS 82235) to 2025; 2026 from the
 * completions counted so far (86098); 2027 from construction starts 18 months earlier; and the
 * construction industry's forecast (EIB, January 2026) to 2030, against the 100,000 a year target.
 * On the film's sky, in ink only: solid where counted, lighter where estimated, open where forecast.
 * Pointing at a year reads it off.
 */

type Year = {
  year: number
  /** counted, or our estimate for this year (2026 from completions so far, 2027 from starts) */
  homes: number | null
  kind: 'counted' | 'so far' | 'starts' | null
  /** the EIB forecast */
  eib: number | null
}

const INK = '#1d2328'
/**
 * The columns: slim, in ink laid over the film's sky so the sky's colour runs through them; fainter
 * as less certain. No outlines: the estimate from starts is the faintest, capped with a fine line.
 */
const COUNTED = 'rgba(29, 35, 40, 0.8)'
const SO_FAR = 'rgba(29, 35, 40, 0.46)'
const STARTS = 'rgba(29, 35, 40, 0.2)'
const RULE = 'rgba(17, 18, 20, 0.12)'
/** the sky's own cream, for the forecast's rings */
const CREAM = 'rgba(250, 246, 236, 0.9)'
const FROM = 2022
const TO = 2030

let loading: Promise<{ years: Year[]; target: number }> | null = null
function load() {
  return (loading ??= fetch(import.meta.env.BASE_URL + 'data/v10.json')
    .then((r) => r.json())
    .then((v) => {
      const counted = new Map<number, number>(v.completions.map((r: { year: number; homes: number }) => [r.year, r.homes]))
      const pipe = new Map<number, number>(v.model.pipeline.map((r: { year: number; built: number }) => [r.year, r.built]))
      const eib = new Map<number, number>(v.eib.completions.value.map((r: { period: string; value: number }) => [Number(r.period), r.value]))
      const plateauFrom = Math.max(...eib.keys()) + 1
      const years: Year[] = []
      for (let y = FROM; y <= TO; y++) {
        const c = counted.get(y)
        const p = pipe.get(y)
        years.push({
          year: y,
          homes: c ?? p ?? null,
          kind: c != null ? 'counted' : p != null ? (y === Math.min(...pipe.keys()) ? 'so far' : 'starts') : null,
          eib: eib.get(y) ?? (y >= plateauFrom ? v.eib.plateau.value : null),
        })
      }
      return { years, target: v.target as number }
    }))
}

const fmt = (n: number) => Math.round(n).toLocaleString('en-GB')

export class BuildForecast extends El {
  private data: { years: Year[]; target: number } | null = null
  private hover: number | null = null
  constructor(box: Box) {
    super(box)
    void load().then((d) => {
      this.data = d
      this.invalidate()
    })
    this.interaction = {
      cursor: 'crosshair',
      move: (mx) => {
        if (!this.data) return
        const x = this.xs()
        const yr = this.data.years.find((d) => Math.abs(x(d.year)! + x.bandwidth() / 2 - mx) <= x.step() / 2)?.year ?? null
        if (yr !== this.hover) {
          this.hover = yr
          this.invalidate()
        }
      },
      hover: (on) => {
        if (!on && this.hover != null) {
          this.hover = null
          this.invalidate()
        }
      },
    }
  }
  private xs = () =>
    d3
      .scaleBand<number>()
      .domain(this.data!.years.map((d) => d.year))
      .range([48, this.w - 4])
      .paddingInner(0.64)
      .paddingOuter(0.3)

  protected draw(ctx: CanvasRenderingContext2D) {
    if (!this.data) return
    const { years, target } = this.data
    const say = (t: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') => {
      ctx.font = font
      ctx.textAlign = align
      ctx.textBaseline = 'alphabetic'
      ctx.fillStyle = color
      ctx.fillText(t, x, y)
    }
    const x = this.xs()
    const bw = x.bandwidth()
    const top = 112
    const base = this.h - 66
    const y = d3.scaleLinear([0, 110000], [base, top])

    say('How many homes will be built?', 0, 22, '700 24px "Playfair Display"', C.ink)
    const hov = this.hover != null ? years.find((d) => d.year === this.hover) : null
    if (hov) {
      const parts: string[] = []
      if (hov.homes != null) parts.push(hov.kind === 'counted' ? `${fmt(hov.homes)} completed` : `about ${fmt(Math.round(hov.homes / 1000) * 1000)} expected, from ${hov.kind === 'so far' ? 'completions so far' : 'construction started'}`)
      if (hov.eib != null) parts.push(`EIB forecast ${fmt(hov.eib)}`)
      say(`${hov.year}: ${parts.join('; ')}`, 0, 48, sans(500, 14), C.ink)
    } else say('New homes completed each year in the Netherlands', 0, 48, sans(400, 14), C.ink2)

    // the key
    const key: [string, (kx: number, ky: number) => void][] = [
      ['Counted', (kx, ky) => ((ctx.fillStyle = COUNTED), ctx.fillRect(kx + 3, ky, 6, 12))],
      ['Expected, from building under way', (kx, ky) => ((ctx.fillStyle = SO_FAR), ctx.fillRect(kx + 3, ky, 6, 12))],
      ['Industry forecast (EIB)', (kx, ky) => this.ring(ctx, kx + 6, ky + 6)],
    ]
    let kx = 0
    for (const [label, mark] of key) {
      mark(kx, 63)
      say(label, kx + 18, 74, sans(500, 12.5), C.ink2)
      ctx.font = sans(500, 12.5)
      kx += 18 + ctx.measureText(label).width + 20
    }

    // the scale
    for (const v of [0, 25000, 50000, 75000]) {
      ctx.fillStyle = v === 0 ? 'rgba(17, 18, 20, 0.4)' : RULE
      ctx.fillRect(48, Math.round(y(v)), this.w - 52, 1)
      if (v % 50000 === 0) say(v === 0 ? '0' : `${v / 1000},000`, 40, y(v) + 4, sans(400, 11.5), C.ink2, 'right')
    }
    // the target: a fine dotted line, named above its left end
    ctx.fillStyle = 'rgba(17, 18, 20, 0.5)'
    for (let tx = 48; tx < this.w - 4; tx += 5) ctx.fillRect(tx, Math.round(y(target)), 1.5, 1)
    say(`Target: ${fmt(target)} a year`, 48, y(target) - 8, sans(600, 12.5), C.ink)

    // the columns
    for (const d of years) {
      if (d.homes == null || !d.kind) continue
      const bx = x(d.year)!
      ctx.globalAlpha = hov && hov.year !== d.year ? 0.55 : 1
      const h = base - y(d.homes)
      if (d.kind === 'counted') {
        ctx.fillStyle = COUNTED
        ctx.fillRect(bx, y(d.homes), bw, h)
      } else if (d.kind === 'so far') {
        ctx.fillStyle = SO_FAR
        ctx.fillRect(bx, y(d.homes), bw, h)
      } else {
        ctx.fillStyle = STARTS
        ctx.fillRect(bx, y(d.homes), bw, h)
        ctx.fillStyle = SO_FAR
        ctx.fillRect(bx, Math.round(y(d.homes)), bw, 1.5)
      }
      ctx.globalAlpha = 1
    }
    // the industry's forecast: a thin line through open rings
    const eib = years.filter((d) => d.eib != null)
    // segments stop at the rings' edges, so the rings stay open
    ctx.strokeStyle = 'rgba(29, 35, 40, 0.7)'
    ctx.lineWidth = 1
    for (let i = 1; i < eib.length; i++) {
      const [ax, ay] = [x(eib[i - 1].year)! + bw / 2, y(eib[i - 1].eib!)]
      const [bx2, by] = [x(eib[i].year)! + bw / 2, y(eib[i].eib!)]
      const len = Math.hypot(bx2 - ax, by - ay)
      const k = 5 / len
      ctx.beginPath()
      ctx.moveTo(ax + (bx2 - ax) * k, ay + (by - ay) * k)
      ctx.lineTo(bx2 - (bx2 - ax) * k, by - (by - ay) * k)
      ctx.stroke()
    }
    for (const d of eib) this.ring(ctx, x(d.year)! + bw / 2, y(d.eib!))
    const last = eib[eib.length - 1]
    say('EIB: about', x(last.year)! + bw, y(last.eib!) + 24, sans(600, 12.5), C.ink, 'right')
    say(`${fmt(last.eib!)} a year`, x(last.year)! + bw, y(last.eib!) + 40, sans(600, 12.5), C.ink, 'right')

    for (const yr of [2022, 2025, 2030]) say(String(yr), x(yr)! + bw / 2, base + 18, sans(400, 11.5), C.ink2, 'center')
    say('The industry expects about 85,000 a year from 2028: well short of the target.', 0, this.h - 22, sans(500, 13.5), C.ink)
    say('Sources: CBS (82235, 86098); EIB, January 2026, as reported.', 0, this.h - 2, sans(400, 11.5), C.ink2)
  }

  /** an open ring on the sky: the sky shows through */
  private ring(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
    ctx.beginPath()
    ctx.arc(cx, cy, 3.6, 0, Math.PI * 2)
    ctx.fillStyle = CREAM
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
}
