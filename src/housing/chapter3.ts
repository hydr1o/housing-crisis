import { El } from '../page/elements'
import { INK, PAGE_H, PAGE_W } from '../page/PageCanvas'

/**
 * Chapter 3's opening, A way out: Bruegel's Tower of Babel (Vienna, 1563), as film.
 *
 * A 2.4:1 strip across the fold shows details of the painting on 16mm: the masons, Nimrod and his
 * court, the town, the harbour, the cranes, the red upper tiers and the summit in its cloud, each a
 * slow pan dissolving into the next, on a loop (scripts/video/babel-film.py renders it). "chapter
 * three" stands above the strip, and "A way out" below it in IM Fell English Italic, deep gold.
 *
 * The tower is there before the page is: a still of the film's first shot
 * (public/images/babel-first-shot.jpg) stands in until the film has that frame, and the film plays on
 * from it while the spread is in view, pausing when it isn't. With reduced motion it holds the still.
 *
 * The spread is one 2 × 1 picture (spread units, 2 · PAGE_W wide); each page draws the part of it
 * on its own side, as in chapters.ts.
 */

const SPINE = PAGE_W
const SRC = import.meta.env.BASE_URL + 'video/babel-film.mp4'
/** the film's own frame at FIRST_SHOT, so the film carries on from it without a jump */
const POSTER = import.meta.env.BASE_URL + 'images/babel-first-shot.jpg'

/** The strip, in spread units: 2.4:1, centred on the fold. */
const STRIP = { w: 2400, h: 1000, y: 196 }
const STRIP_X = SPINE - STRIP.w / 2

/** "chapter three", above the strip: its baseline the same 42 above as chapter two's. */
const LABEL = { text: 'chapter three', font: '600 50px "Antonio"', color: INK, baseline: STRIP.y - 42 }
/** "A way out", below the strip, in deep gold and the issue's film face, IM Fell English
 * Italic (both locked by the user). It is sized to `cap`, chapter two's cap height, and its caps start
 * `gap` under the strip. */
const TITLE = { text: 'A way out', face: 'italic 400 %spx "IM Fell English"', color: '#CB9006', cap: 98, gap: 70 }

/** The title's font and baseline, sized by the face's own cap height once it's loaded. */
let titleCache: { font: string; baseline: number } | null = null
function titleFont(): { font: string; baseline: number } {
  if (titleCache) return titleCache
  const ctx = document.createElement('canvas').getContext('2d')!
  ctx.font = TITLE.face.replace('%s', '100')
  const capAt100 = ctx.measureText('H').actualBoundingBoxAscent || 66
  const t = { font: TITLE.face.replace('%s', ((100 * TITLE.cap) / capAt100).toFixed(1)), baseline: STRIP.y + STRIP.h + TITLE.gap + TITLE.cap }
  // kept once the face is in, so it is measured once and not at every redraw
  if (document.fonts.check(TITLE.face.replace('%s', '100'), TITLE.text)) titleCache = t
  return t
}

/** The painting's credit: one line of Newsreader in ink, the painting's title in italic, hung from
 * the strip's bottom edge (its caps `gap` under it) and flush with its right edge. */
const CREDIT = {
  runs: [
    { text: 'Pieter Bruegel the Elder, ', italic: false },
    { text: 'The Tower of Babel', italic: true },
    { text: ', 1563', italic: false },
  ],
  font: (italic: boolean) => `${italic ? 'italic ' : ''}400 25px "Newsreader"`,
  color: INK,
  gap: 18,
}

/** Seconds into the film where its first shot stands clear of the dissolve from the last. */
const FIRST_SHOT = 1.5

const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

type FrameVideo = HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }

/**
 * The one film both pages draw from. It loads only its metadata until the spread is first shown.
 * `frame` counts the frames it has shown, so each page can tell when it has a new one to draw.
 */
const film = {
  video: null as FrameVideo | null,
  poster: null as HTMLImageElement | null,
  ready: false,
  frame: 0,
  /** when the current visit began (performance.now()); null while the spread is out of sight */
  visit: null as number | null,
  away: 0,
}

