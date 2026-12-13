import * as d3 from 'd3'
import { El } from '../page/elements'
import { C, sans } from './canvas/theme'
import { BLUE as INK_BLUE, draftWord, loadFigure, sized, type Figure } from './chapters'

/**
 * Visual 1, "Introduction to the Netherlands": the pieces that need data or pictures. Esaias van
 * de Velde's winter etching printed in the chapter's blue; density against the rest of the EU
 * (Eurostat tps00003, 2024) and by municipality (CBS 86165, 2025) from public/data/v1.json, on
 * the CBS 2025 municipal borders (public/data/nl-map-2025.json, built by scripts/data/nl-map.py).
 */

/** An old serif, for the chapter title only. */
export const fell = (size: number, italic = false) => `${italic ? 'italic ' : ''}400 ${size}px "IM Fell English"`

export const BLUE = INK_BLUE
const PALE = '#CBD5E5'

/** Municipal density as a continuous blue: white through light blue to deep blue, on a log scale. */
export const densityColor = d3
  .scaleLog<string>()
  .domain([150, 1000, 6000])
  .range(['#ffffff', '#9fb8e2', '#102f72'])
  .interpolate(d3.interpolateLab)
  .clamp(true)

interface EU {
  geo: string
  name: string
  density: number
}
interface V1 {
  density: Record<string, number>
  eu: EU[]
  euAverage: number
}
interface NLMap {
  municipalities: { id: string; rings: number[][] }[]
  provinces: number[][]
  coast: number[][]
}

let data: Promise<{ v1: V1; map: NLMap }> | null = null
const load = () =>
  (data ??= Promise.all([fetch(import.meta.env.BASE_URL + 'data/v1.json').then((r) => r.json()), fetch(import.meta.env.BASE_URL + 'data/nl-map-2025.json').then((r) => r.json())]).then(([v1, map]) => ({ v1, map })))

type Box = { x: number; y: number; w: number; h: number }

/** Draws once its data or image is in; until then, nothing. */
abstract class Loaded<T> extends El {
  protected got: T | null = null
  constructor(box: Box, ready: Promise<T>) {
    super(box)
    void ready.then((v) => {
      this.got = v
      this.invalidate()
    })
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (this.got) this.paint(ctx, this.got)
  }
  protected abstract paint(ctx: CanvasRenderingContext2D, got: T): void
}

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

// --- the etching ---------------------------------------------------------------------------

/** A cut-out ink drawing printed in the chapter's blue, inside a hairline frame. */
export class BlueEtching extends Loaded<Figure> {
  constructor(box: Box, name: string) {
    super(box, loadFigure(name))
  }
  protected paint(ctx: CanvasRenderingContext2D, f: Figure) {
    const t = ctx.getTransform()
    const px = this.w * Math.hypot(t.a, t.b)
    const img = sized(f, px)
    ctx.imageSmoothingQuality = 'high'
    const pad = 10
    ctx.drawImage(img, pad, pad, this.w - 2 * pad, this.h - 2 * pad)
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 1
    ctx.strokeRect(0.5, 0.5, this.w - 1, this.h - 1)
  }
}

/** The map's key: the blue as a continuous strip, ticked at round densities. */
export class DensityKey extends El {
  /** `title` sets the key's heading above it; `halo` rims its words in paper, to read over a map */
  constructor(box: Box, private opts: { title?: string; halo?: boolean } = {}) {
    super(box)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const halo = this.opts.halo ? 4 : 0
    if (this.opts.title) {
      label(ctx, this.opts.title, 0, 13, sans(500, 13), C.ink2, 'left', halo)
      ctx.translate(0, 24)
    }
    const bar = 12
    const [lo, hi] = [150, 6000]
    const x = d3.scaleLog([lo, hi], [0, this.w])
    const grad = ctx.createLinearGradient(0, 0, this.w, 0)
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      grad.addColorStop(t, densityColor(x.invert(t * this.w)))
    }
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, this.w, bar)
    ctx.strokeStyle = 'rgba(70, 90, 125, 0.45)'
    ctx.lineWidth = 0.6
    ctx.strokeRect(0.3, 0.3, this.w - 0.6, bar - 0.6)
    for (const v of [250, 500, 1000, 2000, 5000]) {
      const tx = x(v)
      ctx.fillStyle = C.ink2
      ctx.fillRect(tx - 0.3, bar, 0.6, 5)
      label(ctx, d3.format(',')(v), tx, bar + 19, sans(400, 12), C.ink2, 'center', halo)
    }
  }
}

