import { El } from '../page/elements'
import { INK, PAGE_H, PAGE_W } from '../page/PageCanvas'
import ALTERNATES from './chapter2-alternates.json'
import PLACEMENT from './chapter2-layout.json'

/**
 * Chapter 2's opening, Demand: one keyhole and a great many keys.
 *
 * Photographed keys, old and new, spread evenly over the issue's white paper with one generous gap
 * around each, some upright and some lying across, every bit turned toward the brass escutcheon on
 * the spine. "chapter two" stands above the escutcheon and "Demand" is set across it, in red. No key
 * crosses the fold.
 *
 * When the spread opens, "Demand" cuts in and the keys jump through five other arrangements, a
 * hard cut every 0.5 to 0.7 s, like a lock being tried, before they settle into their own.
 *
 * The spread is drawn as one 2 × 1 picture (spread units, 2 · PAGE_W wide); each page draws the
 * whole picture shifted by its own side, as in chapters.ts. Cut-outs: scripts/images/keys.py;
 * placement: scripts/layout/chapter2-keys.py.
 */

const SPREAD_W = 2 * PAGE_W
const SPINE = PAGE_W

const CHAPTER_FONT = (size: number) => `600 ${size}px "Antonio"`

// --- the keyhole ---------------------------------------------------------------------------------

/** The keyhole: the escutcheon's height, and its opening as shares of the cut-out (measured). */
const KEYHOLE = { h: 460, void: { x0: 0.359, y0: 0.367, x1: 0.644, y1: 0.698 } }
/** The escutcheon's top. Fixed: the keys were placed around it (scripts/layout/chapter2-keys.py). */
const KEYHOLE_TOP = 545

/** "chapter two", just above the escutcheon. */
const LABEL_SIZE = 50
const LABEL_BASELINE = KEYHOLE_TOP - 42

/** "Demand", set over the escutcheon and centred on it by the letters' own height, in the red of
 * the film's chapter cards. Drawn after the keyhole, so it lies on the metal. */
const TITLE = { text: 'Demand', font: '700 138px "Playfair Display"', color: '#A3201B' }

/** The height of the opening's centre: the line the middle groups are centred on. */
const VOID_Y = KEYHOLE_TOP + KEYHOLE.h * ((KEYHOLE.void.y0 + KEYHOLE.void.y1) / 2)

/** For the mock's grid overlay. */
export const GUIDES = { SPREAD_W, SPINE, PAGE_H, VOID_Y }

// --- placement -----------------------------------------------------------------------------------
//
// Where each key lies comes from scripts/layout/chapter2-keys.py, which spreads them evenly over
// the paper with one generous gap between neighbours and to the edges, some upright and some lying
// across, and turns every bit toward the lock. To add a key: cut it out (scripts/images/keys.py),
// add it to that script's list, and run it again.

type Bit = 'down' | 'up' | 'right' | 'left'
type Turn = 0 | 90 | 180 | -90
/** Upright cut-outs have the bow up; canvas turns are clockwise. */
const TURN: Record<Bit, Turn> = { down: 0, up: 180, right: -90, left: 90 }

interface Spot {
  name: string
  era: 'old' | 'new'
  /** Drawn length, bow to bit. */
  len: number
  bit: Bit
  /** Centre of the key's footprint, in spread units. */
  cx: number
  cy: number
}
const SPOTS = PLACEMENT as Spot[]
/** The arrangements the keys flick through when the spread opens (chapter2-keys.py --alternates). */
const OTHERS = ALTERNATES as Spot[][]

// --- images ------------------------------------------------------------------------------------

const NAMES = [...SPOTS.map((s) => s.name), 'keyhole']
const images = new Map<string, HTMLImageElement>()
let loading: Promise<void> | null = null

export function loadKeys(): Promise<void> {
  loading ??= Promise.all(
    NAMES.map(
      (name) =>
        new Promise<void>((resolve) => {
          const img = new Image()
          img.decoding = 'async'
          img.onload = () => {
            images.set(name, img)
            resolve()
          }
          img.onerror = () => resolve()
          img.src = `${import.meta.env.BASE_URL}images/keys/${name}.webp`
        }),
    ),
  ).then(() => undefined)
  return loading
}

// --- layout ------------------------------------------------------------------------------------

