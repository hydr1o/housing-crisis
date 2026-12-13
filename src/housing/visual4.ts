import * as d3 from 'd3'
import { El } from '../page/elements'
import { C, sans, serif } from './canvas/theme'
import { draftWord } from './chapters'

/**
 * Visual 4, the grid block: the pieces of its left page. A photograph of power pylons at dusk
 * fills the page (scripts/images/grid.py cuts it to the square), and the chapter's label sits on
 * its sky in white.
 */

type Box = { x: number; y: number; w: number; h: number }

export const WHITE = '#FFFFFF'

/** The photo, edge to edge: its box is the whole page. */
export class GridPhoto extends El {
  private img: HTMLImageElement | null = null
  constructor(box: Box) {
    super(box)
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      this.img = img
      this.invalidate()
    }
    img.src = import.meta.env.BASE_URL + 'images/grid-left.webp'
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!this.img) return
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.img, 0, 0, this.w, this.h)
  }
}

/** "chapter one" and the drafted BACKGROUND, as on visual 1's ChapterLabel, in one colour. */
export class ChapterLabelOn extends El {
  constructor(box: Box, private color = WHITE) {
    super(box)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const font = `600 22px "Antonio"`
    const baseline = 22
    ctx.font = font
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = this.color
    ctx.fillText('chapter one', 0, baseline)
    const w = ctx.measureText('chapter one ').width
    const cap = ctx.measureText('h').actualBoundingBoxAscent
    draftWord(ctx, 'BACKGROUND', w + 6, baseline, cap, 0.08, { 7: 0.16, 8: 0.16 })
    ctx.strokeStyle = this.color
    ctx.lineWidth = 1.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke()
  }
}

// --- the right page ------------------------------------------------------------------------------

/** Full, with a waiting list: one red across the page. Room on the grid: greys. */
export const RED = '#c8432b'
const CLASS_COLOR: Record<number, string> = {
  3: RED, // shortage, with a waiting list
  2: '#eba795', // waiting list while it is studied
  1: '#c3c7ce', // limited room
  0: '#dde0e5', // room
  [-1]: '#eceef1', // no data
}

function label(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
  ctx.font = font
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = color
  ctx.fillText(s, x, y)
}

const fmt = d3.format(',')
/** A found postcode's dot: seconds to grow, and to shrink back once its postcode is erased. */
const GROW = 0.6
const SHRINK = 0.9
const pct = (v: number) => `${Math.round(v * 100)}%`

/** public/data/v4-grid.json, from scripts/data/grid-map.py */
type Grid = {
  date: string
  step: number
  cols: number
  rows: number
  dots: number[]
  land: Record<string, number>
  relief: Record<string, number>
  /** postcode search: four digits -> [col, row, class, year solved (0: none), index into names] */
  pc4: Record<string, [number, number, number, number, number]>
  names: string[]
}
let grid: Grid | null = null
let loading: Promise<void> | null = null
const waiting = new Set<El>()
function load(el: El) {
  waiting.add(el)
  loading ??= fetch(import.meta.env.BASE_URL + 'data/v4-grid.json')
    .then((r) => r.json())
    .then((g: Grid) => {
      grid = g
      for (const e of waiting) e.invalidate()
    })
}

// --- the postcode search ---------------------------------------------------------------------

type Hit = { code: string; col: number; row: number; cls: number; year: number; town: string }

/** What the reader typed, and the area it found. `start` is set on the first frame that shows it. */
const search = { text: '', focused: false, hit: null as Hit | null, missing: false, version: 0, start: -1, released: false, end: -1 }
const watchers = new Set<El>()
function changed() {
  search.version++
  for (const e of watchers) e.invalidate()
}

function setText(raw: string) {
  const text = raw.toUpperCase().replace(/[^0-9A-Z]/g, '').slice(0, 6)
  search.text = text
  const code = text.slice(0, 4)
  const got = /^\d{4}$/.test(code) && grid ? grid.pc4[code] : undefined
  // the last area found stays, circle and all, while the reader edits; only a new valid code
  // replaces it (Escape clears it)
  if (got && (code !== search.hit?.code || search.released)) {
    search.hit = { code, col: got[0], row: got[1], cls: got[2], year: got[3], town: grid!.names[got[4]] }
    search.start = -1
    search.released = false
    search.end = -1
  }
  // the circle stays large while its postcode is in the field; erased, it shrinks back
  if (!got && search.hit && !search.released) {
    search.released = true
    search.end = -1
  }
  search.missing = text.length >= 4 && !got
  changed()
}

