import * as d3 from 'd3'

/**
 * "The Building Years": what visual 2's "Why?" opens. A four-page newsprint supplement on why the
 * Netherlands built so many homes from 1945 to 1975: a front page, an inner spread and a back
 * page, turned like the magazine (paperSwap.ts). It is documentary, not a period piece: it tells
 * the story in the past tense and dates nothing it doesn't know. Every count of homes comes from
 * CBS 82235 (data/building.json); the photographs are Anefo press photos from the Nationaal
 * Archief.
 *
 * Each page is drawn on a canvas at a given scale: newsprint with fibres and uneven ink,
 * justified columns, photographs as a halftone screen.
 */

/** A page: a little taller than wide, as a newspaper's is. */
export const NEWS_W = 1472
export const NEWS_H = 1840
export const NEWS_PAGES = 4

const INK = '#1b1a17'
const PAPER = '#ebe7dc'
const P = 70 // outer margin
const GUT = 26

const FELL = (size: number, italic = false) => `${italic ? 'italic ' : ''}400 ${size}px "IM Fell English"`
const HEAD = (size: number) => `600 ${size}px "Antonio"`
const BODY = (size: number, italic = false, weight = 400) => `${italic ? 'italic ' : ''}${weight} ${size}px "Spectral"`
const CAPS = (size: number, weight = 700) => `${weight} ${size}px "Libre Franklin"`
const fmt = d3.format(',')

const BODY_SIZE = 19
const BODY_LH = 27.5

// --- the photographs --------------------------------------------------------------------------------

const PHOTOS = {
  aerial: { src: 'images/newspaper/construction4.jpg', caption: 'A new district laid out on open land, seen from the air.' },
  lelystad: { src: 'images/newspaper/construction6.jpg', caption: 'Lelystad: the town’s name on bare polder sand.' },
  woonwijk: { src: 'images/newspaper/construction3.jpg', caption: 'A sign for a new housing district goes up beside a row of new homes.' },
  works: { src: 'images/newspaper/construction1.jpg', caption: 'Cranes over a deep cutting in the city.' },
  frame: { src: 'images/newspaper/construction2.jpg', caption: 'A concrete frame rises, floor by floor.' },
  flats: { src: 'images/newspaper/construction5.jpg', caption: 'New flats along a city street.' },
}
type PhotoKey = keyof typeof PHOTOS

// --- the text ------------------------------------------------------------------------------------------

/** The story, its numbers filled in from CBS 82235. */
function story(homes: (year: number) => string) {
  return {
    headline: `${homes(1973)} HOMES IN ONE YEAR`,
    deck: 'In 1973 the Netherlands finished more new homes than in any year before or since. How did a country left short of almost everything by the war come to build so fast?',
    lead: [
      `In 1945 the Netherlands finished ${homes(1945)} new homes. Ten years later it was finishing ${homes(1955)} a year, and in 1973 ${homes(1973)}, a record that has never been broken. From 1964 to 1990 the country built 100,000 homes or more in all but one year.`,
      'Four things came together in those years. The war had left a shortage that every government promised to end. The state was willing to pay for homes, and to plan where they went. The children of the post-war baby boom grew up and wanted homes of their own, in households that kept getting smaller. And when the old cities filled up, the country built new towns, some of them on land that had been sea a generation earlier.',
      'None of it lasted. After 1973 money grew dearer, the state began to step back from building, and the pace fell. Today the Netherlands finishes about 70,000 homes a year, less than half its record, while it needs 100,000.',
    ],
    shortage: [
      'The war destroyed or damaged tens of thousands of homes, and for five years almost nothing was built. When it ended, families lived with parents or took in lodgers, and young couples married and waited years for a home of their own.',
      'Governments called the housing shortage “public enemy number one”, and building it away became national policy. The state decided each year how many homes each municipality could build, kept rents low by law, and paid much of the cost of the homes themselves.',
      'Most were rented, not bought. Under the Housing Act of 1901, housing associations and municipalities built them with state loans and subsidies, and let them to anyone on an ordinary income. For two decades most new homes in the country were built with public money.',
      'Even so, the shortage of the late 1940s ran to hundreds of thousands of homes, and the country was growing fast. Every year of building was overtaken by the new households that formed in it, and the waiting lists at town halls grew longer, not shorter.',
    ],
    concrete: [
      'Building itself changed. There were too few bricklayers for the work, and so builders turned to systems: walls and floors cast in concrete, often in a factory, and lifted into place by crane. Whole districts of near-identical blocks rose this way, faster than any street of bricks.',
      'In the 1960s the housing minister, Pieter Bogaers, pushed builders toward these systems to raise the numbers, and the numbers rose: in 1964 the country finished more than 100,000 homes in a year for the first time.',
      'Amsterdam built its western garden cities after the war, then the Bijlmermeer, a honeycomb of high-rise blocks whose first residents moved in in 1968. Rotterdam, The Hague and Utrecht grew in the same way, in blocks of flats on what had been farmland at their edges.',
    ],
    households: [
      'The shortage shrank, but demand did not stop. Births peaked in 1946, and twenty years later the baby boomers were leaving home. Incomes rose fast through the 1960s, and more people could afford a home to themselves.',
      'Young people moved out earlier, older people kept their own homes longer, and the average household grew smaller. A country of the same size needed more homes every year, and the building kept up with it.',
    ],
    towns: [
      'The old cities could not hold them all. In 1966 the government’s second report on spatial planning set out to spread growth to new and expanding towns near the big cities. Later reports named them growth towns, groeikernen, and the state paid to build them.',
      'Zoetermeer, a village near The Hague, became a city. Lelystad was laid out on the new polder of Eastern Flevoland, and its first residents arrived in 1967. Southern Flevoland fell dry in 1968, and the first homes of Almere followed in 1976. Purmerend, Hoorn, Nieuwegein and Houten grew in the same years.',
    ],
    after: [
      `The record did not last. The oil crisis of 1973 brought car-free Sundays and rising prices, interest rates climbed, and between 1978 and 1982 house prices fell steeply. In 1975 the state introduced rent allowance, the start of a long shift from paying for buildings to helping the people who live in them.`,
      `Output fell to ${homes(1974)} in 1974 and ${homes(1980)} in 1980. In 1990 the country still finished ${homes(1990)}; after that it never reached 100,000 again.`,
    ],
  }
}

