import * as d3 from 'd3'
import { El, alpha } from '../page/elements'
import { C, sans, serif } from './canvas/theme'
import { focus } from './canvas/focus'
import { hand, INK } from './doors'

/**
 * Visual 3, the nitrogen block: an atom plate, a timeline of the rulings and fixes since 2019, and
 * the figures that show how small today's limit is against what nature already receives.
 * Figures and sources: research/final-visual-plan.md and research/reports/Grid and nitrogen
 * housing data.md; data in public/data (v2.json, v3.json, natura2000.json, nl-map-2025.json).
 */

type Box = { x: number; y: number; w: number; h: number }

export const RED = '#c8432b'
const RED_SOFT = 'rgba(200, 67, 43, 0.34)'
const NATURE = '#5f9a45'
export const NATURE_EDGE = '#3f7330'
const ZONE = 'rgba(200, 67, 43, 0.13)'

// --- data ----------------------------------------------------------------------------------

type Pipeline = { year: number; permits: number; starts: number; completions: number }
type Area = { nr: number; name: string; kind: string; rings: number[][]; box: [number, number, number, number] }
type Muni = { name: string; province: string; rings: number[][]; box: [number, number, number, number] }
type Data = { pipeline: Pipeline[]; areas: Area[]; coast: number[][]; provinces: number[][]; munis: Muni[]; bounds: [number, number, number, number] }

/** Doggersbank, Klaverbank, Friese Front and Bruine Bank: far out in the North Sea, off the map. */
const OFFSHORE = new Set([164, 165, 166, 168])

let data: Data | null = null
const waiting = new Set<El>()
let loading: Promise<void> | null = null

function load() {
  loading ??= Promise.all([
    fetch(import.meta.env.BASE_URL + 'data/v2.json').then((r) => r.json()),
    fetch(import.meta.env.BASE_URL + 'data/natura2000.json').then((r) => r.json()),
    fetch(import.meta.env.BASE_URL + 'data/nl-map-2025.json').then((r) => r.json()),
  ]).then(([v2, n2k, map]) => {
    const coast: number[][] = map.coast
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const r of coast)
      for (let i = 0; i < r.length; i += 2) {
        x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i])
        y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1])
      }
    const areas: Area[] = n2k.areas.filter((a: { nr: number }) => !OFFSHORE.has(a.nr)).map((a: Omit<Area, 'box'>) => ({ ...a, box: boxOf(a.rings) }))
    const munis: Muni[] = map.municipalities.map((m: Omit<Muni, 'box'>) => ({ name: m.name, province: m.province, rings: m.rings, box: boxOf(m.rings) }))
    data = { pipeline: v2.pipeline, areas, coast, provinces: map.provinces, munis, bounds: [x0, y0, x1, y1] }
    for (const el of waiting) el.invalidate()
  })
  return loading
}

function boxOf(rings: number[][]): [number, number, number, number] {
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const r of rings)
    for (let i = 0; i < r.length; i += 2) {
      x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i])
      y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1])
    }
  return [x0, y0, x1, y1]
}

// --- drawing helpers -----------------------------------------------------------------------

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
  for (const para of s.split('\n')) {
    let line = ''
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > w) {
        lines.push(line)
        line = word
      } else line = next
    }
    lines.push(line)
  }
  return lines
}

type Line = { s: string; font: string; color: string; lh: number }

/** A white card with a soft shadow, as the explorer's tooltips. Returns its height. */
function card(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, lines: Line[], pad = 14) {
  const h = lines.reduce((t, l) => t + l.lh, 0) + 2 * pad - 2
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
  let ty = y + pad
  for (const l of lines) {
    ty += l.lh
    label(ctx, l.s, x + pad, ty - l.lh * 0.28, l.font, l.color)
  }
  return h
}

/** Lines for a card: each entry wrapped to the card's measure. */
function cardLines(ctx: CanvasRenderingContext2D, w: number, parts: [string, string, string, number][]): Line[] {
  return parts.flatMap(([s, font, color, lh]) => wrap(ctx, s, font, w).map((t) => ({ s: t, font, color, lh })))
}

const fmt = d3.format(',')

// --- the atom plate ------------------------------------------------------------------------

/** The render of an atom, cut out of its backdrop and plinth (scripts/images/atom.py). */
export class AtomPlate extends El {
  private img: HTMLImageElement | null = null
  constructor(box: Box) {
    super(box)
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      this.img = img
      this.invalidate()
    }
    img.src = import.meta.env.BASE_URL + 'images/atom.webp'
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!this.img) return
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.img, 0, 0, this.w, this.h)
  }
}

// --- the timeline --------------------------------------------------------------------------

type Kind = 'court' | 'state' | 'plan'
type Event = { date: string; kind: Kind; short: string; title: string; body: string; source: string }

/** The lock, ruling by ruling. Sources: the research report's timeline table. */
const EVENTS: Event[] = [
  {
    date: '2019-05-29',
    kind: 'court',
    short: 'PAS struck down',
    title: 'The Raad van State strikes down the PAS',
    body: 'The court rules that the PAS let projects add nitrogen in advance of cuts that had not yet been made. Permits that relied on it lose their footing, and so do the building plans behind them.',
    source: 'ECLI:NL:RVS:2019:1603',
  },
  {
    date: '2020-01-01',
    kind: 'state',
    short: 'Emergency law',
    title: 'The Spoedwet aanpak stikstof takes effect',
    body: 'Passed in December 2019, it creates a register, the SSRS, that holds nitrogen room for housing, freed by measures such as a lower speed limit on motorways.',
    source: 'Staatsblad 2019, 518',
  },
  {
    date: '2021-07-01',
    kind: 'state',
    short: 'Building exemption',
    title: 'A construction exemption takes effect',
    body: 'Nitrogen from building work, short and temporary, no longer has to be calculated. Only a home’s use, once it is lived in, still counts.',
    source: 'Staatsblad 2021, 288',
  },
  {
    date: '2022-11-02',
    kind: 'court',
    short: 'Porthos ruling',
    title: 'The Raad van State strikes down the exemption',
    body: 'Ruling on Porthos, a project to store CO₂ under the North Sea from the port of Rotterdam: nitrogen from building work has to be assessed after all.',
    source: 'ECLI:NL:RVS:2022:3159',
  },
  {
    date: '2024-12-18',
    kind: 'court',
    short: 'Offsetting ruling',
    title: 'Internal offsetting needs a permit',
    body: 'Rulings on Rendac and the Amercentrale: a site can no longer set new emissions against the unused room in an old permit without a nature permit. The EIB found the share of planned homes needing an ecological assessment rose from about 3% to 13%.',
    source: 'Raad van State, 18 December 2024; EIB, March 2025',
  },
  {
    date: '2025-01-22',
    kind: 'court',
    short: 'Greenpeace v. State',
    title: 'A court orders the state to meet its target',
    body: 'The district court in The Hague orders the state to bring at least half of nitrogen-sensitive nature below its critical value by 2030, as the law requires. The state has appealed; there was no ruling on the appeal by December 2026.',
    source: 'ECLI:NL:RBDHA:2025:578',
  },
  {
    date: '2026-06-26',
    kind: 'state',
    short: '“The country is locked”',
    title: 'A letter to parliament',
    body: 'In “Weer ruimte voor boer, natuur en bouw” the minister writes that the country is locked, and promises a threshold by the end of 2027 at the latest, under conditions.',
    source: 'Letter to the Eerste Kamer, 26 June 2026',
  },
  {
    date: '2026-11-03',
    kind: 'state',
    short: 'Nitrogen bill',
    title: 'The cabinet puts its approach in a bill',
    body: 'Emission targets per sector replace the targets for deposition on nature, and the threshold is brought forward to 1 July 2027 if its conditions are met.',
    source: 'Rijksoverheid, 3 November 2026',
  },
  {
    date: '2027-07-01',
    kind: 'plan',
    short: '1 mol threshold?',
    title: 'Planned: a threshold of 1 mol',
    body: 'Below 1 mol per hectare a year, a project would need no nature permit. Results are rounded to whole numbers, so only projects adding under 0.5 qualify. It is conditional, and the government’s own lawyer, the landsadvocaat, says the number still lacks scientific grounding.',
    source: 'Letter to the Eerste Kamer, 26 June 2026',
  },
]

const year = (iso: string) => {
  const d = new Date(iso + 'T12:00:00Z')
  const y = d.getUTCFullYear()
  return y + (d.getTime() - Date.UTC(y, 0, 1)) / (Date.UTC(y + 1, 0, 1) - Date.UTC(y, 0, 1))
}
const longDate = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
const TODAY = '2026-12-12'

