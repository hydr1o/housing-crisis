import { disk, ellipsePoint, leaf, loop, moon, mountain, PALETTE, scrawl, stone, torn, underline } from './art/art'
import { Art, Dot, El, Pencil, Text, type Box } from './page/elements'
import { INK, IVORY, PageCanvas } from './page/PageCanvas'

/**
 * The issue: six live pages. Each page is a list of elements in page pixels (1068 × 1472, the
 * running header sits at y 90 and the footer rule at y 1390), with its behaviour declared
 * right next to it. Placeholder copy and generated artwork throughout.
 */

const display = (size: number) => `800 ${size}px "Inter Tight"`
const bold = (size: number) => `700 ${size}px "Inter Tight"`
const body = (size = 25) => `400 ${size}px "Inter"`
const medium = (size = 25) => `500 ${size}px "Inter"`
const italic = (size: number) => `italic 400 ${size}px "Inter"`
const mono = (size: number) => `400 ${size}px "IBM Plex Mono"`

const { sage, blush, lavender } = PALETTE

export interface Navigator {
  goTo(page: number): void
}

// --- reusable behaviours ------------------------------------------------------------------

/** Lifts a cutout off the paper on hover. */
function liftable(el: El, extra: Record<string, number> = {}) {
  return el.on({ hover: (on) => el.nudge({ lift: 1, scale: 0.035, ty: -8, ...extra }, on) })
}

/** Sways while hovered (an ambient motion gated by a spring, so it eases in and out). */
function swaying(el: El, amount = 6, speed = 3.4) {
  el.on({ hover: (on) => el.to({ sway: on ? 1 : 0 }, 50, 1) })
  el.ambient = (time) => {
    const s = el.v('sway')
    if (s === 0 && el.v('wobble') === 0) return false
    el.set({ wobble: Math.sin(time * speed) * amount * s })
    return true
  }
  return el
}

// --- composite elements -------------------------------------------------------------------

/** A contents line: number, title, a marker swipe and an arrow on hover. */
class Row extends El {
  constructor(box: Box, private num: string, private title: string, private last = false) {
    super(box)
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const swipe = this.v('swipe')
    const arrow = this.v('arrow')
    const nx = this.v('nx')
    ctx.fillStyle = INK
    ctx.globalAlpha = 0.35
    ctx.fillRect(0, 0, this.w, 1.5)
    if (this.last) ctx.fillRect(0, this.h, this.w, 1.5)
    ctx.globalAlpha = 1
    if (swipe > 0.001) {
      ctx.fillStyle = blush
      ctx.fillRect(0, 8, this.w * swipe, this.h - 16)
    }
    ctx.fillStyle = INK
    ctx.textBaseline = 'middle'
    ctx.font = display(40)
    ctx.fillText(this.num, 10 + nx, this.h / 2 + 2)
    ctx.font = medium(26)
    ctx.fillText(this.title, 92 + nx * 0.5, this.h / 2 + 1)
    if (arrow > 0.01) {
      ctx.globalAlpha = Math.min(1, arrow)
      ctx.textAlign = 'right'
      ctx.font = bold(32)
      ctx.fillText('→', this.w - 14 - (1 - arrow) * 18, this.h / 2)
    }
  }
}

/** Torn paper carrying a line of type; they move together. */
class Label extends Art {
  constructor(box: Box, images: CanvasImageSource[], private label: { text: string; font: string; color: string }) {
    super(box, images)
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    super.draw(ctx)
    ctx.shadowColor = 'transparent'
    ctx.globalAlpha = 1
    ctx.fillStyle = this.label.color
    ctx.font = this.label.font
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(this.label.text, this.w / 2, this.h / 2 + 2)
  }
}

/** A specimen tile: paper that changes colour on click, a cutout, a label that swaps on hover. */
class Tile extends El {
  private turns = 0

  constructor(
    box: Box,
    private papers: CanvasImageSource[],
    private cutout: CanvasImageSource,
    private cut: Box,
    private name: string,
    private caption: string,
  ) {
    super(box)
  }

