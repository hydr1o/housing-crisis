import { El } from '../page/elements'
import { INK, PAGE_H, PAGE_W } from '../page/PageCanvas'

/**
 * Chapter openings: one spread each, its title set across the binding, in the manner of the
 * chapter cards in Lars von Trier's Nymphomaniac. Every chapter gets its own material.
 *
 * A spread is drawn as one 2 × 1 picture (spread units, 2 · PAGE_W wide); each of its two pages
 * draws the whole picture shifted by its own side, so anything crossing the spine lines up.
 */

const SPREAD_W = 2 * PAGE_W
const SPINE = PAGE_W

type Pt = [number, number]

// --- chapter 1: Background ----------------------------------------------------------------
//
// Ship plates from an 1811 encyclopaedia (B-582: "Ships", plate 170, James Cundee, Albion
// Press, London; public domain), two elevations of a Holland-type mill (HABS), a section
// through a Dutch mill and a patent drawing of a bicycle, printed in cyanotype blue on cold white
// stock (scripts/images/blueprints.py cuts them). When the spread opens the title is drafted: dotted guide lines, then the
// letters inked one after another, then a dimension line under them.

export const BLUE = '#1C4FA8' // cyanotype
const STOCK = '#EDF1F7' // cold white, a little bluer than the issue's paper
/** The small chapter line, in a condensed face. */
const CHAPTER_FONT = (size: number) => `600 ${size}px "Antonio"`

/** Where each figure sits on the spread: left, top and width in spread units, and a slight turn.
 * Packed close in three bands: plates above, a bicycle and a mill section either side of the
 * title, plates below. Ships line up by their waterlines, not their mast tops. */
const FIGURES: { name: string; x: number; y: number; w: number; rot: number }[] = [
  // top band
  { name: 'ship-10', x: 90, y: 70, w: 320, rot: -1.5 },
  { name: 'hull-pieces', x: 470, y: 118, w: 680, rot: 0.8 },
  { name: 'stern', x: 1640, y: 66, w: 180, rot: 0 },
  { name: 'ship-9', x: 1950, y: 90, w: 380, rot: 1.6 }, // waterline level with ships 10 and 12
  { name: 'ship-12', x: 2510, y: 84, w: 300, rot: -1.2 },
  // either side of the title: the bicycle rides toward it from the left
  { name: 'bicycle', x: 130, y: 540, w: 450, rot: 0 },
  { name: 'windmill-section', x: 2260, y: 566, w: 500, rot: 0 },
  // bottom band
  { name: 'projection', x: 100, y: 1010, w: 330, rot: 1.2 },
  { name: 'ship-11', x: 500, y: 1054, w: 460, rot: -0.8 }, // waterline level with the row's feet
  { name: 'windmill-west', x: 1060, y: 1004, w: 280, rot: 0 },
  { name: 'ship-8', x: 1610, y: 1022, w: 270, rot: 2 },
  { name: 'midship-frame', x: 1960, y: 1012, w: 420, rot: -0.9 },
  { name: 'windmill-south', x: 2470, y: 1000, w: 330, rot: 0 },
]

export interface Figure {
  mask: HTMLImageElement
  blue: HTMLCanvasElement | null
  /** The blue figure shrunk to the width it was last drawn at. */
  sized: { w: number; canvas: HTMLCanvasElement } | null
}

const figures = new Map<string, Figure>()
let loading: Promise<void> | null = null

/** Loads the cut-outs once; resolves when all are in (or failed). */
function loadFigures(): Promise<void> {
  loading ??= Promise.all(
    FIGURES.map(
      ({ name }) =>
        new Promise<void>((resolve) => {
          const mask = new Image()
          mask.decoding = 'async'
          mask.onload = () => {
            figures.set(name, { mask, blue: null, sized: null })
            resolve()
          }
          mask.onerror = () => resolve()
          mask.src = `${import.meta.env.BASE_URL}images/blueprints/${name}.png`
        }),
    ),
  ).then(() => undefined)
  return loading
}

