import * as d3 from 'd3'
import { El, Text, type TextStyle } from '../page/elements'
import { PageCanvas, PAGE_H, PAGE_W } from '../page/PageCanvas'
import { layFilmGrain, paperPatched } from '../page/paperDetail'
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
import { Legend, measure, RichText, Rule, textHeight, type LegendItem } from './canvas/text'
import { C, sans, serif } from './canvas/theme'
import { chapterOne } from './chapters'
import { chapterTwo } from './chapter2'
import { chapterThree } from './chapter3'
import { whereToBuild } from './visual11'
import { BuildForecast } from './build'
import { filmHeight, filmReveal, gate, RoofFilm } from './visual10'
import { ForecastFan, HealthyBy, KeyFigures, LEVERS, LeverRow, MethodView, MoreToggle, moreLevel, Scenarios } from './forecast'
import { BLUE as BLUE_INK, bricolage, ChapterLabel, DensityKey, Hunters, HUNTERS_CREDIT, LandStrip } from './visual1'
import { explorer, fadeWithMap, fadeWithZoom } from './visual1-explore'
import { constructionSpread } from './visual2'
import { ARCH, CAPS, NEWS7, SocialPhoto, TallWord } from './visual7'
import { AverageView, FallView } from './visual8'
import { DOOR_Y, showCorner, WaveHalf, waveView, waveWords } from './wave'
import { BeforeAfter, Explainer, Facade, fadeIn, Flows, introClock, LongStairs, PointsCard, RentRuler, RentStairs, skyTone, textWidth } from './rent-sky'
import { AtomPlate, Counting, CountsWhy, DepositionRuler, FullMap, NATURE_EDGE, NatureMap, NearBars, PermitBands, PermitLines, Timeline, WhyLow } from './visual3'
import { ChapterTwoLabel, GREEN, LookingFree, PriceToIncome, RISK_TONE, RISKS, RiskNote, ShortageLine, ShortageTitle, StreetBand, STREET_H, StuckFour, swapOnFocus, TARGET_KEY, TargetBars, TITLE_CAP, TITLE_SIZE } from './visual5'
import { ChapterLabelOn, GridKey, GridMap, GridPhoto, Neighbourhoods, PostcodeSearch, Relief, SameCable, SEARCH_AT, WHITE } from './visual4'
import { ANT, B, FilmLayer, FRANK, MunicipalStrip, NEWS, PriceIndexChart, ProvinceChart, useLook, YearsChart } from './visual6'
import { Field, Intertitle, POLYGOON, SaleTag, SIGN, SoldStrip, Word } from './buying-looks'
import { MUNICIPALITIES } from './buying-data'
import { BackLink, Door, escapeTo, stage, type Stage } from './doors'
import { ChapterLink, CHAPTERS, CoverFilm, CoverTitle, TITLE_STYLE } from './cover'
import { backMusic } from './backMusic'
import { affordability, completions } from './data'

/**
 * "The Housing Issue" as a broadsheet-scale magazine: a six-column grid, small type, big
 * graphics. Pages are 1472 × 1472 units; at the fitted view body text is tiny on purpose (zoom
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

/**
 * The cover: a film of every map in the issue, edge to edge, all on one country (cover.ts); the
 * title in the North Sea at top left, and what the film showed at bottom left, under Zeeland.
 */
function cover() {
  const p = page(
    0,
    'Cover: The Country That Ran Out of Room. A short, grainy film runs through every map in the issue on one outline of the Netherlands: density, protected nature and nitrogen, the full power grid, current crackling between the towns at night, people moving between municipalities, the wave of house prices, and the white-card model with the planned homes of Amsterdam, Rotterdam, The Hague and Utrecht in red; it ends on density by municipality.',
    'The Housing Issue. The Country That Ran Out of Room.',
    false,
  )
  const base = import.meta.env.BASE_URL
  p.add(new CoverFilm({ x: 0, y: 0, w: PAGE_W, h: PAGE_H }, base + 'video/cover-film.mp4', base + 'images/cover-film-still.jpg'))

  // the type: small mono at the corners, the title large in the North Sea, the rest along the foot
  // under Zeeland; no rules
  const MONO = (size: number) => `500 ${size}px "DM Mono"`
  const SANS = (weight: number, size: number) => `${weight} ${size}px "DM Sans"`
  txt(p, M, 58, 500, 'THE HOUSING ISSUE', MONO(14), 18, C.ink, { tracking: 2.8 })
  // who made it, first names A to Z, where the cover used to say what the film shows
  txt(p, PAGE_W - M - 600, 58, 600, 'BOGDAN, DIOGO, MÁTÉ, MORRISON AND NAZAR', MONO(14), 18, C.ink, { tracking: 2.8, align: 'right' })
  p.add(new CoverTitle({ x: M - 4, y: 112, w: 580, h: 640 }, TITLE_STYLE))

  const foot = 1236
  txt(p, M, foot + 30, 360, 'The Netherlands did not build enough homes for all its people. How that happened, and what it cost a whole generation.', SANS(400, 19), 26, C.ink)
  // the contents: each chapter as its own pages set it; a click turns to its cover
  const cx = M + 440
  txt(p, cx, foot + 2, 400, 'IN THIS ISSUE', MONO(11.5), 16, C.ink2, { tracking: 2.2 })
  CHAPTERS.forEach((c, i) => p.add(new ChapterLink({ x: cx, y: foot + 26 + i * 50, w: 400, h: 50 }, c, i === CHAPTERS.length - 1)))
  return p
}

/** Chapter 1's opening spread: ship plates in blue ink, the title drafted across the spine. */
function chapterOneSpread() {
  const [left, right] = chapterOne()
  const alt = 'Chapter one: Background. Engraved ship plans and sailing ships in blue ink, scattered over both pages, with the word Background drafted across the spine.'
  return [page(1, alt, 'Chapter one. Background.', false).add(left), page(2, alt, 'Chapter one. Background.', false).add(right)]
}

/** Chapter 2's opening spread: twelve keys, old and new, around one keyhole on the spine. */
function chapterTwoSpread() {
  const [left, right] = chapterTwo()
  const alt = 'Chapter two: Demand. Twelve keys, old and new, spread over both pages with their bits turned toward a single brass keyhole on the spine, under the word Demand.'
  return [page(11, alt, 'Chapter two. Demand.', false).add(left), page(12, alt, 'Chapter two. Demand.', false).add(right)]
}

const INTRO_PARAS = [
  'The Netherlands is small, flat and full. About 18 million people share some 34,000 square kilometres of land: 530 to every square kilometre, nearly five times the EU average. Of the EU’s countries, only the island state of Malta is more crowded.',
  'A quarter of that land lies below sea level, and more than half could flood without the dunes, dikes and pumps that hold the water back.',
  'Much of it was made. For centuries, windmills pumped lakes dry to turn them into polders. In 1932 the Afsluitdijk closed off the Zuiderzee, an arm of the North Sea, and turned it into a freshwater lake; parts of it were then drained. Flevoland, the newest province, lies on its former floor.',
  'Most people live in the Randstad, the ring of cities formed by Amsterdam, Rotterdam, The Hague and Utrecht. The Hague, the densest municipality, fits about 6,900 people into each square kilometre.',
  'The Dutch live in small households: 2.1 people on average, and four in ten households are one person living alone. Each of them needs a home of its own.',
  'In 1921 the country had about 1.4 million homes; today it has more than 8 million. Yet CBS counts more households, 8.43 million, than homes, 8.27 million, and expects nearly a million more households by 2050.',
]
/** The four figures: the number, then what it counts. */
const INTRO_FIGS: [string, string][] = [
  ['18.0', 'million people'],
  ['8.43', 'million households'],
  ['26%', 'of the land lies\nbelow sea level'],
  ['8.27', 'million homes'],
]

/** Visual 1's title face: La Belle Aurore, a hand like an old letter's. */
const titleFace = (size: number) => `400 ${size}px "La Belle Aurore"`

/** The size at which `text` in `css` is `width` wide, at most `max`. */
function fitSize(css: (size: number) => string, text: string, width: number, max: number) {
  const ctx = document.createElement('canvas').getContext('2d')!
  ctx.font = css(100)
  return Math.min(max, (100 * width) / ctx.measureText(text).width)
}

/**
 * Visual 1, "Making Room": who lives in the Netherlands, how crowded it is and how its land is used.
 * The left page: the title with four key figures beside it, Bruegel's Hunters in the Snow as one
 * band across the page (a glass under the pointer looks closer), the story below it in three
 * columns, and the land-use strip at the foot. The right page compares density with the rest of
 * the EU and maps it by municipality. Bricolage Grotesque for the title and figures.
 */