/** The page is a canvas, so the keys go to a real input kept out of sight; the canvas draws it. */
let input: HTMLInputElement | null = null
function field() {
  if (input) return input
  input = document.createElement('input')
  Object.assign(input, { type: 'text', maxLength: 7, autocomplete: 'postal-code', spellcheck: false })
  input.setAttribute('aria-label', 'Your postcode')
  input.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;pointer-events:none;'
  input.addEventListener('input', () => setText(input!.value))
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') input!.blur()
    if (e.key === 'Escape') {
      input!.value = ''
      search.hit = null
      setText('')
      input!.blur()
    }
  })
  input.addEventListener('focus', () => ((search.focused = true), changed()))
  input.addEventListener('blur', () => ((search.focused = false), changed()))
  document.body.append(input)
  return input
}

/** The search box's layout, shared with the map, which draws the line from the result to the dot. */
const FIELD_Y = 26
const FIELD_H = 46
const FIELD_W = 230
const ROW_Y = FIELD_Y + FIELD_H + 36
const ROW_FONT = sans(700, 16)
/** Where the search box sits, relative to the map's box (magazine.ts places both). */
export const SEARCH_AT = { x: 0, y: 196 }

const STATUS: Record<number, string> = {
  3: 'Full, with a waiting list',
  2: 'Waiting list, being studied',
  1: 'Limited room, no waiting list',
  0: 'Room on the grid',
  [-1]: 'No data',
}

/** "Check your postcode": a field drawn on the page, and what the grid there is like. */
export class PostcodeSearch extends El {
  private blink = -1
  constructor(box: Box) {
    super(box)
    load(this)
    watchers.add(this)
    this.interaction = { cursor: 'text', click: () => field().focus({ preventScroll: true }) }
    // the caret blinks while the field has the keys
    this.ambient = (time) => {
      const b = search.focused ? Math.floor(time * 2) % 2 : -1
      if (b === this.blink) return false
      this.blink = b
      return true
    }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    label(ctx, 'Check your postcode', 0, 14, sans(600, 15), C.ink)
    const fw = FIELD_W
    const fy = FIELD_Y
    const fh = FIELD_H
    ctx.fillStyle = '#fff'
    ctx.beginPath()
    ctx.roundRect(0, fy, fw, fh, 9)
    ctx.fill()
    ctx.strokeStyle = search.focused ? C.ink : 'rgba(70, 90, 125, 0.35)'
    ctx.lineWidth = search.focused ? 1.6 : 1
    ctx.stroke()
    const shown = search.text.length > 4 ? `${search.text.slice(0, 4)} ${search.text.slice(4)}` : search.text
    const font = sans(600, 20)
    if (shown) label(ctx, shown, 16, fy + 30, font, C.ink)
    else label(ctx, 'e.g. 1012 AB', 16, fy + 30, sans(400, 19), C.axis)
    if (search.focused && this.blink === 0) {
      ctx.font = font
      ctx.fillStyle = C.ink
      ctx.fillRect(16 + (shown ? ctx.measureText(shown).width + 2 : 0), fy + 12, 1.6, 23)
    }
    const h = search.hit
    if (search.missing) {
      label(ctx, 'No postcode area found', 0, fy + fh + 36, sans(500, 14.5), C.ink3)
    } else if (h) {
      ctx.fillStyle = CLASS_COLOR[h.cls]
      ctx.beginPath()
      ctx.arc(7, fy + fh + 30, 7, 0, Math.PI * 2)
      ctx.fill()
      label(ctx, `${h.code}, ${h.town}`, 22, ROW_Y, ROW_FONT, C.ink)
      label(ctx, STATUS[h.cls], 22, fy + fh + 58, sans(500, 14.5), h.cls >= 2 ? RED : C.ink2)
      if (h.cls >= 2) label(ctx, h.year ? `Fix expected in ${h.year}` : 'No fix date yet', 22, fy + fh + 78, sans(400, 14.5), C.ink2)
    }
  }
}

/** The dots' extent, in grid cells. */
function extent(g: Grid) {
  let [c0, r0, c1, r1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = 0; i < g.dots.length; i += 4) {
    c0 = Math.min(c0, g.dots[i]); c1 = Math.max(c1, g.dots[i])
    r0 = Math.min(r0, g.dots[i + 1]); r1 = Math.max(r1, g.dots[i + 1])
  }
  return { c0, r0, cols: c1 - c0 + 1, rows: r1 - r0 + 1 }
}

