import { Spring } from './spring'

export interface Box {
  x: number
  y: number
  w: number
  h: number
}

/** The smallest box holding both (either may be null). */
export function unite(a: Box | null, b: Box | null): Box | null {
  if (!a) return b
  if (!b) return a
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
}

export const overlaps = (a: Box, b: Box) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h

/** The alpha the element being drawn starts at (its own fade); see alpha(). */
let drawingAlpha = 1
/**
 * An alpha for use inside draw(): `ctx.globalAlpha = alpha(0.4)` keeps the element's own fade,
 * where `ctx.globalAlpha = 0.4` would throw it away (and show a fading element at full strength).
 */
export const alpha = (a: number) => drawingAlpha * a

export interface Interaction {
  /** CSS cursor while over the element. Defaults to `pointer` when it has `click`. */
  cursor?: string
  hover?(on: boolean): void
  /** The pointer moved while over the element, in page units relative to its box. */
  move?(x: number, y: number): void
  click?(): void
  /**
   * A wheel or pinch over the element, at a point relative to its box: zoom by `zoom` (> 1 in),
   * or scroll by `pan` page units. Returns true if the element took it (the magazine then doesn't).
   */
  wheel?(x: number, y: number, e: { zoom?: number; pan?: [number, number] }): boolean
  /** A press that may start a drag; true if the element takes it. Then drag() follows, then release(). */
  grab?(x: number, y: number): boolean
  drag?(x: number, y: number): void
  release?(): void
}

type Values = Record<string, number>

/** What an element offers the eye tracker at a point: an id (stable per target), its keys, how far off. */
export interface GazeHit {
  id: string
  keys: string[]
  /** distance from the target in page units; 0 = on it */
  dist: number
}

/**
 * Animated channels every element understands. Anything else (`swipe`, `arrow`, `t`…) is a
 * custom channel a subclass reads with `v()`.
 *   tx, ty   offset in page px        rot, wobble  degrees (added together)
 *   scale    about the pivot          lift         0–1, grows the drop shadow
 *   opacity  0–1
 */
const DEFAULTS: Values = { scale: 1, opacity: 1, draw: 1 }
const MASK_CELL = 6

/**
 * Something drawn on a page: a position in page pixels (1068 × 1472), springs for its animated
 * channels, and optional interaction. Subclasses draw in local coordinates, 0…w × 0…h.
 */
export abstract class El {
  x: number
  y: number
  w: number
  h: number
  /** Pivot for rotation and scale, as a fraction of the box. */
  origin: [number, number] = [0.5, 0.5]
  /** Resting drop-shadow strength, 0–1. Cutouts sit a little above the paper. */
  shadow = 0
  /**
   * How far (page units) the drawing may reach outside the box: labels hung off a chart, a
   * tooltip, a glow. A page redraws only the part of itself that changed, so ink outside
   * box + bleed would be left behind when the element moves or fades. `Infinity`: the whole page.
   */
  bleed = 8
  hitArea: 'rect' | 'circle' = 'rect'
  hitPad = 0
  interaction?: Interaction
  /** Called each frame while the page is visible. Return true if it changed anything. */
  ambient?: (time: number) => boolean
  hovered = false

  private readonly springs = new Map<string, Spring>()
  private readonly rest: Values = {}

  constructor(box: Box) {
    this.x = box.x
    this.y = box.y
    this.w = box.w
    this.h = box.h
  }

  private spring(name: string): Spring {
    let s = this.springs.get(name)
    if (!s) {
      s = new Spring(this.v(name))
      this.springs.set(name, s)
    }
    return s
  }

  /** Current value of a channel. */
  v(name: string): number {
    return this.springs.get(name)?.value ?? this.rest[name] ?? DEFAULTS[name] ?? 0
  }

  /** Sets channels immediately and makes them the resting pose. */
  pose(values: Values): this {
    Object.assign(this.rest, values)
    this.set(values)
    return this
  }

  /** Sets channels immediately, without animating. */
  set(values: Values): this {
    for (const [k, value] of Object.entries(values)) {
      const s = this.spring(k)
      if (s.value !== value) this.stale = true
      s.value = s.target = value
      s.velocity = 0
    }
    return this
  }

