import { El } from '../page/elements'

/**
 * A film cut-out on a page: a video whose top half is colour and bottom half is alpha as grey
 * (scripts/video/jack-wall.py packs it). Each new video frame is joined into a transparent image
 * and drawn onto the page; the page is marked changed only when a frame arrives, so it costs 24
 * redraws a second, not 60.
 *
 * It plays `plays` times, dissolving from the last frame into the first between plays, then holds
 * its last frame. A click plays it through again, and so does coming back to its page. Off the
 * page it pauses. With reduced motion it holds the last frame until clicked.
 */

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
const DISSOLVE = 500 // ms, between one play and the next

type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }

/**
 * The alpha half's grey becomes alpha on the GPU, through an SVG colour matrix used as a canvas
 * filter: alpha = (g - 6) * 1.05, the same levels as the CPU path. Reading every frame back to
 * the CPU and joining the halves pixel by pixel took most of a frame for this film.
 */
const LUMA_ALPHA = 'film-luma-alpha'
function lumaAlphaFilter(): string {
  if (!document.getElementById(LUMA_ALPHA)) {
    const ns = 'http://www.w3.org/2000/svg'
    const svg = document.createElementNS(ns, 'svg')
    svg.setAttribute('width', '0')
    svg.setAttribute('height', '0')
    svg.setAttribute('aria-hidden', 'true')
    Object.assign(svg.style, { position: 'absolute', width: '0', height: '0' })
    const filter = document.createElementNS(ns, 'filter')
    filter.id = LUMA_ALPHA
    filter.setAttribute('color-interpolation-filters', 'sRGB')
    const m = document.createElementNS(ns, 'feColorMatrix')
    m.setAttribute('type', 'matrix')
    m.setAttribute('values', `0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 1.05 0 0 ${(-6 * 1.05) / 255}`)
    filter.appendChild(m)
    svg.appendChild(filter)
    document.body.appendChild(svg)
  }
  return `url(#${LUMA_ALPHA})`
}

export class FilmLoop extends El {
  private video: FrameVideo
  private work: CanvasRenderingContext2D
  private out: HTMLCanvasElement
  private outCtx: CanvasRenderingContext2D
  private image: ImageData | null = null
  /** the alpha half as alpha, for the GPU path */
  private mask: HTMLCanvasElement | null = null
  /** 'gpu' once the filter path is checked against the CPU path on a real frame; 'cpu' if it failed */
  private path: 'untested' | 'gpu' | 'cpu' = typeof CanvasRenderingContext2D !== 'undefined' && 'filter' in CanvasRenderingContext2D.prototype ? 'untested' : 'cpu'
  private composed = false
  /** the last frame of the play before, fading out over the next one's start */
  private ghost: HTMLCanvasElement
  private ghostAt = -1e9
  private fresh = false
  private ready = false
  private seen = -1e9
  private lastTime = -1
  private left = 0
  /** when the last play ended and the film came to rest (null while it plays or has yet to) */
  restedAt: number | null = null