/** Loads one cut-out by name, for pages beyond the chapter spread. */
export function loadFigure(name: string): Promise<Figure> {
  return new Promise((resolve, reject) => {
    const mask = new Image()
    mask.decoding = 'async'
    mask.onload = () => resolve({ mask, blue: null, sized: null })
    mask.onerror = reject
    mask.src = `${import.meta.env.BASE_URL}images/blueprints/${name}.png`
  })
}

/**
 * The figure in blue at `px` wide. The cut-out is an ink mask, filled with the blue, then shrunk
 * in halving steps: one bilinear step at a time averages the engraving's fine hatching into an
 * even tone, where a single big step skips most of the lines and leaves moiré.
 */
export function sized(f: Figure, px: number) {
  if (!f.blue) {
    const c = document.createElement('canvas')
    c.width = f.mask.naturalWidth
    c.height = f.mask.naturalHeight
    const ctx = c.getContext('2d')!
    ctx.fillStyle = BLUE
    ctx.fillRect(0, 0, c.width, c.height)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(f.mask, 0, 0)
    f.blue = c
  }
  const full = f.blue
  const w = Math.max(1, Math.round(px))
  if (w >= full.width * 0.75) return full
  if (f.sized?.w !== w) {
    let src = full
    while (src.width / 2 >= w) {
      const half = document.createElement('canvas')
      half.width = Math.max(1, Math.round(src.width / 2))
      half.height = Math.max(1, Math.round(src.height / 2))
      half.getContext('2d')!.drawImage(src, 0, 0, half.width, half.height)
      src = half
    }
    const out = document.createElement('canvas')
    out.width = w
    out.height = Math.max(1, Math.round((w * full.height) / full.width))
    const ctx = out.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(src, 0, 0, out.width, out.height)
    f.sized = { w, canvas: out }
  }
  return f.sized!.canvas
}

// --- drafted lettering ----------------------------------------------------------------------
//
// Single-stroke capitals, as a draughtsman letters a plan: an even pen line between a cap line
// and a baseline. Each letter lives in a box `w` wide and 1 high (y down; widths are shares of
// the cap height) and comes as polylines in the order a pen makes them, so it can be inked a
// little at a time.

const PI = Math.PI
const arc = (cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 40): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]
  })
const ellipse = (cx: number, cy: number, rx: number, ry: number) => arc(cx, cy, rx, ry, -PI / 2, 1.5 * PI, 64)
interface Letter {
  strokes: Pt[][]
}

const WIDTHS: Record<string, number> = { B: 0.6, A: 0.7, C: 0.64, K: 0.6, G: 0.68, R: 0.62, O: 0.72, U: 0.62, N: 0.62, D: 0.64 }

const LETTERS: Record<string, (w: number) => Letter> = {
  B: (w) => {
    const r1 = 0.235
    const r2 = 0.265
    const top = w - 0.05 - r1 // the lower bowl a little wider, as in a lettering guide
    return {
      strokes: [
        [
          [0, 1],
          [0, 0],
        ],
        [[0, 0], [top, 0], ...arc(top, r1, r1, r1, -PI / 2, PI / 2), [0, 2 * r1]],
        [[0, 2 * r1], [w - r2, 2 * r1], ...arc(w - r2, 1 - r2, r2, r2, -PI / 2, PI / 2), [0, 1]],
      ],
    }
  },
  A: (w) => ({
    strokes: [
      [
        [0, 1],
        [w / 2, 0],
        [w, 1],
      ],
      [
        [w * 0.19, 0.64],
        [w * 0.81, 0.64],
      ],
    ],
  }),
  C: (w) => {
    const a = 0.27 * PI
    return { strokes: [arc(w / 2, 0.5, w / 2, 0.5, 2 * PI - a, a, 48)] }
  },
  K: (w) => ({
    strokes: [
      [
        [0, 0],
        [0, 1],
      ],
      [
        [w, 0],
        [0, 0.62],
      ],
      [
        [w * 0.3, 0.43],
        [w, 1],
      ],
    ],
  }),
  G: (w) => {
    const bar = 0.56
    const a0 = Math.asin((bar - 0.5) / 0.5)
    // from the top right, round over the top and down the left, up to the bar, then the bar
    return {
      strokes: [[...arc(w / 2, 0.5, w / 2, 0.5, 1.73 * PI, a0, 48), [w * 0.56, bar]]],
    }
  },
  R: (w) => {
    const r = 0.26
    return {
      strokes: [
        [[0, 1], [0, 0], [w - r, 0], ...arc(w - r, r, r, r, -PI / 2, PI / 2), [0, 2 * r]],
        [
          [w * 0.42, 2 * r],
          [w, 1],
        ],
      ],
    }
  },
  O: (w) => ({
    strokes: [ellipse(w / 2, 0.5, w / 2, 0.5)],
  }),
  U: (w) => {
    const ry = 0.36
    return {
      strokes: [[[0, 0], [0, 1 - ry], ...arc(w / 2, 1 - ry, w / 2, ry, PI, 0), [w, 0]]],
    }
  },
  N: (w) => ({
    strokes: [
      [
        [0, 1],
        [0, 0],
        [w, 1],
        [w, 0],
      ],
    ],
  }),
  D: (w) => {
    const x = w * 0.32
    return {
      strokes: [[[0, 0], [x, 0], ...arc(x, 0.5, w - x, 0.5, -PI / 2, PI / 2), [0, 1], [0, 0]]],
    }
  },
}

