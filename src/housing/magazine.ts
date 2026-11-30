import * as d3 from 'd3'
import { El, Text, type TextStyle } from '../page/elements'
import { PageCanvas, PAGE_H, PAGE_W } from '../page/PageCanvas'
import {
  Chart,
  MAP_TAGS,
  paintAffordability,
  paintCompletions,
  paintLadder,
  paintMap3D,
  paintProvinceBars,
  paintProvinceLines,
  paintRanking,
  paintRentAnswer,
  paintRentRow,
  paintTenureSpread,
  text as chartText,
  type Paint,
} from './canvas/charts'
import { Legend, RichText, Rule, textHeight, type LegendItem } from './canvas/text'
import { C, sans, serif } from './canvas/theme'
import { affordability, completions } from './data'

/**
 * "The Housing Issue" as a broadsheet-scale magazine: a six-column grid, small type, big
 * graphics. Pages are 1068 × 1472 units; at the fitted view body text is tiny on purpose (zoom
 * in to read, as with a printed page). Copy past the first paragraphs is placeholder; every
 * figure is invented (data.ts).
 */

// --- grid ---------------------------------------------------------------------------------

const M = 60
const GUT = 18
const COL = (PAGE_W - 2 * M - 5 * GUT) / 6
const colX = (i: number) => M + i * (COL + GUT)
const span = (n: number) => n * COL + (n - 1) * GUT
const TOP = 78
const BOTTOM = 1428

/** The cover title, which the opening animation types out; main.ts reads it. */
export const coverTitle = {
  text: 'THE HOUSING ISSUE',
  font: sans(800, 34),
  tracking: 1,
  lineHeight: 38,
  left: 0,
  y: 66,
  el: null as Text | null,
}

const BODY = { font: serif(400, 12.5), lineHeight: 17.5, color: C.ink, paraGap: 7 }

// --- running head -------------------------------------------------------------------------

function folio(ctx: CanvasRenderingContext2D, index: number) {
  const left = index % 2 === 1
  chartText(ctx, 'THE HOUSING ISSUE', PAGE_W / 2, 40, serif(500, 11), C.ink, 'center', false, 1.4)
  chartText(ctx, String(index + 1), left ? M : PAGE_W - M, 40, sans(700, 13), C.ink, left ? 'left' : 'right')
  ctx.fillStyle = C.ink
  ctx.fillRect(M, 52, PAGE_W - 2 * M, 0.8)
}

// --- placeholder copy ---------------------------------------------------------------------

const POOL = [
  'Housing associations say the queue for a social home in the four largest cities now runs to more than a decade.',
  'Municipalities have land, but not the staff to zone it quickly enough.',
  'Every rise in interest rates since 2022 has cooled bidding, but not prices, which barely paused.',
  'Builders point to the cost of materials, which rose faster than any other input after the pandemic.',
  'In smaller towns, a single new development can double the number of homes for sale in a year.',
  'First-time buyers increasingly rely on gifts from parents, a quiet transfer that shapes who can buy at all.',
  'Rents in the private sector rose faster than wages in every year of the last decade.',
  'Young adults leave home later than they did a generation ago, and many return after university.',
  'Planning rules meant to protect the countryside also limit how far towns can grow.',
  'The nitrogen ruling of 2019 froze thousands of permits overnight, a delay the sector still feels.',
  'Investors bought a growing share of starter homes until a new rule made buy-to-let less attractive.',
  'Commuting farther is the most common way households trade money for space.',
  'Older homeowners stay put, partly because moving to something smaller costs more than staying.',
  'Converting offices to flats has added homes quickly, though rarely the family homes most in demand.',
  'Some economists argue that the mortgage-interest deduction, slowly being phased out, inflated prices for decades.',
  'Local opposition to new projects is strongest where prices are highest.',
  'Flexible contracts make it harder for many young workers to get a mortgage at all.',
  'Temporary homes built on vacant lots have become a stopgap for students and newcomers.',
  'Waiting lists measure time, not need; families in urgent situations can jump ahead.',
  'A shortage of construction workers means even approved projects start late.',
  'Population growth came mostly from migration, concentrated in the same cities where housing was scarcest.',
  'The average household is smaller than ever, so the same population needs more homes.',
  'Prices fell briefly in 2023, then recovered within a year.',
  'Rents in the regulated sector are capped, which keeps them low but gives landlords little reason to build.',
]