  cycle() {
    this.turns += 1
    this.to({ t: this.turns }, 120, 1)
  }

  protected draw(ctx: CanvasRenderingContext2D) {
    const paperH = this.h - 72
    const t = this.v('t')
    const i = Math.floor(t)
    const f = t - i
    const n = this.papers.length
    ctx.drawImage(this.papers[i % n], 0, 0, this.w, paperH)
    ctx.shadowColor = 'transparent'
    if (f > 0.002) {
      ctx.save()
      ctx.globalAlpha *= f
      ctx.drawImage(this.papers[(i + 1) % n], 0, 0, this.w, paperH)
      ctx.restore()
    }
    const lift = this.v('lift')
    ctx.shadowColor = `rgba(28, 24, 26, ${0.22 + 0.12 * lift})`
    ctx.shadowBlur = 8 + 14 * lift
    ctx.shadowOffsetY = 4 + 8 * lift
    const c = this.cut
    ctx.drawImage(this.cutout, c.x, c.y + this.v('inner'), c.w, c.h)
    ctx.shadowColor = 'transparent'
    const mix = Math.min(1, Math.max(0, this.v('mix')))
    const base = ctx.globalAlpha
    ctx.fillStyle = INK
    ctx.textBaseline = 'top'
    ctx.globalAlpha = base * (1 - mix)
    ctx.font = bold(32)
    ctx.fillText(this.name, 6, paperH + 18)
    ctx.globalAlpha = base * mix
    ctx.font = medium(23)
    ctx.fillText(this.caption, 6, paperH + 22)
  }
}

// --- pages --------------------------------------------------------------------------------

function cover() {
  const page = new PageCanvas(0, {
    alt: 'Cover: a grayscale mountain range over a lavender disk, a sage panel and a torn blush strip.',
    text: 'Margins. Issue 01.\n\nNotes on space, paper and motion.',
  })
  const tag = new Text({ x: 108, y: 96, w: 150, h: 46 }, { text: 'ISSUE 01', font: mono(18), lineHeight: 20, color: IVORY, background: INK })
  const masthead = new Text(
    { x: 96, y: 150, w: 900, h: 240 },
    { text: 'Margins', font: display(250), lineHeight: 240, color: INK, tracking: -12, highlight: lavender },
  )
  masthead.on({ hover: (on) => masthead.to({ swipe: on ? 1 : 0 }, 140, 1) })
  const panel = new Art({ x: 150, y: 500, w: 330, h: 560 }, [torn(330, 560, sage, 11)]).pose({ rot: 2 })
  const sun = new Art({ x: 470, y: 400, w: 470, h: 470 }, [disk(470, lavender), disk(470, blush), disk(470, sage)])
  sun.hitArea = 'circle'
  sun.on({ hover: (on) => sun.nudge({ scale: 0.04 }, on), click: () => sun.cycle() })
  const orbit = { cx: 690, cy: 640, rx: 320, ry: 92, tilt: -0.16 }
  const ring = new Pencil(loop(orbit.cx, orbit.cy, orbit.rx, orbit.ry, { tilt: orbit.tilt, seed: 4, turns: 1.05 }), INK, 2.2)
  const moonlet = new Dot(orbit.cx, orbit.cy, 11, INK)
  moonlet.ambient = (time) => {
    const [x, y] = ellipsePoint(orbit.cx, orbit.cy, orbit.rx, orbit.ry, orbit.tilt, time * 0.6)
    moonlet.set({ tx: x - orbit.cx, ty: y - orbit.cy })
    return true
  }
  const range = liftable(new Art({ x: 100, y: 560, w: 880, h: 540 }, [mountain(880, 540, 7)], 0.5), { rot: -1 })
  const strip = new Art({ x: 60, y: 1040, w: 920, h: 120 }, [torn(920, 120, blush, 21, { amp: 9 })]).pose({ rot: -3 })
  strip.on({ hover: (on) => strip.nudge({ tx: 36, rot: 1.5 }, on) })
  const line = new Text(
    { x: 108, y: 1290, w: 880, h: 70 },
    { text: 'Notes on space, paper and motion.', font: bold(50), lineHeight: 56, color: INK, tracking: -1.5 },
  )
  return page.add(tag, masthead, panel, sun, ring, moonlet, range, strip, line)
}

