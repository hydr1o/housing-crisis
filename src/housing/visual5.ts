import * as d3 from 'd3'
import { El } from '../page/elements'
import { PAGE_W } from '../page/PageCanvas'
import { focus } from './canvas/focus'
import { C, sans, serif } from './canvas/theme'

/**
 * Visual 5, the shortage. Across the top of both pages runs the street from Vivarium (2019), one
 * frame cut into modules that repeat without end (scripts/images/vivarium.py), with HELP chalked
 * on a single roof. The left page tells the story and counts the young adults stuck at home in
 * the same houses; the right page sets the Netherlands against the rest of the EU, then shows the
 * shortage itself.
 */

type Box = { x: number; y: number; w: number; h: number }

/** The spread's colour: the green of the film's houses, deepened to read on paper. */
export const GREEN = '#2F6B45'
const GREEN_SOFT = 'rgba(47, 107, 69, 0.16)'
/** The stuck house's walls (scripts/images/stuck-house.py, RED), for the "1" of "1 in 4". */
const HOUSE_RED = '#A81E18'
/** Chapter two's red, as on its cover. */
export const DEMAND_RED = '#A3201B'
const MUTED = '#cfd2d7'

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

function wrap(ctx: CanvasRenderingContext2D, s: string, font: string, w: number) {
  ctx.font = font
  const lines: string[] = []
  let line = ''
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > w) {
      lines.push(line)
      line = word
    } else line = next
  }
  lines.push(line)
  return lines
}

const dot = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) => {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
const fmt = d3.format(',')

// --- the street ----------------------------------------------------------------------------------

type Band = 'a' | 's' | 'b' | 'c'

/** Where each band sits in the still (source px) and how wide its module is: one house, or for the street one lamp. */
const BANDS: Record<Band, { y: number; w: number }> = {
  a: { y: 0, w: 162 }, // the far row: front gardens, doors
  s: { y: 152, w: 345 }, // the street
  b: { y: 233, w: 187 }, // the middle row: roofs, back walls, gardens (HELP's row)
  c: { y: 460, w: 212 }, // the back fence and the near row of roofs
}
const STILL_H = 653
const ORDER: Band[] = ['a', 's', 'b', 'c']
/** How far each band's repeat is shifted, source px, so the rows don't line up as a grid. */
const PHASE: Record<Band, number> = { a: 40, s: 150, b: 0, c: 80 }

/** The rows of the still the spread shows: the far row's front gardens down to the near row's roofs. */
const CROP = { top: 40, bottom: 540 }
/** Page units per source px. */
export const STREET_K = 1.08
export const STREET_H = Math.round((CROP.bottom - CROP.top) * STREET_K)
/** The house with HELP on its roof, counted from the left edge of the spread: on the right page, near the spine. */
const HELP_AT = 9

type Modules = Record<Band | 'help', HTMLImageElement>
let modules: Promise<Modules> | null = null
function loadModules(): Promise<Modules> {
  const one = (name: string) =>
    new Promise<HTMLImageElement>((ok, fail) => {
      const img = new Image()
      img.onload = () => ok(img)
      img.onerror = fail
      img.src = `${import.meta.env.BASE_URL}images/vivarium/${name}.png`
    })
  modules ??= Promise.all([...ORDER, 'help'].map(one)).then(([a, s, b, c, help]) => ({ a, s, b, c, help }))
  return modules
}

let strip: Promise<HTMLCanvasElement> | null = null
/** Both pages' worth of street at the still's own resolution, modules laid edge to edge so no seam shows when scaled. */
function streetStrip(): Promise<HTMLCanvasElement> {
  strip ??= loadModules().then((m) => {
    const cv = document.createElement('canvas')
    cv.width = Math.ceil((2 * PAGE_W) / STREET_K) + 2
    cv.height = STILL_H
    const ctx = cv.getContext('2d')!
    for (const band of ORDER) {
      const { y, w } = BANDS[band]
      for (let i = 0, x = -PHASE[band]; x < cv.width; i++, x += w) ctx.drawImage(band === 'b' && i === HELP_AT ? m.help : m[band], x, y)
    }
    return cv
  })
  return strip
}

/** One page's half of the street: `side` 0 is the left page, 1 the right; they meet at the spine without a seam. */
export class StreetBand extends El {
  private cv: HTMLCanvasElement | null = null
  constructor(
    box: Box,
    private side: 0 | 1,
  ) {
    super(box)
    void streetStrip().then((cv) => {
      this.cv = cv
      this.invalidate()
    })
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!this.cv) return
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.cv, this.side * (PAGE_W / STREET_K), CROP.top, this.w / STREET_K, CROP.bottom - CROP.top, 0, 0, this.w, this.h)
  }
}