  constructor(box: { x: number; y: number; w: number; h: number }, src: string, private plays = 2) {
    super(box)
    const v = document.createElement('video') as FrameVideo
    v.src = src
    v.muted = true
    v.playsInline = true
    v.preload = 'auto'
    v.setAttribute('aria-hidden', 'true')
    // some browsers only decode a video that is in the document
    Object.assign(v.style, { position: 'fixed', left: '0', top: '0', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none' })
    document.body.appendChild(v)
    this.video = v

    const work = document.createElement('canvas')
    this.work = work.getContext('2d', { willReadFrequently: true })!
    this.out = document.createElement('canvas')
    this.outCtx = this.out.getContext('2d')!
    this.ghost = document.createElement('canvas')

    v.addEventListener('loadeddata', () => {
      this.ready = true
      work.width = v.videoWidth
      work.height = v.videoHeight
      this.out.width = this.ghost.width = v.videoWidth
      this.out.height = this.ghost.height = v.videoHeight / 2
      // asked to play before it could: play now; otherwise show where it ends, Jack with his notes
      if (this.left > 0) this.again()
      else this.hold()
    })
    v.addEventListener('ended', () => {
      if (this.left > 0) this.again()
      else this.restedAt = performance.now()
    })
    // a film that never loads must not keep what waits on it hidden
    setTimeout(() => {
      if (!this.ready) this.restedAt ??= performance.now()
    }, 6000)
    v.addEventListener('seeked', () => {
      this.fresh = true
    })
    const onFrame = () => {
      this.fresh = true
      v.requestVideoFrameCallback?.(onFrame)
    }
    v.requestVideoFrameCallback?.(onFrame)

    // off its page, ambient isn't called: pause after a moment of that
    setInterval(() => {
      if (!v.paused && performance.now() - this.seen > 400) v.pause()
    }, 300)

    this.interaction = { cursor: 'pointer', click: () => this.start() }

    this.ambient = () => {
      const now = performance.now()
      // back on the page after being away: play it through again
      if (now - this.seen > 600 && !REDUCED) this.start()
      this.seen = now
      if (!this.ready) return false
      if (!v.requestVideoFrameCallback && v.currentTime !== this.lastTime) this.fresh = true
      const fading = now - this.ghostAt < DISSOLVE + 40
      if (!this.fresh) {
        if (fading) this.invalidate()
        return fading
      }
      this.fresh = false
      this.lastTime = v.currentTime
      this.compose()
      return true
    }
  }

  /** Plays it `plays` times from the start. */
  private start() {
    this.left = this.plays
    this.restedAt = REDUCED ? -1e9 : null
    if (!this.ready) return
    this.again()
  }

  /** One more play, from the start, the frame it ended on dissolving away. */
  private again() {
    this.left--
    const v = this.video
    if (this.composed) {
      const g = this.ghost.getContext('2d')!
      g.clearRect(0, 0, this.ghost.width, this.ghost.height)
      g.drawImage(this.out, 0, 0)
      this.ghostAt = performance.now()
    }
    v.currentTime = 0
    void v.play().catch(() => {})
  }

  /** Shows the last frame, still. */
  private hold() {
    this.restedAt ??= -1e9
    const v = this.video
    v.pause()
    v.currentTime = Math.max(0, v.duration - 0.02)
  }

  /** Joins the current frame's colour and alpha halves into the transparent image. */
  private compose() {
    const v = this.video
    const w = v.videoWidth
    const h = v.videoHeight / 2
    if (!w) return
    if (this.path !== 'cpu') {
      this.composeGpu(w, h)
      // the first frame: check the filter did what the CPU path does, or use the CPU path
      if (this.path === 'untested') this.path = this.agrees(w, h) ? 'gpu' : 'cpu'
      if (this.path === 'gpu') {
        this.composed = true
        this.invalidate()
        return
      }
    }
    this.composeCpu(w, h)
  }

  private composeGpu(w: number, h: number) {
    const v = this.video
    if (!this.mask) {
      this.mask = document.createElement('canvas')
      this.mask.width = w
      this.mask.height = h
    }
    const m = this.mask.getContext('2d')!
    m.globalCompositeOperation = 'copy'
    m.filter = lumaAlphaFilter()
    m.drawImage(v, 0, h, w, h, 0, 0, w, h)
    m.filter = 'none'
    const o = this.outCtx
    o.globalCompositeOperation = 'copy'
    o.drawImage(this.mask, 0, 0)
    o.globalCompositeOperation = 'source-in'
    o.drawImage(v, 0, 0, w, h, 0, 0, w, h)
    o.globalCompositeOperation = 'source-over'
  }

  /** Whether the GPU-joined frame matches the CPU join, on a sparse grid of points. */
  private agrees(w: number, h: number): boolean {
    try {
      this.work.drawImage(this.video, 0, 0)
      const src = this.work.getImageData(0, 0, w, h * 2).data
      const probe = document.createElement('canvas')
      probe.width = w
      probe.height = h
      const pc = probe.getContext('2d', { willReadFrequently: true })!
      pc.drawImage(this.out, 0, 0)
      const got = pc.getImageData(0, 0, w, h).data
      let bad = 0
      let n = 0
      for (let y = 4; y < h; y += Math.max(1, Math.floor(h / 24))) {
        for (let x = 4; x < w; x += Math.max(1, Math.floor(w / 24))) {
          const i = (y * w + x) * 4
          const want = Math.max(0, Math.min(255, (src[w * h * 4 + i + 1] - 6) * 1.05))
          n++
          if (Math.abs(got[i + 3] - want) > 12) bad++
        }
      }
      return bad <= n * 0.02
    } catch {
      return false
    }
  }

  private composeCpu(w: number, h: number) {
    const v = this.video
    this.work.drawImage(v, 0, 0)
    const src = this.work.getImageData(0, 0, w, h * 2).data
    this.image ??= this.outCtx.createImageData(w, h)
    const dst = this.image.data
    const n = w * h * 4
    for (let i = 0; i < n; i += 4) {
      dst[i] = src[i]
      dst[i + 1] = src[i + 1]
      dst[i + 2] = src[i + 2]
      // the alpha half, a touch of levels so compression's near-black and near-white settle
      const a = (src[n + i + 1] - 6) * 1.05
      dst[i + 3] = a < 0 ? 0 : a > 255 ? 255 : a
    }
    this.outCtx.putImageData(this.image, 0, 0)
    this.composed = true
    this.invalidate()
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    if (!this.composed) return
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.out, 0, 0, this.w, this.h)
    const k = (performance.now() - this.ghostAt) / DISSOLVE
    if (k < 1) {
      ctx.globalAlpha *= 1 - k * k * (3 - 2 * k)
      ctx.drawImage(this.ghost, 0, 0, this.w, this.h)
    }
  }
}