/** Rulings, laws and plans along one line, 2019 to 2027. Point at one to read what it did. */
export class Timeline extends El {
  private hover: number | null = null
  private placed: { x: number; level: number }[] | null = null
  constructor(box: Box) {
    super(box)
    // the last events' labels hang past the right edge, and the card can rise above the line
    this.bleed = 90
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
        if (!on && this.hover !== null) {
          this.hover = null
          this.invalidate()
        }
      },
      move: (x) => {
        let best: number | null = null
        let dist = 46
        EVENTS.forEach((e, i) => {
          const d = Math.abs(this.x0(e.date) - x)
          if (d < dist) [best, dist] = [i, d]
        })
        if (best !== this.hover) {
          this.hover = best
          this.invalidate()
        }
      },
    }
  }
  private scale = () => d3.scaleLinear([2019, 2028], [8, this.w - 8])
  private x0 = (iso: string) => this.scale()(year(iso))
  private track = () => this.h - 64

  /** Each label on the lowest level where it clears the labels already placed there. */
  private place(ctx: CanvasRenderingContext2D) {
    if (this.placed) return this.placed
    const ends: number[] = []
    this.placed = EVENTS.map((e) => {
      const x = this.x0(e.date)
      ctx.font = sans(600, 15)
      const w = Math.max(ctx.measureText(e.short).width, 96) + 22
      let level = 0
      while ((ends[level] ?? -Infinity) > x) level++
      ends[level] = x + w
      return { x, level }
    })
    return this.placed
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const s = this.scale()
    const ty = this.track()
    const now = s(year(TODAY))
    const placed = this.place(ctx)

    // the track: solid to today, dashed beyond
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(s(2019), ty)
    ctx.lineTo(now, ty)
    ctx.stroke()
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(now, ty)
    ctx.lineTo(s(2028), ty)
    ctx.stroke()
    ctx.setLineDash([])

    // years
    for (let y = 2019; y <= 2028; y++) {
      ctx.fillStyle = C.ink
      ctx.fillRect(s(y) - 0.6, ty, 1.2, 7)
      if (y < 2028) label(ctx, String(y), s(y) + 4, ty + 23, sans(500, 13), C.ink2)
    }
    // today
    ctx.strokeStyle = C.ink3
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(now, ty - 12)
    ctx.lineTo(now, ty + 26)
    ctx.stroke()
    label(ctx, 'Today', now + 5, ty + 36, sans(600, 12), C.ink3)

    // the events: stems up to their labels, dots on the track
    EVENTS.forEach((e, i) => {
      const { x, level } = placed[i]
      const on = this.hover === i
      const dim = this.hover !== null && !on
      const color = e.kind === 'court' ? RED : C.ink
      const top = ty - 34 - level * 54
      ctx.globalAlpha = alpha(dim ? 0.35 : 1)
      ctx.strokeStyle = on ? color : 'rgba(17, 18, 20, 0.35)'
      ctx.lineWidth = on ? 1.4 : 0.9
      ctx.beginPath()
      ctx.moveTo(x, ty - 8)
      ctx.lineTo(x, top - 32)
      ctx.stroke()
      label(ctx, longDate(e.date).replace(/^\d+ /, ''), x + 7, top - 20, sans(500, 12), C.ink3, 'left', 4)
      label(ctx, e.short, x + 7, top - 2, sans(600, 15), on ? color : C.ink, 'left', 4)
      const r = on ? 8 : 6
      ctx.beginPath()
      ctx.arc(x, ty, r, 0, Math.PI * 2)
      if (e.kind === 'plan') {
        ctx.fillStyle = C.paper
        ctx.fill()
        ctx.strokeStyle = C.ink
        ctx.lineWidth = 1.6
        ctx.stroke()
      } else {
        ctx.fillStyle = color
        ctx.fill()
        ctx.strokeStyle = C.paper
        ctx.lineWidth = 2
        ctx.stroke()
      }
      ctx.globalAlpha = alpha(1)
    })

    // the key, along the foot
    const items: [string, Kind][] = [['Court ruling', 'court'], ['Law or government step', 'state'], ['Planned', 'plan']]
    let cx = s(2019) + 2
    for (const [name, kind] of items) {
      ctx.beginPath()
      ctx.arc(cx + 4, ty + 50, 4.5, 0, Math.PI * 2)
      if (kind === 'plan') {
        ctx.strokeStyle = C.ink
        ctx.lineWidth = 1.3
        ctx.stroke()
      } else {
        ctx.fillStyle = kind === 'court' ? RED : C.ink
        ctx.fill()
      }
      label(ctx, name, cx + 14, ty + 54, sans(500, 12.5), C.ink2)
      ctx.font = sans(500, 12.5)
      cx += 14 + ctx.measureText(name).width + 24
    }

    // the card for the event pointed at
    if (this.hover !== null) {
      const e = EVENTS[this.hover]
      const w = 380
      const lines = cardLines(ctx, w - 28, [
        [longDate(e.date) + (e.kind === 'plan' ? ', at the earliest' : ''), sans(600, 12.5), C.ink3, 18],
        [e.title, sans(700, 16.5), e.kind === 'court' ? RED : C.ink, 22],
        [e.body, serif(400, 15), C.ink, 21],
        [e.source, sans(400, 12), C.ink3, 20],
      ])
      const h = lines.reduce((t, l) => t + l.lh, 0) + 26
      const x = Math.max(0, Math.min(this.w - w, placed[this.hover].x - 40))
      card(ctx, x, ty - 22 - h, w, lines)
    }
  }
}

// --- the ruler -----------------------------------------------------------------------------

/** Today's limit, the planned one and what sensitive nature already receives, on one log scale. */
export class DepositionRuler extends El {
  /** how much the comparison with Germany shows, 0 to 1 (it slides in with "Why so low?") */
  constructor(box: Box, private extra: () => number = () => 0) {
    super(box)
    let last = -1
    this.ambient = () => {
      const e = this.extra()
      if (e === last) return false
      last = e
      this.invalidate()
      return true
    }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const x = d3.scaleLog([0.001, 10000], [6, this.w - 6])
    const ay = this.h - 92

    // the scale: decades labelled, the steps between them ticked
    ctx.fillStyle = C.ink
    ctx.fillRect(x(0.001), ay - 0.7, x(10000) - x(0.001), 1.4)
    for (let p = -3; p <= 4; p++) {
      const v = 10 ** p
      ctx.fillStyle = C.ink
      ctx.fillRect(x(v) - 0.6, ay - 9, 1.2, 9)
      label(ctx, d3.format(',')(+v.toPrecision(1)), x(v), ay - 15, sans(500, 12), C.ink3, 'center')
      if (p < 4)
        for (let k = 2; k < 10; k++) {
          ctx.fillStyle = C.axis
          ctx.fillRect(x(k * v) - 0.4, ay - 4, 0.8, 4)
        }
    }

    // the three marks, each with what it is
    const marks: [number, string, string, string, number, number][] = [
      [0.005, '0.005', 'Today’s threshold for one project: a home or estate adding more needs a nature permit', RED, 1, 210],
      [1, '1', 'The planned threshold, from July 2027 at the earliest. Rounded, it covers projects adding under 0.5', C.ink, 1, 210],
      [21, '21', 'Germany’s cut-off, set by its courts: 0.3 kg of nitrogen', '#5c6470', this.extra(), 140],
      [1295, '1,295', 'What fell on sensitive nature from every source together, on average in 2024', NATURE_EDGE, 1, 180],
    ]
    for (const [v, n, cap, color, show, capW] of marks) {
      if (show <= 0.01) continue
      ctx.globalAlpha = alpha(show)
      // the extra mark slides along the scale from the planned one
      const mx = v === 21 ? x(1) + (x(21) - x(1)) * show : x(v)
      ctx.beginPath()
      ctx.arc(mx, ay, 6.5, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      ctx.strokeStyle = C.paper
      ctx.lineWidth = 2
      ctx.stroke()
      const right = mx > this.w - 220
      label(ctx, n, mx + (right ? 0 : -2), ay + 36, sans(700, 26), color, right ? 'right' : 'left')
      wrap(ctx, cap, sans(400, 13.5), capW).forEach((s, i) => label(ctx, s, mx + (right ? 0 : -1), ay + 56 + i * 17, sans(400, 13.5), C.ink2, right ? 'right' : 'left'))
      ctx.globalAlpha = alpha(1)
    }

    // how far apart they are
    const bracket = (a: number, b: number, y: number, s: string) => {
      const [xa, xb] = [x(a), x(b)]
      ctx.strokeStyle = C.ink
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(xa, y + 7)
      ctx.lineTo(xa, y)
      ctx.lineTo(xb, y)
      ctx.lineTo(xb, y + 7)
      ctx.stroke()
      ctx.font = serif(400, 17, true)
      const tw = ctx.measureText(s).width
      ctx.fillStyle = C.paper
      ctx.fillRect((xa + xb) / 2 - tw / 2 - 8, y - 10, tw + 16, 20)
      label(ctx, s, (xa + xb) / 2, y + 5, serif(400, 17, true), C.ink, 'center')
    }
    // two different things on one scale: what a single project may add, and what already falls in
    // total. They are grouped, never divided into each other
    bracket(0.005, 1, 40, 'what one project may add')
    bracket(1295 / 1.8, 1295 * 1.8, 40, 'what falls in total')
  }
}

// --- the EIB bands -------------------------------------------------------------------------

/** EIB, March 2025: homes by the deposition each adds, with today's limit and the planned one. */
const BANDS: [string, number][] = [
  ['under 0.005', 36.3],
  ['0.005 to 0.1', 41.6],
  ['0.1 to 0.5', 15.2],
  ['0.5 to 1', 3.3],
  ['over 1', 3.7],
]

export class PermitBands extends El {
  private hover: number | null = null
  constructor(box: Box) {
    super(box)
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
        if (!on && this.hover !== null) {
          this.hover = null
          this.invalidate()
        }
      },
      move: (mx) => {
        const i = Math.max(0, Math.min(BANDS.length - 1, Math.floor(mx / (this.w / BANDS.length))))
        if (i !== this.hover) {
          this.hover = i
          this.invalidate()
        }
      },
    }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const top = 34
    const base = this.h - 104
    const slot = this.w / BANDS.length
    const bw = slot * 0.62
    const y = d3.scaleLinear([0, 52], [base, top])
    const fill = (i: number) => (i === 0 ? C.ink2 : i === BANDS.length - 1 ? RED : RED_SOFT)

    BANDS.forEach(([name, v], i) => {
      const x = i * slot + (slot - bw) / 2
      ctx.globalAlpha = alpha(this.hover !== null && this.hover !== i ? 0.45 : 1)
      ctx.fillStyle = fill(i)
      ctx.fillRect(x, y(v), bw, base - y(v))
      label(ctx, `${v.toFixed(1).replace('.0', '')}%`, x + bw / 2, y(v) - 8, sans(700, 18), C.ink, 'center')
      label(ctx, name, x + bw / 2, base + 20, sans(500, 13), C.ink2, 'center')
      ctx.globalAlpha = alpha(1)
    })
    ctx.fillStyle = C.ink
    ctx.fillRect(0, base, this.w, 1)
    label(ctx, 'mol per hectare a year', this.w / 2, base + 38, sans(400, 12), C.ink3, 'center')

    // the two limits, as lines between the bands
    const line = (at: number, s: string, color: string) => {
      const lx = at * slot
      ctx.strokeStyle = color
      ctx.lineWidth = 1.4
      ctx.setLineDash([4, 3])
      ctx.beginPath()
      ctx.moveTo(lx, top - 22)
      ctx.lineTo(lx, base)
      ctx.stroke()
      ctx.setLineDash([])
      label(ctx, s, lx + 6, top - 12, sans(600, 12.5), color)
    }
    line(1, 'Today’s limit, 0.005', RED)
    line(3, 'Planned: under 0.5 counts', C.ink)

    // what each limit lets through
    const brace = (from: number, to: number, yy: number, s: string, color: string, drop = 0) => {
      const [x0, x1] = [from * slot + 8, to * slot - 8]
      ctx.strokeStyle = color
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(x0, yy - 6)
      ctx.lineTo(x0, yy)
      ctx.lineTo(x1, yy)
      ctx.lineTo(x1, yy - 6)
      ctx.stroke()
      label(ctx, s, x0, yy + 18 + drop, sans(600, 13.5), color)
    }
    brace(0, 1, base + 54, 'No permit needed today: 36%', C.ink)
    brace(1, 3, base + 54, 'Freed by the planned threshold: another 57%', RED, 20)
    brace(3, 5, base + 54, 'Still need a permit: 7%', C.ink2)

