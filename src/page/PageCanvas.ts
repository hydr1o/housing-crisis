import * as THREE from 'three'
import { overlaps, unite, type Box, type El, type GazeHit } from './elements'

/**
 * Page canvas size in px. Square pages: an open spread is 2:1, which fills a 16:9 screen edge
 * to edge, with the header above it and the toolbar below.
 */
export const PAGE_W = 1472
export const PAGE_H = 1472

export const INK = '#141518'
export const IVORY = '#F5F6F8'
export const DARK = '#2A2C30'

/** Running head and folio text and style; an issue sets these before building its pages. */
export const FOLIO = {
  section: 'Margins',
  edition: 'Notes on paper',
  brand: 'Margins',
  font: '600 19px "Libre Franklin"',
  ink: INK,
  muted: '#75787e',
  rule: '#d3d6db',
}

export interface PageOptions {
  /** Running header and numbered footer. Off for covers. */
  furniture?: boolean
  /** Opaque charcoal paper with ivory furniture. Light pages stay transparent so the paper grain shows. */
  dark?: boolean
  /** For screen readers and the plain view. */
  alt: string
  text: string
  /** Draws the issue's own running head and folio instead of the default furniture. */
  folio?: (ctx: CanvasRenderingContext2D, index: number) => void
}

/**
 * Sends a region of a page's canvas (in canvas pixels) to its texture on the GPU, in place.
 * False if it can't (the texture isn't on the GPU yet, or not at this size): the page then
 * re-uploads whole. Set by the app, which owns the renderer.
 */
export type RegionUpload = (page: PageCanvas, x: number, y: number, w: number, h: number) => boolean

/** Above this share of the page, a change redraws the whole page (it's no slower, and simpler). */
const PARTIAL_MAX = 0.45
/** The grid, per side, that tracks what's left to draw off screen when zoomed in. */
const TILES = 8
const PAGE: Box = { x: 0, y: 0, w: PAGE_W, h: PAGE_H }

/**
 * One live page: a canvas the size of the printed page, the elements drawn on it, and the
 * three.js texture the magazine maps onto the paper. The canvas is only redrawn and
 * re-uploaded when something on it changed, and then only the part that changed: the elements
 * that moved, where they were and where they are now, and whatever lies under and over them.
 */
export class PageCanvas {
  canvas = document.createElement('canvas')
  ctx: CanvasRenderingContext2D
  readonly texture: THREE.CanvasTexture
  readonly elements: El[] = []
  private hovered: El | null = null
  /** everything needs drawing (first draw, new size, new elements) */
  private dirty = true
  /** elements that changed since the last draw */
  private readonly changed = new Set<El>()
  /** where each element was last drawn on `canvas`, to clear it when it moves or fades */
  private readonly drawn = new Map<El, Box | null>()
  static uploadRegion: RegionUpload | null = null
  /** Development: after each partial redraw, compare with a whole redraw and report differences. */
  static verify = false
  /** Development: false redraws whole pages, as before partial redraws (to compare). */
  static partial = true
  /** Counters for profiling: whole and partial redraws, and the page area the partial ones covered. */
  static stats = { full: 0, partial: 0, area: 0 }
  private why = ''
  /** Texels per page unit. Elements always draw in page units (1068 × 1472). */
  scale = 1

  constructor(public readonly index: number, public readonly options: PageOptions) {
    this.canvas.width = PAGE_W
    this.canvas.height = PAGE_H
    this.ctx = this.canvas.getContext('2d')!
    this.texture = new THREE.CanvasTexture(this.canvas)
    this.texture.colorSpace = THREE.SRGBColorSpace
    // the library lays transparent artwork over its paper colour; premultiplied keeps edges clean
    this.texture.premultiplyAlpha = true
  }

  add(...elements: El[]) {
    this.elements.push(...elements)
    this.dirty = true
    return this
  }

  /** Topmost interactive element under a page point. */
  hitTest(x: number, y: number): El | null {
    for (let i = this.elements.length - 1; i >= 0; i--) {
      const el = this.elements[i]
      if (el.interaction && el.hit(x, y)) return el
    }
    return null
  }

  /** The nearest gaze target around a page point, within `slack` page units. */
  gazeTarget(x: number, y: number, slack: number): GazeHit | null {
    let best: GazeHit | null = null
    for (const el of this.elements) {
      const hit = el.gaze(x, y, slack)
      if (hit && (!best || hit.dist < best.dist)) best = hit
    }
    return best
  }