function introSpread() {
  const alt = 'Making Room. Pieter Bruegel the Elder’s Hunters in the Snow across the page, four key figures, text on the Netherlands and a strip of how its land is used; density compared with EU countries and a map of density by municipality.'
  const L = page(3, alt, 'Making Room.', false)
  const W = PAGE_W - 2 * M

  // the title and its standfirst; they stay over the opened map, the rest is the story
  L.add(new ChapterLabel({ x: M, y: 112, w: 600, h: 30 }))
  // set to a fixed width; it sits a little low, so its tall capitals clear the label above
  const size = fitSize(titleFace, 'Making Room', 640, 140)
  const ty = txt(L, M - 6, 146 + 0.1 * size, 900, 'Making Room', titleFace(size), size * 1.32, C.ink)
  const head = L.elements.slice(-2)
  txt(L, M, ty + 20, 700, 'Eighteen million people share 34,000 square kilometres of land, much of it made by hand. Every one of them needs a home.', serif(400, 23), 30, C.ink2)

  // the four figures, two by two, beside the title
  const fx = 868
  const fgap = 36
  const fw = (PAGE_W - M - fx - fgap) / 2
  INTRO_FIGS.forEach(([n, cap], i) => {
    const x = fx + (i % 2) * (fw + fgap)
    const y = 116 + Math.floor(i / 2) * 156
    L.add(new Block({ x, y, w: fw, h: 2 }, C.ink))
    const yy = txt(L, x - 3, y + 12, fw + 6, n, bricolage(700, 92), 90, BLUE_INK, { tracking: -4 })
    txt(L, x, yy + 2, fw, cap, sans(500, 16), 20, C.ink)
  })

  // the painting, whole, edge to edge: the hunters coming home over the valley and its ice
  const py = 452
  const ph = 500
  const rows = (ph * 6819) / (PAGE_W * 4853)
  L.add(new Hunters({ x: 0, y: py, w: PAGE_W, h: ph }, { x: 0, y: 0.19, w: 1, h: rows }, { loupe: { r: 120, zoom: 2.6 } }))
  txt(L, M, py + ph + 10, W, `${HUNTERS_CREDIT}. Point at the painting to look closer.`, serif(400, 13, true), 17, C.ink3, { align: 'right' })

  // the story, three balanced columns
  const top = py + ph + 50
  const colW = (W - 2 * 36) / 3
  const style = { font: serif(400, 16), lineHeight: 23, color: C.ink, paraGap: 9 }
  const probe = new RichText(M, top, colW, INTRO_PARAS, { ...style, columns: { count: 1, gap: 36, height: 1e5 } })
  const total = probe.lines[probe.lines.length - 1].y + style.lineHeight
  // the shortest even height that holds it all
  let height = Math.ceil(total / 3 / style.lineHeight) * style.lineHeight
  let rt = new RichText(M, top, colW, INTRO_PARAS, { ...style, columns: { count: 3, gap: 36, height } })
  while (rt.overflow && height < total) {
    height += style.lineHeight
    rt = new RichText(M, top, colW, INTRO_PARAS, { ...style, columns: { count: 3, gap: 36, height } })
  }
  L.add(rt)
  for (let i = 1; i < 3; i++) L.add(new Block({ x: M + i * (colW + 36) - 18.3, y: top + 4, w: 0.6, h: height - 20 }, C.rule))
  if (rt.overflow) console.warn('introSpread: the text runs past its columns')

  // the land, all of it, in one strip of its own at the foot
  const ly0 = PAGE_H - M - 170
  if (top + height > ly0 - 24) console.warn('introSpread: the text reaches the land strip')
  L.add(new Block({ x: M, y: ly0 - 22, w: W, h: 2 }, C.ink))
  const ly = txt(L, M, ly0, W, 'Where the land goes', sans(700, 20), 25, C.ink)
  txt(L, M, ly + 4, W, 'Use of all Dutch land, 2022. Homes include their gardens and the streets that reach them.', sans(400, 15), 20, C.ink2)
  L.add(new LandStrip({ x: M, y: ly + 40, w: W, h: 106 }, true))
  const story = L.elements.filter((e) => !head.includes(e))
  fadeWithMap(story, 'closed')
  // the right page: the EU chart on top, then the small map with its key and note
  const R = page(4, alt, 'Nearly five times the EU average. Density by municipality.', false)
  let ry = txt(R, M, 112, W, 'Nearly five times the EU average', sans(700, 20), 25, C.ink)
  ry = txt(R, M, ry + 4, W, 'People per square kilometre of land in each EU country, 2024. Point at a country to compare.', sans(400, 15), 20, C.ink2)
  const bars = { x: M, y: ry + 16, w: W, h: 340 }
  const my = bars.y + bars.h + 46
  const mapW = 700
  const ex = explorer({
    closed: { x: PAGE_W + M, y: my, w: mapW, h: PAGE_H - M - 40 - my },
    // the country's bounding box, wider than the page's measure: its corners are sea and Belgium
    open: { x: M - 5, y: M, w: W + 91, h: PAGE_H - 2 * M - 6 },
    bars,
    panel: { x: M, y: my + 6, w: W, h: 460 },
    back: { x: M - 6, y: ty + 30, w: 190, h: 52 },
  })
  R.add(ex.bars)

  const closedOnly = R.elements.length
  const kx = M + mapW + 80
  const kw = PAGE_W - M - kx
  let ky = txt(R, kx, my + 6, kw, 'Where the people are', sans(700, 20), 25, C.ink)
  ky = txt(R, kx, ky + 4, kw, 'People per square kilometre of land, by municipality, 2025', sans(400, 15), 20, C.ink2)
  R.add(new DensityKey({ x: kx, y: ky + 22, w: Math.min(kw, 400), h: 36 }))
  ky = txt(R, kx, ky + 90, Math.min(kw, 420), 'The darkest blue is the cities, most of them in the west: the Randstad, between Amsterdam, Rotterdam, The Hague and Utrecht.', serif(400, 16), 23, C.ink)
  txt(R, kx, ky + 18, Math.min(kw, 420), 'Click the map to explore every municipality.', sans(600, 15), 20, BLUE_INK)
  fadeWithMap(R.elements.slice(closedOnly), 'closed')
  R.add(ex.panel)
  txt(R, M, PAGE_H - M - 14, W, 'Sources: Eurostat (tps00003); CBS (86165; 86211, land use 2022; area divisions 2025, via PDOK); PBL. Painting: Kunsthistorisches Museum, Vienna, via Wikimedia Commons.', sans(400, 11), 14, C.ink3)
  R.add(ex.right)

  // the left page, opened: the way back under the title, the key in the corner, the map on top
  const key = new DensityKey({ x: M, y: PAGE_H - M - 77, w: 260, h: 64 }, { title: 'People per km² of land, 2025', halo: true })
  fadeWithMap([key], 'open')
  // bottom to top: the story, the map, then what reads over it (the title, which fades as the map
  // zooms in; the key; the way back, always there)
  L.elements.length = 0
  L.add(...story, ex.left, ...head, key, ex.back)
  fadeWithZoom(head)
  return [L, R]
}

/**
 * Visual 3, the nitrogen block. The left page explains Natura 2000 under an atom plate and runs the
 * rulings and fixes since 2019 along its foot; the right page sets today's limit against what
 * nature already receives, counts the homes held up three ways, and maps where it bites.
 */
function nitrogenSpread() {
  const alt = 'The Nitrogen Block. A model of an atom; text on Natura 2000 and a timeline of court rulings and fixes since 2019. Facing it: today’s nitrogen limit against what nature receives, homes by the nitrogen they add, three counts of homes held up, a map of Natura 2000 areas and permits issued each year.'
  const L = page(7, alt, 'The Nitrogen Block.', false)
  const W = PAGE_W - 2 * M

  // the atom, cut out of its render, holds the top right corner, well inside the page's edges
  const pw = 480
  const ph = Math.round((pw * 1272) / 1200)
  const pr = 120
  L.add(new AtomPlate({ x: PAGE_W - pr - pw, y: pr, w: pw, h: ph }))

  L.add(new ChapterLabel({ x: M, y: 112, w: 600, h: 30 }))
  // a modern grotesque, as the charts' headings, not the engraved face of the introduction
  let ty = txt(L, M - 5, 152, 760, 'The Nitrogen\nBlock', sans(800, 100), 92, C.ink, { tracking: -4 })
  ty = txt(L, M, ty + 24, PAGE_W - pr - pw - M - 70, 'A home near protected nature needs proof that it adds no nitrogen to it. In practice, no nitrogen means less than 0.005 mol per hectare a year.', serif(400, 22), 29, C.ink2)

  // what Natura 2000 is, and how building got stuck on it
  const top = Math.max(ty + 44, pr + ph + 44)
  const colW = (W - 3 * 32) / 4
  const paras = [
    '[Natura 2000](natura2000) is the European Union’s network of protected nature. The Netherlands has 162 areas in it, from the Wadden Sea and the dunes to the heaths of the Veluwe and the raised bogs of Drenthe, each protected under the EU’s Birds and Habitats Directives.',
    'Many of the habitats in them live on poor soil, and nitrogen is a fertiliser. Too much of it, falling as ammonia from livestock farming and as nitrogen oxides from traffic and industry, lets grasses and nettles crowd out heather, mosses and the insects that depend on them. For each habitat, scientists have set a critical deposition value, the KDW: the most it can take without harm.',
    'In 2024 the nitrogen-sensitive parts of Natura 2000 received 1,295 mol of nitrogen per hectare on average. The legal target is to bring at least half of that nature below its critical value by 2030.',
    'Under the Habitats Directive, a project that may harm such an area can be approved only when it is shown that it will not. Homes add nitrogen too: from machines and trucks while they are built, and from the traffic they bring once lived in. Per home it is tiny, but on nature that is already overloaded, any increase has to be assessed.',
    'For years the Netherlands granted permits against nitrogen cuts it planned to make later: the Programma Aanpak Stikstof, or PAS. In May 2019 the Raad van State, the country’s highest administrative court, struck it down. Every fix since has had to survive the courts, and several did not.',
    'Today any project that adds more than 0.005 mol per hectare a year to sensitive nature needs a nature permit, based on an ecological assessment. That is not a measured safe level. After 2019 the government set the threshold at zero, and its model, AERIUS, rounds to two decimals: anything less shows as zero.',
    'The government plans a threshold of 1 mol, from July 2027 at the earliest. Rounded to whole numbers, it covers only projects adding under 0.5. Its own lawyer says the number still lacks scientific grounding.',
  ]
  // "Natura 2000" is outlined in the green of the map, and opens it
  const tones = { natura2000: { outline: NATURE_EDGE, fill: 'rgba(120, 190, 90, 0.38)' } }
  const style = { font: serif(400, 16), lineHeight: 23, color: C.ink, paraGap: 9, tones }
  const probe = new RichText(M, top, colW, paras, { ...style, columns: { count: 1, gap: 32, height: 1e5 } })
  const quarter = Math.ceil((probe.lines[probe.lines.length - 1].y + style.lineHeight) / 4 / style.lineHeight + 1) * style.lineHeight + style.paraGap
  const rt = new RichText(M, top, colW, paras, { ...style, columns: { count: 4, gap: 32, height: quarter } })
  // the right page shows one view at a time: the figures, the full map, or an answer to a question
  type View = 'home' | 'map' | 'low' | 'counts'
  const stageR = stage<View>('home')
  escapeTo(stageR, 'home')
  for (const sp of rt.spans) {
    sp.interaction!.cursor = 'pointer'
    sp.interaction!.click = () => stageR.go('map')
  }
  L.add(...rt.spans, rt)
  if (rt.overflow) console.warn('nitrogenSpread: the text runs past its columns')

  // the rulings and fixes, along the foot
  const tlTop = PAGE_H - M - 270
  let hy = txt(L, M, tlTop - 62, W, 'Five years of rulings and fixes', sans(700, 20), 25, C.ink)
  txt(L, M, hy + 4, W, 'Court rulings, laws and plans on nitrogen and building, 2019–2027. Point at an event to read what it did.', sans(400, 15), 20, C.ink2)
  L.add(new Timeline({ x: M, y: tlTop, w: W, h: 270 }))
  if (rt.y + quarter > tlTop - 80) console.warn('nitrogenSpread: the text runs into the timeline')

  // the right page: the scale of it, who is affected, where
  const R = page(8, alt, 'Today’s limit against what nature receives; homes by the nitrogen they add; who is counting; protected nature and permits.', false)
  const head = (x: number, y: number, w: number, title: string, sub: string) => {
    const yy = txt(R, x, y, w, title, sans(700, 20), 25, C.ink)
    return txt(R, x, yy + 4, w, sub, sans(400, 15), 20, C.ink2)
  }
  const titleW = (t: string) => {
    measure.font = sans(700, 20)
    return measure.measureText(t).width
  }
  const since = (i: number) => R.elements.slice(i)

  // the ruler, which stays when "Why so low?" opens under it
  const r0 = R.elements.length
  let y = head(M, 112, W, 'A limit set at almost nothing', 'In mol of nitrogen per hectare a year: what one project may add, against what already falls on nature. A log scale: each step is ten times the last.')
  R.add(new DepositionRuler({ x: M, y: y + 18, w: W, h: 196 }, () => stageR.shown('low')))
  const rulerEls = since(r0)
  const lowX = M + titleW('A limit set at almost nothing') + 16
  const whyLow = new Door(lowX, 131, 'Why so low?', () => stageR.go('low'), { id: 'v3-low', size: 26, delay: 0.3 })
  R.add(whyLow)
  y += 18 + 196 + 44
  const lowTop = y

  const h0 = R.elements.length
  const half = 640
  const rx = M + half + 72
  const rw = PAGE_W - M - rx
  const by = Math.max(
    head(M, y, half, 'Most homes add almost nothing', 'Homes in permitted projects, by the nitrogen each adds to sensitive nature. EIB, March 2025.'),
    head(rx, y, rw, 'Who’s counting', 'Three counts of the homes nitrogen holds up, on one scale. They differ by what they count.'),
  )
  R.add(new Door(rx + titleW('Who’s counting') + 16, y + 19, 'Why so different?', () => stageR.go('counts'), { id: 'v3-diff', size: 26, delay: 0.8 }))
  R.add(new PermitBands({ x: M, y: by + 20, w: half, h: 310 }))
  R.add(new Counting({ x: rx, y: by + 20, w: rw, h: 310 }))
  y = by + 20 + 310 + 36

  const mw = 520
  const mapTitle = 'Protected nature, and the land near it'
  const cy = head(M, y, mw, mapTitle, 'Natura 2000 areas on land and along the coast; four far out at sea are left off. Point at one for its name, click to open the map.')
  R.add(new Door(M + titleW(mapTitle) + 14, y + 19, 'Where does it bite?', () => stageR.go('map'), { id: 'v3-map', size: 24, delay: 1.3 }))
  const px = M + mw + 72
  const pw2 = PAGE_W - M - px
  const pyy = head(px, y, pw2, 'Permits fell the year the PAS did', 'New homes a year, CBS 86098. Costs and interest rates move these lines too.')
  R.add(new PermitLines({ x: px, y: pyy + 16, w: pw2, h: 250 }))
  const ny = head(px, pyy + 16 + 250 + 30, pw2, 'Planned homes within 5 km of overloaded nature', 'Share in four provinces. IPO, October 2025.')
  R.add(new NearBars({ x: px, y: ny + 10, w: pw2, h: PAGE_H - M - 34 - ny - 10 }))
  R.add(new NatureMap({ x: M, y: cy + 16, w: mw, h: PAGE_H - M - 34 - cy - 16 }, () => stageR.go('map')))
  txt(R, M, PAGE_H - M - 14, W, 'Sources: RIVM (2026-0018); EIB (March 2025); Bouwend Nederland (2025); IPO (October 2025); CBS (86098); Natura 2000 areas, RVO via PDOK.', sans(400, 11), 14, C.ink3)
  stageR.bind([whyLow, ...since(h0)], ['home'])
  stageR.bind(rulerEls, ['home', 'low'], 0)

  // "Why so low?": the answer under the ruler; the way back sits where the question was
  const lowEls = [
    new BackLink({ x: lowX - 6, y: 110, w: 280, h: 30 }, 'Back to the figures', () => stageR.go('home')),
    new WhyLow({ x: M, y: lowTop, w: W, h: PAGE_H - M - 20 - lowTop }),
  ]
  R.add(...lowEls)
  stageR.bind(lowEls, ['low'])

  // "Why so different?": the three counts as steps
  const countEls = [
    new BackLink({ x: M - 8, y: 92, w: 300, h: 40 }, 'Back to the figures', () => stageR.go('home')),
    new CountsWhy({ x: M, y: 150, w: W, h: PAGE_H - M - 20 - 150 }),
  ]
  R.add(...countEls)
  stageR.bind(countEls, ['counts'])

  // the map, full size
  const m0 = R.elements.length
  R.add(new BackLink({ x: M - 8, y: 92, w: 300, h: 40 }, 'Back to the figures', () => stageR.go('home')))
  const full = new FullMap({ x: M, y: 150, w: W, h: PAGE_H - M - 40 - 150 })
  R.add(full)
  stageR.onChange((v) => {
    if (v !== 'map') full.resetZoom()
  })
  txt(R, M, PAGE_H - M - 14, W, 'Sources: RIVM, Monitor Stikstofdepositie 2026 (per area, 2024) and historic deposition grid (2024, CC BY 4.0); BAG via PDOK, December 2026; IPO (October 2025); Natura 2000 areas, RVO via PDOK; CBS municipalities 2025.', sans(400, 11), 14, C.ink3)
  stageR.bind(since(m0), ['map'])
  return [L, R]
}

