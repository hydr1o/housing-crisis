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
      if (this.playing && v.paused && !v.ended) void v.play().catch(() => {})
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
    void this.film.play().catch(() => {})
    this.invalidate()
  }

  /** at the end: still, on the last frame */
  private settle() {
    this.playing = false
    this.film.pause()
    this.invalidate()
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const v = this.film
    const src: CanvasImageSource | null = this.playing && v.readyState >= 2 ? v : this.still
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