  /** Moves the pointer to a page point. Returns the cursor it asks for, or null. */
  pointer(x: number, y: number): string | null {
    const el = this.hitTest(x, y)
    this.setHovered(el)
    if (!el) return null
    el.interaction!.move?.(x - el.x, y - el.y)
    return el.interaction!.cursor ?? (el.interaction!.click ? 'pointer' : null)
  }

  leave() {
    this.setHovered(null)
  }

  /** Offers a wheel or pinch to the element under a page point. True if it took it. */
  wheel(x: number, y: number, e: { zoom?: number; pan?: [number, number] }): boolean {
    const el = this.hitTest(x, y)
    return !!el?.interaction?.wheel?.(x - el.x, y - el.y, e)
  }

  private dragging: El | null = null
  /** Offers a press to the element under a page point; true if it starts a drag there. */
  grab(x: number, y: number): boolean {
    const el = this.hitTest(x, y)
    this.dragging = el?.interaction?.grab?.(x - el.x, y - el.y) ? el : null
    return !!this.dragging
  }
  drag(x: number, y: number) {
    const el = this.dragging
    el?.interaction?.drag?.(x - el.x, y - el.y)
  }
  release() {
    this.dragging?.interaction?.release?.()
    this.dragging = null
  }

  /** Clicks a page point. Returns true if an element took it. */
  click(x: number, y: number): boolean {
    const el = this.hitTest(x, y)
    if (!el?.interaction?.click) return false
    // a click where the pointer last moved is the usual case, but a tap, or a click after a page
    // turn, comes with no move before it: tell the element where first, so it acts on the right part
    this.setHovered(el)
    el.interaction.move?.(x - el.x, y - el.y)
    el.interaction.click()
    // a click can change anything on the page (a door opening a view, a map opening): draw it
    // all afresh once, rather than trust every element to have said what it changed
    this.refresh()
    return true
  }

  private setHovered(el: El | null) {
    if (el === this.hovered) return
    if (this.hovered) {
      this.hovered.hovered = false
      this.hovered.interaction?.hover?.(false)
    }
    this.hovered = el
    if (el) {
      el.hovered = true
      el.interaction?.hover?.(true)
    }
  }

  /** When the page last came into view, in the `time` of update(): openings run from it. */
  visibleSince = 0
  private wasVisible = false
  /**
   * A page whose opening plays each time it comes into view: when it leaves, its clock is set to
   * "not yet" and its elements run once more, so the page is drawn back to its empty start while
   * nobody sees it, and never shows its last state for a frame on the way back.
   */
  resetWhenHidden = false
  /**
   * Past this share of the page a change redraws (and uploads) the whole page. A page whose one
   * large element changes alone each frame (a film) raises it, so only that element's region is
   * redrawn and sent to the GPU.
   */
  partialMax = PARTIAL_MAX

  /** Set each frame while a sheet is turning: a page leaving view may still be on the moving sheet. */
  static turning = false
  /** left view, and waiting for the turn to finish before it rewinds */
  private rewind = false

  /** Steps springs (and ambient motion, while visible). */
  update(dt: number, time: number, visible: boolean) {
    if (visible && !this.wasVisible) {
      this.visibleSince = time
      this.rewind = false
    }
    if (!visible && this.wasVisible && this.resetWhenHidden) this.rewind = true
    // rewound only once the turn is over and the page is truly out of sight, never on the moving sheet
    if (this.rewind && !visible && !PageCanvas.turning) {
      this.rewind = false
      this.visibleSince = Infinity
      for (const el of this.elements) if (el.ambient?.(time)) this.changed.add(el)
    }
    this.wasVisible = visible
    for (const el of this.elements) {
      if (el.step(dt)) this.changed.add(el)
      if (visible && el.ambient?.(time)) this.changed.add(el)
    }
  }

  /** Asks for a whole redraw on the next render(). */
  refresh() {
    this.dirty = true
  }

  /** Whether the next render() has anything to draw. */
  get pending() {
    return this.dirty || this.changed.size > 0
  }

  /**
   * Re-renders the page at another resolution: sharp when the reader zooms in, cheap when the
   * page is far away. The texture object stays the same (the magazine holds it); its GPU copy is
   * dropped and re-created at the new size.
   */
  setScale(scale: number) {
    if (Math.abs(scale - this.scale) < 0.01) return
    this.build = null
    this.scale = scale
    this.canvas.width = Math.round(PAGE_W * scale)
    this.canvas.height = Math.round(PAGE_H * scale)
    this.filtering()
    this.texture.dispose()
    this.dirty = true
  }

