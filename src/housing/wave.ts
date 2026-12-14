// THE WAVE (pages 19–20, chapter two's last visual, after rent): the Netherlands from above, each municipality coloured by how fast its
// average sale price rose compared with the middle municipality, in two colours (slower, faster)
// around a neutral middle; a second view ranks the twelve provinces. One engine draws the whole
// spread; each page shows its half (see WaveHalf). Data: public/data/wave-map.json (wave-map.py).

import { El } from '../page/elements'
import { DEMAND_RED } from './visual5'

type RGB = [number, number, number]
interface Mun { id: string; name: string; prov: string; cx: number; cy: number; few: boolean; price: (number | null)[]; nb: [number, number][]; rings: number[][] }
interface Prov { name: string; rise: (number | null)[]; rank: (number | null)[]; since: (number | null)[]; sinceRank: (number | null)[] }
interface Data { years: number[]; nl: (number | null)[]; m: Mun[]; borders: { prov: number[][]; edge: number[][] }; prov: Record<string, Prov> }

const SW = 2944, SH = 1472, PW = 1472, M = 60
const COLX = 2472, COLW = 412

// --- type and ink, as in the issue's other figures ------------------------------------------------

const INK = '#15181d', INK2 = '#4a4f57', INK3 = '#7d828a', RULE = '#d6d7da', FAINT = '#ececee'
/** Chapter three's gold, as on its cover (chapter3.ts). */
const CH3_GOLD = '#CB9006'
const ARCH = (w: number, s: number) => `${w} ${s}px "Archivo"`
const NARROW = (w: number, s: number) => `${w} ${s}px "Archivo Narrow"`
const NEWS = (w: number, s: number, it = false) => `${it ? 'italic ' : ''}${w} ${s}px "Newsreader"`
const CAPS = (s: number) => `400 ${s}px "Six Caps"`

// --- three palettes to choose from: slower, a neutral middle, faster ----------------------------

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
const PALETTES = [
  // dusky, as in a night map: slower in violet and blue, faster in gold, then red; the middle (about
  // the same as the middle municipality) a neutral grey, so it reads as neither
  { name: 'Dusk', classes: ['#4a3d8c', '#5b56a6', '#7d8cc4', '#bdb9c4', '#c9b06a', '#d8a03f', '#c9573c'] },
  { name: 'Dusk, softer', classes: ['#5a5190', '#6a679f', '#8e98b8', '#c0bdc5', '#c7b88a', '#cfa660', '#bd6a52'] },
  { name: 'Dusk, sand and red', classes: ['#4c3f86', '#5e5aa0', '#8a98c2', '#c3bfc8', '#d2b49a', '#d1866a', '#b6503f'] },
].map((p) => ({ ...p, rgb: p.classes.map(hex) }))
let PAL = PALETTES[0]
export function setPalette(k: number) { PAL = PALETTES[k] ?? PALETTES[0]; changed = true }
const NONE: RGB = [228, 229, 232]
const css = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
const mix = (a: RGB, b: RGB, f: number): RGB => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]

/** The labelled breaks: points for a year's change, per cent of the middle's level for "since". */
const BREAKS = { year: [-6, -3, -1, 1, 3, 6], since: [-12, -6, -2, 2, 6, 12] }
/** Where the scale ends on each side: anything further takes the end colour. */
const REACH = { year: 9, since: 18 }
/** The scale is a gradient in fixed steps: fine enough to read as smooth, still a set of colours. */
const STEPS = 50
let rampOf: RGB[] | null = null, rampFor: unknown = null
/** STEPS colours through the palette's seven, each of those at the middle of its seventh. */
function ramp() {
  if (rampFor === PAL && rampOf) return rampOf
  const a = PAL.rgb
  rampOf = Array.from({ length: STEPS }, (_, j) => {
    const u = Math.max(0, Math.min(6, ((j + 0.5) / STEPS) * 7 - 0.5))
    const k = Math.min(5, Math.floor(u))
    return mix(a[k], a[k + 1], u - k)
  })
  rampFor = PAL
  return rampOf
}
/** A figure's step on the scale: the breaks are spaced evenly, linear between them. */
function stepOf(v: number) {
  const b = BREAKS[S.mode], r = REACH[S.mode]
  const knots = [-r, ...b, r]
  let p: number
  if (v <= knots[0]) p = 0
  else if (v >= knots[7]) p = 1
  else { let k = 0; while (v > knots[k + 1]) k++; p = (k + (v - knots[k]) / (knots[k + 1] - knots[k])) / 7 }
  return Math.min(STEPS - 1, Math.floor(p * STEPS))
}

// --- state ----------------------------------------------------------------------------------

const S = {
  t: 0, target: 0, playing: false, nextStep: 0, op: 0, corner: true, auto: false,
  view: 'map' as 'map' | 'rank',
  mode: 'year' as 'year' | 'since', base: 2013, detail: 'agg' as 'agg' | 'own',
  zoom: 1, px: 0, py: 0, zt: 1, pxT: 0, pyT: 0,
  hover: -1, pinned: -1, prov: '', chartYear: -1, hoverClass: -1, hoverProv: '', hoverYear: -1, mouse: [-1, -1] as [number, number],
  drag: null as null | { kind: 'pan' | 'slider'; x: number; y: number; px: number; py: number; moved: boolean },
  moved: false,
}
let changed = true
let D: Data
let Y1 = 0
let ctx!: CanvasRenderingContext2D
const yi = () => Math.round(S.t)
const pct = (v: number | null | undefined, dp = 1) => (v == null ? 'no figure' : `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(dp)}%`)
const pts = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)} points`
const ord = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th'}`
const euro = (v: number | null) => (v == null ? 'no figure' : `€${Math.round(v / 1000).toLocaleString('en-GB')},000`)

// --- the figures: each municipality's own, its aggregate, and the middle ------------------------

interface Series { own: (number | null)[][]; agg: (number | null)[][]; mid: (number | null)[] }
const cache = new Map<string, Series>()
function wmed(p: [number, number][]) { p.sort((a, b) => a[0] - b[0]); const tot = p.reduce((s, q) => s + q[1], 0); let acc = 0; for (const [v, k] of p) { acc += k; if (acc >= tot / 2) return v } return null }
function series(): Series {
  const key = S.mode === 'year' ? 'year' : `since${S.base}`
  if (cache.has(key)) return cache.get(key)!
  const bi = D.years.indexOf(S.base)
  const own = D.m.map((m) => D.years.map((_, i) => {
    if (m.few) return null
    const p = m.price
    if (S.mode === 'year') return i > 0 && p[i] && p[i - 1] ? 100 * (p[i]! / p[i - 1]! - 1) : null
    return i > bi && p[i] && p[bi] ? 100 * (p[i]! / p[bi]! - 1) : null
  }))
  const agg = D.m.map((m) => D.years.map((_, i) => { const q = m.nb.map(([j, k]) => [own[j][i], k]).filter((x) => x[0] != null) as [number, number][]; return q.length ? wmed(q) : null }))
  const mid = D.years.map((_, i) => { const v = own.map((o) => o[i]).filter((x) => x != null).sort((a, b) => a! - b!) as number[]; return v.length ? v[v.length >> 1] : null })
  const s = { own, agg, mid }
  cache.set(key, s)
  return s
}
/** How far a figure is from the middle: points for a year's change, per cent of the middle's level since a base year. */
function rel(v: number | null, mid: number | null) {
  if (v == null || mid == null) return null
  return S.mode === 'year' ? v - mid : ((1 + v / 100) / (1 + mid / 100) - 1) * 100
}
function colourAt(i: number, k: number): RGB | null {
  const s = series()
  const v = rel((S.detail === 'agg' ? s.agg : s.own)[i][k], s.mid[k])
  return v == null ? null : ramp()[stepOf(v)]
}
function classAt(i: number, k: number) {
  const s = series(); const v = rel((S.detail === 'agg' ? s.agg : s.own)[i][k], s.mid[k])
  return v == null ? -1 : stepOf(v)
}
const lo = () => (S.mode === 'since' ? D.years.indexOf(S.base) + 1 : 1)

// --- the opening ------------------------------------------------------------------------------
// The map starts grey, with the key stretched across the top of the left page. The colours come on
// like fluorescent tubes, municipality by municipality, each with its own stutter; then the key shrinks into its place
// and the words around it come up. About two and a half seconds; then the years play.

const GREY: RGB = [214, 215, 219]
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const ease = (v: number) => { const u = clamp01(v); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2 }
/** Ways a tube comes on, over its own start-up time: soft swells and dips, then on. */
const FLICKERS = [
  [[0, 0], [0.15, 0.55], [0.25, 0.32], [0.45, 0.85], [0.55, 0.66], [0.75, 1], [1, 1]],
  [[0, 0], [0.2, 0.42], [0.32, 0.22], [0.55, 0.9], [0.65, 0.76], [0.85, 1], [1, 1]],
  [[0, 0], [0.3, 0.7], [0.42, 0.5], [0.7, 1], [1, 1]],
  [[0, 0], [0.5, 0.62], [0.6, 0.46], [0.9, 1], [1, 1]],
]
function flicker(u: number, f: number[][]) {
  if (u <= 0) return 0
  if (u >= 1) return 1
  let k = 0; while (u > f[k + 1][0]) k++
  const [a, va] = f[k], [b, vb] = f[k + 1]
  const e = (u - a) / (b - a)
  return va + e * e * (3 - 2 * e) * (vb - va)
}
/** A fixed pseudo-random number in [0, 1) for a seed pair. */
const noise = (i: number, k: number) => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v) }
/**
 * Which tube each municipality is on: neighbours grouped at random, up to four to a group, and some
 * alone. Made once, the same every time.
 */
let tube: number[] | null = null
function tubes() {
  if (tube) return tube
  const g = new Array<number>(D.m.length).fill(-1)
  const order = D.m.map((_, i) => i).sort((a, b) => noise(a, 7) - noise(b, 7))
  let n = 0
  for (const i of order) {
    if (g[i] >= 0) continue
    const size = noise(i, 8) < 0.3 ? 1 : 2 + Math.floor(noise(i, 9) * 3)
    g[i] = n
    let have = 1
    // the nearest neighbours still free join it
    const near = D.m[i].nb.map(([j]) => j).filter((j) => j !== i && g[j] < 0)
      .sort((a, b) => Math.hypot(D.m[a].cx - D.m[i].cx, D.m[a].cy - D.m[i].cy) - Math.hypot(D.m[b].cx - D.m[i].cx, D.m[b].cy - D.m[i].cy))
    for (const j of near) { if (have >= size) break; g[j] = n; have++ }
    n++
  }
  return (tube = g)
}
/**
 * How far a municipality's tube has come on (0 to 1), and how far its colour drifts from its own:
 * each tube starts at its own moment, in its own way, and while it comes on its colour drifts a
 * little between neighbouring shades, settling as it comes fully on.
 */