/** Deterministic placeholder paragraphs: walks a shuffled pool, so no sentence repeats until it runs out. */
function filler(seed: number, paragraphs: number, sentences = 4) {
  const shuffle = d3.shuffler(d3.randomLcg(seed))
  let order: string[] = []
  const next = () => {
    if (!order.length) order = shuffle([...POOL])
    return order.pop()!
  }
  return Array.from({ length: paragraphs }, () => Array.from({ length: sentences }, next).join(' '))
}

// --- building blocks ----------------------------------------------------------------------

class Block extends El {
  constructor(box: { x: number; y: number; w: number; h: number }, private color: string) {
    super(box)
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    ctx.fillStyle = this.color
    ctx.fillRect(0, 0, this.w, this.h)
  }
}

function txt(p: PageCanvas, x: number, y: number, w: number, text: string, font: string, lineHeight: number, color: string = C.ink, style: Partial<TextStyle> = {}) {
  const h = textHeight(text, font, lineHeight, w, style.tracking)
  p.add(new Text({ x, y, w, h }, { text, font, lineHeight, color, ...style }))
  return y + h
}

function kicker(p: PageCanvas, x: number, y: number, w: number, s: string, color: string = C.price) {
  return txt(p, x, y, w, s.toUpperCase(), sans(700, 10), 13, color, { tracking: 1.6 })
}

/**
 * Body copy flowed into side-by-side columns: never more than two in a block (house rule —
 * wider blocks pair two columns with a sidebar instead).
 */
function body(p: PageCanvas, x: number, y: number, cols: 1 | 2, bottom: number, paras: string[], opts: { dropCap?: boolean; jump?: string; colW?: number } = {}) {
  const colW = opts.colW ?? COL
  const rt = new RichText(x, y, colW, paras, {
    ...BODY,
    dropCap: opts.dropCap ? { font: serif(500, 52), lines: 3 } : undefined,
    columns: { count: cols, gap: GUT, height: bottom - y, jump: opts.jump },
  })
  // hairlines between columns, as in print
  for (let i = 1; i < cols; i++) p.add(new Block({ x: x + i * (colW + GUT) - GUT / 2 - 0.3, y, w: 0.6, h: bottom - y }, C.rule))
  p.add(...rt.spans, rt)
  return rt
}

function figHead(p: PageCanvas, x: number, y: number, w: number, title: string, sub: string, legend?: LegendItem[]) {
  y = txt(p, x, y, w, title, sans(700, 15), 19)
  y = txt(p, x, y + 2, w, sub, sans(400, 11), 14.5, C.ink2)
  if (legend) {
    const l = new Legend(x, y + 7, w, legend, 11)
    p.add(l)
    y += 7 + l.h
  }
  return y + 10
}

const source = (p: PageCanvas, x: number, y: number, w: number, s = 'Source: invented data for layout purposes') => txt(p, x, y, w, s, sans(400, 8.5), 11, C.ink3)

const chart = (p: PageCanvas, x: number, y: number, w: number, h: number, paint: Paint, tags?: string) => {
  p.add(new Chart({ x, y, w, h }, paint, tags))
  return y + h
}

const page = (index: number, alt: string, text: string, furniture = true) => new PageCanvas(index, { alt, text, folio: furniture ? folio : undefined })

/** A sparkline for the stat column. */
function spark(kind: 'price' | 'income' | 'built', key: string): Paint {
  const paint: Paint = (ctx, a, w, h) => {
    ctx.globalAlpha = a(key)
    if (kind === 'built') {
      const x = d3.scaleBand(completions.map((d) => d.year), [0, w]).paddingInner(0.3)
      const y = d3.scaleLinear([0, 110], [h, 0])
      for (const d of completions) {
        ctx.fillStyle = d.year >= 2022 ? C.income : C.muted
        ctx.fillRect(x(d.year)!, y(d.homes), x.bandwidth(), h - y(d.homes))
      }
      ctx.fillStyle = C.price
      ctx.fillRect(x(2022)!, y(100) - 0.8, w - x(2022)!, 1.6)
    } else {
      const x = d3.scaleLinear([1995, 2025], [0, w - 4])
      const y = d3.scaleLinear([80, 480], [h, 2])
      ctx.beginPath()
      d3.line<(typeof affordability)[number]>().x((d) => x(d.year)).y((d) => y(kind === 'price' ? d.price : d.income)).curve(d3.curveMonotoneX).context(ctx)(affordability)
      ctx.strokeStyle = kind === 'price' ? C.price : C.income
      ctx.lineWidth = 1.8
      ctx.stroke()
      ctx.fillStyle = C.axis
      ctx.fillRect(0, y(100), w, 0.6)
    }
    ctx.globalAlpha = 1
  }
  paint.gaze = () => key
  return paint
}

