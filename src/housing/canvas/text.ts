import { El, wrap, type Box, type GazeHit } from '../../page/elements'
import { focus } from './focus'
import { C, sans } from './theme'

type Ctx = CanvasRenderingContext2D & { letterSpacing: string }

/** Offscreen context for measuring text before anything is drawn. */
export const measure = document.createElement('canvas').getContext('2d')! as Ctx

export function textHeight(text: string, font: string, lineHeight: number, width: number, tracking = 0) {
  measure.font = font
  measure.letterSpacing = `${tracking}px`
  const lines = wrap(measure, text, width).length
  measure.letterSpacing = '0px'
  return lines * lineHeight
}

// --- rich paragraphs with linked phrases --------------------------------------------------

interface Piece {
  text: string
  ref?: string
  /** set in the style's bold font (a `**run-in head**`) */
  bold?: boolean
  x: number
  w: number
  space?: boolean
}
interface Line {
  y: number
  /** column offset, added to every piece's x */
  x0: number
  pieces: Piece[]
  /** past the last column: not drawn */
  hidden?: boolean
}

export interface RichStyle {
  font: string
  lineHeight: number
  color: string
  paraGap: number
  /** Drop cap on the first paragraph: its font and how many lines it spans. */
  dropCap?: { font: string; lines: number }
  /** Flow into side-by-side columns of this height; what doesn't fit is cut at the last column. */
  columns?: { count: number; gap: number; height: number; jump?: string }
  /** Phrases whose first key is listed here draw in their own colours instead of the highlighter. */
  tones?: Record<string, SpanTone>
  /** The font for `**bold**` runs, such as a run-in head. Without it they keep the body font. */
  bold?: string
}

/** A phrase's own look: an underline at rest, a highlighter fill when lit. */
export interface SpanTone {
  outline: string
  fill: string
}

const LINK = /\[([^\]]+)\]\(([^)]+)\)/g

/** Splits `text [linked phrase](key other-key) more` into words made of pieces. */
function tokenize(para: string) {
  const segs: { text: string; ref?: string; bold?: boolean }[] = []
  let last = 0
  // `**bold**` runs, outside links
  const plain = (text: string) => {
    let at = 0
    for (const m of text.matchAll(/\*\*(.+?)\*\*/g)) {
      if (m.index! > at) segs.push({ text: text.slice(at, m.index) })
      segs.push({ text: m[1], bold: true })
      at = m.index! + m[0].length
    }
    if (at < text.length) segs.push({ text: text.slice(at) })
  }
  for (const m of para.matchAll(LINK)) {
    if (m.index! > last) plain(para.slice(last, m.index))
    segs.push({ text: m[1], ref: m[2] })
    last = m.index! + m[0].length
  }
  if (last < para.length) plain(para.slice(last))
  const tokens: { text: string; ref?: string; bold?: boolean }[][] = []
  let cur: { text: string; ref?: string; bold?: boolean }[] | null = null
  for (const seg of segs) {
    for (const part of seg.text.split(/(\s+)/)) {
      if (!part) continue
      if (/^\s+$/.test(part)) {
        if (cur) tokens.push(cur)
        cur = null
      } else (cur ??= []).push({ text: part, ref: seg.ref, bold: seg.bold })
    }
  }
  if (cur) tokens.push(cur)
  return tokens
}

/**
 * Body copy laid out once, up front (fonts are loaded before the issue is built). Each linked
 * phrase becomes a `RefSpan` placed behind the text: it draws the highlighter and takes the
 * hover. Add `spans` to the page before the text itself.
 */
export class RichText extends El {
  readonly lines: Line[] = []
  readonly spans: RefSpan[] = []
  private drop?: { char: string; y: number }
  /** width of one column */
  readonly colW: number
  /** true when the text ran past the last column */
  overflow = false

  constructor(x: number, y: number, w: number, paras: string[], public style: RichStyle) {
    super({ x, y, w, h: 0 })
    this.colW = w
    this.layout(paras)
  }