    if (this.hover !== null) {
      const [name, v] = BANDS[this.hover]
      const note = [
        'Rounds to zero: no nature permit needed today.',
        'Needs a nature permit today; would need none under the planned threshold.',
        'Needs a nature permit today; would need none under the planned threshold.',
        'Still needs a permit under the planned threshold, which counts only contributions under 0.5. EIB modelled a threshold of 1, which would free these too.',
        'Would still need a nature permit with any threshold planned so far.',
      ][this.hover]
      const w = 250
      const lines = cardLines(ctx, w - 28, [
        [`${name} mol/ha/yr`, sans(600, 12.5), C.ink3, 18],
        [`${v}% of homes`, sans(700, 16.5), C.ink, 22],
        [note, serif(400, 14.5), C.ink, 20],
      ])
      const cx = (this.hover + 0.5) * slot
      card(ctx, Math.max(0, Math.min(this.w - w, cx + bw / 2 + 6 > this.w - w ? cx - bw / 2 - w - 6 : cx + bw / 2 + 6)), top + 10, w, lines)
    }
  }
}

// --- who's counting ------------------------------------------------------------------------

/** Three counts of the homes nitrogen holds up, on one scale, each with what it counts. */
export class Counting extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    const textW = 260
    const bx = textW + 24
    const x = d3.scaleLinear([0, 500000], [bx, this.w - 140])
    const rowH = this.h / 3
    const rows: { who: string; what: string; segs: [number, string][]; value: string; open?: boolean }[] = [
      { who: 'EIB', what: 'No permit possible, plus homes sent into an ecological assessment, 2025–2030. Modelled permit outcomes.', segs: [[9500, RED], [45300, RED_SOFT]], value: '9,500 + 45,300' },
      { who: 'Bouwend Nederland', what: 'Homes to 2030 that cannot get a permit, by the builders’ count: every home within reach of overloaded nature.', segs: [[244000, C.ink2]], value: '244,000' },
      { who: 'The provinces (IPO)', what: 'More than half of the 999,029-home target, held up a year or more or €10,000 dearer a home. Exposure and expert judgement.', segs: [[500000, '#9aa0a8']], value: 'over 500,000', open: true },
    ]
    rows.forEach((r, i) => {
      const y0 = i * rowH
      label(ctx, r.who, 0, y0 + 18, sans(700, 15), C.ink)
      wrap(ctx, r.what, serif(400, 13.5), textW).forEach((s, j) => label(ctx, s, 0, y0 + 38 + j * 17.5, serif(400, 13.5), C.ink2))
      const by = y0 + 30
      let at = 0
      for (const [v, color] of r.segs) {
        ctx.fillStyle = color
        const xa = x(at), xb = x(at + v)
        if (r.open) {
          const g = ctx.createLinearGradient(xa, 0, xb + 30, 0)
          g.addColorStop(0, color)
          g.addColorStop(0.85, color)
          g.addColorStop(1, 'rgba(154, 160, 168, 0)')
          ctx.fillStyle = g
          ctx.fillRect(xa, by, xb - xa + 30, 24)
        } else ctx.fillRect(xa, by, Math.max(xb - xa, 1.5), 24)
        at += v
      }
      label(ctx, r.value, x(at) + (r.open ? 36 : 8), by + 18, sans(700, 17), C.ink)
    })
    ctx.fillStyle = C.ink
    ctx.fillRect(bx - 0.5, 18, 1, this.h - 26)
  }
}

// --- the map -------------------------------------------------------------------------------

/** Natura 2000 areas, and the land within 5 km of one, which is where most building plans need
 * a closer look. Point at an area for its name. */
export class NatureMap extends El {
  /** pictures per resolution (the page draws at two while it re-renders for a zoom) */
  private caches: { canvas: HTMLCanvasElement; texel: number }[] = []
  private over: Area | null = null
  private at: [number, number] = [0, 0]
  /** `onOpen`: a click opens the full map. It lifts when the text's "Natura 2000" is pointed at. */
  constructor(box: Box, private onOpen?: () => void) {
    super(box)
    waiting.add(this)
    void load()
    focus.on((lit) => {
      const on = !!lit?.includes('natura2000')
      this.to({ scale: on ? 1.04 : 1, lift: on ? 0.6 : 0, glow: on ? 1 : 0 }, 170, 0.9)
    })
    this.interaction = {
      cursor: onOpen ? 'pointer' : 'default',
      click: () => this.onOpen?.(),
      hover: (on) => {
        // the same lift as when the text's "Natura 2000" is pointed at: it can be picked up
        if (this.onOpen) this.to({ scale: on ? 1.04 : 1, lift: on ? 0.6 : 0, glow: on ? 0.6 : 0 }, 170, 0.9)
        if (!on && this.over) {
          this.over = null
          this.invalidate()
        }
      },
      move: (px, py) => {
        if (!data) return
        const [X, Y] = this.unproject(px, py)
        const a = data.areas.find((a) => X >= a.box[0] && X <= a.box[2] && Y >= a.box[1] && Y <= a.box[3] && inside(X, Y, a.rings)) ?? null
        this.at = [px, py]
        if (a !== this.over || a) {
          this.over = a
          this.invalidate()
        }
      },
    }
  }
  /** room above the map for its key */
  private static KEY = 54
  private fit() {
    const [x0, y0, x1, y1] = data!.bounds
    const k = NatureMap.KEY
    const s = Math.min(this.w / (x1 - x0), (this.h - k) / (y1 - y0))
    const ox = (this.w - (x1 - x0) * s) / 2
    const oy = k + (this.h - k - (y1 - y0) * s) / 2
    return { s, ox, oy, x0, y1 }
  }
  private unproject(px: number, py: number): [number, number] {
    const { s, ox, oy, x0, y1 } = this.fit()
    return [x0 + (px - ox) / s, y1 - (py - oy) / s]
  }
  /** Rings, closed; or with `open`, lines (the province borders are lines, not rings: closing them joins their ends straight across the country). */
  private trace(ctx: CanvasRenderingContext2D, rings: number[][], open = false) {
    const { s, ox, oy, x0, y1 } = this.fit()
    for (const r of rings) {
      ctx.moveTo(ox + (r[0] - x0) * s, oy + (y1 - r[1]) * s)
      for (let i = 2; i < r.length; i += 2) ctx.lineTo(ox + (r[i] - x0) * s, oy + (y1 - r[i + 1]) * s)
      if (!open) ctx.closePath()
    }
  }
  private paint(ctx: CanvasRenderingContext2D) {
    const d = data!
    const { s } = this.fit()
    // the land
    ctx.beginPath()
    this.trace(ctx, d.coast)
    ctx.fillStyle = C.land
    ctx.fill('evenodd')
    // the 5 km zone, on land: every area's outline stroked 10 km wide with round joins is the
    // area grown by 5 km
    ctx.save()
    ctx.beginPath()
    this.trace(ctx, d.coast)
    ctx.clip('evenodd')
    ctx.beginPath()
    for (const a of d.areas) this.trace(ctx, a.rings)
    ctx.fillStyle = '#efc9bf'
    ctx.strokeStyle = '#efc9bf'
    ctx.lineWidth = 10000 * s
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.fill()
    ctx.restore()
    // provinces, faint
    ctx.beginPath()
    this.trace(ctx, d.provinces, true)
    ctx.strokeStyle = 'rgba(70, 80, 95, 0.35)'
    ctx.lineWidth = 0.7
    ctx.stroke()
    // the areas
    ctx.beginPath()
    for (const a of d.areas) this.trace(ctx, a.rings)
    ctx.fillStyle = NATURE
    ctx.fill('evenodd')
    ctx.strokeStyle = NATURE_EDGE
    ctx.lineWidth = 0.5
    ctx.stroke()
    // the coast over it all
    ctx.beginPath()
    this.trace(ctx, d.coast)
    ctx.strokeStyle = C.ink3
    ctx.lineWidth = 0.6
    ctx.stroke()
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!data) return
    // the page's resolution, without the lift's own scale (else the lift repaints every frame)
    const t = ctx.getTransform()
    const texel = Math.round((Math.hypot(t.a, t.b) / this.v('scale')) * 1000) / 1000
    let pic = this.caches.find((c) => c.texel === texel)
    if (!pic) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.ceil(this.w * texel)
      canvas.height = Math.ceil(this.h * texel)
      const c = canvas.getContext('2d')!
      c.setTransform(texel, 0, 0, texel, 0, 0)
      this.paint(c)
      pic = { canvas, texel }
      this.caches = [pic, ...this.caches].slice(0, 2)
    }
    ctx.drawImage(pic.canvas, 0, 0, this.w, this.h)
    ctx.shadowColor = 'transparent'
    // lit: the areas brighten
    const glow = this.v('glow')
    if (glow > 0.01) {
      ctx.save()
      ctx.globalAlpha = alpha(0.45 * Math.min(1, glow))
      ctx.beginPath()
      for (const a of data.areas) this.trace(ctx, a.rings)
      ctx.fillStyle = '#9fd27f'
      ctx.fill('evenodd')
      ctx.restore()
    }

    // the key, over the North Sea
    const key: [string, string][] = [[NATURE, 'Natura 2000 area'], ['#efc9bf', 'Land within 5 km of one']]
    let kx = 0
    for (const [color, s] of key) {
      ctx.fillStyle = color
      ctx.fillRect(kx, 4, 16, 16)
      label(ctx, s, kx + 24, 17, sans(500, 13.5), C.ink2)
      ctx.font = sans(500, 13.5)
      kx += 24 + ctx.measureText(s).width + 28
    }

    if (this.over) {
      ctx.beginPath()
      this.trace(ctx, this.over.rings)
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 3.5
      ctx.stroke()
      ctx.strokeStyle = C.ink
      ctx.lineWidth = 1.4
      ctx.stroke()
      const kind = { HR: 'Habitats Directive', VR: 'Birds Directive', 'VR+HR': 'Birds and Habitats Directives' }[this.over.kind] ?? ''
      const w = 260
      const lines = cardLines(ctx, w - 24, [
        [this.over.name, sans(700, 15), C.ink, 20],
        [`Protected under the ${kind}`, sans(400, 12.5), C.ink2, 18],
      ])
      const [px, py] = this.at
      const x = px + 16 + w > this.w ? px - 16 - w : px + 16
      card(ctx, x, Math.max(0, py - 30), w, lines, 12)
    }
  }
}