/**
 * Visual 4, the grid block. The left page is a photograph of power pylons at dusk, edge to edge,
 * with the chapter label, the title and two sentences in white on its sky; the title is set as the
 * nitrogen block's, the two blocks a pair. The right page is three charts on paper and little else:
 * the queue against flat connections, then two bar charts on one scale of homes.
 */
function gridSpread() {
  const alt = 'The Grid Block. Power pylons against a dusk sky. Facing it: the queue of large users waiting for the grid, from 668 requests in 2022 to 15,498 in June 2026, while new household connections stay near 105,000 a year; about 600,000 homes registered with grid operators against about 285,000 built in a normal three years; and homes that can connect or are waiting, at Stedin and Enexis.'
  const L = page(9, alt, 'The Grid Block.', false)
  L.add(new GridPhoto({ x: 0, y: 0, w: PAGE_W, h: PAGE_H }))
  L.add(new ChapterLabelOn({ x: M, y: 112, w: 600, h: 30 }))
  const ty = txt(L, M - 5, 152, 760, 'The Grid\nBlock', sans(800, 100), 92, WHITE, { tracking: -4 })
  let by = txt(L, M, ty + 24, 600, 'Heat pumps, electric cars and solar panels grew faster than the cables. In much of the country the power grid is full, and since July 2026 new homes wait in the same queue as everyone else.', serif(400, 22), 29, WHITE)
  // the story, short, on the sky; the right page shows each part of it
  const story = [
    'Full means this: on 57% of the land, the regional grid has no room for a new user. A new home, school or workshop there goes on a waiting list.',
    'The country does not use much more power than ten years ago. At its busiest moment it still draws about 20 gigawatts. But since 2015 solar capacity has grown nineteenfold, heat pumps and electric cars have taken off, and contracts have claimed what the local cables and stations can carry.',
    'Until July 2026 grid space was set aside for households. Now new housing estates join one queue with everyone else, in the third of the regulator’s three priority groups.',
    'Fixing it is slow. A new high-voltage station takes about ten years, most of it permits. Local grids need upgrading in about 1,000 neighbourhoods a year; in 2025 the operators finished 20, and some work is paused for lack of technicians.',
    'The quickest way around is homes that draw less power at the peak. On the same cable, 1,000 of them fit where 820 ordinary homes would. From 2028 every new home must meet a limit.',
  ]
  by += 30
  for (const para of story) by = txt(L, M, by, 520, para, serif(400, 17), 24, WHITE) + 12
  // the photo's source, small and faint on the dark ground along the foot
  txt(L, M, PAGE_H - M - 14, 900, 'Photo: Rystad Energy, “Power grids require $3.1 trillion in investments by 2030 to keep pace with energy transition”.\nrystadenergy.com/news/power-grids-investments-energy-transition-permitting-policies', sans(400, 11), 14, 'rgba(255, 255, 255, 0.4)')

  const R = page(10, alt, 'Where the grid is full; how the red clears; neighbourhoods upgraded; homes on the same cable.', false)
  // a chart's heading: the title, its source set right on the same line, and one line of what it shows
  const head = (x: number, y: number, w: number, title: string, sub: string, source: string) => {
    txt(R, x, y + 5, w, source, sans(400, 12.5), 20, C.ink3, { align: 'right' })
    const yy = txt(R, x, y, w - 150, title, sans(700, 20), 25, C.ink)
    return txt(R, x, yy + 4, w, sub, sans(400, 15), 20, C.ink2)
  }
  // the map holds the left two thirds; the right column carries the build-out and the way around it
  const mw = 800
  const rx = M + mw + 72
  const rw = PAGE_W - M - rx
  let y = head(M, 112, mw, 'Where the grid is full', 'The regional grid for a new user, a dot every 2 km.', 'Netbeheer Nederland, 4 December 2026')
  R.add(new GridKey({ x: M, y: y + 16, w: mw, h: 22 }))
  R.add(new GridMap({ x: M, y: y + 56, w: mw, h: 850 }))
  // the reader's own postcode, in the sea under the headline
  R.add(new PostcodeSearch({ x: M + SEARCH_AT.x, y: y + 56 + SEARCH_AT.y, w: 290, h: 160 }))
  R.add(new Relief({ x: M, y: y + 56 + 850 + 16, w: mw, h: 232 }))

  let ry = head(rx, 112, rw, 'Grid upgrades: finished vs needed', 'About 1,000 neighbourhoods a year need a stronger local grid. Each square is one of them.', 'LAN, October 2026')
  R.add(new Neighbourhoods({ x: rx, y: ry + 24, w: rw, h: 1.6 * rw + 30 }))
  ry = head(rx, ry + 24 + 1.6 * rw + 30 + 48, rw, 'One cable, more homes', 'A model: how many new homes one 1.1 MW grid connection can serve in a planned neighbourhood. Homes built to draw less power at the busiest hour fit more. A house is 50 homes.', 'CE Delft, June 2026')
  R.add(new SameCable({ x: rx, y: ry + 22, w: rw, h: 196 }))
  txt(R, M, PAGE_H - M - 14, PAGE_W - 2 * M, 'Sources: Netbeheer Nederland, capaciteitskaart export (4 December 2026), with CBS postcode areas (PDOK); Landelijk Actieprogramma Netcongestie, progress report (October 2026); CE Delft, Waarde van netbewuste nieuwbouw (June 2026).', sans(400, 11), 14, C.ink3)
  return [L, R]
}

/**
 * Visual 5, the shortage. The street from Vivarium runs across the top of both pages, identical
 * houses without end and HELP on one roof. Under it the left page tells the story, with the groups
 * at risk as phrases that open their figures, beside four houses in the film's green: HELP on the
 * roof of one, the one young adult in four who cannot leave home. The right page sets Dutch house prices against
 * incomes beside the rest of the EU, then the shortage and the queue.
 */