  private layout(paras: string[]) {
    const s = this.style
    measure.font = s.font
    const space = measure.measureText(' ').width
    let y = 0
    paras.forEach((para, pi) => {
      const tokens = tokenize(para)
      let indent = 0
      let indentLines = 0
      if (pi === 0 && s.dropCap && tokens.length) {
        const first = tokens[0][0]
        const char = first.text[0]
        first.text = first.text.slice(1)
        measure.font = s.dropCap.font
        indent = measure.measureText(char).width + 12
        measure.font = s.font
        indentLines = s.dropCap.lines
        this.drop = { char, y }
      }
      let line: Piece[] = []
      let lx = 0
      let li = 0
      const start = () => (li < indentLines ? indent : 0)
      const flush = () => {
        this.lines.push({ y, x0: 0, pieces: line })
        y += s.lineHeight
        li++
        line = []
        lx = 0
      }
      for (const tok of tokens) {
        const widths = tok.map((p) => {
          measure.font = p.bold && s.bold ? s.bold : s.font
          return measure.measureText(p.text).width
        })
        measure.font = s.font
        const tw = widths.reduce((a, b) => a + b, 0)
        if (line.length && lx + space + tw > this.w - start()) flush()
        if (line.length) {
          const prev = line[line.length - 1]
          const ref = prev.ref && prev.ref === tok[0].ref ? prev.ref : undefined
          line.push({ text: ' ', ref, x: start() + lx, w: space, space: true })
          lx += space
        }
        tok.forEach((p, i) => {
          line.push({ text: p.text, ref: p.ref, bold: p.bold, x: start() + lx, w: widths[i] })
          lx += widths[i]
        })
      }
      if (line.length) flush()
      y += s.paraGap
    })
    this.h = Math.max(0, y - s.paraGap)
    if (s.columns) this.flowColumns(s.columns)
    this.collectSpans()
  }

  /** Re-seats the laid-out lines into columns, top to bottom then left to right. */
  private flowColumns(c: NonNullable<RichStyle['columns']>) {
    const lh = this.style.lineHeight
    let col = 0
    let top = 0
    for (const line of this.lines) {
      if (line.y - top + lh > c.height + 0.5 && line.y > top) {
        col++
        top = line.y
      }
      line.x0 = col * (this.colW + c.gap)
      line.y -= top
      if (col >= c.count) {
        line.hidden = true
        this.overflow = true
      }
    }
    this.w = c.count * this.colW + (c.count - 1) * c.gap
    this.h = c.height
  }

  /** Turns runs of linked pieces into spans; a phrase that wraps keeps one span, several rects. */
  private collectSpans() {
    const lh = this.style.lineHeight
    type Seg = { ref: string; x0: number; x1: number; li: number; startsLine: boolean; endsLine: boolean }
    const segs: Seg[] = []
    this.lines.forEach((line, li) => {
      if (line.hidden) return
      let cur: Seg | null = null
      line.pieces.forEach((p, pi) => {
        if (p.ref && cur && cur.ref === p.ref) cur.x1 = p.x + p.w
        else {
          if (cur) segs.push(cur)
          cur = p.ref && !p.space ? { ref: p.ref, x0: p.x, x1: p.x + p.w, li, startsLine: pi === 0, endsLine: false } : null
        }
        if (cur && pi === line.pieces.length - 1) cur.endsLine = true
      })
      if (cur) segs.push(cur)
    })
    let group: { ref: string; rects: Box[]; lastLi: number; open: boolean } | null = null
    const close = () => {
      if (!group) return
      const keys = group.ref.split(/\s+/)
      this.spans.push(new RefSpan(group.rects, keys, this.style.tones?.[keys[0]]))
    }
    for (const seg of segs) {
      const line = this.lines[seg.li]
      const pad = Math.max(1, lh * 0.06)
      const rect = { x: this.x + line.x0 + seg.x0 - pad, y: this.y + line.y + pad * 0.5, w: seg.x1 - seg.x0 + pad * 2, h: lh - pad }
      if (group && group.ref === seg.ref && group.open && seg.startsLine && seg.li === group.lastLi + 1) {
        group.rects.push(rect)
      } else {
        close()
        group = { ref: seg.ref, rects: [rect], lastLi: seg.li, open: false }
      }
      group.lastLi = seg.li
      group.open = seg.endsLine
    }
    close()
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const s = this.style
    ctx.fillStyle = s.color
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    ;(ctx as Ctx).letterSpacing = '0px'
    const base = s.lineHeight * 0.72
    if (this.drop && s.dropCap) {
      ctx.font = s.dropCap.font
      ctx.fillText(this.drop.char, 0, this.drop.y + s.lineHeight * (s.dropCap.lines - 1) + base)
    }
    ctx.font = s.font
    for (const line of this.lines) {
      if (line.hidden) continue
      for (const p of line.pieces) {
        if (p.space) continue
        const font = p.bold && s.bold ? s.bold : s.font
        if (ctx.font !== font) ctx.font = font
        ctx.fillText(p.text, line.x0 + p.x, line.y + base)
      }
    }
    if (this.overflow && s.columns?.jump) {
      const last = s.columns.count - 1
      ctx.font = sans(500, Math.max(8, s.lineHeight * 0.52))
      ctx.fillStyle = C.ink2
      ctx.textAlign = 'right'
      ctx.fillText(s.columns.jump, last * (this.colW + s.columns.gap) + this.colW, s.columns.height + s.lineHeight * 0.9)
      ctx.textAlign = 'left'
    }
  }
}