const length = (pts: Pt[]) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0), 0)

/** Adds the first `t` (0–1) of a polyline to the current path. */
function trace(ctx: CanvasRenderingContext2D, pts: Pt[], t: number) {
  if (t <= 0 || pts.length < 2) return
  let left = Math.min(1, t) * length(pts)
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    const d = Math.hypot(x1 - x0, y1 - y0)
    if (d >= left) {
      const k = d > 0 ? left / d : 1
      ctx.lineTo(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k)
      return
    }
    ctx.lineTo(x1, y1)
    left -= d
  }
}

/** Traces polylines one after another, as one movement: `t` shared out by their lengths. */
function traceAll(ctx: CanvasRenderingContext2D, lines: Pt[][], t: number) {
  const lengths = lines.map(length)
  let left = t * lengths.reduce((a, b) => a + b, 0)
  lines.forEach((pts, i) => {
    if (left <= 0) return
    trace(ctx, pts, left / lengths[i])
    left -= lengths[i]
  })
}

/**
 * A word in the chapter card's drafting letters, as a path: left edge `x`, baseline `baseline`,
 * cap height `cap`. `tracking` is the gap between letters as a share of the cap height: the
 * card's 0.08 closes up at small sizes, where the stroke is heavier for its size. The caller
 * strokes it. Returns the word's width.
 */
export function draftWord(ctx: CanvasRenderingContext2D, word: string, x: number, baseline: number, cap: number, tracking = 0.08, gaps: Record<number, number> = {}) {
  const track = tracking * cap
  let cx = x
  ctx.beginPath()
  for (const [i, ch] of [...word].entries()) {
    const w = WIDTHS[ch]
    ctx.save()
    ctx.translate(cx, baseline - cap)
    ctx.scale(cap, cap)
    traceAll(ctx, LETTERS[ch](w).strokes, 1)
    ctx.restore()
    // `gaps`: extra room after a letter, in cap heights, where a pair would otherwise touch
    cx += w * cap + track + (gaps[i] ?? 0) * cap
  }
  return cx - track - x
}

// --- the title's layout and timing ----------------------------------------------------------

const WORD = 'BACKGROUND'
const CAP = 158
const TRACK = 0.08 * CAP
const GUTTER = 0.15 * CAP // the gap at the spine, between BACKG and ROUND
const TOP = 662
const BASE = TOP + CAP

interface Placed {
  x: number
  w: number
  letter: Letter
  /** Position in the word: the letters are inked left to right. */
  order: number
}

const placed: Placed[] = (() => {
  const split = 5
  const widths = [...WORD].map((ch) => WIDTHS[ch] * CAP)
  let x = SPINE - GUTTER / 2 - widths.slice(0, split).reduce((a, b) => a + b, 0) - (split - 1) * TRACK
  return [...WORD].map((ch, i) => {
    if (i === split) x = SPINE + GUTTER / 2
    const p = { x, w: widths[i], letter: LETTERS[ch](WIDTHS[ch]), order: i }
    x += widths[i] + TRACK
    return p
  })
})()
const LEFT = placed[0].x
const RIGHT = placed[placed.length - 1].x + placed[placed.length - 1].w