// --- land use --------------------------------------------------------------------------------

/**
 * All Dutch land in one strip (CBS 86211, land use 2022, hectares; water excluded). Residential
 * land is homes with their gardens and the streets that reach them.
 */
const LAND = [
  { label: 'Homes', ha: 258068, fill: BLUE, text: '#fff' },
  { label: 'Other built land,\nroads and parks', ha: 392557 - 258068 + 103568 + 120903 + 37368, fill: '#b7bcc4', text: C.ink },
  { label: 'Nature', ha: 548689, fill: '#7fb361', text: C.ink },
  { label: 'Farmland', ha: 2159516, fill: '#eccb52', text: C.ink },
]
const LAND_TOTAL = 3362600

export class LandStrip extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    const bar = 26
    let x = 0
    for (const d of LAND) {
      const w = (d.ha / LAND_TOTAL) * this.w
      ctx.fillStyle = d.fill
      ctx.fillRect(x, 0, w, bar)
      const pct = ((d.ha / LAND_TOTAL) * 100).toFixed(d.ha / LAND_TOTAL < 0.1 ? 1 : 0)
      ctx.fillStyle = C.ink
      ctx.fillRect(x, bar, 0.6, 12)
      label(ctx, `${pct}%`, x + 6, bar + 30, sans(700, 16), d.label === 'Homes' ? BLUE : C.ink)
      d.label.split('\n').forEach((line, i) => label(ctx, line, x + 6, bar + 49 + i * 17, serif14, C.ink2))
      x += w
    }
    ctx.strokeStyle = 'rgba(70, 90, 125, 0.45)'
    ctx.lineWidth = 0.6
    ctx.strokeRect(0.3, 0.3, this.w - 0.6, bar - 0.6)
  }
}
const serif14 = `400 14px "Newsreader"`

// --- the chapter label -------------------------------------------------------------------------

/** "chapter one" as on the card, then the chapter's name small in its drafting letters, in blue. */
export class ChapterLabel extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    const font = `600 22px "Antonio"`
    const baseline = 22
    label(ctx, 'chapter one', 0, baseline, font, C.ink)
    ctx.font = font
    const w = ctx.measureText('chapter one ').width
    // the drafted capitals as tall as the label's ascenders
    const cap = ctx.measureText('h').actualBoundingBoxAscent
    draftWord(ctx, 'BACKGROUND', w + 6, baseline, cap, 0.08, { 7: 0.16, 8: 0.16 })
    ctx.strokeStyle = BLUE
    ctx.lineWidth = 1.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke()
  }
}

// --- the tulips --------------------------------------------------------------------------------

/** A tulip from bud to open flower: six pen drawings at one height, evenly spaced, in blue. */
export class TulipRow extends Loaded<Figure[]> {
  constructor(box: Box) {
    super(box, Promise.all([1, 2, 3, 4, 5, 6].map((i) => loadFigure(`tulip-${i}`))))
  }
  protected paint(ctx: CanvasRenderingContext2D, figs: Figure[]) {
    const t = ctx.getTransform()
    const k = Math.hypot(t.a, t.b)
    const widths = figs.map((f) => (this.h * f.mask.naturalWidth) / f.mask.naturalHeight)
    const gap = (this.w - widths.reduce((a, b) => a + b, 0)) / (figs.length - 1)
    ctx.imageSmoothingQuality = 'high'
    let x = 0
    figs.forEach((f, i) => {
      ctx.drawImage(sized(f, widths[i] * k), x, 0, widths[i], this.h)
      x += widths[i] + gap
    })
  }
}