function lamp(i: number) {
  const t = tubes()[i]
  const start = 0.2 + noise(t, 1) * 0.55, dur = 0.8 + noise(t, 2) * 0.4
  const u = (S.op - start) / dur
  const b = flicker(u, FLICKERS[Math.floor(noise(t, 3) * FLICKERS.length)])
  // the drift: a slow wave between two random offsets, fading out as the tube settles
  const q = S.op * 5, k0 = Math.floor(q), e = q - k0
  const d = (noise(t, 10 + k0) * (1 - e) + noise(t, 11 + k0) * e - 0.5) * 6 * (1 - clamp01(u))
  return { b, wander: u >= 1 ? 0 : Math.round(d) }
}
/** The key's shrink into place, and the words around it. */
const keyMove = () => ease((S.op - 1.25) / 0.7)
const wordsIn = () => ease((S.op - 1.65) / 0.6)
const OPENING = 2.4

// --- the map --------------------------------------------------------------------------------

const MAPBOX = { x: 640, y: 70, w: 1760, h: 1340 }
const MAPCLIP = { x: 660, y: 0, w: 1780, h: SH }
let K = 1, OX = 0, OY = 0
const P = (x: number, y: number): [number, number] => [OX + x * K, OY - y * K]
let paths: Path2D[] = []
let boxes: [number, number, number, number][] = []
/** The part of the spread the page being drawn shows (x range). */
let VX0 = 0, VX1 = SW
let provPath: Path2D, edgePath: Path2D
/** Each province as one shape (its municipalities together), to place its name inside it. */
const provShape: Record<string, Path2D> = {}

function build() {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9
  for (const m of D.m) for (const r of m.rings) for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); y0 = Math.min(y0, r[i + 1]); y1 = Math.max(y1, r[i + 1]) }
  K = Math.min(MAPBOX.w / (x1 - x0), MAPBOX.h / (y1 - y0))
  OX = MAPBOX.x + (MAPBOX.w - (x1 - x0) * K) / 2 - x0 * K
  OY = MAPBOX.y + (MAPBOX.h - (y1 - y0) * K) / 2 + y1 * K
  const line = (p: Path2D, r: number[], close: boolean) => { const [a, b] = P(r[0], r[1]); p.moveTo(a, b); for (let i = 2; i < r.length; i += 2) { const [x, y] = P(r[i], r[i + 1]); p.lineTo(x, y) } if (close) p.closePath() }
  paths = D.m.map((m) => { const p = new Path2D(); for (const r of m.rings) line(p, r, true); return p })
  boxes = D.m.map((m) => { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const r of m.rings) for (let i = 0; i < r.length; i += 2) { const [x, y] = P(r[i], r[i + 1]); a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, y); d = Math.max(d, y) } return [a, b, c, d] })
  provPath = new Path2D(); for (const r of D.borders.prov) line(provPath, r, false)
  edgePath = new Path2D(); for (const r of D.borders.edge) line(edgePath, r, false)
  for (const m of D.m) { const q = (provShape[m.prov] ??= new Path2D()); for (const r of m.rings) line(q, r, true) }
}

function drawMap(time: number) {
  void time
  ctx.save()
  ctx.beginPath(); ctx.rect(MAPCLIP.x, MAPCLIP.y, MAPCLIP.w, MAPCLIP.h); ctx.clip()
  ctx.translate(S.px, S.py); ctx.scale(S.zoom, S.zoom)
  const lw = 1 / S.zoom
  const i0 = Math.floor(S.t), f = S.t - i0, i1 = Math.min(Y1, i0 + 1)
  const seen = (i: number) => { const [a, b] = boxes[i]; return a * S.zoom + S.px < VX1 && b * S.zoom + S.px > VX0 }
  const fills: string[] = []
  D.m.forEach((m, i) => {
    if (!seen(i)) return
    const a = colourAt(i, i0), b = f > 0.001 ? colourAt(i, i1) : a
    let c: RGB = a && b ? mix(a, b, f) : (f < 0.5 ? a : b) ?? NONE
    if (S.op < 2.2) {
      const l = lamp(i), k = classAt(i, i0)
      if (l.wander && k >= 0) c = ramp()[Math.max(0, Math.min(STEPS - 1, k + l.wander))]
      c = mix(GREY, c, l.b)
    }
    if (S.hoverClass >= 0 && Math.abs(classAt(i, yi()) - S.hoverClass) > 2) c = mix(c, [255, 255, 255], 0.72)
    ctx.fillStyle = fills[i] = css(c)
    ctx.fill(paths[i])
  })
  // municipal lines in white, province borders and the coast in ink
  ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 0.6 * lw
  paths.forEach((p, i) => seen(i) && ctx.stroke(p))
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.3 * lw; ctx.stroke(provPath)
  ctx.strokeStyle = 'rgba(21,24,29,0.22)'; ctx.lineWidth = 0.8 * lw; ctx.stroke(edgePath)
  // the province or towns a note is about: a white outline, drawn wide over its municipalities and then
  // covered again inside by their own colours, so only the outer edge shows
  const n = noteShown
  if (n && (n.prov || n.own || n.km) && noteAlpha > 0 && S.view === 'map' && S.mode === 'year') {
    const c = munById(n.at)
    const inSet = (m: Mun) => (n.prov ? m.prov === n.prov : n.own ? m === c : Math.hypot(m.cx - c.cx, m.cy - c.cy) <= n.km! * 1000)
    const ins = D.m.map((m, i) => (inSet(m) && seen(i) ? i : -1)).filter((i) => i >= 0)
    ctx.globalAlpha = noteAlpha * wordsIn(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 5 * lw
    for (const i of ins) ctx.stroke(paths[i])
    ctx.globalAlpha = 1
    for (const i of ins) { ctx.fillStyle = fills[i]; ctx.fill(paths[i]) }
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 0.6 * lw
    for (const i of ins) ctx.stroke(paths[i])
  }
  if (S.prov) {
    const ins = D.m.map((m, i) => (m.prov === S.prov && seen(i) ? i : -1)).filter((i) => i >= 0)
    ctx.strokeStyle = INK; ctx.lineWidth = 5 * lw
    for (const i of ins) ctx.stroke(paths[i])
    for (const i of ins) { ctx.fillStyle = fills[i]; ctx.fill(paths[i]) }
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 0.6 * lw
    for (const i of ins) ctx.stroke(paths[i])
  }
  for (const k of [S.pinned, S.hover]) if (k >= 0) { ctx.strokeStyle = INK; ctx.lineWidth = 2.4 * lw; ctx.stroke(paths[k]) }
  ctx.restore()
}

const onPage = (x: number, y: number): [number, number] => { const [a, b] = P(x, y); return [a * S.zoom + S.px, b * S.zoom + S.py] }
const munById = (id: string) => D.m.find((m) => m.id === id)!

const CITIES: [string, string, number, 'l' | 'r'][] = [
  ['GM0363', 'Amsterdam', 1, 'r'], ['GM0599', 'Rotterdam', 1, 'l'], ['GM0518', 'The Hague', 1, 'l'], ['GM0344', 'Utrecht', 1, 'r'], ['GM0014', 'Groningen', 1, 'r'],
  ['GM0772', 'Eindhoven', 1, 'r'], ['GM0193', 'Zwolle', 1, 'r'], ['GM0080', 'Leeuwarden', 1, 'r'], ['GM0935', 'Maastricht', 1, 'r'], ['GM0034', 'Almere', 2, 'r'],
  ['GM0202', 'Arnhem', 2, 'r'], ['GM0268', 'Nijmegen', 2, 'r'], ['GM0153', 'Enschede', 2, 'l'], ['GM0687', 'Middelburg', 2, 'r'], ['GM0995', 'Lelystad', 2, 'r'],
  ['GM0855', 'Tilburg', 2, 'l'], ['GM0796', '’s-Hertogenbosch', 2, 'r'], ['GM0392', 'Haarlem', 2, 'l'], ['GM0114', 'Emmen', 2, 'r'], ['GM0400', 'Den Helder', 2, 'r'],
]

/** Text with a white halo, so it reads on any colour of the map. */
function halo(text: string, x: number, y: number, font: string, col = INK, align: CanvasTextAlign = 'left', w = 4) {
  ctx.font = font; ctx.textAlign = align; ctx.lineJoin = 'round'
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.lineWidth = w; ctx.strokeText(text, x, y)
  ctx.fillStyle = col; ctx.fillText(text, x, y); ctx.textAlign = 'left'
}

/** Where each province's name sits on the map (page units at zoom 1), and at what angle. */
let provAt: Record<string, { x: number; y: number; a: number }> | null = null
let hoverLabel = ''
/** The province whose name is under a point of the spread, if any. */
function provLabelAt(px: number, py: number) {
  if (!provAt || S.view !== 'map') return ''
  probe.font = PROV_FONT; probe.letterSpacing = PROV_SPACE
  let hitId = ''
  for (const [k, { x, y, a }] of Object.entries(provAt)) {
    const dx = px - (x * S.zoom + S.px), dy = py - (y * S.zoom + S.py)
    const u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a)
    if (Math.abs(u) < probe.measureText(D.prov[k].name.toUpperCase()).width / 2 + 8 && Math.abs(v) < 16) hitId = k
  }
  probe.letterSpacing = '0px'
  return hitId
}
const PROV_FONT = ARCH(700, 19), PROV_SPACE = '4px'

/**
 * Finds a place for each province's name wholly inside the province and clear of the city names:
 * the nearest such place to the province's middle, level if it fits, otherwise turned to run along
 * it (Noord-Holland is too narrow for its name across).
 */
