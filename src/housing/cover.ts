/**
 * The front cover's film: every map in the issue on one country (src/film/coverFilm.ts, rendered to
 * public/video/cover-film.mp4 by scripts/video/cover-film.mjs), edge to edge under the title.
 *
 * It plays once at each visit (a visit: the cover seen again after five seconds away) and rests on
 * its last frame, the density map. The grain is the issue's film plate, laid over the whole page,
 * title too, by the paper's shader where it can (see grainVideo), else drawn here; it runs with the
 * film and stands still with it.
 */
import { alpha, El, type Box } from '../page/elements'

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
  private grain: FrameVideo
  private still: HTMLImageElement | null = null
  private playing = false
  private fresh = false
  private seen = -1e9
  /** Whether the paper's shader lays the grain on (then it isn't drawn here). */
  grainInPaper: () => boolean = () => false
  /** the grain, for the paper to lay over the page */
  get grainVideo(): HTMLVideoElement {
    return this.grain
  }

  constructor(box: Box, src: string, grain: string, still: string) {
    super(box)
    this.film = video(src)
    this.grain = video(grain)
    this.grain.loop = true
    const v = this.film
    v.addEventListener('ended', () => this.settle())
    v.addEventListener('seeked', () => (this.fresh = true))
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

    let away: number | null = null
    this.ambient = () => {
      const now = performance.now()
      // a new visit: from the top
      if (now - this.seen > 5000 && !REDUCED) this.play()
      this.seen = now
      if (this.playing && v.paused && !v.ended) {
        void v.play().catch(() => {})
        void this.grain.play().catch(() => {})
      }
      // the cover turned away: stop decoding
      if (away !== null) clearTimeout(away)
      away = window.setTimeout(() => {
        v.pause()
        this.grain.pause()
      }, 2500)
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
    void this.grain.play().catch(() => {})
    this.invalidate()
  }

  /** at the end: still, on the last frame */
  private settle() {
    this.playing = false
    this.film.pause()
    this.grain.pause()
    this.invalidate()
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const v = this.film
    const src: CanvasImageSource | null = this.playing && v.readyState >= 2 ? v : this.still
    if (src) {
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(src, 0, 0, this.w, this.h)
    }
    if (!this.grainInPaper() && this.grain.readyState >= 2 && !REDUCED) {
      ctx.globalCompositeOperation = 'overlay'
      ctx.globalAlpha = alpha(0.7)
      ctx.drawImage(this.grain, 0, 0, this.w, this.h)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = alpha(1)
    }
  }
}
