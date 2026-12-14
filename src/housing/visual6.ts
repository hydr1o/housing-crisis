import * as d3 from 'd3'
import { alpha, El } from '../page/elements'
import { AVERAGE_PRICE, MUNICIPALITIES, PRICE_AND_INCOME, PRICE_INDEX, PROVINCES, YEARS_OF_INCOME } from './buying-data'
import { C } from './canvas/theme'
import { colourMatrix } from '../page/canvasFilter'

/**
 * Visual 6, buying, in the colours of an account book: black ink, green rules, red for what it
 * comes to. The left page is the film's own paper: the drawings (src/film/plansFilm.ts, rendered
 * on white by scripts/video/plans-film.mjs with LAYER=1) are laid over the page in a multiply, so
 * their white vanishes and no edge shows, and one grain plate runs over the whole page, type and
 * all. The right page keeps the accounts.
 */

type Box = { x: number; y: number; w: number; h: number }
type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * A look for the spread: its paper, its inks and its faces. `hi` is what the page is about (after
 * inflation, 2025, the lit years), `lo` the comparison (as paid, 2013); each has a text tone that
 * holds its contrast on the paper. In the one-ink looks both are the same ink, told apart by weight,
 * tone and dash. The charts read the look when they draw; set it (useLook) before the spread is built.
 */
export interface Look {
  paper: string
  ink: string
  ink2: string
  ink3: string
  hi: string
  hiText: string
  lo: string
  loText: string
  /** the dash of the `lo` line; [] for solid */
  loDash: number[]
  rule: string
  ruleSoft: string
  block: string
  wash: string
  washKey: string
  washHot: string
  strip: string
  /** the colour the film's drawings are laid on in, 0–1 */
  filmInk: [number, number, number]
  /** the reel change's flash */
  flash: string
  /** shadow under a tooltip; '' for a keyline instead */
  tipShadow: string
  /** the faces: `label` the heads (was Antonio), `body` the text (was Newsreader), `data` the figures (was Libre Franklin) */
  label: (size: number) => string
  body: (size: number, italic: boolean, weight: number) => string
  data: (weight: number, size: number) => string
}

/** the account book, the spread as it was */
export const LEDGER: Look = {
  paper: C.paper,
  ink: '#1d1d1b',
  ink2: '#4a4d47',
  ink3: '#777b73',
  hi: '#A3201B',
  hiText: '#A3201B',
  lo: '#2f6b4f',
  loText: '#2f6b4f',
  loDash: [],
  rule: '#a9cdb8',
  ruleSoft: '#d3e6da',
  block: '#bcd8c6',
  wash: 'rgba(47, 107, 79, 0.07)',
  washKey: 'rgba(47, 107, 79, 0.14)',
  washHot: 'rgba(47, 107, 79, 0.08)',
  strip: 'rgba(47, 107, 79, 0.42)',
  filmInk: [0, 0, 0],
  flash: '#ffffff',
  tipShadow: 'rgba(16, 20, 28, 0.14)',
  label: (s) => `600 ${s}px "Antonio"`,
  body: (s, it, w) => `${it ? 'italic ' : ''}${w} ${s}px "Newsreader"`,
  data: (w, s) => `${w} ${s}px "Libre Franklin"`,
}

/** the current look; the charts read it as they draw */
export const B: Look = { ...LEDGER }
export function useLook(look: Look) {
  Object.assign(B, look)
}