export interface Placed {
  name: string
  era: Spot['era']
  /** Centre of the footprint, in spread units. */
  cx: number
  cy: number
  /** Drawn size of the upright cut-out, before the turn. */
  w: number
  h: number
  turn: Turn
}

/** Every key's place on the spread, in the final arrangement (-1) or one of the others.
 * Needs the images for their proportions. */
export function layout(arrangement = -1): Placed[] {
  return (arrangement < 0 ? SPOTS : OTHERS[arrangement]).flatMap((s) => {
    const img = images.get(s.name)
    if (!img) return []
    const w = (s.len * img.naturalWidth) / img.naturalHeight
    return [{ name: s.name, era: s.era, cx: s.cx, cy: s.cy, w, h: s.len, turn: TURN[s.bit] }]
  })
}

/** The escutcheon's box. */
export function keyholeBox() {
  const img = images.get('keyhole')
  const h = KEYHOLE.h
  const w = img ? (h * img.naturalWidth) / img.naturalHeight : h * 0.53
  return { x: SPINE - w / 2, y: KEYHOLE_TOP, w, h }
}

// --- drawing -----------------------------------------------------------------------------------

export interface DrawOptions {
  /** Contact shadows under the metal, lit from the top left. */
  shadows?: boolean
  /** Paint the paper. Off inside the magazine, where the page is transparent over the paper. */
  paper?: string | null
  /** Which arrangement of the keys: -1, the final one, or one of the others the opening shows. */
  arrangement?: number
  /** "Demand" over the keyhole. */
  title?: boolean
}

/** A soft shadow, scaled to the device: canvas shadows ignore the transform. */
function shadow(ctx: CanvasRenderingContext2D, blur: number, dx: number, dy: number, alpha: number) {
  const s = Math.hypot(ctx.getTransform().a, ctx.getTransform().b)
  ctx.shadowColor = `rgba(24, 20, 14, ${alpha})`
  ctx.shadowBlur = blur * s
  ctx.shadowOffsetX = dx * s
  ctx.shadowOffsetY = dy * s
}

function drawKeys(ctx: CanvasRenderingContext2D, opts: DrawOptions) {
  for (const p of layout(opts.arrangement)) {
    const img = images.get(p.name)!
    ctx.save()
    ctx.translate(p.cx, p.cy)
    ctx.rotate((p.turn * Math.PI) / 180)
    // the shadow falls down and to the right on the page, whatever the key's turn
    if (opts.shadows) {
      const a = (-p.turn * Math.PI) / 180
      const [dx, dy] = [5, 9]
      ctx.shadowColor = 'transparent'
      shadow(ctx, 14, dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a), 0.26)
    }
    ctx.drawImage(img, -p.w / 2, -p.h / 2, p.w, p.h)
    ctx.restore()
  }
}

function drawKeyhole(ctx: CanvasRenderingContext2D, opts: DrawOptions) {
  const img = images.get('keyhole')
  if (!img) return
  const b = keyholeBox()
  const v = KEYHOLE.void
  // the dark behind the opening, a little larger than it so the plate's edge covers the seam
  const vx = b.x + v.x0 * b.w - 2
  const vy = b.y + v.y0 * b.h - 2
  const vw = (v.x1 - v.x0) * b.w + 4
  const vh = (v.y1 - v.y0) * b.h + 4
  const g = ctx.createRadialGradient(vx + vw / 2, vy + vh * 0.42, 2, vx + vw / 2, vy + vh * 0.42, vh * 0.7)
  g.addColorStop(0, '#060606')
  g.addColorStop(1, '#16120d')
  ctx.save()
  ctx.fillStyle = g
  ctx.fillRect(vx, vy, vw, vh)
  ctx.restore()
  ctx.save()
  if (opts.shadows) shadow(ctx, 18, 6, 11, 0.32)
  ctx.drawImage(img, b.x, b.y, b.w, b.h)
  ctx.restore()
}

