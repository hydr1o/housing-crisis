/**
 * Visual 6's film: an archive insert of house drawings, as a 16mm print projected on the page.
 *
 * One building at a time, a house above and its floor plan below (scripts/images/plans.py cut them
 * from their paper). Hard cuts at uneven lengths; where a building was drawn from several sides,
 * its elevations follow each other, each once, and its plan turns with them, so the house seems
 * to turn. Over them, labels: the drawings' own words, and prices, huge and cut off by the frame,
 * or small, some soft, some sliding. The florin sign ƒ turns into ƒ(x), a function: the average
 * price of a home in year x.
 *
 * Every price carries its year and is a national average (CBS): no price here claims to be the
 * price of the drawing it lies on. ƒ 200.000 in 1978: CBS, "Achtergrond bij de huizenprijsstijgingen
 * vanaf 2013" (2022). Euro averages: CBS 83625 (data/raw/cbs-83625NED-price-region.json). Guilders
 * and euros at the fixed rate, ƒ 2,20371.
 *
 * The projector: the drawings flicker (the light and its falloff stay steady), the print moves in
 * the gate by about a pixel, a faint scratch runs down a stretch of it. Grain and dirt are a scanned film
 * plate laid over afterwards (scripts/video/plans-film.mjs).
 *
 * `draw(ctx, f)` paints frame f of the loop on a SIZE x SIZE canvas; the same f always gives the
 * same picture.
 */

export const SIZE = 1080
export const FPS = 24

const INK = '#1d1d1b'
const RED = '#A3201B'
// the projector's light on the screen: the magazine's own paper (C.paper), so the film sits beside
// the facing page as the same white
const LIGHT: [number, number, number] = [246, 247, 249]

// --- the drawings ---------------------------------------------------------------------------------

interface Drawing {
  src: string
  w: number
  h: number
}
const pics = new Map<string, { d: Drawing; img: HTMLImageElement }>()

/** Loads plans.json and every drawing; resolves when all are decoded. */
export async function load() {
  const m: { buildings: { set: string; building: number; house: Drawing[]; floor: Drawing[] }[] } = await (await fetch(import.meta.env.BASE_URL + 'images/plans/plans.json')).json()
  const all = m.buildings.flatMap((b) => [...b.house, ...b.floor])
  await Promise.all(
    all.map(async (d) => {
      const img = new Image()
      img.src = d.src
      await img.decode()
      // plan6-1-house-a from /images/plans/plan6-1-house-a.webp
      pics.set(d.src.split('/').pop()!.replace('.webp', ''), { d, img })
    }),
  )
}

// --- the cut --------------------------------------------------------------------------------------

/** A label: words over the drawings. Positions are frame pixels; `vx`/`vy` slide it, per frame. */
interface Label {
  t: string
  font: string
  x: number
  y: number
  align?: CanvasTextAlign
  alpha?: number
  blur?: number
  vx?: number
  vy?: number
  color?: string
  tracking?: number
  /** frames within the shot it shows in: [from, to) */
  on?: [number, number]
  /** underlined, the line drawn in left to right over this many frames once the label shows */
  u?: number
}
interface Shot {
  /** house drawings: more than one turns the house, each view once, evenly through the shot */
  house: string[]
  floor?: string
  /** the plan's turn at each step, in quarter turns */
  turns?: number[]
  frames: number
  labels?: Label[]
}

// type: the magazine's faces
const FRANKLIN = (w: number, s: number) => `${w} ${s}px "Libre Franklin"`
const ANTONIO = (s: number) => `600 ${s}px "Antonio"`
const FELL = (s: number, italic = true) => `${italic ? 'italic ' : ''}400 ${s}px "IM Fell English"`
const MATH = (s: number) => `italic 400 ${s}px "Newsreader"`

// the prices: national averages, each with its year (see the file's head)
const F1978 = 'ƒ 200.000'
const NLG1978 = 'NLG 200.000'
const E1978 = '€ 90.757' // 200.000 / 2,20371
const E2013 = '€ 213.353'
const E2025 = '€ 479.527'
const F2025 = 'ƒ 1.056.738' // 479.527 x 2,20371

