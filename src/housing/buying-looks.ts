import { alpha, El } from '../page/elements'
import { B, tone, type Look } from './visual6'

/**
 * Three looks for the buying spread (visual 6), switched by a tweak while one is chosen.
 *
 * A, Polygoon: a Dutch newsreel's intertitle. One warm selenium black on a silver page, geometric
 *   capitals (Jost) over a screen-first serif (Spectral); the sum is an intertitle card.
 * B, the booth: the page is the screen in a dark room, the one ink is the projector's light.
 *   The drawings are thrown on in light; Instrument Serif over IBM Plex.
 * C, te koop: the estate agent's board. The left page is the orange sign, the drawings screen-printed
 *   on it in black, and across it the strip that says it went; the right page is the board's white back.
 */

type Box = { x: number; y: number; w: number; h: number }

const rgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

// --- A, Polygoon ------------------------------------------------------------------------------------

const SELENIUM = '#2A2521'
export const POLYGOON: Look = {
  paper: '#EEECE7',
  ink: SELENIUM,
  ink2: tone(SELENIUM, 0.82),
  ink3: tone(SELENIUM, 0.64),
  hi: SELENIUM,
  hiText: SELENIUM,
  lo: tone(SELENIUM, 0.5),
  loText: tone(SELENIUM, 0.72),
  loDash: [7, 5],
  rule: tone(SELENIUM, 0.2),
  ruleSoft: tone(SELENIUM, 0.1),
  block: tone(SELENIUM, 0.17),
  wash: tone(SELENIUM, 0.05),
  washKey: tone(SELENIUM, 0.1),
  washHot: tone(SELENIUM, 0.06),
  strip: tone(SELENIUM, 0.42),
  filmInk: rgb(SELENIUM),
  flash: '#FFFFFF',
  tipShadow: tone(SELENIUM, 0.16),
  label: (s) => `500 ${s}px "Jost"`,
  body: (s, it, w) => `${it ? 'italic ' : ''}${w} ${s}px "Spectral"`,
  data: (w, s) => `${Math.min(w, 600)} ${s}px "Jost"`,
}

// --- B, the booth -----------------------------------------------------------------------------------

const LAMP = '#EFE7D6'
export const BOOTH: Look = {
  paper: '#141210',
  ink: LAMP,
  ink2: tone(LAMP, 0.82),
  ink3: tone(LAMP, 0.6),
  hi: LAMP,
  hiText: LAMP,
  lo: tone(LAMP, 0.5),
  loText: tone(LAMP, 0.7),
  loDash: [7, 5],
  rule: tone(LAMP, 0.18),
  ruleSoft: tone(LAMP, 0.09),
  block: tone(LAMP, 0.2),
  wash: tone(LAMP, 0.05),
  washKey: tone(LAMP, 0.1),
  washHot: tone(LAMP, 0.06),
  strip: tone(LAMP, 0.45),
  filmInk: rgb(LAMP),
  flash: '#FFF6E6',
  tipShadow: '',
  label: (s) => `600 ${s}px "IBM Plex Sans Condensed"`,
  body: (s, it, w) => `${it ? 'italic ' : ''}${w} ${s}px "IBM Plex Serif"`,
  data: (w, s) => `${Math.min(w, 700)} ${s}px "IBM Plex Sans Condensed"`,
}

// --- C, te koop -------------------------------------------------------------------------------------

export const SIGN = '#FF6A1F'
const BLACK = '#121212'
export const TE_KOOP: Look = {
  paper: '#FAF8F4',
  ink: BLACK,
  ink2: '#3E3E3C',
  ink3: '#6B6A66',
  hi: SIGN,
  hiText: '#C2410C',
  lo: BLACK,
  loText: BLACK,
  loDash: [],
  rule: '#D9D5CD',
  ruleSoft: '#ECE8E1',
  block: '#E2DED6',
  wash: 'rgba(18, 18, 18, 0.045)',
  washKey: 'rgba(18, 18, 18, 0.1)',
  washHot: 'rgba(255, 106, 31, 0.1)',
  strip: 'rgba(18, 18, 18, 0.38)',
  filmInk: rgb(BLACK),
  flash: '#FFFFFF',
  tipShadow: 'rgba(0, 0, 0, 0.16)',
  label: (s) => `800 ${s}px "Inter Tight"`,
  body: (s, it, w) => `${it ? 'italic ' : ''}${w} ${s}px "Inter Tight"`,
  data: (w, s) => `${w} ${s}px "Inter Tight"`,
}

// --- shared pieces ----------------------------------------------------------------------------------

type Ctx = CanvasRenderingContext2D & { letterSpacing: string }

function say(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', tracking = 0) {
  const c = ctx as Ctx
  c.font = font
  c.textAlign = align
  c.textBaseline = 'alphabetic'
  c.letterSpacing = `${tracking}px`
  c.fillStyle = color
  c.fillText(s, x, y)
  c.letterSpacing = '0px'
}