function placeProvinces() {
  const out: Record<string, { x: number; y: number; a: number }> = {}
  probe.font = PROV_FONT; probe.letterSpacing = PROV_SPACE
  // the city names and dots, as boxes to keep clear of
  const keep: [number, number, number, number][] = []
  probe.font = ARCH(600, 15)
  for (const [id, name, tier, side] of CITIES) {
    if (tier !== 1) continue
    const m = munById(id), [x, y] = P(m.cx, m.cy), w = probe.measureText(name).width
    keep.push(side === 'r' ? [x - 8, y - 14, x + 14 + w, y + 10] : [x - 14 - w, y - 14, x + 8, y + 10])
  }
  probe.font = PROV_FONT
  for (const id of Object.keys(D.prov)) {
    const shape = provShape[id]; if (!shape) continue
    const ms = D.m.filter((m) => m.prov === id)
    const [mx, my] = P(ms.reduce((a, m) => a + m.cx, 0) / ms.length, ms.reduce((a, m) => a + m.cy, 0) / ms.length)
    const w = probe.measureText(D.prov[id].name.toUpperCase()).width + 10
    let b0 = 1e9, b1 = -1e9, c0 = 1e9, c1 = -1e9
    D.m.forEach((m, i) => { if (m.prov !== id) return; const [a, b, c, d] = boxes[i]; b0 = Math.min(b0, a); b1 = Math.max(b1, b); c0 = Math.min(c0, c); c1 = Math.max(c1, d) })
    let best = null as null | { x: number; y: number; a: number }, bd = Infinity
    for (const a of [0, -Math.PI / 2, -Math.PI / 3, -Math.PI / 6]) {
      const ca = Math.cos(a), sa = Math.sin(a)
      for (let y = c0; y <= c1; y += 6) for (let x = b0; x <= b1; x += 6) {
        const d = Math.hypot(x - mx, y - my) + (a === 0 ? 0 : 400)
        if (d >= bd) continue
        let ok = true
        for (let u = -0.5; u <= 0.5 && ok; u += 0.1) for (const v of [-11, 0, 11]) {
          const px = x + u * w * ca - v * sa, py = y + u * w * sa + v * ca
          if (!probe.isPointInPath(shape, px, py) || keep.some(([k0, k1, k2, k3]) => px > k0 && px < k2 && py > k1 && py < k3)) { ok = false; break }
        }
        if (ok) { bd = d; best = { x, y, a } }
      }
      if (best && best.a === 0) break
    }
    if (best) out[id] = best
  }
  probe.letterSpacing = '0px'
  return out
}

/** The provinces' names: wide-spaced capitals, as the notes' heads, but almost transparent. */
function drawProvinces() {
  provAt ??= placeProvinces()
  ctx.save(); ctx.beginPath(); ctx.rect(MAPCLIP.x, MAPCLIP.y, MAPCLIP.w, MAPCLIP.h); ctx.clip()
  ctx.font = PROV_FONT; ctx.letterSpacing = PROV_SPACE; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillStyle = `rgba(255,255,255,${0.42 * wordsIn()})`
  for (const [k, { x, y, a }] of Object.entries(provAt)) {
    ctx.save(); ctx.translate(x * S.zoom + S.px, y * S.zoom + S.py); ctx.rotate(a)
    const on = k === S.prov || k === hoverLabel
    if (on) { ctx.fillStyle = `rgba(255,255,255,${0.95 * wordsIn()})` }
    ctx.fillText(D.prov[k].name.toUpperCase(), 0, 1)
    if (on) ctx.fillStyle = `rgba(255,255,255,${0.42 * wordsIn()})`
    ctx.restore()
  }
  ctx.letterSpacing = '0px'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
  ctx.restore()
}

function drawCities() {
  ctx.save(); ctx.beginPath(); ctx.rect(MAPCLIP.x, MAPCLIP.y, MAPCLIP.w, MAPCLIP.h); ctx.clip()
  ctx.globalAlpha = wordsIn()
  for (const [id, name, tier, side] of CITIES) {
    if (tier === 2 && S.zoom < 1.7) continue
    const m = munById(id)
    const [x, y] = onPage(m.cx, m.cy)
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, 2.8, 0, Math.PI * 2); ctx.fill()
    halo(name, side === 'r' ? x + 9 : x - 9, y + 5, ARCH(600, 15), INK, side === 'r' ? 'left' : 'right')
  }
  ctx.restore()
}

// --- one note at a time, pinned to the map beside its town (it pans with it), with a line to the town ---------------------

/** `dx, dy`: where the note's head sits from its town, in page units, out over the sea where there is room. */
/** `prov` outlines a province, `own` just the town at `at`, `km` the towns within that many km of it. */
interface Note { from: number; to: number; at: string; prov?: string; own?: boolean; km?: number; dx: number; dy: number; head: string; body: string; italic?: boolean }
// From the map's own figures (average sale prices, CBS 83625): a province's figure is its middle
// municipality's change that year.
const NOTES: Note[] = [
  { from: 2015, to: 2017, at: 'GM0363', own: true, dx: -620, dy: -190, head: 'Amsterdam first', body: 'Amsterdam’s prices rose faster than in more than 85% of municipalities, each year from 2015 to 2017.' },
  { from: 2019, to: 2019, at: 'GM0363', own: true, dx: -620, dy: -190, head: 'Amsterdam slows', body: 'Amsterdam’s prices rose less than in two in three municipalities.' },
  { from: 2020, to: 2020, at: 'GM0995', prov: 'PV24', dx: -660, dy: -380, head: 'Then Flevoland', body: 'Its middle municipality rose 12%, the most of the twelve provinces.' },
  { from: 2021, to: 2021, at: 'GM1952', prov: 'PV20', dx: -990, dy: -110, head: 'Then Groningen', body: 'Its middle municipality rose 22%, the most of the twelve provinces.' },
  { from: 2022, to: 2022, at: 'GM0995', prov: 'PV24', dx: -660, dy: -380, head: 'Flevoland again', body: 'Its middle municipality rose 16%, the most of the twelve provinces.' },
  { from: 2023, to: 2023, at: 'GM0363', km: 25, dx: -620, dy: -190, head: 'Mostly down', body: 'Prices fell in seven in ten municipalities, most within 25 km of Amsterdam (outlined).', italic: true },
  { from: 2025, to: 2025, at: 'GM0363', own: true, dx: -620, dy: -190, head: 'Amsterdam lags again', body: 'Amsterdam’s prices rose less than in nearly nine in ten municipalities.' },
]
const NOTE_W = 380
let noteShown: Note | null = null, noteAlpha = 0
function stepNote(dt: number) {
  const y = D.years[yi()]
  const want = S.mode === 'year' && S.view === 'map' ? NOTES.find((n) => y >= n.from && y <= n.to) ?? null : null
  const a0 = noteAlpha
  // fade out the old note before the new one fades in
  if (want !== noteShown) { noteAlpha -= dt / 0.35; if (noteAlpha <= 0) { noteAlpha = 0; noteShown = want } } else noteAlpha = Math.min(1, noteAlpha + dt / 0.5)
  return noteAlpha !== a0 || want !== noteShown
}
function drawNote() {
  const n = noteShown
  if (!n || noteAlpha <= 0 || S.view !== 'map' || S.mode !== 'year') return
  const m = munById(n.at)
  const [ax, ay] = onPage(m.cx, m.cy)
  const x = ax + n.dx, ty = ay + n.dy, w = NOTE_W
  ctx.save(); ctx.globalAlpha = noteAlpha * wordsIn()
  ctx.beginPath(); ctx.rect(MAPCLIP.x, MAPCLIP.y, MAPCLIP.w, MAPCLIP.h); ctx.clip()
  ctx.fillStyle = INK; ctx.fillRect(x, ty - 30, 36, 3)
  // the head in wide-spaced capitals, as the map's labels were
  ctx.font = ARCH(700, 23); ctx.letterSpacing = '3px'; ctx.fillStyle = INK; ctx.fillText(n.head.toUpperCase(), x, ty + 4); ctx.letterSpacing = '0px'
  ctx.font = NEWS(400, 19, n.italic); ctx.fillStyle = INK2
  const end = para(n.body, x, ty + 34, w, 25)
  // the line, from under the note to a ring at the town
  if (ax > MAPCLIP.x && ax < MAPCLIP.x + MAPCLIP.w && ay > 0 && ay < SH) {
    const sx = x + Math.min(w, ctx.measureText(n.body).width) * 0.85, sy = end - 8
    ctx.strokeStyle = INK; ctx.lineWidth = 1.2
    const ang = Math.atan2(ay - sy, ax - sx)
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ax - Math.cos(ang) * 11, ay - Math.sin(ang) * 11); ctx.stroke()
    ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(ax, ay, 10, 0, Math.PI * 2); ctx.stroke()
  }
  ctx.restore()
}

// --- the rankings -------------------------------------------------------------------------------

const RB = { x: 900, y: 300, w: 1400, h: 960 }
const R0 = 2014
let rankLines: { id: string; pts: [number, number][] }[] = []
/** A colour for each province, out of the map's own: violets and blues, golds, reds; each its own. */
const PROV_COL: Record<string, string> = {
  PV20: '#4a3d8c', PV21: '#8b97cf', PV22: '#3d7fa6', PV23: '#8a5fb0', PV24: '#d8a03f', PV25: '#a3893a',
  PV26: '#b0476a', PV27: '#c9573c', PV28: '#e2834f', PV29: '#5fa3d6', PV30: '#8e3a2c', PV31: '#2f4f86',
}
let rankDots: { id: string; i: number; x: number; y: number }[] = []

/** The y of a ranking line at x: level at each year, an S-curve between (as drawn). */
function lineY(p: [number, number][], x: number, lev: number) {
  if (x <= p[0][0] + lev) return p[0][1]
  for (let k = 0; k < p.length - 1; k++) {
    const [ax, ay] = p[k], [bx, by] = p[k + 1]
    if (x <= ax + lev) return ay
    if (x < bx - lev) {
      // solve the cubic's x for its parameter, then read its y
      const x0 = ax + lev, x3 = bx - lev, mx = (ax + bx) / 2
      let lo = 0, hi = 1
      for (let it = 0; it < 22; it++) { const u = (lo + hi) / 2, xu = (1 - u) ** 3 * x0 + 3 * (1 - u) ** 2 * u * mx + 3 * (1 - u) * u * u * mx + u ** 3 * x3; if (xu < x) lo = u; else hi = u }
      const u = (lo + hi) / 2
      return (1 - u) ** 3 * ay + 3 * (1 - u) ** 2 * u * ay + 3 * (1 - u) * u * u * by + u ** 3 * by
    }
  }
  return p[p.length - 1][1]
}