/** When each part of the opening starts and how long it takes, in seconds; `step` staggers
 * the letters left to right. */
const T = {
  label: { start: 0, dur: 0.5 },
  rules: { start: 0.2, dur: 0.8 },
  ticks: { start: 0.6, dur: 0.4 },
  ink: { start: 0.9, dur: 0.38, step: 0.11 },
  dimension: { start: 2.2, dur: 0.5 },
}
const DURATION = 2.7
const DELAY = 0.45 // let the page settle before the pen starts

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const at = (time: number, start: number, dur: number) => ease((time - start) / dur)

function dotted(ctx: CanvasRenderingContext2D, width: number, gap: number) {
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.setLineDash([0.01, gap])
}

function arrowhead(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 1 | -1, size: number) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x + dir * size, y - size * 0.28)
  ctx.lineTo(x + dir * size, y + size * 0.28)
  ctx.closePath()
  ctx.fill()
}

/** The drafted title, `time` seconds into the opening. */
function drawTitle(ctx: CanvasRenderingContext2D, time: number) {
  ctx.save()
  ctx.strokeStyle = BLUE
  ctx.fillStyle = BLUE
  ctx.lineJoin = 'round'

  // cap line, baseline and a shorter middle line, dotted, ruled left to right
  const rules = at(time, T.rules.start, T.rules.dur)
  if (rules > 0) {
    ctx.globalAlpha = 0.6
    dotted(ctx, 2.4, 9)
    ctx.beginPath()
    for (const [y, reach] of [
      [TOP, 130],
      [BASE, 130],
      [TOP + CAP / 2, 60],
    ]) {
      ctx.moveTo(LEFT - reach, y)
      ctx.lineTo(LEFT - reach + (RIGHT - LEFT + 2 * reach) * rules, y)
    }
    ctx.stroke()
  }

  // the spine as the drawing's centre line, with the guide lines
  if (rules > 0) {
    ctx.globalAlpha = 0.45 * rules
    ctx.lineWidth = 1.4
    ctx.lineCap = 'butt'
    ctx.setLineDash([40, 10, 4, 10])
    ctx.beginPath()
    ctx.moveTo(SPINE, TOP - 100)
    ctx.lineTo(SPINE, BASE + 120)
    ctx.stroke()
  }

  // ticks at each letter's edges
  ctx.globalAlpha = 0.5
  ctx.lineWidth = 1.4
  ctx.lineCap = 'butt'
  ctx.setLineDash([])
  ctx.beginPath()
  for (const p of placed) {
    const k = at(time, T.ticks.start, T.ticks.dur)
    if (k <= 0) continue
    for (const edge of [p.x, p.x + p.w]) {
      ctx.moveTo(edge, TOP - 6)
      ctx.lineTo(edge, TOP - 6 - 16 * k)
      ctx.moveTo(edge, BASE + 6)
      ctx.lineTo(edge, BASE + 6 + 16 * k)
    }
  }
  ctx.stroke()

  // the lettering, inked stroke by stroke in a full pen
  ctx.globalAlpha = 1
  ctx.setLineDash([])
  ctx.lineWidth = 6
  ctx.lineCap = 'round'
  for (const p of placed) {
    const k = at(time, T.ink.start + p.order * T.ink.step, T.ink.dur)
    if (k <= 0) continue
    ctx.save()
    ctx.translate(p.x, TOP)
    ctx.scale(CAP, CAP)
    ctx.beginPath()
    traceAll(ctx, p.letter.strokes, k)
    ctx.restore()
    ctx.stroke()
  }

  // a dimension line under the whole title
  const dim = at(time, T.dimension.start, T.dimension.dur)
  if (dim > 0) {
    const y = BASE + 62
    ctx.globalAlpha = 0.6 * dim
    ctx.lineWidth = 1.2
    ctx.lineCap = 'butt'
    ctx.beginPath()
    ctx.moveTo(LEFT, y)
    ctx.lineTo(RIGHT, y)
    for (const x of [LEFT, RIGHT]) {
      ctx.moveTo(x, BASE + 26)
      ctx.lineTo(x, y + 14)
    }
    ctx.stroke()
    arrowhead(ctx, LEFT, y, 1, 20)
    arrowhead(ctx, RIGHT, y, -1, 20)
  }
  ctx.restore()
}