  /**
   * A re-render at another resolution, drawn offscreen a few elements per frame while the
   * current texture stays on the paper, then swapped in whole. Zooming sharpens without a
   * frame-long stall and without the page going blank.
   */
  private build: { scale: number; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; next: number; stale: boolean; area: Box | null } | null = null

  /** Asks for the page at `scale`; it arrives over the next frames via `progress()`. */
  requestScale(scale: number) {
    if (Math.abs((this.build?.scale ?? this.scale) - scale) < 0.01) return
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(PAGE_W * scale)
    canvas.height = Math.round(PAGE_H * scale)
    this.build = { scale, canvas, ctx: canvas.getContext('2d')!, next: -1, stale: false, area: null }
  }

  get building() {
    return this.build !== null
  }

  /** The resolution the page has, or is on its way to. */
  get targetScale() {
    return this.build?.scale ?? this.scale
  }

  /** Draws more of a pending re-render, for about `budgetMs`. Returns true when it swapped in. */
  progress(budgetMs: number): boolean {
    const b = this.build
    if (!b) return false
    const start = performance.now()
    const ctx = b.ctx
    if (b.next === -1 && this.view && this.view.w > 0) {
      // zoomed in: draw the tiles in view; the rest is marked stale at the swap and drawn as it
      // scrolls into view
      const t = PAGE_W / TILES
      const v = this.view
      const x0 = Math.floor(v.x / t) * t, y0 = Math.floor(v.y / t) * t
      b.area = { x: x0, y: y0, w: Math.min(PAGE_W, Math.ceil((v.x + v.w) / t) * t) - x0, h: Math.min(PAGE_H, Math.ceil((v.y + v.h) / t) * t) - y0 }
      ctx.save()
      ctx.beginPath()
      ctx.rect(b.area.x * b.scale, b.area.y * b.scale, b.area.w * b.scale, b.area.h * b.scale)
      ctx.clip()
    }
    do {
      ctx.setTransform(b.scale, 0, 0, b.scale, 0, 0)
      if (b.next === -1) this.background(ctx)
      else {
        const el = this.elements[b.next]
        const bb = b.area ? el.bounds(b.scale) : null
        if (!b.area || (bb && overlaps(bb, b.area))) el.render(ctx)
      }
      b.next++
    } while (b.next < this.elements.length && performance.now() - start < budgetMs)
    if (b.next < this.elements.length) return false
    if (b.area) ctx.restore()
    for (const el of this.elements) this.drawn.set(el, el.bounds(b.scale))
    this.stale.fill(0)
    this.staleCount = 0
    if (b.area) {
      // everything but the tiles drawn waits for its turn on screen
      this.markStale(PAGE)
      this.takeStale(b.area)
    }

    // done: the finished canvas becomes the page, and the texture re-uploads at its new size
    this.build = null
    this.canvas = b.canvas
    this.ctx = b.ctx
    this.scale = b.scale
    this.texture.image = b.canvas
    this.filtering()
    this.texture.dispose()
    this.texture.needsUpdate = true
    // anything that changed while it was being drawn gets one ordinary redraw at the new size
    if (b.stale) this.dirty = true
    return true
  }

  /**
   * Mipmaps only for small textures: big ones are seen magnified or near 1:1, where mipmaps
   * add nothing but a long generation step on every upload.
   */
  private filtering() {
    const mip = this.scale <= 1.5
    this.texture.generateMipmaps = mip
    this.texture.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter
  }

  /** Paper colour and running head: everything drawn before the elements. The furniture runs
   * in its own save/restore so its text settings never leak into the page. */
  private background(ctx: CanvasRenderingContext2D) {
    ctx.clearRect(0, 0, PAGE_W, PAGE_H)
    if (this.options.dark) {
      ctx.fillStyle = DARK
      ctx.fillRect(0, 0, PAGE_W, PAGE_H)
    }
    ctx.save()
    if (this.options.folio) this.options.folio(ctx, this.index)
    else if (this.options.furniture) this.furniture(ctx)
    ctx.restore()
  }

  /**
   * The part of the page on screen, in page units, or null for all of it. Zoomed in, a change is
   * only drawn where it can be seen; the rest of it is marked on a grid of tiles and drawn when
   * those tiles come into view. At high zoom a page is up to 4416 px square and the view shows a
   * fifth of it.
   */
  view: Box | null = null
  private readonly stale = new Uint8Array(TILES * TILES)
  private staleCount = 0