  /** Animates channels to absolute values. */
  to(values: Values, stiffness = 170, damping = 0.75): this {
    for (const [k, value] of Object.entries(values)) {
      const s = this.spring(k)
      s.target = value
      s.stiffness = stiffness
      s.damping = damping
    }
    return this
  }

  /** Animates channels to the resting pose plus `delta` (on), or back to the pose (off). */
  nudge(delta: Values, on: boolean, stiffness?: number, damping?: number): this {
    const values: Values = {}
    for (const [k, d] of Object.entries(delta)) values[k] = (this.rest[k] ?? DEFAULTS[k] ?? 0) + (on ? d : 0)
    return this.to(values, stiffness, damping)
  }

  /** Target a channel is heading to. */
  target(name: string): number {
    return this.springs.get(name)?.target ?? this.v(name)
  }

  on(interaction: Interaction): this {
    this.interaction = interaction
    return this
  }

  private stale = false

  /**
   * Where the element draws now, in page units: its box as the channels place it (offset,
   * rotation, scale), plus `bleed` and its drop shadow. Null while it's invisible. `scale` is the
   * page's texels per unit: canvas shadows are measured in texels, not page units.
   */
  bounds(scale: number): Box | null {
    if (this.v('opacity') <= 0) return null
    if (this.bleed === Infinity) return { x: -1e5, y: -1e5, w: 2e5, h: 2e5 }
    const [ox, oy] = this.origin
    const k = this.v('scale')
    const cx = this.x + this.w * ox + this.v('tx')
    const cy = this.y + this.h * oy + this.v('ty')
    const a = ((this.v('rot') + this.v('wobble')) * Math.PI) / 180
    const cos = Math.cos(a) * k
    const sin = Math.sin(a) * k
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (const [lx, ly] of [[0, 0], [this.w, 0], [0, this.h], [this.w, this.h]]) {
      const dx = lx - this.w * ox
      const dy = ly - this.h * oy
      const px = cx + dx * cos - dy * sin
      const py = cy + dx * sin + dy * cos
      x0 = Math.min(x0, px)
      y0 = Math.min(y0, py)
      x1 = Math.max(x1, px)
      y1 = Math.max(y1, py)
    }
    let pad = this.bleed * Math.max(1, Math.abs(k))
    const lift = Math.max(0, this.v('lift'))
    if (this.shadow > 0 || lift > 0) pad += (1.5 * (6 + 30 * lift) + 3 + 18 * lift) / Math.max(0.25, scale)
    return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad }
  }

  /** Asks for a redraw on the next frame even if no channel moves (e.g. what it shows changed). */
  invalidate() {
    this.stale = true
  }

  step(dt: number): boolean {
    let moved = this.stale
    this.stale = false
    for (const s of this.springs.values()) moved = s.step(dt) || moved
    return moved
  }

  /**
   * Hit test against the resting pose (rotation and scale included), so an element sliding
   * away on hover doesn't flicker in and out of it.
   */
  hit(px: number, py: number): boolean {
    const [ox, oy] = this.origin
    const cx = this.x + this.w * ox + (this.rest.tx ?? 0)
    const cy = this.y + this.h * oy + (this.rest.ty ?? 0)
    const a = (-(this.rest.rot ?? 0) * Math.PI) / 180
    const s = this.rest.scale ?? 1
    const dx = px - cx
    const dy = py - cy
    const lx = (dx * Math.cos(a) - dy * Math.sin(a)) / s + this.w * ox
    const ly = (dx * Math.sin(a) + dy * Math.cos(a)) / s + this.h * oy
    const p = this.hitPad
    if (this.hitArea === 'circle') return Math.hypot(lx - this.w / 2, ly - this.h / 2) <= Math.min(this.w, this.h) / 2 + p
    if (lx < -p || lx > this.w + p || ly < -p || ly > this.h + p) return false
    return this.solid(lx, ly)
  }

  /** The gaze target at a page point, within `slack` page units; most elements have none. */
  gaze(_x: number, _y: number, _slack: number): GazeHit | null {
    return null
  }

  /** Whether a local point is part of the element. Cutouts check their alpha. */
  protected solid(_lx: number, _ly: number): boolean {
    return true
  }

  private failed = false

  render(ctx: CanvasRenderingContext2D) {
    const opacity = this.v('opacity')
    if (opacity <= 0) return
    const [ox, oy] = this.origin
    const scale = this.v('scale')
    ctx.save()
    ctx.globalAlpha *= Math.min(1, opacity)
    const outer = drawingAlpha
    drawingAlpha = ctx.globalAlpha
    ctx.translate(this.x + this.w * ox + this.v('tx'), this.y + this.h * oy + this.v('ty'))
    ctx.rotate(((this.v('rot') + this.v('wobble')) * Math.PI) / 180)
    ctx.scale(scale, scale)
    ctx.translate(-this.w * ox, -this.h * oy)
    const lift = Math.max(0, this.v('lift'))
    if (this.shadow > 0 || lift > 0) {
      ctx.shadowColor = `rgba(16, 20, 28, ${0.16 * this.shadow + 0.2 * lift})`
      ctx.shadowBlur = 6 + 30 * lift
      ctx.shadowOffsetX = 2 + 8 * lift
      ctx.shadowOffsetY = 3 + 18 * lift
    }
    try {
      this.draw(ctx)
    } catch (e) {
      // one element failing must not stop the rest of the page drawing (or freeze it on its last
      // picture): report it once, and carry on
      if (!this.failed) console.error(`${this.constructor.name} failed to draw`, e)
      this.failed = true
    } finally {
      drawingAlpha = outer
      ctx.restore()
    }
  }

  protected abstract draw(ctx: CanvasRenderingContext2D): void
}

