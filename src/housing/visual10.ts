import { El, type Box } from '../page/elements'

/**
 * Visual 10, forecasts (pages 23–24): chapter three's first visual. The roof shot from Vivarium runs full-bleed
 * along the foot of the left page: a man climbs a slate roof and the camera rises over its ridge
 * onto the street of identical houses beyond. The rest of the page is the film's own sky, without
 * its clouds: teal-blue at the left to peach-pink at the right, read from the film frame by frame,
 * and laid over the film's top edge, fading out above the far horizon, so the two are one sky. "chapter three A way out" and "The Future" stand in
 * that street, behind the roof, so the rising camera uncovers them from behind the ridge.
 *
 * Nothing is cut out of the film. The page draws the frame, then the type clipped to the part of
 * the frame above the ridge, so the roof covers it. scripts/video/roof-film.py tracks the ridge
 * (a parabola per frame) and the street's drift (the type rides with the houses as the camera
 * rises) into public/video/roof-film.json.
 *
 * At each visit the film fades up from the paper and plays, then holds its last frame, the type in
 * full. The first time it plays whole; once it has played through, later visits play only its
 * last seconds, where he has stopped climbing and the camera alone rises over the ridge, the type
 * rising from behind the roof as it does. Until it ends, the
 * rest of the spread stays hidden, so the eye stays on the film (`filmReveal`, `gate`). A click
 * while it plays cross-fades to the last frame; a click after it plays the short version again.
 * Off the page it pauses. With reduced motion it holds the last frame (the poster), all shown.
 */

const SRC = import.meta.env.BASE_URL + 'video/roof-film.mp4'
const POSTER = import.meta.env.BASE_URL + 'images/roof-film-poster.jpg'
const TRACK = import.meta.env.BASE_URL + 'video/roof-film.json'

/** The film's frame, in px. */
export const FILM = { w: 1280, h: 536 }
/** The tracked line runs along the ridge cap's lower edge: the cap itself is this many px above it. */
const CAP = 4
/** The longest blend of the page's sky over the film's top edge, in film px; it stops above the horizon. */
const BLEND = 34
/** How long the film takes to fade up from the paper at a visit. */
const FADE_IN = 900
/** A click while it plays cross-fades to the last frame over this long. */
const XFADE = 650
/**
 * The short version: the last seconds, at the film's own speed, from when he has stopped climbing
 * and only the camera rises. By then the title is half over the ridge, so in this version the type
 * starts SINK film px lower, hidden behind the roof, and rises into its place by SINK_END.
 */
const SHORT_FROM = 16
/**
 * The first visit's version: the climb's last stretch to the end, about 8.7 s at the film's own
 * speed (the whole 19.7 s was too long a wait).
 */
const FULL_FROM = 11
const SINK = 84
/** the type stays hidden this long into the short version, then rises until SINK_END */
const SINK_HOLD = 0.5
const SINK_END = 19.4
/** Whether the whole film has played through since the page loaded: a reload plays it whole again. */
let played = false
/** How long the rest of the spread takes to fade in after the film, and to fade out at a replay. */
const REVEAL = 800
const HIDE = 450

const WHITE = '#FAF6EC'
const GOLD = '#CB9006'

/**
 * The type, in film px, where it stands in the last frame (the street's drift moves it from there).
 * It starts right of where the man looks over the ridge at the end, so he stays in front of it.
 */
const TYPE = {
  x: 449,
  /** "chapter three", then "A way out" in the chapter's gold IM Fell English Italic */
  label: { size: 19, baseline: 261 },
  /** "The Future" in Playfair Display 700 (chosen by the user) */
  title: { text: 'The Future', size: 111, baseline: 358 },
}
const LABEL_FONT = (s: number) => `600 ${s}px "Antonio"`
const CHAPTER_FONT = (s: number) => `italic 400 ${s * 1.08}px "IM Fell English"`
const TITLE_FONT = (s: number) => `700 ${s}px "Playfair Display"`

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

type RGB = [number, number, number]
type Track = { fps: number; width: number; height: number; frames: number; ridge: [number, number, number][]; street: number[]; topCrop: number; sky: RGB[][]; horizon: number[] }
type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number }

/** The film's height on a page `w` wide, its dark top rows cropped. */
export const filmHeight = (w: number, crop = 3) => ((FILM.h - crop) * w) / FILM.w