  private markStale(r: Box) {
    const t = PAGE_W / TILES
    const c0 = Math.max(0, Math.floor(r.x / t)), c1 = Math.min(TILES - 1, Math.floor((r.x + r.w) / t))
    const r0 = Math.max(0, Math.floor(r.y / t)), r1 = Math.min(TILES - 1, Math.floor((r.y + r.h) / t))
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const i = row * TILES + col
        if (!this.stale[i]) {
          this.stale[i] = 1
          this.staleCount++
        }
      }
    }
  }

  /** The stale tiles that `area` touches, as one box (whole tiles, so each is drawn once), now fresh. */
  private takeStale(area: Box, peek = false): Box | null {
    if (!this.staleCount) return null
    const t = PAGE_W / TILES
    let r: Box | null = null
    for (let i = 0; i < this.stale.length; i++) {
      if (!this.stale[i]) continue
      const tile = { x: (i % TILES) * t, y: Math.floor(i / TILES) * t, w: t, h: t }
      if (!overlaps(tile, area)) continue
      if (peek) return tile
      r = unite(r, tile)
      this.stale[i] = 0
      this.staleCount--
    }
    return r
  }

  /** Redraws and re-uploads what changed, if anything did. */
  render() {
    const view = this.view
    const waiting = this.staleCount > 0 && this.takeStale(view ?? PAGE, true) !== null
    if (!this.dirty && this.changed.size === 0 && !waiting) return
    if (this.build && (this.dirty || this.changed.size > 0)) this.build.stale = true
    // the region the changes touch: each changed element where it was and where it is now
    let r: Box | null = null
    if (this.dirty) r = PAGE
    else for (const el of this.changed) r = unite(unite(r, this.drawn.get(el) ?? null), el.bounds(this.scale))
    if (PageCanvas.verify) this.why = this.dirty ? 'everything' : [...this.changed].map((el) => el.constructor.name).join(', ')
    this.dirty = false
    this.changed.clear()
    if (view || this.staleCount) {
      if (r && view) this.markStale(r)
      r = unite(view ? null : r, this.takeStale(view ?? PAGE))
    }
    if (!r) return
    const x = Math.max(0, r.x)
    const y = Math.max(0, r.y)
    const w = Math.min(PAGE_W, r.x + r.w) - x
    const h = Math.min(PAGE_H, r.y + r.h) - y
    if (w <= 0 || h <= 0) return
    if (view || (PageCanvas.partial && w * h < this.partialMax * PAGE_W * PAGE_H)) {
      PageCanvas.stats.partial++
      PageCanvas.stats.area += (w * h) / (PAGE_W * PAGE_H)
      this.redrawRegion(x, y, w, h)
      return
    }
    PageCanvas.stats.full++
    const ctx = this.ctx
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    this.background(ctx)
    for (const el of this.elements) {
      this.drawn.set(el, el.bounds(this.scale))
      el.render(ctx)
    }
    this.texture.needsUpdate = true
  }

  /**
   * Redraws one region of the page (page units): clipped to it, the paper, then every element
   * that reaches into it, in order. Then sends just that region to the GPU.
   */
  private redrawRegion(x: number, y: number, w: number, h: number) {
    const s = this.scale
    // whole canvas pixels, with a pixel to spare for antialiasing
    const x0 = Math.max(0, Math.floor(x * s) - 1)
    const y0 = Math.max(0, Math.floor(y * s) - 1)
    const x1 = Math.min(this.canvas.width, Math.ceil((x + w) * s) + 1)
    const y1 = Math.min(this.canvas.height, Math.ceil((y + h) * s) + 1)
    const area = { x: x0 / s, y: y0 / s, w: (x1 - x0) / s, h: (y1 - y0) / s }
    const ctx = this.ctx
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.beginPath()
    ctx.rect(x0, y0, x1 - x0, y1 - y0)
    ctx.clip()
    ctx.setTransform(s, 0, 0, s, 0, 0)
    this.background(ctx)
    for (const el of this.elements) {
      const b = el.bounds(s)
      this.drawn.set(el, b)
      if (b && overlaps(b, area)) el.render(ctx)
    }
    ctx.restore()
    if (PageCanvas.verify) this.check(x0, y0, x1 - x0, y1 - y0)
    if (this.texture.image !== this.canvas || !PageCanvas.uploadRegion?.(this, x0, y0, x1 - x0, y1 - y0)) this.texture.needsUpdate = true
  }

  /** Development: draws the whole page afresh and reports where the partial redraws left it different. */
  private check(rx: number, ry: number, rw: number, rh: number) {
    const ref = document.createElement('canvas')
    ref.width = this.canvas.width
    ref.height = this.canvas.height
    // both read through fresh canvases with the same (accelerated) raster as the page's, so text
    // antialiasing matches, and the page's own canvas is never read back (that can make the
    // browser move it off the GPU)
    const rc = ref.getContext('2d')!
    rc.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    this.background(rc)
    for (const el of this.elements) el.render(rc)
    const copy = document.createElement('canvas')
    copy.width = ref.width
    copy.height = ref.height
    const cc = copy.getContext('2d')!
    cc.drawImage(this.canvas, 0, 0)
    const a = cc.getImageData(0, 0, ref.width, ref.height).data
    const b = rc.getImageData(0, 0, ref.width, ref.height).data
    let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1, n = 0
    for (let i = 0; i < a.length; i += 4) {
      if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) + Math.abs(a[i + 3] - b[i + 3]) > 24) {
        const p = i / 4
        const px = p % ref.width
        const py = (p - px) / ref.width
        x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); n++
      }
    }
    if (n > 150) {
      const s = this.scale
      const box = { x: x0 / s, y: y0 / s, w: (x1 - x0 + 1) / s, h: (y1 - y0 + 1) / s }
      const who = this.elements.filter((el) => { const bb = el.bounds(s); return bb && overlaps(bb, box) }).map((el) => el.constructor.name)
      const msg = `page ${this.index}: partial redraw differs at ${n} px, x ${Math.round(box.x)}–${Math.round(box.x + box.w)}, y ${Math.round(box.y)}–${Math.round(box.y + box.h)} (region ${Math.round(rx / s)},${Math.round(ry / s)} ${Math.round(rw / s)}×${Math.round(rh / s)} for ${this.why}); under: ${[...new Set(who)].join(', ')}`
      console.warn(msg)
      ;((globalThis as unknown as { __mismatch?: string[] }).__mismatch ??= []).push(msg)
      // the first few, as pictures: the page as partly redrawn (left) and as it should be (right)
      const shots = ((globalThis as unknown as { __mismatchShots?: string[] }).__mismatchShots ??= [])
      if (shots.length < 40) {
        const pad = 30
        const sx = Math.max(0, x0 - pad), sy = Math.max(0, y0 - pad)
        const sw = Math.min(ref.width - sx, x1 - x0 + 2 * pad), sh = Math.min(ref.height - sy, y1 - y0 + 2 * pad)
        const pic = document.createElement('canvas')
        pic.width = sw * 2 + 10
        pic.height = sh
        const pc = pic.getContext('2d')!
        pc.fillStyle = '#f0f'
        pc.fillRect(0, 0, pic.width, pic.height)
        pc.drawImage(copy, sx, sy, sw, sh, 0, 0, sw, sh)
        pc.drawImage(ref, sx, sy, sw, sh, sw + 10, 0, sw, sh)
        shots.push(msg + '|' + pic.toDataURL('image/png'))
      }
      // put the page right, so one mismatch isn't reported again and again
      this.ctx.save()
      this.ctx.setTransform(1, 0, 0, 1, 0, 0)
      this.ctx.globalCompositeOperation = 'copy'
      this.ctx.drawImage(ref, 0, 0)
      this.ctx.restore()
      this.texture.needsUpdate = true
    }
  }

  /**
   * Running head and folio, mirrored per side like a printed magazine: section on the left
   * page's outer edge, edition on the right's; page numbers on the outer corners.
   */
  private furniture(target: CanvasRenderingContext2D) {
    const ctx = target as CanvasRenderingContext2D & { letterSpacing: string }
    const fg = this.options.dark ? IVORY : FOLIO.ink
    const muted = this.options.dark ? IVORY : FOLIO.muted
    const left = this.index % 2 === 1
    const outer = left ? 108 : 960
    const inner = left ? 960 : 108
    ctx.save()
    ctx.font = FOLIO.font
    ctx.letterSpacing = '3px'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = muted
    ctx.textAlign = left ? 'left' : 'right'
    ctx.fillText((left ? FOLIO.section : FOLIO.edition).toUpperCase(), outer, 118)
    ctx.fillStyle = FOLIO.rule
    ctx.fillRect(108, 136, 852, 2)
    ctx.fillRect(108, 1376, 852, 2)
    ctx.fillStyle = fg
    ctx.fillText(String(this.index + 1), outer, 1414)
    ctx.fillStyle = muted
    ctx.textAlign = left ? 'right' : 'left'
    ctx.fillText(FOLIO.brand.toUpperCase(), inner, 1414)
    ctx.restore()
  }
}
