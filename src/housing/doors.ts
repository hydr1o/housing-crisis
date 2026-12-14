import { El, type Box } from '../page/elements'
import { BLUE } from './chapters'
import { C, sans } from './canvas/theme'

/**
 * The issue's one rule for depth: a question in blue handwriting is a door. Pointing at it draws a
 * pen underline under it, the cursor turns to a hand, and a click opens the answer on the stage
 * (the right page of the spread). The first time a spread rests open, each door's underline draws
 * in and lifts once, so the reader sees there is something to press without being told.
 *
 * `stage()` keeps which view a page shows and fades its elements between views; `BackLink` is the
 * way back, named for where it goes.
 */

export const INK = BLUE
const REDUCED = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

// --- the handwriting ------------------------------------------------------------------------------

export const hand = (size: number, weight = 600) => `${weight} ${size}px "Caveat"`
const CAVEAT_URL = 'https://fonts.googleapis.com/css2?family=Caveat:wght@500;600;700&display=block'
let caveat: Promise<unknown> | null = null
const waiting = new Set<El>()
let caveatReady = false

/** Loads Caveat once; elements drawn in it redraw when it arrives. */
export function loadCaveat(el?: El) {
  if (el && !caveatReady) waiting.add(el)
  return (caveat ??= new Promise((resolve) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = CAVEAT_URL
    link.addEventListener('load', resolve, { once: true })
    link.addEventListener('error', resolve, { once: true })
    document.head.append(link)
  })
    .then(() => Promise.all([document.fonts.load(hand(30)), document.fonts.load(hand(30, 700))]))
    .then(() => {
      caveatReady = true
      for (const w of waiting) w.invalidate()
      waiting.clear()
    }))
}
export const handReady = () => caveatReady

/** A pen stroke from (x0, y) to (x1, y), a little uneven, drawn to fraction `t` of its length. */
export function penLine(ctx: CanvasRenderingContext2D, x0: number, x1: number, y: number, t: number, color = INK, width = 2.2) {
  if (t <= 0.001) return
  const len = x1 - x0
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.setLineDash([len * 1.04 * t, len * 2])
  ctx.beginPath()
  ctx.moveTo(x0, y + 1)
  ctx.bezierCurveTo(x0 + len * 0.3, y - 1.4, x0 + len * 0.62, y + 2.2, x1, y - 0.6)
  ctx.stroke()
  ctx.restore()
}

/** A hand-drawn connector through page points, drawn to fraction `t` (a quadratic through each). */
export function penPath(ctx: CanvasRenderingContext2D, pts: [number, number][], t = 1, color = INK, width = 1.8) {
  if (t <= 0.001 || pts.length < 2) return
  let len = 0
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.setLineDash([len * 1.1 * t, len * 2])
  ctx.beginPath()
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length - 1; i++) ctx.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2)
  ctx.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1])
  ctx.stroke()
  ctx.restore()
}

// --- the door -------------------------------------------------------------------------------------

/** Doors already shown to the reader this session (the first-view tap happens once). */
const taught = new Set<string>()
/** The order in which doors on one page tap, so they go one after another. */
let tapQueue = 0

export interface DoorOptions {
  size?: number
  color?: string
  /** a stable name, for the one-time hint */
  id: string
  /** delay of this door's hint after the page settles, in seconds */
  delay?: number
  /** when false the door is hidden and takes no pointer (e.g. while its view is closed) */
  enabled?: () => boolean
  /**
   * When the door may appear (ms, performance.now()), or null while it must wait: it then writes
   * itself in, left to right as a pen would, and only then takes the pointer.
   */
  appearAt?: () => number | null
}

/** how long a door takes to write itself in, ms */
const WRITE = 900

/**
 * A handwritten question that opens something. `x` is the left edge, `baseline` the text's
 * baseline, in page units.
 */
export class Door extends El {
  private size: number
  private color: string
  private seen = -1
  private lastTick = -1
  private tapping = false

  constructor(x: number, baseline: number, public text: string, private onOpen: () => void, private opts: DoorOptions) {
    const size = opts.size ?? 28
    super({ x: x - 4, y: baseline - size * 0.82, w: 10, h: size * 1.12 })
    this.size = size
    this.color = opts.color ?? INK
    this.hitPad = 8
    this.measure()
    void loadCaveat(this).then(() => this.measure())
    this.interaction = {
      cursor: 'pointer',
      hover: (on) => {
        if (on) this.tapping = false
        this.to({ ul: on ? 1 : 0 }, on ? 260 : 380, 1)
      },
      click: () => this.onOpen(),
    }
    this.ambient = (t) => {
      const w = this.written()
      if (w !== this.lastWritten) {
        this.lastWritten = w
        this.invalidate()
        return true
      }
      return w >= 1 && this.hint(t)
    }
  }

  private lastWritten = -1
  /** how far the door has written itself in, 0 to 1 */
  written(now = performance.now()) {
    const at = this.opts.appearAt
    if (!at) return 1
    const a = at()
    if (a === null) return 0
    const t = clamp01((now - a - (this.opts.delay ?? 0) * 1000) / WRITE)
    return t * t * (3 - 2 * t)
  }

  /** Places the door again (when a chart's scale arrives). */
  place(x: number, baseline: number) {
    this.x = x - 4
    this.y = baseline - this.size * 0.82
    this.invalidate()
  }

  private measure() {
    const c = document.createElement('canvas').getContext('2d')!
    c.font = hand(this.size)
    this.w = c.measureText(this.text).width + 8
    this.invalidate()
  }

  hit(px: number, py: number) {
    if (this.opts.enabled && !this.opts.enabled()) return false
    if (this.v('opacity') < 0.5 || this.written() < 0.8) return false
    return super.hit(px, py)
  }