function drawRanks(time: number) {
  const i0 = D.years.indexOf(R0), i1 = Y1
  const xs = (i: number) => RB.x + ((i - i0) / (i1 - i0)) * RB.w
  const ys = (r: number) => RB.y + ((r - 1) / 11) * RB.h
  const tNow = Math.max(i0, S.t)
  const playX = xs(tNow)
  const reveal = ease(S.op / 1.2)
  void time
  const lev = 20

  // head, as the issue's figures do it
  ctx.font = ARCH(700, 30); ctx.fillStyle = INK; ctx.fillText('The provinces, by how much prices have risen since 2013', RB.x - 230, RB.y - 166)
  ctx.font = ARCH(500, 17); ctx.fillStyle = INK3; ctx.fillText('Rank among the twelve each year, from the most at the top. CBS price index of existing homes; 2013 was the low point after the crash.', RB.x - 230, RB.y - 136)

  // the years: the one playing grows, and shrinks again as the next comes
  for (let i = i0; i <= i1; i++) {
    ctx.fillStyle = FAINT; ctx.fillRect(xs(i) - 0.5, RB.y - 20, 1, RB.h + 40)
    const e = ease(1 - Math.min(1, Math.abs(S.t - i)))
    ctx.font = ARCH(e > 0.5 ? 700 : 500, 15 + 15 * e); ctx.fillStyle = e > 0.5 ? INK : INK3; ctx.textAlign = 'center'
    ctx.fillText(String(D.years[i]), xs(i), RB.y + RB.h + 66 + 6 * e)
  }
  ctx.textAlign = 'right'; ctx.font = ARCH(500, 14); ctx.fillStyle = INK3
  for (let r = 1; r <= 12; r++) ctx.fillText(ord(r), RB.x - 186, ys(r) + 5)
  ctx.textAlign = 'left'
  ctx.fillStyle = INK; ctx.fillRect(playX - 0.75, RB.y - 30, 1.5, RB.h + 60)

  rankLines = []; rankDots = []
  const hot = S.hoverProv || S.prov
  const ids = Object.keys(D.prov)
  const order = [...ids.filter((k) => k !== hot), ...(hot ? [hot] : [])]
  const cut = RB.x - lev + (playX - (RB.x - lev)) * reveal
  const marks: { y: number; name: string; col: string; bold: boolean }[] = []
  for (const id of order) {
    const p = D.prov[id]
    const pp: [number, number][] = []
    const yrs: number[] = []
    for (let i = i0; i <= i1; i++) if (p.sinceRank[i] != null) { pp.push([xs(i), ys(p.sinceRank[i]!)]); yrs.push(i) }
    rankLines.push({ id, pts: pp })
    const col = PROV_COL[id] ?? INK3
    const dim = hot && hot !== id ? 0.18 : 1
    const path = new Path2D()
    path.moveTo(pp[0][0] - lev, pp[0][1])
    for (let k = 0; k < pp.length; k++) {
      const [x, y] = pp[k]
      path.lineTo(x + lev, y)
      if (k < pp.length - 1) { const [nx, ny] = pp[k + 1], mx = (x + nx) / 2; path.bezierCurveTo(mx, y, mx, ny, nx - lev, ny) }
    }
    // the line up to the playhead in full, the years to come faint
    for (const part of [0, 1]) {
      ctx.save(); ctx.beginPath()
      if (part === 0) ctx.rect(0, 0, cut, SH); else ctx.rect(cut, 0, SW, SH)
      ctx.clip()
      ctx.globalAlpha = (part === 0 ? 1 : 0.22) * dim
      ctx.strokeStyle = col; ctx.lineWidth = id === hot ? 4.5 : 3; ctx.lineCap = 'round'; ctx.stroke(path)
      // a dot at each year, to point at
      pp.forEach(([x, y], k) => {
        if (part === 0 ? x > cut + 6 : x <= cut + 6) return
        const big = id === hot && yrs[k] === S.hoverYear
        ctx.beginPath(); ctx.arc(x, y, big ? 8 : 5, 0, Math.PI * 2)
        ctx.fillStyle = col; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke()
      })
      ctx.restore()
    }
    pp.forEach(([x, y], k) => rankDots.push({ id, i: yrs[k], x, y }))
    // names at the start
    ctx.globalAlpha = dim
    ctx.font = ARCH(id === hot ? 700 : 600, 15); ctx.fillStyle = col; ctx.textAlign = 'right'
    ctx.fillText(p.name, pp[0][0] - lev - 14, pp[0][1] + 5); ctx.textAlign = 'left'
    ctx.globalAlpha = 1
    // where the line is now: a dot, and the name travelling with it
    const y = lineY(pp, playX, lev)
    ctx.globalAlpha = dim; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(playX, y, 7, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1
    marks.push({ y, name: p.name, col: hot && hot !== id ? INK3 : col, bold: !hot || id === hot })
  }
  // labels beside the playhead, nudged apart so they never overlap
  marks.sort((a, b) => a.y - b.y)
  const gap = 19
  const ly = marks.map((m) => m.y)
  for (let it = 0; it < 30; it++) for (let k = 1; k < ly.length; k++) if (ly[k] - ly[k - 1] < gap) { const d = (gap - (ly[k] - ly[k - 1])) / 2; ly[k - 1] -= d; ly[k] += d }
  marks.forEach((m, k) => halo(m.name, playX + 16, ly[k] + 5, ARCH(m.bold ? 700 : 500, 14), m.col))

  if (S.hoverProv) {
    const p = D.prov[S.hoverProv], i = S.hoverYear >= 0 ? S.hoverYear : Math.max(i0, yi())
    tip(S.mouse[0], S.mouse[1], `${p.name}, ${D.years[i]}`, [['Rank', `${ord(p.sinceRank[i]!)} of 12`], ['Prices since 2013', pct(p.since[i], 0)], [`Change in ${D.years[i]}`, pct(p.rise[i])]])
  }
}

// --- text helpers, a tip as in visual 7 -----------------------------------------------------------

function wrap(text: string, w: number) { const out: string[] = []; let l = ''; for (const word of text.split(' ')) { const t = l ? l + ' ' + word : word; if (ctx.measureText(t).width > w && l) { out.push(l); l = word } else l = t } if (l) out.push(l); return out }
function para(text: string, x: number, y: number, w: number, lh: number) { for (const l of wrap(text, w)) { ctx.fillText(l, x, y); y += lh } return y }

function tip(px: number, py: number, title: string, rows: [string, string][]) {
  const pad = 14
  ctx.font = ARCH(700, 17); let tw = ctx.measureText(title).width
  ctx.font = ARCH(500, 15); const lw = Math.max(0, ...rows.map((r) => ctx.measureText(r[0]).width))
  ctx.font = ARCH(700, 15); const vw = Math.max(0, ...rows.map((r) => ctx.measureText(r[1]).width))
  tw = Math.max(tw, lw + 28 + vw)
  const bw = tw + pad * 2, bh = pad * 2 + 18 + rows.length * 24
  let x = px + 18; if (x + bw > SW - 20) x = px - 18 - bw
  const y = Math.max(20, Math.min(SH - bh - 20, py - bh / 2))
  ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 6); ctx.fillStyle = '#fff'; ctx.fill()
  ctx.strokeStyle = 'rgba(21,24,29,0.16)'; ctx.lineWidth = 1; ctx.stroke()
  ctx.font = ARCH(700, 17); ctx.fillStyle = INK; ctx.fillText(title, x + pad, y + pad + 15)
  rows.forEach(([l, v], k) => {
    const ry = y + pad + 18 + 22 + k * 24
    ctx.font = ARCH(500, 15); ctx.fillStyle = '#5b616b'; ctx.fillText(l, x + pad, ry)
    ctx.font = ARCH(700, 15); ctx.fillStyle = INK; ctx.textAlign = 'right'; ctx.fillText(v, x + bw - pad, ry); ctx.textAlign = 'left'
  })
}

function munTip() {
  if (S.view !== 'map') return
  const k = S.hover
  if (k < 0) return
  const m = D.m[k], i = yi()
  const [ax, ay] = S.mouse
  const pv = D.prov[m.prov]?.name ?? ''
  if (m.few) { tip(ax, ay, m.name, [[pv, ''], ['Too few homes sold for a yearly figure', '']]); return }
  const s = series()
  const what = S.mode === 'year' ? `Change in ${D.years[i]}` : `Since ${S.base}`
  // a municipality formed by a merger has figures only from its first year
  const first = D.years[m.price.findIndex((p) => p != null)]
  if (s.own[k][i] == null && first > (S.mode === 'year' ? D.years[i] - 1 : S.base)) {
    tip(ax, ay, `${m.name}, ${pv}`, [[`Formed by a merger; figures from ${first}`, ''], [`${what}, its area`, pct(s.agg[k][i])]])
    return
  }
  const shown = (S.detail === 'agg' ? s.agg : s.own)[k][i]
  const r = rel(shown, s.mid[i])
  const against = r == null ? 'no figure' : S.mode === 'year' ? pts(r) : pct(r)
  tip(ax, ay, `${m.name}, ${pv}`, [
    [`Average price, ${D.years[i]}`, euro(m.price[i])],
    [`${what}, its own`, pct(s.own[k][i])],
    [`${what}, its area`, pct(s.agg[k][i])],
    [`${what}, middle municipality`, pct(s.mid[i])],
    [`Colour: ${S.detail === 'agg' ? 'its area' : 'its own'} against the middle`, against],
  ])
}

// --- controls -----------------------------------------------------------------------------------

const hits: { x: number; y: number; w: number; h: number; on: () => void }[] = []
const hit = (x: number, y: number, w: number, h: number, on: () => void) => hits.push({ x, y, w, h, on })

/** A row of text buttons with a rule under the chosen one (the column's Map and Rankings). */
function tabs(x: number, y: number, opts: [string, boolean, () => void][], size = 16) {
  let cx = x
  for (const [l, on, f] of opts) {
    ctx.font = ARCH(on ? 700 : 500, size); const w = ctx.measureText(l).width
    ctx.fillStyle = on ? INK : INK3; ctx.fillText(l, cx, y)
    if (on) { ctx.fillRect(cx, y + 9, w, 2.5) }
    hit(cx - 6, y - size - 8, w + 12, size + 28, f)
    cx += w + size * 1.6
  }
  return cx
}

/** A switch: options side by side in one outlined bar, the chosen one filled in ink. */
function switcher(x: number, y: number, opts: [string, boolean, () => void][], h = 48, size = 19) {
  ctx.font = ARCH(600, size)
  const ws = opts.map(([l]) => ctx.measureText(l).width + 36)
  const tw = ws.reduce((a, b) => a + b, 0)
  ctx.strokeStyle = INK2; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(x, y, tw, h, 6); ctx.stroke()
  let cx = x
  opts.forEach(([l, on, f], k) => {
    if (on) { ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(cx + 3, y + 3, ws[k] - 6, h - 6, 4); ctx.fill() }
    else if (k > 0 && !opts[k - 1][1]) { ctx.fillStyle = RULE; ctx.fillRect(cx, y + 10, 1, h - 20) }
    ctx.font = ARCH(on ? 700 : 500, size); ctx.fillStyle = on ? '#fff' : INK2; ctx.textAlign = 'center'
    ctx.fillText(l, cx + ws[k] / 2, y + h / 2 + size * 0.36); ctx.textAlign = 'left'
    hit(cx, y, ws[k], h, f)
    cx += ws[k]
  })
  return x + tw
}

