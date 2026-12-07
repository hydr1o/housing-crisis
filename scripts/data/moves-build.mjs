// Builds public/moves/moves-2025.json (the moves network) from the snapshots in data/raw.
// Port of the group's original scripts/moves/prep.cjs: same centroids, reception-centre rule,
// Louvain regions, tie-strength links and force layout, but reading only committed snapshots and
// writing relative paths. Adds a stability check of the Louvain regions over seeds and
// resolutions, which the blueprint's limitations section reports.
import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force'
import Graph from 'graphology'
import louvain from 'graphology-communities-louvain'
import fs from 'node:fs'
import path from 'node:path'
import { ROOT, rawInfo, readRaw } from './lib.mjs'

const RECEPTION_SHARE = 0.2 // net outflow above 20% of residents in one year: an asylum reception centre
const TOP_TIES = 6 // each municipality keeps its strongest partners for the layout
const SEED = 7

const lcg = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647
const names = Object.fromEntries(readRaw('cbs-81734NED-regions-moves').map((x) => [x.Key.trim(), x.Title]))
const kf = Object.fromEntries(readRaw('cbs-86165NED-key-figures-gm').map((r) => [r.WijkenEnBuurten, r]))
const price = Object.fromEntries(
  readRaw('cbs-83625NED-price-region')
    .filter((r) => r.Perioden === '2025JJ00' && r.GemiddeldeVerkoopprijs_1)
    .map((r) => [r.RegioS, r.GemiddeldeVerkoopprijs_1]),
)
const geo = readRaw('geo-cartomap-gemeente-2025')

// area-weighted centroid of each municipality's outer rings, in lon/lat
function centroid(g) {
  let A = 0
  let X = 0
  let Y = 0
  for (const p of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
    const r = p[0]
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const f = r[j][0] * r[i][1] - r[i][0] * r[j][1]
      A += f
      X += (r[j][0] + r[i][0]) * f
      Y += (r[j][1] + r[i][1]) * f
    }
  }
  return [X / (3 * A), Y / (3 * A)]
}
const cos = Math.cos((52.2 * Math.PI) / 180)
const nodes = geo.features.map((f) => {
  const c = f.properties.statcode
  const [lon, lat] = centroid(f.geometry)
  const n = names[c] ? names[c].replace(/ \(gemeente\)$/, '').replace(/ \([A-Z][A-Za-z]*\.?\)$/, '') : f.properties.statnaam
  return { c, n, pop: kf[c].AantalInwoners_5, homes: kf[c].Woningvoorraad_35, price: price[c] ?? null, mx: lon * cos, my: -lat }
})
const idx = Object.fromEntries(nodes.map((n, i) => [n.c, i]))
const E = readRaw('cbs-81734NED-moves-2025')
  .filter((e) => e[2] > 0 && idx[e[0]] != null && idx[e[1]] != null)
  .map(([a, b, n]) => [idx[a], idx[b], n])
for (const n of nodes) n.out = n.in = 0
for (const [a, b, n] of E) (nodes[a].out += n), (nodes[b].in += n)
for (const n of nodes) (n.net = n.in - n.out), (n.flag = n.net / n.pop < -RECEPTION_SHARE ? 'reception' : null)

// normalise map coordinates to a [-1, 1] box
function fit(kx, ky) {
  const xs = nodes.map((n) => n[kx])
  const ys = nodes.map((n) => n[ky])
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const s = 2 / Math.max(x1 - x0, y1 - y0)
  for (const n of nodes) {
    n[kx] = +((n[kx] - (x0 + x1) / 2) * s).toFixed(4)
    n[ky] = +((n[ky] - (y0 + y1) / 2) * s).toFixed(4)
  }
  return { mx: (x0 + x1) / 2, my: (y0 + y1) / 2, s, cos }
}
const mapFit = fit('mx', 'my')

// undirected weights without reception centres, for the regions and the layout
const W = {}
for (const [a, b, n] of E) {
  if (nodes[a].flag || nodes[b].flag) continue
  const k = a < b ? `${a}-${b}` : `${b}-${a}`
  W[k] = (W[k] || 0) + n
}
const G = new Graph({ type: 'undirected' })
nodes.forEach((_, i) => G.addNode(i))
for (const k in W) {
  const [a, b] = k.split('-')
  G.addEdge(a, b, { weight: W[k] })
}
const run = (seed, resolution = 1) => louvain.detailed(G, { getEdgeWeight: 'weight', resolution, rng: lcg(seed) })
// reception centres have no edges left, so Louvain gives each its own singleton: don't count those
const regions = (r) => new Set(nodes.map((n, i) => (n.flag ? null : r.communities[i])).filter((c) => c != null)).size
const main = run(SEED)
const com = main.communities
nodes.forEach((n, i) => (n.com = n.flag ? -1 : com[i]))
// renumber regions by population
const cs = {}
for (const n of nodes) cs[n.com] = (cs[n.com] || 0) + n.pop
delete cs[-1]
const order = Object.keys(cs).sort((a, b) => cs[b] - cs[a])
for (const n of nodes) n.com = order.indexOf(String(n.com))