function contents(nav: Navigator) {
  const page = new PageCanvas(1, {
    furniture: true,
    alt: 'Contents page with a grayscale leaf and stone over torn lavender and sage paper.',
    text: 'In this issue. 03 Still, then moving. 04 Room to think. 05 Four small tests. 06 Back cover.\n\nEverything on these pages is drawn live onto the paper.',
  })
  const heading = new Text(
    { x: 108, y: 190, w: 800, h: 300 },
    { text: 'In this\nissue', font: display(150), lineHeight: 140, color: INK, tracking: -6 },
  )
  const intro = new Text(
    { x: 108, y: 520, w: 340, h: 320 },
    {
      text: 'Everything on these pages is drawn live onto the paper. Hover to see it respond. Click a line to jump there.',
      font: body(25),
      lineHeight: 37,
      color: INK,
    },
  )
  const entries: [string, string, number][] = [
    ['03', 'Still, then moving', 2],
    ['04', 'Room to think', 3],
    ['05', 'Four small tests', 4],
    ['06', 'Back cover', 5],
  ]
  const rows = entries.map(([num, title, target], i) => {
    const row = new Row({ x: 500, y: 520 + i * 92, w: 460, h: 92 }, num, title, i === entries.length - 1)
    return row.on({
      hover: (on) => row.to({ swipe: on ? 1 : 0, arrow: on ? 1 : 0, nx: on ? 10 : 0 }, 220, 0.9),
      click: () => nav.goTo(target),
    })
  })
  const square = new Art({ x: 140, y: 930, w: 380, h: 340 }, [torn(380, 340, lavender, 31)]).pose({ rot: -4 })
  const strip = new Art({ x: 600, y: 940, w: 320, h: 70 }, [torn(320, 70, sage, 33)]).pose({ rot: 4 })
  const rock = liftable(new Art({ x: 560, y: 990, w: 320, h: 250 }, [stone(320, 250, 5)], 0.4))
  const sprig = swaying(new Art({ x: 250, y: 820, w: 240, h: 450 }, [leaf(240, 450, 3)], 0.45).pose({ rot: 16 }))
  sprig.origin = [0.5, 0.95]
  const mark = new Pencil(scrawl(560, 1310, 860, 1290, 6, 8, 2), INK, 2)
  return page.add(heading, intro, ...rows, square, strip, rock, sprig, mark)
}

function stillMoving() {
  const page = new PageCanvas(2, {
    furniture: true,
    alt: 'A grayscale moon over a blush disk, with a sage strip of torn paper and a pencil loop.',
    text: 'Still, then moving.\n\nA still image, a small gesture, and the page answers back.',
  })
  const heading = new Text(
    { x: 108, y: 180, w: 820, h: 280 },
    { text: 'Still, then\nmoving', font: display(140), lineHeight: 130, color: INK, tracking: -5 },
  )
  const ring = new Pencil(loop(330, 398, 250, 82, { tilt: -0.05, seed: 8 }), INK, 2.6).pose({ draw: 0 })
  heading.on({ hover: (on) => ring.to({ draw: on ? 1 : 0 }, 40, 1) })
  const caption = new Text(
    { x: 108, y: 500, w: 320, h: 180 },
    { text: 'A still image, a small gesture, and the page answers back.', font: medium(25), lineHeight: 36, color: INK },
  )
  const sun = new Art({ x: 430, y: 470, w: 540, h: 540 }, [disk(540, blush)])
  const note = new Text(
    { x: 150, y: 830, w: 250, h: 240 },
    { text: 'You found the note under the strip. Nothing on this page is a flat image.', font: italic(24), lineHeight: 34, color: INK },
  )
  const strip = new Art({ x: 120, y: 720, w: 320, h: 600 }, [torn(320, 600, sage, 41)]).pose({ rot: -2 })
  strip.on({ hover: (on) => strip.nudge({ tx: 340, rot: 8, lift: 0.6 }, on, 120, 0.8) })
  const orb = liftable(new Art({ x: 490, y: 610, w: 420, h: 420 }, [moon(420, 2)], 0.5), { scale: 0.05 })
  orb.hitArea = 'circle'
  const sliver = new Art({ x: 560, y: 1080, w: 400, h: 90 }, [torn(400, 90, lavender, 43)]).pose({ rot: 5 })
  const mark = new Pencil(scrawl(600, 1240, 900, 1210, 9, 9, 2.5), INK, 2)
  return page.add(heading, ring, caption, sun, note, strip, orb, sliver, mark)
}