function shortageSpread() {
  const alt = 'The Shortage. A street of identical houses from the film Vivarium runs across both pages; one roof has HELP chalked on it. The Netherlands is 384,000 homes short, 4.6% of all homes. Four green houses stand for young adults living with their parents; one has HELP on the roof: 1 in 4 want to move and cannot find a home, 26.5% in 2024, up from 7.7% in 2018. Facing it: house prices against incomes in each EU country since 2010, the Netherlands up 35% on 2015, second after Portugal; the shortage since 2018 and the way down to 2% by 2034; and 427,000 households looking against 43,000 homes free.'
  const L = page(13, alt, 'The Shortage.', false)
  L.add(new StreetBand({ x: 0, y: 0, w: PAGE_W, h: STREET_H }, 0))
  const top = STREET_H + 44
  const colW = 700
  L.add(new ChapterTwoLabel({ x: M, y: top, w: 400, h: 30 }))
  // the title's caps start a short step under the chapter row
  const base = top + 22 + 22 + TITLE_SIZE * TITLE_CAP
  L.add(new ShortageTitle({ x: M, y: top, w: colW + 40, h: base - top }))
  let y = txt(L, M, base + 30, colW, 'The Netherlands is 384,000 homes short: 4.6% of all its homes, more than twice the 2% at which people can still move. Building 100,000 a year, it gets back to 2% in 2034.', serif(400, 24), 31, C.ink)

  // the two figures, small, set into the text
  const figure = (x: number, n: string, color: string, caption: string) => {
    const ny = txt(L, x - 2, y + 26, 300, n, sans(800, 40), 42, color, { tracking: -1.2 })
    return txt(L, x, ny + 2, 300, caption, sans(500, 14), 18, C.ink2)
  }
  y = Math.max(figure(M, '384,000', C.ink, 'homes short in 2026. ABF Research, Primos 2026.'), figure(M + 330, '4.6%', C.ink, 'of all homes: the shortage as a share of the stock, against a healthy 2%.'))

  // who is at risk, inside the text: each group opens its figure in the note under the text
  const paras = [
    'The shortage does not fall evenly. It lands on [young adults still living with their parents](v5-young), on [students](v5-students), on [low-income private renters](v5-renters), on people waiting for social housing and on first-time buyers, and at the far end on [the homeless](v5-homeless).',
    'Set against the rest of Europe, the Dutch problem is not crowding: homes are rarely overcrowded, and young people leave home at 23, younger than in most of the EU. It is the cost of getting in. Since 2015 house prices have outrun incomes more than anywhere in the EU but Portugal.',
  ]
  const tones = Object.fromEntries(Object.keys(RISKS).map((k) => [k, RISK_TONE]))
  const rt = new RichText(M, y + 34, colW, paras, { font: serif(400, 18), lineHeight: 27, color: C.ink, paraGap: 16, tones })
  L.add(...rt.spans, rt)
  // the figure of the group pointed at, just under the text
  L.add(new RiskNote({ x: M, y: rt.y + rt.h + 34, w: colW, h: 64 }))
  if (rt.y + rt.h + 100 > PAGE_H - M - 34) console.warn('shortageSpread: the text runs into the foot')

  // four houses, HELP on one roof: the young adults at home who cannot leave
  const gx = M + colW + 80
  const gw = PAGE_W - M - gx
  let gy = txt(L, gx, top, gw, 'Stuck at home', sans(700, 20), 25, C.ink)
  gy = txt(L, gx, gy + 4, gw, 'Of every four young adults living with their parents, one wants to move and cannot find a home.', sans(400, 15), 20, C.ink2)
  L.add(new StuckFour({ x: gx, y: gy + 28, w: gw, h: 520 }))
  txt(L, M, PAGE_H - M - 14, PAGE_W - 2 * M, 'Image: Vivarium (2019), directed by Lorcan Finnegan. One frame, its houses repeated.', sans(400, 11), 14, C.ink3)

  const R = page(14, alt, 'House prices against incomes in each EU country; the shortage since 2018; households looking against homes free.', false)
  R.add(new StreetBand({ x: 0, y: 0, w: PAGE_W, h: STREET_H }, 1))
  const head = (x: number, y0: number, w: number, title: string, sub: string, source: string, size = 20) => {
    txt(R, x, y0 + 5, w, source, sans(400, 12.5), 20, C.ink3, { align: 'right' })
    const yy = txt(R, x, y0, w - 130, title, sans(700, size), size * 1.25, C.ink)
    return txt(R, x, yy + 4, w, sub, sans(400, 15), 20, C.ink2)
  }
  // the price chart, centred on the page
  const aw = 1000
  const ax = M + (PAGE_W - 2 * M - aw) / 2
  const prices0 = R.elements.length
  const ay = head(ax, top, aw, 'Dutch house prices outran incomes', 'House prices against disposable income, change since 2015. One line for each EU country the OECD covers; only Portugal’s rose further.', 'OECD', 22)
  R.add(new PriceToIncome({ x: ax, y: ay + 18, w: aw, h: 1050 - ay - 18 }))
  const prices = R.elements.slice(prices0)
  // in its place while "at 100,000 new homes a year" is pointed at: the homes actually built
  const built0 = R.elements.length
  const by = head(ax, top, aw, 'Never near 100,000', 'New homes completed each year since the target of 100,000 a year was set in 2022.', 'CBS', 22)
  R.add(new TargetBars({ x: ax, y: by + 18, w: aw, h: 1050 - by - 18 }))
  swapOnFocus(TARGET_KEY, prices, R.elements.slice(built0))

  const row = 1130
  const hw = (PAGE_W - 2 * M - 100) / 2
  const sy = head(M, row, hw, 'The shortage, and the way down', 'Homes short each year. Dotted: 2% of all homes.', 'Primos 2026')
  R.add(new ShortageLine({ x: M, y: sy + 12, w: hw, h: PAGE_H - M - 34 - sy - 12 }))
  const lx = M + hw + 100
  const ly = head(lx, row, hw, 'Ten looking for every free home', 'Households looking for a home, and homes standing free. A square is 1,000.', 'Primos 2026')
  R.add(new LookingFree({ x: lx, y: ly + 18, w: hw, h: 180 }))
  txt(R, M, PAGE_H - M - 14, PAGE_W - 2 * M, 'Sources: OECD, analytical house price database (HPI_YDH; Cyprus and Malta not covered, reference line the euro area); CBS 82235, new homes; ABF Research, Primos 2026.', sans(400, 11), 14, C.ink3)
  return [L, R]
}

// --- visual 6, buying ---------------------------------------------------------------------------

const BUY_ALT =
  'Buying. Over the story, a film like an old 16mm archive print: house drawings, an elevation above and its floor plan below, some turning, with their own words and the average price of a home in 1978, 2013 and 2025. An average home cost 6.8 years of a typical household’s income in 2013 and 9.7 in 2025. Facing it: the price index after inflation since 1996, years of income per year, and per province and municipality.'
const BUY_LEDE = 'In 2013 an average home cost under seven years of a typical household’s income. By 2022 it cost more than ten. It still costs almost ten.'
const BUY_STORY = [
  'An existing home sold for €479,527 on average in 2025, a record: 4.6 times the price of 1996, and 2.35 times after inflation.',
  'After inflation, prices fell by more than a quarter between 2008 and 2013. Since then they have beaten inflation every year but 2023.',
  'The median household’s income rose 58% between 2013 and 2025; the price of an average home, 125%.',
  'Blaricum, the village of the landhuisje that turns in the film, is now the dearest place to buy: €1,105,604 on average in 2025, 16.9 years of local income. In Urk, six.',
]
const BUY_FILM_NOTE = 'The film: elevations and floor plans of Dutch and American houses, and of Berlage’s exchange in Amsterdam. The prices over them are national averages for the year shown, not the prices of these houses. * 2025 income is provisional.'

/** Buying is look A, Polygoon (buying-looks.ts). Look C, te koop, is kept in the code but not built (buyingTeKoop). */
function buyingSpread() {
  useLook(POLYGOON)
  return buyingPolygoon()
}

/** The film over the whole left page, resting in `inset`; the type under it is `projected` from `typeFrom` on. */
function buyingFilm(L: PageCanvas, inset: { x: number; y: number; w: number; h: number }, typeFrom: number, grain = 0.7) {
  const film = new FilmLayer({ x: 0, y: 0, w: PAGE_W, h: PAGE_H }, inset, import.meta.env.BASE_URL + 'video/plans-film-ink.mp4', import.meta.env.BASE_URL + 'video/film-grain.mp4', import.meta.env.BASE_URL + 'images/plans-film-ink-still.jpg')
  film.projected = L.elements.slice(typeFrom)
  L.add(film)
  // the grain is laid on by the paper's shader (see layFilmGrain), not blended into the page
  layFilmGrain(L.texture, film.grainVideo, grain)
  film.grainInPaper = paperPatched
  return film
}

/** the width of a line of text in a font */
function measureText(s: string, font: string, tracking = 0) {
  const ctx = document.createElement('canvas').getContext('2d')!
  ctx.font = font
  return ctx.measureText(s).width + tracking * s.length
}

/**
 * The accounts, the right page: the index after inflation across the top, years of income below it,
 * by province beside them and every municipality under that. `heads` sets how a figure's head is set.
 */
function buyingAccounts(R: PageCanvas, heads: { caps: boolean; size: number; track: number; gap?: number }) {
  const head = (x: number, y: number, w: number, title: string, sub: string, source: string) => {
    txt(R, x, y + 6, w, source.toUpperCase(), ANT(14), 20, B.ink3, { align: 'right', tracking: 2 })
    const yy = txt(R, x, y, w - 150, heads.caps ? title.toUpperCase() : title, ANT(heads.size), heads.size * 1.15, B.ink, { tracking: heads.track })
    return txt(R, x, yy + (heads.gap ?? 6), w, sub, NEWS(18), 25, B.ink2)
  }
  const W = PAGE_W - 2 * M
  let ry = head(M, 112, W, 'Prices after inflation', 'Price index of existing homes, 1996 = 100, as paid and after inflation.', 'CBS')
  R.add(new PriceIndexChart({ x: M, y: ry + 18, w: W, h: 450 }))
  const top2 = ry + 18 + 450 + 60
  const half = (W - 110) / 2
  const x2 = M + half + 110
  ry = head(M, top2, half, 'Years of income', 'An average home’s price over the median disposable household income. One block is one year.', 'CBS')
  R.add(new YearsChart({ x: M, y: ry + 22, w: half, h: PAGE_H - M - 60 - (ry + 22) }))
  ry = head(x2, top2, half, 'By province', 'Years of local income for an average home, 2013 and 2025; its price in 2025.', 'CBS')
  // the strip of municipalities keeps its height at the foot; the provinces take what is left
  const stripH = 122
  const stripTop = PAGE_H - M - 60 - stripH
  R.add(new ProvinceChart({ x: x2, y: ry + 22, w: half, h: stripTop - 62 - (ry + 22) }))
  txt(R, x2, stripTop - 30, half, `All ${MUNICIPALITIES.length} municipalities, 2025`.toUpperCase(), ANT(17), 22, B.ink, { tracking: 1.5 })
  R.add(new MunicipalStrip({ x: x2, y: stripTop, w: half, h: stripH }))
  txt(R, M, PAGE_H - M - 28, W, 'Sources: CBS (Statistics Netherlands): existing owner-occupied homes, price index and average purchase prices (85773ENG, 83625NED); consumer prices (83131ENG); income of households, median disposable income, students included (83932NED, 86380NED). * Income for 2025 is provisional.', FRANK(400, 11.5), 15, B.ink3)
}