// --- stability: do the regions survive other seeds and resolutions? ---------------------------
const regular = nodes.map((n, i) => i).filter((i) => !nodes[i].flag)
/** Adjusted Rand index between two labelings of the regular municipalities. */
function ari(a, b) {
  const pairs = (n) => (n * (n - 1)) / 2
  const table = new Map()
  const ra = new Map()
  const rb = new Map()
  for (const i of regular) {
    const k = `${a[i]}|${b[i]}`
    table.set(k, (table.get(k) || 0) + 1)
    ra.set(a[i], (ra.get(a[i]) || 0) + 1)
    rb.set(b[i], (rb.get(b[i]) || 0) + 1)
  }
  const sumIJ = [...table.values()].reduce((s, n) => s + pairs(n), 0)
  const sumA = [...ra.values()].reduce((s, n) => s + pairs(n), 0)
  const sumB = [...rb.values()].reduce((s, n) => s + pairs(n), 0)
  const exp = (sumA * sumB) / pairs(regular.length)
  return (sumIJ - exp) / ((sumA + sumB) / 2 - exp)
}
const seeds = Array.from({ length: 20 }, (_, k) => 101 + k * 37)
const seedRuns = seeds.map((s) => run(s))
const seedAri = seedRuns.map((r) => ari(com, r.communities))
const resolutions = [0.6, 0.8, 1, 1.2, 1.5].map((res) => {
  const r = run(SEED, res)
  return { resolution: res, regions: regions(r), modularity: +r.modularity.toFixed(3), ari: +ari(com, r.communities).toFixed(3) }
})
const stability = {
  seeds: seeds.length,
  ariMean: +(seedAri.reduce((a, b) => a + b, 0) / seedAri.length).toFixed(3),
  ariMin: +Math.min(...seedAri).toFixed(3),
  regionsRange: [Math.min(...seedRuns.map(regions)), Math.max(...seedRuns.map(regions))],
  modularity: +main.modularity.toFixed(3),
  resolutions,
}

// --- layout: link each municipality to its strongest partners by relative tie strength ---------
// intensity = flow / sqrt(totalA * totalB) removes the "big cities talk to everyone" size effect
const wt = {}
for (const k in W) {
  const [a, b] = k.split('-').map(Number)
  wt[a] = (wt[a] || 0) + W[k]
  wt[b] = (wt[b] || 0) + W[k]
}
const nb = {}
for (const k in W) {
  const [a, b] = k.split('-').map(Number)
  const I = W[k] / Math.sqrt(wt[a] * wt[b])
  ;(nb[a] ??= []).push([b, I, k])
  ;(nb[b] ??= []).push([a, I, k])
}
const keep = new Map()
for (const a in nb) nb[a].sort((x, y) => y[1] - x[1]).slice(0, TOP_TIES).forEach(([, I, k]) => keep.set(k, I))
const Imax = Math.max(...keep.values())
const links = [...keep].map(([k, I]) => {
  const [a, b] = k.split('-').map(Number)
  return { source: a, target: b, I: I / Imax }
})
const sim = forceSimulation(nodes.map((n, i) => ({ i, x: n.mx * 300, y: n.my * 300, r: 1.5 + Math.sqrt(n.pop) / 60 })))
  .force('link', forceLink(links).id((d) => d.i).distance((l) => 14 + 40 * (1 - Math.sqrt(l.I))).strength((l) => 0.25 + 0.75 * Math.sqrt(l.I)))
  .force('charge', forceManyBody().strength(-22).distanceMax(220))
  .force('collide', forceCollide((d) => d.r + 1.5))
  .force('x', forceX(0).strength(0.02))
  .force('y', forceY(0).strength(0.02))
  .stop()