function roomToThink() {
  const page = new PageCanvas(3, {
    furniture: true,
    dark: true,
    alt: 'Dark page with two columns of text, a stone texture, a pull quote on blush paper and a grayscale leaf.',
    text:
      'Room to think.\n\nA margin is not leftover space. It is where the eye rests before the next idea, and where a page decides how loud it wants to be.\n\n' +
      'These pages are drawn in the browser, frame by frame. The paper bends in three dimensions; the ink on it can still move.\n\nSpace is part of the story.',
  })
  const block = new Art({ x: 90, y: 170, w: 640, h: 330 }, [torn(640, 330, lavender, 51)]).pose({ rot: -1.5 })
  const heading = new Text(
    { x: 124, y: 196, w: 600, h: 280 },
    { text: 'Room to\nthink', font: display(140), lineHeight: 128, color: INK, tracking: -5 },
  )
  heading.on({ hover: (on) => block.nudge({ tx: 16, rot: -2.5, lift: 0.5 }, on) })
  const backing = new Art({ x: 720, y: 170, w: 250, h: 330 }, [torn(250, 330, sage, 53)]).pose({ rot: 3 })
  const rock = liftable(new Art({ x: 740, y: 200, w: 210, h: 270 }, [stone(210, 270, 12)], 0.5).pose({ rot: -2 }))
  const col = (x: number, text: string) =>
    new Text({ x, y: 560, w: 390, h: 320 }, { text, font: body(25), lineHeight: 38, color: IVORY })
  const left = col(
    108,
    'A margin is not leftover space. It is where the eye rests before the next idea, and where a page decides how loud it wants to be.',
  )
  const right = col(540, 'These pages are drawn in the browser, frame by frame. The paper bends in three dimensions; the ink on it can still move.')
  const under = new Pencil(underline(240, 1064, 580, 14), IVORY, 2.4).pose({ draw: 0 })
  const quote = new Label({ x: 140, y: 900, w: 780, h: 130 }, [torn(780, 130, blush, 55)], {
    text: 'Space is part of the story.',
    font: italic(46),
    color: INK,
  }).pose({ rot: -1 })
  quote.on({
    hover: (on) => {
      quote.nudge({ rot: -1.5, scale: 0.03, lift: 0.6 }, on)
      under.to({ draw: on ? 1 : 0 }, 40, 1)
    },
  })
  const shape = new Art({ x: 420, y: 1130, w: 420, h: 210 }, [torn(420, 210, lavender, 57)]).pose({ rot: 3 })
  const sprig = swaying(new Art({ x: 280, y: 1000, w: 230, h: 400 }, [leaf(230, 400, 19)], 0.5).pose({ rot: -68 }), 4)
  const ring = new Pencil(loop(780, 1250, 120, 56, { seed: 21, tilt: 0.2 }), IVORY, 2)
  return page.add(block, heading, backing, rock, left, right, quote, under, shape, sprig, ring)
}