// --- drawing helpers ---------------------------------------------------------------------------------

type Ctx = CanvasRenderingContext2D & { letterSpacing: string }

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, align: CanvasTextAlign = 'left', tracking = 0, color = INK) {
  const c = ctx as Ctx
  ctx.font = font
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = color
  c.letterSpacing = `${tracking}px`
  ctx.fillText(s, x, y)
  c.letterSpacing = '0px'
}

function rule(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h = 1) {
  ctx.fillStyle = INK
  ctx.fillRect(x, y, w, h)
}

function wrap(ctx: CanvasRenderingContext2D, s: string, font: string, w: number) {
  ctx.font = font
  const out: string[] = []
  let line = ''
  for (const word of s.split(' ')) {
    const next = line ? `${line} ${word}` : word
    if (line && ctx.measureText(next).width > w) {
      out.push(line)
      line = word
    } else line = next
  }
  if (line) out.push(line)
  return out
}

/** A justified line: the words spread to fill `w` exactly. */
function justified(ctx: CanvasRenderingContext2D, line: string, x: number, y: number, w: number) {
  const words = line.split(' ')
  if (words.length < 2) return void ctx.fillText(line, x, y)
  const widths = words.map((s) => ctx.measureText(s).width)
  const gap = (w - widths.reduce((a, b) => a + b, 0)) / (words.length - 1)
  // a line too loose to justify (a long word next) is set ragged instead
  if (gap > ctx.measureText(' ').width * 2.6) return void ctx.fillText(line, x, y)
  let cx = x
  words.forEach((s, i) => {
    ctx.fillText(s, cx, y)
    cx += widths[i] + gap
  })
}

interface Frame {
  x: number
  y: number
  w: number
  bottom: number
}

/**
 * Flows paragraphs through frames, column by column: justified, each paragraph after the first
 * indented, the first with a drop cap three lines deep if asked. A paragraph that starts "## " is
 * a crosshead. With `dry` it only measures. Returns where it stopped.
 */