const SHOTS: Shot[] = [
  { house: ['plan9-1-house-a'], floor: 'plan9-1-floor-b', frames: 30, labels: [
    { t: 'N° 396 (1890)', font: FELL(46), x: 610, y: 300, alpha: 0.95, u: 10 },
    { t: 'VOORGEVEL', font: ANTONIO(22), x: 330, y: 590, alpha: 0.7, tracking: 6 },
  ] },
  { house: ['plan1-1-house'], floor: 'plan1-1-floor', frames: 20, labels: [
    { t: 'Pakhuis', font: FRANKLIN(800, 330), x: -60, y: 520, alpha: 0.16, vx: -1.2 },
    { t: 'Havenstraat', font: FELL(34), x: 640, y: 760, alpha: 0.92, u: 8 },
  ] },
  { house: ['plan10-1-house'], floor: 'plan10-1-floor', frames: 16, labels: [
    { t: 'PLAN No. 541', font: ANTONIO(40), x: 700, y: 420, alpha: 0.95, tracking: 3 },
    { t: 'Living Room', font: FELL(30), x: 560, y: 860, alpha: 0.7 },
  ] },
  // the country house in Blaricum turns: front, side, back, side
  { house: ['plan6-1-house-a', 'plan6-1-house-e', 'plan6-1-house-b', 'plan6-1-house-f'], floor: 'plan6-1-floor-a', turns: [0, 1, 2, 3], frames: 48, labels: [
    { t: 'Landhuisje in Blaricum', font: FELL(44), x: 540, y: 225, align: 'center', alpha: 0.92 },
    { t: 'VOORGEVEL', font: ANTONIO(22), x: 540, y: 618, align: 'center', alpha: 0.7, tracking: 6, on: [0, 12] },
    { t: 'ZIJGEVEL', font: ANTONIO(22), x: 540, y: 618, align: 'center', alpha: 0.7, tracking: 6, on: [12, 24] },
    { t: 'ACHTERGEVEL', font: ANTONIO(22), x: 540, y: 618, align: 'center', alpha: 0.7, tracking: 6, on: [24, 36] },
    { t: 'ZIJGEVEL', font: ANTONIO(22), x: 540, y: 618, align: 'center', alpha: 0.7, tracking: 6, on: [36, 48] },
    { t: 'Huiskamer', font: FELL(28), x: 470, y: 800, alpha: 0.7 },
  ] },
  // the first price: huge, cut by both edges, sliding slowly
  { house: ['plan4-1-house-a'], floor: 'plan4-1-floor-b', frames: 30, labels: [
    { t: F1978, font: FRANKLIN(800, 300), x: 36, y: 560, alpha: 0.92, vx: -2.2 },
    { t: '1978 · gemiddelde verkoopprijs', font: ANTONIO(24), x: 640, y: 618, alpha: 1, u: 12, tracking: 3 },
  ] },
  { house: ['plan5-1-house-a'], floor: 'plan5-1-floor-a', frames: 14, labels: [
    { t: 'Bovenhuis', font: FELL(52), x: 610, y: 420, alpha: 0.92 },
  ] },
  { house: ['plan11-1-house'], floor: 'plan11-1-floor-b', frames: 16, labels: [
    { t: 'DUTCH COLONIAL', font: FRANKLIN(800, 150), x: 540, y: 470, align: 'center', alpha: 0.2, blur: 3 },
    { t: 'Chamber', font: FELL(30), x: 600, y: 760, alpha: 0.7 },
  ] },
  // a barracks made into a house: as it stood, and as it will be
  { house: ['plan3-1-house'], floor: 'plan3-1-floor', frames: 14, labels: [
    { t: 'BESTAANDE TOESTAND', font: ANTONIO(26), x: 120, y: 640, alpha: 0.96, u: 8, tracking: 5 },
  ] },
  { house: ['plan3-2-house'], floor: 'plan3-2-floor', frames: 14, labels: [
    { t: 'NIEUWE TOESTAND', font: ANTONIO(26), x: 120, y: 640, alpha: 0.96, u: 8, tracking: 5 },
    { t: 'Woonhuis', font: FELL(40), x: 700, y: 520, alpha: 0.8 },
  ] },
  // Oud-Mathenesse: front and back, the plan turning half round
  { house: ['plan8-1-house-a', 'plan8-1-house-c'], floor: 'plan8-1-floor-a', turns: [0, 2], frames: 36, labels: [
    { t: 'Volkswoningbouw', font: FRANKLIN(800, 210), x: 1180, y: 440, align: 'right', alpha: 0.22, blur: 2.5, vx: -3 },
    { t: 'WOONKAMER', font: ANTONIO(24), x: 430, y: 790, alpha: 0.8, tracking: 6 },
    { t: 'Oud-Mathenesse', font: FELL(34), x: 150, y: 640, alpha: 0.75 },
  ] },
  { house: ['plan7-1-house-a'], floor: 'plan7-1-floor-a', frames: 20, labels: [
    { t: NLG1978, font: FRANKLIN(800, 120), x: 1200, y: 600, align: 'right', alpha: 0.55, vx: -14 },
    { t: 'Kleine villa', font: FELL(44), x: 640, y: 330, alpha: 0.93, u: 10 },
  ] },
  { house: ['plan2-1-house'], floor: 'plan2-1-floor-a', frames: 18, labels: [
    { t: 'Plan No. S-P-3028', font: ANTONIO(30), x: 700, y: 640, alpha: 0.8, tracking: 2 },
    { t: '1st FLOOR', font: FELL(30, false), x: 300, y: 900, alpha: 0.7 },
  ] },
  // quick: three cuts close together
  { house: ['plan9-1-house-c'], floor: 'plan9-1-floor-c', frames: 10, labels: [
    { t: E1978, font: FRANKLIN(800, 230), x: 900, y: 470, alpha: 0.35, blur: 4 },
  ] },
  { house: ['plan1-2-house'], floor: 'plan1-2-floor', frames: 9 },
  { house: ['plan6-1-house-c'], floor: 'plan6-1-floor-b', frames: 9, labels: [
    { t: 'Slaapkamer', font: FELL(34), x: 520, y: 800, alpha: 0.75 },
  ] },
  // a corner building: one street front, then the other
  { house: ['plan4-1-house-a', 'plan4-1-house-b'], floor: 'plan4-1-floor-b', turns: [0, 1], frames: 24, labels: [
    { t: 'Winkel', font: FRANKLIN(800, 260), x: -40, y: 600, alpha: 0.18, vx: 1.6 },
    { t: 'twee beneden- en drie bovenhuizen', font: FELL(30), x: 560, y: 640, alpha: 0.8 },
  ] },
  { house: ['plan8-2-house-b'], floor: 'plan8-2-floor-b', frames: 14, labels: [
    { t: 'KANTOOR', font: ANTONIO(28), x: 520, y: 860, alpha: 0.95, u: 8, tracking: 6 },
  ] },
  // ƒ becomes a function: the price of a home in year x
  { house: ['plan8-1-house-a'], floor: 'plan8-1-floor-b', frames: 78, labels: [
    { t: 'ƒ', font: MATH(760), x: 250, y: 860, alpha: 0.55, on: [0, 78] },
    { t: '(x)', font: MATH(380), x: 560, y: 760, alpha: 0.55, on: [22, 78] },
    { t: 'ƒ(1978) = 200.000', font: MATH(54), x: 610, y: 890, alpha: 1, u: 14, color: RED, on: [46, 78] },
  ] },
  // the one building here that is not a home: Berlage's exchange, round its three sides
  { house: ['plan12-1-house-a', 'plan12-1-house-c', 'plan12-1-house-b'], frames: 48, labels: [
    { t: 'van BERLAGE', font: FRANKLIN(800, 170), x: 540, y: 860, align: 'center', alpha: 0.95, u: 16 },
    { t: 'Nieuwe Koopmansbeurs', font: FELL(36), x: 540, y: 920, align: 'center', alpha: 0.7 },
    { t: 'ZUIDELIJKE GEVEL', font: ANTONIO(22), x: 540, y: 640, align: 'center', alpha: 0.7, tracking: 6, on: [0, 16] },
    { t: 'WESTELIJKE GEVEL', font: ANTONIO(22), x: 540, y: 640, align: 'center', alpha: 0.7, tracking: 6, on: [16, 32] },
    { t: 'NOORDELIJKE GEVEL', font: ANTONIO(22), x: 540, y: 640, align: 'center', alpha: 0.7, tracking: 6, on: [32, 48] },
  ] },
  { house: ['plan5-1-house-c'], floor: 'plan5-1-floor-b', frames: 12 },
  { house: ['plan7-1-house-c'], floor: 'plan7-1-floor-b', frames: 12, labels: [
    { t: 'Zijgezicht', font: FELL(36), x: 660, y: 420, alpha: 0.8 },
  ] },
  { house: ['plan11-1-house'], floor: 'plan11-1-floor-a', frames: 12, labels: [
    { t: 'Design for an Eight Room Home', font: FELL(34), x: 540, y: 640, align: 'center', alpha: 0.75 },
  ] },
  // Amsterdam, 1890, front and back: and what a home cost in 2025, in guilders
  { house: ['plan9-1-house-a', 'plan9-1-house-b'], floor: 'plan9-1-floor-c', turns: [0, 2], frames: 42, labels: [
    { t: F2025, font: FRANKLIN(800, 260), x: 1260, y: 560, align: 'right', alpha: 0.6, vx: -4.5 },
    { t: 'ƒ(2025)', font: MATH(64), x: 140, y: 650, alpha: 1, u: 10, color: RED },
  ] },
  { house: ['plan6-1-house-a'], floor: 'plan6-1-floor-a', frames: 24, labels: [
    { t: E2025, font: FRANKLIN(800, 240), x: 24, y: 600, alpha: 0.9, vx: -1.8 },
    { t: '2025 · gemiddelde verkoopprijs', font: ANTONIO(24), x: 600, y: 650, alpha: 1, u: 12, tracking: 3 },
  ] },
  { house: ['plan1-1-house'], floor: 'plan1-3-floor', frames: 16, labels: [
    { t: E2013, font: FRANKLIN(800, 150), x: 980, y: 900, align: 'right', alpha: 0.3, blur: 5 },
    { t: '2013', font: ANTONIO(28), x: 990, y: 930, alpha: 0.7 },
    { t: 'Kapplan', font: FELL(32), x: 200, y: 700, alpha: 0.7 },
  ] },
  { house: ['plan8-1-house-c'], floor: 'plan8-1-floor-c', frames: 16, labels: [
    { t: 'Balklaag', font: FELL(32), x: 700, y: 900, alpha: 0.75 },
  ] },
]