function smallTests() {
  const page = new PageCanvas(4, {
    furniture: true,
    alt: 'Four specimen tiles on torn pastel paper: a mountain, a moon, a leaf and a stone.',
    text: 'Four small tests.\n\nHover a tile to lift it. Click it to change the paper.\n\nRidge. Moon. Leaf. Stone.',
  })
  const heading = new Text(
    { x: 108, y: 180, w: 860, h: 130 },
    { text: 'Four small tests', font: display(112), lineHeight: 112, color: INK, tracking: -4 },
  )
  const intro = new Text(
    { x: 108, y: 320, w: 640, h: 100 },
    { text: 'Hover a tile to lift it. Click it to change the paper.', font: body(26), lineHeight: 38, color: INK },
  )
  const colors = [sage, blush, lavender]
  const specs: [number, number, CanvasImageSource, Box, string, string][] = [
    [108, 450, mountain(340, 210, 23), { x: 30, y: 74, w: 340, h: 210 }, 'Ridge', 'Generated, not photographed'],
    [560, 450, moon(230, 4), { x: 85, y: 64, w: 230, h: 230 }, 'Moon', 'Shaded pixel by pixel'],
    [108, 910, leaf(150, 300, 29), { x: 125, y: 28, w: 150, h: 300 }, 'Leaf', 'Vector, then grained'],
    [560, 910, stone(280, 220, 31), { x: 60, y: 68, w: 280, h: 220 }, 'Stone', 'Noise and hillshade'],
  ]
  const tiles = specs.map(([x, y, cutout, cut, name, caption], i) => {
    const papers = colors.map((_, k) => torn(400, 358, colors[(i + k) % 3], 60 + i * 3 + k))
    const tilt = i % 3 === 0 ? -1.2 : 1.2
    const tile = new Tile({ x, y, w: 400, h: 430 }, papers, cutout, cut, name, caption).pose({ rot: tilt })
    return tile.on({
      hover: (on) => tile.nudge({ lift: 1, scale: 0.03, inner: -10, mix: 1, rot: -tilt }, on, 200, 0.7),
      click: () => tile.cycle(),
    })
  })
  return page.add(heading, intro, ...tiles)
}

function backCover(nav: Navigator) {
  const page = new PageCanvas(5, {
    alt: 'Back cover: a grayscale leaf over a lavender disk with small torn sage and blush pieces.',
    text: 'Margins.\n\nBack to the cover.\n\nNotes on space, paper and motion.',
  })
  const title = new Text(
    { x: 108, y: 220, w: 880, h: 240 },
    { text: 'Margins', font: display(220), lineHeight: 210, color: INK, tracking: -10 },
  )
  const link = new Text(
    { x: 108, y: 470, w: 520, h: 56 },
    { text: '← Back to the cover', font: medium(34), lineHeight: 44, color: INK, highlight: blush },
  )
  link.on({ hover: (on) => link.to({ swipe: on ? 1 : 0 }, 200, 0.9), click: () => nav.goTo(0) })
  const sun = new Art({ x: 300, y: 640, w: 520, h: 520 }, [disk(520, lavender)])
  const scrap = new Art({ x: 200, y: 1010, w: 220, h: 90 }, [torn(220, 90, sage, 71)]).pose({ rot: 8 })
  const sprig = swaying(new Art({ x: 420, y: 540, w: 300, h: 560 }, [leaf(300, 560, 37)], 0.45).pose({ rot: 24 }))
  sprig.origin = [0.5, 0.95]
  const strip = new Art({ x: 560, y: 1050, w: 280, h: 110 }, [torn(280, 110, blush, 73)]).pose({ rot: -6 })
  const small = new Text({ x: 108, y: 1330, w: 600, h: 40 }, { text: 'Notes on space, paper and motion.', font: medium(22), lineHeight: 30, color: INK })
  return page.add(title, link, sun, scrap, sprig, strip, small)
}

export function buildIssue(nav: Navigator): PageCanvas[] {
  return [cover(), contents(nav), stillMoving(), roomToThink(), smallTests(), backCover(nav)]
}