/** A linked phrase: a highlighter stroke that deepens on hover and lights the charts. */
export class RefSpan extends El {
  constructor(public rects: Box[], public keys: string[], public tone?: SpanTone) {
    const x = Math.min(...rects.map((r) => r.x))
    const y = Math.min(...rects.map((r) => r.y))
    super({
      x,
      y,
      w: Math.max(...rects.map((r) => r.x + r.w)) - x,
      h: Math.max(...rects.map((r) => r.y + r.h)) - y,
    })
    this.on({
      cursor: 'default',
      hover: (on) => focus.set(on ? keys : null),
    })
    // lit whenever anything (pointer, gaze, a gazed chart part) points at one of its keys
    focus.on((lit) => this.to({ on: lit?.some((k) => keys.includes(k)) ? 1 : 0 }, 260, 1))
  }

  hit(px: number, py: number) {
    return this.rects.some((r) => px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h)
  }

  gaze(px: number, py: number, slack: number): GazeHit | null {
    let dist = Infinity
    for (const r of this.rects) {
      const dx = Math.max(r.x - px, 0, px - (r.x + r.w))
      const dy = Math.max(r.y - py, 0, py - (r.y + r.h))
      dist = Math.min(dist, Math.hypot(dx, dy))
    }
    // a phrase never beats a chart the eyes are on (charts report 0)
    return dist <= slack ? { id: this.keys.join(' '), keys: this.keys, dist: dist + 1 } : null
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const on = this.v('on')
    if (this.tone) {
      // underlined at rest; lit, a highlighter stroke in the tone's colour
      for (const r of this.rects) {
        const x = r.x - this.x
        const y = r.y - this.y
        if (on > 0.001) {
          const a0 = ctx.globalAlpha
          ctx.globalAlpha = a0 * Math.min(1, on)
          ctx.fillStyle = this.tone.fill
          ctx.fillRect(x, y + r.h * 0.06, r.w, r.h * 0.88)
          ctx.globalAlpha = a0
        }
        ctx.fillStyle = this.tone.outline
        ctx.fillRect(x, y + r.h * 0.84, r.w, 2)
      }
      return
    }
    for (const r of this.rects) {
      const x = r.x - this.x
      const y = r.y - this.y
      ctx.fillStyle = C.hl
      ctx.fillRect(x, y + r.h * 0.56, r.w, r.h * 0.32)
      if (on > 0.001) {
        ctx.globalAlpha = Math.min(1, on)
        ctx.fillStyle = C.hlStrong
        ctx.fillRect(x, y + r.h * 0.06, r.w, r.h * 0.88)
        ctx.globalAlpha = 1
      }
    }
  }
}

// --- small furniture ----------------------------------------------------------------------

export class Rule extends El {
  constructor(x: number, y: number, w: number, public color = C.rule, public weight = 2) {
    super({ x, y, w, h: weight })
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = this.color
    ctx.fillRect(0, 0, this.w, this.weight)
  }
}

export type LegendItem =
  | { kind: 'line' | 'dot' | 'block'; color: string; label: string }
  | { kind: 'ramp'; colors: string[]; ticks: string[]; label: string }

/** A chart key: swatch beside a label in text ink, never coloured text. */
export class Legend extends El {
  constructor(x: number, y: number, w: number, public items: LegendItem[], public size = 24) {
    super({ x, y, w, h: (items.some((i) => i.kind === 'ramp') ? 2.4 : 1.4) * size })
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const k = this.size / 24
    ctx.save()
    ctx.scale(k, k)
    this.drawAt(ctx)
    ctx.restore()
  }

  private drawAt(ctx: CanvasRenderingContext2D) {
    let x = 0
    const mid = 15
    ctx.textBaseline = 'middle'
    for (const item of this.items) {
      if (item.kind === 'ramp') {
        item.colors.forEach((c, i) => {
          ctx.fillStyle = c
          ctx.fillRect(x + i * 52, mid - 9, 50, 18)
        })
        ctx.font = sans(400, 19)
        ctx.fillStyle = C.ink3
        ctx.textAlign = 'center'
        item.ticks.forEach((t, i) => ctx.fillText(t, x + i * 52 + 25, mid + 30))
        ctx.textAlign = 'left'
        x += item.colors.length * 52 + 16
      } else {
        ctx.fillStyle = item.color
        if (item.kind === 'line') {
          ctx.fillRect(x, mid - 2.5, 34, 5)
          x += 34
        } else if (item.kind === 'dot') {
          ctx.beginPath()
          ctx.arc(x + 10, mid, 10, 0, Math.PI * 2)
          ctx.fill()
          x += 20
        } else {
          ctx.beginPath()
          ctx.roundRect(x, mid - 11, 22, 22, 5)
          ctx.fill()
          x += 22
        }
        x += 12
      }
      ctx.font = sans(500, 24)
      ctx.fillStyle = C.ink2
      ctx.fillText(item.label, x, mid + 1)
      x += ctx.measureText(item.label).width + 34
    }
  }
}
