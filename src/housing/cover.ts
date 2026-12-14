/**
 * The front cover's film: every map in the issue on one country (src/film/coverFilm.ts, rendered to
 * public/video/cover-film.mp4 by scripts/video/cover-film.mjs, its grain baked in), edge to edge
 * under the title.
 *
 * It plays once at each visit (a visit: the cover seen again after five seconds away) and rests on
 * its last frame, the density map (public/images/cover-film-still.jpg, grain and all). A press on
 * the cover plays it again.
 */
import { El, type Box } from '../page/elements'
import { BLUE, draftWord } from './chapters'
import { goToPage } from './nav'

type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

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

export class CoverFilm extends El {
  private film: FrameVideo
  private still: HTMLImageElement | null = null
  private playing = false
  private fresh = false
  private seen = -1e9
  /** the browser refused to play before the reader had touched the page: waiting for a gesture */
  private blocked = false

  constructor(box: Box, src: string, still: string) {
    super(box)
    this.film = video(src)
    const v = this.film
    v.addEventListener('ended', () => this.settle())
    v.addEventListener('seeked', () => (this.fresh = true))
    const onFrame = () => {
      this.fresh = true
      v.requestVideoFrameCallback?.(onFrame)
    }
    v.requestVideoFrameCallback?.(onFrame)
    const img = new Image()
    img.onload = () => {
      this.still = img
      this.invalidate()
    }
    img.src = still

    // a press on the cover plays it again from the top (a drag still turns the page)
    this.interaction = {
      cursor: 'pointer',
      click: () => {
        if (REDUCED) return
        this.seen = performance.now()
        this.play()
      },
    }

    let away: number | null = null
    this.ambient = () => {
      const now = performance.now()
      // a new visit: from the top
      if (now - this.seen > 5000 && !REDUCED) this.play()
      this.seen = now
      if (this.playing && v.paused && !v.ended && !this.blocked) this.start()
      // the cover turned away: stop decoding
      if (away !== null) clearTimeout(away)
      away = window.setTimeout(() => v.pause(), 2500)
      if (!v.requestVideoFrameCallback && !v.paused) this.fresh = true
      const changed = this.fresh
      this.fresh = false
      return changed
    }
  }

  private play() {
    this.playing = true
    this.film.currentTime = 0
    this.start()
    this.invalidate()
  }

  /**
   * Plays, or, where the browser refuses a film before the reader has touched the page (Safari in
   * Low Power Mode, browsers set to block autoplay), rests on the still and plays at the first
   * click, key or scroll while the cover is on view.
   */
  private start() {
    void this.film.play().catch((e: DOMException) => {
      if (e?.name !== 'NotAllowedError' || this.blocked) return
      this.blocked = true
      this.playing = false
      this.invalidate()
      const kinds = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const
      const go = () => {
        for (const k of kinds) window.removeEventListener(k, go, true)
        this.blocked = false
        // only if the cover is still on view (its ambient ran a moment ago)
        if (performance.now() - this.seen < 1000) this.play()
      }
      for (const k of kinds) window.addEventListener(k, go, { capture: true, passive: true })
    })
  }

  /** at the end: still, on the last frame */
  private settle() {
    this.playing = false
    this.film.pause()
    this.invalidate()
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const v = this.film
    // the film only once it is really playing: a refused or stalled start shows the still, not a frozen first frame
    const src: CanvasImageSource | null = this.playing && v.readyState >= 2 && (!v.paused || v.currentTime > 0.05) ? v : this.still
    if (!src) return
    // the grain is the film's own: drawn pixel for pixel where the page allows, never smoothed more
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(src, 0, 0, this.w, this.h)
  }
}

// --- the title ------------------------------------------------------------------------------------

/** A line of the title; `alt` sets it in the style's second voice (e.g. an italic). */
export interface TitleLine {
  text: string
  alt?: boolean
}
export interface TitleStyle {
  name: string
  family: string
  weight: number
  /** the second voice's weight and style, for lines marked `alt` */
  alt?: { weight: number; italic: boolean }
  lines: TitleLine[]
  /** tracking and line height, as fractions of the size */
  tracking: number
  lineHeight: number
  color?: string
}

/** The title, set as large as its box allows (the widest line or all lines' height), top left. */
export class CoverTitle extends El {
  constructor(box: Box, private style: TitleStyle) {
    super(box)
    // the magazine's stylesheet loads the face: draw again once it is here
    const s = style
    void Promise.all([document.fonts.load(this.font(100, false), 'Ag'), s.alt ? document.fonts.load(this.font(100, true), 'Ag') : null]).then(() => this.invalidate())
  }
  private font(size: number, alt: boolean) {
    const s = this.style
    const a = alt && s.alt ? s.alt : { weight: s.weight, italic: false }
    return `${a.italic ? 'italic ' : ''}${a.weight} ${size}px "${s.family}"`
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const s = this.style
    const c = ctx as CanvasRenderingContext2D & { letterSpacing: string }
    // measured at 100 px, then scaled to fit
    let widest = 0
    for (const l of s.lines) {
      ctx.font = this.font(100, !!l.alt)
      c.letterSpacing = `${s.tracking * 100}px`
      widest = Math.max(widest, ctx.measureText(l.text).width - s.tracking * 100)
    }
    ctx.font = this.font(100, !!s.lines[0].alt)
    const cap = ctx.measureText('H').actualBoundingBoxAscent / 100
    const height = (k: number) => cap * k + (s.lines.length - 1) * s.lineHeight * k
    const size = Math.min((this.w / widest) * 100, this.h / height(1))
    ctx.fillStyle = s.color ?? '#111214'
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    let y = cap * size
    for (const l of s.lines) {
      ctx.font = this.font(size, !!l.alt)
      c.letterSpacing = `${s.tracking * size}px`
      ctx.fillText(l.text, 0, y)
      y += s.lineHeight * size
    }
    c.letterSpacing = '0px'
  }
}

