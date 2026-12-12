import * as THREE from 'three'
import type { El, GazeHit } from './elements'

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
 * One live page: a canvas the size of the printed page, the elements drawn on it, and the
 * three.js texture the magazine maps onto the paper. The canvas is only redrawn and
 * re-uploaded when something on it changed.
 */
export class PageCanvas {
  canvas = document.createElement('canvas')
  ctx: CanvasRenderingContext2D
  readonly texture: THREE.CanvasTexture
  readonly elements: El[] = []
  private hovered: El | null = null
  private dirty = true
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

  /** Steps springs (and ambient motion, while visible). */
  update(dt: number, time: number, visible: boolean) {
    for (const el of this.elements) {
      if (el.step(dt)) this.dirty = true
      if (visible && el.ambient?.(time)) this.dirty = true
    }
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
  private build: { scale: number; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; next: number; stale: boolean } | null = null

  /** Asks for the page at `scale`; it arrives over the next frames via `progress()`. */
  requestScale(scale: number) {
    if (Math.abs((this.build?.scale ?? this.scale) - scale) < 0.01) return
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(PAGE_W * scale)
    canvas.height = Math.round(PAGE_H * scale)
    this.build = { scale, canvas, ctx: canvas.getContext('2d')!, next: -1, stale: false }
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
    do {
      ctx.setTransform(b.scale, 0, 0, b.scale, 0, 0)
      if (b.next === -1) this.background(ctx)
      else this.elements[b.next].render(ctx)
      b.next++
    } while (b.next < this.elements.length && performance.now() - start < budgetMs)
    if (b.next < this.elements.length) return false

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

  /** Redraws and re-uploads if anything changed. */
  render() {
    if (!this.dirty) return
    this.dirty = false
    if (this.build) this.build.stale = true
    const ctx = this.ctx
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    this.background(ctx)
    for (const el of this.elements) el.render(ctx)
    this.texture.needsUpdate = true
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