/**
 * A, Polygoon: the left page is a newsreel intertitle, framed in a double rule, BUYING centred in
 * wide geometric capitals; under it the sum as a card, the story, and the film beside them. One
 * selenium-black ink for everything, the charts told apart by weight, tone and dash.
 */
function buyingPolygoon() {
  const L = page(15, BUY_ALT, 'Buying.', false)
  // the paper, and the intertitle's frame round the page
  L.add(new Field({ x: 0, y: 0, w: PAGE_W, h: PAGE_H }, (ctx, w, h) => {
    ctx.fillStyle = B.paper
    ctx.fillRect(0, 0, w, h)
    ctx.strokeStyle = B.ink
    ctx.lineWidth = 3
    ctx.strokeRect(44, 44, w - 88, h - 88)
    ctx.lineWidth = 1
    ctx.strokeRect(54, 54, w - 108, h - 108)
  }))
  const typeFrom = L.elements.length
  const lw = measureText('chapter two Demand', '600 22px "Antonio"') + 4
  L.add(new ChapterTwoLabel({ x: (PAGE_W - lw) / 2, y: 104, w: lw + 20, h: 30 }, B.ink, B.ink))
  L.add(new Word({ x: 110, y: 168, w: PAGE_W - 220, h: 140 }, 'BUYING', (s) => `500 ${s}px "Jost"`, B.ink, { tracking: 0.16, align: 'center' }))
  L.add(new Block({ x: PAGE_W / 2 - 60, y: 352, w: 120, h: 1.4 }, B.ink))
  txt(L, 386, 384, PAGE_W - 772, BUY_LEDE, NEWS(27), 38, B.ink, { align: 'center' })

  const colX = 110
  const colW = 450
  L.add(new Intertitle({ x: colX, y: 548, w: colW, h: 330 }))
  let y = 920
  for (const para of BUY_STORY) y = txt(L, colX, y, colW, para, NEWS(17.5), 27, B.ink) + 14
  if (y > 1400) console.warn('buying A: the story runs past the frame')

  const FILM = { x: 610, y: 536, w: 760, h: 760 }
  txt(L, FILM.x + 40, FILM.y + FILM.h + 22, FILM.w - 220, BUY_FILM_NOTE, NEWS(13.5), 19, B.ink3)
  const film = buyingFilm(L, FILM, typeFrom)
  L.add(new Door(FILM.x + FILM.w - 150, FILM.y + FILM.h + 44, 'Play it again', () => film.play(), { id: 'v6-again', size: 26, color: B.ink, enabled: () => !film.playing }))

  const R = page(16, BUY_ALT, 'House prices after inflation since 1996; years of income for an average home; by province and municipality.', false)
  R.add(new Field({ x: 0, y: 0, w: PAGE_W, h: PAGE_H }, B.paper))
  buyingAccounts(R, { caps: true, size: 26, track: 5, gap: 10 })
  return [L, R]
}

/**
 * C, te koop: the left page is the estate agent's orange board, BUYING across it in black, the
 * drawings screen-printed beside the story, and over its foot the strip that says it went, with the
 * years of income it took. The right page is the board's white back: black, and orange for 2025.
 */
function buyingTeKoop() {
  const L = page(15, BUY_ALT, 'Buying.', false)
  L.add(new Field({ x: 0, y: 0, w: PAGE_W, h: PAGE_H }, SIGN))
  const typeFrom = L.elements.length
  L.add(new ChapterTwoLabel({ x: M, y: 108, w: 600, h: 30 }, B.ink, B.ink))
  L.add(new SaleTag({ x: PAGE_W - M - 210, y: 92, w: 210, h: 62 }))
  L.add(new Word({ x: M - 10, y: 190, w: PAGE_W - 2 * M + 14, h: 262 }, 'BUYING', (s) => `900 ${s}px "Inter Tight"`, B.ink, { tracking: -0.035 }))
  L.add(new Block({ x: M, y: 498, w: PAGE_W - 2 * M, h: 6 }, B.ink))
  const colW = 560
  let y = txt(L, M, 540, colW, BUY_LEDE, B.body(29, false, 600), 37, B.ink, { tracking: -0.4 })
  y += 26
  for (const para of BUY_STORY) y = txt(L, M, y, colW, para, B.body(18, false, 400), 27, B.ink) + 12
  if (y > 1210) console.warn('buying C: the story runs under the strip')

  const FILM = { x: 700, y: 530, w: 712, h: 712 }
  txt(L, PAGE_W - M - 600, PAGE_H - M - 34, 600, BUY_FILM_NOTE, B.data(400, 13), 18, B.ink)
  const film = buyingFilm(L, FILM, typeFrom, 0.45)
  L.add(new SoldStrip({ x: 150, y: 1232, w: 1180, h: 126 }))
  L.add(new Door(PAGE_W - M - 132, 528, 'Play it again', () => film.play(), { id: 'v6-again', size: 26, color: B.ink, enabled: () => !film.playing }))

  const R = page(16, BUY_ALT, 'House prices after inflation since 1996; years of income for an average home; by province and municipality.', false)
  R.add(new Field({ x: 0, y: 0, w: PAGE_W, h: PAGE_H }, B.paper))
  R.add(new Block({ x: 0, y: 0, w: PAGE_W, h: 14 }, SIGN))
  buyingAccounts(R, { caps: false, size: 34, track: -0.8, gap: 8 })
  return [L, R]
}

// --- visual 8, the wave: house prices across the country, year by year ---------------------------

/**
 * Visual 8, the price map. Every municipality a block on a tilted map across both pages: its height
 * the average sale price, its colour how fast that price rose that year. Playing the years shows the
 * rise start in Amsterdam and roll outward; the Rent switch shows rents moving everywhere at once. The
 * right third of the right page holds the title, the controls, the wave by distance, and the text.
 */
function waveSpread() {
  const alt =
    'The wave. A map of the Netherlands across both pages, seen from above, each municipality coloured by how fast its average house price rose in a year compared with the middle municipality: violet and blue for slower, gold and red for faster. A slider plays the years from 1996 to 2025. From 2015 to 2017 Amsterdam’s prices rose faster than in more than 85% of municipalities. From 2019 Amsterdam rose more slowly than most of the country, and the fastest provinces were Flevoland in 2020 and 2022 and Groningen in 2021. In 2023 prices fell in seven in ten municipalities, most within 25 km of Amsterdam. The map can also show the change since a chosen year. A Rankings view orders the twelve provinces each year by how much their CBS price index has risen since 2013: Noord-Holland first from 2014 to 2022, Flevoland first from 2023.'
  const L = page(19, alt, 'The wave.', false)
  const R = page(20, alt, 'The wave: house prices across the country, year by year.', false)
  const clock = introClock(L, 0)
  L.add(new WaveHalf(0, clock))
  R.add(new WaveHalf(1, clock))

  // the left page's corner: the map's key and controls, or a door's view in their place
  type View = 'home' | 'fall' | 'average'
  const st = stage<View>('home')
  escapeTo(st, 'home')
  st.onChange((v) => showCorner(v === 'home'))
  const door = (y: number, text: string, v: View, delay: number) => new Door(M + 20, y, text, () => st.go(v), { id: `v8-${v}`, size: 26, delay, enabled: () => st.view === 'home' })
  const doors = [door(DOOR_Y[0], 'Why did prices fall in 2023?', 'fall', 0.4), door(DOOR_Y[1], 'Is an average price fair?', 'average', 0.8)]
  L.add(...doors)
  // the doors belong to the map: shown at home, and only while the map (not the rankings) is up
  const level = () => (waveView() === 'map' ? st.shown('home') * waveWords() : 0)
  for (const el of doors) {
    el.set({ opacity: level() })
    const own = el.ambient
    el.ambient = (t) => {
      const busy = own?.(t) ?? false
      const o = level()
      if (el.v('opacity') === o) return busy
      el.set({ opacity: o, ty: (1 - o) * 10 })
      return true
    }
    const hit = el.hit.bind(el)
    el.hit = (x, y) => level() === 1 && !st.moving() && hit(x, y)
  }
  const VB = { x: M + 20, y: 150, w: 500, h: 560 }
  const back = new BackLink({ x: M + 12, y: 90, w: 380, h: 40 }, 'Back to the map', () => st.go('home'))
  const fall = new FallView(VB)
  const average = new AverageView(VB)
  L.add(back, fall, average)
  st.bind([back], ['fall', 'average'])
  st.bind([fall], ['fall'], 14)
  st.bind([average], ['average'], 14)
  return [L, R]
}

/**
 * Chapter three, A way out: details of Bruegel's Tower of Babel on 16mm, in a 2.4:1 strip across
 * the fold, "chapter three" above it and the title below (chapter3.ts).
 */
function chapterThreeSpread() {
  const alt =
    'Chapter three: A way out. Across both pages, a widescreen film of details from Pieter Bruegel the Elder’s Tower of Babel (1563), on 16mm film: stonemasons at work, a mason kneeling before King Nimrod and his court, the town and its river, ships in the harbour, treadwheel cranes, the red upper tiers in scaffolding and the summit in a cloud. Each detail pans slowly and dissolves into the next. Under its right end: Pieter Bruegel the Elder, The Tower of Babel, 1563.'
  const L = page(21, alt, 'Chapter three. A way out.', false)
  const R = page(22, alt, 'Chapter three. A way out.', false)
  // each visit plays from the tower: the pages rewind once out of sight
  const [left, right] = chapterThree([introClock(L, 0), introClock(R, 0)])
  left.forEach((el) => L.add(el))
  right.forEach((el) => R.add(el))
  // the film covers more than half of each page: redraw just its strip each frame, not the page
  L.partialMax = R.partialMax = 0.8
  return [L, R]
}