  /** The once-per-session hint: the underline draws in and lifts, after the page has settled. */
  private hint(t: number) {
    if (REDUCED || taught.has(this.opts.id)) return false
    if (this.opts.enabled && !this.opts.enabled()) return false
    // a gap in the ticks means the page was away: start counting again
    if (this.lastTick < 0 || t - this.lastTick > 0.5) this.seen = t
    this.lastTick = t
    if (t - this.seen < 0.9 + (this.opts.delay ?? 0)) return false
    taught.add(this.opts.id)
    if (this.hovered) return false
    this.tapping = true
    this.to({ ul: 1 }, 120, 1)
    setTimeout(() => {
      if (this.tapping && !this.hovered) this.to({ ul: 0 }, 90, 1)
      this.tapping = false
    }, 1100)
    return true
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    if (!handReady()) return
    if (this.opts.enabled && !this.opts.enabled()) return
    const k = this.written()
    if (k <= 0) return
    const base = this.size * 0.82
    ctx.shadowColor = 'transparent'
    ctx.font = hand(this.size)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = this.color
    if (k < 1) {
      // written in: a soft-edged wipe left to right, the ink settling from a little lighter
      const edge = this.size * 1.2
      const x = -edge + (this.w + 2 * edge) * k
      const g = ctx.createLinearGradient(x - edge, 0, x, 0)
      g.addColorStop(0, this.color)
      g.addColorStop(1, 'rgba(0,0,0,0)')
      ctx.save()
      ctx.globalAlpha *= 0.4 + 0.6 * k
      ctx.fillStyle = g
      ctx.fillText(this.text, 4, base)
      ctx.restore()
      return
    }
    ctx.fillText(this.text, 4, base)
    penLine(ctx, 3, this.w - 2, base + this.size * 0.16, Math.min(1, this.v('ul')), this.color, Math.max(1.6, this.size * 0.075))
  }
}

/** Doors are numbered per page so their hints follow one another. */
export const nextDelay = () => 0.45 * tapQueue++

// --- the stage ------------------------------------------------------------------------------------

const ease = (t: number) => t * t * (3 - 2 * t)
const clamp01 = (t: number) => Math.max(0, Math.min(1, t))

export interface Stage<V extends string> {
  readonly view: V
  go(view: V): void
  /** how much a view shows now, 0 to 1 */
  shown(view: V, now?: number): number
  moving(now?: number): boolean
  /** fades elements with the views they belong to, and keeps the pointer off them while hidden */
  bind(els: El[], views: V[], drift?: number): void
  /** called after every change of view */
  onChange(f: (view: V) => void): void
}

/**
 * Which view a page shows. Going from one view to another, the old one fades out over the first
 * 40% of the move and the new one comes in over the rest, rising into place.
 */
export function stage<V extends string>(home: V, duration = REDUCED ? 1 : 520): Stage<V> {
  let from = home
  let to = home
  let start = -1e9
  const listeners: ((v: V) => void)[] = []
  const s: Stage<V> = {
    get view() {
      return to
    },
    go(view) {
      if (view === to) return
      from = to
      to = view
      start = performance.now()
      for (const f of listeners) f(view)
    },
    shown(view, now = performance.now()) {
      const t = clamp01((now - start) / duration)
      if (view === to) return from === to ? 1 : ease(clamp01((t - 0.32) / 0.68))
      if (view === from) return 1 - ease(clamp01(t / 0.4))
      return 0
    },
    moving(now = performance.now()) {
      return now - start < duration + 40
    },
    bind(els, views, drift = 10) {
      for (const el of els) {
        const level = () => Math.max(...views.map((v) => s.shown(v)))
        const o0 = level()
        el.set({ opacity: o0, ty: (1 - o0) * drift })
        const own = el.ambient
        el.ambient = (t) => {
          const busy = own?.(t) ?? false
          const o = level()
          // exact, never "close enough": an element left at 0.001 still draws, and anything in it
          // that sets its own globalAlpha would show at full strength over the next view
          if (el.v('opacity') === o) return busy
          el.set({ opacity: o, ty: (1 - o) * drift })
          return true
        }
        const hit = el.hit.bind(el)
        el.hit = (x, y) => views.includes(to) && !s.moving() && hit(x, y)
      }
    },
    onChange(f) {
      listeners.push(f)
    },
  }
  return s
}

// --- back -----------------------------------------------------------------------------------------

/** "‹ Back to …", in the blue that means "press", underlined on hover. */
export class BackLink extends El {
  constructor(box: Box, private text: string, private onBack: () => void, private color = INK) {
    super(box)
    this.interaction = {
      cursor: 'pointer',
      hover: (on) => this.to({ ul: on ? 1 : 0 }, 260, 1),
      click: () => this.onBack(),
    }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const h = this.h
    const size = h * 0.48
    ctx.strokeStyle = this.color
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(h * 0.34, h * 0.28)
    ctx.lineTo(h * 0.12, h * 0.5)
    ctx.lineTo(h * 0.34, h * 0.72)
    ctx.stroke()
    ctx.font = sans(600, size)
    ctx.fillStyle = this.color
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    ctx.fillText(this.text, h * 0.5, h * 0.67)
    const w = ctx.measureText(this.text).width
    penLine(ctx, h * 0.5, h * 0.5 + w, h * 0.84, this.v('ul'), this.color, 1.8)
  }
}

/** Escape closes whatever a stage has open, if the stage is away from home. */
export function escapeTo<V extends string>(s: Stage<V>, home: V) {
  if (typeof window === 'undefined') return
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && s.view !== home) s.go(home)
  })
}

/** Ink colour for handwritten labels drawn inside charts (not doors). */
export const NOTE = C.ink2