for (let i = 0; i < 1500; i++) sim.tick()
for (const s of sim.nodes()) (nodes[s.i].fx = s.x), (nodes[s.i].fy = s.y)
{
  // fit on regular municipalities; park reception centres just outside the cloud
  const reg = nodes.filter((n) => !n.flag)
  const xs = reg.map((n) => n.fx)
  const ys = reg.map((n) => n.fy)
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const s = 2 / Math.max(x1 - x0, y1 - y0)
  for (const n of nodes) (n.fx = (n.fx - (x0 + x1) / 2) * s), (n.fy = (n.fy - (y0 + y1) / 2) * s)
  for (const n of nodes.filter((m) => m.flag)) {
    const a = Math.atan2(n.fy, n.fx)
    n.fx = Math.cos(a) * 1.08
    n.fy = Math.sin(a) * 1.08
  }
  for (const n of nodes) (n.fx = +n.fx.toFixed(4)), (n.fy = +n.fy.toFixed(4))
}

// --- findings -------------------------------------------------------------------------------
const ok = (e) => !nodes[e[0]].flag && !nodes[e[1]].flag
const total = E.reduce((a, e) => a + e[2], 0)
const totalOk = E.filter(ok).reduce((a, e) => a + e[2], 0)
let cheaper = 0
let pricier = 0
let unpriced = 0
for (const [a, b, n] of E.filter(ok)) {
  if (!nodes[a].price || !nodes[b].price) {
    unpriced += n
    continue
  }
  const r = nodes[b].price / nodes[a].price
  if (r < 0.95) cheaper += n
  else if (r > 1.05) pricier += n
}
const ams = idx.GM0363
let aOut = 0
let aCheap = 0
let aW = 0
for (const [, b, n] of E.filter((e) => e[0] === ams && ok(e))) {
  aOut += n
  if (nodes[b].price < nodes[ams].price) aCheap += n
  aW += n * nodes[b].price
}
const recep = nodes.filter((n) => n.flag)
const recOut = E.filter((e) => nodes[e[0]].flag).reduce((a, e) => a + e[2], 0)
const comms = order.map((_, ci) => {
  const m = nodes.filter((n) => n.com === ci).sort((a, b) => b.pop - a.pop)
  return { i: ci, size: m.length, pop: m.reduce((a, n) => a + n.pop, 0), top: m.slice(0, 3).map((n) => n.n) }
})
const internal = E.filter(ok).filter(([a, b]) => nodes[a].com === nodes[b].com).reduce((a, e) => a + e[2], 0)
const facts = {
  mapFit,
  year: 2025,
  total,
  totalOk,
  edges: E.length,
  cheaper,
  pricier,
  similar: totalOk - cheaper - pricier - unpriced,
  unpriced,
  ams: { name: 'Amsterdam', out: aOut, in: nodes[ams].in, net: nodes[ams].net, cheapShare: aCheap / aOut, avgDestPrice: aW / aOut, price: nodes[ams].price },
  reception: {
    names: recep.map((n) => n.n),
    shares: recep.map((n) => +(n.net / n.pop).toFixed(3)),
    out: recOut,
    rule: `net outflow above ${RECEPTION_SHARE * 100}% of residents`,
  },
  communities: comms,
  internalShare: internal / totalOk,
  stability,
  sources: Object.fromEntries(
    ['cbs-81734NED-moves-2025', 'cbs-86165NED-key-figures-gm', 'cbs-83625NED-price-region', 'geo-cartomap-gemeente-2025'].map((n) => [n, rawInfo(n)]),
  ),
}
const outN = nodes.map((n) => ({ c: n.c, n: n.n, pop: n.pop, price: n.price, in: n.in, out: n.out, com: n.com, flag: n.flag, mx: n.mx, my: n.my, fx: n.fx, fy: n.fy }))
const dir = path.join(ROOT, 'public/moves')
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(path.join(dir, 'moves-2025.json'), JSON.stringify({ facts, nodes: outN, edges: E.flat() }))
// outlines for the map layout: every other vertex, 4 decimals
const r4 = (v) => Math.round(v * 1e4) / 1e4
const feats = geo.features.map((f) => ({
  c: f.properties.statcode,
  t: f.geometry.type,
  k: (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((p) =>
    p.map((ring) => ring.filter((_, i) => i % 2 === 0 || i === ring.length - 1).map(([x, y]) => [r4(x), r4(y)])),
  ),
}))
fs.writeFileSync(path.join(dir, 'gemeenten-2025.json'), JSON.stringify(feats))
const { sources: _s, mapFit: _m, communities: _c, ...brief } = facts
console.log(JSON.stringify(brief, null, 1))
console.log('regions:', comms.map((c) => `${c.top[0]} (${c.size})`).join(', '))