// --- pages --------------------------------------------------------------------------------

function cover() {
  const p = page(0, 'Cover: The Housing Issue. Ran Out of Room. A 3D map of Dutch provinces.', 'The Housing Issue. Ran Out of Room.', false)
  const title = coverTitle
  title.left = M
  title.el = new Text(
    { x: M, y: title.y, w: 700, h: title.lineHeight },
    { text: title.text, font: title.font, lineHeight: title.lineHeight, color: C.ink, tracking: title.tracking },
  )
  p.add(title.el)
  p.add(new Block({ x: M, y: 112, w: PAGE_W - 2 * M, h: 4 }, C.ink), new Block({ x: M, y: 119, w: PAGE_W - 2 * M, h: 0.8 }, C.ink))
  let y = txt(p, M - 4, 150, 800, 'Ran Out\nof Room', serif(500, 128), 116, C.ink, { tracking: -3 })
  y = txt(p, M, y + 22, span(2), 'Why the Netherlands built too few homes for too many people, and what it cost a generation.', serif(400, 21), 27, C.ink2)
  let yy = y + 40
  yy = kicker(p, M, yy, span(2), 'Inside this issue', C.ink)
  p.add(new Rule(M, yy + 6, span(2), C.ink, 0.8))
  yy += 16
  for (const [n, s] of [
    ['3', 'Prices left incomes behind'],
    ['4', 'Building, but never enough'],
    ['7', 'A crisis with a postcode'],
    ['8', 'Who gets a home'],
    ['10', 'Rent or buy?'],
  ]) {
    txt(p, M, yy, 28, n, sans(700, 11), 18)
    yy = txt(p, M + 28, yy, span(2) - 28, s, serif(400, 13), 18)
    yy += 3
  }
  chart(
    p,
    200,
    330,
    PAGE_W - 200,
    PAGE_H - 330,
    paintMap3D({ pitch: 50, turn: 16, height: 16, anchor: [0.56, 0.55], fill: 0.94 }, { labels: true, cityLabels: ['amsterdam', 'rotterdam', 'utrecht', 'groningen', 'eindhoven'], fade: { right: 0.16, bottom: 0.15 } }),
    MAP_TAGS,
  )
  return p
}