/** "chapter two" above the escutcheon, and "Demand" over it. */
function drawWords(ctx: CanvasRenderingContext2D, title: boolean) {
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = INK
  ctx.font = CHAPTER_FONT(LABEL_SIZE)
  ctx.fillText('chapter two', SPINE, LABEL_BASELINE)
  if (title) {
    ctx.font = TITLE.font
    const ascent = ctx.measureText(TITLE.text).actualBoundingBoxAscent
    ctx.fillStyle = TITLE.color
    ctx.fillText(TITLE.text, SPINE, KEYHOLE_TOP + KEYHOLE.h / 2 + ascent / 2)
  }
  ctx.restore()
}

/** The whole spread, in spread units. */
export function drawSpread(ctx: CanvasRenderingContext2D, opts: DrawOptions = {}) {
  const o = { shadows: true, paper: null, arrangement: -1, title: true, ...opts }
  if (o.paper) {
    ctx.fillStyle = o.paper
    ctx.fillRect(0, 0, SPREAD_W, PAGE_H)
  }
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  drawKeys(ctx, o)
  drawKeyhole(ctx, o)
  drawWords(ctx, o.title)
}

// --- the opening ---------------------------------------------------------------------------------

/** How long each of the other arrangements stays, in seconds: uneven, so the cuts feel random. */
const HOLDS = [0.6, 0.5, 0.7, 0.55, 0.65]
/** When "Demand" cuts in, during the first arrangement. */
const TITLE_AT = 0.4
/** Let the page settle before the opening starts. */
const DELAY = 0.45
export const OPENING = HOLDS.reduce((a, b) => a + b, 0)

/** What the spread shows `time` seconds into its opening: before it, the first arrangement and no
 * title; after it, the final arrangement and the title, for good. */
export function frameAt(time: number): { arrangement: number; title: boolean } {
  let end = 0
  for (const [i, hold] of HOLDS.entries()) {
    end += hold
    if (time < end && i < OTHERS.length) return { arrangement: i, title: time >= TITLE_AT }
  }
  return { arrangement: -1, title: true }
}

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The opening's clock, shared by both pages: it starts when the spread comes into view, and starts
 * again if the spread is shown again after being away (as chapter 1's does).
 */
const clock = { start: 0, seen: -Infinity }

function tick(now: number) {
  if (now - clock.seen > 0.5) clock.start = now + DELAY
  clock.seen = now
}

// --- the pages ---------------------------------------------------------------------------------

/**
 * One page's half of the spread. The final state is drawn once per resolution and kept; the other
 * arrangements are drawn straight onto the page when their cut comes, a handful of redraws in all.
 */
class ChapterTwoHalf extends El {
  private layer: { canvas: HTMLCanvasElement; scale: number } | null = null
  private frame = frameAt(Infinity)

  constructor(private side: 0 | 1) {
    super({ x: 0, y: 0, w: PAGE_W, h: PAGE_H })
    this.ambient = (now) => {
      tick(now)
      const next = still() ? frameAt(Infinity) : frameAt(now - clock.start)
      if (next.arrangement === this.frame.arrangement && next.title === this.frame.title) return false
      this.frame = next
      return true
    }
  }

  refresh() {
    this.layer = null
    this.invalidate()
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    if (this.frame.arrangement >= 0) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(0, 0, PAGE_W, PAGE_H)
      ctx.clip()
      ctx.translate(-this.side * PAGE_W, 0)
      drawSpread(ctx, this.frame)
      ctx.restore()
      return
    }
    const scale = Math.hypot(ctx.getTransform().a, ctx.getTransform().b)
    if (this.layer?.scale !== scale) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(PAGE_W * scale)
      canvas.height = Math.round(PAGE_H * scale)
      const lc = canvas.getContext('2d')!
      lc.setTransform(scale, 0, 0, scale, -this.side * PAGE_W * scale, 0)
      drawSpread(lc)
      this.layer = { canvas, scale }
    }
    ctx.drawImage(this.layer.canvas, 0, 0, PAGE_W, PAGE_H)
  }
}

/** The two halves of chapter 2's opening, for the left and the right page. */
export function chapterTwo(): [El, El] {
  const pair: [ChapterTwoHalf, ChapterTwoHalf] = [new ChapterTwoHalf(0), new ChapterTwoHalf(1)]
  void Promise.all([loadKeys(), document.fonts.load(CHAPTER_FONT(LABEL_SIZE)), document.fonts.load(TITLE.font, TITLE.text)]).then(() =>
    pair.forEach((h) => h.refresh()),
  )
  return pair
}
