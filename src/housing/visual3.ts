import * as d3 from 'd3'
import { El } from '../page/elements'
import { C, sans, serif } from './canvas/theme'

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
const NATURE_EDGE = '#3f7330'
const ZONE = 'rgba(200, 67, 43, 0.13)'

// --- data ----------------------------------------------------------------------------------

type Pipeline = { year: number; permits: number; starts: number; completions: number }
type Area = { nr: number; name: string; kind: string; rings: number[][]; box: [number, number, number, number] }
type Data = { pipeline: Pipeline[]; areas: Area[]; coast: number[][]; provinces: number[][]; bounds: [number, number, number, number] }

/** Doggersbank, Klaverbank, Friese Front and Bruine Bank: far out in the North Sea, off the map. */
const OFFSHORE = new Set([164, 165, 166, 168])

let data: Data | null = null
const waiting = new Set<El>()
let loading: Promise<void> | null = null

function load() {
  loading ??= Promise.all([
    fetch('/data/v2.json').then((r) => r.json()),
    fetch('/data/natura2000.json').then((r) => r.json()),
    fetch('/data/nl-map-2025.json').then((r) => r.json()),
  ]).then(([v2, n2k, map]) => {
    const coast: number[][] = map.coast
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
    for (const r of coast)
      for (let i = 0; i < r.length; i += 2) {
        x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i])
        y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1])
      }
    const areas: Area[] = n2k.areas.filter((a: { nr: number }) => !OFFSHORE.has(a.nr)).map((a: Omit<Area, 'box'>) => {
      let [ax0, ay0, ax1, ay1] = [Infinity, Infinity, -Infinity, -Infinity]
      for (const r of a.rings)
        for (let i = 0; i < r.length; i += 2) {
          ax0 = Math.min(ax0, r[i]); ax1 = Math.max(ax1, r[i])
          ay0 = Math.min(ay0, r[i + 1]); ay1 = Math.max(ay1, r[i + 1])
        }
      return { ...a, box: [ax0, ay0, ax1, ay1] }
    })
    data = { pipeline: v2.pipeline, areas, coast, provinces: map.provinces, bounds: [x0, y0, x1, y1] }
    for (const el of waiting) el.invalidate()
  })
  return loading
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
    img.src = '/images/atom.webp'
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
    body: 'Below 1 mol per hectare a year, a project would need no nature permit. It is conditional, and the government’s own lawyer, the landsadvocaat, says the number still lacks scientific grounding.',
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
      ctx.globalAlpha = dim ? 0.35 : 1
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
      ctx.globalAlpha = 1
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
    const marks: [number, string, string, string][] = [
      [0.005, '0.005', 'Today’s limit. A project adding more needs a nature permit', RED],
      [1, '1', 'The threshold planned from July 2027, at the earliest', C.ink],
      [1295, '1,295', 'What sensitive nature received, on average, in 2024', NATURE_EDGE],
    ]
    for (const [v, n, cap, color] of marks) {
      const mx = x(v)
      ctx.beginPath()
      ctx.arc(mx, ay, 6.5, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.fill()
      ctx.strokeStyle = C.paper
      ctx.lineWidth = 2
      ctx.stroke()
      const right = mx > this.w - 220
      label(ctx, n, mx + (right ? 0 : -2), ay + 36, sans(700, 26), color, right ? 'right' : 'left')
      wrap(ctx, cap, sans(400, 13.5), 210).forEach((s, i) => label(ctx, s, mx + (right ? 0 : -1), ay + 56 + i * 17, sans(400, 13.5), C.ink2, right ? 'right' : 'left'))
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
    bracket(0.005, 1295, 14, 'about 260,000 times as much')
    bracket(1, 1295, 50, 'about 1,300 times')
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
      ctx.globalAlpha = this.hover !== null && this.hover !== i ? 0.45 : 1
      ctx.fillStyle = fill(i)
      ctx.fillRect(x, y(v), bw, base - y(v))
      label(ctx, `${v.toFixed(1).replace('.0', '')}%`, x + bw / 2, y(v) - 8, sans(700, 18), C.ink, 'center')
      label(ctx, name, x + bw / 2, base + 20, sans(500, 13), C.ink2, 'center')
      ctx.globalAlpha = 1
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
    line(4, 'Planned, 1', C.ink)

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
    brace(1, 4, base + 54, 'Freed by a 1 mol threshold: another 60%', RED, 20)

    if (this.hover !== null) {
      const [name, v] = BANDS[this.hover]
      const note = this.hover === 0 ? 'Below what the model reports: no permit needed.' : this.hover === 4 ? 'Would still need a nature permit with a 1 mol threshold.' : 'Needs a nature permit today; would need none with a 1 mol threshold.'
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
  private cache: { canvas: HTMLCanvasElement; texel: number } | null = null
  private over: Area | null = null
  private at: [number, number] = [0, 0]
  constructor(box: Box) {
    super(box)
    waiting.add(this)
    void load()
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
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
  private trace(ctx: CanvasRenderingContext2D, rings: number[][]) {
    const { s, ox, oy, x0, y1 } = this.fit()
    for (const r of rings) {
      ctx.moveTo(ox + (r[0] - x0) * s, oy + (y1 - r[1]) * s)
      for (let i = 2; i < r.length; i += 2) ctx.lineTo(ox + (r[i] - x0) * s, oy + (y1 - r[i + 1]) * s)
      ctx.closePath()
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
    this.trace(ctx, d.provinces)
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
    const t = ctx.getTransform()
    const texel = Math.hypot(t.a, t.b)
    if (!this.cache || this.cache.texel !== texel) {
      const canvas = this.cache?.canvas ?? document.createElement('canvas')
      canvas.width = Math.ceil(this.w * texel)
      canvas.height = Math.ceil(this.h * texel)
      const c = canvas.getContext('2d')!
      c.setTransform(texel, 0, 0, texel, 0, 0)
      c.clearRect(0, 0, this.w, this.h)
      this.paint(c)
      this.cache = { canvas, texel }
    }
    ctx.drawImage(this.cache.canvas, 0, 0, this.w, this.h)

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