/** "chapter two" with "Demand" in the cover's red serif. */
export class ChapterTwoLabel extends El {
  /** In ink and the chapter's red; on a photo, both in one colour (as visual 7's, in white). */
  constructor(box: Box, private ink = C.ink, private word = DEMAND_RED) {
    super(box)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    label(ctx, 'chapter two', 0, 22, `600 22px "Antonio"`, this.ink)
    ctx.font = `600 22px "Antonio"`
    const w = ctx.measureText('chapter two ').width
    label(ctx, 'Demand', w + 4, 22, `700 22px "Playfair Display"`, this.word)
  }
}

// --- the title ---------------------------------------------------------------------------------------

const TITLE = 'THE SHORTAGE'
const titleFont = (size: number) => `700 ${size}px "Cabin Sketch"`
/** Cabin Sketch is hatched, so it reads grey: a thin ink stroke over the fill closes up the hatching. */
const TITLE_STROKE = 1.4
/** The title's cap height as a share of its size, for setting it under the chapter row. */
export const TITLE_CAP = 0.7

/** The title's size: "THE SHORTAGE" at this size fills the 700-wide text column. */
export const TITLE_SIZE = 100

/** "THE SHORTAGE" on one line in chalk capitals; its baseline is the box's foot. */
export class ShortageTitle extends El {
  constructor(box: Box) {
    super(box)
    void document.fonts.load(titleFont(TITLE_SIZE), TITLE).then(() => this.invalidate())
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const size = TITLE_SIZE
    ctx.font = titleFont(size)
    ctx.letterSpacing = `${0.02 * size}px`
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    ctx.fillStyle = C.ink
    ctx.fillText(TITLE, -size * 0.02, this.h)
    ctx.lineJoin = 'round'
    ctx.lineWidth = TITLE_STROKE
    ctx.strokeStyle = C.ink
    ctx.strokeText(TITLE, -size * 0.02, this.h)
    ctx.letterSpacing = '0px'
  }
}

// --- who is at risk: the phrases in the text, and the note they open ---------------------------------

/** The phrases' look in the text: underlined in green, filled when pointed at. */
export const RISK_TONE = { outline: GREEN, fill: GREEN_SOFT }
type Risk = { figure: string; text: string }
/** Keys of the linked phrases in the left page's text, and what each one shows. */
export const RISKS: Record<string, Risk> = {
  'v5-young': { figure: '26.5%', text: 'of young adults living with their parents want to move and cannot find a home. CBS, WoON 2024.' },
  'v5-students': { figure: '20,200', text: 'student homes short in 2025/26. Landelijke Monitor Studentenhuisvesting 2026.' },
  'v5-renters': { figure: '43%', text: 'of their income goes on housing for the lowest-income private renters. CBS, 2024.' },
  'v5-homeless': { figure: '33,000', text: 'homeless adults aged 18 to 65 in 2024, up 24% since 2022. CBS.' },
}

/** The margin note: empty until a risk phrase is pointed at, then its figure and a line. */
export class RiskNote extends El {
  private key: string | null = null
  constructor(box: Box) {
    super(box)
    focus.on((keys) => {
      const k = keys?.find((x) => x in RISKS) ?? null
      if (k !== this.key) {
        this.key = k
        this.invalidate()
      }
    })
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!this.key) return
    const r = RISKS[this.key]
    ctx.fillStyle = GREEN
    ctx.fillRect(0, 0, 2, this.h)
    label(ctx, r.figure, 16, 40, sans(800, 40), GREEN)
    ctx.font = sans(800, 40)
    const fw = ctx.measureText(r.figure).width
    const lines = wrap(ctx, r.text, serif(400, 16), this.w - fw - 40)
    lines.forEach((s, i) => label(ctx, s, 16 + fw + 14, 18 + i * 21, serif(400, 16), C.ink))
  }
}