function opener() {
  const p = page(1, 'Opening page: headline, standfirst, three columns of text and key figures.', 'The Country That Ran Out of Room.')
  // the header box: headline left, standfirst right, a rule between, a heavy rule below
  let y = kicker(p, M, TOP + 10, span(4), 'The Netherlands')
  y = txt(p, M, y + 10, span(4), 'The Country That\nRan Out of Room', sans(800, 56), 56, C.ink, { tracking: -1.4 })
  txt(p, M, y + 16, span(4), 'BY AUTHOR NAME, GRAPHICS EDITOR AND DATA REPORTER', sans(700, 8.5), 11, C.ink, { tracking: 1.2 })
  p.add(new Block({ x: colX(4) - GUT / 2, y: TOP + 6, w: 0.8, h: 230 }, C.ink3))
  txt(p, colX(4) + 4, TOP + 22, span(2) - 4, 'For a generation, the Dutch added people faster than they added homes. Prices did the rest, and a country of builders became one of the hardest places in Europe to find a place to live.', serif(400, 19), 25, C.ink)
  p.add(new Block({ x: M, y: TOP + 244, w: PAGE_W - 2 * M, h: 5 }, C.ink))

  const top = TOP + 270
  body(
    p,
    colX(0),
    top,
    2,
    BOTTOM,
    [
      'Twenty years ago, a nurse and a teacher in Utrecht could buy a terraced house with a little over five years of their combined income. Today the same house costs closer to ten. [House prices have more than quadrupled since 1995](prices); [incomes have grown by about three-quarters](incomes).',
      'The climb was not a straight line. After the financial crisis, [prices fell for five straight years](crisis), and the market seemed to have found its floor. Then mortgage rates sank to almost nothing, and buyers who could borrow more simply did. By [the summer of 2022](peak), the average home sold well above its asking price.',
      'What remains is [a gap that wages cannot close](gap): not in a decade, and perhaps not in a generation.',
      ...filler(11, 9),
    ],
    { dropCap: true, jump: 'Continued on Page 11', colW: (span(3) - GUT) / 2 },
  )

  // the stat column
  const sx = colX(3) + 8
  const sw = span(3) - 8
  p.add(new Block({ x: colX(3) - GUT / 2, y: top, w: 0.6, h: BOTTOM - top }, C.rule))
  let sy = kicker(p, sx, top, sw, 'By the numbers', C.ink)
  sy += 18
  const stat = (big: string, caption: string, paint: Paint, key: string) => {
    sy = txt(p, sx, sy, sw, big, sans(700, 92), 92, C.ink, { tracking: -3 })
    sy = txt(p, sx, sy + 4, span(2), caption, serif(400, 13), 18, C.ink2)
    sy = chart(p, sx, sy + 14, sw, 120, paint, key) + 26
    p.add(new Rule(sx, sy, sw, C.rule, 0.8))
    sy += 26
  }
  stat('×4.6', 'Average house prices since 1995. Incomes, over the same years, rose 1.8 times.', spark('price', 'prices'), 'prices')
  stat('×1.8', 'Median household income since 1995, before tax and adjusted for nothing at all.', spark('income', 'incomes'), 'incomes')
  stat('401,000', 'Homes the country is short, by one invented estimate: about one for every 20 households.', spark('built', 'target'), 'target')
  return p
}

function prices() {
  const p = page(2, 'Chart: house prices against incomes since 1995, and the same line for each province.', 'Prices left incomes behind.')
  let y = figHead(p, M, TOP + 6, span(4), 'Prices left incomes behind', 'Average house price and median household income, indexed to 1995 = 100', [
    { kind: 'line', color: C.price, label: 'House prices' },
    { kind: 'line', color: C.income, label: 'Incomes' },
  ])
  y = chart(p, M, y + 4, PAGE_W - 2 * M, 650, paintAffordability)
  y = source(p, M, y + 6, 400) + 34
  p.add(new Rule(M, y, PAGE_W - 2 * M, C.ink, 0.8))
  y = figHead(p, M, y + 14, span(4), 'Same climb, different heights', 'Price index by province, 1995 = 100. Grey: the national line, rescaled for comparison.')
  y = chart(p, M, y + 4, PAGE_W - 2 * M, 290, paintProvinceLines)
  y += 26
  p.add(new Rule(M, y, PAGE_W - 2 * M, C.ink, 0.8))
  const reads: [string, string][] = [
    ['The crash', 'For [five straight years after 2008](crisis), prices fell, and buyers who had stretched found themselves owing more than their homes were worth.'],
    ['The peak', 'By [2022](peak), cheap money and too few homes for sale pushed the average price to a record, then rates rose.'],
    ['The gap', 'The shaded area is [the distance between the two lines](gap): what a typical income can no longer reach.'],
  ]
  reads.forEach(([head, s], i) => {
    const x = colX(i * 2)
    const yy = txt(p, x, y + 14, span(2), head, sans(700, 11.5), 15)
    const rt = new RichText(x, yy + 3, span(2), [s], { ...BODY, font: serif(400, 12), lineHeight: 16.5 })
    p.add(...rt.spans, rt)
  })
  return p
}