/**
 * The Netherlands as a field of dots, one every 2 km, coloured by how full the regional grid is for
 * a new user there. The country's red share sits large in the North Sea corner.
 */
export class GridMap extends El {
  private now = 0
  private seen = -1
  constructor(box: Box) {
    super(box)
    load(this)
    watchers.add(this)
    // a found postcode grows and blinks for a moment, then stays large
    this.ambient = (time) => {
      this.now = time
      if (search.hit && search.start < 0) search.start = time
      if (search.released && search.end < 0) search.end = time
      const busy = search.hit !== null && (time - search.start < GROW || (search.released && time - search.end < SHRINK))
      if (busy || search.version !== this.seen) {
        this.seen = search.version
        return true
      }
      return false
    }
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!grid) return
    const { c0, r0, cols, rows } = extent(grid)
    const pitch = Math.min(this.w / cols, this.h / rows)
    const ox = this.w - cols * pitch
    const r = pitch * 0.44
    const d = grid.dots
    for (const cls of [-1, 0, 1, 2, 3]) {
      ctx.fillStyle = CLASS_COLOR[cls]
      ctx.beginPath()
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 2] !== cls) continue
        const x = ox + (d[i] - c0 + 0.5) * pitch
        const y = (d[i + 1] - r0 + 0.5) * pitch
        ctx.moveTo(x + r, y)
        ctx.arc(x, y, r, 0, Math.PI * 2)
      }
      ctx.fill()
    }
    const h = search.hit
    if (h && search.start >= 0) {
      const t = Math.max(0, this.now - search.start)
      const x = ox + (h.col - c0 + 0.5) * pitch
      const y = (h.row - r0 + 0.5) * pitch
      // grows smoothly and stays large while its postcode is in the field; erased, it eases back
      // to an ordinary dot, still ringed
      const up = 1 - (1 - Math.min(1, t / GROW)) ** 3
      const d = search.released && search.end >= 0 ? Math.min(1, Math.max(0, (this.now - search.end) / SHRINK)) : 0
      const down = d < 0.5 ? 4 * d ** 3 : 1 - (-2 * d + 2) ** 3 / 2
      const R = r + r * 4 * up * (1 - down)
      // the line from the result row to the dot: drawn out as the dot grows, drawn back as it shrinks
      const reach = up * (1 - down)
      if (reach > 0.001) {
        ctx.font = ROW_FONT
        const sx = SEARCH_AT.x + 22 + ctx.measureText(`${h.code}, ${h.town}`).width + 10
        const sy = SEARCH_AT.y + ROW_Y - 5
        // out to the right, clear of the field, then straight to the dot
        const kx = Math.max(sx, SEARCH_AT.x + FIELD_W + 24)
        const dx = x - kx
        const dy = y - sy
        const len = Math.hypot(dx, dy)
        const end = Math.max(0, len - R - 4)
        const total = kx - sx + end
        const run = total * reach
        const pts: [number, number][] = [[sx, sy], [Math.min(kx, sx + run), sy]]
        if (run > kx - sx) {
          const t2 = run - (kx - sx)
          pts.push([kx + (dx / len) * t2, sy + (dy / len) * t2])
        }
        ctx.globalAlpha = Math.min(1, reach * 1.5)
        ctx.lineCap = 'round'
        ctx.lineJoin = 'round'
        // a paper edge under the ink, so the line reads across the dots
        for (const [color, width] of [['#fff', 4.5], [C.ink, 1.4]] as const) {
          ctx.strokeStyle = color
          ctx.lineWidth = width
          ctx.beginPath()
          pts.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)))
          ctx.stroke()
        }
        ctx.beginPath()
        ctx.arc(sx, sy, 2.5, 0, Math.PI * 2)
        ctx.fillStyle = C.ink
        ctx.fill()
        ctx.globalAlpha = 1
      }
      ctx.beginPath()
      ctx.arc(x, y, R + 1.5 + 2 * up * (1 - down), 0, Math.PI * 2)
      ctx.fillStyle = '#fff'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(x, y, R, 0, Math.PI * 2)
      ctx.fillStyle = CLASS_COLOR[h.cls]
      ctx.fill()
      ctx.strokeStyle = C.ink
      ctx.lineWidth = 1 + up * (1 - down)
      ctx.stroke()
    }
    // the headline, in the sea
    label(ctx, pct(grid.land['3']), 0, 96, sans(800, 104), RED)
    label(ctx, 'of the land is full', 4, 130, sans(600, 19), C.ink)
    label(ctx, 'for new users, with a waiting list', 4, 154, sans(400, 16), C.ink2)
  }
}