// --- the young adults who cannot leave, in the film's houses --------------------------------------------

/** CBS, WoON (every three years; 2024 is the latest): % of young adults living with their parents who want to move and cannot find a home. */
const STUCK: [number, number][] = [
  [2018, 7.7],
  [2021, 13.1],
  [2024, 26.5],
]
/**
 * The house each young adult is stuck in: a suburban house cut from an aerial photo, plain in the
 * Vivarium green, and red with the film's HELP chalked on its roof (scripts/images/stuck-house.py): 720 × 401.
 */
const HOUSE_ASPECT = 401 / 720
type Houses = { plain: HTMLImageElement; help: HTMLImageElement }
let houses: Promise<Houses> | null = null
function loadHouses(): Promise<Houses> {
  const one = (name: string) =>
    new Promise<HTMLImageElement>((ok, fail) => {
      const img = new Image()
      img.onload = () => ok(img)
      img.onerror = fail
      img.src = `${import.meta.env.BASE_URL}images/vivarium/${name}.webp`
    })
  houses ??= Promise.all([one('stuck-house'), one('stuck-house-help')]).then(([plain, help]) => ({ plain, help }))
  return houses
}

/**
 * One in four, in four houses: the stuck one red, HELP chalked on its roof; the other three green.
 * The text's "young adults" phrase lights the stuck one. Under it, "1 in 4" and where it came from.
 */
export class StuckFour extends El {
  private m: Houses | null = null
  private lit = false
  private readonly gap = 22
  constructor(box: Box) {
    super(box)
    void loadHouses().then((m) => {
      this.m = m
      this.invalidate()
    })
    focus.on((keys) => {
      const lit = !!keys?.includes('v5-young')
      if (lit !== this.lit) {
        this.lit = lit
        this.invalidate()
      }
    })
  }
  /** One house's width and height. */
  get cell() {
    const w = (this.w - this.gap) / 2
    return { w, h: w * HOUSE_ASPECT }
  }
  get gridBottom() {
    return 2 * this.cell.h + this.gap
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!this.m) return
    const { w, h } = this.cell
    ctx.imageSmoothingQuality = 'high'
    for (let i = 0; i < 4; i++) {
      const x = (i % 2) * (w + this.gap)
      const y = Math.floor(i / 2) * (h + this.gap)
      ctx.drawImage(i === 0 ? this.m.help : this.m.plain, x, y, w, h)
    }
    if (this.lit) {
      ctx.fillStyle = GREEN
      ctx.fillRect(4, h + 6, w - 8, 3.5)
    }
    const [latest, ...earlier] = [...STUCK].reverse()
    const fy = this.gridBottom + 84
    // the one in red, like its house; the four in green, like theirs
    ctx.font = sans(800, 72)
    const one = ctx.measureText('1').width
    label(ctx, '1', -3, fy, sans(800, 72), HOUSE_RED)
    label(ctx, ' in 4', -3 + one, fy, sans(800, 72), GREEN)
    ctx.font = sans(800, 72)
    const fx = ctx.measureText('1 in 4').width + 18
    label(ctx, `${latest[1]}% in ${latest[0]}, up from`, fx, fy - 34, sans(600, 16), C.ink)
    label(ctx, earlier.reverse().map(([yr, v]) => `${v}% in ${yr}`).join(' and ') + '.', fx, fy - 13, sans(600, 16), C.ink)
    label(ctx, 'CBS, WoON. The survey runs every three years.', fx, fy + 8, sans(400, 14), C.ink3)
  }
}

// --- the Netherlands against the EU ----------------------------------------------------------------

/** public/data/v5-europe.json, from scripts/data/v5-europe.py */
type Series = { geo: string; name: string; values: (number | null)[] }
type Block = { source: string; years: number[]; series: Series[] }
type Europe = { burden: Block; income: Block }
let europe: Europe | null = null
let europeLoading: Promise<void> | null = null
const europeWaiting = new Set<El>()
function loadEurope(el: El) {
  europeWaiting.add(el)
  europeLoading ??= fetch(import.meta.env.BASE_URL + 'data/v5-europe.json')
    .then((r) => r.json())
    .then((e: Europe) => {
      europe = e
      for (const w of europeWaiting) w.invalidate()
    })
}