function flow(ctx: CanvasRenderingContext2D, paras: string[], frames: Frame[], opts: { dropCap?: boolean; size?: number; lh?: number; dry?: boolean } = {}) {
  const size = opts.size ?? BODY_SIZE
  const lh = opts.lh ?? Math.round(size * 1.45 * 10) / 10
  const font = BODY(size)
  const draw = !opts.dry
  let f = 0
  let y = frames[0].y
  ctx.fillStyle = INK
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'left'
  const next = () => {
    f++
    if (f < frames.length) y = frames[f].y
    return f < frames.length
  }
  for (const [pi, para] of paras.entries()) {
    if (para.startsWith('## ')) {
      // a crosshead: condensed capitals with room above, never alone at a column's foot
      if (y > frames[f].y + 1) y += lh * 0.55
      if (y + lh * 2.2 > frames[f].bottom && !next()) return { f, y, overflow: true }
      const hs = size * 1.45
      if (draw) text(ctx, para.slice(3).toUpperCase(), frames[f].x, y + hs * 0.2, HEAD(hs), 'left', 0.3)
      y += hs * 0.2 + lh * 1.25
      ctx.fillStyle = INK
      continue
    }
    let rest = para
    let first = true
    // the drop cap: the paragraph's first letter, three lines tall, the lines beside it shorter
    let capW = 0
    let capLines = 0
    if (opts.dropCap && pi === 0) {
      ctx.font = FELL(lh * 3 + size * 0.35)
      const ch = rest[0]
      capW = ctx.measureText(ch).width + 8
      capLines = 3
      if (draw) ctx.fillText(ch, frames[f].x - 2, y + lh * 2)
      rest = rest.slice(1)
    }
    while (rest) {
      if (y > frames[f].bottom + 0.5 && !next()) return { f, y, overflow: true }
      const fr = frames[f]
      const after = pi > 0 && !paras[pi - 1].startsWith('## ')
      const indent = capLines > 0 ? capW : first && after ? size * 1.3 : 0
      const line = wrap(ctx, rest, font, fr.w - indent)[0]
      ctx.font = font
      rest = rest.slice(line.length).trimStart()
      if (draw) {
        if (rest) justified(ctx, line, fr.x + indent, y, fr.w - indent)
        else ctx.fillText(line, fr.x + indent, y)
      }
      y += lh
      first = false
      if (capLines > 0) capLines--
    }
  }
  return { f, y, overflow: false }
}

/**
 * Sets a story as large as its frames allow, between the paper's smallest and largest body
 * sizes, so the columns come out full rather than half empty; then balances the last frames.
 */
function fit(ctx: CanvasRenderingContext2D, paras: string[], frames: Frame[], opts: { dropCap?: boolean; min?: number; max?: number } = {}) {
  const min = opts.min ?? 17.5
  const max = opts.max ?? 22.5
  let size = min
  for (let s = max; s >= min; s -= 0.25) {
    if (!flow(ctx, paras, frames, { ...opts, size: s, dry: true }).overflow) {
      size = s
      break
    }
  }
  // balance: the lowest common foot for every column at which the story still fits
  const lh = Math.round(size * 1.45 * 10) / 10
  const cap = (b: number) => frames.map((f) => ({ ...f, bottom: Math.min(f.bottom, b) }))
  let lo = Math.max(...frames.map((f) => f.y))
  let hi = Math.max(...frames.map((f) => f.bottom))
  if (!flow(ctx, paras, frames, { ...opts, size, dry: true }).overflow) {
    while (hi - lo > lh / 4) {
      const mid = (lo + hi) / 2
      if (flow(ctx, paras, cap(mid), { ...opts, size, dry: true }).overflow) lo = mid
      else hi = mid
    }
  }
  const end = flow(ctx, paras, cap(hi), { ...opts, size })
  if (end.overflow) console.warn('newspaper: a story runs out of room', paras[0].slice(0, 40))
  return { ...end, size, foot: hi }
}

/** A section's kicker: small capitals over a heavy rule. */
function kicker(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, w: number) {
  rule(ctx, x, y, w, 3)
  text(ctx, s.toUpperCase(), x, y + 24, CAPS(13.5), 'left', 2.2)
}

/** A headline set in condensed capitals, wrapped to `w`; returns the baseline after it. */
function headline(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, size: number) {
  const lines = wrap(ctx, s.toUpperCase(), HEAD(size), w)
  lines.forEach((l, i) => text(ctx, l, x, y + i * size * 0.98, HEAD(size), 'left', size * 0.004))
  return y + (lines.length - 1) * size * 0.98
}

// --- newsprint and halftone ------------------------------------------------------------------------