/** where each shot starts, and the loop's length */
const STARTS: number[] = []
export const FRAMES = SHOTS.reduce((t, s) => (STARTS.push(t), t + s.frames), 0)

// --- the frame ------------------------------------------------------------------------------------

/** a small seeded random: the same frame always has the same unsteadiness */
const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

// where the drawings stand: a house on a line, its plan hanging under it; the title above, left
const HOUSE = { cx: SIZE / 2, base: 600, maxW: 920, maxH: 370 }
const FLOOR = { cx: SIZE / 2, top: 640, maxW: 900, maxH: 390 }
// every drawing to about the same size: the same area on screen, unless its zone stops it first
const HOUSE_AREA = 470 * 340
const FLOOR_AREA = 400 * 330

function place(d: Drawing, area: number, maxW: number, maxH: number, quarter = 0) {
  const turned = quarter % 2 === 1
  const w0 = turned ? d.h : d.w
  const h0 = turned ? d.w : d.h
  const k = Math.min(Math.sqrt(area / (w0 * h0)), maxW / w0, maxH / h0)
  return { w: w0 * k, h: h0 * k, k }
}

/**
 * Paints frame f. As a `layer` it paints only the drawings and their words, on pure white, for the
 * page to lay over itself (white vanishes in a multiply), with no scratches and no falloff: the page
 * adds the grain over all of itself.
 */