function inside(x: number, y: number, rings: number[][]) {
  let c = false
  for (const r of rings)
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2)
      if (r[i + 1] > y !== r[j + 1] > y && x < ((r[j] - r[i]) * (y - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c
  return c
}

// --- the pipeline --------------------------------------------------------------------------

const RULINGS = EVENTS.filter((e) => e.kind === 'court' && e.date < '2025-01-01')

/** Permits, starts and completions a year, CBS 86098, with the rulings that broke a fix. */
export class PermitLines extends El {
  private hover: number | null = null
  constructor(box: Box) {
    super(box)
    waiting.add(this)
    void load()
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
        if (!on && this.hover !== null) {
          this.hover = null
          this.invalidate()
        }
      },
      move: (mx) => {
        if (!data) return
        const x = this.scale()
        const yr = Math.round(x.invert(mx) - 0.5)
        const i = data.pipeline.findIndex((p) => p.year === yr)
        const next = i < 0 ? null : i
        if (next !== this.hover) {
          this.hover = next
          this.invalidate()
        }
      },
    }
  }
  private scale = () => d3.scaleLinear([2015, 2026], [44, this.w - 96])
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!data) return
    const P = data.pipeline
    const x = this.scale()
    const top = 30
    const base = this.h - 30
    const y = d3.scaleLinear([0, 100000], [base, top])

    // gridlines
    for (const v of [0, 25000, 50000, 75000, 100000]) {
      ctx.fillStyle = v ? C.grid : C.ink
      ctx.fillRect(x(2015), y(v) - 0.5, x(2026) - x(2015), v ? 1 : 1.2)
      label(ctx, v ? `${v / 1000}k` : '0', x(2015) - 8, y(v) + 4, sans(400, 12), C.ink3, 'right')
    }
    for (const p of P) if (p.year % 2 === 1) label(ctx, String(p.year), x(p.year + 0.5), base + 20, sans(500, 12.5), C.ink2, 'center')

    // the rulings
    for (const e of RULINGS) {
      const rx = x(year(e.date))
      ctx.strokeStyle = RED
      ctx.lineWidth = 1.2
      ctx.setLineDash([3, 3])
      ctx.beginPath()
      ctx.moveTo(rx, top - 8)
      ctx.lineTo(rx, base)
      ctx.stroke()
      ctx.setLineDash([])
      label(ctx, e.short, rx + 5, top - 14, sans(600, 12.5), RED, 'left', 4)
    }

    const series: [keyof Pipeline, string, string, number][] = [
      ['completions', '#9aa0a8', 'Completed', 1.8],
      ['starts', C.ink3, 'Started', 1.8],
      ['permits', C.ink, 'Permitted', 2.6],
    ]
    for (const [k, color, name, lw] of series) {
      ctx.strokeStyle = color
      ctx.lineWidth = lw
      ctx.lineJoin = 'round'
      ctx.beginPath()
      P.forEach((p, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, x(p.year + 0.5), y(p[k] as number)))
      ctx.stroke()
      const last = P[P.length - 1]
      label(ctx, name, x(last.year + 0.5) + 10, y(last[k] as number) + (k === 'completions' ? -6 : k === 'starts' ? 15 : 4), sans(600, 13), color)
    }

    // the 2019 drop, said plainly
    const [a, b] = [P.find((p) => p.year === 2018)!, P.find((p) => p.year === 2019)!]
    const drop = Math.round((1 - b.permits / a.permits) * 100)
    ctx.beginPath()
    ctx.arc(x(2019.5), y(b.permits), 4.5, 0, Math.PI * 2)
    ctx.fillStyle = C.ink
    ctx.fill()
    label(ctx, `Permits −${drop}%`, x(2019.5) + 10, y(b.permits) + 22, sans(700, 14), C.ink, 'left', 4)

    if (this.hover !== null) {
      const p = P[this.hover]
      const hx = x(p.year + 0.5)
      ctx.strokeStyle = C.ink3
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(hx, top)
      ctx.lineTo(hx, base)
      ctx.stroke()
      const w = 200
      const lines = cardLines(ctx, w - 28, [
        [String(p.year), sans(700, 15), C.ink, 20],
        [`Permitted ${fmt(p.permits)}`, sans(400, 13.5), C.ink, 19],
        [`Started ${fmt(p.starts)}`, sans(400, 13.5), C.ink2, 19],
        [`Completed ${fmt(p.completions)}`, sans(400, 13.5), C.ink2, 19],
      ])
      card(ctx, hx + 12 + w > this.w ? hx - 12 - w : hx + 12, top + 6, w, lines, 12)
    }
  }
}

// --- the provinces -------------------------------------------------------------------------

/** IPO, October 2025: share of each province's planned homes within 5 km of overloaded nature. */
const NEAR: [string, number][] = [
  ['Gelderland', 80],
  ['Noord-Brabant', 80],
  ['Noord-Holland', 42],
  ['Zuid-Holland', 41],
]

export class NearBars extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    const lw = 150
    const x = d3.scaleLinear([0, 100], [lw, this.w - 50])
    const rh = this.h / NEAR.length
    NEAR.forEach(([name, v], i) => {
      const y = i * rh
      label(ctx, name, 0, y + rh / 2 + 5, sans(500, 14), C.ink)
      ctx.fillStyle = C.grid
      ctx.fillRect(x(0), y + rh / 2 - 8, x(100) - x(0), 16)
      ctx.fillStyle = RED
      ctx.fillRect(x(0), y + rh / 2 - 8, x(v) - x(0), 16)
      label(ctx, `${v}%`, x(100) + 8, y + rh / 2 + 6, sans(700, 15), C.ink)
    })
  }
}

// --- why so low ------------------------------------------------------------------------------

/** Opened by "Why so low?": three steps from the law to 0.005, under the ruler. */
export class WhyLow extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    label(ctx, 'Why the limit sits at almost nothing', 0, 30, sans(700, 26), C.ink)
    label(ctx, 'Three steps lead from the law to 0.005. None of them is a measure of harm.', 0, 60, sans(400, 16), C.ink2)
    const gap = 44
    const cw = (this.w - 2 * gap) / 3
    const steps: [string, string][] = [
      ['The law asks for certainty', 'Under the EU Habitats Directive, a project near protected nature may go ahead only when there is no reasonable scientific doubt that it does no harm, on its own or together with others.'],
      ['The nature is already overloaded', 'Where habitat is past its critical value, Dutch courts will not presume that any extra nitrogen is harmless. The PAS fell in 2019 because its permits leaned on cuts still to come; the construction exemption fell in 2022 because the cuts meant to make up for it were not certain enough.'],
      ['So the threshold is zero', 'After 2019 the government set the threshold at zero. Its model, AERIUS, rounds results to two decimals, so zero means anything under 0.005. The courts have accepted it since.'],
    ]
    steps.forEach(([head, body], i) => {
      const x = i * (cw + gap)
      label(ctx, String(i + 1), x, 132, sans(800, 44), RED)
      wrap(ctx, head, sans(700, 18), cw - 44).forEach((s, j) => label(ctx, s, x + 44, 112 + j * 22, sans(700, 18), C.ink))
      wrap(ctx, body, serif(400, 16), cw).forEach((s, j) => label(ctx, s, x, 168 + j * 23, serif(400, 16), C.ink))
    })
    const ny = 350
    ctx.fillStyle = C.rule
    ctx.fillRect(0, ny - 34, this.w, 1)
    const notes: [string, string][] = [
      ['1,295 is not a yardstick for one project', 'It is the load nature already carries on average. It is the reason the margin is zero, not a measure of what one more project may add.'],
      ['Germany draws the line at about 21', 'Its federal courts accept 0.3 kg of nitrogen per hectare a year, about 21 mol, as too small to matter. It is now on the ruler above.'],
    ]
    const nw = (this.w - gap) / 2
    notes.forEach(([head, body], i) => {
      const x = i * (nw + gap)
      label(ctx, head, x, ny, sans(700, 17), C.ink)
      wrap(ctx, body, serif(400, 15.5), nw).forEach((s, j) => label(ctx, s, x, ny + 26 + j * 22, serif(400, 15.5), C.ink2))
    })
    label(ctx, 'Sources: Habitats Directive art. 6(3); Raad van State on the PAS (2019) and the construction exemption (2022); minister Wiersma, Aanhangsel Handelingen 2023-2024 nr. 2444; BVerwG 7 C 27.17 (2019), via secondary sources.', 0, this.h - 4, sans(400, 12), C.ink3)
  }
}

// --- why so different ------------------------------------------------------------------------

/** Opened by "Why so different?": the three counts as steps, each with what it counts. */
export class CountsWhy extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    label(ctx, 'Why the counts differ so much', 0, 30, sans(700, 30), C.ink)
    wrap(ctx, 'They answer different questions. Read them as steps, from homes near overloaded nature to homes a model expects to be refused.', sans(400, 16), 900).forEach((s, i) => label(ctx, s, 0, 62 + i * 21, sans(400, 16), C.ink2))

    const cols = { who: 0, bar: 210, what: 730, period: 1050, thr: 1190 }
    const barW = 300
    const x = d3.scaleLinear([0, 500000], [cols.bar, cols.bar + barW])
    const hy = 140
    const heads: [number, string][] = [[cols.who, 'Who counts'], [cols.bar, 'Homes'], [cols.what, 'What it counts'], [cols.period, 'Period'], [cols.thr, 'With a threshold']]
    for (const [hx, s] of heads) label(ctx, s, hx, hy, sans(600, 13), C.ink3)
    ctx.fillStyle = C.ink
    ctx.fillRect(0, hy + 10, this.w, 1)

    const rows: { who: string; step: string; segs: [number, string][]; value: string; open?: boolean; what: string; period: string; thr: string }[] = [
      { who: 'The provinces (IPO)', step: 'Near', segs: [[500000, '#9aa0a8']], value: 'over 500,000', open: true, what: 'Planned homes within 5 km of overloaded nature that the provinces expect to be hit hard: a year or more of delay, €10,000 more a home, or not built. Exposure and expert judgement.', period: 'The target of 999,029 homes, 2022–2030', thr: 'None published' },
      { who: 'Bouwend Nederland', step: 'Within reach', segs: [[244000, C.ink2]], value: '244,000', what: 'A distance rule: every plan within 1, 3 or 5 km of nature in poor condition counts as unable to get a permit. The research behind it is not published.', period: 'Plans to 2030', thr: 'None published' },
      { who: 'EIB', step: 'Refused or assessed', segs: [[9500, RED], [45300, RED_SOFT]], value: '9,500 + 45,300', what: 'Permit outcomes, modelled project by project from the nitrogen each adds: 9,500 refused, 45,300 sent into an ecological assessment. Extra homes since the rulings of December 2024.', period: '2025–2030', thr: 'Modelled at 1 mol (counting up to 0.995): 96% of homes go ahead, and the homes lost fall from 40,000 to 17,000.' },
    ]
    const rh = 168
    rows.forEach((r, i) => {
      const y0 = hy + 34 + i * rh
      label(ctx, r.who, cols.who, y0 + 18, sans(700, 17), C.ink)
      label(ctx, `${i + 1}. ${r.step}`, cols.who, y0 + 42, hand(24), INK)
      let at = 0
      for (const [v, color] of r.segs) {
        const xa = x(at), xb = x(at + v)
        if (r.open) {
          const g = ctx.createLinearGradient(xa, 0, xb + 30, 0)
          g.addColorStop(0, color)
          g.addColorStop(0.85, color)
          g.addColorStop(1, 'rgba(154, 160, 168, 0)')
          ctx.fillStyle = g
          ctx.fillRect(xa, y0, xb - xa + 30, 26)
        } else {
          ctx.fillStyle = color
          ctx.fillRect(xa, y0, Math.max(xb - xa, 1.5), 26)
        }
        at += v
      }
      label(ctx, r.value, x(at) + (r.open ? 36 : 8), y0 + 19, sans(700, 17), C.ink)
      const cell = (s: string, cx: number, w: number, font = serif(400, 15)) => wrap(ctx, s, font, w).forEach((t, j) => label(ctx, t, cx, y0 + 18 + j * 21, font, C.ink))
      cell(r.what, cols.what, cols.period - cols.what - 30)
      cell(r.period, cols.period, cols.thr - cols.period - 24)
      cell(r.thr, cols.thr, this.w - cols.thr)
      ctx.fillStyle = C.rule
      ctx.fillRect(0, y0 + rh - 22, this.w, 1)
    })

    const ny = hy + 34 + 3 * rh + 20
    const half = (this.w - 44) / 2
    const notes: [string, string][] = [
      ['Nested, not competing', 'Each step is narrower than the last: near nature, counted as stuck by distance, modelled as refused. The builders’ 244,000 sits between being near and being refused.'],
      ['None of them has the 2027 plan in it', 'The planned threshold counts only projects adding under 0.5 mol, not the 1 mol EIB modelled. The government expects it to help housing less than EIB assumed.'],
    ]
    notes.forEach(([head, body], i) => {
      const nx = i * (half + 44)
      label(ctx, head, nx, ny, sans(700, 17), C.ink)
      wrap(ctx, body, serif(400, 15.5), half).forEach((s, j) => label(ctx, s, nx, ny + 26 + j * 22, serif(400, 15.5), C.ink2))
    })
    label(ctx, 'Sources: IPO, October 2025; Bouwend Nederland, 14 March 2025; EIB, March 2025 (table 3.2) and July 2025; minister Van Essen, answers to Kamervragen 2026Z16428, 19 August 2026.', 0, this.h - 4, sans(400, 12), C.ink3)
  }
}