/** The sheet: newsprint with a slow, uneven tone, fibres and specks. Drawn once per scale. */
function newsprint(k: number, seed: number) {
  const c = document.createElement('canvas')
  c.width = Math.ceil(NEWS_W * k)
  c.height = Math.ceil(NEWS_H * k)
  const g = c.getContext('2d')!
  g.scale(k, k)
  g.fillStyle = PAPER
  g.fillRect(0, 0, NEWS_W, NEWS_H)
  const rnd = d3.randomLcg(seed)
  // a slow mottle, as cheap paper takes up moisture unevenly
  for (let i = 0; i < 26; i++) {
    const x = rnd() * NEWS_W
    const y = rnd() * NEWS_H
    const r = 180 + rnd() * 420
    const grad = g.createRadialGradient(x, y, 0, x, y, r)
    const warm = rnd() < 0.5
    grad.addColorStop(0, warm ? 'rgba(170, 150, 105, 0.05)' : 'rgba(255, 255, 250, 0.06)')
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)')
    g.fillStyle = grad
    g.fillRect(x - r, y - r, 2 * r, 2 * r)
  }
  // the edges a shade warmer
  const edge = g.createRadialGradient(NEWS_W / 2, NEWS_H / 2, NEWS_H * 0.45, NEWS_W / 2, NEWS_H / 2, NEWS_H * 0.8)
  edge.addColorStop(0, 'rgba(160, 135, 90, 0)')
  edge.addColorStop(1, 'rgba(160, 135, 90, 0.09)')
  g.fillStyle = edge
  g.fillRect(0, 0, NEWS_W, NEWS_H)
  // fibres: short dark and light hairs, lying every way
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * NEWS_W
    const y = rnd() * NEWS_H
    const a = rnd() * Math.PI
    const len = 1.5 + rnd() * 6
    g.strokeStyle = rnd() < 0.7 ? `rgba(80, 70, 50, ${0.04 + rnd() * 0.07})` : `rgba(255, 255, 248, ${0.15 + rnd() * 0.2})`
    g.lineWidth = 0.35 + rnd() * 0.5
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len)
    g.stroke()
  }
  // specks
  for (let i = 0; i < 1400; i++) {
    g.fillStyle = `rgba(40, 35, 25, ${0.08 + rnd() * 0.2})`
    const s = 0.4 + rnd() * 1.1
    g.fillRect(rnd() * NEWS_W, rnd() * NEWS_H, s, s)
  }
  return c
}

/**
 * A photograph as a newspaper prints it: a 45° screen of ink dots, each as large as the picture
 * is dark there, over a faint continuous tone (ink spreads on newsprint). Cropped to fill w × h.
 */
function halftone(img: HTMLImageElement, w: number, h: number, k: number) {
  const pitch = 2.3 // page units between dots
  const out = document.createElement('canvas')
  out.width = Math.ceil(w * k)
  out.height = Math.ceil(h * k)
  const o = out.getContext('2d')!
  // the picture, cropped, in grey, at the screen's sampling resolution (padded for the rotation)
  const s = Math.max(w / img.naturalWidth, h / img.naturalHeight)
  const sw = w / s
  const sh = h / s
  const sx = (img.naturalWidth - sw) / 2
  const sy = (img.naturalHeight - sh) / 2
  const grey = document.createElement('canvas')
  const gw = Math.ceil(w / pitch) * 2
  const gh = Math.ceil(h / pitch) * 2
  grey.width = gw
  grey.height = gh
  const gc = grey.getContext('2d', { willReadFrequently: true })!
  gc.filter = 'grayscale(1) contrast(1.15) brightness(1.02)'
  gc.drawImage(img, sx, sy, sw, sh, 0, 0, gw, gh)
  const px = gc.getImageData(0, 0, gw, gh).data
  // levels: a pale, foggy print stretched to the full range, as a press camera would expose it
  const greys = Float32Array.from({ length: gw * gh }, (_, i) => px[i * 4] / 255).sort()
  const lo = greys[Math.floor(greys.length * 0.02)]
  const hi = greys[Math.floor(greys.length * 0.985)]
  const span01 = Math.max(0.2, hi - lo)
  const sample = (x: number, y: number) => {
    const ix = Math.max(0, Math.min(gw - 1, Math.floor((x / w) * gw)))
    const iy = Math.max(0, Math.min(gh - 1, Math.floor((y / h) * gh)))
    return Math.max(0, Math.min(1, (px[(iy * gw + ix) * 4] / 255 - lo) / span01))
  }
  o.scale(k, k)
  // the continuous tone, faint and flat
  o.save()
  o.globalAlpha = 0.18
  o.filter = `grayscale(1) contrast(${(1 / span01).toFixed(2)})`
  o.drawImage(img, sx, sy, sw, sh, 0, 0, w, h)
  o.restore()
  o.fillStyle = 'rgba(235, 231, 220, 0.25)'
  o.fillRect(0, 0, w, h)
  // the dots, on a grid turned 45°
  o.fillStyle = INK
  const cos = Math.SQRT1_2
  const span = Math.hypot(w, h)
  const cx = w / 2
  const cy = h / 2
  for (let u = -span / 2; u <= span / 2; u += pitch) {
    // one path per row of the screen: a single path of every dot can grow too large to fill
    o.beginPath()
    for (let v = -span / 2; v <= span / 2; v += pitch) {
      const x = cx + (u - v) * cos
      const y = cy + (u + v) * cos
      if (x < -pitch || y < -pitch || x > w + pitch || y > h + pitch) continue
      const dark = 1 - sample(x, y)
      if (dark < 0.04) continue
      const r = pitch * 0.5 * Math.sqrt(dark) * 1.18
      o.moveTo(x + r, y)
      o.arc(x, y, r, 0, Math.PI * 2)
    }
    o.fill()
  }
  return out
}