/** an ink at a strength, as rgba */
export function tone(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

export const ANT = (size: number) => B.label(size)
export const NEWS = (size: number, italic = false, weight = 400) => B.body(size, italic, weight)
export const FRANK = (weight: number, size: number) => B.data(weight, size)

/** the frame the film rests on when it is not playing: the country house in Blaricum, from the front */
export const FILM_HOLD = 74.5 / 24

const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

function video(src: string) {
  const v = document.createElement('video') as FrameVideo
  v.src = src
  v.muted = true
  v.playsInline = true
  v.preload = 'auto'
  v.setAttribute('aria-hidden', 'true')
  // some browsers only decode a video that is in the document
  Object.assign(v.style, { position: 'fixed', left: '0', top: '0', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none' })
  document.body.appendChild(v)
  return v
}

/** the reel change: the frame of the cut, and its last */
const CUT = 16
const CHANGE_END = 34

/**
 * One frame of the reel change. Two cue dots (frames 0–4 and 10–14), as the projectionist's
 * warning at the end of a reel; at the cut the lamp shines through clear leader (a soft white, the
 * page still showing through), then the new reel is in the gate: in its place, slipping a few pixels, a second weaker flash, and a dozen
 * frames of hard flicker that die away.
 */
function reelChange(e: number): { cue: boolean; light: number; film: number; dx: number; dy: number } {
  const cue = (e >= 0 && e < 5) || (e >= 10 && e < 15)
  const LIGHT: Record<number, number> = { 16: 0.42, 17: 0.5, 18: 0.24, 19: 0.06, 20: 0.22, 22: 0.1, 24: 0.04 }
  const light = LIGHT[e] ?? 0
  if (e < CUT) return { cue, light, film: 1, dx: 0, dy: 0 }
  if (e === CUT + 1) return { cue, light, film: 0.35, dx: 0, dy: 0 }
  const slip: Record<number, [number, number]> = { 18: [3, -22], 19: [-2, 9], 20: [1, -4] }
  const fade = Math.max(0, 1 - (e - 21) / 13)
  const [dx, dy] = slip[e] ?? [(hash(e) - 0.5) * 4 * fade, (hash(e + 0.3) - 0.5) * 4 * fade]
  const film = e < 21 ? 0.85 : 1 - (0.5 * hash(e * 2.7) + (e % 3 === 0 ? 0.15 : 0)) * fade
  return { cue, light, film, dx, dy }
}

/** A cue dot: a dark, ragged disc punched into the print, a little different each frame. */
function cueDot(ctx: CanvasRenderingContext2D, x: number, y: number, e: number) {
  const r = 26
  ctx.save()
  ctx.translate(x + (hash(e) - 0.5) * 2, y + (hash(e + 0.7) - 0.5) * 2)
  ctx.beginPath()
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2
    const rr = r * (0.92 + 0.12 * hash(i * 3.3 + Math.floor(e / 5)))
    if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr)
    else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr)
  }
  ctx.closePath()
  const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.05)
  g.addColorStop(0, tone(B.ink, 0.92))
  g.addColorStop(0.8, tone(B.ink, 0.86))
  g.addColorStop(1, tone(B.ink, 0.25))
  ctx.fillStyle = g
  ctx.globalAlpha = alpha(1)
  ctx.fill()
  ctx.restore()
}

/** The page's own ground: the left page is opaque, so the film can lie in it. */
export class Ground extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = B.paper
    ctx.fillRect(0, 0, this.w, this.h)
  }
}

/**
 * The film over the whole page. At each visit it opens large, over the type, and after a few
 * seconds (or at a click) jumps to its place, `inset`, by a reel change; it plays once and rests on
 * its still. While it plays the type under it trembles and flickers (`projected`) and the grain
 * runs; at rest both are still.
 */
export class FilmLayer extends El {
  playing = false
  /** the type the film is projected on: it trembles and flickers while the film plays */
  projected: El[] = []
  private lastFrame = -1
  /** when the reel change began (performance.now()), or 0 */
  private changeAt = 0
  private ink: FrameVideo
  private grain: FrameVideo
  private still: HTMLImageElement | null = null
  private off = document.createElement('canvas')
  private inkCanvas: HTMLCanvasElement | null = null
  /** Whether the paper's shader lays the grain on, at screen resolution (then it isn't drawn here). */
  grainInPaper: () => boolean = () => false
  /** the grain, for the paper to lay over the page (it plays and pauses with the film) */
  get grainVideo(): HTMLVideoElement {
    return this.grain
  }
  private ready = false
  private fresh = false
  private seen = -1e9
  private opened = 0
  private pending = false

  constructor(box: Box, private inset: Box, src: string, grain: string, still: string, private intro = 6, private shift = 90) {
    super(box)
    this.ink = video(src)
    this.grain = video(grain)
    this.grain.loop = true
    const v = this.ink
    v.addEventListener('loadeddata', () => {
      this.ready = true
      if (!this.playing) this.settle()
      this.invalidate()
    })
    v.addEventListener('seeked', () => (this.fresh = true))
    v.addEventListener('ended', () => this.settle())
    const onFrame = () => {
      this.fresh = true
      v.requestVideoFrameCallback?.(onFrame)
    }
    v.requestVideoFrameCallback?.(onFrame)
    this.grain.addEventListener('seeked', () => (this.fresh = true))
    const img = new Image()
    img.onload = () => {
      this.still = img
      this.invalidate()
    }
    img.src = still
    this.set({ p: 1 })

    this.interaction = { cursor: 'pointer', click: () => this.settleIn() }
    let away: number | null = null
    this.ambient = () => {
      const now = performance.now()
      if (now - this.seen > 5000 && !REDUCED) {
        // a new visit: open large, over the type
        this.set({ p: 0 })
        this.changeAt = 0
        this.opened = now
        this.pending = true
      }
      this.seen = now
      if (this.pending && this.ready) {
        this.pending = false
        this.play()
      }
      if (this.v('p') < 0.5 && !this.changeAt && now - this.opened > this.intro * 1000) this.settleIn()
      if (this.playing && v.paused && !v.ended) {
        void v.play().catch(() => {})
        void this.grain.play().catch(() => {})
      }
      if (away !== null) clearTimeout(away)
      away = window.setTimeout(() => {
        v.pause()
        this.grain.pause()
      }, 2500)
      if (!v.requestVideoFrameCallback && !v.paused) this.fresh = true
      if (this.changeAt) {
        // the reel change runs on its own clock, a frame at a time
        const e = this.changeFrame(now)
        if (e >= CUT + 2 && this.v('p') < 1) this.set({ p: 1 })
        if (e >= CHANGE_END) this.changeAt = 0
        this.fresh = true
      }
      this.project()
      const changed = this.fresh
      this.fresh = false
      return changed
    }
  }