/** A small square button with an arrow in it. */
function arrowButton(x: number, y: number, s: number, dir: -1 | 1, on: boolean, f: () => void) {
  ctx.strokeStyle = on ? INK2 : RULE; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.roundRect(x, y, s, s, 6); ctx.stroke()
  ctx.strokeStyle = on ? INK : INK3; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.beginPath(); ctx.moveTo(x + s / 2 - dir * 4, y + s / 2 - 8); ctx.lineTo(x + s / 2 + dir * 4, y + s / 2); ctx.lineTo(x + s / 2 - dir * 4, y + s / 2 + 8); ctx.stroke()
  hit(x, y, s, s, f)
}

/** The left page's corner: where the panel's parts sit. The doors go under DETAIL (see magazine.ts). */
const LX = M + 20, LW = 560
const KEY = { x: LX, y: 262, w: LW, h: 24 }
export const DOOR_Y = [742, 782]
const PICK_Y = 860

let keyBox = { x: 0, y: -100, w: 0 }
function drawLeft() {
  if (!S.corner) return
  if (S.view === 'rank') { ctx.save(); ctx.globalAlpha = wordsIn(); drawPicked(LX, 200, LW - 60); ctx.restore(); return }
  const x = LX, w = LW
  const a = wordsIn()

  // the key: during the opening it lies across the top of the page, then shrinks into its place
  const mv = keyMove()
  const big = { x: 40, y: 40, w: PW - 80, h: 72 }
  const kx = big.x + (KEY.x - big.x) * mv, ky = big.y + (KEY.y - big.y) * mv, kw = big.w + (KEY.w - big.w) * mv, kh = big.h + (KEY.h - big.h) * mv
  const sw = kw / STEPS
  keyBox = { x: KEY.x, y: KEY.y, w: KEY.w }
  ctx.globalAlpha = clamp01(S.op / 0.25)
  ramp().forEach((c, j) => { ctx.fillStyle = css(c); ctx.fillRect(kx + j * sw, ky, sw + 0.6, kh) })
  ctx.globalAlpha = 1
  if (a <= 0) return

  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 12)
  ctx.font = ARCH(700, 40); ctx.fillStyle = INK
  let y = para(S.mode === 'year' ? 'How fast prices rose that year' : `How far prices have risen since ${S.base}`, x, 128, w, 46)
  ctx.font = ARCH(500, 18); ctx.fillStyle = INK2
  para(S.mode === 'year'
    ? 'Each municipality’s change in average sale price, against the middle municipality’s.'
    : `Each municipality’s average sale price against its ${S.base} level, compared with the middle municipality’s.`, x, y + 2, w, 24)
  ctx.restore()

  // the key's marks and words
  ctx.save(); ctx.globalAlpha = a
  y = KEY.y
  const s = series(), mid = s.mid[yi()], bw = w / 7, ksw = w / STEPS
  if (S.hoverClass >= 0) { const lo2 = Math.max(0, S.hoverClass - 2), hi2 = Math.min(STEPS, S.hoverClass + 3); ctx.strokeStyle = INK; ctx.lineWidth = 2; ctx.strokeRect(x + lo2 * ksw, y - 2, (hi2 - lo2) * ksw, KEY.h + 4) }
  ctx.fillStyle = INK3
  for (let k = 1; k < 7; k++) ctx.fillRect(x + k * bw - 0.5, y + KEY.h, 1, 7)
  ctx.font = ARCH(500, 15); ctx.fillStyle = INK2; ctx.textAlign = 'center'
  BREAKS[S.mode].forEach((b, k) => ctx.fillText(`${b > 0 ? '+' : b < 0 ? '−' : ''}${Math.abs(b)}`, x + (k + 1) * bw, y + KEY.h + 26))
  ctx.textAlign = 'left'; ctx.font = ARCH(600, 16); ctx.fillStyle = INK2
  ctx.fillText('← slower', x, y + KEY.h + 54); ctx.textAlign = 'right'; ctx.fillText('faster →', x + w, y + KEY.h + 54); ctx.textAlign = 'center'
  ctx.font = ARCH(500, 15); ctx.fillStyle = INK3
  ctx.fillText(S.mode === 'year' ? `points from the middle (${pct(mid)})` : `% from the middle (${pct(mid, 0)})`, x + w / 2, y + KEY.h + 54)
  ctx.textAlign = 'left'
  ctx.fillStyle = css(NONE); ctx.fillRect(x, y + KEY.h + 72, 15, 15); ctx.font = ARCH(500, 15); ctx.fillStyle = INK3; ctx.fillText('No figure: too few sales, or the municipality didn’t exist yet', x + 24, y + KEY.h + 85)

  // what to show: one year's change, or the change since a year (the year with arrows)
  y = 420
  ctx.fillStyle = RULE; ctx.fillRect(x, y - 30, w, 1)
  ctx.font = ARCH(700, 14); ctx.letterSpacing = '2px'; ctx.fillStyle = INK3; ctx.fillText('SHOW', x, y); ctx.letterSpacing = '0px'
  const ex = switcher(x, y + 14, [['Change that year', S.mode === 'year', () => setMode('year')], [`Cumulative since ${S.base}`, S.mode === 'since', () => setMode('since')]])
  arrowButton(ex + 10, y + 14, 48, -1, S.base > 1995, () => setBase(-1))
  arrowButton(ex + 62, y + 14, 48, 1, S.base < 2023, () => setBase(1))

  // how fine: each municipality's own figure, or its area's
  y = 540
  ctx.font = ARCH(700, 14); ctx.letterSpacing = '2px'; ctx.fillStyle = INK3; ctx.fillText('DETAIL', x, y); ctx.letterSpacing = '0px'
  switcher(x, y + 14, [['Aggregated', S.detail === 'agg', () => { S.detail = 'agg' }], ['Granular', S.detail === 'own', () => { S.detail = 'own' }]])
  ctx.font = NEWS(400, 19); ctx.fillStyle = INK2
  para(S.detail === 'agg' ? 'Each municipality takes the typical figure of those within 15 km, the nearest counting most. Small towns sell few homes, so their own figures jump.' : 'Each municipality’s own figure. Small towns sell few homes, so theirs jump from year to year.', x, y + 96, w, 26)

  drawPicked(x, PICK_Y, w)
  ctx.restore()
}

/** What the left panel follows: a municipality or a province, as one shape. */
interface Subject {
  name: string; sub: [string, (() => void) | null][]; few: boolean
  mode: 'year' | 'since'; base: number
  own: (number | null)[]; mid: (number | null)[]
  fill: (j: number, v: number) => string; ownSay: string; midSay: string
  /** for the chart's tooltip: what the middle line is, and the average price, for a municipality */
  midName: string; price?: (number | null)[]
}

/** Where the panel's chart was last drawn, to find the year under the pointer. */
let chartGeo: null | { x0: number; x1: number; top: number; bot: number; l0: number; xs: (j: number) => number; ys: (v: number) => number; sj: Subject } = null

/** A province's yearly rise (CBS index), or its rise since `base`, from the yearly figures. */
function provSeries(rise: (number | null)[], mode: 'year' | 'since', base: number) {
  if (mode === 'year') return rise
  const bi = D.years.indexOf(base)
  let f = 1, ok = true
  return D.years.map((_, j) => {
    if (j <= bi) return j === bi ? 0 : null
    if (rise[j] == null) ok = false
    f *= 1 + (rise[j] ?? 0) / 100
    return ok ? (f - 1) * 100 : null
  })
}

function subject(): Subject | null {
  const i = yi()
  if (S.prov) {
    const p = D.prov[S.prov]; if (!p) return null
    const rank = S.view === 'rank'
    const mode = rank ? 'since' : S.mode, base = rank ? 2013 : S.base
    const sr = p.sinceRank[i]
    return {
      name: p.name, few: false, mode, base,
      sub: [[`Province${sr != null ? `  ·  ${ord(sr)} of 12 for the rise since 2013, in ${D.years[i]}` : ''}`, null]],
      own: provSeries(p.rise, mode, base), mid: provSeries(D.nl, mode, base),
      fill: () => PROV_COL[S.prov] ?? INK2,
      ownSay: mode === 'year' ? 'Bars: the province’s price index, change each year.   Black ticks: the whole country.' : `Line: the province’s price index since ${base}.   Dashed: the whole country.`,
      midSay: 'the whole country', midName: 'Whole country',
    }
  }
  const k = S.pinned
  if (k < 0 || S.view !== 'map') return null
  const m = D.m[k], pv = D.prov[m.prov]?.name ?? '', s = series()
  return {
    name: m.name, few: m.few, mode: S.mode, base: S.base,
    sub: [[pv, () => pickProv(m.prov)], [`  ·  average price in ${D.years[i]}: ${euro(m.price[i])}`, null]],
    own: s.own[k], mid: s.mid,
    fill: (j, v) => { const r = rel(v, s.mid[j]); return r == null ? css(NONE) : css(ramp()[stepOf(r)]) },
    ownSay: S.mode === 'year' ? 'Bars: its own change each year, in the map’s colours.   Black ticks: the middle municipality.' : `Black: its own rise since ${S.base}.   Dashed: the middle municipality’s.`,
    midSay: 'the middle municipality', midName: 'Middle municipality', price: m.price,
  }
}
function pickProv(id: string) { S.prov = S.prov === id ? '' : id; S.pinned = -1; changed = true }
function unpick() { S.prov = ''; S.pinned = -1; changed = true }