function building() {
  const p = page(3, 'Part one: Building, but never enough. Completions chart, the shortage figure and a quote.', 'Building, but never enough.')
  let y = kicker(p, M, TOP + 10, span(4), 'Part one')
  y = txt(p, M, y + 10, span(6), 'Building, but never enough', sans(800, 46), 48, C.ink, { tracking: -1 })
  y = txt(p, M, y + 10, span(4), 'A target of 100,000 homes a year has never been met. The backlog grows by tens of thousands every year it isn’t.', serif(400, 18), 24, C.ink2)
  p.add(new Block({ x: M, y: y + 18, w: PAGE_W - 2 * M, h: 2.5 }, C.ink))
  const top = y + 40
  body(
    p,
    colX(0),
    top,
    2,
    BOTTOM,
    [
      'The government’s answer has been a number: [100,000 new homes a year](target). It has not been reached once.',
      'Completions bottomed out [in 2014, at about 45,000](low2014), when builders were still recovering from the crash. Even the strongest year in this series, [2024](y2024), fell nearly a fifth short of the goal.',
      'Developers cite the familiar obstacles: scarce land, nitrogen rules that froze permits, rising costs and too few workers. Each delay compounds the last, and [every year since the target was set](recent) has added to the backlog.',
      ...filler(23, 7),
    ],
    { jump: 'Continued on Page 11' },
  )
  const fx = colX(2) + 6
  const fw = span(4) - 6
  let fy = figHead(p, fx, top, fw, 'The target keeps moving away', 'New homes completed each year, in thousands', [
    { kind: 'block', color: C.muted, label: 'Before the target' },
    { kind: 'block', color: C.income, label: 'Since 2022' },
    { kind: 'line', color: C.price, label: 'Target' },
  ])
  fy = chart(p, fx, fy + 4, fw, 520, paintCompletions)
  fy = source(p, fx, fy + 6, fw) + 40
  p.add(new Rule(fx, fy, fw, C.ink, 2.5))
  fy = txt(p, fx, fy + 22, fw, '401,000', sans(700, 140), 132, C.ink, { tracking: -5 })
  fy = txt(p, fx, fy + 6, span(3), 'homes the country is short, by one (invented) estimate: roughly one for every 20 households.', serif(400, 16), 22, C.ink2)
  p.add(new Rule(fx, fy + 30, fw, C.rule, 0.8))
  fy = txt(p, fx, fy + 52, fw, '“We built as if the population would stop growing. It never did.”', serif(400, 34, true), 40, C.ink)
  txt(p, fx, fy + 12, fw, 'A HOUSING ECONOMIST (PLACEHOLDER QUOTE)', sans(600, 9), 12, C.ink2, { tracking: 1.2 })
  return p
}

function provincesBuilt() {
  const p = page(4, 'Small multiples: homes built per year in each of the twelve provinces, against each province’s share of the target.', 'Every province fell short.')
  let y = figHead(p, M, TOP + 6, span(5), 'Every province fell short', 'New homes per year by province, 2010–2025, thousands. Red line: the province’s share of the national target.', [
    { kind: 'block', color: C.muted, label: 'Before the target' },
    { kind: 'block', color: C.income, label: 'Since 2022' },
    { kind: 'line', color: C.price, label: 'Share of target' },
  ])
  y = chart(p, M, y + 10, PAGE_W - 2 * M, BOTTOM - y - 60, paintProvinceBars)
  source(p, M, y + 10, 600)
  return p
}

function postcode() {
  const p = page(5, 'Part two: A crisis with a postcode. Province ranking and city before-and-after chart.', 'A crisis with a postcode.')
  let y = kicker(p, M, TOP + 10, span(4), 'Part two')
  y = txt(p, M, y + 10, span(6), 'A crisis with a postcode', sans(800, 46), 48, C.ink, { tracking: -1 })
  y = txt(p, M, y + 10, span(4), 'The squeeze is tightest where the jobs are, and spreading.', serif(400, 18), 24, C.ink2)
  p.add(new Block({ x: M, y: y + 18, w: PAGE_W - 2 * M, h: 2.5 }, C.ink))
  const top = y + 40
  body(
    p,
    colX(0),
    top,
    2,
    BOTTOM,
    [
      'In [the Randstad](randstad), the ring of cities from Amsterdam to Rotterdam, an average home now costs eight to twelve years of a typical household’s income.',
      '[Amsterdam](amsterdam) is the extreme, at almost twelve. [Utrecht](utrecht) and [Haarlem](haarlem) are not far behind. Even [Almere](almere), built on reclaimed land in the 1970s to take the capital’s overflow, now asks nearly nine.',
      'Further out, the numbers ease. In [Groningen](groningen) and [Heerlen](heerlen), a home is still within reach of a single salary, though [the periphery](periphery) is catching up.',
      'Measured in years of income, [every city in this sample](all) is less affordable than it was in 2010. Only [Enschede](enschede) and [Heerlen](heerlen) have climbed gently.',
      ...filler(37, 6),
    ],
    { jump: 'Continued on Page 11' },
  )
  const fx = colX(2) + 6
  const fw = span(4) - 6
  let fy = figHead(p, fx, top, fw, 'Ranking the provinces', 'Years of median household income to buy the average home, 2025')
  fy = chart(p, fx, fy + 4, fw, 330, paintRanking) + 34
  p.add(new Rule(fx, fy, fw, C.ink, 0.8))
  fy = figHead(p, fx, fy + 14, fw, 'Fifteen years of slipping out of reach', 'The same measure for twelve cities, 2010 and 2025', [
    { kind: 'dot', color: C.muted, label: '2010' },
    { kind: 'dot', color: C.price, label: '2025' },
  ])
  fy = chart(p, fx, fy + 4, fw, BOTTOM - fy - 30, paintLadder)
  source(p, fx, fy + 8, fw)
  return p
}