/** A page's ground: a flat colour, or the booth's screen, brightest where the lamp falls. */
export class Field extends El {
  constructor(box: Box, private paint: string | ((ctx: CanvasRenderingContext2D, w: number, h: number) => void)) {
    super(box)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (typeof this.paint === 'string') {
      ctx.fillStyle = this.paint
      ctx.fillRect(0, 0, this.w, this.h)
    } else this.paint(ctx, this.w, this.h)
  }
}

/** the booth's screen: dark, a little lighter where the lamp falls (cx, cy as shares of the page) */
export const lampLight = (cx: number, cy: number) => (ctx: CanvasRenderingContext2D, w: number, h: number) => {
  ctx.fillStyle = '#0F0E0C'
  ctx.fillRect(0, 0, w, h)
  const g = ctx.createRadialGradient(w * cx, h * cy, 0, w * cx, h * cy, Math.max(w, h) * 0.75)
  g.addColorStop(0, '#221F1B')
  g.addColorStop(0.55, '#161411')
  g.addColorStop(1, 'rgba(15, 14, 12, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

/** A word set as large as its box allows (by width, or by height, whichever binds). */
export class Word extends El {
  constructor(
    box: Box,
    private text: string,
    private font: (size: number) => string,
    private color: string,
    private opts: { tracking?: number; align?: CanvasTextAlign; stroke?: number } = {},
  ) {
    super(box)
    void document.fonts.load(font(80), text).then(() => this.invalidate())
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = alpha(1)
    const c = ctx as Ctx
    const track = this.opts.tracking ?? 0
    c.font = this.font(100)
    c.letterSpacing = `${track * 100}px`
    const m = c.measureText(this.text)
    c.letterSpacing = '0px'
    // trailing tracking isn't ink
    const inkW = m.width - track * 100
    const k = Math.min(this.w / inkW, this.h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent))
    const size = 100 * k
    const align = this.opts.align ?? 'left'
    const x = align === 'center' ? this.w / 2 + (track * size) / 2 : align === 'right' ? this.w + track * size : 0
    say(ctx, this.text, x, m.actualBoundingBoxAscent * k, this.font(size), this.color, align, track * size)
    if (this.opts.stroke) {
      c.font = this.font(size)
      c.letterSpacing = `${track * size}px`
      c.lineWidth = this.opts.stroke
      c.strokeStyle = this.color
      c.textAlign = align
      c.strokeText(this.text, x, m.actualBoundingBoxAscent * k)
      c.letterSpacing = '0px'
    }
  }
}

const SUM = {
  y13: 6.8,
  y25: 9.7,
  p13: '€213,353',
  p25: '€479,527',
  i13: '€31,400',
  i25: '€49,500*',
}

// --- A: the intertitle card ---------------------------------------------------------------------------

/**
 * The sum as a newsreel intertitle: a card in a double rule, centred capitals, the two years side by
 * side, each with its price over its income and the years it comes to; 2025 carries the weight.
 */
export class Intertitle extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = alpha(1)
    const { w, h } = this
    ctx.strokeStyle = B.ink
    ctx.lineWidth = 2.5
    ctx.strokeRect(1.25, 1.25, w - 2.5, h - 2.5)
    ctx.lineWidth = 0.9
    ctx.strokeRect(9, 9, w - 18, h - 18)
    const cx = w / 2
    say(ctx, 'AN AVERAGE HOME COST', cx, 60, `500 16px "Jost"`, B.ink2, 'center', 4)
    const col = (x: number, year: string, n: number, price: string, income: string, strong: boolean) => {
      say(ctx, year, x, 108, `500 19px "Jost"`, strong ? B.ink : B.ink2, 'center', 3)
      say(ctx, n.toFixed(1), x, 206, `${strong ? 500 : 300} 92px "Jost"`, strong ? B.ink : B.ink3, 'center', -2)
      say(ctx, `${price} ÷ ${income}`, x, 240, `400 15px "Spectral"`, B.ink2, 'center')
    }
    col(w * 0.25, '2013', SUM.y13, SUM.p13, SUM.i13, false)
    col(w * 0.75, '2025', SUM.y25, SUM.p25, SUM.i25, true)
    // between them, the arrow of the years
    const ay = 172
    ctx.fillStyle = B.ink3
    ctx.fillRect(cx - 20, ay - 0.7, 32, 1.4)
    ctx.beginPath()
    ctx.moveTo(cx + 20, ay)
    ctx.lineTo(cx + 10, ay - 5.5)
    ctx.lineTo(cx + 10, ay + 5.5)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = B.rule
    ctx.fillRect(cx - 100, h - 78, 200, 1)
    say(ctx, 'YEARS OF A TYPICAL', cx, h - 50, `500 14px "Jost"`, B.ink, 'center', 3)
    say(ctx, 'HOUSEHOLD’S INCOME', cx, h - 30, `500 14px "Jost"`, B.ink, 'center', 3)
  }
}