// --- the pages -------------------------------------------------------------------------------------------

interface Kit {
  photos: Record<PhotoKey, HTMLImageElement>
  homes: (year: number) => string
  years: { year: number; homes: number }[]
}

class Pages {
  private sheets = new Map<string, HTMLCanvasElement>()
  private screens = new Map<string, HTMLCanvasElement>()
  constructor(private kit: Kit) {}

  private sheet(k: number, i: number) {
    const key = `${k}:${i}`
    let c = this.sheets.get(key)
    if (!c) {
      // one sheet per scale and page: no two pages share a mottle
      for (const old of [...this.sheets.keys()]) if (old.endsWith(`:${i}`)) this.sheets.delete(old)
      c = newsprint(k, 11 + i * 7)
      this.sheets.set(key, c)
    }
    return c
  }

  /** A photograph in its frame, with its caption under it; returns the caption's last baseline. */
  private photo(ctx: CanvasRenderingContext2D, key: PhotoKey, x: number, y: number, w: number, h: number, k: number) {
    const id = `${key}:${w}:${h}:${k}`
    let screen = this.screens.get(id)
    if (!screen) {
      screen = halftone(this.kit.photos[key], w, h, k)
      this.screens.set(id, screen)
    }
    ctx.drawImage(screen, x, y, w, h)
    ctx.strokeStyle = INK
    ctx.lineWidth = 0.8
    ctx.strokeRect(x + 0.4, y + 0.4, w - 0.8, h - 0.8)
    const lines = wrap(ctx, PHOTOS[key].caption, BODY(15.5, true), w)
    lines.forEach((s, i) => text(ctx, s, x, y + h + 22 + i * 20, BODY(15.5, true)))
    text(ctx, 'ANEFO / NATIONAAL ARCHIEF', x + w, y + h + 22 + (lines.length - 1) * 20 + 18, CAPS(9.5, 600), 'right', 1.2, 'rgba(27, 26, 23, 0.7)')
    return y + h + 22 + (lines.length - 1) * 20 + 18
  }

  /** The running head of an inner page: folio, title, section. */
  private runningHead(ctx: CanvasRenderingContext2D, n: number, section: string) {
    const left = n % 2 === 0
    const W = NEWS_W - 2 * P
    text(ctx, String(n), left ? P : NEWS_W - P, 62, HEAD(26), left ? 'left' : 'right')
    text(ctx, 'The Building Years', NEWS_W / 2, 62, FELL(26), 'center')
    text(ctx, section.toUpperCase(), left ? NEWS_W - P : P, 60, CAPS(12, 600), left ? 'right' : 'left', 2)
    rule(ctx, P, 76, W, 2)
    rule(ctx, P, 81, W, 0.7)
  }

  draw(i: number, ctx: CanvasRenderingContext2D, k: number) {
    ctx.setTransform(k, 0, 0, k, 0, 0)
    ctx.clearRect(0, 0, NEWS_W, NEWS_H)
    ctx.drawImage(this.sheet(k, i), 0, 0, NEWS_W, NEWS_H)
    // ink on newsprint: a touch lighter than black, a touch uneven (multiplied in at the end)
    ;[this.front, this.inside1, this.inside2, this.back][i].call(this, ctx, k)
  }