  /**
   * The type under the film, as if the film were thrown onto it: each frame it shifts by a few
   * pixels and its ink comes and goes while the film lies over it, fading out as the film moves
   * into its place; there, and at rest, the type is still.
   */
  private project() {
    const f = Math.floor(this.ink.currentTime * 24)
    if (!this.playing || REDUCED) {
      if (this.lastFrame !== -1) {
        for (const el of this.projected) el.set({ opacity: 1, tx: 0, ty: 0 })
        this.lastFrame = -1
        this.fresh = true
      }
      return
    }
    if (f === this.lastFrame && !this.changeAt) return
    this.lastFrame = f
    // full while the film lies over the type, hardest through the reel change, a trace once the film
    // has taken its place, nothing at rest
    const e = this.changeAt ? this.changeFrame(performance.now()) : -1
    const k = e >= CUT - 1 && e < CHANGE_END ? 1.25 : this.v('p') < 0.5 ? 1 : 0.14
    let wx = 1.2 * Math.sin(f * 0.31) + 1.4 * (hash(f + 0.5) - 0.5)
    let wy = 0.9 * Math.sin(f * 0.19 + 1.3) + 1.2 * (hash(f + 0.25) - 0.5)
    if (hash(f * 1.7) > 0.97) {
      wx += 2.5
      wy -= 3.5
    }
    const flick = 1 - (0.34 * hash(f * 3.1) + (hash(f * 0.71) > 0.93 ? 0.26 : 0)) * k
    this.projected.forEach((el, i) => el.set({ opacity: flick * (0.97 + 0.03 * hash(f + i)), tx: wx * k, ty: wy * k }))
    this.fresh = true
  }

  /** from the top, where it stands */
  play() {
    if (REDUCED) return
    this.playing = true
    this.ink.currentTime = 0
    void this.ink.play().catch(() => {})
    void this.grain.play().catch(() => {})
    this.invalidate()
  }

  /** to its place, by a reel change (or at once, with reduced motion) */
  private settleIn() {
    if (this.v('p') > 0.5 || this.changeAt) return
    if (REDUCED) {
      this.set({ p: 1 })
      return
    }
    this.changeAt = performance.now()
    this.fresh = true
  }

  /** The film canvas as black ink with alpha = 1 − its grey, or null where canvas filters don't work. */
  private inkAlpha(off: HTMLCanvasElement, n: number): HTMLCanvasElement | null {
    // alpha = 1 − luma (Rec. 709, as canvas blends: in sRGB values); colour black
    const [r, g, b] = B.filmInk
    const filter = colourMatrix(`film-ink-alpha-${Math.round(r * 255)}-${Math.round(g * 255)}-${Math.round(b * 255)}`, [0, 0, 0, 0, r, 0, 0, 0, 0, g, 0, 0, 0, 0, b, -0.2126, -0.7152, -0.0722, 0, 1], [64, 191])
    if (!filter) return null
    if (!this.inkCanvas) this.inkCanvas = document.createElement('canvas')
    if (this.inkCanvas.width !== n) this.inkCanvas.width = this.inkCanvas.height = n
    const c = this.inkCanvas.getContext('2d')!
    c.globalCompositeOperation = 'copy'
    c.filter = filter
    c.drawImage(off, 0, 0)
    c.filter = 'none'
    return this.inkCanvas
  }

  private changeFrame(now: number) {
    return Math.floor(((now - this.changeAt) / 1000) * 24)
  }

  private settle() {
    this.playing = false
    this.ink.pause()
    this.grain.pause()
    if (this.ready) this.ink.currentTime = FILM_HOLD
    this.settleIn()
    this.invalidate()
  }