// --- the full map ----------------------------------------------------------------------------

type MapArea = { nr: number; name: string; deposition: number; sensitiveHa: number; overShare: number; classes: number[] }
type Prov = { name: string; homes: number | null; within1: number | null; within5: number | null; within25: number | null; remark: string | null }
type Cell = [number, number, number, number, number]
type V3Map = {
  areas: MapArea[]
  areaClasses: string[]
  grid: { year: number; x0: number; y0: number; cell: number; cols: number; rows: number; values: (number | null)[] }
  pipeline: { cell: number; extracted: string; total: number; permitOnly: number; started: number; cells: Cell[] }
  provinces: Prov[]
  provincesNational: { within1: number; within5: number }
}

let v3map: V3Map | null = null
let mapLoading: Promise<void> | null = null
const mapWaiting = new Set<El>()
function loadMap() {
  mapLoading ??= Promise.all([fetch(import.meta.env.BASE_URL + 'data/v3-map.json').then((r) => r.json()), load()]).then(([m]) => {
    v3map = m
    for (const el of mapWaiting) el.invalidate()
  })
  return mapLoading
}

type Layer = 'overload' | 'grid' | 'homes' | 'provinces'
const LAYERS: [Layer, string][] = [
  ['overload', 'Overload per area'],
  ['grid', 'Nitrogen falling, per km²'],
  ['homes', 'Unbuilt homes near it'],
  ['provinces', 'Provinces’ building plans'],
]
const OVER = d3.scaleLinear<string>([0, 25, 50, 75, 100], ['#f5ece4', '#f2c2ae', '#e8836a', '#d63c2c', '#b0191a'])
const NO_DATA = '#d6dccf'
// nitrogen falling: its own yellowish-orange ramp, apart from the overload's red
const DEPO = d3.scaleLinear<string>([400, 900, 1300, 1800, 2500], ['#f6f1e1', '#ead59c', '#d9a453', '#b0652a', '#5f3515']).clamp(true)
// the provinces' plans near overloaded nature, in the overload's red
const SHARE = d3.scaleLinear<string>([0, 50, 100], ['#f5ece4', '#e8836a', '#b0191a'])
const OUT = '#7f8690'
const pct = (v: number) => `${Math.round(v)}%`

type Zone = { id: string; x: number; y: number; w: number; h: number }
type Derived = {
  byNr: Map<number, MapArea>
  inZone: Uint8Array
  zone: { permitOnly: number; started: number }
  over50: number
  lo: MapArea
  hi: MapArea
  veluwe: MapArea | undefined
  median: number
  p95: number
  prov: Map<string, Prov>
}

/**
 * The map full size, on the right page: four layers, each answering one question, with a card for
 * whatever the pointer is on, and a plain answer to whether it shows which homes nitrogen held up.
 */
/** A zoom: a point p of the fitted map shows at p * k + (dx, dy). */
interface View {
  k: number
  dx: number
  dy: number
}

export class FullMap extends El {
  layer: Layer = 'overload'
  private homesKind: 'permitOnly' | 'started' = 'permitOnly'
  private ring: 1 | 5 | 25 = 5
  /** pictures of the map, newest first: one per layer, resolution and zoom (see paintMap) */
  private caches: { key: string; texel: number; view: View; canvas: HTMLCanvasElement }[] = []
  /** the paint asked for: its layer key and view, and the resolutions wanted */
  private pending: { sig: string; texels: Set<number>; timer: number } | null = null
  /** the zoom: a fitted map point p shows at p * k + (dx, dy) */
  private view: View = { k: 1, dx: 0, dy: 0 }
  private grabbed: { x: number; y: number; dx: number; dy: number } | null = null
  /** a layer whose painting failed */
  private broken: string | null = null
  private loading = false
  private zones: Zone[] = []
  private hot: string | null = null
  private pointer: [number, number] | null = null
  private derived: Derived | null = null
  private readonly MAP = { x: 0, y: 124, w: 860 }
  private readonly SIDE = 904