export function draw(ctx: CanvasRenderingContext2D, frame: number, opts: { layer?: boolean; scale?: number } = {}) {
  const f = ((frame % FRAMES) + FRAMES) % FRAMES
  let i = STARTS.length - 1
  while (STARTS[i] > f) i--
  const shot = SHOTS[i]
  const local = f - STARTS[i]
  const t = local / shot.frames

  // the print flickers, not the light: the drawings fade and return by up to a seventh from frame to
  // frame, and now and then dip further; their words flicker a little, the paper not at all
  const flick = 0.86 + 0.14 * hash(f * 3.1) - (hash(f * 0.71) > 0.95 ? 0.08 : 0)
  const wordFlick = 0.94 + 0.06 * hash(f * 3.1)
  const sc = opts.scale ?? 1
  ctx.setTransform(sc, 0, 0, sc, 0, 0)
  ctx.filter = 'none'
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = opts.layer ? '#ffffff' : `rgb(${LIGHT.join(',')})`
  ctx.fillRect(0, 0, SIZE, SIZE)

  // the print moves in the gate, just: a slow sway and a jitter of about a pixel
  const wx = 1.1 * Math.sin(f * 0.31) + 0.8 * (hash(f + 0.5) - 0.5)
  const wy = 0.8 * Math.sin(f * 0.19 + 1.3) + 0.7 * (hash(f + 0.25) - 0.5)

  ctx.save()
  ctx.translate(wx, wy)
  ctx.globalAlpha = flick
  // 16mm: a little soft, a little hard in its blacks
  ctx.filter = 'blur(0.6px) contrast(1.06)'

  // which drawing, and which way the plan faces, at this point of the shot
  const k = Math.min(shot.house.length - 1, Math.floor((local * shot.house.length) / shot.frames))
  const houseId = shot.house[k]
  const quarter = shot.turns ? shot.turns[k] : 0
  // a slow push through the shot, as a rostrum camera; a turning house holds still
  const push = shot.house.length > 1 ? 1 : 1 + 0.045 * t

  const h = pics.get(houseId)
  if (h) {
    const p = place(h.d, HOUSE_AREA, HOUSE.maxW, HOUSE.maxH)
    const w = p.w * push
    const hh = p.h * push
    ctx.drawImage(h.img, HOUSE.cx - w / 2, HOUSE.base - hh, w, hh)
  }
  const fl = shot.floor ? pics.get(shot.floor) : null
  if (fl) {
    const p = place(fl.d, FLOOR_AREA, FLOOR.maxW, FLOOR.maxH, quarter)
    ctx.save()
    ctx.translate(FLOOR.cx, FLOOR.top + (p.h * push) / 2)
    ctx.rotate((quarter * Math.PI) / 2)
    const k2 = p.k * push
    ctx.drawImage(fl.img, (-fl.d.w * k2) / 2, (-fl.d.h * k2) / 2, fl.d.w * k2, fl.d.h * k2)
    ctx.restore()
  }

  // the words, on top of the drawings
  for (const l of shot.labels ?? []) {
    if (l.on && (local < l.on[0] || local >= l.on[1])) continue
    const since = local - (l.on?.[0] ?? 0)
    ctx.save()
    ctx.font = l.font
    ctx.textAlign = l.align ?? 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.letterSpacing = `${l.tracking ?? 0}px`
    ctx.fillStyle = l.color ?? INK
    ctx.globalAlpha = (l.alpha ?? 0.8) * wordFlick
    ctx.filter = `blur(${0.5 + (l.blur ?? 0)}px)`
    const x = l.x + (l.vx ?? 0) * since
    const y = l.y + (l.vy ?? 0) * since
    ctx.fillText(l.t, x, y)
    if (l.u) {
      // the line runs the label's width, out from its start, eased; its weight follows the size
      const m = ctx.measureText(l.t)
      const size = Number(/(\d+)px/.exec(l.font)![1])
      const p = Math.min(1, since / l.u)
      const ease = 1 - (1 - p) ** 3
      const left = l.align === 'center' ? x - m.width / 2 : l.align === 'right' ? x - m.width : x
      ctx.fillRect(left, y + size * 0.16, m.width * ease, Math.max(1.6, size * 0.055))
    }
    ctx.restore()
  }
  ctx.restore()
  ctx.filter = 'none'
  if (opts.layer) return

  // a scratch down the print, for a stretch of it, wandering a little
  for (const [from, len, x0] of [[150, 50, 742], [470, 36, 286]] as const) {
    if (f < from || f >= from + len) continue
    const x = x0 + 2 * Math.sin((f - from) * 0.3) + hash(f)
    ctx.fillStyle = `rgba(250, 248, 242, ${0.25 + 0.15 * hash(f * 2.3)})`
    ctx.fillRect(x, 0, 1.6, SIZE)
    ctx.fillStyle = 'rgba(20, 18, 16, 0.08)'
    ctx.fillRect(x + 1.6, 0, 1, SIZE)
  }

  // the corners fall off: the lamp is hottest in the middle
  const g = ctx.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.4, SIZE / 2, SIZE / 2, SIZE * 0.8)
  g.addColorStop(0, 'rgba(0, 0, 0, 0)')
  g.addColorStop(1, 'rgba(20, 22, 26, 0.09)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, SIZE, SIZE)
}