/** The Netherlands' place among EU members in a year, 1 = highest. */
function rankIn(b: Block, year: number) {
  const i = b.years.indexOf(year)
  const vals = b.series.filter((s) => s.geo !== 'EU' && s.values[i] != null).sort((p, q) => q.values[i]! - p.values[i]!)
  return { rank: vals.findIndex((s) => s.geo === 'NL') + 1, of: vals.length }
}

type Scales = { x: d3.ScaleLinear<number, number>; y: d3.ScaleLinear<number, number> }
interface LinesSpec {
  block: keyof Europe
  domain: [number, number]
  ticks: number[]
  /** The gridline drawn strong (the base), if any. */
  base?: number
  /** A gridline's label; the top one may carry the unit. */
  tick: (v: number, top: boolean) => string
  /** A value as the labels say it. */
  value: (v: number) => string
  /** Countries labelled at the end besides the Netherlands and the reference line. */
  named: string[]
  /** Room right of the last year for end labels. */
  right: number
  big?: boolean
  notes?: (ctx: CanvasRenderingContext2D, s: Scales, b: Block) => void
}

/**
 * One line per EU country: the Netherlands in green, the reference (EU or euro area) dashed, the
 * rest pale. Pointing picks the nearest line at that year and labels it, with the Netherlands and
 * the reference, on the lines themselves: no cards.
 */
class EuroLines extends El {
  private hover: { geo: string; year: number } | null = null
  constructor(
    box: Box,
    private spec: LinesSpec,
  ) {
    super(box)
    loadEurope(this)
    this.interaction = {
      cursor: 'crosshair',
      hover: (on) => {
        if (!on && this.hover) {
          this.hover = null
          this.invalidate()
        }
      },
      move: (mx, my) => {
        if (!europe) return
        const b = europe[this.spec.block]
        const { x, y } = this.scales()
        const [y0, y1] = x.domain()
        const year = Math.max(y0, Math.min(y1, Math.round(x.invert(mx))))
        const i = b.years.indexOf(year)
        let best = 'NL'
        let dist = 30
        for (const s of b.series) {
          const v = s.values[i]
          if (v == null) continue
          const d = Math.abs(y(v) - my)
          if (d < dist) {
            dist = d
            best = s.geo
          }
        }
        if (best !== this.hover?.geo || year !== this.hover?.year) {
          this.hover = { geo: best, year }
          this.invalidate()
        }
      },
    }
  }

  private scales(): Scales {
    const b = europe![this.spec.block]
    const x = d3.scaleLinear([b.years[0], b.years[b.years.length - 1]], [2, this.w - this.spec.right])
    const y = d3.scaleLinear(this.spec.domain, [this.h - 30, 14])
    return { x, y }
  }