  hit(px: number, py: number) {
    return this.v('p') < 0.5 && !this.changeAt && super.hit(px, py)
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const v = this.ink
    const live = this.ready && !REDUCED && v.readyState >= 2
    const src: CanvasImageSource | null = live ? v : this.still


    // the reel change, frame by frame: cue dots, the flash, the new reel slipping into the gate
    const e = this.changeAt ? this.changeFrame(performance.now()) : -1
    const ch = e >= 0 ? reelChange(e) : null
    if (src && ch?.film !== 0) {
      // from large (p 0) to its place (p 1)
      const p = Math.max(0, Math.min(1, this.v('p')))
      // it opens large, its drawings filling most of the page a little right of its middle, over the
      // type, and moves into place (the drawings' middle sits at 58% of the frame's height)
      const s0 = this.w * 1.26
      const x0 = this.w / 2 + this.shift - s0 / 2
      const y0 = this.h / 2 - 0.58 * s0
      const r = {
        x: x0 + (this.inset.x - x0) * p,
        y: y0 + (this.inset.y - y0) * p,
        s: s0 + (this.inset.w - s0) * p,
      }
      // its edges fade into white, so nothing it carries is ever cut off by a hard edge
      const n = 720
      const off = this.off
      if (off.width !== n) off.width = off.height = n
      const o = off.getContext('2d')!
      o.globalCompositeOperation = 'source-over'
      o.drawImage(src, 0, 0, n, n)
      const fw = n * (0.03 + 0.13 * Math.min(1, p))
      const edge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
        const g = o.createLinearGradient(x0, y0, x1, y1)
        g.addColorStop(0, 'rgba(255,255,255,1)')
        g.addColorStop(1, 'rgba(255,255,255,0)')
        o.fillStyle = g
        o.fillRect(rx, ry, rw, rh)
      }
      edge(0, 0, fw, 0, 0, 0, fw, n)
      edge(n, 0, n - fw, 0, n - fw, 0, fw, n)
      edge(0, 0, 0, fw, 0, 0, n, fw)
      edge(0, n, 0, n - fw, 0, n - fw, n, fw)
      ctx.imageSmoothingQuality = 'high'
      ctx.globalAlpha = alpha(ch?.film ?? 1)
      // The drawings are grey on white, laid on the page in a multiply. A multiply by a grey is
      // the same as black ink whose alpha is one less the grey: turned so on the small film
      // canvas, it lays on the big page as a plain draw, which is many times cheaper than a
      // blend that has to read the page back (at high zoom, the difference of whole frames).
      const ink = this.inkAlpha(off, n)
      if (ink) ctx.drawImage(ink, r.x + (ch?.dx ?? 0), r.y + (ch?.dy ?? 0), r.s, r.s)
      else {
        ctx.globalCompositeOperation = 'multiply'
        ctx.drawImage(off, r.x + (ch?.dx ?? 0), r.y + (ch?.dy ?? 0), r.s, r.s)
      }
      ctx.globalAlpha = alpha(1)
    }
    ctx.globalCompositeOperation = 'source-over'
    if (ch) {
      if (ch.cue) cueDot(ctx, this.w - 132, 168, e)
      if (ch.light > 0) {
        // the lamp straight through clear leader: white, hottest in the middle
        const g = ctx.createRadialGradient(this.w * 0.56, this.h * 0.48, 0, this.w * 0.56, this.h * 0.48, this.w * 0.8)
        g.addColorStop(0, tone(B.flash, 1))
        g.addColorStop(1, tone(B.flash, 0.86))
        ctx.fillStyle = g
        ctx.globalAlpha = alpha(ch.light)
        ctx.fillRect(0, 0, this.w, this.h)
        ctx.globalAlpha = alpha(1)
      }
    }

    // one grain over the whole page, unless the paper lays it on (see grainVideo)
    if (!this.grainInPaper() && this.grain.readyState >= 2 && !REDUCED) {
      ctx.globalCompositeOperation = 'overlay'
      ctx.globalAlpha = alpha(0.7)
      ctx.drawImage(this.grain, 0, 0, this.w, this.h)
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = alpha(1)
  }
}

// --- type -------------------------------------------------------------------------------------------