/** The legend: four classes in a row, as dots. */
export class GridKey extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    const items: [number, string][] = [
      [3, 'Full, waiting list'],
      [2, 'Waiting list, being studied'],
      [1, 'Limited room'],
      [0, 'Room'],
    ]
    let x = 0
    for (const [cls, s] of items) {
      ctx.fillStyle = CLASS_COLOR[cls]
      ctx.beginPath()
      ctx.arc(x + 6, 10, 6, 0, Math.PI * 2)
      ctx.fill()
      label(ctx, s, x + 18, 15, sans(500, 14), C.ink2)
      ctx.font = sans(500, 14)
      x += 18 + ctx.measureText(s).width + 28
    }
  }
}

/**
 * How the red clears if every plan holds: the share of the land still full at the start of each
 * year, by the year the operators expect each area's shortage to be solved. What is left at the
 * end has no date.
 */
export class Relief extends El {
  constructor(box: Box) {
    super(box)
    load(this)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    if (!grid) return
    const land = grid.dots.length / 4
    const rel = grid.relief
    const first = 2026
    const last = 2036
    // share of the land still full at the start of each year
    const steps: [number, number][] = []
    let left = Object.values(rel).reduce((a, b) => a + b, 0)
    for (let y = first; y <= last + 1; y++) {
      steps.push([y, left / land])
      left -= rel[String(y)] ?? 0
    }
    const at = (y: number) => steps.find((s) => s[0] === y)![1]
    const axis = 44
    const x = d3.scaleLinear([first, last + 1], [axis, this.w - 130])
    const top = 74
    const base = this.h - 26
    const yv = d3.scaleLinear([0, 0.6], [base, top])

    label(ctx, 'How the full land shrinks, if every plan holds', 0, 13, sans(600, 14), C.ink)
    label(ctx, 'Share of the land still full, by the year the operators expect to fix each area', 0, 31, sans(400, 13), C.ink3)

    // gridlines and their scale
    for (const v of [0.2, 0.4]) {
      ctx.fillStyle = C.grid
      ctx.fillRect(axis, yv(v) - 0.5, x(last + 1) - axis, 1)
      label(ctx, pct(v), axis - 8, yv(v) + 4, sans(400, 12), C.ink3, 'right')
    }
    label(ctx, '0', axis - 8, base + 4, sans(400, 12), C.ink3, 'right')

    ctx.beginPath()
    ctx.moveTo(x(first), base)
    for (let i = 0; i < steps.length - 1; i++) {
      ctx.lineTo(x(steps[i][0]), yv(steps[i][1]))
      ctx.lineTo(x(steps[i + 1][0]), yv(steps[i][1]))
    }
    ctx.lineTo(x(last + 1), base)
    ctx.closePath()
    ctx.fillStyle = RED
    ctx.fill()
    // the gridlines again, over the red, as paper hairlines
    for (const v of [0.2, 0.4]) {
      ctx.fillStyle = 'rgba(246, 247, 249, 0.55)'
      ctx.fillRect(axis, yv(v) - 0.5, x(last + 1) - axis, 1)
    }
    ctx.fillStyle = C.ink
    ctx.fillRect(axis, base - 0.6, x(last + 1) - axis, 1.2)
    for (let y = first; y <= last; y += 2) {
      ctx.fillStyle = C.ink
      ctx.fillRect(x(y) - 0.5, base, 1, 5)
      label(ctx, y === first ? 'Today' : String(y), x(y), base + 19, sans(500, 12.5), C.ink2, 'center')
    }

    // three points, said as numbers
    const note = (yr: number, s: string) => {
      const v = at(yr)
      label(ctx, pct(v), x(yr) + 4, yv(v) - 8, sans(800, 17), RED)
      ctx.font = sans(800, 17)
      label(ctx, s, x(yr) + 4 + ctx.measureText(pct(v)).width + 5, yv(v) - 8, sans(500, 12.5), C.ink2)
    }
    note(first, 'now')
    note(2031, 'in 2031')
    const end = steps[steps.length - 1][1]
    label(ctx, pct(end), x(last + 1) + 12, yv(end) + 8, sans(800, 26), RED)
    label(ctx, 'no date given', x(last + 1) + 12, yv(end) + 28, sans(500, 13), RED)
  }
}