  private path(ctx: CanvasRenderingContext2D, b: Block, values: (number | null)[]) {
    const { x, y } = this.scales()
    ctx.beginPath()
    let pen = false
    values.forEach((v, i) => {
      if (v == null) return void (pen = false)
      if (pen) ctx.lineTo(x(b.years[i]), y(v))
      else ctx.moveTo(x(b.years[i]), y(v))
      pen = true
    })
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    if (!europe) return
    const sp = this.spec
    const b = europe[sp.block]
    const s = this.scales()
    const { x, y } = s
    const [x0, x1] = x.range()
    const last = b.years.length - 1
    const find = (geo: string) => b.series.find((q) => q.geo === geo)!
    const tickFont = sans(400, sp.big ? 13 : 12)

    for (const v of sp.ticks) {
      const strong = v === sp.base
      ctx.fillStyle = strong ? C.ink : C.grid
      ctx.fillRect(x0, y(v) - 0.5, x1 - x0, strong ? 1.2 : 1)
    }
    const step = sp.big ? 3 : 5
    for (const yr of b.years) if ((yr - b.years[0]) % step === 0 || yr === b.years[last]) label(ctx, String(yr), x(yr), this.h - 8, sans(500, 12.5), C.ink2, yr === b.years[0] ? 'left' : 'center')

    const picked = this.hover && this.hover.geo !== 'NL' && this.hover.geo !== 'EU' ? this.hover.geo : null
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    // lines that run past the top are cut there (a note says which)
    ctx.save()
    ctx.beginPath()
    ctx.rect(x0 - 6, y(sp.domain[1]) - 2, x1 - x0 + 12, y(sp.domain[0]) - y(sp.domain[1]) + 8)
    ctx.clip()
    for (const q of b.series) {
      if (q.geo === 'NL' || q.geo === 'EU' || q.geo === picked) continue
      ctx.strokeStyle = MUTED
      ctx.lineWidth = 1.1
      this.path(ctx, b, q.values)
      ctx.stroke()
    }
    const ref = find('EU')
    ctx.strokeStyle = C.ink2
    ctx.lineWidth = 1.5
    ctx.setLineDash([5, 4])
    this.path(ctx, b, ref.values)
    ctx.stroke()
    ctx.setLineDash([])
    if (picked) {
      ctx.strokeStyle = C.ink
      ctx.lineWidth = 1.8
      this.path(ctx, b, find(picked).values)
      ctx.stroke()
    }
    const nl = find('NL')
    ctx.strokeStyle = GREEN
    ctx.lineWidth = sp.big ? 3.4 : 2.8
    this.path(ctx, b, nl.values)
    ctx.stroke()
    ctx.restore()

    // the gridlines' labels, over the lines
    sp.ticks.forEach((v, k) => label(ctx, sp.tick(v, k === sp.ticks.length - 1), x0, y(v) - 6, tickFont, C.ink3, 'left', 4))

    // end labels, nudged apart
    const ex = x(b.years[last])
    const ends = [nl, ref, ...sp.named.map(find), ...(picked && !sp.named.includes(picked) ? [find(picked)] : [])]
      .filter((q) => q.values[last] != null)
      .map((q) => ({ q, y: y(q.values[last]!) }))
      .sort((p, r) => p.y - r.y)
    for (let k = 1; k < ends.length; k++) ends[k].y = Math.max(ends[k].y, ends[k - 1].y + 16)
    for (const { q, y: ly } of ends) {
      const nlq = q.geo === 'NL'
      const color = nlq ? GREEN : q.geo === 'EU' ? C.ink2 : q.geo === picked ? C.ink : C.ink3
      dot(ctx, ex, y(q.values[last]!), nlq ? 4.5 : 3, color)
      label(ctx, `${q.name} ${sp.value(q.values[last]!)}`, ex + 10, ly + 4.5, sans(nlq ? 700 : q.geo === picked ? 700 : 500, nlq ? 14.5 : 13), color, 'left', 4)
    }

    sp.notes?.(ctx, s, b)

    // the year pointed at: a hairline, and the lines' values written beside their dots
    if (this.hover) {
      const i = b.years.indexOf(this.hover.year)
      const hx = x(this.hover.year)
      ctx.fillStyle = C.ink3
      ctx.fillRect(hx - 0.4, y(sp.domain[1]), 0.8, y(sp.domain[0]) - y(sp.domain[1]))
      label(ctx, String(this.hover.year), hx, y(sp.domain[1]) - 4, sans(700, 13), C.ink, 'center', 4)
      const rows = [nl, ref, ...(picked ? [find(picked)] : [])]
        .filter((q) => q.values[i] != null)
        .map((q) => ({ q, v: q.values[i]!, y: y(q.values[i]!) }))
        .sort((p, r) => p.y - r.y)
      for (let k = 1; k < rows.length; k++) rows[k].y = Math.max(rows[k].y, rows[k - 1].y + 17)
      const flip = hx > x1 - 170
      for (const r of rows) {
        const color = r.q.geo === 'NL' ? GREEN : r.q.geo === 'EU' ? C.ink2 : C.ink
        dot(ctx, hx, y(r.v), 3.8, color)
        label(ctx, `${r.q.name} ${sp.value(r.v)}`, hx + (flip ? -9 : 9), r.y + 4.5, sans(700, 13), color, flip ? 'right' : 'left', 4)
      }
    }
  }
}