function mapPage() {
  const p = page(6, 'Map: the twelve provinces raised by how many years of income a home costs, highest in Noord-Holland.', 'Where a home costs the most years of income.')
  let y = figHead(p, M, TOP + 6, span(3), 'Where a home costs the most years of income', 'Provinces raised and coloured by the years of median household income needed to buy the average home, 2025', [
    { kind: 'ramp', colors: C.ramp, ticks: ['<6', '6', '7.5', '9', '10.5+'], label: 'years' },
  ])
  y = txt(p, M, y + 10, span(2), 'How to read the map', sans(700, 11), 14)
  txt(p, M, y + 3, span(2), 'The taller and darker a province, the more years of income a home costs there. The country is tilted and turned to show height; north is up and to the left.', serif(400, 12), 16.5, C.ink2)
  chart(
    p,
    120,
    170,
    PAGE_W - 120,
    PAGE_H - 170,
    paintMap3D({ pitch: 48, turn: 18, height: 22, anchor: [0.55, 0.55], fill: 0.95 }, { labels: true, cityLabels: ['amsterdam', 'rotterdam', 'the-hague', 'utrecht', 'almere', 'groningen', 'eindhoven', 'enschede', 'heerlen'], fade: { right: 0.16, bottom: 0.15 } }),
    MAP_TAGS,
  )
  source(p, M, BOTTOM - 4, span(2), 'Source: invented data · Province outlines: holdenhub geo sandbox')
  return p
}

/** The tenure chart's top on the left page; the right page continues it at the same height. */
let TENURE_TOP = 400

function tenureLeft() {
  const p = page(7, 'Part three: Who gets a home. The left half of a chart of homes by tenure since 1970.', 'Who gets a home.')
  let y = kicker(p, M, TOP + 10, span(4), 'Part three')
  y = txt(p, M, y + 10, span(6), 'Who gets a home', sans(800, 56), 56, C.ink, { tracking: -1.4 })
  y = txt(p, M, y + 10, span(4), 'Fifty-five years of Dutch housing in one picture: social renting rose, then shrank; owning filled the space; private renting is back.', serif(400, 18), 24, C.ink2)
  y = figHead(p, M, y + 24, span(4), 'Who owns the homes the Dutch live in', 'Share of all homes by tenure, 1970–2025', [
    { kind: 'block', color: C.income, label: 'Owner-occupied' },
    { kind: 'block', color: C.price, label: 'Social rent' },
    { kind: 'block', color: C.private, label: 'Private rent' },
  ])
  const top = y + 6
  TENURE_TOP = top
  chart(p, M, top, PAGE_W - M, 600, paintTenureSpread(0, (PAGE_W - M) * 2))
  const ty = top + 600 + 40
  p.add(new Rule(M, ty - 16, PAGE_W - 2 * M, C.ink, 0.8))
  const sx = colX(4) + 4
  p.add(new Block({ x: colX(4) - GUT / 2, y: ty, w: 0.6, h: BOTTOM - ty }, C.rule))
  let sy = kicker(p, sx, ty, span(2), 'Social rent, share of homes', C.ink)
  sy = txt(p, sx, sy + 8, span(2) - 4, '42% → 26%', sans(700, 46), 50, C.ink, { tracking: -1.5 })
  txt(p, sx, sy + 6, span(2) - 4, 'From its peak in the early 1980s to today, in this invented series. The homes did not vanish; many were sold to their tenants or to investors.', serif(400, 13), 18, C.ink2)
  body(
    p,
    colX(0),
    ty,
    2,
    BOTTOM,
    [
      'For most of the 20th century, the Netherlands solved housing with [social rent](social): cheap, secure homes owned by non-profit associations, open to nurses and bus drivers as much as to the poor.',
      '[Owning](owner) grew to fill the space, helped by one of the most generous mortgage-interest deductions in Europe. Lately it is [private renting](private) that has expanded: the most expensive and least secure way to live.',
      ...filler(51, 6),
    ],
    { colW: span(2), jump: 'Continued on Page 11' },
  )
  return p
}