/**
 * Visual 10, forecasts (pages 23–24): chapter three's first visual. The left page is the film's sky, the roof shot
 * from Vivarium along its foot, "chapter three A way out" and "The Future" behind its ridge
 * (visual10.ts); on the sky the story, and who the new households are (solo.ts). The right page is
 * the model (forecast.ts): when the shortage gets back to 2%, the path there, five levers, and how
 * it is done behind "How do we know?".
 */
function forecastSpread() {
  const alt =
    'The Future. The page is an evening sky, light blue at the left to pink at the right. Along its foot, a shot from the film Vivarium: a man climbs a slate roof, and as the camera rises over its ridge the title appears in the street of identical houses beyond. Beside the story, new homes completed each year: about 70,000 since 2019, and the construction industry expects about 85,000 a year from 2028, short of the 100,000 target. On the right, a model of the shortage: at 100,000 homes a year it is back to a healthy 2% in 2034, likely between 2030 and 2045.'
  const L = page(23, alt, 'The Future.', false)
  // each visit starts out of sight: the film rewinds and the spread hides once the page is turned away
  const film = new RoofFilm({ x: 0, y: 0, w: PAGE_W, h: PAGE_H }, introClock(L, 0))
  L.add(film)
  const filmTop = PAGE_H - filmHeight(PAGE_W)
  const textW = 720
  const y = txt(L, M, 104, textW, 'When does the shortage end? Building 100,000 homes a year, the Netherlands gets back to a healthy 2% in 2034. At today’s pace, not before the 2040s.', serif(400, 24), 31, C.ink)
  const story = [
    'A shortage closes only when homes are added faster than households form. For a decade they weren’t. About 70,000 to 80,000 homes were added a year, and the shortage grew from 262,000 in 2018 to 401,000 in 2024, before easing to 384,000 this year.',
    'The supply side is stuck in the pipeline. A new home now takes 23 months from permit to keys, against 16 in 2015. Construction starts picked up in 2025, so about 90,000 homes should be finished in 2027 if starts turn into homes as they have since 2017. After that, the pace is a choice, and it can only change so fast: completions have never risen by more than 27,000 in a single year.',
    'Demand moves faster. Households grow faster than the population, because more people live alone: of the 970,000 households the country is expected to add by 2050, seven in ten are one person. And migration swings it more than anything. CBS’s own forecast allows for anything from 18,000 more people leaving than arriving to 154,000 more arriving, a year.',
    'The model on the right starts from the official count and does the arithmetic. At Primos’s own inputs it gives Primos’s own answers; the rest is yours to change. What it can’t tell you is what migration will be, or whether 100,000 homes a year will ever be built. That is a choice, not a forecast.',
  ]
  const style = { font: serif(400, 16.5), lineHeight: 24.5, color: C.ink, paraGap: 10 }
  const colW = (textW - 30) / 2
  const probe = new RichText(M, 0, colW, story, { ...style, columns: { count: 1, gap: 30, height: 1e5 } })
  const half = Math.ceil((probe.lines[probe.lines.length - 1].y + style.lineHeight) / 2 / style.lineHeight) * style.lineHeight + style.paraGap
  const rt = new RichText(M, y + 30, colW, story, { ...style, columns: { count: 2, gap: 30, height: half } })
  L.add(...rt.spans, rt)
  if (rt.overflow || y + 30 + half > filmTop - 50) console.warn('forecastSpread: the story runs into the film', y + 30 + half, filmTop)
  // the film's credit, in white in the bottom right corner, with the rest of the page after the film
  txt(L, M, PAGE_H - 44, PAGE_W - 2 * M, 'Vivarium (2019), directed by Lorcan Finnegan', serif(400, 15, true), 20, '#ffffff', { align: 'right' })
  const sx = M + textW + 60
  L.add(new BuildForecast({ x: sx, y: y + 34, w: PAGE_W - M - sx, h: 440 }))
  // until the film has played, the page is the film alone
  gate(L.elements.filter((e) => e !== film), () => filmReveal.level())

  // the right page: the model
  const R = page(24, alt, 'The Future: the model.', false)
  R.resetWhenHidden = true
  type View = 'home' | 'method'
  const st = stage<View>('home')
  escapeTo(st, 'home')
  const W = PAGE_W - 2 * M
  const show = (views: View[], extra: () => number = () => 1) => () => filmReveal.level() * Math.max(...views.map((v) => st.shown(v))) * extra()
  // while the film plays, the year alone stands on the page; the rest comes with the reveal
  const year = new HealthyBy({ x: M, y: 64, w: 640, h: 240 }, 'year')
  const head = new HealthyBy({ x: M, y: 64, w: W - 230, h: 240 }, 'rest')
  const how = new Door(PAGE_W - M - 172, 100, 'How do we know?', () => st.go('method'), { id: 'v10-method', size: 27, delay: 0.6 })
  const fan = new ForecastFan({ x: M - 52, y: 330, w: W + 52 + 8, h: 460 })
  R.add(fan, year, head, how)
  gate([head, how, fan], show(['home']))
  gate([year], () => st.shown('home'))
  const method = new MethodView({ x: M, y: 150, w: W, h: 590 })
  const back = new BackLink({ x: M - 8, y: 84, w: 320, h: 40 }, 'Back to the forecast', () => st.go('home'))
  R.add(method, back)
  gate([method, back], show(['method']))

  // the controls: scenarios and the two main levers, the further three on request; the figures beside
  const top = 826
  const rule = new Rule(M, top, W, C.ink2, 1)
  const leverW = 880
  const scen = new Scenarios({ x: M, y: top + 18, w: W, h: 40 })
  const main = LEVERS.slice(0, 2).map((spec, i) => new LeverRow({ x: M, y: top + 78 + i * 120, w: leverW, h: 116 }, spec))
  const more = new MoreToggle({ x: M, y: top + 322, w: 340, h: 30 })
  const further = LEVERS.slice(2).map((spec, i) => new LeverRow({ x: M, y: top + 358 + i * 84, w: leverW, h: 84 }, spec, true))
  const figures = new KeyFigures({ x: M + leverW + 64, y: top + 78, w: W - leverW - 64, h: 440 })
  R.add(rule, scen, ...main, more, ...further, figures)
  gate([rule, scen, ...main, more, figures], () => filmReveal.level())
  gate(further, () => filmReveal.level() * moreLevel(), 6)
  const source = txt(R, M, PAGE_H - 34, W, 'Model: the statistical shortage of Primos 2026 (ABF Research for the ministry), carried forward with CBS’s household forecast 2025 and its intervals (86030, 86036), net migration (86040), households counted (71486), homes added (82235), construction starts and completions (86098), young adults at home (71488) and WoON 2024.', sans(400, 10.5), 13, C.ink3)
  void source
  gate([R.elements[R.elements.length - 1]], () => filmReveal.level())
  return [L, R]
}

/** Visual 11, where would 384,000 homes go: one map across both pages (visual11.ts). */
function whereSpread() {
  const [left, right] = whereToBuild()
  const alt =
    'Where would 384,000 homes go? A map across both pages in the style of an architect’s white-card model, Amsterdam from above. A slider takes the housing shortage from 4.6% today through a healthy 2% to 0%; as it moves, red blocks rise where homes already have a permit or are being built. Three answers to where to build: Woningdam, a new province in the Markermeer; the big cities; and the smaller cities.'
  return [page(25, alt, 'Where would 384,000 homes go?', false).add(...left), page(26, alt, 'Where to build? Slider from 4.6% to 0% short.', false).add(...right)]
}

function opener() {
  const p = page(27, 'Opening page: headline, standfirst, three columns of text and key figures.', 'The Country That Ran Out of Room.')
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
    { dropCap: true, jump: 'Continued on Page 19', colW: (span(3) - GUT) / 2 },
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
  const p = page(28, 'Chart: house prices against incomes since 1995, and the same line for each province.', 'Prices left incomes behind.')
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
  const p = page(29, 'Part one: Building, but never enough. Completions chart, the shortage figure and a quote.', 'Building, but never enough.')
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
    { jump: 'Continued on Page 19' },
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
  const p = page(30, 'Small multiples: homes built per year in each of the twelve provinces, against each province’s share of the target.', 'Every province fell short.')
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
  const p = page(31, 'Part two: A crisis with a postcode. Province ranking and city before-and-after chart.', 'A crisis with a postcode.')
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
    { jump: 'Continued on Page 19' },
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
  const p = page(32, 'Map: the twelve provinces raised by how many years of income a home costs, highest in Noord-Holland.', 'Where a home costs the most years of income.')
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
  const p = page(33, 'Part three: Who gets a home. The left half of a chart of homes by tenure since 1970.', 'Who gets a home.')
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
    { colW: span(2), jump: 'Continued on Page 19' },
  )
  return p
}

function tenureRight() {
  const p = page(34, 'The right half of the tenure chart, and text on rents and waiting lists.', 'Who gets a home, continued.')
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
  const p = page(35, 'A static rent-or-buy calculator: three histograms and the break-even rent.', 'Rent or buy?')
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
  const p = page(36, 'Continued text, closing, and a note about the mock data.', 'Continued.')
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
  const p = page(37, 'Back cover.', 'The Housing Issue.', false)
  p.add(new Block({ x: M, y: 600, w: PAGE_W - 2 * M, h: 4 }, C.ink))
  txt(p, M, 630, PAGE_W - 2 * M, 'THE HOUSING ISSUE', sans(800, 34), 38, C.ink, { tracking: 1, align: 'center' })
  p.add(new Block({ x: M, y: 728, w: PAGE_W - 2 * M, h: 0.8 }, C.ink))
  return p
}

// --- visual 7, rent ---------------------------------------------------------------------------

/**
 * Visual 7, rent: before and after 1 July 2024. A deep sky over a block of rented homes on both
 * pages. On the left, RENT, rents against prices, the story and the terms; on the right, one
 * timeline in four rows cut by the date of the Affordable Rent Act, with doors to the views behind it.
 */