/**
 * Neighbourhoods whose grid was fully upgraded in 2025, among the about 1,000 a year the operators
 * say they need. LAN progress report, October 2026, p. 14.
 */
export class Neighbourhoods extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    const cols = 25
    const rows = 40
    const done = 20
    const pitch = Math.min(this.w / cols, this.h / rows)
    const s = pitch * 0.72
    for (let i = 0; i < cols * rows; i++) {
      // filled from the bottom left, as a level rising
      const c = i % cols
      const r = rows - 1 - Math.floor(i / cols)
      ctx.fillStyle = i < done ? C.ink : '#e3e5e9'
      ctx.fillRect(c * pitch, r * pitch, s, s)
    }
    // the count, said once under the field
    const ly = rows * pitch + 26
    ctx.fillStyle = C.ink
    ctx.fillRect(0, ly - 12, s, s)
    label(ctx, `${done} finished in 2025`, s + 8, ly - 1, sans(700, 16), C.ink)
    ctx.font = sans(700, 16)
    const lx = s + 8 + ctx.measureText(`${done} finished in 2025`).width + 26
    ctx.fillStyle = '#e3e5e9'
    ctx.fillRect(lx, ly - 12, s, s)
    label(ctx, `${fmt(cols * rows - done)} not`, lx + s + 8, ly - 1, sans(500, 16), C.ink2)
  }
}

/** A house, as a glyph: a square under a roof, `w` wide. */
function house(ctx: CanvasRenderingContext2D, x: number, y: number, w: number) {
  const h = w * 0.5
  ctx.moveTo(x, y + w)
  ctx.lineTo(x, y + h)
  ctx.lineTo(x + w / 2, y)
  ctx.lineTo(x + w, y + h)
  ctx.lineTo(x + w, y + w)
  ctx.closePath()
}

/**
 * One cable, more homes: how many new homes 1.1 MW of grid can serve, as ordinary homes, as
 * grid-aware ones and as very grid-aware ones. One red cable feeds three rows of houses; a house is
 * 50 homes, the last one cut to the remainder. CE Delft for Provincie Flevoland, June 2026 (819,
 * 1,000 and 1,251 homes).
 */
export class SameCable extends El {
  protected draw(ctx: CanvasRenderingContext2D) {
    const rows: [number, string][] = [
      [820, 'Ordinary new homes'],
      [1000, 'Grid-aware homes'],
      [1250, 'Very grid-aware homes'],
    ]
    const per = 50
    const x0 = 26
    const pitch = (this.w - x0) / 25
    const g = pitch * 0.78
    const top = 30
    const rowH = (this.h - top) / rows.length

    // the cable: one supply, labelled once
    label(ctx, '1.1 MW', 0, 14, sans(800, 15), RED)
    label(ctx, 'of grid capacity', 60, 14, sans(500, 13), C.ink2)
    const iconY = (k: number) => top + k * rowH + 28
    ctx.fillStyle = RED
    ctx.fillRect(4, 22, 3, iconY(rows.length - 1) + g / 2 - 22)

    rows.forEach(([n, name], k) => {
      const ly = top + k * rowH + 16
      const iy = iconY(k)
      label(ctx, name, x0, ly, sans(500, 13.5), C.ink2)
      const more = n === 820 ? '' : `+${Math.round((n / 820 - 1) * 100)}%  `
      ctx.font = sans(800, 18)
      const nw = ctx.measureText(fmt(n)).width
      label(ctx, fmt(n), this.w, ly + 1, sans(800, 18), C.ink, 'right')
      if (more) label(ctx, more, this.w - nw - 2, ly, sans(600, 12.5), C.ink3, 'right')
      // the branch from the cable
      ctx.fillStyle = RED
      ctx.fillRect(4, iy + g / 2 - 1.5, x0 - 10, 3)
      // the houses, the last one cut to what is left over
      const whole = Math.floor(n / per)
      const part = n / per - whole
      ctx.fillStyle = k ? C.ink : C.ink3
      ctx.beginPath()
      for (let i = 0; i < whole; i++) house(ctx, x0 + i * pitch, iy, g)
      ctx.fill()
      if (part > 0.01) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(x0 + whole * pitch, iy - 1, g * part, g + 2)
        ctx.clip()
        ctx.beginPath()
        house(ctx, x0 + whole * pitch, iy, g)
        ctx.fill()
        ctx.restore()
      }
    })
  }
}