function say(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left', tracking = 0) {
  ctx.font = font
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${tracking}px`
  ctx.fillStyle = color
  ctx.fillText(s, x, y)
  ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px'
}

// --- the title --------------------------------------------------------------------------------------

/** the title's face: the film's own label face, IM Fell English Italic, set a little tight */
const TITLE_FONT = (size: number) => `italic 400 ${size}px "IM Fell English"`
const TITLE_TRACK = -0.035

/** "Buying", as large as fits its box */
export class BuyingTitle extends El {
  constructor(box: Box) {
    super(box)
    // the magazine's stylesheet loads the face; draw again once it is there
    void document.fonts.load(TITLE_FONT(80), 'Buying').then(() => this.invalidate())
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = alpha(1)
    const c = ctx as CanvasRenderingContext2D & { letterSpacing: string }
    ctx.font = TITLE_FONT(100)
    c.letterSpacing = `${TITLE_TRACK * 100}px`
    const m = ctx.measureText('Buying')
    c.letterSpacing = '0px'
    const k = Math.min(this.w / m.width, this.h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent))
    const size = 100 * k
    say(ctx, 'Buying', 0, m.actualBoundingBoxAscent * k, TITLE_FONT(size), B.ink, 'left', TITLE_TRACK * size)
  }
}

/**
 * The sum the page is about, set as an account: the price of a home, divided by a household's
 * income, comes to years. 2013 against 2025.
 */
export class Ledger extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = alpha(1)
    const { w } = this
    const c1 = w - 250
    const c2 = w
    const row = 58
    const top = 34
    // the money columns, ruled red as in a ledger
    ctx.fillStyle = B.hi
    for (const x of [c1 - 190, c1 + 26]) {
      ctx.fillRect(x, 0, 1, top + row * 2 + 96)
      ctx.fillRect(x + 4, 0, 1, top + row * 2 + 96)
    }
    say(ctx, '2013', c1, 22, ANT(20), B.loText, 'right', 2)
    say(ctx, '2025', c2, 22, ANT(20), B.loText, 'right', 2)
    const rows: [string, string, string][] = [
      ['Average price of a home', '€213,353', '€479,527'],
      ['÷ median household income, after tax', '€31,400', '€49,500*'],
    ]
    rows.forEach(([name, a, b], i) => {
      const y = top + row * (i + 1)
      ctx.fillStyle = B.rule
      ctx.fillRect(0, y + 14, w, 1)
      say(ctx, name, 0, y, NEWS(21), B.ink)
      say(ctx, a, c1, y, FRANK(400, 24), B.ink, 'right')
      say(ctx, b, c2, y, FRANK(400, 24), B.ink, 'right')
    })
    // what it comes to
    const ty = top + row * 2 + 26
    ctx.fillStyle = B.ink
    ctx.fillRect(c1 - 186, ty, w - (c1 - 186), 1.6)
    ctx.fillRect(c1 - 186, ty + 5, w - (c1 - 186), 1.6)
    const y = ty + 70
    say(ctx, '= years of income', 0, y - 6, NEWS(26), B.hiText)
    say(ctx, '6.8', c1, y, FRANK(800, 66), B.hiText, 'right', -1.5)
    say(ctx, '9.7', c2, y, FRANK(800, 66), B.hiText, 'right', -1.5)
  }
}

// --- the figures ------------------------------------------------------------------------------------

const TICK = FRANK(400, 13)
const LABEL = FRANK(700, 15)
const NOTE_F = FRANK(400, 14)
const eur = (v: number) => '€' + d3.format(',')(Math.round(v))

function ringDot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, hollow = false) {
  ctx.beginPath()
  ctx.arc(x, y, r + 2, 0, Math.PI * 2)
  ctx.fillStyle = B.paper
  ctx.fill()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  if (hollow) {
    ctx.lineWidth = 2
    ctx.strokeStyle = fill
    ctx.stroke()
  } else {
    ctx.fillStyle = fill
    ctx.fill()
  }
}

/** a ledger's horizontal rule across a chart */
const rule = (ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, strong = false) => {
  ctx.fillStyle = strong ? B.lo : B.rule
  ctx.fillRect(x0, y - 0.5, x1 - x0, strong ? 1.4 : 1)
}

type Key = { kind: 'line' | 'block' | 'ring' | 'dot' | 'stroke'; color: string; label: string; width?: number }

/** A chart's key: one row of marks and their names, from (x, y) (y is the text's baseline). */
function legend(ctx: CanvasRenderingContext2D, items: Key[], x: number, y: number) {
  for (const k of items) {
    const cy = y - 5
    ctx.fillStyle = k.color
    if (k.kind === 'line') ctx.fillRect(x, cy - (k.width ?? 3) / 2, 26, k.width ?? 3)
    else if (k.kind === 'block') ctx.fillRect(x + 4, cy - 8, 16, 16)
    else if (k.kind === 'stroke') ctx.fillRect(x + 11, cy - 10, 2.2, 20)
    else ringDot(ctx, x + 12, cy, k.kind === 'ring' ? 4.5 : 5, k.color, k.kind === 'ring')
    say(ctx, k.label, x + 34, y, FRANK(400, 14), B.ink2)
    ctx.font = FRANK(400, 14)
    x += 34 + ctx.measureText(k.label).width + 28
  }
}

/**
 * A tooltip card at a point of a chart: a title and label–value rows, on paper with a green rule,
 * placed beside the point and kept inside the chart.
 */
function tip(ctx: CanvasRenderingContext2D, px: number, py: number, title: string, rows: [string, string, string?][], w: number, h: number) {
  const pad = 12
  ctx.font = FRANK(700, 15)
  let tw = ctx.measureText(title).width
  ctx.font = FRANK(400, 14)
  const lw = Math.max(0, ...rows.map((r) => ctx.measureText(r[0]).width))
  ctx.font = FRANK(700, 14)
  const vw = Math.max(0, ...rows.map((r) => ctx.measureText(r[1]).width))
  tw = Math.max(tw, lw + 24 + vw)
  const bw = tw + pad * 2
  const bh = pad * 2 + 18 + rows.length * 20
  let x = px + 18
  if (x + bw > w) x = px - 18 - bw
  const y = Math.max(0, Math.min(h - bh, py - bh / 2))
  ctx.save()
  if (B.tipShadow) {
    ctx.shadowColor = B.tipShadow
    ctx.shadowBlur = 14
    ctx.shadowOffsetY = 4
  }
  ctx.fillStyle = B.paper
  ctx.fillRect(x, y, bw, bh)
  ctx.restore()
  if (!B.tipShadow) {
    ctx.strokeStyle = B.ink3
    ctx.lineWidth = 1
    ctx.strokeRect(x + 0.5, y + 0.5, bw - 1, bh - 1)
  }
  ctx.fillStyle = B.lo
  ctx.fillRect(x, y, bw, 2)
  say(ctx, title, x + pad, y + pad + 13, FRANK(700, 15), B.ink)
  rows.forEach(([l, v, color], i) => {
    const ry = y + pad + 18 + 16 + i * 20
    say(ctx, l, x + pad, ry, FRANK(400, 14), B.ink2)
    say(ctx, v, x + bw - pad, ry, FRANK(700, 14), color ?? B.ink, 'right')
  })
}

/** An element that keeps what the pointer is over, and redraws when it changes. */
abstract class Hoverable<T> extends El {
  protected hot: T | null = null
  protected at: [number, number] = [0, 0]
  constructor(box: Box) {
    super(box)
    // the tooltip and its shadow reach past the chart's edges
    this.bleed = 48
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
        if (!on && this.hot !== null) {
          this.hot = null
          this.invalidate()
        }
      },
      move: (x, y) => {
        const hot = this.pick(x, y)
        this.at = [x, y]
        if (hot !== this.hot || hot !== null) {
          this.hot = hot
          this.invalidate()
        }
      },
    }
  }
  protected abstract pick(x: number, y: number): T | null
}

/** The price index of existing homes, 1996 = 100: as paid, and corrected for consumer prices. */
export class PriceIndexChart extends Hoverable<number> {
  private geom() {
    const m = { t: 70, r: 250, b: 34, l: 46 }
    return { m, x: d3.scaleLinear([1996, 2025], [m.l, this.w - m.r]), y: d3.scaleLinear([0, 500], [this.h - m.b, m.t]) }
  }
  protected pick(px: number, py: number) {
    const { m, x } = this.geom()
    if (px < m.l - 10 || px > this.w - m.r + 10 || py < m.t - 10 || py > this.h - m.b) return null
    return Math.round(Math.max(1996, Math.min(2025, x.invert(px))))
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = alpha(1)
    const { w, h } = this
    const { m, x, y } = this.geom()
    legend(
      ctx,
      [
        { kind: 'line', color: B.lo, label: 'As paid', width: 2.4 },
        { kind: 'line', color: B.hi, label: 'After inflation (corrected for consumer prices)', width: 4 },
        { kind: 'block', color: B.washKey, label: 'The crash, 2008–2013' },
      ],
      m.l,
      16,
    )
    for (let v = 0; v <= 500; v += 100) {
      rule(ctx, m.l, w - m.r, y(v), v === 0 || v === 100)
      say(ctx, String(v), m.l - 10, y(v) + 4.5, TICK, B.ink3, 'right')
    }
    say(ctx, '1996 = 100', m.l, m.t - 14, TICK, B.ink3)
    for (const yr of [1996, 2000, 2005, 2010, 2015, 2020, 2025]) say(ctx, String(yr), x(yr), h - 8, TICK, B.ink3, 'center')

    ctx.fillStyle = B.wash
    ctx.fillRect(x(2008), m.t, x(2013) - x(2008), h - m.b - m.t)
    say(ctx, 'the crash', (x(2008) + x(2013)) / 2, m.t + 20, NOTE_F, B.loText, 'center')

    const line = (k: 1 | 2, color: string, width: number) => {
      ctx.beginPath()
      d3.line<(typeof PRICE_INDEX)[number]>()
        .x((d) => x(d[0]))
        .y((d) => y(d[k]))
        .curve(d3.curveMonotoneX)
        .context(ctx)(PRICE_INDEX)
      ctx.strokeStyle = color
      ctx.setLineDash(k === 1 ? B.loDash : [])
      ctx.lineWidth = width
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      ctx.stroke()
    }
    line(1, B.lo, 2.2)
    ctx.setLineDash([])
    line(2, B.hi, 4)

    const at = (yr: number) => PRICE_INDEX.find((d) => d[0] === yr)!
    const last = at(2025)
    ringDot(ctx, x(2025), y(last[1]), 4.5, B.lo)
    say(ctx, `×${(last[1] / 100).toFixed(1)}`, x(2025) + 16, y(last[1]) + 8, FRANK(800, 26), B.loText)
    say(ctx, 'as paid', x(2025) + 16, y(last[1]) + 28, NOTE_F, B.loText)
    ringDot(ctx, x(2025), y(last[2]), 5.5, B.hi)
    say(ctx, `×${(last[2] / 100).toFixed(2)}`, x(2025) + 16, y(last[2]) + 12, FRANK(800, 40), B.hiText, 'left', -1)
    say(ctx, 'after inflation', x(2025) + 16, y(last[2]) + 36, NOTE_F, B.hiText)

    const mark = (yr: number, lines: string[], dx: number, dy: number, align: CanvasTextAlign) => {
      const d = at(yr)
      const px = x(yr)
      const py = y(d[2])
      ctx.strokeStyle = B.ink
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(px + dx, py + dy)
      ctx.stroke()
      ringDot(ctx, px, py, 3.4, B.ink)
      const ty = dy < 0 ? py + dy - (lines.length - 1) * 19 - 6 : py + dy + 18
      lines.forEach((l, i) => say(ctx, l, px + dx + (align === 'left' ? 5 : align === 'right' ? -5 : 0), ty + i * 19, i ? NOTE_F : FRANK(700, 14), i ? B.ink2 : B.ink, align))
    }
    const p08 = at(2008)[2]
    const p13 = at(2013)[2]
    mark(2008, ['2008: the peak', `${Math.round(p08)} after inflation`], -30, -60, 'right')
    mark(2013, ['2013: the bottom', `${Math.round((p13 / p08 - 1) * 100)}% from the peak`], 0, 52, 'center')
    mark(2023, ['2023: the one dip', 'since the crash'], 26, 70, 'left')

    if (this.hot !== null) {
      const yr = this.hot
      const d = at(yr)
      const a = AVERAGE_PRICE.find((r) => r[0] === yr)!
      ctx.fillStyle = B.lo
      ctx.fillRect(x(yr) - 0.5, m.t, 1, h - m.b - m.t)
      ringDot(ctx, x(yr), y(d[1]), 5, B.lo)
      ringDot(ctx, x(yr), y(d[2]), 6, B.hi)
      tip(ctx, x(yr), y((d[1] + d[2]) / 2), String(yr), [
        ['Average price', eur(a[1])],
        ['In 2025 euros', eur(a[2]), B.hiText],
        ['Index as paid', String(Math.round(d[1])), B.loText],
        ['Index after inflation', String(Math.round(d[2])), B.hiText],
      ], w, h)
    }
  }
}

/** Years of income for an average home, each year a column of year-blocks. */
export class YearsChart extends Hoverable<number> {
  private geom() {
    const m = { t: 64, r: 4, b: 34, l: 40 }
    return {
      m,
      x: d3.scaleBand(YEARS_OF_INCOME.map((d) => d[0]), [m.l, this.w - m.r]).paddingInner(0.22),
      y: d3.scaleLinear([0, 11], [this.h - m.b, m.t]),
    }
  }
  protected pick(px: number, py: number) {
    const { m, x } = this.geom()
    if (py < m.t - 30 || py > this.h - m.b + 10) return null
    const step = x.step()
    const i = Math.floor((px - m.l + (step - x.bandwidth()) / 2) / step)
    return YEARS_OF_INCOME[i]?.[0] ?? null
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = alpha(1)
    const { w, h } = this
    const { m, x, y } = this.geom()
    legend(
      ctx,
      [
        { kind: 'block', color: B.block, label: 'One year of income' },
        { kind: 'block', color: B.hi, label: '2013 low, 2022 peak, 2025' },
      ],
      m.l - 4,
      16,
    )
    for (const v of [0, 2, 4, 6, 8, 10]) {
      rule(ctx, m.l, w - m.r, y(v), v === 0)
      say(ctx, String(v), m.l - 10, y(v) + 4.5, TICK, B.ink3, 'right')
    }
    say(ctx, 'years', m.l - 10, m.t - 14, TICK, B.ink3, 'right')
    const unit = y(0) - y(1)
    const gap = 2.5
    const lit = new Set([2013, 2022, 2025])
    for (const [yr, v] of YEARS_OF_INCOME) {
      const bx = x(yr)!
      const bw = x.bandwidth()
      const hot = this.hot === yr
      ctx.fillStyle = lit.has(yr) ? B.hi : hot ? B.lo : B.block
      for (let i = 0; i < Math.ceil(v); i++) {
        const part = Math.min(1, v - i)
        const top = y(i + part)
        ctx.fillRect(bx, top + (i + part >= v ? 0 : gap / 2), bw, unit * part - gap)
      }
      const show = lit.has(yr) || hot
      say(ctx, v.toFixed(1), bx + bw / 2, y(v) - 8, show ? FRANK(800, 17) : TICK, lit.has(yr) ? B.hiText : show ? B.ink : B.ink3, 'center')
      if (yr % 2 === 1 || yr === 2025) say(ctx, yr === 2025 ? '2025*' : String(yr), bx + bw / 2, h - 8, TICK, B.ink3, 'center')
    }
    if (this.hot !== null) {
      const d = PRICE_AND_INCOME.find((r) => r[0] === this.hot)!
      const v = YEARS_OF_INCOME.find((r) => r[0] === this.hot)![1]
      tip(ctx, x(this.hot)! + x.bandwidth() / 2, y(v / 2), this.hot === 2025 ? '2025 (income provisional)' : String(this.hot), [
        ['Average price', eur(d[1])],
        ['÷ median income', eur(d[2])],
        ['= years of income', v.toFixed(1), B.hiText],
      ], w, h)
    }
  }
}

/** Years of local income per province, 2013 against 2025. */
export class ProvinceChart extends Hoverable<number> {
  private rows = [...PROVINCES].sort((a, b) => b.y25 - a.y25)
  private geom() {
    const left = 150
    const right = 130
    const top = 60
    return { left, right, top, x: d3.scaleLinear([5, 12], [left, this.w - right]), rh: (this.h - top) / this.rows.length }
  }
  protected pick(_px: number, py: number) {
    const { top, rh } = this.geom()
    const i = Math.floor((py - top) / rh)
    return i >= 0 && i < this.rows.length ? i : null
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = alpha(1)
    const { w, h } = this
    const { left, right, top, x, rh } = this.geom()
    void left
    for (const v of [6, 8, 10, 12]) {
      ctx.fillStyle = B.ruleSoft
      ctx.fillRect(x(v) - 0.5, top - 6, 1, h - top + 2)
      say(ctx, `${v}`, x(v), top - 14, TICK, B.ink3, 'center')
    }
    say(ctx, 'years', x(12) + 16, top - 14, TICK, B.ink3)
    legend(
      ctx,
      [
        { kind: 'ring', color: B.lo, label: '2013' },
        { kind: 'dot', color: B.hi, label: '2025' },
      ],
      -4,
      14,
    )
    say(ctx, 'price, 2025', w, top - 14, TICK, B.ink3, 'right')
    this.rows.forEach((r, i) => {
      const cy = top + rh * (i + 0.5)
      const nl = r.name === 'The Netherlands'
      if (this.hot === i) {
        ctx.fillStyle = B.washHot
        ctx.fillRect(0, cy - rh / 2, w, rh)
      }
      rule(ctx, 0, w, cy + rh / 2, false)
      say(ctx, r.name, 0, cy + 5, nl || this.hot === i ? LABEL : FRANK(400, 15), B.ink)
      ctx.fillStyle = B.rule
      ctx.fillRect(x(r.y13), cy - 1, x(r.y25) - x(r.y13), 2)
      ringDot(ctx, x(r.y13), cy, 4, B.lo, true)
      ringDot(ctx, x(r.y25), cy, 5, B.hi)
      say(ctx, r.y25.toFixed(1), w - right + 22, cy + 5, nl ? FRANK(800, 16) : LABEL, nl ? B.hiText : B.ink)
      say(ctx, `€${Math.round(r.p25 / 1000)}k`, w, cy + 5, TICK, B.ink3, 'right')
    })
    if (this.hot !== null) {
      const r = this.rows[this.hot]
      tip(ctx, x(r.y25), top + rh * (this.hot + 0.5), r.name, [
        ['2013', `${r.y13.toFixed(1)} years · ${eur(r.p13)}`, B.loText],
        ['2025', `${r.y25.toFixed(1)} years · ${eur(r.p25)}`, B.hiText],
      ], w, h)
    }
  }
}

/** Every municipality as a stroke on one scale of years of income, a few of them named. */
export class MunicipalStrip extends Hoverable<number> {
  private scale = () => d3.scaleLinear([5, 18], [0, this.w])
  protected pick(px: number) {
    const x = this.scale()
    let best = -1
    let dist = 8
    MUNICIPALITIES.forEach(([, v], i) => {
      const d = Math.abs(x(v) - px)
      if (d < dist) [best, dist] = [i, d]
    })
    return best < 0 ? null : best
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = alpha(1)
    const { w, h } = this
    const x = this.scale()
    const base = h - 30
    rule(ctx, 0, w, base, true)
    for (let v = 6; v <= 16; v += 2) say(ctx, String(v), x(v), h - 6, TICK, B.ink3, 'center')
    say(ctx, 'years', w, h - 6, TICK, B.ink3, 'right')
    for (const [, v] of MUNICIPALITIES) {
      ctx.fillStyle = B.strip
      ctx.fillRect(x(v) - 0.6, base - 34, 1.2, 34)
    }
    const named: [string, number][] = [
      ['Urk', 0],
      ['Rotterdam', 0],
      ['Amsterdam', 0],
      ['Blaricum', 1],
    ]
    for (const [name, row] of named) {
      const m = MUNICIPALITIES.find((d) => d[0] === name)
      if (!m) continue
      const px = x(m[1])
      const red = name === 'Blaricum'
      const tall = 46 + row * 24
      ctx.fillStyle = red ? B.hi : B.ink
      ctx.fillRect(px - 1.2, base - tall, 2.4, tall)
      const align: CanvasTextAlign = red ? 'right' : name === 'Urk' ? 'left' : 'center'
      say(ctx, `${name} ${m[1].toFixed(1)}`, px + (align === 'right' ? 4 : align === 'left' ? -4 : 0), base - tall - 8, red ? FRANK(700, 14) : FRANK(400, 14), red ? B.hiText : B.ink, align)
    }
    if (this.hot !== null) {
      const [name, v, price] = MUNICIPALITIES[this.hot]
      ctx.fillStyle = B.ink
      ctx.fillRect(x(v) - 1.4, base - 40, 2.8, 40)
      tip(ctx, x(v), base - 60, name, [
        ['Years of income', v.toFixed(1), B.hiText],
        ['Average price', eur(price)],
      ], w, h)
    }
  }
}