/** House prices against disposable income, 2015 = 100 (OECD), each EU country it covers. */
export class PriceToIncome extends EuroLines {
  constructor(box: Box) {
    super(box, {
      block: 'income',
      domain: [50, 172],
      ticks: [50, 75, 100, 125, 150],
      base: 100,
      tick: (v, top) => (v === 100 ? '2015 level' : v < 100 ? `−${100 - v}%` : `+${v - 100}%${top ? ' vs 2015' : ''}`),
      value: (v) => (v >= 100 ? `+${Math.round(v - 100)}%` : `−${Math.round(100 - v)}%`),
      named: ['PT', 'RO'],
      right: 150,
      big: true,
      notes: (ctx, { x, y }, b) => {
        // the Netherlands' high point, and its place among the countries that year
        const nl = b.series.find((q) => q.geo === 'NL')!
        const i = nl.values.reduce<number>((best, v, k) => ((v ?? 0) > (nl.values[best] ?? 0) ? k : best), 0)
        const yr = b.years[i]
        const v = nl.values[i]!
        const r = rankIn(b, yr)
        dot(ctx, x(yr), y(v), 4, GREEN)
        ctx.strokeStyle = GREEN
        ctx.lineWidth = 0.9
        ctx.beginPath()
        ctx.moveTo(x(yr), y(v) - 7)
        ctx.lineTo(x(yr), y(162) + 6)
        ctx.stroke()
        label(ctx, `${yr}: +${Math.round(v - 100)}%, ${ordinal(r.rank)} of ${r.of}`, x(yr) - 6, y(162), sans(600, 13.5), GREEN, 'right', 4)
      },
    })
  }
}

// --- the shortage itself --------------------------------------------------------------------------

/** Primos 2026, table 3.2: the statistical shortage, homes. */
const SHORTAGE: [number, number][] = [
  [2018, 262000],
  [2019, 294000],
  [2020, 331000],
  [2021, 279000],
  [2022, 315000],
  [2023, 390000],
  [2024, 401000],
  [2025, 396000],
  [2026, 384000],
]
/** 2% of the stock, in homes: the shortage at which a market still lets people move (384,000 is 4.6%). */
const HEALTHY = Math.round(((384000 / 4.6) * 2) / 1000) * 1000