function rentSpread() {
  const T = skyTone('#F2B33D')
  // the opening: only the photograph and a squat RENT, which stretches up; then everything else
  const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const COL = 400
  const GAP = 76
  const col = (i: number) => M + i * (COL + GAP)
  const FULL = PAGE_W - 2 * M
  const alt =
    'Rent, before and after 1 July 2024. Both pages are a deep blue sky over a long white block of rented homes, boys playing football on the field before it on the left, girls sitting on the right. On the left the word Rent, the headline Up every year since 1960, a staircase of rents against consumer prices since 1996, the story and a list of terms. On the right one timeline from 2019 to 2026 in four rows, cut by the date of the Affordable Rent Act: the rent rise each July by kind of landlord; homes investors bought and sold each quarter, sales rising to 65,361 in 2025; homes let by private landlords, up every year to 1.19 million in 2024, then down to 1.16 million in 2026; and reactions per free-sector listing on Pararius, 8 in 2021, 46 early in 2025, 23 in the third quarter of 2026.'

  // --- left page: the masthead, rents against prices, the story and the terms
  const L = page(17, alt, 'Rent.', false)
  const clock = introClock(L, 0.4)
  L.add(new SocialPhoto({ x: 0, y: 0, w: PAGE_W, h: PAGE_H }, 0))
  L.add(new ChapterTwoLabel({ x: M, y: 112, w: 600, h: 30 }, WHITE, WHITE))
  L.add(new TallWord({ x: col(0), y: 166, w: COL, h: 330 }, 'RENT', WHITE, still ? undefined : { clock, from: 0, dur: 1.3, k0: 0.32 }))
  let y = txt(L, col(1), 172, COL, 'Up every year since 1960', ARCH(800, 40), 44, WHITE, { tracking: -0.8 })
  y = txt(L, col(1), y + 18, COL, 'Dutch rents go up once a year, on 1 July, and they have gone up every year since 1960. Over the last three decades they have outpaced prices.', NEWS7(400, 21), 29, WHITE)
  L.add(new RentStairs({ x: col(2), y: 166, w: COL, h: 340 }, { title: 'Rents outran prices', sub: 'Rents step up each 1 July; prices move all year. Both 100 in 1996.', source: 'CBS' }, T, 'steps'))

  const lit = { outline: WHITE, fill: 'rgba(255, 255, 255, 0.18)' }
  const story = [
    '**Before.** Until 1 July 2024 Dutch rents came in two kinds, set by [a home’s points](v7r-points). A home of up to 143 points was [social rent](v7r-cap), with a legal maximum; housing associations ask €643 a month on average. Above 143 points the rent was free. Since 1996 [rents have risen by 121%, prices by 95%](v7r-1996).',
    '**1 July 2024.** The [Affordable Rent Act](v7r-law) added a middle band: homes of 144 to 186 points got a maximum rent too, for every new contract. The government expected about 157,000 homes to come down in rent, by €240 a month on average. A second law ended most temporary leases the same day.',
    '**After.** Landlords sold. Investors sold [51,027 homes in 2024 and 65,361 in 2025](v7r-sold), and bought back fewer than half as many. Most went to buyers who moved in. Homes let by private landlords, which grew every year from 2019 to 2024, [fell to 1.16 million](v7r-private) by 1 January 2026.',
    '**For tenants.** A free-sector listing on Pararius drew [46 reactions early in 2025 and 23 in the third quarter of 2026](v7r-reactions). Pararius warns that fewer reactions need not mean less competition: more of the homes on offer are dearer ones. The ministry says the law is not the only reason landlords sell; it will be evaluated by 1 July 2027.',
  ]
  const keys = ['v7r-points', 'v7r-assoc', 'v7r-private', 'v7r-cap', 'v7r-hold', 'v7r-1996', 'v7r-law', 'v7r-sold', 'v7r-reactions']
  const tones = Object.fromEntries(keys.map((k) => [k, lit]))
  const style = { font: NEWS7(400, 17), bold: NEWS7(600, 17), lineHeight: 26, color: WHITE, paraGap: 12, tones }
  const top = 572
  const probe = new RichText(col(0), top, COL, story, { ...style, columns: { count: 1, gap: GAP, height: 1e5 } })
  const half = Math.ceil((probe.lines[probe.lines.length - 1].y + style.lineHeight) / 2 / style.lineHeight) * style.lineHeight + style.paraGap
  const rt = new RichText(col(0), top, COL, story, { ...style, columns: { count: 2, gap: GAP, height: half } })
  L.add(...rt.spans, rt)
  if (rt.overflow || top + half > 1090) console.warn('rentSpread: the story runs past its columns')
  // pointing at "a home's points" shows how points work, over the second column
  const cardY = Math.min(top - 16, y + 34)
  L.add(new PointsCard({ x: col(1) - 14, y: cardY, w: COL + 28, h: 1095 - cardY }, PAGE_H))

  // the terms, in the third column
  L.add(new Block({ x: col(2), y: top - 12, w: COL, h: 2 }, WHITE))
  txt(L, col(2), top + 4, COL, 'Terms used here', ARCH(700, 19), 24, WHITE)
  const terms: [string, string][] = [
    ['Housing association', 'A non-profit landlord whose task in law is to house people on low incomes. Associations own 28% of Dutch homes.'],
    ['Private landlord', 'Anyone else who lets a home: a person, a company, an investment fund. They own 14% of homes.'],
    ['Points', 'A home’s score for its size, energy label, kitchen, bathroom, outdoor space and value. It sets the highest rent.'],
    ['Social rent', 'Up to 143 points: at most €932.93 a month in 2026.'],
    ['Mid-rent', '144 to 186 points: since 1 July 2024 at most €1,228.07 a month (2026).'],
    ['Free sector', 'Above 186 points. The landlord sets the rent; only the yearly rise is capped.'],
  ]
  let ty = top + 38
  for (const [head, body] of terms) {
    ty = txt(L, col(2), ty, COL, head.toUpperCase(), CAPS(28), 28, WHITE, { tracking: 0.6 })
    ty = txt(L, col(2), ty + 1, COL, body, NEWS7(400, 15), 20, WHITE) + 10
  }
  if (ty > 1095) console.warn('rentSpread: the terms run into the roof')
  txt(L, M, 1412, 520, 'The photograph is lengthened, and its sky extended and deepened, for this spread. The children in it were made with an image generator.', ARCH(400, 11), 14, WHITE)

  // --- right page: the sky again; figures, and the views the doors open
  type View = 'home' | 'long' | 'flows' | 'decides' | 'cause' | 'ruler' | 'owners'
  const R7 = page(18, alt, 'Rent: before and after 1 July 2024.', false)
  // its fades run on the left page's clock: it starts from empty each visit too
  R7.resetWhenHidden = true
  R7.add(new SocialPhoto({ x: 0, y: 0, w: PAGE_W, h: PAGE_H }, 1))
  const st: Stage<View> = stage<View>('home')
  escapeTo(st, 'home')
  const open = (v: View) => () => st.go(v)
  const door = (x: number, baseline: number, text: string, v: View, id: string, delay: number, size = 26) =>
    new Door(x, baseline, text, open(v), { id: `v7b-${id}`, size, color: WHITE, delay, enabled: () => st.view === 'home' })
  const afterTitle = (f: { x: number; y: number }, title: string) => f.x + textWidth(title, ARCH(700, 19)) + 18

  // left-page door: the long run of rents, on the right page
  const stairsTitle = 'Rents outran prices'
  L.add(door(afterTitle({ x: col(2), y: 166 }, stairsTitle), 166 + 31, 'Since 1960?', 'long', 'long', 0.2))

  const home0 = R7.elements.length
  const ba = new BeforeAfter({ x: M, y: 112, w: FULL, h: 968 }, { title: 'Before and after 1 July 2024', sub: 'Four measures on one timeline. The dashed upright is the day the Affordable Rent Act took effect; what came after it is in the accent. Point at any quarter to read every row.', source: 'CBS, Kadaster, Pararius' }, T)
  R7.add(ba, ba.layer)
  const doors: [number, number, string, View, string][] = [
    [0, 0, 'Which homes have a capped rent?', 'ruler', 'ruler'],
    [0, 1, 'Who sets the yearly rise?', 'decides', 'decides'],
    [1, 0, 'Where did the sold homes go?', 'flows', 'flows'],
    [1, 1, 'Did the law cause the sales?', 'cause', 'cause'],
    [2, 0, 'Who owns all the homes?', 'owners', 'owners'],
  ]
  doors.forEach(([row, k, text, v, id], i) => R7.add(door(M - 2, ba.rowTop(row) + 82 + k * 32, text, v, id, 0.3 + i * 0.35, 22)))
  st.bind(R7.elements.slice(home0), ['home'])

  // the views
  const VB = { x: M, y: 168, w: FULL, h: 900 }
  const viewAt = R7.elements.length
  R7.add(new BackLink({ x: M - 8, y: 100, w: 380, h: 40 }, 'Back to the timeline', () => st.go('home'), WHITE))
  st.bind(R7.elements.slice(viewAt), ['long', 'flows', 'decides', 'cause', 'ruler', 'owners'])
  const view = (v: View, el: El & { layer?: El }) => {
    const els = el.layer ? [el, el.layer] : [el]
    R7.add(...els)
    st.bind(els, [v], 14)
  }
  view('long', new LongStairs(VB, { title: 'Rents since 1960, before and after inflation', sub: 'The average rent rise each 1 July, chained into one index (1959 = 100): as charged, and with the rise in consumer prices taken out. Each step up the side is a multiple. Point at a year.', source: 'CBS' }, T))
  view('flows', new Flows({ ...VB, h: 760 }, { title: 'Where the sold homes went', sub: 'Net moves of rented homes from landlords to other owners, over 2024 and 2025 together.', source: 'CBS, Kadaster' }, T))
  view(
    'decides',
    new Explainer(
      VB,
      'Who sets the yearly rise',
      [
        'Every year the government sets the highest rise a landlord may ask. Each kind of rent has its own formula. The cap limits the rise; it does not freeze the rent.',
        'Twice in five years the government held social rents down. It froze them from 1 July 2021 to 30 June 2022. In 2023 it cut the rents of about 600,000 low-income housing-association households to €575.03 a month, which is why association rents rose by only 0.1% that year.',
      ],
      [
        ['Social rent: average inflation of the last three years, plus 0.5', '4.1%'],
        ['Mid-rent: the rise in agreed wages, plus 1', '6.1%'],
        ['Free sector: inflation or the wage rise, whichever is lower, plus 1', '4.4%'],
      ],
      'Highest rise allowed in 2026',
    ),
  )
  view(
    'cause',
    new Explainer(
      VB,
      'Did the law cause the sales?',
      [
        'Investors have sold more homes than they bought in every year since 2021. The selling sped up after 1 July 2024: they sold 51,027 homes that year and 65,361 in 2025, a record.',
        'In 2025, 61% of the homes they sold went to people who bought them to live in. Private landlords also added about 25,000 homes that year by building and converting; counting housing associations, the number of rented homes held steady.',
        'In April 2026 the housing minister told parliament that the law is not the only reason landlords sell. It is to be evaluated by 1 July 2027.',
      ],
      [
        ['Sold by investors, 2023', fmt7(29_710)],
        ['Sold by investors, 2024', fmt7(51_027)],
        ['Sold by investors, 2025', fmt7(65_361)],
        ['Bought by investors, 2025', fmt7(27_135)],
      ],
      'Homes a year (Kadaster)',
    ),
  )
  view('ruler', new RentRuler({ ...VB, h: 440 }, { title: 'Which homes have a capped rent', sub: 'Every home is scored in points, and its points decide whether its rent is capped. Switch between the rule since 1 July 2024 and the rule before it.', source: 'Rijksoverheid, Aedes' }, T))
  view('owners', new Facade({ ...VB, h: 640 }, { title: 'Who owns the homes, 2012 and 2026', sub: 'One window for every hundred Dutch homes, by who owns them, on 1 January.', source: 'CBS' }, T))

  const srcAt = R7.elements.length
  const sources =
    'Sources: CBS, homes by owner (86286, 82900), net moves between owners 2024–2025, rent increase (70675, 83163), consumer prices (83131); Kadaster, investors’ purchases and sales; Rijksoverheid and Volkshuisvesting Nederland, rent rules and the Affordable Rent Act; Aedes, average association rent' +
    '; Pararius Huurmonitor.'
  txt(R7, 560, 1398, PAGE_W - M - 560, sources, ARCH(400, 11), 15, WHITE)

  if (!still) {
    // top to bottom on the left, then the right; all in by about 2.6 s after the spread comes into view
    const at = (el: El, t0: number) => t0 + Math.max(0, Math.min(1, (el.y - 100) / 1000)) * 0.45
    for (const el of L.elements) {
      if (el instanceof SocialPhoto || el instanceof TallWord || el instanceof PointsCard) continue
      fadeIn(el, clock, at(el, 0.85), 0.7)
    }
    for (const el of R7.elements.slice(home0, viewAt)) fadeIn(el, clock, at(el, 1.1), 0.7, () => st.shown('home'))
    for (const el of R7.elements.slice(srcAt)) fadeIn(el, clock, 1.4, 0.6)
  }
  return [L, R7]
}