/** The municipality or province clicked on: its name, and its prices over the years. */
function drawPicked(x: number, y: number, w: number) {
  chartGeo = null
  ctx.fillStyle = RULE; ctx.fillRect(x, y - 34, w, 1)
  const sj = subject()
  if (!sj) {
    ctx.font = NEWS(400, 19); ctx.fillStyle = INK3
    para(S.view === 'map' ? 'Click a municipality on the map, or a province’s name, to follow its prices through the years.' : 'Click a province’s line to follow its prices through the years.', x, y + 4, w, 26)
    return
  }
  const i = yi()
  // the name, in the title's letters, as large as fits
  const name = sj.name.toUpperCase()
  ctx.letterSpacing = '4px'; ctx.font = ARCH(700, 100)
  const size = Math.min(52, (100 * (w - 50)) / ctx.measureText(name).width)
  ctx.font = ARCH(700, size); ctx.fillStyle = S.prov ? PROV_COL[S.prov] ?? INK : INK; ctx.fillText(name, x, y + size * 0.72); ctx.letterSpacing = '0px'
  // close
  const cx = x + w - 18, cy = y + size * 0.36
  ctx.strokeStyle = INK2; ctx.lineWidth = 2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(cx - 8, cy - 8); ctx.lineTo(cx + 8, cy + 8); ctx.moveTo(cx + 8, cy - 8); ctx.lineTo(cx - 8, cy + 8); ctx.stroke()
  hit(cx - 20, cy - 20, 40, 40, unpick)
  y += size * 0.72 + 34
  // under it: the province (a link to it, for a municipality), and the year's price
  ctx.font = ARCH(500, 17)
  let tx = x
  for (const [t, f] of sj.sub) {
    const tw = ctx.measureText(t).width
    ctx.fillStyle = f ? INK : INK2; ctx.fillText(t, tx, y)
    if (f) { ctx.fillRect(tx, y + 4, tw, 1.2); hit(tx - 4, y - 20, tw + 8, 30, f) }
    tx += tw
  }
  if (sj.few) { ctx.font = NEWS(400, 19); ctx.fillStyle = INK3; ctx.fillText('Too few homes sold here for yearly figures.', x, y + 40); return }

  const own = sj.own, mid = sj.mid
  const l0 = sj.mode === 'year' ? 1 : D.years.indexOf(sj.base) + 1
  const top = y + 44, h = 300, bot = top + h
  const xs = (j: number) => x + 46 + ((j - l0 + 0.5) / (Y1 - l0 + 1)) * (w - 46)
  const vals = [...own.slice(l0), ...mid.slice(l0)].filter((v) => v != null) as number[]
  const nice = (v: number) => { const st = v <= 12 ? 3 : v <= 30 ? 5 : v <= 60 ? 10 : v <= 150 ? 25 : 50; return { top: Math.ceil(v / st) * st, step: st } }
  const hiR = Math.max(1, ...vals), loV = Math.min(0, ...vals)
  const hiV = nice(Math.max(hiR, -loV))
  hiV.top = Math.ceil(hiR / hiV.step) * hiV.step
  const loN = -Math.ceil(-loV / hiV.step) * hiV.step
  const span = hiV.top - loN || 1
  const ys = (v: number) => bot - ((v - loN) / span) * h
  chartGeo = { x0: x + 46, x1: x + w, top, bot, l0, xs, ys, sj }
  const hy = S.chartYear
  // the grid
  ctx.font = ARCH(500, 13); ctx.textAlign = 'right'
  for (let v = loN; v <= hiV.top + 1e-9; v += hiV.step) {
    ctx.fillStyle = v === 0 ? INK3 : FAINT; ctx.fillRect(x + 46, ys(v) - 0.5, w - 46, v === 0 ? 1.2 : 1)
    ctx.fillStyle = INK3; ctx.fillText(`${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v)}%`, x + 38, ys(v) + 4)
  }
  ctx.textAlign = 'left'
  if (sj.mode === 'year') {
    // a bar for each year, in the colour the map gives it that year; the middle municipality as a tick
    const bw = Math.max(3, (w - 46) / (Y1 - l0 + 1) - 4)
    for (let j = l0; j <= Y1; j++) {
      const v = own[j]; const bx = xs(j) - bw / 2
      hit(bx - 2, top, bw + 4, h, () => setYear(j))
      if (v == null) continue
      ctx.fillStyle = sj.fill(j, v)
      ctx.fillRect(bx, Math.min(ys(0), ys(v)), bw, Math.abs(ys(v) - ys(0)))
      if (j === i || j === hy) { ctx.strokeStyle = j === i ? INK : INK2; ctx.lineWidth = j === i ? 2 : 1.4; ctx.strokeRect(bx - 1, Math.min(ys(0), ys(v)) - 1, bw + 2, Math.abs(ys(v) - ys(0)) + 2) }
      if (mid[j] != null) { ctx.fillStyle = INK; ctx.fillRect(bx - 1, ys(mid[j]!) - 1, bw + 2, 2) }
    }
  } else {
    // the rise since the base year, and the middle municipality's, dashed
    const line = (v: (number | null)[], col: string, wd: number, dash: number[]) => {
      ctx.beginPath(); let on = false
      ctx.moveTo(xs(l0 - 1), ys(0)); on = true
      for (let j = l0; j <= Y1; j++) { if (v[j] == null) { on = false; continue } on ? ctx.lineTo(xs(j), ys(v[j]!)) : ctx.moveTo(xs(j), ys(v[j]!)); on = true }
      ctx.strokeStyle = col; ctx.lineWidth = wd; ctx.setLineDash(dash); ctx.lineJoin = 'round'; ctx.stroke(); ctx.setLineDash([])
    }
    line(mid, INK3, 1.6, [5, 5])
    line(own, S.prov ? PROV_COL[S.prov] ?? INK : INK, 3, [])
    for (let j = l0; j <= Y1; j++) hit(xs(j) - 8, top, 16, h, () => setYear(j))
    // the year under the pointer: a guide, and its two points
    if (hy >= l0 && hy !== i) {
      ctx.fillStyle = RULE; ctx.fillRect(xs(hy) - 0.5, top, 1, h)
      for (const [v, col] of [[mid[hy], INK3], [own[hy], S.prov ? PROV_COL[S.prov] ?? INK : INK]] as [number | null, string][]) {
        if (v == null) continue
        ctx.fillStyle = '#fff'; ctx.strokeStyle = col; ctx.lineWidth = 2
        ctx.beginPath(); ctx.arc(xs(hy), ys(v), 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      }
    }
    if (own[i] != null && i >= l0) {
      ctx.fillStyle = sj.fill(i, own[i]!); ctx.strokeStyle = INK; ctx.lineWidth = 2
      ctx.beginPath(); ctx.arc(xs(i), ys(own[i]!), 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    }
  }
  // the year's figure, by its mark
  if (own[i] != null && i >= l0) {
    ctx.font = ARCH(700, 17); ctx.fillStyle = INK
    const tx = xs(i), tv = pct(own[i], sj.mode === 'year' ? 1 : 0)
    const tw = ctx.measureText(tv).width
    ctx.textAlign = tx + tw / 2 > x + w ? 'right' : tx - tw / 2 < x + 46 ? 'left' : 'center'
    ctx.fillText(tv, tx, Math.min(ys(own[i]!), ys(0)) - 14); ctx.textAlign = 'left'
  }
  // the years along the bottom
  ctx.font = ARCH(500, 13); ctx.fillStyle = INK3; ctx.textAlign = 'center'
  for (let j = l0; j <= Y1; j++) if (j === l0 || j === Y1 || (D.years[j] % 5 === 0 && j - l0 > 2 && Y1 - j > 2)) ctx.fillText(String(D.years[j]), xs(j), bot + 24)
  ctx.textAlign = 'left'
  // what is what
  ctx.font = ARCH(500, 14); ctx.fillStyle = INK2
  para(sj.ownSay, x, bot + 54, w, 20)
}

/** The tooltip for the year under the pointer in the panel's chart. */
function chartTip() {
  const g = chartGeo, j = S.chartYear
  if (!g || j < g.l0) return
  const { sj } = g, yr = D.years[j]
  const dp = sj.mode === 'year' ? 1 : 0
  const rows: [string, string][] = sj.mode === 'year'
    ? [[`Change in ${yr}`, pct(sj.own[j], dp)], [sj.midName, pct(sj.mid[j], dp)]]
    : [[`Since ${sj.base}`, pct(sj.own[j], dp)], [sj.midName, pct(sj.mid[j], dp)]]
  if (sj.own[j] != null && sj.mid[j] != null) {
    const d = sj.own[j]! - sj.mid[j]!
    rows.push(['Difference', `${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(d).toFixed(dp)} points`])
  }
  if (sj.price) rows.push([`Average price, ${yr}`, euro(sj.price[j])])
  tip(S.mouse[0], S.mouse[1], `${sj.name}, ${yr}`, rows)
}

function drawZoomButtons() {
  if (S.view !== 'map') return
  const x = 2380, y0 = 1270
  const b = (y: number, label: string, f: () => void) => {
    ctx.fillStyle = '#fff'; ctx.strokeStyle = RULE; ctx.lineWidth = 1
    ctx.beginPath(); ctx.roundRect(x, y, 40, 40, 4); ctx.fill(); ctx.stroke()
    ctx.font = ARCH(500, label === 'Reset' ? 11 : 22); ctx.fillStyle = INK2; ctx.textAlign = 'center'; ctx.fillText(label, x + 20, y + (label === 'Reset' ? 25 : 28)); ctx.textAlign = 'left'
    hit(x, y, 40, 40, f)
  }
  b(y0, '+', () => zoomBy(1.5)); b(y0 + 44, '−', () => zoomBy(1 / 1.5)); b(y0 + 88, 'Reset', resetView)
}

const MOMENTS = [
  { from: 1996, to: 2018, head: 'Amsterdam first', body: 'From 2015 to 2017 Amsterdam’s average price rose faster than in more than 85% of municipalities, by up to 18% a year.' },
  { from: 2019, to: 2022, head: 'Then the north and east', body: 'From 2019 Amsterdam rose more slowly than most of the country. The fastest provinces were Flevoland in 2020 and 2022, and Groningen in 2021.' },
  { from: 2023, to: 2025, head: 'A fall, and again', body: 'In 2023 prices fell in seven in ten municipalities, most around Amsterdam. In 2025 Groningen rose fastest, and Amsterdam less than nearly nine in ten municipalities.' },
]
const SLIDER = { x: COLX + 56, y: 742, w: COLW - 56 }

function drawColumn() {
  const x = COLX
  ctx.save(); ctx.globalAlpha = clamp01((S.op - 0.1) / 0.6)
  // chapter two Demand, as the chapter's other spreads set it: the word in the cover's red Playfair
  ctx.font = `600 22px "Antonio"`; ctx.fillStyle = INK; ctx.fillText('chapter two', x, 92)
  const cw = ctx.measureText('chapter two ').width
  ctx.font = `700 22px "Playfair Display"`; ctx.fillStyle = DEMAND_RED; ctx.fillText('Demand', x + cw + 4, 92)
  title('THE', 'WAVE', x, 130)
  ctx.font = NEWS(400, 23); ctx.fillStyle = INK
  para('House prices rose first around Amsterdam. Then the rise rolled outward, and the cheaper north and east went up fastest.', x, 412, COLW, 31)

  const i = yi()
  ctx.fillStyle = RULE; ctx.fillRect(x, 548, COLW, 1)
  ctx.font = NARROW(700, 84); ctx.fillStyle = INK; ctx.fillText(String(D.years[i]), x - 3, 650)
  const nl = D.nl[i]
  ctx.font = NEWS(400, 19); ctx.fillStyle = INK2
  if (nl != null) ctx.fillText(`Across the country, prices ${nl >= 0 ? 'rose' : 'fell'} ${Math.abs(nl).toFixed(1)}%.`, x, 690)

  // play and the years
  const sy = SLIDER.y
  ctx.strokeStyle = INK; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x + 19, sy, 19, 0, Math.PI * 2); ctx.stroke()
  ctx.fillStyle = INK
  if (S.playing) { ctx.fillRect(x + 12, sy - 8, 4, 16); ctx.fillRect(x + 22, sy - 8, 4, 16) } else { ctx.beginPath(); ctx.moveTo(x + 14, sy - 9); ctx.lineTo(x + 28, sy); ctx.lineTo(x + 14, sy + 9); ctx.fill() }
  hit(x, sy - 22, 42, 44, togglePlay)
  const l0 = S.view === 'rank' ? D.years.indexOf(R0) : lo()
  const sx = (t: number) => SLIDER.x + ((t - l0) / (Y1 - l0)) * SLIDER.w
  ctx.fillStyle = RULE; ctx.fillRect(SLIDER.x, sy - 0.5, SLIDER.w, 1)
  for (let k = l0; k <= Y1; k++) { ctx.fillStyle = k <= S.t + 0.01 ? INK2 : RULE; const big = D.years[k] % 5 === 0; ctx.fillRect(sx(k) - 0.5, sy - (big ? 7 : 4), 1, big ? 14 : 8) }
  ctx.fillStyle = INK; ctx.fillRect(SLIDER.x, sy - 1, sx(Math.max(l0, S.t)) - SLIDER.x, 2)
  ctx.beginPath(); ctx.arc(sx(Math.max(l0, S.t)), sy, 7, 0, Math.PI * 2); ctx.fill()
  ctx.font = ARCH(500, 13); ctx.fillStyle = INK3
  ctx.fillText(String(D.years[l0]), SLIDER.x, sy + 32); ctx.textAlign = 'right'; ctx.fillText(String(D.years[Y1]), SLIDER.x + SLIDER.w, sy + 32); ctx.textAlign = 'left'

  switcher(x, 800, [['Map', S.view === 'map', () => setView('map')], ['Rankings', S.view === 'rank', () => setView('rank')]], 44, 18)

  let y = 920
  ctx.fillStyle = RULE; ctx.fillRect(x, y - 36, COLW, 1)
  const yr = D.years[i]
  for (const mo of MOMENTS) {
    const on = yr >= mo.from && yr <= mo.to
    ctx.font = ARCH(700, 18); ctx.fillStyle = on ? INK : INK3; ctx.fillText(mo.head, x, y)
    ctx.font = ARCH(500, 13); ctx.fillStyle = on ? CH3_GOLD : INK3; ctx.textAlign = 'right'; ctx.fillText(mo.from === 1996 ? 'to 2018' : `${mo.from}–${mo.to}`, x + COLW, y); ctx.textAlign = 'left'
    y += 28
    if (on) { ctx.font = NEWS(400, 18); ctx.fillStyle = INK2; y = para(mo.body, x, y, COLW, 25) + 6 }
    y += 12
  }
  ctx.font = ARCH(400, 12); ctx.fillStyle = INK3
  para('Sources: CBS. Map, notes and text: average sale prices of existing homes by municipality (83625); a province’s figure is its middle municipality’s. Rankings and province charts: price index of existing homes (85792). Average prices move with the mix of homes sold.', x, 1340, COLW, 16)
  ctx.restore()
}

/** "THE WAVE" in two lines of wide-spaced bold capitals, the provinces' letters, filling the column. */
/**
 * Lays a word out glyph by glyph at 200px: each letter moves left until its ink comes within `gap`
 * (in ems) of the last one's, row by row, so diagonals like W A V nearly meet. With `slantLast`
 * the last letter leans to follow the one before it's right-hand stroke (WAVE's E along the V).
 */
interface Laid { ch: string; x: number; k: number }
const titleCache = new Map<string, { glyphs: Laid[]; width: number; left: number }>()
function layWord(word: string, gap: number, slantLast: boolean) {
  const key = `${word}|${gap}|${slantLast}`
  const had = titleCache.get(key); if (had) return had
  const Z = 200, W = Z * 2, H = Z * 1.2, BASE = Z, O = Z * 0.5
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d', { willReadFrequently: true })!
  const ink = (ch: string, k: number) => {
    g.clearRect(0, 0, W, H); g.save(); g.font = ARCH(700, Z); g.fillStyle = '#000'
    g.translate(O, BASE); g.transform(1, 0, -k, 1, 0, 0); g.fillText(ch, 0, 0); g.restore()
    const d = g.getImageData(0, 0, W, H).data
    const left: number[] = [], right: number[] = []
    for (let y = 0; y < H; y++) {
      let l = -1, r = -1
      for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 96) { if (l < 0) l = x; r = x }
      left.push(l < 0 ? NaN : l - O); right.push(r < 0 ? NaN : r - O)
    }
    return { left, right }
  }
  const prof = [...word].map((ch) => ink(ch, 0))
  let k = 0
  if (slantLast && word.length > 1) {
    // the slope of the second-last letter's right-hand stroke, between a fifth and four fifths up
    const r = prof[word.length - 2].right, cap = Z * 0.72
    const y0 = Math.round(BASE - cap * 0.8), y1 = Math.round(BASE - cap * 0.2)
    k = (r[y0] - r[y1]) / (y1 - y0)
    prof[word.length - 1] = ink(word[word.length - 1], k)
  }
  const glyphs: Laid[] = [{ ch: word[0], x: 0, k: 0 }]
  for (let n = 1; n < word.length; n++) {
    let x = -Infinity
    for (let y = 0; y < H; y++) {
      const a = prof[n - 1].right[y], b = prof[n].left[y]
      if (!isNaN(a) && !isNaN(b)) x = Math.max(x, glyphs[n - 1].x + a - b + gap * Z)
    }
    if (!isFinite(x)) x = glyphs[n - 1].x + Z * 0.6
    glyphs.push({ ch: word[n], x, k: n === word.length - 1 ? k : 0 })
  }
  const left = Math.min(...prof[0].left.filter((v) => !isNaN(v)))
  const last = prof[word.length - 1].right.filter((v) => !isNaN(v))
  const out = { glyphs, width: glyphs[glyphs.length - 1].x + Math.max(...last) - left, left }
  titleCache.set(key, out)
  return out
}