/** The shortage since 2018, and the way down to 2% by 2034 at 100,000 new homes a year. */
export class ShortageLine extends El {
  private hover: number | null = null
  /** "at 100,000 new homes a year", underlined like the text's phrases: where it sits, and whether it's pointed at */
  private link = { x: 0, y: 0, w: 0, h: 0 }
  private linkOn = false
  constructor(box: Box) {
    super(box)
    const pointLink = (on: boolean) => {
      if (on === this.linkOn) return
      this.linkOn = on
      focus.set(on ? [TARGET_KEY] : null)
      this.invalidate()
    }
    this.interaction = {
      cursor: 'crosshair',
      hover: (on) => {
        if (!on) pointLink(false)
        if (!on && this.hover !== null) {
          this.hover = null
          this.invalidate()
        }
      },
      move: (mx, my) => {
        const l = this.link
        const onLink = mx >= l.x - 4 && mx <= l.x + l.w + 4 && my >= l.y - 4 && my <= l.y + l.h + 4
        pointLink(onLink)
        const yr = Math.round(this.x_().invert(mx))
        const next = onLink ? null : SHORTAGE.some(([y]) => y === yr) ? yr : null
        if (next !== this.hover) {
          this.hover = next
          this.invalidate()
        }
      },
    }
  }
  private x_ = () => d3.scaleLinear([2018, 2034], [2, this.w - 12])
  protected draw(ctx: CanvasRenderingContext2D) {
    const x = this.x_()
    const y = d3.scaleLinear([0, 450000], [this.h - 28, 12])
    for (const v of [0, 100000, 200000, 300000, 400000]) {
      ctx.fillStyle = v ? C.grid : C.ink
      ctx.fillRect(x(2018), y(v) - 0.5, x(2034) - x(2018), v ? 1 : 1.2)
      if (v) label(ctx, v === 400000 ? '400,000 homes' : `${v / 1000},000`, x(2018), y(v) - 5, sans(400, 12), C.ink3)
    }
    for (const yr of [2018, 2022, 2026, 2030, 2034]) label(ctx, String(yr), x(yr), this.h - 8, sans(500, 12.5), C.ink2, yr === 2018 ? 'left' : 'center')
    // 2%: the line it should be under
    ctx.strokeStyle = GREEN
    ctx.lineWidth = 1
    ctx.setLineDash([2, 3])
    ctx.beginPath()
    ctx.moveTo(x(2018), y(HEALTHY))
    ctx.lineTo(x(2034), y(HEALTHY))
    ctx.stroke()
    // the way there, at 100,000 new homes a year (Primos: 2% in the course of 2034)
    ctx.strokeStyle = C.ink3
    ctx.setLineDash([5, 4])
    ctx.beginPath()
    ctx.moveTo(x(2026), y(384000))
    ctx.lineTo(x(2034), y(HEALTHY))
    ctx.stroke()
    ctx.setLineDash([])
    label(ctx, `2%, enough room to move: about ${fmt(HEALTHY)}`, x(2018) + 2, y(HEALTHY) + 18, sans(500, 12.5), GREEN, 'left', 4)
    // "at 100,000 new homes a year" opens the homes actually built, in place of the price chart
    const lx = x(2029.6)
    const linkY = y(300000) - 14
    const phrase = 'at 100,000 new homes a year'
    ctx.font = sans(500, 12.5)
    const pw = ctx.measureText(phrase).width
    this.link = { x: lx, y: linkY - 12, w: pw, h: 16 }
    if (this.linkOn) {
      ctx.fillStyle = GREEN_SOFT
      ctx.fillRect(lx - 3, linkY - 13, pw + 6, 18)
    }
    label(ctx, phrase, lx, linkY, sans(500, 12.5), C.ink, 'left', 4)
    ctx.fillStyle = GREEN
    ctx.fillRect(lx, linkY + 3, pw, 1.4)
    label(ctx, 'down to 2% in 2034', lx, y(300000) + 5, sans(400, 12.5), C.ink2, 'left', 4)
    ctx.strokeStyle = GREEN
    ctx.lineWidth = 2.8
    ctx.lineJoin = 'round'
    ctx.beginPath()
    SHORTAGE.forEach(([yr, v], i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, x(yr), y(v)))
    ctx.stroke()
    const [ly, lv] = SHORTAGE[SHORTAGE.length - 1]
    dot(ctx, x(ly), y(lv), 4.5, GREEN)
    label(ctx, `${fmt(lv)} in ${ly}`, x(ly) + 9, y(lv) - 9, sans(700, 14), GREEN, 'left', 4)
    const hover = this.hover
    if (hover !== null) {
      const [hy, hv] = SHORTAGE.find(([yr]) => yr === hover)!
      ctx.fillStyle = C.ink3
      ctx.fillRect(x(hy) - 0.4, y(450000), 0.8, y(0) - y(450000))
      dot(ctx, x(hy), y(hv), 4, GREEN)
      label(ctx, `${hy}: ${fmt(hv)}`, x(hy) + (hy > 2023 ? -8 : 8), y(hv) + 22, sans(700, 13), C.ink, hy > 2023 ? 'right' : 'left', 4)
    }
  }
}

// --- the homes actually built, against the 100,000 ---------------------------------------------------

/** The focus key "at 100,000 new homes a year" sends. */
export const TARGET_KEY = 'v5-target'
const TARGET = { homes: 100000, from: 2022 }

/**
 * New homes completed each year since the target of 100,000 a year was set (CBS 82235, as in
 * visual 2, in this spread's green): bars under the target line, each year's shortfall outlined
 * above its bar, and the axes named.
 */