/** When the film has ended (or been skipped): the rest of the spread fades in from then. */
export const filmReveal = {
  at: REDUCED ? -1e9 : (null as number | null),
  /** a replay on view: the spread fades out from this moment (and from the level it was at) */
  hideAt: null as number | null,
  hideFrom: 0,
  level(now = performance.now()): number {
    const ease = (t: number) => t * t * (3 - 2 * t)
    if (this.at != null) return ease(Math.min(1, Math.max(0, (now - this.at) / REVEAL)))
    if (this.hideAt != null) return this.hideFrom * (1 - ease(Math.min(1, Math.max(0, (now - this.hideAt) / HIDE))))
    return 0
  },
  /** hides the spread: smoothly when it is on view, at once when it is out of sight */
  hide(smooth: boolean) {
    const now = performance.now()
    this.hideFrom = smooth ? this.level(now) : 0
    this.hideAt = smooth ? now : null
    this.at = null
  },
}

/**
 * Shows elements only as far as `level` says (0 hidden, 1 shown), easing in from a few units
 * lower; hidden ones take no pointer. Like a stage's bind, for any level.
 */
export function gate(els: El[], level: () => number, drift = 8) {
  for (const el of els) {
    const o0 = level()
    el.set({ opacity: o0, ty: (1 - o0) * drift })
    const own = el.ambient
    el.ambient = (t) => {
      const busy = own?.(t) ?? false
      const o = level()
      if (el.v('opacity') === o) return busy
      el.set({ opacity: o, ty: (1 - o) * drift })
      return true
    }
    const hit = el.hit.bind(el)
    el.hit = (x, y) => level() > 0.6 && hit(x, y)
  }
}

/**
 * The page: the film's sky, and the film with the chapter's title behind its ridge along the box's
 * foot, full width.
 */
export class RoofFilm extends El {
  /** the blend band, drawn at film resolution */
  private band = document.createElement('canvas')
  private video: FrameVideo | null = null
  private poster: HTMLImageElement | null = null
  private track: Track | null = null
  private ready = false
  private frame = 0
  private drawn = -1
  private away = 0
  /** whether the page is on a visit (the first ambient call of one starts the film) */
  private onVisit = false
  /** when the film last started fading up from the paper */
  private visit = -1e9
  private state: 'playing' | 'skipping' | 'done' = REDUCED ? 'done' : 'playing'
  private mode: 'full' | 'short' = 'full'
  private skipAt = -1e9
  /** the frame a skip cross-fades from (the paused video still shows it) */
  private skipFrom = 0

  constructor(
    box: Box,
    private clock: { at(time: number): number },
  ) {
    super(box)
    // the film element from the start (its header only), so the reader's first press can free it
    this.load()
    void fetch(TRACK)
      .then((r) => r.json())
      .then((t: Track) => {
        this.track = t
        this.invalidate()
      })
    const img = new Image()
    img.onload = () => {
      this.poster = img
      this.invalidate()
    }
    img.src = POSTER
    void Promise.all([
      document.fonts.load(LABEL_FONT(40), 'chapter three'),
      document.fonts.load(CHAPTER_FONT(40), 'A way out'),
      document.fonts.load(TITLE_FONT(100), TYPE.title.text),
    ]).then(() => this.invalidate())
    this.interaction = { cursor: 'pointer', click: () => (this.state === 'playing' ? this.skip() : this.replay()) }
    this.ambient = (time) => {
      // out of sight (the turn away is over): hide the rest of the spread, ready for the next visit
      if (!Number.isFinite(this.clock.at(time))) {
        this.leave()
        return true
      }
      this.tick()
      // the page's clock is in seconds; the film's moments are in performance.now() ms
      const now = performance.now()
      const moving = now - this.visit < FADE_IN + 50 || this.state === 'skipping'
      if (this.state === 'skipping' && now - this.skipAt > XFADE) this.state = 'done'
      if (this.frame === this.drawn && !moving && !this.wasMoving) return false
      this.wasMoving = moving
      this.drawn = this.frame
      return true
    }
  }
  private wasMoving = false

