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