// --- B: the counter, in light --------------------------------------------------------------------------

/**
 * The sum thrown on the dark: 2013 dim, 2025 full light, very large; under each the price over the
 * income in the projectionist's condensed figures, and between them a long thin beam.
 */
export class LightSum extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = alpha(1)
    const { w } = this
    const PLEX = (wt: number, s: number) => `${wt} ${s}px "IBM Plex Sans Condensed"`
    const SER = (s: number) => `400 ${s}px "Instrument Serif"`
    say(ctx, 'YEARS OF A TYPICAL HOUSEHOLD’S INCOME FOR AN AVERAGE HOME', 0, 18, PLEX(600, 15), B.ink2, 'left', 2.4)
    const base = 236
    const xL = 0
    const xR = w * 0.5
    say(ctx, '2013', xL, 64, PLEX(500, 18), B.ink3, 'left', 2)
    say(ctx, SUM.y13.toFixed(1), xL - 6, base, SER(220), tone('#EFE7D6', 0.42), 'left', -4)
    say(ctx, '2025', xR, 64, PLEX(500, 18), B.ink, 'left', 2)
    say(ctx, SUM.y25.toFixed(1), xR - 6, base, SER(220), B.ink, 'left', -4)
    // the beam from one to the other
    ctx.font = SER(220)
    const end13 = xL + ctx.measureText(SUM.y13.toFixed(1)).width + 18
    const g = ctx.createLinearGradient(end13, 0, xR - 24, 0)
    g.addColorStop(0, tone('#EFE7D6', 0.1))
    g.addColorStop(1, tone('#EFE7D6', 0.7))
    ctx.fillStyle = g
    ctx.fillRect(end13, base - 70, xR - 24 - end13, 1.5)
    say(ctx, `${SUM.p13} ÷ ${SUM.i13}`, xL, base + 40, PLEX(400, 18), B.ink3)
    say(ctx, `${SUM.p25} ÷ ${SUM.i25}`, xR, base + 40, PLEX(400, 18), B.ink2)
    say(ctx, 'price ÷ median income after tax', xL, base + 66, PLEX(400, 15), B.ink3)
  }
}

// --- C: the board ---------------------------------------------------------------------------------------

/** the agent's tag at the top of the board: TE KOOP in orange on a black plate */
export class SaleTag extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = alpha(1)
    ctx.fillStyle = BLACK
    ctx.fillRect(0, 0, this.w, this.h)
    say(ctx, 'TE KOOP', this.w / 2, this.h * 0.66, `900 ${this.h * 0.5}px "Inter Tight"`, SIGN, 'center', this.h * 0.02)
  }
}

/**
 * The strip pasted across the board when it went: white, at a slant, with the years it took. Its
 * box is the strip unrotated; it turns about its middle.
 */
export class SoldStrip extends El {
  constructor(box: Box, private angle = -0.105) {
    super(box)
    this.bleed = Math.ceil(Math.abs(Math.sin(angle)) * box.w * 0.5) + 8
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = alpha(1)
    const { w, h } = this
    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.rotate(this.angle)
    ctx.translate(-w / 2, -h / 2)
    ctx.save()
    ctx.shadowColor = 'rgba(80, 30, 0, 0.28)'
    ctx.shadowBlur = 10
    ctx.shadowOffsetY = 5
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, w, h)
    ctx.restore()
    const T = (wt: number, s: number) => `${wt} ${s}px "Inter Tight"`
    const pad = 34
    say(ctx, 'VERKOCHT', pad, h * 0.62, T(900, h * 0.5), BLACK, 'left', -2)
    ctx.font = T(900, h * 0.5)
    ;(ctx as Ctx).letterSpacing = '-2px'
    const vw = ctx.measureText('VERKOCHT').width
    ;(ctx as Ctx).letterSpacing = '0px'
    say(ctx, 'sold', pad, h * 0.86, T(500, 17), '#6B6A66')
    const x = pad + vw + 40
    ctx.fillStyle = BLACK
    ctx.fillRect(x - 20, h * 0.2, 2, h * 0.6)
    say(ctx, SUM.y25.toFixed(1), x, h * 0.62, T(900, h * 0.5), SIGN === '#FF6A1F' ? '#C2410C' : SIGN, 'left', -2)
    ctx.font = T(900, h * 0.5)
    const nw = ctx.measureText(SUM.y25.toFixed(1)).width
    say(ctx, 'years of income', x + nw + 14, h * 0.45, T(700, 22), BLACK)
    say(ctx, `in 2025. In 2013: ${SUM.y13.toFixed(1)}.`, x + nw + 14, h * 0.45 + 28, T(400, 19), '#3E3E3C')
    ctx.restore()
  }
}