function tenureRight() {
  const p = page(8, 'The right half of the tenure chart, and text on rents and waiting lists.', 'Who gets a home, continued.')
  // the chart continues from the left page, at the same height
  const leftTop = TENURE_TOP
  chart(p, 0, leftTop, PAGE_W - M, 600, paintTenureSpread(PAGE_W - M, (PAGE_W - M) * 2))
  source(p, M, leftTop + 610, 500)
  const ty = leftTop + 640
  p.add(new Rule(M, ty - 16, PAGE_W - 2 * M, C.ink, 0.8))
  body(p, colX(0), ty, 2, BOTTOM, filler(61, 8), { colW: span(2) })
  // sidebar
  const sx = colX(4) + 4
  p.add(new Block({ x: colX(4) - GUT / 2, y: ty, w: 0.6, h: BOTTOM - ty }, C.rule))
  let sy = kicker(p, sx, ty, span(2), 'The waiting list', C.ink)
  sy = txt(p, sx, sy + 8, span(2) - 4, '12 years', sans(700, 64), 64, C.ink, { tracking: -2 })
  txt(p, sx, sy + 6, span(2) - 4, 'Average wait for a social home in the largest cities, by one invented count. In 1995 it was under three.', serif(400, 13), 18, C.ink2)
  return p
}

function rentOrBuy() {
  const p = page(9, 'A static rent-or-buy calculator: three histograms and the break-even rent.', 'Rent or buy?')
  let y = kicker(p, M, TOP + 10, span(4), 'The calculator')
  y = txt(p, M, y + 10, span(4), 'Is It Better to Rent or Buy?', sans(800, 46), 48, C.ink, { tracking: -1 })
  y = txt(p, M, y + 10, span(4), 'The choice depends on more than the price of the home. A static mock of an interactive: in the real thing, every row is a slider.', serif(400, 16), 22, C.ink2)
  p.add(new Block({ x: M, y: y + 18, w: PAGE_W - 2 * M, h: 2.5 }, C.ink))
  let ry = y + 44
  const rw = span(4) - 8
  const curve = (n: number, f: (t: number) => number) => d3.range(n).map((i) => f(i / (n - 1)))
  const rows: { title: string; desc: string; value: string; paint: Paint }[] = [
    {
      title: 'Home price',
      desc: 'A very important factor, but not the only one. The estimate improves as the other rows are set.',
      value: '€420,000',
      paint: paintRentRow({ pick: 14, values: curve(46, (t) => 300 + 2900 * t ** 1.6), labels: [[0, '€100K'], [14, '€420K'], [30, '€1M'], [45, '€2M']], tag: '€1,450', key: 'breakeven price' }),
    },
    {
      title: 'How long do you plan to stay?',
      desc: 'Buying tends to be better the longer you stay, because the upfront fees are spread over more years.',
      value: '9 years',
      paint: paintRentRow({ pick: 8, values: curve(40, (t) => 2600 - 1500 * Math.min(1, t * 2.6) + 300 * t), labels: [[8, '9'], [19, '20'], [29, '30'], [39, '40']], tag: '€1,450', key: 'breakeven stay' }),
    },
    {
      title: 'Mortgage rate',
      desc: 'Higher rates make buying more expensive every month; lower ones make the upfront costs matter more.',
      value: '3.8%',
      paint: paintRentRow({ pick: 19, values: curve(40, (t) => 700 + 2100 * t ** 1.3), labels: [[0, '1%'], [19, '3.8%'], [39, '8%']], tag: '€1,450', key: 'breakeven rate' }),
    },
  ]
  for (const r of rows) {
    txt(p, M, ry, rw, r.title, sans(700, 19), 23)
    txt(p, M, ry + 28, span(2) + 40, r.desc, serif(400, 12), 16.5, C.ink2)
    txt(p, M, ry + 108, span(2), r.value, sans(400, 20), 24)
    p.add(new Rule(M, ry + 136, span(2) - 20, C.ink3, 0.8))
    chart(p, colX(2) + 20, ry + 10, rw - span(2) - 20 + 8, 160, r.paint)
    ry += 220
  }
  const bx = colX(4) + 12
  const bw = span(2) - 12
  p.add(new Block({ x: colX(4) - 4, y: y + 44, w: 0.6, h: ry - y - 70 }, C.rule))
  chart(p, bx, y + 44, bw, 260, paintRentAnswer, 'breakeven')
  const ny = txt(p, bx, y + 330, bw, 'How to read the charts', sans(700, 11), 14)
  const rt = new RichText(bx, ny + 3, bw, ['Charts that are fairly flat show factors that matter little to the outcome. Steep ones have a large effect. The blue bar marks [the break-even rent](breakeven) for the value chosen.'], { ...BODY, font: serif(400, 12), lineHeight: 16.5 })
  p.add(...rt.spans, rt)
  p.add(new Rule(M, ry + 4, PAGE_W - 2 * M, C.ink, 0.8))
  body(p, colX(0), ry + 24, 2, BOTTOM, filler(71, 6), { colW: span(2) })
  p.add(new Block({ x: colX(4) - GUT / 2, y: ry + 24, w: 0.6, h: BOTTOM - ry - 24 }, C.rule))
  const ky = kicker(p, colX(4) + 4, ry + 24, span(2), 'Assumptions', C.ink)
  txt(p, colX(4) + 4, ky + 8, span(2) - 4, 'Down payment 10%. Transfer tax 2%. Maintenance 1% of the price a year. Rent rises 3% a year, the home’s value 2.5%. All invented.', serif(400, 12), 16.5, C.ink2)
  return p
}