/** The title: tall condensed capitals, as the wave's numbers, a poster column down the North Sea. */
export const TITLE_STYLE: TitleStyle = {
  name: 'Six Caps',
  family: 'Six Caps',
  weight: 400,
  lines: [{ text: 'THE COUNTRY' }, { text: 'THAT RAN' }, { text: 'OUT OF' }, { text: 'ROOM' }],
  tracking: 0.01,
  lineHeight: 0.86,
}

// --- the chapters ---------------------------------------------------------------------------------


/** A chapter as its own pages label it: "chapter one" in Antonio, then the chapter's word in its face. */
interface ChapterEntry {
  num: string
  /** draws the chapter's word at (x, baseline) for a label of cap height `cap`; returns its width */
  word: (ctx: CanvasRenderingContext2D, x: number, baseline: number, cap: number) => number
  /** 0-based page the chapter's cover starts on */
  page: number
}

const word = (text: string, font: (cap: number) => string, color: string) => (ctx: CanvasRenderingContext2D, x: number, baseline: number, cap: number) => {
  ctx.font = font(cap)
  ctx.fillStyle = color
  ctx.fillText(text, x, baseline)
  return ctx.measureText(text).width
}

export const CHAPTERS: ChapterEntry[] = [
  {
    num: 'one',
    page: 1,
    word: (ctx, x, baseline, cap) => {
      // the drafted capitals of the chapter card, stroked in its cyanotype blue
      const w = draftWord(ctx, 'BACKGROUND', x, baseline, cap, 0.08, { 7: 0.16, 8: 0.16 })
      ctx.strokeStyle = BLUE
      ctx.lineWidth = Math.max(1.6, cap * 0.1)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.stroke()
      return w
    },
  },
  // Playfair's cap height is about 0.71 of its size, IM Fell italic's about 0.66
  { num: 'two', page: 11, word: word('Demand', (cap) => `700 ${(cap / 0.71).toFixed(1)}px "Playfair Display"`, '#A3201B') },
  { num: 'three', page: 21, word: word('A way out', (cap) => `italic 400 ${(cap / 0.62).toFixed(1)}px "IM Fell English"`, '#B98306') },
]

const LABEL = (size: number) => `600 ${size}px "Antonio"`
const MONO = (size: number) => `500 ${size}px "DM Mono"`

/** One chapter on the cover: a ruled line, the chapter as its pages set it, its page; a click turns there. */
export class ChapterLink extends El {
  constructor(box: Box, private entry: ChapterEntry, private last = false, private ink = '#111214') {
    super(box)
    void Promise.all([document.fonts.load(LABEL(30)), document.fonts.load('700 40px "Playfair Display"'), document.fonts.load('italic 400 40px "IM Fell English"'), document.fonts.load(MONO(13))]).then(() => this.invalidate())
    this.interaction = {
      cursor: 'pointer',
      hover: (on) => this.to({ on: on ? 1 : 0 }, 220, 0.9),
      click: () => goToPage(entry.page),
    }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const on = this.v('on')
    const mid = this.h / 2
    ctx.fillStyle = this.ink
    ctx.globalAlpha = 0.28
    ctx.fillRect(0, 0, this.w, 1)
    if (this.last) ctx.fillRect(0, this.h - 1, this.w, 1)
    ctx.globalAlpha = 1
    const size = 27
    const baseline = mid + size * 0.36
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    ctx.font = LABEL(size)
    const cap = ctx.measureText('H').actualBoundingBoxAscent
    const x = on * 8
    ctx.fillStyle = this.ink
    ctx.fillText(`chapter ${this.entry.num}`, x, baseline)
    const lw = ctx.measureText(`chapter ${this.entry.num} `).width
    this.entry.word(ctx, x + lw + 4, baseline, cap)
    // the page it starts on, and an arrow on hover
    ctx.textAlign = 'right'
    ctx.font = MONO(13)
    ctx.fillStyle = this.ink
    ctx.globalAlpha = 0.6 * (1 - on)
    ctx.fillText(`p. ${this.entry.page + 1}`, this.w, baseline - 2)
    ctx.globalAlpha = on
    ctx.font = LABEL(size)
    ctx.fillText('→', this.w - (1 - on) * 10, baseline)
    ctx.globalAlpha = 1
  }
}