const fmt7 = (n: number) => Math.round(n).toLocaleString('en-GB')


/**
 * The final cover: the timber frame going up in The House That Jack Built, seen from its floor
 * as the light turns, men walking through it. The film fills the page: its own frame sits at the
 * foot and its sky goes on up to the top (public/video/house-frame-sky.mp4, the sky above the
 * frame rebuilt from each frame's own). The paper lays the moving grain over all of it, so the
 * film and the sky above it are one surface. It loops while the page is in view.
 */
class SkyFilm extends El {
  private film = makeVideo()
  readonly grain = makeVideo()
  private frame = 0
  private drawn = -1
  private seen = -1e9
  constructor(box: { x: number; y: number; w: number; h: number }, src: string, grain: string) {
    super(box)
    const v = this.film
    v.src = src
    this.grain.src = grain
    const bump = () => this.frame++
    v.addEventListener('loadeddata', bump)
    v.addEventListener('seeked', bump)
    const onFrame = () => {
      this.frame++
      v.requestVideoFrameCallback?.(onFrame)
    }
    v.requestVideoFrameCallback?.(onFrame)
    // off its page, ambient isn't called: pause after a moment of that
    setInterval(() => {
      if (!v.paused && performance.now() - this.seen > 400) {
        v.pause()
        this.grain.pause()
      }
    }, 300)
    this.ambient = (now) => {
      this.seen = now
      if (!REDUCED_MOTION && v.paused) {
        void v.play().catch(() => {})
        void this.grain.play().catch(() => {})
      }
      if (!v.requestVideoFrameCallback && !v.paused) this.frame++
      if (this.frame === this.drawn) return false
      this.drawn = this.frame
      return true
    }
  }
  /** the film's light where the credits stand, sampled a few times a second: [r, g, b] 0–255 */
  light: [number, number, number] = [196, 214, 232]
  private probe: CanvasRenderingContext2D | null = null
  private probed = -1e9
  protected draw(ctx: CanvasRenderingContext2D) {
    if (this.film.readyState < 2) return
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.film, 0, 0, this.w, this.h)
    const now = performance.now()
    if (now - this.probed > 200) {
      this.probed = now
      // the sky between the title and the frame's top, averaged
      this.probe ??= (() => {
        const c = document.createElement('canvas')
        c.width = c.height = 4
        return c.getContext('2d', { willReadFrequently: true })
      })()
      const q = this.probe
      if (q) {
        const v = this.film
        q.drawImage(v, v.videoWidth * 0.2, v.videoHeight * 0.18, v.videoWidth * 0.6, v.videoHeight * 0.36, 0, 0, 4, 4)
        const d = q.getImageData(0, 0, 4, 4).data
        const sum = [0, 0, 0]
        for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) sum[k] += d[i + k]
        this.light = sum.map((v2) => v2 / 16) as [number, number, number]
      }
    }
  }
}

/**
 * The credits, centred, one name to a line, lit by the film: each line's fill runs from near white
 * at its top to the sky's own colour, deepened, at its foot, with a soft shadow in that colour below,
 * so the names read as standing in the same light as the house.
 */
class LitNames extends El {
  constructor(
    box: { x: number; y: number; w: number; h: number },
    private names: string[],
    private film: SkyFilm,
    private size = 42,
    private lead = 56,
  ) {
    super(box)
    void document.fonts.load(this.font(), 'Ag').then(() => this.invalidate())
    // in on the piano's notes: none until the first, then one to a note, simply there
    let was = ''
    this.ambient = () => {
      backMusic.see()
      const key = this.names.map((_, i) => (backMusic.age(i) < 0 ? 0 : 1)).join('')
      if (key === was) return false
      was = key
      return true
    }
  }
  private font() {
    return `700 ${this.size}px "Playfair Display"`
  }
  protected draw(ctx: CanvasRenderingContext2D) {
    const [r, g, b] = this.film.light
    const mix = (k: number, to: number) => [r, g, b].map((v) => Math.round(v + (to - v) * k))
    // white lit by the sky: brightest at the top of each letter, the sky's colour showing at its foot
    const hi = mix(0.94, 255)
    const mid = mix(0.72, 255)
    const lo = mix(0.42, 255)
    const shade = mix(0.6, 0)
    ctx.font = this.font()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    const cap = ctx.measureText('H').actualBoundingBoxAscent || this.size * 0.7
    this.names.forEach((n, i) => {
      if (backMusic.age(i) < 0) return
      const base = cap + i * this.lead
      const grad = ctx.createLinearGradient(0, base - cap, 0, base + this.size * 0.22)
      grad.addColorStop(0, `rgb(${hi})`)
      grad.addColorStop(0.5, `rgb(${mid})`)
      grad.addColorStop(1, `rgb(${lo})`)
      ctx.save()
      // a close shadow in the sky's own deep shade, so the letters stand off the sky
      ctx.shadowColor = `rgba(${shade}, 0.32)`
      ctx.shadowBlur = 4
      ctx.shadowOffsetY = 2
      ctx.fillStyle = grad
      ctx.fillText(n, this.w / 2, base)
      ctx.restore()
    })
  }
}
function makeVideo() {
  const v = document.createElement('video') as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }
  v.muted = true
  v.loop = true
  v.playsInline = true
  v.preload = 'auto'
  v.setAttribute('aria-hidden', 'true')
  // some browsers only decode a video that is in the document
  Object.assign(v.style, { position: 'fixed', left: '0', top: '0', width: '2px', height: '2px', opacity: '0', pointerEvents: 'none' })
  document.body.appendChild(v)
  return v
}
const REDUCED_MOTION = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

function finalCover() {
  const p = page(27, 'Back cover: inside a white frame, a film of the timber frame of a house going up, seen from its floor, men walking through it as the light turns from blue to gold; its sky fills the frame up to the title The Country That Ran Out of Room, The Housing Issue, and the names of its makers: Bogdan Luchita, Diogo Pires, Morrison Sodiko, Nazar Tropanets and Máté Weiger.', 'The Housing Issue. The Country That Ran Out of Room. By Bogdan Luchita, Diogo Pires, Morrison Sodiko, Nazar Tropanets and Máté Weiger.', false)
  // everything inside a white frame, as a print: the film is inset by FRAME on every side
  const FRAME = 40
  const inner = PAGE_W - 2 * FRAME
  const film = new SkyFilm({ x: FRAME, y: FRAME, w: inner, h: PAGE_H - 2 * FRAME }, import.meta.env.BASE_URL + 'video/house-frame-sky.mp4', import.meta.env.BASE_URL + 'video/film-grain.mp4')
  p.add(new Block({ x: 0, y: 0, w: PAGE_W, h: PAGE_H }, '#ffffff'), film)
  layFilmGrain(p.texture, film.grain, 0.6)
  // a fine rule where the shot's own frame begins (row 1116 of the 1920 square), short of the sides
  const shotTop = FRAME + (1116 * (PAGE_H - 2 * FRAME)) / 1920
  const ruleIn = 28
  p.add(new Block({ x: FRAME + ruleIn, y: shotTop - 0.5, w: inner - 2 * ruleIn, h: 1 }, '#ffffff'))
  const sky = '#ffffff'
  // the front cover's title, on one line across the frame, in its tall condensed capitals
  const side = FRAME + 56
  p.add(new CoverTitle({ x: side, y: FRAME + 96, w: PAGE_W - 2 * side, h: 260 }, { ...TITLE_STYLE, lines: [{ text: 'THE COUNTRY THAT RAN OUT OF ROOM' }], color: sky }))
  // and its face for the issue's name: DM Mono, tracked
  const MONO = (size: number) => `500 ${size}px "DM Mono"`
  txt(p, side, FRAME + 40, PAGE_W - 2 * side, 'THE HOUSING ISSUE', MONO(18), 22, sky, { tracking: 3.6, align: 'center' })
  // the makers, A to Z by surname, in the film's light
  const names = ['Bogdan Luchita', 'Diogo Pires', 'Morrison Sodiko', 'Nazar Tropanets', 'Máté Weiger']
  // centred where the six-line column stood
  p.add(new LitNames({ x: side, y: 484, w: PAGE_W - 2 * side, h: names.length * 56 + 24 }, names, film))
  txt(p, side, PAGE_H - FRAME - 34, PAGE_W - 2 * side, 'Lars von Trier, The House That Jack Built, 2018', serif(400, 15, true), 20, '#ffffff', { align: 'right' })
  return p
}

export function buildHousingIssue(): PageCanvas[] {
  const pages = [cover(), ...chapterOneSpread(), ...introSpread(), ...constructionSpread(), ...nitrogenSpread(), ...gridSpread(), ...chapterTwoSpread(), ...shortageSpread(), ...buyingSpread(), ...rentSpread(), ...waveSpread(), ...chapterThreeSpread(), ...forecastSpread(), ...whereSpread(), finalCover()]
  // a page's number is its place in the issue: it decides which side it sits on, and whether it
  // counts as on screen (and so animates); a spread put in without renumbering what follows breaks both
  pages.forEach((p, i) => {
    if (p.index !== i) console.error(`page ${i} is numbered ${p.index}: renumber the pages after it`)
  })
  return pages
}