// --- "chapter one" -------------------------------------------------------------------------

/** The chapter line, set small above the title and centred on the spine. It fades in first. */
function drawLabel(ctx: CanvasRenderingContext2D, time: number) {
  const k = at(time, T.label.start, T.label.dur)
  if (k <= 0) return
  ctx.save()
  ctx.globalAlpha = k
  ctx.fillStyle = INK
  ctx.font = CHAPTER_FONT(50)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('chapter one', SPINE, TOP - 70)
  ctx.restore()
}

// --- the spread --------------------------------------------------------------------------------

/**
 * The opening's clock, shared by both pages: it starts when the spread comes into view, and
 * starts again if the spread is shown again after being away. `epoch` counts the starts.
 */
const clock = { start: 0, seen: -Infinity, epoch: 0 }

function tick(now: number) {
  if (now - clock.seen > 0.5) {
    clock.start = now + DELAY
    clock.epoch++
  }
  clock.seen = now
}

function figuresLayer(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = STOCK
  ctx.fillRect(0, 0, SPREAD_W, PAGE_H)
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  const scale = Math.hypot(ctx.getTransform().a, ctx.getTransform().b)
  for (const spot of FIGURES) {
    const f = figures.get(spot.name)
    if (!f) continue
    const h = (spot.w * f.mask.naturalHeight) / f.mask.naturalWidth
    ctx.save()
    ctx.translate(spot.x + spot.w / 2, spot.y + h / 2)
    ctx.rotate((spot.rot * Math.PI) / 180)
    ctx.drawImage(sized(f, spot.w * scale), -spot.w / 2, -h / 2, spot.w, h)
    ctx.restore()
  }
}

/**
 * One page's half of the chapter 1 spread. The stock and the plates are drawn once per
 * resolution and kept; while the opening plays only the writing and the drafting redraw, at
 * most 30 times a second (each redraw re-uploads the page).
 */
class ChapterOneHalf extends El {
  private layer: { canvas: HTMLCanvasElement; scale: number } | null = null
  /** The moment of the opening this page shows, and when it was drawn. */
  private shown = 0
  private drawnAt = -Infinity
  private epoch = 0

  constructor(private side: 0 | 1) {
    super({ x: 0, y: 0, w: PAGE_W, h: PAGE_H })
    this.ambient = (now) => {
      tick(now)
      if (this.epoch !== clock.epoch) {
        // a fresh start: back to blank paper at once
        this.epoch = clock.epoch
        this.shown = 0
        this.drawnAt = now
        return true
      }
      const time = Math.min(DURATION, now - clock.start)
      if (time <= 0 || this.shown >= DURATION || now - this.drawnAt < 1 / 30) return false
      this.shown = time
      this.drawnAt = now
      return true
    }
  }

  /** The plates have loaded: draw the kept layer again. */
  refresh() {
    this.layer = null
    this.invalidate()
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const scale = Math.hypot(ctx.getTransform().a, ctx.getTransform().b)
    if (this.layer?.scale !== scale) {
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(PAGE_W * scale)
      canvas.height = Math.round(PAGE_H * scale)
      const lc = canvas.getContext('2d')!
      lc.setTransform(scale, 0, 0, scale, -this.side * PAGE_W * scale, 0)
      figuresLayer(lc)
      this.layer = { canvas, scale }
    }
    ctx.drawImage(this.layer.canvas, 0, 0, PAGE_W, PAGE_H)
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, 0, PAGE_W, PAGE_H)
    ctx.clip()
    ctx.translate(-this.side * PAGE_W, 0)
    drawLabel(ctx, this.shown)
    drawTitle(ctx, this.shown)
    ctx.restore()
  }
}

/** The two halves of chapter 1's opening, for the left and the right page. */
export function chapterOne(): [El, El] {
  const halves: [ChapterOneHalf, ChapterOneHalf] = [new ChapterOneHalf(0), new ChapterOneHalf(1)]
  void loadFigures().then(() => halves.forEach((h) => h.refresh()))
  return halves
}