/** "THE WAVE" in two lines of bold capitals, the provinces' letters: THE set tight, WAVE tighter still. */
function title(a: string, b: string, x: number, y: number) {
  const top = layWord(a, 0.07, false), bottom = layWord(b, 0.025, true)
  // as wide as the column, unless that runs the second line into the deck under it
  const scale = Math.min(COLW / Math.max(top.width, bottom.width), 145 / 200)
  const size = 200 * scale, cap = size * 0.72
  ctx.font = ARCH(700, size); ctx.fillStyle = INK
  const line = (w: { glyphs: Laid[]; left: number }, base: number) => {
    for (const g of w.glyphs) {
      ctx.save(); ctx.translate(x + (g.x - w.left) * scale, base); ctx.transform(1, 0, -g.k, 1, 0, 0)
      ctx.fillText(g.ch, 0, 0); ctx.restore()
    }
  }
  line(top, y + cap)
  line(bottom, y + cap * 2 + size * 0.2)
}

// --- time: playing, gliding, the opening ---------------------------------------------------------

const HOLD = 1.5 // seconds on each year while playing
const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
let now = 0, lastStep = -1, lastSince = Infinity, stepChanged = false

/** Advances the spread to `time`; `since` is how long its left page has been in view. Once a frame. */
function step(time: number, since: number) {
  if (time === lastStep) return stepChanged
  const dt = lastStep < 0 ? 0 : Math.min(0.05, time - lastStep)
  lastStep = time; now = time
  let ch = changed; changed = false
  if (!D) return (stepChanged = ch)
  // the opening, each time the spread comes into view: the colours come up, then the years play
  if (since < lastSince) {
    S.playing = false; S.auto = still
    S.t = S.target = still ? Y1 : D.years.indexOf(2013)
    ch = true
  }
  lastSince = since
  const op = still ? 99 : Math.max(0, since)
  if (S.op !== op && (S.op < OPENING + 0.2 || op < OPENING + 0.2)) { S.op = op; ch = true }
  if (!S.auto && since > OPENING) { S.auto = true; S.playing = S.view === 'map' || S.view === 'rank'; S.nextStep = time }
  if (S.playing && time >= S.nextStep) {
    if (S.target >= Y1) { S.playing = false; ch = true }
    else { S.target = Math.round(S.target) + 1; S.nextStep = time + HOLD; ch = true }
  }
  const glide = (a: number, b: number, k: number) => a + (b - a) * (1 - Math.exp(-dt * k))
  if (S.t !== S.target) { S.t = glide(S.t, S.target, 7); if (Math.abs(S.target - S.t) < 0.002) S.t = S.target; ch = true }
  if (S.zoom !== S.zt || S.px !== S.pxT || S.py !== S.pyT) {
    S.zoom = glide(S.zoom, S.zt, 12); S.px = glide(S.px, S.pxT, 12); S.py = glide(S.py, S.pyT, 12)
    if (Math.abs(S.zoom - S.zt) < 1e-3 && Math.abs(S.px - S.pxT) < 0.1 && Math.abs(S.py - S.pyT) < 0.1) { S.zoom = S.zt; S.px = S.pxT; S.py = S.pyT }
    ch = true
  }
  if (stepNote(dt)) ch = true
  return (stepChanged = ch)
}

/** Draws the whole spread, clipped to one page: side 0 the left, 1 the right. */
function drawSpread(c: CanvasRenderingContext2D, side: 0 | 1) {
  ctx = c
  ctx.save()
  ctx.beginPath(); ctx.rect(0, 0, PW, SH); ctx.clip()
  ctx.translate(-side * PW, 0)
  VX0 = side * PW; VX1 = VX0 + PW
  hits.length = 0
  chartGeo = null
  ctx.fillStyle = '#fff'; ctx.fillRect(VX0, 0, PW, SH)
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'
  if (S.view === 'map') { drawMap(now); drawProvinces(); drawCities(); drawZoomButtons() } else drawRanks(now)
  drawNote()
  drawLeft()
  drawColumn()
  munTip()
  chartTip()
  ctx.restore()
}