  // --- page 1: the front -----------------------------------------------------------------------------
  private front(ctx: CanvasRenderingContext2D, k: number) {
    const { homes } = this.kit
    const s = story(homes)
    const W = NEWS_W - 2 * P
    // the ears and the masthead
    const ear = (x: number, lines: string[], align: CanvasTextAlign) => {
      lines.forEach((l, j) => text(ctx, l, x, 74 + j * 17, CAPS(11.5, j === 0 ? 700 : 500), align, 1.6))
    }
    ear(P, ['THE NETHERLANDS', '1945 – 1975', 'HOMES AND TOWNS'], 'left')
    ear(NEWS_W - P, ['A HOUSING ISSUE', 'SUPPLEMENT', 'FOUR PAGES'], 'right')
    text(ctx, 'The Building Years', NEWS_W / 2, 184, FELL(122), 'center')
    rule(ctx, P, 212, W, 4)
    rule(ctx, P, 220, W, 1)
    text(ctx, 'HOW THE NETHERLANDS HOUSED A GENERATION', P, 244, CAPS(12.5, 600), 'left', 2)
    text(ctx, 'COUNTS: CBS · PHOTOGRAPHS: ANEFO, NATIONAAL ARCHIEF', NEWS_W - P, 244, CAPS(12.5, 600), 'right', 2)
    rule(ctx, P, 258, W, 1)

    // the headline across the page, the deck under it
    text(ctx, s.headline, NEWS_W / 2, 390, HEAD(138), 'center', 1)
    const deck = wrap(ctx, s.deck, FELL(34, true), W - 160)
    deck.forEach((l, j) => text(ctx, l, NEWS_W / 2, 446 + j * 40, FELL(34, true), 'center'))
    const dy = 446 + (deck.length - 1) * 40 + 30

    // the lead photograph across the page
    const col = (W - 3 * GUT) / 4
    const capEnd = this.photo(ctx, 'aerial', P, dy, W, 660, k)

    // the story: three columns under the picture, with a drop cap; the figures in the fourth
    const top = capEnd + 34
    rule(ctx, P, top - 18, W, 1)
    const bottom = NEWS_H - 160
    const cx = (c: number) => P + c * (col + GUT)
    for (const c of [1, 2, 3]) rule(ctx, cx(c) - GUT / 2 - 0.4, top, 0.8, bottom - top + 14)
    const frames: Frame[] = [0, 1, 2].map((c) => ({ x: cx(c), y: top + 20, w: col, bottom: c === 2 ? bottom - 30 : bottom }))
    fit(ctx, s.lead, frames, { dropCap: true })
    text(ctx, 'Continued on page 2 ›', cx(2) + col, bottom + 8, BODY(16, true), 'right')

    // the figures, in the fourth column
    const bx = cx(3)
    rule(ctx, bx, top, col, 3)
    text(ctx, 'HOMES FINISHED', bx, top + 34, HEAD(28))
    let fy = top + 84
    for (const [yr, note] of [[1945, 'the year the war ended'], [1973, 'the record'], [2025, 'last year']] as const) {
      text(ctx, homes(yr), bx, fy + 8, HEAD(50))
      text(ctx, `${yr}, ${note}`, bx, fy + 36, BODY(16, true))
      fy += 106
    }
    rule(ctx, bx, fy - 20, col, 1)
    text(ctx, 'New homes completed in the', bx, fy + 8, BODY(15, true))
    text(ctx, 'Netherlands. Source: CBS.', bx, fy + 28, BODY(15, true))

    // the foot: what is inside
    rule(ctx, P, NEWS_H - 110, W, 2)
    text(ctx, 'INSIDE', P, NEWS_H - 78, CAPS(12, 700), 'left', 2)
    const inside = ['Public enemy number one, 2', 'Homes from the factory, 2', 'More households, smaller ones, 3', 'Cities built from scratch, 3', 'After the peak, 3']
    text(ctx, inside.join('   ·   '), P + 86, NEWS_H - 78, BODY(16.5))
  }

  // --- page 2: the shortage and the state ----------------------------------------------------------
  private inside1(ctx: CanvasRenderingContext2D, k: number) {
    const s = story(this.kit.homes)
    this.runningHead(ctx, 2, 'The shortage')
    const W = NEWS_W - 2 * P
    const col = (W - 3 * GUT) / 4
    const cx = (c: number) => P + c * (col + GUT)
    const bottom = NEWS_H - 80

    kicker(ctx, 'After the war', P, 112, W)
    const hy = headline(ctx, 'A shortage called public enemy number one', P, 232, W, 92)
    const top = hy + 52
    // the cranes across three columns; the story down the first, then on under the picture; the
    // concrete frame at the foot of the last column
    const capEnd = this.photo(ctx, 'works', cx(1), top - 14, 3 * col + 2 * GUT, 720, k)
    rule(ctx, cx(1) - GUT / 2 - 0.4, top - 14, 0.8, bottom - top + 14)
    for (const c of [2, 3]) rule(ctx, cx(c) - GUT / 2 - 0.4, capEnd + 18, 0.8, bottom - capEnd - 18)
    const frames: Frame[] = [
      { x: cx(0), y: top, w: col, bottom },
      { x: cx(1), y: capEnd + 36, w: col, bottom },
      { x: cx(2), y: capEnd + 36, w: col, bottom },
    ]
    // under the cranes, in the last column: the climb in figures, and the phrase of the time
    const fy = capEnd + 40
    rule(ctx, cx(3), fy - 6, col, 3)
    text(ctx, 'THE CLIMB', cx(3), fy + 30, HEAD(28))
    let ry = fy + 72
    for (const yr of [1945, 1950, 1955, 1960, 1964, 1968, 1973]) {
      text(ctx, String(yr), cx(3), ry, BODY(18, false, yr === 1973 ? 600 : 400))
      text(ctx, this.kit.homes(yr), cx(3) + col, ry, BODY(18, false, yr === 1973 ? 600 : 400), 'right')
      ctx.fillStyle = 'rgba(27, 26, 23, 0.3)'
      ctx.fillRect(cx(3), ry + 10, col, 0.6)
      ry += 34
    }
    text(ctx, 'New homes finished. Source: CBS', cx(3), ry + 8, BODY(14.5, true))
    const qy = ry + 70
    rule(ctx, cx(3), qy, col, 1)
    const q = wrap(ctx, '“Public enemy number one”: what post-war governments called the housing shortage.', FELL(30, true), col)
    q.forEach((l, j) => text(ctx, l, cx(3), qy + 46 + j * 36, FELL(30, true)))
    rule(ctx, cx(3), qy + 46 + (q.length - 1) * 36 + 26, col, 1)
    fit(ctx, [...s.shortage, '## Homes from the factory', ...s.concrete], frames, { dropCap: true })
  }