/**
 * Pre-rendered artwork: a photo cutout, torn paper, a disk. Several images crossfade through
 * the `t` channel (0 → first, 1 → second, …), so a click can change its paper colour.
 */
export class Art extends El {
  private step_ = 0

  constructor(box: Box, public images: CanvasImageSource[], shadow = 0) {
    super(box)
    this.shadow = shadow
  }

  /** Crossfades to the next image. */
  cycle() {
    this.step_ += 1
    return this.to({ t: this.step_ }, 120, 1)
  }

  private mask?: { data: Uint8ClampedArray; w: number; h: number }

  /** Hover follows the cutout's shape, not its box: sample a coarse alpha mask. */
  protected solid(lx: number, ly: number) {
    if (!this.mask) {
      const w = Math.max(1, Math.ceil(this.w / MASK_CELL))
      const h = Math.max(1, Math.ceil(this.h / MASK_CELL))
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      const ctx = c.getContext('2d', { willReadFrequently: true })!
      ctx.drawImage(this.images[0], 0, 0, w, h)
      this.mask = { data: ctx.getImageData(0, 0, w, h).data, w, h }
    }
    const { data, w, h } = this.mask
    const mx = Math.min(w - 1, Math.max(0, Math.floor(lx / MASK_CELL)))
    const my = Math.min(h - 1, Math.max(0, Math.floor(ly / MASK_CELL)))
    return data[(my * w + mx) * 4 + 3] > 24
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const n = this.images.length
    const t = this.v('t')
    const i = Math.floor(t)
    const f = t - i
    const at = (k: number) => this.images[((k % n) + n) % n]
    ctx.drawImage(at(i), 0, 0, this.w, this.h)
    if (n > 1 && f > 0.002) {
      ctx.shadowColor = 'transparent'
      ctx.globalAlpha *= f
      ctx.drawImage(at(i + 1), 0, 0, this.w, this.h)
    }
  }
}

export interface TextStyle {
  text: string
  /** CSS font shorthand, e.g. `800 140px "Inter Tight"`. */
  font: string
  lineHeight: number
  color: string
  /** Letter spacing in px (negative tightens). */
  tracking?: number
  align?: CanvasTextAlign
  /** Second text the `mix` channel crossfades to. */
  alt?: string
  /** Marker swipe behind each line, grown by the `swipe` channel. */
  highlight?: string
  /** Flat label background behind the whole box. */
  background?: string
}