  constructor(box: Box) {
    super(box)
    mapWaiting.add(this)
    // load when the page first shows, and work out the zone counts while the browser is idle,
    // so opening the map doesn't wait on them
    let asked = false
    this.ambient = () => {
      if (!asked) {
        asked = true
        void loadMap().then(() => {
          const later = window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200))
          later(() => this.derive())
        })
      }
      // the wheel turns while a layer is drawn
      return this.loading
    }
    this.interaction = {
      cursor: 'default',
      wheel: (x, y, e) => {
        if (!this.inMap(x, y)) return false
        if (e.zoom) this.zoomBy(e.zoom, x, y)
        else if (e.pan && this.view.k > 1) this.panBy(-e.pan[0], -e.pan[1])
        else return false
        return true
      },
      grab: (x, y) => {
        if (this.view.k <= 1 || !this.inMap(x, y)) return false
        this.grabbed = { x, y, dx: this.view.dx, dy: this.view.dy }
        this.pointer = null
        return true
      },
      drag: (x, y) => {
        const g = this.grabbed
        if (!g) return
        this.view.dx = g.dx + (x - g.x)
        this.view.dy = g.dy + (y - g.y)
        this.clampView()
        this.invalidate()
      },
      release: () => {
        this.grabbed = null
      },
      hover: (on) => {
        if (!on) {
          this.pointer = null
          this.hot = null
          this.invalidate()
        }
      },
      move: (x, y) => {
        const z = this.zones.find((z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h)
        this.hot = z?.id ?? null
        const inMap = !z && this.inMap(x, y)
        this.pointer = inMap && !this.grabbed ? [x, y] : null
        this.interaction!.cursor = z ? 'pointer' : this.grabbed ? 'grabbing' : inMap ? (this.view.k > 1 ? 'grab' : 'crosshair') : 'default'
        this.invalidate()
      },
      click: () => {
        const id = this.hot
        if (!id) return
        const [kind, v] = id.split(':')
        if (kind === 'layer') this.layer = v as Layer
        if (kind === 'kind') this.homesKind = v as 'permitOnly' | 'started'
        if (kind === 'ring') this.ring = +v as 1 | 5 | 25
        if (kind === 'zoom') this.resetZoom()
        this.invalidate()
      },
    }
  }

  /** Opens on a layer (the text's links use this). */
  show(layer: Layer) {
    this.layer = layer
    this.invalidate()
  }

  /** Back to the whole country (the page calls it when the map closes). */
  resetZoom() {
    this.view = { k: 1, dx: 0, dy: 0 }
    this.grabbed = null
    this.invalidate()
  }

  private inMap(x: number, y: number) {
    return x >= this.MAP.x && x <= this.MAP.x + this.MAP.w && y >= this.MAP.y && y <= this.h
  }

  /** Zooms by f about a point in the box, from the whole country up to 12 times. */
  private zoomBy(f: number, px: number, py: number) {
    const v = this.view
    const k = Math.max(1, Math.min(12, v.k * f))
    const r = k / v.k
    v.dx = px - (px - v.dx) * r
    v.dy = py - (py - v.dy) * r
    v.k = k
    this.clampView()
    this.invalidate()
  }
  private panBy(dx: number, dy: number) {
    this.view.dx += dx
    this.view.dy += dy
    this.clampView()
    this.invalidate()
  }
  /** Keeps the zoomed map covering its frame: no panning off into the blank. */
  private clampView() {
    const v = this.view
    if (v.k <= 1.0001) {
      Object.assign(v, { k: 1, dx: 0, dy: 0 })
      return
    }
    const { x, y, w } = this.MAP
    const h = this.h - y
    v.dx = Math.min(x - x * v.k, Math.max(x + w - (x + w) * v.k, v.dx))
    v.dy = Math.min(y - y * v.k, Math.max(y + h - (y + h) * v.k, v.dy))
  }

  private fit() {
    const [x0, y0, x1, y1] = data!.bounds
    const mh = this.h - this.MAP.y
    const s = Math.min(this.MAP.w / (x1 - x0), mh / (y1 - y0))
    const ox = this.MAP.x + (this.MAP.w - (x1 - x0) * s) / 2
    const oy = this.MAP.y + (mh - (y1 - y0) * s) / 2
    const { k, dx, dy } = this.view
    return { s: s * k, ox: ox * k + dx, oy: oy * k + dy, x0, y1 }
  }
  private project(X: number, Y: number): [number, number] {
    const { s, ox, oy, x0, y1 } = this.fit()
    return [ox + (X - x0) * s, oy + (y1 - Y) * s]
  }
  private unproject(px: number, py: number): [number, number] {
    const { s, ox, oy, x0, y1 } = this.fit()
    return [x0 + (px - ox) / s, y1 - (py - oy) / s]
  }
  /** Rings, closed; or with `open`, lines (the province borders are lines, not rings: closing them joins their ends straight across the country). */
  private trace(ctx: CanvasRenderingContext2D, rings: number[][], open = false) {
    const { s, ox, oy, x0, y1 } = this.fit()
    for (const r of rings) {
      ctx.moveTo(ox + (r[0] - x0) * s, oy + (y1 - r[1]) * s)
      for (let i = 2; i < r.length; i += 2) ctx.lineTo(ox + (r[i] - x0) * s, oy + (y1 - r[i + 1]) * s)
      if (!open) ctx.closePath()
    }
  }

  /** Figures the side notes quote, and which homes lie within 5 km of overloaded nature. */
  private derive(): Derived {
    if (this.derived) return this.derived
    const d = data!
    const m = v3map!
    const byNr = new Map(m.areas.map((a) => [a.nr, a]))
    // the 5 km zone around areas with any overloaded habitat, drawn at 250 m a pixel, then read
    const RES = 250
    const pad = 8000
    const [bx0, by0, bx1, by1] = d.bounds
    const cw = Math.ceil((bx1 - bx0 + 2 * pad) / RES)
    const ch = Math.ceil((by1 - by0 + 2 * pad) / RES)
    const c = document.createElement('canvas')
    c.width = cw
    c.height = ch
    const g = c.getContext('2d', { willReadFrequently: true })!
    g.beginPath()
    for (const a of d.areas) {
      if (!((byNr.get(a.nr)?.overShare ?? 0) > 0)) continue
      for (const r of a.rings) {
        g.moveTo((r[0] - bx0 + pad) / RES, (by1 + pad - r[1]) / RES)
        for (let i = 2; i < r.length; i += 2) g.lineTo((r[i] - bx0 + pad) / RES, (by1 + pad - r[i + 1]) / RES)
        g.closePath()
      }
    }
    g.fillStyle = g.strokeStyle = '#000'
    g.lineWidth = 10000 / RES
    g.lineJoin = 'round'
    g.stroke()
    g.fill('evenodd')
    const img = g.getImageData(0, 0, cw, ch).data
    const half = m.pipeline.cell / 2
    const cells = m.pipeline.cells
    const inZone = new Uint8Array(cells.length)
    const zone = { permitOnly: 0, started: 0 }
    cells.forEach((cell, i) => {
      const px = Math.floor((cell[0] + half - bx0 + pad) / RES)
      const py = Math.floor((by1 + pad - cell[1] - half) / RES)
      if (px < 0 || py < 0 || px >= cw || py >= ch) return
      if (img[(py * cw + px) * 4 + 3] > 127) {
        inZone[i] = 1
        zone.permitOnly += cell[3]
        zone.started += cell[4]
      }
    })
    const sorted = m.areas.slice().sort((a, b) => a.deposition - b.deposition)
    const vals = m.grid.values.filter((v): v is number => v !== null).sort((a, b) => a - b)
    this.derived = {
      byNr,
      inZone,
      zone,
      over50: m.areas.filter((a) => a.overShare > 50).length,
      lo: sorted[0],
      hi: sorted[sorted.length - 1],
      veluwe: m.areas.reduce<MapArea | undefined>((best, a) => (!best || a.sensitiveHa > best.sensitiveHa ? a : best), undefined),
      median: d3.quantileSorted(vals, 0.5)!,
      p95: d3.quantileSorted(vals, 0.95)!,
      prov: new Map(m.provinces.map((p) => [p.name, p])),
    }
    return this.derived
  }

  private ringShare(p: Prov | undefined) {
    if (!p) return null
    return this.ring === 1 ? p.within1 : this.ring === 5 ? p.within5 : p.within25
  }

  // --- painting the layers, cached ---

  private paintLayer(c: CanvasRenderingContext2D) {
    const d = data!
    const m = v3map!
    const D = this.derive()
    const { s } = this.fit()
    c.beginPath()
    this.trace(c, d.coast)
    c.fillStyle = C.land
    c.fill('evenodd')

    if (this.layer === 'overload') {
      for (const a of d.areas) {
        const f = D.byNr.get(a.nr)
        c.beginPath()
        this.trace(c, a.rings)
        c.fillStyle = f ? OVER(f.overShare) : NO_DATA
        c.fill('evenodd')
        c.strokeStyle = 'rgba(70, 40, 30, 0.45)'
        c.lineWidth = 0.5
        c.stroke()
      }
    }

    if (this.layer === 'grid') {
      // not clipped to the coast: RIVM gives values for the lakes too, and the sea has none
      const g = m.grid
      const cs = g.cell * s + 0.4
      // colours in steps, so 44,000 squares need only a few dozen fill styles
      const steps = d3.range(64).map((i) => DEPO(400 + (i / 63) * 2100))
      for (let r = 0; r < g.rows; r++)
        for (let col = 0; col < g.cols; col++) {
          const v = g.values[r * g.cols + col]
          if (v === null) continue
          c.fillStyle = steps[Math.max(0, Math.min(63, Math.round(((v - 400) / 2100) * 63)))]
          const [X, Y] = this.project(g.x0 + col * g.cell, g.y0 - r * g.cell)
          c.fillRect(X, Y, cs, cs)
        }
      // the protected areas in green on the red, over a thin paper halo so they read on any shade
      c.beginPath()
      for (const a of d.areas) this.trace(c, a.rings)
      c.fillStyle = 'rgba(78, 150, 62, 0.16)'
      c.fill('evenodd')
      c.lineJoin = 'round'
      c.strokeStyle = 'rgba(255, 255, 255, 0.75)'
      c.lineWidth = 2.4
      c.stroke()
      c.strokeStyle = '#2f7d32'
      c.lineWidth = 1.2
      c.stroke()
    }

    if (this.layer === 'homes') {
      // the zone around overloaded nature, on land
      c.save()
      c.beginPath()
      this.trace(c, d.coast)
      c.clip('evenodd')
      c.beginPath()
      for (const a of d.areas) if ((D.byNr.get(a.nr)?.overShare ?? 0) > 0) this.trace(c, a.rings)
      c.fillStyle = c.strokeStyle = '#f2dbd2'
      c.lineWidth = 10000 * s
      c.lineJoin = 'round'
      c.stroke()
      c.fill()
      c.restore()
      c.beginPath()
      for (const a of d.areas) this.trace(c, a.rings)
      c.fillStyle = '#c3d9b2'
      c.fill('evenodd')
      const k = this.homesKind === 'permitOnly' ? 3 : 4
      const order = m.pipeline.cells.map((_, i) => i).filter((i) => m.pipeline.cells[i][k] > 0)
      order.sort((a, b) => m.pipeline.cells[a][k] - m.pipeline.cells[b][k])
      const half = m.pipeline.cell / 2
      for (const i of order) {
        const cell = m.pipeline.cells[i]
        const [X, Y] = this.project(cell[0] + half, cell[1] + half)
        c.beginPath()
        c.arc(X, Y, Math.max(0.9, Math.sqrt(cell[k]) * 0.21), 0, Math.PI * 2)
        c.fillStyle = D.inZone[i] ? 'rgba(200, 67, 43, 0.62)' : 'rgba(110, 118, 130, 0.5)'
        c.fill()
      }
    }

    if (this.layer === 'provinces') {
      for (const mu of d.munis) {
        const v = this.ringShare(D.prov.get(mu.province))
        c.beginPath()
        this.trace(c, mu.rings)
        c.fillStyle = v === null ? '#ffffff' : SHARE(v)
        c.fill('evenodd')
        if (v === null) {
          c.save()
          c.clip('evenodd')
          c.strokeStyle = 'rgba(90, 90, 90, 0.35)'
          c.lineWidth = 1
          const [bx, by] = this.project(mu.box[0], mu.box[3])
          const [ex, ey] = this.project(mu.box[2], mu.box[1])
          c.beginPath()
          for (let t = bx - (ey - by); t < ex; t += 6) {
            c.moveTo(t, ey)
            c.lineTo(t + (ey - by), by)
          }
          c.stroke()
          c.restore()
        }
      }
      c.beginPath()
      for (const a of d.areas) this.trace(c, a.rings)
      c.fillStyle = 'rgba(95, 154, 69, 0.4)'
      c.fill('evenodd')
    }

    // provinces (on land only: their borders run straight across the lakes) and the coast
    c.save()
    c.beginPath()
    this.trace(c, d.coast)
    c.clip('evenodd')
    c.beginPath()
    this.trace(c, d.provinces, true)
    c.strokeStyle = this.layer === 'provinces' ? 'rgba(29, 29, 27, 0.8)' : 'rgba(70, 80, 95, 0.35)'
    c.lineWidth = this.layer === 'provinces' ? 1.1 : 0.7
    c.stroke()
    c.restore()
    c.beginPath()
    this.trace(c, d.coast)
    c.strokeStyle = C.ink3
    c.lineWidth = 0.6
    c.stroke()
  }

  /**
   * The map, from a picture painted off the draw: a layer can take a while (the homes layer counts
   * thousands of cells), and the page draws at two resolutions while it re-renders for a zoom. So
   * pictures are kept per layer, resolution and view; a missing one is painted a moment later, and
   * meanwhile the nearest picture of the same layer stands in, scaled to the view, or a wheel turns.
   */
  private paintMap(ctx: CanvasRenderingContext2D) {
    const t = ctx.getTransform()
    const texel = Math.round(Math.hypot(t.a, t.b) * 1000) / 1000
    const { x, y, w } = this.MAP
    const mh = this.h - y
    const key = `${this.layer}|${this.homesKind}|${this.ring}`
    const v = this.view
    const same = (a: View) => a.k === v.k && a.dx === v.dx && a.dy === v.dy
    ctx.save()
    ctx.beginPath()
    ctx.rect(x, y, w, mh)
    ctx.clip()
    const exact = this.caches.find((c) => c.key === key && c.texel === texel && same(c.view))
    if (exact) {
      ctx.drawImage(exact.canvas, x, y, w, mh)
      this.loading = false
    } else {
      // a picture of this layer at another view, drawn to this one: the whole country first, so a
      // zoom on the move is never blank, then the closest view over it for what it covers
      const at = (c: (typeof this.caches)[number]) => {
        // that picture shows map point p at p * k0 + d0; now it is at p * k + d
        const r = v.k / c.view.k
        ctx.drawImage(c.canvas, (x - c.view.dx) * r + v.dx, (y - c.view.dy) * r + v.dy, w * r, mh * r)
      }
      const whole = this.caches.find((c) => c.key === key && c.view.k === 1)
      const near = this.caches.find((c) => c.key === key && c.view.k !== 1) ?? whole
      if (whole) at(whole)
      if (near && near !== whole) at(near)
      if (this.broken === key) {
        // say so, rather than turn the wheel for ever
        this.loading = false
        ctx.fillStyle = 'rgba(29, 29, 27, 0.04)'
        ctx.fillRect(x, y, w, mh)
        label(ctx, 'This layer could not be drawn. Reload the page to try again.', x + w / 2, y + mh / 2, sans(500, 15), C.ink2, 'center')
        ctx.restore()
        return
      }
      this.loading = !near
      if (!near) this.spinner(ctx, x + w / 2, y + mh / 2)
      // a zoom on the move waits until it settles; a new layer is painted once the wheel is up
      this.ask(key, texel, near ? 160 : 40)
    }
    ctx.restore()
  }

  private ask(key: string, texel: number, delay: number) {
    const sig = `${key}|${this.view.k}|${this.view.dx}|${this.view.dy}`
    if (this.pending?.sig === sig) {
      this.pending.texels.add(texel)
      return
    }
    if (this.pending) clearTimeout(this.pending.timer)
    const timer = window.setTimeout(() => {
      const p = this.pending
      this.pending = null
      if (!p || p.sig !== sig) return
      try {
        for (const tx of p.texels) this.paintPicture(key, tx)
      } catch (e) {
        console.error('the map layer could not be drawn', e)
        this.broken = key
      }
      this.invalidate()
    }, delay)
    this.pending = { sig, texels: new Set([texel]), timer }
  }

  private paintPicture(key: string, texel: number) {
    const { x, y, w } = this.MAP
    const mh = this.h - y
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(w * texel)
    canvas.height = Math.ceil(mh * texel)
    const c = canvas.getContext('2d')!
    c.setTransform(texel, 0, 0, texel, -x * texel, -y * texel)
    this.paintLayer(c)
    this.caches.unshift({ key, texel, view: { ...this.view }, canvas })
    // the whole country of a layer is kept (it stands under every zoom of it); of the closer
    // views, the latest few
    const wholes = this.caches.filter((c) => c.view.k === 1).slice(0, 6)
    const close = this.caches.filter((c) => c.view.k !== 1).slice(0, 3)
    this.caches = this.caches.filter((c) => wholes.includes(c) || close.includes(c))
    // a zoom straight into a layer not yet seen whole: paint the whole too, for later moves
    if (this.view.k !== 1 && !wholes.some((c) => c.key === key)) {
      const v = this.view
      this.view = { k: 1, dx: 0, dy: 0 }
      this.paintPicture(key, texel)
      this.view = v
    }
  }

  private spinner(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
    ctx.fillStyle = 'rgba(29, 29, 27, 0.04)'
    ctx.fillRect(this.MAP.x, this.MAP.y, this.MAP.w, this.h - this.MAP.y)
    const a = (performance.now() / 1000) * Math.PI * 2 * 0.9
    ctx.lineCap = 'round'
    ctx.lineWidth = 4
    ctx.strokeStyle = 'rgba(29, 29, 27, 0.12)'
    ctx.beginPath()
    ctx.arc(cx, cy, 22, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = C.ink
    ctx.beginPath()
    ctx.arc(cx, cy, 22, a, a + Math.PI * 1.3)
    ctx.stroke()
    label(ctx, 'Drawing the map…', cx, cy + 54, sans(500, 15), C.ink2, 'center')
  }

  // --- furniture ---

  private pill(ctx: CanvasRenderingContext2D, id: string, text: string, x: number, y: number, active: boolean, size = 15) {
    ctx.font = sans(600, size)
    const w = ctx.measureText(text).width + 30
    const h = size * 2.2
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, h / 2)
    if (active) {
      ctx.fillStyle = C.ink
      ctx.fill()
    } else {
      ctx.strokeStyle = this.hot === id ? C.ink : 'rgba(29, 29, 27, 0.3)'
      ctx.lineWidth = 1.2
      ctx.stroke()
    }
    label(ctx, text, x + 15, y + h * 0.66, sans(600, size), active ? '#fff' : C.ink)
    this.zones.push({ id, x, y, w, h })
    return w
  }

  /** A horizontal colour ramp with labels under it. */
  private ramp(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, color: (t: number) => string, ticks: [number, string][]) {
    for (let i = 0; i < w; i++) {
      ctx.fillStyle = color(i / (w - 1))
      ctx.fillRect(x + i, y, 1.2, 14)
    }
    for (const [t, s] of ticks) label(ctx, s, x + t * w, y + 32, sans(400, 12.5), C.ink2, t === 0 ? 'left' : t === 1 ? 'right' : 'center')
    return y + 42
  }

  private notes(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, notes: [string, string][]) {
    for (const [big, body] of notes) {
      label(ctx, big, x, y + 24, sans(800, 26), C.ink)
      const lines = wrap(ctx, body, serif(400, 15), w)
      lines.forEach((s, i) => label(ctx, s, x, y + 48 + i * 21, serif(400, 15), C.ink2))
      y += 48 + lines.length * 21 + 16
    }
    return y
  }

  private side(ctx: CanvasRenderingContext2D) {
    const D = this.derive()
    const m = v3map!
    const x = this.SIDE
    const w = this.w - x
    let y = this.MAP.y + 6
    const question = (s: string) => {
      const lines = wrap(ctx, s, sans(700, 21), w)
      lines.forEach((t, i) => label(ctx, t, x, y + 20 + i * 26, sans(700, 21), C.ink))
      y += 20 + lines.length * 26 + 12
    }
    const guide = (s: string) => {
      const lines = wrap(ctx, s, sans(400, 14.5), w)
      lines.forEach((t, i) => label(ctx, t, x, y + 14 + i * 20, sans(400, 14.5), C.ink2))
      y += lines.length * 20 + 18
    }

    if (this.layer === 'overload') {
      question('How much of each area’s sensitive nature gets too much nitrogen?')
      y = this.ramp(ctx, x, y, w - 8, (t) => OVER(t * 100), [[0, 'none of it'], [0.5, 'half'], [1, 'all of it, 2024']])
      ctx.fillStyle = NO_DATA
      ctx.fillRect(x, y, 14, 14)
      label(ctx, 'no nitrogen-sensitive habitat counted', x + 22, y + 12, sans(400, 12.5), C.ink2)
      y += 34
      guide('The share of each area’s nitrogen-sensitive habitat above its own critical value. Point at an area for its load.')
      const v = D.veluwe
      this.notes(ctx, x, y, w, [
        [`${D.over50} of ${m.areas.length}`, 'areas have more than half their sensitive habitat over its critical value.'],
        [`${fmt(D.lo.deposition)} to ${fmt(D.hi.deposition)}`, `mol a year: the average load runs from the ${D.lo.name} to ${D.hi.name}.`],
        ...(v ? ([[pct(v.overShare), `of the ${v.name}’s sensitive habitat is over its value, at ${fmt(v.deposition)} mol a year. No area has more of it: ${fmt(Math.round(v.sensitiveHa / 100) * 100)} hectares.`]] as [string, string][]) : []),
      ])
    }

    if (this.layer === 'grid') {
      question('Where does the nitrogen fall?')
      y = this.ramp(ctx, x, y, w - 8, (t) => DEPO(400 + t * 2100), [[0, '400'], [(1300 - 400) / 2100, '1,300'], [1, '2,500 or more mol']])
      guide(`Each square is 1 km: all the nitrogen that fell in ${m.grid.year}, on land and water, at that year’s weather, from farming, traffic, industry and abroad. Green lines: Natura 2000.`)
      this.notes(ctx, x, y, w, [
        [fmt(Math.round(D.median)), 'mol a year or more falls on half of all squares.'],
        [`${fmt(Math.round(D.p95))} or more`, 'falls on the top 5% of squares.'],
        ['0.005 is per project', 'The threshold is not a cap on what falls on the land. It is what one new project may add on top of all this before it needs a nature permit.'],
      ])
    }

    if (this.layer === 'homes') {
      question('Which homes not yet built lie near overloaded nature?')
      let px = x
      px += this.pill(ctx, 'kind:permitOnly', 'Building permit, not started', px, y, this.homesKind === 'permitOnly', 13.5) + 8
      this.pill(ctx, 'kind:started', 'Under construction', px, y, this.homesKind === 'started', 13.5)
      y += 48
      // the key: dot sizes, and the two colours
      let kx = x
      for (const n of [10, 100, 1000]) {
        const r = Math.sqrt(n) * 0.21
        ctx.beginPath()
        ctx.arc(kx + r, y + 10, r, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(110, 118, 130, 0.5)'
        ctx.fill()
        label(ctx, fmt(n), kx + 2 * r + 6, y + 15, sans(400, 12.5), C.ink2)
        ctx.font = sans(400, 12.5)
        kx += 2 * r + 6 + ctx.measureText(fmt(n)).width + 18
      }
      label(ctx, 'homes in a 500 m square', kx, y + 15, sans(400, 12.5), C.ink3)
      y += 34
      ctx.fillStyle = 'rgba(200, 67, 43, 0.62)'
      ctx.beginPath()
      ctx.arc(x + 6, y + 6, 6, 0, Math.PI * 2)
      ctx.fill()
      label(ctx, 'within 5 km of overloaded nature', x + 20, y + 11, sans(400, 12.5), C.ink2)
      ctx.fillStyle = 'rgba(110, 118, 130, 0.5)'
      ctx.beginPath()
      ctx.arc(x + 236, y + 6, 6, 0, Math.PI * 2)
      ctx.fill()
      label(ctx, 'further away', x + 250, y + 11, sans(400, 12.5), C.ink2)
      y += 30
      guide('Two permits, not one. The municipality grants the building permit. Near overloaded nature a project can also need a nature permit from the province, if its own nitrogen calculation adds more than 0.005. That check, and appeals against it, can hold homes back after the building permit is granted. Homes from the BAG, the national register of buildings.')
      const k = this.homesKind
      const all = m.pipeline[k]
      const near = D.zone[k]
      this.notes(ctx, x, y, w, [
        [fmt(all), k === 'permitOnly' ? 'homes have a building permit but have not started.' : 'homes are being built.'],
        [pct((near / all) * 100), `of them, ${fmt(Math.round(near / 100) * 100)}, lie within 5 km of overloaded nature: there a project may need the nature permit as well before it can start.`],
        ['Near is not stuck', 'Only a project whose own calculation adds more than 0.005 needs the nature permit, and homes stall for other reasons too: money, costs, builders. The register also lags: some homes on it are years old.'],
      ])
    }

    if (this.layer === 'provinces') {
      question('How much of each province’s building plan lies near overloaded nature?')
      let px = x
      for (const r of [1, 5, 25] as const) px += this.pill(ctx, `ring:${r}`, `within ${r} km`, px, y, this.ring === r, 13.5) + 8
      y += 48
      y = this.ramp(ctx, x, y, w - 8, (t) => SHARE(t * 100), [[0, '0%'], [0.5, '50%'], [1, '100% of planned homes']])
      ctx.save()
      ctx.beginPath()
      ctx.rect(x, y, 14, 14)
      ctx.strokeStyle = 'rgba(90, 90, 90, 0.6)'
      ctx.stroke()
      ctx.clip()
      ctx.beginPath()
      for (let t = -14; t < 14; t += 5) {
        ctx.moveTo(x + t, y + 14)
        ctx.lineTo(x + t + 14, y)
      }
      ctx.stroke()
      ctx.restore()
      label(ctx, 'no figure per distance', x + 22, y + 12, sans(400, 12.5), C.ink2)
      y += 34
      guide('The homes in each province’s housing deal, by how close they are planned to overloaded Natura 2000. IPO, October 2025.')
      const ranked = m.provinces.filter((p) => this.ringShare(p) !== null).sort((a, b) => this.ringShare(b)! - this.ringShare(a)!)
      const top = ranked.filter((p) => this.ringShare(p) === this.ringShare(ranked[0]))
      const nat: [string, string] =
        this.ring === 25 ? ['Almost all', 'large building projects in the country lie within 25 km of overloaded nature.'] : [this.ring === 1 ? 'About 10%' : 'Over 50%', `of planned homes in the country lie within ${this.ring} km of overloaded nature.`]
      this.notes(ctx, x, y, w, [
        nat,
        [pct(this.ringShare(top[0])!), `in ${top.map((p) => p.name).join(', ').replace(/, ([^,]*)$/, ' and $1')}: the most at this distance.`],
        ['Groningen, Zeeland', 'give no figure per distance: nitrogen affects 30 to 50% and about 30% of their building, they say.'],
      ])
    }

  }

  // --- what the pointer is on ---

  private hover(ctx: CanvasRenderingContext2D) {
    if (!this.pointer) return
    const d = data!
    const m = v3map!
    const D = this.derive()
    const [px, py] = this.pointer
    const [X, Y] = this.unproject(px, py)
    const cardAt = (lines: Line[], w: number) => {
      const h = lines.reduce((t, l) => t + l.lh, 0) + 26
      const cx = px + 18 + w > this.MAP.x + this.MAP.w ? px - 18 - w : px + 18
      card(ctx, cx, Math.max(this.MAP.y, Math.min(this.h - h, py - 20)), w, lines, 13)
    }
    const outline = (rings: number[][]) => {
      ctx.beginPath()
      this.trace(ctx, rings)
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 3.5
      ctx.stroke()
      ctx.strokeStyle = C.ink
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
    const areaAt = () => d.areas.find((a) => X >= a.box[0] && X <= a.box[2] && Y >= a.box[1] && Y <= a.box[3] && inside(X, Y, a.rings))

    if (this.layer === 'overload') {
      const a = areaAt()
      if (!a) return
      outline(a.rings)
      const f = D.byNr.get(a.nr)
      const w = 300
      if (!f) {
        cardAt(cardLines(ctx, w - 26, [[a.name, sans(700, 15.5), C.ink, 21], ['No nitrogen-sensitive habitat counted for permits here.', serif(400, 14), C.ink2, 19]]), w)
        return
      }
      const lines = cardLines(ctx, w - 26, [
        [a.name, sans(700, 15.5), C.ink, 21],
        [`${fmt(f.deposition)} mol a year on its sensitive habitat`, sans(400, 13), C.ink2, 19],
        [`${pct(f.overShare)} of ${fmt(f.sensitiveHa)} ha over its critical value`, sans(700, 13.5), f.overShare > 0 ? RED : C.ink, 22],
        [' ', sans(400, 10), C.ink, 24],
      ])
      const h = lines.reduce((t, l) => t + l.lh, 0) + 26
      const cx = px + 18 + w > this.MAP.x + this.MAP.w ? px - 18 - w : px + 18
      const cy = Math.max(this.MAP.y, Math.min(this.h - h, py - 20))
      card(ctx, cx, cy, w, lines, 13)
      // the habitat by how far over it is, as one bar
      let bx = cx + 13
      const bw = w - 26
      const colors = ['#e9e4d9', '#efc6ab', '#e08f68', '#c8432b', '#9c3019', '#6a1d0f']
      f.classes.forEach((v, i) => {
        ctx.fillStyle = colors[i]
        ctx.fillRect(bx, cy + h - 30, (v / 100) * bw, 12)
        bx += (v / 100) * bw
      })
      return
    }

    if (this.layer === 'grid') {
      const g = m.grid
      const col = Math.floor((X - g.x0) / g.cell)
      const row = Math.floor((g.y0 - Y) / g.cell)
      if (col < 0 || row < 0 || col >= g.cols || row >= g.rows) return
      const v = g.values[row * g.cols + col]
      if (v === null) return
      const [sx, sy] = this.project(g.x0 + col * g.cell, g.y0 - row * g.cell)
      const cs = g.cell * this.fit().s
      ctx.strokeStyle = C.ink
      ctx.lineWidth = 1.4
      ctx.strokeRect(sx, sy, cs, cs)
      const a = areaAt()
      cardAt(cardLines(ctx, 234, [
        [`${fmt(v)} mol`, sans(700, 17), C.ink, 23],
        [`fell on this km² in ${g.year}: about ${fmt(Math.round(v / 0.005 / 1000) * 1000)} times today’s limit`, serif(400, 14), C.ink2, 19],
        ...(a ? ([[`In ${a.name}`, sans(600, 12.5), NATURE_EDGE, 20]] as [string, string, string, number][]) : []),
      ]), 260)
      return
    }

    if (this.layer === 'homes') {
      const k = this.homesKind === 'permitOnly' ? 3 : 4
      const half = m.pipeline.cell / 2
      let best = -1
      let bestD = 12
      m.pipeline.cells.forEach((cell, i) => {
        if (!cell[k]) return
        const [cx, cy] = this.project(cell[0] + half, cell[1] + half)
        const dist = Math.hypot(cx - px, cy - py) - Math.sqrt(cell[k]) * 0.21
        if (dist < bestD) {
          bestD = dist
          best = i
        }
      })
      if (best < 0) return
      const cell = m.pipeline.cells[best]
      const [cx, cy] = this.project(cell[0] + half, cell[1] + half)
      ctx.beginPath()
      ctx.arc(cx, cy, Math.max(3, Math.sqrt(cell[k]) * 0.21) + 2, 0, Math.PI * 2)
      ctx.strokeStyle = C.ink
      ctx.lineWidth = 1.4
      ctx.stroke()
      const [hx, hy] = [cell[0] + half, cell[1] + half]
      const mu = d.munis.find((u) => hx >= u.box[0] && hx <= u.box[2] && hy >= u.box[1] && hy <= u.box[3] && inside(hx, hy, u.rings))
      cardAt(cardLines(ctx, 244, [
        [mu ? mu.name : 'This square', sans(700, 15.5), C.ink, 21],
        [`${fmt(cell[3])} ${cell[3] === 1 ? 'home' : 'homes'} with a building permit, not started`, sans(this.homesKind === 'permitOnly' ? 700 : 400, 13.5), C.ink, 20],
        [`${fmt(cell[4])} under construction`, sans(this.homesKind === 'started' ? 700 : 400, 13.5), C.ink, 20],
        [D.inZone[best] ? 'Within 5 km of overloaded nature' : 'More than 5 km from overloaded nature', sans(600, 12.5), D.inZone[best] ? RED : C.ink3, 20],
      ]), 270)
      return
    }

    if (this.layer === 'provinces') {
      const mu = d.munis.find((u) => X >= u.box[0] && X <= u.box[2] && Y >= u.box[1] && Y <= u.box[3] && inside(X, Y, u.rings))
      if (!mu) return
      const p = D.prov.get(mu.province)
      ctx.beginPath()
      for (const u of d.munis) if (u.province === mu.province) this.trace(ctx, u.rings)
      ctx.fillStyle = 'rgba(28, 79, 168, 0.08)'
      ctx.fill('evenodd')
      if (!p) return
      const parts: [string, string, string, number][] = [
        [p.name, sans(700, 15.5), C.ink, 21],
        [p.homes ? `${fmt(p.homes)} homes in its housing deal` : '', sans(400, 13), C.ink2, 20],
      ]
      if (p.within1 !== null) {
        for (const r of [1, 5, 25] as const) {
          const v = r === 1 ? p.within1 : r === 5 ? p.within5 : p.within25
          parts.push([`${pct(v!)} within ${r} km`, sans(r === this.ring ? 700 : 400, 13.5), C.ink, 20])
        }
      } else parts.push([`Nitrogen ${p.remark?.replace(' (no distance given)', '')}, the province says; no figure per distance.`, serif(400, 14), C.ink, 19])
      cardAt(cardLines(ctx, 234, parts.filter((q) => q[0])), 260)
    }
  }

  /** How to zoom, or the way back to the whole country, in the map's top corner. */
  private zoomNote(ctx: CanvasRenderingContext2D) {
    const x = this.MAP.x + 8
    const y = this.MAP.y + 6
    if (this.view.k > 1) {
      ctx.font = sans(600, 13)
      const w = ctx.measureText('Whole country').width + 26
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)'
      ctx.beginPath()
      ctx.roundRect(x, y, w, 28, 14)
      ctx.fill()
      ctx.strokeStyle = this.hot === 'zoom:reset' ? C.ink : 'rgba(29, 29, 27, 0.3)'
      ctx.lineWidth = 1.2
      ctx.stroke()
      label(ctx, 'Whole country', x + 13, y + 19, sans(600, 13), C.ink)
      label(ctx, `${this.view.k.toFixed(1).replace('.0', '')}×, drag to move`, x + w + 10, y + 19, sans(400, 12.5), C.ink3, 'left', 3)
      this.zones.push({ id: 'zoom:reset', x, y, w, h: 28 })
    } else label(ctx, 'Scroll or pinch on the map to zoom in', x, y + 19, sans(400, 12.5), C.ink3, 'left', 3)
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    this.zones = []
    label(ctx, 'Where is nature overloaded, and which unbuilt homes lie near it?', 0, 30, sans(700, 30), C.ink)
    label(ctx, 'Choose a layer, then point at the map. Each layer answers one question.', 0, 60, sans(400, 16), C.ink2)
    let px = 0
    for (const [id, name] of LAYERS) px += this.pill(ctx, `layer:${id}`, name, px, 78, this.layer === id) + 10
    if (!data || !v3map) {
      this.loading = true
      this.spinner(ctx, this.MAP.x + this.MAP.w / 2, this.MAP.y + (this.h - this.MAP.y) / 2)
      return
    }
    this.paintMap(ctx)
    this.side(ctx)
    ctx.save()
    ctx.beginPath()
    ctx.rect(this.MAP.x, this.MAP.y, this.MAP.w, this.h - this.MAP.y)
    ctx.clip()
    this.hover(ctx)
    ctx.restore()
    this.zoomNote(ctx)
  }
}