  // --- page 3: households, new towns, after the peak -------------------------------------------------
  private inside2(ctx: CanvasRenderingContext2D, k: number) {
    const { homes, years } = this.kit
    const s = story(homes)
    this.runningHead(ctx, 3, 'Demand and new towns')
    const W = NEWS_W - 2 * P
    const col = (W - 3 * GUT) / 4
    const cx = (c: number) => P + c * (col + GUT)

    // the chart across the top: every year's new homes, 1945–1990, the record in full ink
    kicker(ctx, 'A record that still stands', P, 112, W)
    text(ctx, 'New homes finished each year, 1945–1990', P, 166, BODY(18, true))
    const cTop = 200
    const cH = 250
    const span = years.filter((d) => d.year >= 1945 && d.year <= 1990)
    const x = d3.scaleBand(span.map((d) => d.year), [P + 64, P + W]).paddingInner(0.28)
    const yS = d3.scaleLinear([0, 160000], [cTop + cH, cTop])
    for (const v of [50000, 100000, 150000]) {
      ctx.fillStyle = 'rgba(27, 26, 23, 0.28)'
      ctx.fillRect(P + 64, yS(v), W - 64, 0.6)
      text(ctx, fmt(v), P + 52, yS(v) + 5, BODY(14), 'right')
    }
    const peak = span.reduce((a, b) => (b.homes > a.homes ? b : a))
    for (const d of span) {
      ctx.fillStyle = d === peak ? INK : 'rgba(27, 26, 23, 0.42)'
      ctx.fillRect(x(d.year)!, yS(d.homes), x.bandwidth(), cTop + cH - yS(d.homes))
    }
    rule(ctx, P + 64, cTop + cH, W - 64, 1.2)
    for (const yr of [1945, 1950, 1960, 1970, 1980, 1990]) text(ctx, String(yr), x(yr)! + x.bandwidth() / 2, cTop + cH + 22, BODY(14), 'center')
    text(ctx, `${peak.year}: ${homes(peak.year)}`, x(peak.year)! + x.bandwidth() / 2, yS(peak.homes) - 10, HEAD(22), 'center')
    text(ctx, 'Source: CBS', P + W, cTop + cH + 44, BODY(13.5, true), 'right')

    // two stories side by side: households, new towns
    const top = cTop + cH + 78
    const foot = 1290
    rule(ctx, P, top, W, 3)
    const half = 2 * col + GUT
    text(ctx, 'MORE HOUSEHOLDS, SMALLER ONES', P, top + 26, CAPS(13.5), 'left', 2.2)
    text(ctx, 'NEW TOWNS ON NEW LAND', cx(2), top + 26, CAPS(13.5), 'left', 2.2)
    headline(ctx, 'Every year needed more homes', P, top + 96, half, 54)
    headline(ctx, 'Cities built from scratch', cx(2), top + 96, half, 54)
    rule(ctx, cx(2) - GUT / 2 - 0.4, top + 10, 0.8, foot - top)
    const bodyTop = top + 132
    const cap1 = this.photo(ctx, 'woonwijk', P, bodyTop, half, 330, k)
    rule(ctx, cx(1) - GUT / 2 - 0.4, cap1 + 16, 0.8, foot - cap1 - 16)
    fit(ctx, s.households, [
      { x: P, y: cap1 + 34, w: col, bottom: foot - 10 },
      { x: cx(1), y: cap1 + 34, w: col, bottom: foot - 10 },
    ], { dropCap: true })
    const cap2 = this.photo(ctx, 'lelystad', cx(3), bodyTop, col, 500, k)
    fit(ctx, s.towns, [
      { x: cx(2), y: bodyTop + 16, w: col, bottom: foot - 10 },
      { x: cx(3), y: cap2 + 34, w: col, bottom: foot - 10 },
    ], { dropCap: true })

    // after the peak, across the foot: two columns, a quotation, the falling numbers
    const fy = 1326
    const bottom = NEWS_H - 80
    rule(ctx, P, fy, W, 3)
    text(ctx, 'AFTER THE PEAK', P, fy + 26, CAPS(13.5), 'left', 2.2)
    headline(ctx, 'The record did not last', P, fy + 92, half, 54)
    for (const c of [1, 2, 3]) rule(ctx, cx(c) - GUT / 2 - 0.4, fy + 116, 0.8, bottom - fy - 116)
    fit(ctx, s.after, [
      { x: P, y: fy + 140, w: col, bottom },
      { x: cx(1), y: fy + 140, w: col, bottom },
    ])
    // the pull quote
    const qx = cx(2)
    rule(ctx, qx, fy + 40, col, 1)
    const q = wrap(ctx, '“From 1964 to 1990 the country built 100,000 homes or more in all but one year.”', FELL(30, true), col)
    q.forEach((l, j) => text(ctx, l, qx, fy + 86 + j * 36, FELL(30, true)))
    rule(ctx, qx, fy + 86 + (q.length - 1) * 36 + 26, col, 1)
    // the table
    const bx = cx(3)
    text(ctx, 'HOMES FINISHED', bx, fy + 70, HEAD(26))
    let ry = fy + 112
    for (const yr of [1973, 1974, 1980, 1990, 2014, 2025]) {
      text(ctx, String(yr), bx, ry, BODY(18, false, yr === 1973 ? 600 : 400))
      text(ctx, homes(yr), bx + col, ry, BODY(18, false, yr === 1973 ? 600 : 400), 'right')
      ctx.fillStyle = 'rgba(27, 26, 23, 0.3)'
      ctx.fillRect(bx, ry + 10, col, 0.6)
      ry += 34
    }
    text(ctx, 'Source: CBS', bx, ry + 8, BODY(14.5, true))
  }