export class TargetBars extends El {
  private years: { year: number; homes: number }[] | null = null
  constructor(box: Box) {
    super(box)
    void fetch(import.meta.env.BASE_URL + 'data/building.json')
      .then((r) => r.json())
      .then((b: { series: { year: number; newBuild: number | null }[] }) => {
        this.years = b.series.filter((d) => d.year >= TARGET.from && d.newBuild != null).map((d) => ({ year: d.year, homes: d.newBuild! }))
        this.invalidate()
      })
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!this.years) return
    const base = this.h - 34
    const y = d3.scaleLinear([0, 112000], [base, 30])
    const left = 34
    const right = this.w - 150
    // the axes' names: up the left, the homes finished; under the years, the year
    ctx.save()
    ctx.translate(12, (base + 30) / 2)
    ctx.rotate(-Math.PI / 2)
    label(ctx, 'Construction finished (homes)', 0, 0, sans(600, 13), C.ink2, 'center')
    ctx.restore()
    label(ctx, 'Year', right, base + 22, sans(600, 13), C.ink2, 'right')
    for (const v of [25000, 50000, 75000]) {
      ctx.fillStyle = C.grid
      ctx.fillRect(left, y(v) - 0.5, right - left, 1)
      label(ctx, fmt(v), left, y(v) - 6, sans(400, 12), C.ink3)
    }
    label(ctx, '0', left, base - 6, sans(400, 12), C.ink3)
    const bx = d3.scaleBand(this.years.map((d) => String(d.year)), [left + 90, right - 40]).padding(0.42)
    const bw = bx.bandwidth()
    for (const d of this.years) {
      const x0 = bx(String(d.year))!
      // the homes built
      ctx.fillStyle = GREEN
      ctx.fillRect(x0, y(d.homes), bw, base - y(d.homes))
      label(ctx, fmt(d.homes), x0 + bw / 2, y(d.homes) + 24, sans(700, 15), '#fff', 'center')
      // and the ones that weren't: outlined up to the target
      ctx.strokeStyle = GREEN
      ctx.lineWidth = 1.2
      ctx.setLineDash([4, 3])
      ctx.strokeRect(x0 + 0.6, y(TARGET.homes) + 0.6, bw - 1.2, y(d.homes) - y(TARGET.homes) - 1.2)
      ctx.setLineDash([])
      label(ctx, `${fmt(TARGET.homes - d.homes)}`, x0 + bw / 2, (y(TARGET.homes) + y(d.homes)) / 2 + 1, sans(700, 14), GREEN, 'center')
      label(ctx, 'short', x0 + bw / 2, (y(TARGET.homes) + y(d.homes)) / 2 + 17, sans(400, 12.5), C.ink2, 'center')
      label(ctx, String(d.year), x0 + bw / 2, base + 22, sans(500, 13.5), C.ink2, 'center')
    }
    ctx.fillStyle = C.ink
    ctx.fillRect(left, base, right - left, 1.2)
    // the target, as in visual 2
    ctx.fillStyle = GREEN
    ctx.fillRect(left, y(TARGET.homes) - 1.2, right - left, 2.4)
    label(ctx, 'Target: 100,000 a year', left, y(TARGET.homes) - 12, sans(600, 15), C.ink, 'left', 5)
    // all the years together
    const short = d3.sum(this.years, (d) => TARGET.homes - d.homes)
    const first = this.years[0].year
    const last = this.years[this.years.length - 1].year
    label(ctx, fmt(short), right + 18, y(TARGET.homes) + 26, sans(800, 26), GREEN)
    label(ctx, `homes short,`, right + 18, y(TARGET.homes) + 46, sans(400, 13.5), C.ink2)
    label(ctx, `${first}–${last}`, right + 18, y(TARGET.homes) + 63, sans(400, 13.5), C.ink2)
  }
}

/** While `key` is in focus, `into` takes the place of `out`: one set fades out as the other fades in. */
export function swapOnFocus(key: string, out: El[], into: El[]) {
  for (const el of into) el.set({ opacity: 0 })
  let shown = false
  focus.on((keys) => {
    const on = !!keys?.includes(key)
    if (on === shown) return
    shown = on
    for (const el of out) el.to({ opacity: on ? 0 : 1 }, 260, 1)
    for (const el of into) el.to({ opacity: on ? 1 : 0 }, 260, 1)
  })
}

/** 427,000 households looking against 43,000 homes free: a square for every thousand. */
export class LookingFree extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    const s = 9
    const pitch = 11.5
    const cols = Math.floor((this.w - 170) / pitch)
    const block = (n: number, y0: number, color: string) => {
      for (let i = 0; i < n; i++) {
        ctx.fillStyle = color
        ctx.fillRect((i % cols) * pitch, y0 + Math.floor(i / cols) * pitch, s, s)
      }
      return y0 + Math.ceil(n / cols) * pitch
    }
    const gx = cols * pitch + 14
    const y1 = block(427, 0, C.ink2)
    label(ctx, '427,000', gx, 22, sans(800, 22), C.ink)
    label(ctx, 'households looking', gx, 42, sans(400, 13.5), C.ink2)
    label(ctx, 'for a home', gx, 59, sans(400, 13.5), C.ink2)
    const y2 = y1 + 18
    block(43, y2, GREEN)
    label(ctx, '43,000', gx, y2 + 22, sans(800, 22), GREEN)
    label(ctx, 'homes free', gx, y2 + 42, sans(400, 13.5), C.ink2)
  }
}