function coda() {
  const p = page(10, 'Continued text, closing, and a note about the mock data.', 'Continued.')
  let y = kicker(p, M, TOP + 10, span(4), 'Continued from previous pages', C.ink)
  p.add(new Block({ x: M, y: y + 10, w: PAGE_W - 2 * M, h: 2.5 }, C.ink))
  body(p, colX(0), y + 30, 2, 1150, [...filler(81, 8), ...filler(91, 8)], { colW: span(2) })
  p.add(new Block({ x: colX(4) - GUT / 2, y: y + 30, w: 0.6, h: 1120 - y }, C.rule))
  const qy = txt(p, colX(4) + 4, y + 40, span(2) - 4, '“A shortage built over two decades will not be built away in two years.”', serif(400, 26, true), 32, C.ink)
  txt(p, colX(4) + 4, qy + 12, span(2) - 4, 'A PLANNER (PLACEHOLDER QUOTE)', sans(600, 9), 12, C.ink2, { tracking: 1.2 })
  y = 1180
  p.add(new Rule(M, y, PAGE_W - 2 * M, C.ink, 0.8))
  txt(p, M, y + 18, span(2), 'About this mock', sans(700, 13), 16)
  txt(p, colX(2), y + 18, span(4), 'Every number in this issue is invented to test the layout and the graphics; the shapes are plausible, not accurate. Replace them with real sources (CBS, Kadaster, the housing ministry) before publication. Province outlines come from the holdenhub geo sandbox. Highlighted phrases point at the charts: hover them.', serif(400, 14), 20, C.ink2)
  return p
}

function backCover() {
  const p = page(11, 'Back cover.', 'The Housing Issue.', false)
  p.add(new Block({ x: M, y: 600, w: PAGE_W - 2 * M, h: 4 }, C.ink))
  txt(p, M, 630, PAGE_W - 2 * M, 'THE HOUSING ISSUE', sans(800, 34), 38, C.ink, { tracking: 1, align: 'center' })
  p.add(new Block({ x: M, y: 728, w: PAGE_W - 2 * M, h: 0.8 }, C.ink))
  return p
}

export function buildHousingIssue(): PageCanvas[] {
  return [cover(), opener(), prices(), building(), provincesBuilt(), postcode(), mapPage(), tenureLeft(), tenureRight(), rentOrBuy(), coda(), backCover()]
}