  // --- page 4: the back ---------------------------------------------------------------------------------
  private back(ctx: CanvasRenderingContext2D, k: number) {
    const W = NEWS_W - 2 * P
    this.runningHead(ctx, 4, 'The country at work')
    const col = (W - 3 * GUT) / 4
    const capEnd = this.photo(ctx, 'flats', P, 112, W, 900, k)
    const y = capEnd + 50
    rule(ctx, P, y, W, 3)
    this.photo(ctx, 'frame', P + 2 * (col + GUT), y + 30, 2 * col + GUT, 380, k)
    text(ctx, 'ABOUT THIS SUPPLEMENT', P, y + 30, CAPS(13.5), 'left', 2.2)
    const notes = [
      'The Building Years was made for The Housing Issue. Counts of new homes are from CBS, Statistics Netherlands (table 82235, new homes completed each year).',
      'The photographs are from the Anefo press agency, held by the Nationaal Archief in The Hague.',
    ]
    flow(ctx, notes, [{ x: P, y: y + 72, w: 2 * col + GUT, bottom: NEWS_H - 200 }], { size: 20 })
    text(ctx, 'The Building Years', P, NEWS_H - 120, FELL(54))
    text(ctx, '1945 – 1975', P, NEWS_H - 80, FELL(28, true))
  }
}

let ready: Promise<Pages> | null = null

/** The supplement's pages, once their photographs and the counts are in. */
export function newspaperPages() {
  return (ready ??= (async () => {
    const base = import.meta.env.BASE_URL
    const img = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const i = new Image()
        i.onload = () => resolve(i)
        i.onerror = reject
        i.src = base + src
      })
    const keys = Object.keys(PHOTOS) as PhotoKey[]
    const [b, ...images] = await Promise.all([
      fetch(base + 'data/building.json').then((r) => r.json()),
      ...keys.map((key) => img(PHOTOS[key].src)),
      document.fonts.load(FELL(40)),
      document.fonts.load(FELL(40, true)),
      document.fonts.load(HEAD(40)),
      document.fonts.load(BODY(19)),
      document.fonts.load(BODY(19, true)),
      document.fonts.load(BODY(19, false, 600)),
      document.fonts.load(CAPS(13)),
    ])
    const years = (b.series as { year: number; newBuild: number | null }[]).filter((d) => d.newBuild != null).map((d) => ({ year: d.year, homes: d.newBuild! }))
    const homes = (y: number) => fmt(years.find((d) => d.year === y)?.homes ?? 0)
    const photos = Object.fromEntries(keys.map((key, i) => [key, images[i] as HTMLImageElement])) as Record<PhotoKey, HTMLImageElement>
    return new Pages({ photos, homes, years })
  })())
}