  /** Made with the page, loading only its header, so a press can free it (unlockFilms.ts); in full once the spread is on view. */
  private load(): FrameVideo {
    if (this.video) {
      this.video.preload = 'auto'
      return this.video
    }
    const v = document.createElement('video') as FrameVideo
    v.src = SRC
    v.muted = true
    v.playsInline = true
    v.preload = 'metadata'
    v.setAttribute('aria-hidden', 'true')
    // some browsers only decode a video that is in the document
    Object.assign(v.style, { position: 'fixed', left: '0', top: '0', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none' })
    document.body.appendChild(v)
    const fps = () => this.track?.fps ?? 25
    v.addEventListener('loadeddata', () => {
      this.ready = true
      this.frame = Math.round(v.currentTime * fps())
    })
    v.addEventListener('seeked', () => (this.frame = Math.round(v.currentTime * fps())))
    v.addEventListener('ended', () => this.ended())
    const onFrame = (_: number, meta: { mediaTime: number }) => {
      this.frame = Math.round(meta.mediaTime * fps())
      v.requestVideoFrameCallback?.(onFrame)
    }
    v.requestVideoFrameCallback?.(onFrame)
    this.video = v
    return v
  }

  private last() {
    return (this.track?.frames ?? 1) - 1
  }

  /** A new visit: the film fades up and plays, the longer version the first time. */
  private arrive() {
    if (REDUCED) return
    filmReveal.hide(false)
    this.start(played ? 'short' : 'full')
  }

  /** A click once it has played: the spread fades out, the short version plays, then it comes back. */
  private replay() {
    filmReveal.hide(true)
    this.start('short')
    // the film is already on view: no fade up from the paper
    this.visit = performance.now() - FADE_IN
  }

  /** Out of sight: everything but the film hidden, the film paused, until the next visit. */
  private leave() {
    if (!this.onVisit) return
    this.onVisit = false
    this.video?.pause()
    if (!REDUCED) {
      filmReveal.hide(false)
      this.visit = Infinity
    }
  }

  /** Plays from the start of the version, fading up from the paper. */
  private start(mode: 'full' | 'short') {
    const v = this.load()
    if (REDUCED) return
    this.visit = performance.now()
    this.mode = mode
    this.state = 'playing'
    const from = mode === 'full' ? FULL_FROM : SHORT_FROM
    const go = () => {
      v.currentTime = from
      v.playbackRate = 1
      void v.play().catch(() => {})
    }
    if (v.readyState >= 1) go()
    else v.addEventListener('loadedmetadata', go, { once: true })
  }

  /** A click while it plays: hold where it is and cross-fade to the last frame. */
  private skip() {
    const v = this.load()
    v.pause()
    this.skipFrom = this.frame
    this.skipAt = performance.now()
    this.state = 'skipping'
    filmReveal.at ??= this.skipAt
  }

  private ended() {
    this.frame = this.last()
    if (this.state === 'playing') {
      this.state = 'done'
      if (this.mode === 'full') played = true
    }
    filmReveal.at ??= performance.now()
  }

  /** Called while the page is in view: a new visit starts the film again; it pauses once away. */
  private tick() {
    const v = this.load()
    if (!this.onVisit) {
      this.onVisit = true
      this.arrive()
    }
    if (this.state === 'playing') {
      if (!REDUCED && v.paused && !v.ended) void v.play().catch(() => {})
    }
    if (!v.requestVideoFrameCallback && !v.paused) this.frame = Math.round(v.currentTime * (this.track?.fps ?? 25))
    clearTimeout(this.away)
    this.away = window.setTimeout(() => v.pause(), 800)
  }

  /** The sky's colours across the width at frame f, as a gradient from x0 to x1. */
  private skyGradient(ctx: CanvasRenderingContext2D, f: number, x1: number) {
    const stops = this.track!.sky[f]
    const g = ctx.createLinearGradient(0, 0, x1, 0)
    stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), `rgb(${c[0]}, ${c[1]}, ${c[2]})`))
    return g
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const v = this.video
    const t = this.track
    if (!t) return
    const live = !REDUCED && this.ready && v && v.readyState >= 2
    const fade = REDUCED ? 1 : Math.max(0, Math.min(1, (performance.now() - this.visit) / FADE_IN))
    ctx.save()
    ctx.globalAlpha *= fade * fade * (3 - 2 * fade)
    if (this.state === 'skipping' && live && this.poster) {
      // the held frame, and the last frame fading in over it
      this.compose(ctx, v, Math.min(this.skipFrom, t.frames - 1), this.sink(this.skipFrom))
      const k = Math.min(1, (performance.now() - this.skipAt) / XFADE)
      ctx.globalAlpha *= k * k * (3 - 2 * k)
      this.compose(ctx, this.poster, t.frames - 1)
    } else if (this.state === 'done' && this.poster && !(live && v.ended)) {
      // after a skip the video still holds the frame it stopped at: the last frame is the poster
      this.compose(ctx, this.poster, t.frames - 1)
    } else {
      const src: CanvasImageSource | null = live ? v : this.poster
      const f = live && this.state !== 'done' ? Math.max(0, Math.min(this.frame, t.frames - 1)) : t.frames - 1
      if (src) this.compose(ctx, src, f, this.state === 'playing' ? this.sink(f) : 0)
    }
    ctx.restore()
  }

  /** How far below its place the type stands at frame f: in the short version it rises from behind the roof. */
  private sink(f: number) {
    if (this.mode !== 'short') return 0
    const time = f / (this.track?.fps ?? 25)
    const p = Math.min(1, Math.max(0, (time - SHORT_FROM - SINK_HOLD) / (SINK_END - SHORT_FROM - SINK_HOLD)))
    return SINK * (1 - p * p * (3 - 2 * p))
  }

  /** The sky, the film frame from `src` and the type behind the ridge (`sink` px lower), at frame f. */
  private compose(ctx: CanvasRenderingContext2D, src: CanvasImageSource, f: number, sink = 0) {
    const t = this.track!
    const k = this.w / FILM.w
    const crop = t.topCrop
    const top = this.h - filmHeight(this.w, crop)
    /** a film row's y on the page */
    const rowY = (y: number) => top + (y - crop) * k
    ctx.save()
    ctx.imageSmoothingQuality = 'high'

    // the sky over the page, a hair into the film so no seam shows
    ctx.fillStyle = this.skyGradient(ctx, f, this.w)
    ctx.fillRect(0, 0, this.w, top + 1)
    ctx.drawImage(src, 0, crop, FILM.w, FILM.h - crop, 0, top, this.w, this.h - top)

    // the same sky laid over the film's top edge, fading out above the far horizon
    const blend = Math.max(4, Math.min(BLEND, t.horizon[f] - crop - 6))
    const b = this.band
    if (b.width !== FILM.w) b.width = FILM.w
    b.height = Math.ceil(blend)
    const bx = b.getContext('2d')!
    bx.globalCompositeOperation = 'source-over'
    bx.fillStyle = this.skyGradient(bx, f, FILM.w)
    bx.fillRect(0, 0, FILM.w, b.height)
    bx.globalCompositeOperation = 'destination-in'
    const fall = bx.createLinearGradient(0, 0, 0, blend)
    for (let i = 0; i <= 8; i++) {
      const s = i / 8
      fall.addColorStop(s, `rgba(0, 0, 0, ${1 - s * s * (3 - 2 * s)})`)
    }
    bx.fillStyle = fall
    bx.fillRect(0, 0, FILM.w, b.height)
    ctx.drawImage(b, 0, 0, FILM.w, b.height, 0, top, this.w, b.height * k)

    // the street above the ridge: the type is drawn only there, so the roof stays in front of it
    const [a, bq, c] = t.ridge[f]
    ctx.beginPath()
    ctx.moveTo(0, top)
    ctx.lineTo(this.w, top)
    for (let x = FILM.w; x >= 0; x -= 16) {
      const u = x / FILM.w
      ctx.lineTo(x * k, rowY(a * u * u + bq * u + c - CAP))
    }
    ctx.closePath()
    ctx.clip()
    ctx.translate(0, rowY(0))
    ctx.scale(k, k)
    ctx.translate(TYPE.x, t.street[f] + sink)
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    ctx.fillStyle = WHITE
    ctx.font = LABEL_FONT(TYPE.label.size)
    ctx.fillText('chapter three', 0, TYPE.label.baseline)
    const w = ctx.measureText('chapter three ').width
    ctx.fillStyle = GOLD
    ctx.font = CHAPTER_FONT(TYPE.label.size)
    ctx.fillText('A way out', w + 3, TYPE.label.baseline)
    ctx.fillStyle = WHITE
    ctx.font = TITLE_FONT(TYPE.title.size)
    ctx.fillText(TYPE.title.text, -TYPE.title.size * 0.03, TYPE.title.baseline)
    ctx.restore()
  }
}
