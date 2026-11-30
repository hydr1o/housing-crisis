import * as d3 from 'd3'
import countries from './countries.json'
import { affordability, cities, completions, ladder, RATIO_BINS, TARGET, TARGET_FROM, tenure, type City } from './data'

/**
 * Every chart draws into its container at the container's width and tags its marks with
 * `data-key` (space-separated). Highlighted phrases in the text light up matching keys —
 * see main.ts. `focus-only` marks stay hidden until their key is lit.
 */

type Svg = d3.Selection<SVGSVGElement, unknown, null, undefined>
type G = d3.Selection<SVGGElement, unknown, null, undefined>

function frame(el: HTMLElement, height: (w: number) => number, label: string): { svg: Svg; w: number; h: number } {
  el.querySelector('svg')?.remove()
  const w = Math.max(280, el.clientWidth)
  const h = Math.round(height(w))
  const svg = d3
    .select(el)
    .insert('svg', ':first-child')
    .attr('width', w)
    .attr('height', h)
    .attr('viewBox', `0 0 ${w} ${h}`)
    .attr('role', 'img')
    .attr('aria-label', label) as Svg
  return { svg, w, h }
}

/** A visually hidden data table: every value stays reachable without the picture. */
function table(el: HTMLElement, caption: string, head: string[], rows: (string | number)[][]) {
  if (el.querySelector('table')) return
  const t = document.createElement('table')
  t.className = 'sr-only'
  t.innerHTML =
    `<caption>${caption}</caption><thead><tr>${head.map((h) => `<th scope="col">${h}</th>`).join('')}</tr></thead>` +
    `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>`
  el.append(t)
}