function video(): FrameVideo {
  if (film.video) return film.video
  const v = document.createElement('video') as FrameVideo
  v.src = SRC
  v.muted = true
  v.loop = true
  v.playsInline = true
  v.preload = 'metadata'
  v.setAttribute('aria-hidden', 'true')
  // some browsers only decode a video that is in the document
  Object.assign(v.style, { position: 'fixed', left: '0', top: '0', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none' })
  document.body.appendChild(v)
  v.addEventListener('loadeddata', () => {
    film.ready = true
    film.frame++
  })
  v.addEventListener('seeked', () => film.frame++)
  const onFrame = () => {
    film.frame++
    v.requestVideoFrameCallback?.(onFrame)
  }
  v.requestVideoFrameCallback?.(onFrame)
  film.video = v
  return v
}

// the still loads with the page, so the tower is there on the first turn in
{
  const img = new Image()
  img.onload = () => {
    film.poster = img
    film.frame++
  }
  img.src = POSTER
}
// the film element from the start (its header only), so the reader's first press can free it (unlockFilms.ts)
video()

/** Seeks the film to its first clear shot: the whole tower, every visit starts there. */
function toFirstShot(v: FrameVideo) {
  if (REDUCED) return
  if (v.readyState >= 1) v.currentTime = FIRST_SHOT
  else v.addEventListener('loadedmetadata', () => (v.currentTime = FIRST_SHOT), { once: true })
}

/**
 * Called by either page while the spread is in view: the first call of a visit starts it, from
 * the tower; every call keeps the film running.
 */
function tick() {
  const v = video()
  if (film.visit === null) {
    film.visit = performance.now()
    v.preload = 'auto'
    toFirstShot(v)
  }
  if (!REDUCED && v.paused) void v.play().catch(() => {})
  if (!v.requestVideoFrameCallback && !v.paused) film.frame++
  // off the spread, ambient isn't called: pause a moment after that
  clearTimeout(film.away)
  film.away = window.setTimeout(() => v.pause(), 800)
}

/** Out of sight (the turn away is over): back to the still, the film waiting at the tower. */
function leave() {
  if (film.visit === null) return
  film.visit = null
  const v = video()
  v.pause()
  toFirstShot(v)
}

/** The part of the strip on one page, in that page's units. */
function stripOn(side: 0 | 1) {
  const x0 = Math.max(STRIP_X, side * PAGE_W)
  const x1 = Math.min(STRIP_X + STRIP.w, (side + 1) * PAGE_W)
  return { x: x0 - side * PAGE_W, y: STRIP.y, w: x1 - x0, h: STRIP.h }
}

/** One page's part of the strip. */
class StripHalf extends El {
  private drawn = -1

  constructor(
    private side: 0 | 1,
    clock: { at(time: number): number },
  ) {
    super(stripOn(side))
    this.ambient = (now) => {
      // the page's clock is "not yet" while it rewinds out of sight: back to the still for next time
      if (!Number.isFinite(clock.at(now))) {
        leave()
        this.drawn = -1
        return true
      }
      tick()
      if (film.frame === this.drawn) return false
      this.drawn = film.frame
      return true
    }
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const v = film.video
    // the film once it is at its frames (not while it seeks back to the tower); the still till then
    const live = !REDUCED && film.visit !== null && film.ready && v && v.readyState >= 2 && !v.seeking
    const src: CanvasImageSource | null = live ? v : film.poster
    if (!src) return
    const sw = live ? v.videoWidth : film.poster!.naturalWidth
    const sh = live ? v.videoHeight : film.poster!.naturalHeight
    // this page's share of the source frame
    const from = (this.x + this.side * PAGE_W - STRIP_X) / STRIP.w
    ctx.save()
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(src, from * sw, 0, (this.w / STRIP.w) * sw, sh, 0, 0, this.w, this.h)
    ctx.restore()
  }
}

/**
 * "chapter three" and "A way out", centred on the fold; each page draws its side of them, in two
 * bands, above the strip and below it, so a frame of the film never has to redraw them.
 */
const BANDS = { top: { y: 0, h: STRIP.y }, bottom: { y: STRIP.y + STRIP.h, h: PAGE_H - STRIP.y - STRIP.h } }
class Words extends El {
  constructor(private side: 0 | 1, band: keyof typeof BANDS) {
    super({ x: 0, ...BANDS[band], w: PAGE_W })
  }

  refresh() {
    this.invalidate()
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.save()
    // in page units from here, clipped to this band
    ctx.translate(0, -this.y)
    ctx.beginPath()
    ctx.rect(0, this.y, PAGE_W, this.h)
    ctx.clip()
    ctx.translate(-this.side * PAGE_W, 0)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = LABEL.color
    ctx.font = LABEL.font
    ctx.fillText(LABEL.text, SPINE, LABEL.baseline)
    const t = titleFont()
    ctx.fillStyle = TITLE.color
    ctx.font = t.font
    ctx.fillText(TITLE.text, SPINE, t.baseline)
    // the credit, set right to left from the strip's edge, hung from its bottom
    ctx.textAlign = 'left'
    ctx.fillStyle = CREDIT.color
    ctx.font = CREDIT.font(false)
    const creditBaseline = STRIP.y + STRIP.h + CREDIT.gap + ctx.measureText('P').actualBoundingBoxAscent
    const widths = CREDIT.runs.map((r) => {
      ctx.font = CREDIT.font(r.italic)
      return ctx.measureText(r.text).width
    })
    let x = STRIP_X + STRIP.w - widths.reduce((a, b) => a + b, 0)
    CREDIT.runs.forEach((r, j) => {
      ctx.font = CREDIT.font(r.italic)
      ctx.fillText(r.text, x, creditBaseline)
      x += widths[j]
    })
    ctx.restore()
  }
}

/** The two halves of chapter 3's opening, for the left and the right page. */
export function chapterThree(clocks: [{ at(time: number): number }, { at(time: number): number }]): [El[], El[]] {
  const words = [new Words(0, 'top'), new Words(0, 'bottom'), new Words(1, 'top'), new Words(1, 'bottom')]
  void Promise.all([
    document.fonts.load(LABEL.font, LABEL.text),
    document.fonts.load(TITLE.face.replace('%s', '100'), TITLE.text),
    document.fonts.load(CREDIT.font(false)),
    document.fonts.load(CREDIT.font(true)),
  ]).then(() => words.forEach((w) => w.refresh()))
  return [
    [new StripHalf(0, clocks[0]), words[0], words[1]],
    [new StripHalf(1, clocks[1]), words[2], words[3]],
  ]
}
