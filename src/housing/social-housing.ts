import { alpha, El } from '../page/elements'
import { focus } from './canvas/focus'
import { drawFigure, figureParts } from './queue-figures'
import { QUEUE } from './queue-people'
import { AGES, REGION, type AgeGroup } from './social-data'

/**
 * Not in the issue: visual 7 as it was planned, on social housing (the spread became rent). Kept
 * for its queue before a red door. Visual 7, social housing. The spread is one photograph: a long white block of social housing
 * low along both pages, under a tall sky (scripts/images/socialhousing.py), deep blue behind the
 * white title and paling toward the roof. Everything else is set straight on that pale sky in dark
 * blue ink. Red is the door and the wait.
 *
 * At the top of the right page a red door stands ajar, lit from inside, seen from above
 * (scripts/images/red-door.py). Thirteen people queue in front of it, one for every active home
 * seeker per home let in the Amsterdam region in 2024; their ages follow the seekers'. Every few
 * seconds the first steps in and the rest move up.
 */

type Box = { x: number; y: number; w: number; h: number }

/** The spread's palette: the sky, the ink on it, and the block's balcony panels. */
export const S = {
  white: '#FFFFFF',
  /** the pale sky the charts stand on, for the hollow of a mark */
  sky: '#B9CFE6',
  ink: '#0e2238',
  ink2: '#22344c',
  ink3: '#3d4f69',
  rule: 'rgba(14, 34, 56, 0.42)',
  faint: 'rgba(14, 34, 56, 0.13)',
  /** the door's red */
  red: '#C0222A',
  redSoft: 'rgba(192, 34, 42, 0.12)',
  /** the panels */
  yellow: '#EDB800',
  cyan: '#1E9FB0',
  blue: '#2A4AA6',
  blueSoft: 'rgba(42, 74, 166, 0.14)',
  purple: '#6B2E8F',
  /** the shade of the sky */
  navy: '#0e2238',
  /** the people in the queue */
  black: '#050505',
  warm: '#FFE3A6',
}

export const ARCH = (weight: number, size: number) => `${weight} ${size}px "Archivo"`
export const NARROW = (weight: number, size: number) => `${weight} ${size}px "Archivo Narrow"`
export const NEWS7 = (weight: number, size: number, italic = false) => `${italic ? 'italic ' : ''}${weight} ${size}px "Newsreader"`

const fmt = (n: number) => n.toLocaleString('en-GB')
const yrs = (n: number) => `${n.toFixed(1)} years`

const measure = document.createElement('canvas').getContext('2d')!

/** Lines of `text` wrapped to `w` in `font` (explicit line breaks kept). */
function wrap(text: string, font: string, w: number, tracking = 0): string[] {
  measure.font = font
  const width = (s: string) => measure.measureText(s).width + tracking * s.length
  const out: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (line && width(next) > w) {
        out.push(line)
        line = word
      } else line = next
    }
    out.push(line)
  }
  return out
}

function say(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
  ctx.font = font
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = color
  ctx.fillText(s, x, y)
}

// --- type on the sky -------------------------------------------------------------------------------