/** Column with a 4px rounded data end and a square baseline. */
function columnPath(x: number, y: number, w: number, h: number, r = 4) {
  r = Math.min(r, h, w / 2)
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`
}

/** Annotation: a small dot on the data, a leader, and a two-line note. */
function note(g: G, at: [number, number], to: [number, number], lead: string, rest: string, anchor: 'start' | 'middle' | 'end', key: string, extra = '') {
  const a = g.append('g').attr('data-key', key).attr('class', extra)
  a.append('path').attr('class', 'leader').attr('d', `M${at[0]},${at[1]}L${to[0]},${to[1]}`)
  a.append('circle').attr('cx', at[0]).attr('cy', at[1]).attr('r', 3).attr('class', 'fill-muted dot')
  const t = a.append('text').attr('class', 'note-text halo').attr('x', to[0]).attr('y', to[1]).attr('text-anchor', anchor)
  const dy = to[1] < at[1] ? -20 : 4
  t.append('tspan').attr('class', 'lead').attr('x', to[0]).attr('dy', dy).text(lead)
  t.append('tspan').attr('x', to[0]).attr('dy', 16).text(rest)
}

// --- 1. prices vs incomes ----------------------------------------------------------------

export function drawAffordability(el: HTMLElement) {
  const { svg, w, h } = frame(el, (w) => Math.min(520, Math.max(320, w * 0.66)), 'House prices and incomes, indexed to 1995')
  const narrow = w < 520
  // an index needs no zero: the 1995 = 100 line is the baseline. Tick labels sit in a left gutter.
  const m = { t: 20, r: narrow ? 64 : 86, b: 30, l: 34 }
  const x = d3.scaleLinear([1995, 2025], [m.l, w - m.r])
  const y = d3.scaleLinear([80, 500], [h - m.b, m.t])
  const data = affordability
  const at = (year: number) => data.find((d) => d.year === year)!

  const grid = svg.append('g')
  for (const v of [100, 200, 300, 400, 500]) {
    grid.append('line').attr('class', v === 100 ? 'axis' : 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v))
    grid.append('text').attr('class', 'tick').attr('x', 0).attr('y', y(v) + 4).text(v)
  }
  for (const yr of narrow ? [1995, 2005, 2015, 2025] : [1995, 2000, 2005, 2010, 2015, 2020, 2025]) {
    grid.append('text').attr('class', 'tick').attr('x', x(yr)).attr('y', h - 8).attr('text-anchor', 'middle').text(yr)
  }

  svg
    .append('rect')
    .attr('class', 'band focus-only')
    .attr('data-key', 'crisis')
    .attr('x', x(2008))
    .attr('width', x(2013) - x(2008))
    .attr('y', m.t)
    .attr('height', h - m.b - m.t)

  const area = d3
    .area<(typeof data)[number]>()
    .x((d) => x(d.year))
    .y0((d) => y(d.income))
    .y1((d) => y(d.price))
    .curve(d3.curveMonotoneX)
  svg.append('path').attr('class', 'gap-area').attr('data-key', 'gap').attr('d', area(data))

  const line = (pick: (d: (typeof data)[number]) => number) =>
    d3
      .line<(typeof data)[number]>()
      .x((d) => x(d.year))
      .y((d) => y(pick(d)))
      .curve(d3.curveMonotoneX)
  svg.append('path').attr('class', 'line income').attr('data-key', 'incomes gap').attr('d', line((d) => d.income)(data))
  svg.append('path').attr('class', 'line price').attr('data-key', 'prices gap crisis peak').attr('d', line((d) => d.price)(data))
  svg
    .append('path')
    .attr('class', 'line overlay focus-only')
    .attr('data-key', 'crisis')
    .attr('d', line((d) => d.price)(data.filter((d) => d.year >= 2008 && d.year <= 2013)))

  // annotations
  const notes = svg.append('g')
  const p08 = at(2008)
  const p13 = at(2013)
  const p22 = at(2022)
  if (!narrow) {
    note(notes, [x(2008), y(p08.price)], [x(2004.2), y(p08.price) - 62], '2008: the crash', 'Prices fall for five years', 'middle', 'crisis')
    note(notes, [x(2013), y(p13.price)], [x(2013), y(p13.price) + 56], '2013: the bottom', 'Then rates head to zero', 'middle', 'crisis')
  }
  note(notes, [x(2022), y(p22.price)], [x(2016.4), y(p22.price) - 30], '2022: the peak', 'Bidding wars, cheap money', 'middle', 'peak')

  // end points and direct labels
  const last = data[data.length - 1]
  const ends = [
    { key: 'prices gap', v: last.price, cls: 'fill-price', name: 'Prices', value: `×${(last.price / 100).toFixed(1)}` },
    { key: 'incomes gap', v: last.income, cls: 'fill-income', name: 'Incomes', value: `×${(last.income / 100).toFixed(1)}` },
  ]
  for (const e of ends) {
    const g = svg.append('g').attr('data-key', e.key)
    g.append('circle').attr('class', `dot ${e.cls}`).attr('cx', x(2025)).attr('cy', y(e.v)).attr('r', 4.5)
    const t = g.append('text').attr('x', x(2025) + 10).attr('y', y(e.v) - 3)
    t.append('tspan').attr('class', 'label-strong').text(e.name)
    t.append('tspan').attr('class', 'label').attr('x', x(2025) + 10).attr('dy', 16).text(e.value)
  }

  table(el, 'House prices and incomes, index 1995 = 100 (mock data)', ['Year', 'House prices', 'Incomes'], data.map((d) => [d.year, d.price.toFixed(0), d.income.toFixed(0)]))
}

// --- 2. completions vs target ------------------------------------------------------------

export function drawCompletions(el: HTMLElement) {
  const { svg, w, h } = frame(el, (w) => Math.min(440, Math.max(300, w * 0.62)), 'New homes completed per year against the target')
  const m = { t: 28, r: 4, b: 30, l: 2 }
  const years = completions.map((d) => d.year)
  const x = d3.scaleBand(years, [m.l + 36, w - m.r]).paddingInner(0.3).paddingOuter(0.1)
  const y = d3.scaleLinear([0, 110], [h - m.b, m.t])
  const bw = Math.min(24, x.bandwidth())
  const cx = (yr: number) => x(yr)! + x.bandwidth() / 2

  const grid = svg.append('g')
  for (const v of [25, 50, 75, 100]) {
    grid.append('line').attr('class', 'grid').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(v)).attr('y2', y(v))
    grid.append('text').attr('class', 'tick').attr('x', m.l).attr('y', y(v) - 6).text(`${v}K`)
  }
  grid.append('line').attr('class', 'axis').attr('x1', m.l).attr('x2', w - m.r).attr('y1', y(0)).attr('y2', y(0))
  for (const yr of [2010, 2015, 2020, 2025]) grid.append('text').attr('class', 'tick').attr('x', cx(yr)).attr('y', h - 8).attr('text-anchor', 'middle').text(yr)

  for (const d of completions) {
    const keys = ['bars', d.year >= TARGET_FROM ? 'recent' : '', d.year === 2014 ? 'low2014' : '', d.year === 2024 ? 'y2024' : ''].filter(Boolean).join(' ')
    svg
      .append('path')
      .attr('class', `bar${d.year >= TARGET_FROM ? ' recent' : ''}`)
      .attr('data-key', keys)
      .attr('d', columnPath(cx(d.year) - bw / 2, y(d.homes), bw, y(0) - y(d.homes)))
  }
  for (const [yr, label] of [[2014, '45K'], [2024, '82K']] as const) {
    const d = completions.find((c) => c.year === yr)!
    svg
      .append('text')
      .attr('class', 'label-strong')
      .attr('data-key', yr === 2014 ? 'low2014 bars' : 'y2024 recent bars')
      .attr('x', cx(yr))
      .attr('y', y(d.homes) - 8)
      .attr('text-anchor', 'middle')
      .text(label)
  }

  const x0 = x(TARGET_FROM)! - 4
  const tg = svg.append('g').attr('data-key', 'target recent')
  tg.append('line').attr('class', 'target').attr('x1', x0).attr('x2', w - m.r).attr('y1', y(TARGET)).attr('y2', y(TARGET))
  tg.append('text').attr('class', 'label-strong halo').attr('x', w - m.r).attr('y', y(TARGET) - 10).attr('text-anchor', 'end').text('Target: 100,000 a year')

  table(el, 'New homes completed per year, thousands (mock data)', ['Year', 'Homes (thousands)'], completions.map((d) => [d.year, d.homes]))
}

// --- 3. map ------------------------------------------------------------------------------

const binOf = (r: number) => d3.bisectRight(RATIO_BINS, r) + 1

/**
 * d3-geo wants exterior rings wound the spherical way round; the Eurostat file uses the
 * RFC 7946 (opposite) order, which d3 reads as "the whole globe minus the country". Flip any
 * polygon that claims more than a hemisphere.
 */
function rewound(fc: GeoJSON.FeatureCollection<GeoJSON.Geometry, { id: string; name: string }>) {
  const flip = (rings: GeoJSON.Position[][]) => {
    const area = d3.geoArea({ type: 'Polygon', coordinates: rings })
    return area > 2 * Math.PI ? rings.map((r) => [...r].reverse()) : rings
  }
  return {
    ...fc,
    features: fc.features.map((f) => {
      const g = f.geometry
      if (g.type === 'Polygon') return { ...f, geometry: { ...g, coordinates: flip(g.coordinates) } }
      if (g.type === 'MultiPolygon') return { ...f, geometry: { ...g, coordinates: g.coordinates.map(flip) } }
      return f
    }),
  }
}
const COUNTRIES = rewound(countries as unknown as GeoJSON.FeatureCollection<GeoJSON.Geometry, { id: string; name: string }>)

export function drawMap(el: HTMLElement) {
  const { svg, w, h } = frame(el, (w) => Math.min(760, w * 1.16), 'Map of Dutch cities by years of income needed to buy a home')
  const fc = COUNTRIES
  const nl = fc.features.find((f) => f.properties.id === 'NL')!
  const pad = Math.max(12, w * 0.04)
  const projection = d3.geoMercator().fitExtent([[pad, pad], [w - pad, h - pad]], nl)
  const path = d3.geoPath(projection)

  const clipId = `clip-${Math.random().toString(36).slice(2, 8)}`
  svg.append('clipPath').attr('id', clipId).append('rect').attr('width', w).attr('height', h)
  const land = svg.append('g').attr('clip-path', `url(#${clipId})`)
  for (const f of fc.features) land.append('path').attr('class', f.properties.id === 'NL' ? 'land' : 'land-other').attr('d', path(f))

  const place = (lonlat: [number, number], text: string, cls: string) => {
    const [px, py] = projection(lonlat)!
    if (px > 30 && px < w - 30 && py > 10 && py < h - 10) svg.append('text').attr('class', cls).attr('x', px).attr('y', py).attr('text-anchor', 'middle').text(text)
  }
  place([7.25, 51.55], 'GERMANY', 'place')
  place([4.35, 51.2], 'BELGIUM', 'place')
  place([3.95, 53.0], 'North Sea', 'sea')

  const pos = (c: City) => projection([c.lon, c.lat])!
  const rScale = d3.scaleSqrt([0, 930], [0, Math.max(13, w * 0.042)])

  // the Randstad as a soft outline, shown when the text points at it
  const ring = cities.filter((c) => c.group === 'randstad').map(pos)
  const hull = d3.polygonHull(ring)
  if (hull) {
    const [cx, cy] = d3.polygonCentroid(hull)
    const grown = hull.map(([px, py]) => {
      const dx = px - cx
      const dy = py - cy
      const len = Math.hypot(dx, dy) || 1
      return [px + (dx / len) * 30, py + (dy / len) * 30] as [number, number]
    })
    const g = svg.append('g').attr('class', 'focus-only').attr('data-key', 'randstad')
    g.append('path').attr('class', 'region').attr('d', d3.line().curve(d3.curveCatmullRomClosed.alpha(0.5))(grown))
    // label under the outline: the top is crowded by Amsterdam's own label
    const bottom = grown.reduce((a, b) => (b[1] > a[1] ? b : a))
    g.append('text').attr('class', 'label-strong halo').attr('x', bottom[0]).attr('y', bottom[1] + 20).attr('text-anchor', 'middle').text('The Randstad')
  }

  const sorted = [...cities].sort((a, b) => b.pop - a.pop)
  for (const c of sorted) {
    const [px, py] = pos(c)
    svg
      .append('circle')
      .attr('class', `city r${binOf(c.r2025)}`)
      .attr('data-key', `${c.id} ${c.group} all`)
      .attr('cx', px)
      .attr('cy', py)
      .attr('r', rScale(c.pop))
  }
  for (const c of sorted) {
    const [px, py] = pos(c)
    const r = rScale(c.pop)
    const [lx, ly, anchor] =
      c.side === 'l' ? [px - r - 5, py + 4, 'end'] : c.side === 't' ? [px, py - r - 7, 'middle'] : [px + r + 5, py + 4, 'start']
    // On a narrow map a whole region can't carry every label: only the big cities answer to
    // their group there; the rest still light up when named on their own.
    const narrow = w < 520
    const keys = narrow && !c.major ? c.id : `${c.id} ${c.group} all`
    const t = svg
      .append('text')
      .attr('class', `halo ${c.major ? '' : 'focus-only'}`)
      .attr('data-key', keys)
      .attr('x', lx)
      .attr('y', ly)
      .attr('text-anchor', anchor)
    t.append('tspan').attr('class', 'label-strong').text(c.name)
    t.append('tspan').attr('class', 'label').text(` ${c.r2025.toFixed(1)} yrs`)
    // a label that would run off the map: flip it across when the far side is open, else above
    const len = (t.node() as SVGTextElement).getComputedTextLength()
    const above = () =>
      t.attr('x', Math.min(w - 2 - len / 2, Math.max(2 + len / 2, px))).attr('y', py - r - 7).attr('text-anchor', 'middle')
    if (anchor === 'start' && lx + len > w - 2) {
      if (px - r - 5 - len >= 2 && c.group !== 'randstad') t.attr('x', px - r - 5).attr('text-anchor', 'end')
      else above()
    } else if (anchor === 'end' && lx - len < 2) {
      if (px + r + 5 + len <= w - 2 && c.group !== 'randstad') t.attr('x', px + r + 5).attr('text-anchor', 'start')
      else above()
    } else if (anchor === 'middle' && (lx - len / 2 < 2 || lx + len / 2 > w - 2)) above()
  }

  // size key, bottom right: nested circles, labels to their left so they never overlap
  const kx = w - pad - rScale(800)
  const ky = h - pad - 18
  const key = svg.append('g')
  for (const [v, label] of [[800, '800K'], [150, '150K']] as const) {
    const r = rScale(v)
    key.append('circle').attr('class', 'size-key').attr('cx', kx).attr('cy', ky - r).attr('r', r)
    key.append('line').attr('class', 'size-key').attr('x1', kx - rScale(800) - 4).attr('x2', kx).attr('y1', ky - 2 * r).attr('y2', ky - 2 * r)
    key.append('text').attr('class', 'tick').attr('x', kx - rScale(800) - 8).attr('y', ky - 2 * r + 4).attr('text-anchor', 'end').text(label)
  }
  key.append('text').attr('class', 'tick').attr('x', kx).attr('y', ky + 16).attr('text-anchor', 'middle').text('residents')

  table(
    el,
    'Years of median household income to buy the average home, by city (mock data)',
    ['City', 'Residents (thousands)', '2010', '2025'],
    sorted.map((c) => [c.name, c.pop, c.r2010.toFixed(1), c.r2025.toFixed(1)]),
  )
}

// --- 4. before / after -------------------------------------------------------------------

export function drawLadder(el: HTMLElement) {
  const rows = ladder.map((id) => cities.find((c) => c.id === id)!).sort((a, b) => b.r2025 - a.r2025)
  const rowH = 34
  const m = { t: 30, r: 44, b: 8, l: 96 }
  const { svg, w, h } = frame(el, () => m.t + rows.length * rowH + m.b, 'Years of income to buy a home, 2010 and 2025, by city')
  const x = d3.scaleLinear([3, 13], [m.l, w - m.r])

  for (const v of [4, 6, 8, 10, 12]) {
    svg.append('line').attr('class', 'grid').attr('x1', x(v)).attr('x2', x(v)).attr('y1', m.t - 8).attr('y2', h - m.b)
    svg.append('text').attr('class', 'tick').attr('x', x(v)).attr('y', m.t - 14).attr('text-anchor', 'middle').text(v === 12 ? '12 years' : v)
  }

  rows.forEach((c, i) => {
    const cy = m.t + i * rowH + rowH / 2
    const g = svg.append('g').attr('data-key', `${c.id} ${c.group} all`)
    g.append('text').attr('class', 'label').attr('x', m.l - 14).attr('y', cy + 4).attr('text-anchor', 'end').text(c.name)
    g.append('line').attr('class', 'db-line').attr('x1', x(c.r2010)).attr('x2', x(c.r2025)).attr('y1', cy).attr('y2', cy)
    g.append('circle').attr('class', 'dot fill-muted').attr('cx', x(c.r2010)).attr('cy', cy).attr('r', 5)
    g.append('circle').attr('class', 'dot fill-price').attr('cx', x(c.r2025)).attr('cy', cy).attr('r', 5.5)
    g.append('text')
      .attr('class', `label-strong ${i === 0 ? '' : 'focus-only'}`)
      .attr('data-key', `${c.id} ${c.group} all`)
      .attr('x', x(c.r2025) + 11)
      .attr('y', cy + 4)
      .text(c.r2025.toFixed(1))
  })

  table(el, 'Years of income to buy the average home (mock data)', ['City', '2010', '2025'], rows.map((c) => [c.name, c.r2010.toFixed(1), c.r2025.toFixed(1)]))
}

// --- 5. tenure ---------------------------------------------------------------------------

export function drawTenure(el: HTMLElement) {
  const barH = 28
  const gap = 20
  const m = { t: 4, r: 0, b: 4, l: 52 }
  const { svg, w, h } = frame(el, () => m.t + tenure.length * (barH + gap) - gap + m.b, 'Share of homes by tenure, 1995 to 2025')
  const x = d3.scaleLinear([0, 100], [m.l, w - m.r])
  const parts = [
    ['owner', 'seg-owner'],
    ['social', 'seg-social'],
    ['private', 'seg-private'],
  ] as const

  tenure.forEach((row, i) => {
    const y = m.t + i * (barH + gap)
    svg.append('text').attr('class', 'label-strong').attr('x', 0).attr('y', y + barH / 2 + 5).text(row.year)
    let acc = 0
    for (const [key, cls] of parts) {
      const v = row[key]
      const x0 = x(acc) + (acc > 0 ? 1 : 0)
      const x1 = x(acc + v) - (acc + v < 100 ? 1 : 0)
      const g = svg.append('g').attr('data-key', key)
      g.append('rect').attr('class', cls).attr('x', x0).attr('y', y).attr('width', Math.max(0, x1 - x0)).attr('height', barH).attr('rx', 4)
      if (x1 - x0 > 46) g.append('text').attr('class', 'seg-label').attr('x', x0 + 10).attr('y', y + barH / 2 + 4.5).text(`${v}%`)
      acc += v
    }
  })

  table(el, 'Share of homes by tenure, % (mock data)', ['Year', 'Owner-occupied', 'Social rent', 'Private rent'], tenure.map((r) => [r.year, r.owner, r.social, r.private]))
}