// --- what the controls do -------------------------------------------------------------------------

function setYear(t: number) { S.playing = false; S.target = S.t = Math.max(S.view === 'rank' ? D.years.indexOf(R0) : lo(), Math.min(Y1, t)); changed = true }
function setView(v: 'map' | 'rank') { S.view = v; S.hover = -1; S.hoverProv = ''; setYear(v === 'rank' ? Math.max(D.years.indexOf(R0), S.target) : S.target) }
function setMode(m: 'year' | 'since') { S.mode = m; setYear(S.target) }
function setBase(d: number) { S.base = Math.max(1995, Math.min(2023, S.base + d)); S.mode = 'since'; setYear(Math.max(S.target, lo())) }
function togglePlay() {
  changed = true
  if (S.playing) { S.playing = false; return }
  const l0 = S.view === 'rank' ? D.years.indexOf(R0) : S.mode === 'since' ? lo() : D.years.indexOf(2013)
  if (S.target >= Y1) S.t = S.target = l0
  S.playing = true; S.nextStep = now + 0.3
}
function zoomBy(f: number, cx = MAPBOX.x + MAPBOX.w / 2, cy = MAPBOX.y + MAPBOX.h / 2) {
  const z = Math.max(1, Math.min(8, S.zt * f))
  S.pxT = cx - ((cx - S.pxT) * z) / S.zt; S.pyT = cy - ((cy - S.pyT) * z) / S.zt; S.zt = z
  if (z === 1) { S.pxT = 0; S.pyT = 0 }
  changed = true
}
function resetView() { S.zt = 1; S.pxT = 0; S.pyT = 0; changed = true }

// --- the pointer, in spread units -----------------------------------------------------------------

const probe = document.createElement('canvas').getContext('2d')!
const inMap = (x: number, y: number) => S.view === 'map' && x > MAPCLIP.x && x < MAPCLIP.x + MAPCLIP.w && y > 0 && y < SH
function pick(x: number, y: number) {
  const mx = (x - S.px) / S.zoom, my = (y - S.py) / S.zoom
  for (let i = 0; i < paths.length; i++) if (probe.isPointInPath(paths[i], mx, my)) return i
  return -1
}
/** The ranking dot under the pointer, if any. */
function nearestDot(x: number, y: number) {
  let best: { id: string; i: number } | null = null, bd = 14
  for (const d of rankDots) { const e = Math.hypot(d.x - x, d.y - y); if (e < bd) { bd = e; best = d } }
  return best
}
function nearestProv(x: number, y: number) {
  let best = '', bd = 16
  for (const l of rankLines) { if (x < l.pts[0][0] - 20 || x > l.pts[l.pts.length - 1][0] + 20) continue; const d = Math.abs(lineY(l.pts, x, 20) - y); if (d < bd) { bd = d; best = l.id } }
  return best
}
function keyClass(x: number, y: number) {
  const { x: kx, y: ky, w } = keyBox
  if (S.view !== 'map' || !S.corner || y < ky - 6 || y > ky + KEY.h + 6 || x < kx || x > kx + w) return -1
  return Math.min(STEPS - 1, Math.floor((x - kx) / (w / STEPS)))
}
const onHit = (x: number, y: number) => hits.find((h) => x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h)
const onSlider = (x: number, y: number) => Math.abs(y - SLIDER.y) < 22 && x > SLIDER.x - 12 && x < SLIDER.x + SLIDER.w + 12
function setFromSlider(x: number) { const l0 = S.view === 'rank' ? D.years.indexOf(R0) : lo(); setYear(Math.round(l0 + Math.max(0, Math.min(1, (x - SLIDER.x) / SLIDER.w)) * (Y1 - l0))) }

const input = {
  cursor: 'default',
  move(x: number, y: number) {
    if (!D) return
    S.mouse = [x, y]
    const h = onHit(x, y)
    const dot = S.view === 'rank' ? nearestDot(x, y) : null
    const hl = !h && inMap(x, y) ? provLabelAt(x, y) : ''
    if (hl !== hoverLabel) { hoverLabel = hl; changed = true }
    const hc = keyClass(x, y), hv = !h && !hl && inMap(x, y) ? pick(x, y) : -1, hp = dot ? dot.id : S.view === 'rank' ? nearestProv(x, y) : ''
    const hy = dot ? dot.i : -1
    if (hc !== S.hoverClass || hv !== S.hover || hp !== S.hoverProv || hy !== S.hoverYear || hv >= 0 || hp) changed = true
    S.hoverClass = hc; S.hover = hv; S.hoverProv = hp; S.hoverYear = hy
    // the panel's chart: the year whose bar or point is nearest the pointer
    const g = chartGeo
    let cy = -1
    if (g && x >= g.x0 - 6 && x <= g.x1 + 6 && y >= g.top - 12 && y <= g.bot + 12) {
      const step = g.xs(g.l0 + 1) - g.xs(g.l0)
      cy = Math.max(g.l0, Math.min(Y1, g.l0 + Math.round((x - g.xs(g.l0)) / step)))
    }
    if (cy !== S.chartYear) { S.chartYear = cy; changed = true }
    if (cy >= 0) { input.cursor = 'pointer'; return }
    input.cursor = h || hl || onSlider(x, y) || hv >= 0 || hp ? 'pointer' : inMap(x, y) ? 'grab' : 'default'
  },
  leave() { if (S.hover >= 0 || S.hoverProv || S.hoverClass >= 0 || S.chartYear >= 0) changed = true; S.hover = -1; S.hoverProv = ''; S.hoverClass = -1; S.hoverYear = -1; S.chartYear = -1 },
  /** A press: the slider and the map take drags; buttons wait for the click. */
  grab(x: number, y: number) {
    if (!D || onHit(x, y)) return false
    S.moved = false
    if (onSlider(x, y)) { S.drag = { kind: 'slider', x, y, px: 0, py: 0, moved: false }; setFromSlider(x); return true }
    if (inMap(x, y)) { S.drag = { kind: 'pan', x, y, px: S.pxT, py: S.pyT, moved: false }; return true }
    return false
  },
  drag(x: number, y: number) {
    const d = S.drag; if (!d) return
    if (d.kind === 'slider') { setFromSlider(x); return }
    const dx = x - d.x, dy = y - d.y
    if (Math.abs(dx) + Math.abs(dy) > 4) d.moved = S.moved = true
    if (d.moved && S.zt > 1) { S.px = S.pxT = d.px + dx; S.py = S.pyT = d.py + dy; changed = true }
  },
  release() { S.drag = null },
  click(x: number, y: number) {
    if (!D) return
    const h = onHit(x, y)
    if (h) { h.on(); changed = true; return }
    if (S.moved) { S.moved = false; return }
    if (S.view === 'rank' && S.hoverProv) { pickProv(S.hoverProv); if (S.hoverYear >= 0) setYear(S.hoverYear); return }
    if (S.view === 'rank' && x > RB.x - 30 && x < RB.x + RB.w + 30 && y > RB.y - 40 && y < RB.y + RB.h + 80) { const i0 = D.years.indexOf(R0); setYear(Math.round(i0 + Math.max(0, Math.min(1, (x - RB.x) / RB.w)) * (Y1 - i0))); return }
    const hl = inMap(x, y) ? provLabelAt(x, y) : ''
    if (hl) { pickProv(hl); return }
    if (inMap(x, y)) { const k = pick(x, y); S.pinned = k === S.pinned || k < 0 ? -1 : k; S.prov = ''; changed = true }
  },
  wheel(x: number, y: number, e: { zoom?: number; pan?: [number, number] }) {
    if (!D || !inMap(x, y)) return false
    if (e.zoom) zoomBy(e.zoom, x, y)
    else if (e.pan && S.zt > 1) { S.pxT -= e.pan[0]; S.pyT -= e.pan[1]; changed = true }
    else return false
    return true
  },
}

// --- loading, and the page element ----------------------------------------------------------------

let loading: Promise<void> | null = null
const halves: El[] = []
function load() {
  loading ??= fetch(import.meta.env.BASE_URL + 'data/wave-map.json')
    .then((r) => r.json())
    .then(async (d: Data) => {
      D = d; Y1 = D.years.length - 1; build()
      S.t = S.target = D.years.indexOf(2013)
      await Promise.all([ARCH(500, 20), ARCH(700, 20), ARCH(600, 20), NARROW(700, 40), NEWS(400, 20), NEWS(400, 20, true), CAPS(40), `600 22px "Antonio"`, `italic 400 25px "IM Fell English"`].map((f) => document.fonts.load(f)))
      ready = true
      changed = true
      for (const h of halves) h.invalidate()
    })
}
/** The map, its figures and its faces are all in: only then may the opening play. */
let ready = false
/** when (ambient time) the spread first had everything it needs */
let readyAt = -1

if (typeof window !== 'undefined') window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && (S.pinned >= 0 || S.prov)) unpick() })

/** How far the opening has brought the words in (0 to 1): the doors come with them. */
export const waveWords = () => wordsIn()

/** Which view the spread shows: the map or the rankings. */
export const waveView = () => S.view

/** Hides the map's key and controls (while a door's view is open in that corner). */
export function showCorner(on: boolean) { S.corner = on; changed = true }

/** One page of the spread: draws its half and passes the pointer on in spread units. */
export class WaveHalf extends El {
  constructor(private side: 0 | 1, clock: { at(time: number): number }) {
    super({ x: 0, y: 0, w: PW, h: SH })
    this.bleed = 0
    halves.push(this)
    load()
    // the opening runs from whichever came last: the spread coming into view, or its data and
    // faces arriving. Until then the page stays blank, never grey and half-made
    this.ambient = (time) => {
      if (!ready) return false
      if (readyAt < 0) readyAt = time
      return step(time, Math.min(clock.at(time), time - readyAt))
    }
    const off = side * PW
    this.interaction = {
      get cursor() { return input.cursor },
      hover: (on) => { if (!on) input.leave() },
      move: (x, y) => input.move(x + off, y),
      click: () => input.click(S.mouse[0], S.mouse[1]),
      grab: (x, y) => input.grab(x + off, y),
      drag: (x, y) => input.drag(x + off, y),
      release: () => input.release(),
      wheel: (x, y, e) => input.wheel(x + off, y, e),
    }
  }
  protected draw(c: CanvasRenderingContext2D) {
    if (!D || !ready) return
    drawSpread(c, this.side)
  }
}

if (import.meta.env.DEV) (window as unknown as { __wave2: unknown }).__wave2 = { S, setPalette, setYear, setView, setMode, pin: (id: string) => { S.pinned = D.m.findIndex((m) => m.id === id); changed = true }, pickProv }