/** Wrapped text. Honours explicit line breaks. */
export class Text extends El {
  constructor(box: Box, public style: TextStyle) {
    super(box)
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const s = this.style
    ctx.shadowColor = 'transparent'
    if (s.background) {
      ctx.fillStyle = s.background
      ctx.fillRect(0, 0, this.w, this.h)
    }
    ctx.font = s.font
    ctx.textBaseline = 'top'
    ctx.textAlign = s.align ?? 'left'
    ;(ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${s.tracking ?? 0}px`
    const pad = s.background ? 14 : 0
    const mix = Math.min(1, Math.max(0, this.v('mix')))
    const base = ctx.globalAlpha
    this.lines(ctx, s.text, mix < 1 ? base * (1 - mix) : 0, pad, true)
    if (s.alt && mix > 0) this.lines(ctx, s.alt, base * mix, pad, false)
    ctx.globalAlpha = base
  }

  private lines(ctx: CanvasRenderingContext2D, text: string, alpha: number, pad: number, marker: boolean) {
    if (alpha <= 0) return
    const s = this.style
    const x = s.align === 'right' ? this.w - pad : s.align === 'center' ? this.w / 2 : pad
    const swipe = this.v('swipe')
    wrap(ctx, text, this.w - pad * 2).forEach((line, i) => {
      const y = pad + i * s.lineHeight
      if (marker && s.highlight && swipe > 0.001) {
        const width = ctx.measureText(line).width
        ctx.globalAlpha = 1
        ctx.fillStyle = s.highlight
        ctx.fillRect(x - 10, y + s.lineHeight * 0.06, (width + 20) * swipe, s.lineHeight * 0.92)
      }
      ctx.globalAlpha = alpha
      ctx.fillStyle = s.color
      ctx.fillText(line, x, y)
    })
  }
}

const wrapCache = new Map<string, string[]>()

/** Greedy word wrap, cached per font + width + text. */
export function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const key = `${ctx.font}|${width}|${text}`
  const hit = wrapCache.get(key)
  if (hit) return hit
  const out: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(' ')) {
      const next = line ? `${line} ${word}` : word
      if (line && ctx.measureText(next).width > width) {
        out.push(line)
        line = word
      } else line = next
    }
    out.push(line)
  }
  wrapCache.set(key, out)
  return out
}

/**
 * A hand-drawn pencil line through page points. The `draw` channel (0–1) is how much of it is
 * drawn, so it can draw itself on.
 */
export class Pencil extends El {
  private readonly points: [number, number][]
  private readonly length: number

  constructor(points: [number, number][], public color: string, public width = 2.4) {
    const xs = points.map((p) => p[0])
    const ys = points.map((p) => p[1])
    const x = Math.min(...xs) - width
    const y = Math.min(...ys) - width
    super({ x, y, w: Math.max(...xs) + width - x, h: Math.max(...ys) + width - y })
    this.points = points.map(([px, py]) => [px - x, py - y])
    let length = 0
    for (let i = 1; i < this.points.length; i++) {
      length += Math.hypot(this.points[i][0] - this.points[i - 1][0], this.points[i][1] - this.points[i - 1][1])
    }
    this.length = length
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const drawn = Math.min(1, this.v('draw'))
    if (drawn <= 0.001) return
    ctx.shadowColor = 'transparent'
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = this.color
    ctx.setLineDash([this.length * drawn, this.length + 10])
    const pass = (width: number, alpha: number, dx: number, dy: number) => {
      ctx.lineWidth = width
      ctx.globalAlpha *= alpha
      ctx.beginPath()
      const p = this.points
      ctx.moveTo(p[0][0] + dx, p[0][1] + dy)
      for (let i = 1; i < p.length - 1; i++) {
        ctx.quadraticCurveTo(p[i][0] + dx, p[i][1] + dy, (p[i][0] + p[i + 1][0]) / 2 + dx, (p[i][1] + p[i + 1][1]) / 2 + dy)
      }
      ctx.lineTo(p[p.length - 1][0] + dx, p[p.length - 1][1] + dy)
      ctx.stroke()
    }
    const base = ctx.globalAlpha
    pass(this.width, 0.82, 0, 0)
    ctx.globalAlpha = base
    pass(this.width * 0.5, 0.45, 0.8, 0.6)
  }
}

/** A filled dot. */
export class Dot extends El {
  constructor(cx: number, cy: number, r: number, public color: string) {
    super({ x: cx - r, y: cy - r, w: r * 2, h: r * 2 })
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = this.color
    ctx.beginPath()
    ctx.arc(this.w / 2, this.h / 2, this.w / 2, 0, Math.PI * 2)
    ctx.fill()
  }
}