/** Type set straight on the sky, in the dark blue ink unless told otherwise. */
export class SkyText extends El {
  private lines: string[]
  constructor(box: Box, text: string, private font: string, private lineHeight: number, private opts: { color?: string; tracking?: number } = {}) {
    super(box)
    this.lines = wrap(text, font, box.w, opts.tracking ?? 0)
    this.h = this.lines.length * lineHeight
  }
  static height(text: string, font: string, lineHeight: number, w: number, tracking = 0) {
    return wrap(text, font, w, tracking).length * lineHeight
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.save()
    ctx.font = this.font
    ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${this.opts.tracking ?? 0}px`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = this.opts.color ?? S.ink
    const ascent = this.lineHeight * 0.78
    this.lines.forEach((l, i) => ctx.fillText(l, 0, ascent + i * this.lineHeight))
    ctx.restore()
  }
}

/** A key figure on the sky: a big number, its unit, and a line or two of what it is. */
export class SkyFigure extends El {
  private glow = 0
  constructor(box: Box, private n: string, private unit: string, private caption: string, keys: string[] = []) {
    super(box)
    this.bleed = 8
    if (keys.length) {
      focus.on((lit) => {
        const on = lit?.some((k) => keys.includes(k)) ? 1 : 0
        if (on !== this.glow) {
          this.glow = on
          this.invalidate()
        }
      })
      this.interaction = { cursor: 'default', hover: (on) => focus.set(on ? keys : null) }
    }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const color = this.glow ? S.red : S.ink
    say(ctx, this.n, -2, 54, NARROW(700, 66), color)
    ctx.font = NARROW(700, 66)
    const nw = ctx.measureText(this.n).width
    say(ctx, this.unit, nw + 6, 54, ARCH(600, 20), color)
    wrap(this.caption, ARCH(400, 15), this.w).forEach((l, i) => say(ctx, l, 0, 84 + i * 20, ARCH(400, 15), S.ink2))
    if (this.glow) {
      ctx.fillStyle = S.red
      ctx.fillRect(0, 64, nw, 3)
    }
  }
}

/** A tooltip: a title and label–value rows, white with a colour along its top. */
function tip(ctx: CanvasRenderingContext2D, px: number, py: number, title: string, rows: [string, string, string?][], bounds: { w: number; h: number }, color: string) {
  const pad = 12
  ctx.font = ARCH(700, 14.5)
  let tw = ctx.measureText(title).width
  ctx.font = ARCH(400, 13.5)
  const lw = Math.max(0, ...rows.map((r) => ctx.measureText(r[0]).width))
  ctx.font = ARCH(700, 13.5)
  const vw = Math.max(0, ...rows.map((r) => ctx.measureText(r[1]).width))
  tw = Math.max(tw, lw + 22 + vw)
  const bw = tw + pad * 2
  const bh = pad * 2 + 16 + rows.length * 19
  let x = px + 16
  if (x + bw > bounds.w + 24) x = px - 16 - bw
  const y = Math.max(-16, Math.min(bounds.h - bh + 16, py - bh / 2))
  ctx.save()
  ctx.shadowColor = 'rgba(10, 20, 36, 0.22)'
  ctx.shadowBlur = 16
  ctx.shadowOffsetY = 5
  ctx.fillStyle = S.white
  ctx.fillRect(x, y, bw, bh)
  ctx.restore()
  ctx.fillStyle = color
  ctx.fillRect(x, y, bw, 3)
  say(ctx, title, x + pad, y + pad + 13, ARCH(700, 14.5), S.ink)
  rows.forEach(([l, v, c], i) => {
    const ry = y + pad + 16 + 15 + i * 19
    say(ctx, l, x + pad, ry, ARCH(400, 13.5), S.ink2)
    say(ctx, v, x + bw - pad, ry, ARCH(700, 13.5), c ?? S.ink, 'right')
  })
}

export const ageKey = (g: AgeGroup) => `v7-age-${g.key}`

// --- the door and the queue ------------------------------------------------------------------------

/** The door's image (scripts/images/door-iso.py): its size and its foot's corners, in its pixels. */
const DOOR_IMG = { w: 258, h: 706, footL: [0, 559], footR: [256, 703] }
/** Page units to a metre, for the door and the people alike: an isometric view has one scale. */
const PPM = 130
const DOOR_K = (2.2 * PPM) / 560 // the door, frame and all, about 2.2 m: 560 of its pixels tall
/** Where each stands, in metres: the gap to the one ahead, and a little to one side. */
const GAPS = [0.62, 0.7, 0.6, 0.66, 0.72, 0.58, 0.68, 0.64, 0.7, 0.6, 0.66, 0.62, 0.68]
const ASIDE = [0, 0.05, -0.04, 0.03, -0.06, 0.02, 0.06, -0.03, 0.04, -0.05, 0.01, 0.05, -0.02]

let grainTile: HTMLCanvasElement | null = null
/** A tile of film grain: white specks of random strength, most of them faint. */
function grain() {
  if (grainTile) return grainTile
  const n = 256
  const c = document.createElement('canvas')
  c.width = c.height = n
  const g = c.getContext('2d')!
  const img = g.createImageData(n, n)
  for (let i = 0; i < n * n; i++) {
    const v = Math.random()
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = 255
    img.data[i * 4 + 3] = Math.round(v ** 2.2 * 92)
  }
  g.putImageData(img, 0, 0)
  return (grainTile = c)
}

/**
 * A red door, shut, drawn isometric, and thirteen people queuing before it in a line that runs
 * down and to the left, all facing it: one for every home let to 170,489 active seekers in the
 * Amsterdam region in 2024. Black, with a grain. Still. Pointing at someone shows how long people their age waited, and lights the phrase
 * of their age; a phrase of an age lights its people.
 */
export class DoorQueue extends El {
  private img: HTMLImageElement | null = null
  private parts = QUEUE.map((f) => figureParts(f))
  private hot: number | null = null
  private hotDoor = false
  private lit: string[] | null = null

  constructor(box: Box) {
    super(box)
    this.bleed = DoorQueue.PAD
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      this.img = img
      this.invalidate()
    }
    img.src = import.meta.env.BASE_URL + 'images/social/door-iso.webp'
    focus.on((keys) => {
      this.lit = keys
      this.invalidate()
    })
    this.interaction = {
      cursor: 'default',
      hover: (on) => {
        if (on) return
        if (this.hot !== null) focus.set(null)
        this.hot = null
        this.hotDoor = false
        this.invalidate()
      },
      move: (x, y) => {
        const who = this.pick(x, y)
        const door = who === null && this.overDoor(x, y)
        if (who !== this.hot) focus.set(who === null ? null : [ageKey(AGES[QUEUE[who].age])])
        if (who !== this.hot || door !== this.hotDoor) this.invalidate()
        this.hot = who
        this.hotDoor = door
      },
    }
  }

  private door() {
    const x = this.w - DOOR_IMG.w * DOOR_K - 24
    const y = 8
    const L = [x + DOOR_IMG.footL[0] * DOOR_K, y + DOOR_IMG.footL[1] * DOOR_K]
    const R = [x + DOOR_IMG.footR[0] * DOOR_K, y + DOOR_IMG.footR[1] * DOOR_K]
    const len = Math.hypot(R[0] - L[0], R[1] - L[1])
    // along the door, and out from its face (the face looks down and to the left)
    const a = [(R[0] - L[0]) / len, (R[1] - L[1]) / len]
    const n = [-a[0], a[1]]
    return { x, y, w: DOOR_IMG.w * DOOR_K, h: DOOR_IMG.h * DOOR_K, L, R, mid: [(L[0] + R[0]) / 2, (L[1] + R[1]) / 2], a, n }
  }

  /** Where person i stands: their feet. */
  private spot(i: number) {
    const d = this.door()
    let dist = 0
    for (let k = 0; k <= i; k++) dist += GAPS[k]
    const x = d.mid[0] + (d.n[0] * dist + d.a[0] * ASIDE[i]) * PPM
    const y = d.mid[1] + (d.n[1] * dist + d.a[1] * ASIDE[i]) * PPM
    return { x, y }
  }

  private pick(x: number, y: number): number | null {
    // the nearest first: the end of the queue stands in front
    for (let i = QUEUE.length - 1; i >= 0; i--) {
      const s = this.spot(i)
      const lx = (x - s.x) / PPM
      const ly = (y - s.y) / PPM
      if (lx < -0.45 || lx > 0.6 || ly > 0.05 || ly < -QUEUE[i].h - 0.05) continue
      if (this.parts[i].some((p) => measure.isPointInPath(p, lx, ly))) return i
    }
    return null
  }

  private overDoor(x: number, y: number) {
    const d = this.door()
    if (x < d.x || x > d.x + d.w) return false
    const t = (x - d.x) / d.w
    // between the door's top and its foot, which both slope down to the right
    return y > d.y + t * (d.R[1] - d.L[1]) && y < d.L[1] + t * (d.R[1] - d.L[1])
  }

  private static PAD = 40
  private layer: HTMLCanvasElement | null = null
  private layerKey = ''

  /** The people, drawn black (red when lit) into a layer `scale` pixels to the unit, with grain. */
  private people(scale: number, lit: boolean[], anyLit: boolean, reuse: HTMLCanvasElement | null) {
    const pad = DoorQueue.PAD
    const c = reuse ?? document.createElement('canvas')
    c.width = Math.ceil((this.w + 2 * pad) * scale)
    c.height = Math.ceil((this.h + 2 * pad) * scale)
    const g = c.getContext('2d')!
    g.setTransform(scale, 0, 0, scale, pad * scale, pad * scale)
    for (let i = 0; i < QUEUE.length; i++) {
      const s = this.spot(i)
      g.globalAlpha = anyLit && !lit[i] ? 0.45 : 1
      g.fillStyle = lit[i] ? S.red : S.black
      drawFigure(g, QUEUE[i], s.x, s.y, PPM, this.parts[i])
    }
    // the grain, on the figures only, one speck a pixel
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.globalAlpha = 1
    g.globalCompositeOperation = 'source-atop'
    g.fillStyle = g.createPattern(grain(), 'repeat')!
    g.fillRect(0, 0, c.width, c.height)
    g.globalCompositeOperation = 'source-over'
    return c
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const d = this.door()
    // the door's shade on the ground in front of it
    const sh = ctx.createLinearGradient(d.mid[0], d.mid[1], d.mid[0] + d.n[0] * 0.5 * PPM, d.mid[1] + d.n[1] * 0.5 * PPM)
    sh.addColorStop(0, 'rgba(14, 34, 56, 0.22)')
    sh.addColorStop(1, 'rgba(14, 34, 56, 0)')
    ctx.fillStyle = sh
    ctx.beginPath()
    ctx.moveTo(d.L[0], d.L[1])
    ctx.lineTo(d.R[0], d.R[1])
    ctx.lineTo(d.R[0] + d.n[0] * 0.5 * PPM, d.R[1] + d.n[1] * 0.5 * PPM)
    ctx.lineTo(d.L[0] + d.n[0] * 0.5 * PPM, d.L[1] + d.n[1] * 0.5 * PPM)
    ctx.closePath()
    ctx.fill()
    if (this.img) {
      ctx.save()
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(this.img, d.x, d.y, d.w, d.h)
      ctx.restore()
    }

    const litAges = this.lit?.filter((k) => k.startsWith('v7-age-')) ?? []
    const everyone = !!this.lit?.includes('v7-queue')
    const lit = QUEUE.map((q, i) => this.hot === i || everyone || litAges.includes(ageKey(AGES[q.age])))
    // a soft shade where each stands: a circle on the ground, which the view turns into an ellipse
    for (let i = 0; i < QUEUE.length; i++) {
      const s = this.spot(i)
      const r = 0.34 * PPM
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r)
      g.addColorStop(0, 'rgba(0, 0, 0, 0.3)')
      g.addColorStop(0.5, 'rgba(0, 0, 0, 0.1)')
      g.addColorStop(1, 'rgba(0, 0, 0, 0)')
      ctx.save()
      ctx.translate(s.x, s.y)
      ctx.scale(1, 0.5)
      ctx.translate(-s.x, -s.y)
      ctx.fillStyle = g
      ctx.fillRect(s.x - r, s.y - r, 2 * r, 2 * r)
      ctx.restore()
    }
    // the people, black with a grain, from a layer made at the page's resolution
    const m = ctx.getTransform()
    const scale = Math.hypot(m.a, m.b)
    const key = `${scale.toFixed(3)}|${lit.map((v) => (v ? 1 : 0)).join('')}|${this.hot !== null || litAges.length > 0}`
    if (!this.layer || this.layerKey !== key) {
      this.layer = this.people(scale, lit, this.hot !== null || litAges.length > 0, this.layer)
      this.layerKey = key
    }
    const pad = DoorQueue.PAD
    ctx.drawImage(this.layer, -pad, -pad, this.w + 2 * pad, this.h + 2 * pad)

    if (this.hot !== null) {
      const g = AGES[QUEUE[this.hot].age]
      const s = this.spot(this.hot)
      const place = this.hot === 0 ? 'First in line' : `${ordinal(this.hot + 1)} in line`
      tip(ctx, s.x + 0.3 * PPM, s.y - QUEUE[this.hot].h * PPM * 0.62, `${place}, aged ${g.label.toLowerCase()}`, [
        ['Waited, at this age, 2024', yrs(g.wait2024), S.red],
        ['Of which searching', yrs(g.search2024)],
        ['Seekers this age, 2024', fmt(g.seekers)],
      ], { w: this.w, h: this.h }, S.red)
    } else if (this.hotDoor) {
      tip(ctx, d.x - 20 - 260, d.y + d.h * 0.45, 'One home for every thirteen seekers', [
        ['Homes let, 2024', fmt(REGION.lettings)],
        ['Active seekers, 2024', fmt(REGION.seekers), S.red],
        ['Of them, found a home', `${REGION.success.toFixed(1)}%`],
      ], { w: this.w, h: this.h }, S.red)
    }
  }
}

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}
