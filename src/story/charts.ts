import * as d3 from 'd3'
import type { Affordability, Building, Europe, Geo, MapData, Tenure, TreeNode } from './types'

/* Shared furniture ------------------------------------------------------------------------- */

const fmt = d3.format(',')
const tip = () => document.getElementById('tip') as HTMLElement

export function showTip(html: string, x: number, y: number) {
  const t = tip()
  t.innerHTML = html
  t.classList.add('is-on')
  const { width, height } = t.getBoundingClientRect()
  t.style.left = `${Math.min(x + 14, innerWidth - width - 10)}px`
  t.style.top = `${Math.min(y + 14, innerHeight - height - 10)}px`
}
export const hideTip = () => tip().classList.remove('is-on')

export function frame(el: HTMLElement, height: number, m = { t: 16, r: 92, b: 26, l: 40 }) {
  el.replaceChildren()
  const width = Math.max(280, el.clientWidth)
  const svg = d3.select(el).append('svg').attr('width', width).attr('height', height).attr('role', 'img')
  return { svg, width, height, m, iw: width - m.l - m.r, ih: height - m.t - m.b }
}

/** End labels that keep at least `gap` px apart, nudged in order. */
export function spread(ys: number[], gap: number) {
  const order = ys.map((y, i) => [y, i]).sort((a, b) => a[0] - b[0])
  for (let k = 1; k < order.length; k++) if (order[k][0] - order[k - 1][0] < gap) order[k][0] = order[k - 1][0] + gap
  const out = [...ys]
  for (const [y, i] of order) out[i] = y
  return out
}

/* Fig. 1: index lines ------------------------------------------------------------------------ */

export function drawPrices(el: HTMLElement, d: Affordability) {
  const { svg, iw, ih, m } = frame(el, 330, { t: 16, r: 142, b: 26, l: 40 })
  const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`)
  const s = d.series
  const x = d3.scaleLinear().domain(d3.extent(s, (r) => r.year) as [number, number]).range([0, iw])
  const y = d3.scaleLinear().domain([0, (d3.max(s, (r) => r.price) as number) * 1.06]).nice().range([ih, 0])
  svg.attr('aria-label', `House prices rose to ${s.at(-1)!.price} against wages ${s.at(-1)!.wages} and consumer prices ${s.at(-1)!.cpi}, 1996 = 100.`)

  g.append('g').selectAll('line').data(y.ticks(5)).join('line').attr('class', 'grid').attr('x1', 0).attr('x2', iw).attr('y1', y).attr('y2', y)
  g.append('g').selectAll('text').data(y.ticks(5)).join('text').attr('class', 'tick').attr('x', -8).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').text(String)
  g.append('g')
    .selectAll('text')
    .data(iw < 360 ? [1996, 2010, s.at(-1)!.year] : [1996, 2000, 2005, 2010, 2015, 2020, s.at(-1)!.year])
    .join('text')
    .attr('class', 'tick')
    .attr('x', x)
    .attr('y', ih + 18)
    .attr('text-anchor', 'middle')
    .text(String)
  g.append('line').attr('class', 'axis').attr('x1', 0).attr('x2', iw).attr('y1', y(100)).attr('y2', y(100))

  const area = d3.area<(typeof s)[number]>().x((r) => x(r.year)).y0((r) => y(r.wages)).y1((r) => y(r.price)).curve(d3.curveMonotoneX)
  g.append('path').datum(s).attr('class', 'gap-area').attr('d', area)
  const line = (k: 'price' | 'wages' | 'cpi') => d3.line<(typeof s)[number]>().x((r) => x(r.year)).y((r) => y(r[k])).curve(d3.curveMonotoneX)
  g.append('path').datum(s).attr('class', 'line cpi').attr('d', line('cpi'))
  g.append('path').datum(s).attr('class', 'line income').attr('d', line('wages'))
  g.append('path').datum(s).attr('class', 'line price').attr('d', line('price'))

  const last = s.at(-1)!
  const keys = [
    ['price', 'House prices', last.price],
    ['wages', 'Wages', last.wages],
    ['cpi', 'Consumer prices', last.cpi],
  ] as const
  const ys = spread(keys.map(([, , v]) => y(v)), 15)
  keys.forEach(([k, label, v], i) => {
    g.append('text').attr('class', 'label-strong halo').attr('x', iw + 6).attr('y', ys[i] + 4).text(`${label} ${Math.round(v)}`).attr('data-series', k)
  })
  // the two turning points, read from the data
  const f = d.facts
  const note = (yr: number, val: number, text: string, dy: number) => {
    g.append('line').attr('class', 'leader').attr('x1', x(yr)).attr('x2', x(yr)).attr('y1', y(val) - 4).attr('y2', y(val) + dy)
    g.append('text').attr('class', 'note-text halo').attr('x', x(yr)).attr('y', y(val) + dy + (dy < 0 ? -4 : 12)).attr('text-anchor', 'middle').text(text)
  }
  note(f.peak2008.year, f.peak2008.price, `${f.peak2008.year} peak`, -26)
  note(f.trough.year, f.trough.price, `${f.trough.year}: −${Math.round(f.trough.fall)}%`, -22)

  crosshair(g, iw, ih, x, s, (r) => `<b>${r.year}</b><br>House prices <b>${r.price}</b><br>Wages <b>${r.wages}</b><br>Consumer prices <b>${r.cpi}</b><br><span class="k">Real house prices ${r.realPrice}</span>`, (r) => [r.price, r.wages, r.cpi].map(y))
}

/** Vertical rule and tooltip that follow the nearest year. */
function crosshair<T extends { year: number }>(
  g: d3.Selection<SVGGElement, unknown, null, undefined>,
  iw: number,
  ih: number,
  x: d3.ScaleLinear<number, number>,
  rows: T[],
  html: (r: T) => string,
  marks: (r: T) => number[],
) {
  const rule = g.append('line').attr('class', 'axis').attr('y1', 0).attr('y2', ih).style('opacity', 0)
  const dots = g.append('g')
  g.append('rect')
    .attr('width', iw)
    .attr('height', ih)
    .attr('fill', 'transparent')
    .on('pointermove', (e: PointerEvent) => {
      const [px] = d3.pointer(e)
      const yr = Math.round(x.invert(px))
      const r = rows.reduce((a, b) => (Math.abs(b.year - yr) < Math.abs(a.year - yr) ? b : a))
      rule.attr('x1', x(r.year)).attr('x2', x(r.year)).style('opacity', 1)
      dots.selectAll('circle').data(marks(r)).join('circle').attr('class', 'dot fill-ink').attr('r', 4).attr('cx', x(r.year)).attr('cy', (v) => v)
      showTip(html(r), e.clientX, e.clientY)
    })
    .on('pointerleave', () => {
      rule.style('opacity', 0)
      dots.selectAll('circle').remove()
      hideTip()
    })
}

export function drawRatio(el: HTMLElement, d: Affordability) {
  const { svg, iw, ih, m } = frame(el, 150, { t: 22, r: 92, b: 24, l: 40 })
  const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`)
  const r = d.ratio
  const x = d3.scaleLinear().domain([r[0].year, r.at(-1)!.year]).range([0, iw])
  const y = d3.scaleLinear().domain([0, 12]).range([ih, 0])
  svg.attr('aria-label', `Average price in years of median household income: ${r[0].ratio} in ${r[0].year}, ${r.at(-1)!.ratio} in ${r.at(-1)!.year}.`)
  g.append('text').attr('class', 'label').attr('x', 0).attr('y', -8).text('Years of median household income')
  g.selectAll('.grid').data([0, 4, 8, 12]).join('line').attr('class', 'grid').attr('x1', 0).attr('x2', iw).attr('y1', y).attr('y2', y)
  g.selectAll('.tk').data([0, 4, 8, 12]).join('text').attr('class', 'tick').attr('x', -8).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').text(String)
  g.selectAll('.yr').data([r[0].year, 2015, 2020, r.at(-1)!.year]).join('text').attr('class', 'tick').attr('x', x).attr('y', ih + 17).attr('text-anchor', 'middle').text(String)
  g.append('path').datum(r).attr('class', 'line ink').attr('d', d3.line<(typeof r)[number]>().x((v) => x(v.year)).y((v) => y(v.ratio)))
  const lo = d.facts.ratioLow
  const last = r.at(-1)!
  for (const p of [lo, last]) {
    g.append('circle').attr('class', 'dot fill-ink').attr('r', 4).attr('cx', x(p.year)).attr('cy', y(p.ratio))
    g.append('text').attr('class', 'label-strong halo').attr('x', x(p.year) + (p === last ? 8 : 0)).attr('y', y(p.ratio) - 9).attr('text-anchor', p === last ? 'start' : 'middle').text(`${p.ratio.toFixed(1)} years`)
  }
  crosshair(g, iw, ih, x, r, (v) => `<b>${v.year}</b><br>Average sale price <b>€${fmt(v.avgPrice)}</b><br>Median household income <b>€${fmt(v.medianIncome)}</b><br>Ratio <b>${v.ratio.toFixed(2)}</b>`, (v) => [y(v.ratio)])
}

/* Fig. 2: a century of building ---------------------------------------------------------------- */

export function drawBuilding(el: HTMLElement, d: Building) {
  const { svg, iw, ih, m } = frame(el, 340, { t: 30, r: 16, b: 26, l: 46 })
  const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`)
  const s = d.series.filter((r) => r.year >= 1926)
  const x = d3.scaleBand<number>().domain(s.map((r) => r.year)).range([0, iw]).paddingInner(0.18)
  const y = d3.scaleLinear().domain([0, 170000]).range([ih, 0])
  svg.attr('aria-label', `New homes per year since 1926; peak ${d.facts.peak.homes} in ${d.facts.peak.year}; ${d.facts.last.homes} in ${d.facts.last.year}.`)
  const ticks = [0, 50000, 100000, 150000]
  g.selectAll('.grid').data(ticks).join('line').attr('class', 'grid').attr('x1', 0).attr('x2', iw).attr('y1', y).attr('y2', y)
  g.selectAll('.tk').data(ticks).join('text').attr('class', 'tick').attr('x', -8).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').text((v) => (v ? `${v / 1000}k` : '0'))
  g.selectAll('.yr').data([1930, 1950, 1970, 1990, 2010, 2025]).join('text').attr('class', 'tick').attr('x', (v) => x(v)! + x.bandwidth() / 2).attr('y', ih + 18).attr('text-anchor', 'middle').text(String)
  const cls = (r: (typeof s)[number]) => (r.year >= d.target.from ? 'bar target-era' : (r.newBuild ?? 0) >= 100000 ? 'bar over' : 'bar')
  g.append('g')
    .selectAll('rect')
    .data(s.filter((r) => r.newBuild != null))
    .join('rect')
    .attr('class', cls)
    .attr('x', (r) => x(r.year)!)
    .attr('width', x.bandwidth())
    .attr('y', (r) => y(r.newBuild!))
    .attr('height', (r) => ih - y(r.newBuild!))
    .attr('rx', Math.min(2, x.bandwidth() / 2))
    .on('pointermove', (e: PointerEvent, r) =>
      showTip(`<b>${r.year}</b><br>New homes <b>${fmt(r.newBuild!)}</b><br>Demolished ${r.demolished == null ? 'n/a' : fmt(r.demolished)}<br><span class="k">Stock at year end ${r.stock ? fmt(r.stock) : 'n/a'}</span>`, e.clientX, e.clientY),
    )
    .on('pointerleave', hideTip)
  // target, only where it applies
  const tx0 = x(d.target.from)!
  const tx1 = x(s.at(-1)!.year)! + x.bandwidth()
  g.append('line').attr('class', 'target').attr('x1', tx0 - 4).attr('x2', tx1 + 2).attr('y1', y(d.target.homes)).attr('y2', y(d.target.homes))
  g.append('text').attr('class', 'label-strong halo').attr('x', tx1 + 2).attr('y', y(d.target.homes) - 8).attr('text-anchor', 'end').text('Target: 100k a year')
  const pk = d.facts.peak
  g.append('text').attr('class', 'note-text halo').attr('x', x(pk.year)! + x.bandwidth() / 2).attr('y', y(pk.homes) - 8).attr('text-anchor', 'middle').text(`${pk.year}: ${fmt(pk.homes)}`)
  const war = (x(1940)! + x(1945)! + x.bandwidth()) / 2
  g.append('text').attr('class', 'note-text halo').attr('x', war).attr('y', y(26000)).attr('text-anchor', 'middle').text('war')
  const last = d.facts.last
  g.append('text').attr('class', 'note-text halo').attr('x', tx1).attr('y', y(last.homes) - 6).attr('text-anchor', 'end').text(fmt(last.homes))
}

/* Fig. 3: choropleth --------------------------------------------------------------------------- */

const BREAKS = [7, 8, 9, 10]
const CLASS_LABELS = ['under 7', '7 to 8', '8 to 9', '9 to 10', '10 or more']

export function drawMap(el: HTMLElement, legendEl: HTMLElement, d: MapData, geo: Geo) {
  el.replaceChildren()
  const width = Math.max(280, el.clientWidth)
  const height = Math.round(width * 1.12)
  const svg = d3.select(el).append('svg').attr('width', width).attr('height', height).attr('role', 'img')
  svg.attr('aria-label', `Map of years of income to buy the average home by municipality, ${d.year}; median ${d.facts.median}.`)
  const proj = d3.geoMercator().fitExtent([[4, 4], [width - 4, height - 4]], geo.municipalities as d3.ExtendedFeatureCollection)
  const path = d3.geoPath(proj)
  const byCode = new Map(d.municipalities.map((m) => [m.code, m]))
  const cls = (v: number | null) => (v == null ? 'none' : `r${d3.bisectRight(BREAKS, v) + 1}`)
  svg
    .append('g')
    .selectAll('path')
    .data(geo.municipalities.features)
    .join('path')
    .attr('class', (f) => `muni ${cls(byCode.get(f.id as string)?.ratio ?? null)}`)
    .attr('d', path as never)
    .on('pointermove', (e: PointerEvent, f) => {
      const m = byCode.get(f.id as string)
      if (!m) return
      d3.select(e.currentTarget as SVGPathElement).raise().classed('is-hover', true)
      showTip(
        m.ratio == null
          ? `<b>${m.name}</b><br>Too few sales to compute`
          : `<b>${m.name}</b><br><b>${m.ratio.toFixed(1)}</b> years of income<br>Average sale price €${fmt(m.price!)}<br>Median household income €${fmt(m.income!)}${m.ratio2015 ? `<br><span class="k">2015: ${m.ratio2015.toFixed(1)} years</span>` : ''}`,
        e.clientX,
        e.clientY,
      )
    })
    .on('pointerleave', (e: PointerEvent) => {
      d3.select(e.currentTarget as SVGPathElement).classed('is-hover', false)
      hideTip()
    })
  svg.append('g').selectAll('path').data(geo.provinces.features).join('path').attr('class', 'region').attr('d', path as never)
  // a few anchors to find one's way
  const names = ['GM0363', 'GM0599', 'GM0344', 'GM0014', 'GM0935', 'GM0376']
  const lab = svg.append('g')
  for (const code of names) {
    const f = geo.municipalities.features.find((ft) => ft.id === code)
    const m = byCode.get(code)
    if (!f || !m) continue
    const [cx, cy] = path.centroid(f as never)
    lab.append('circle').attr('class', 'anchor').attr('cx', cx).attr('cy', cy).attr('r', 2.5)
    const flip = cx > width - 110
    lab.append('text').attr('class', 'label-strong halo').attr('x', flip ? cx - 6 : cx + 6).attr('text-anchor', flip ? 'end' : 'start').attr('y', cy + 4).text(`${m.name} ${m.ratio?.toFixed(1) ?? ''}`)
  }
  // legend with counts per class
  const counts = CLASS_LABELS.map((_, i) => d.municipalities.filter((m) => m.ratio != null && d3.bisectRight(BREAKS, m.ratio) === i).length)
  legendEl.innerHTML =
    `<span class="stack"><span class="key-ramp">${CLASS_LABELS.map((_, i) => `<i class="bg-r${i + 1}"></i>`).join('')}</span>` +
    `<span class="ramp-labels">${CLASS_LABELS.map((l, i) => `<i title="${counts[i]} municipalities">${l.replace(' or more', '+').replace('under ', '<').replace(' to ', '–')}</i>`).join('')}</span></span>` +
    `<span>years of income</span><span><i class="key-block bg-none"></i>too few sales</span>`
}

export function drawProvinces(el: HTMLElement, d: MapData) {
  const rows = [...d.provinces].filter((p) => p.ratio != null).sort((a, b) => b.ratio! - a.ratio!)
  const { svg, iw, ih, m } = frame(el, 44 + rows.length * 19, { t: 42, r: 40, b: 6, l: 104 })
  const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`)
  const x = d3.scaleLinear().domain([4, 12.5]).range([0, iw])
  const y = d3.scaleBand<string>().domain(rows.map((r) => r.name)).range([0, ih]).padding(0.3)
  svg.attr('aria-label', 'Provinces: years of income in 2015 and the latest year.')
  g.append('text').attr('class', 'label').attr('x', -m.l).attr('y', -28).text(`Provinces, years of income: 2015 (grey) and ${d.year} (purple)`)
  g.selectAll('.grid').data([4, 6, 8, 10, 12]).join('line').attr('class', 'grid').attr('x1', x).attr('x2', x).attr('y1', 0).attr('y2', ih)
  g.selectAll('.tk').data([6, 8, 10, 12]).join('text').attr('class', 'tick').attr('x', x).attr('y', -9).attr('text-anchor', 'middle').text(String)
  const row = g.selectAll('g.row').data(rows).join('g').attr('class', 'row').attr('transform', (r) => `translate(0,${y(r.name)! + y.bandwidth() / 2})`)
  row.append('text').attr('class', 'label').attr('x', -8).attr('y', 4).attr('text-anchor', 'end').text((r) => r.name)
  row.append('line').attr('class', 'db-line').attr('x1', (r) => x(r.ratio2015!)).attr('x2', (r) => x(r.ratio!))
  row.append('circle').attr('class', 'dot fill-muted').attr('r', 4.5).attr('cx', (r) => x(r.ratio2015!))
  row.append('circle').attr('class', 'dot fill-price').attr('r', 4.5).attr('cx', (r) => x(r.ratio!))
  row.append('text').attr('class', 'tick').attr('x', (r) => x(r.ratio!) + 8).attr('y', 4).text((r) => r.ratio!.toFixed(1))
  // hit area: the whole row
  row
    .append('rect')
    .attr('x', -m.l)
    .attr('y', -y.step() / 2)
    .attr('width', iw + m.l + m.r)
    .attr('height', y.step())
    .attr('fill', 'transparent')
    .on('pointermove', (e: PointerEvent, r) =>
      showTip(`<b>${r.name}</b><br>2015: <b>${r.ratio2015!.toFixed(1)}</b> years<br>${d.year}: <b>${r.ratio!.toFixed(1)}</b> years`, e.clientX, e.clientY),
    )
    .on('pointerleave', hideTip)
}

/* Fig. 6: treemap ------------------------------------------------------------------------------ */

const TENURE_CLASS: Record<string, string> = { owner: 'seg-owner', social: 'seg-social', private: 'seg-private', unknown: 'seg-unknown' }

export function drawTreemap(el: HTMLElement, d: Tenure) {
  el.replaceChildren()
  const width = Math.max(280, el.clientWidth)
  const height = Math.round(Math.min(460, width * 0.78))
  const svg = d3.select(el).append('svg').attr('width', width).attr('height', height).attr('role', 'img')
  svg.attr('aria-label', `Treemap of ${fmt(d.facts.last.total)} homes by tenure, landlord and province.`)
  // the 0.1% with an unknown owner would be a hairline: leave it out of the drawing (named in the notes)
  const tree: TreeNode = { ...d.tree, children: d.tree.children!.filter((c) => c.key !== 'unknown') }
  const root = d3
    .hierarchy<TreeNode>(tree)
    .sum((n) => n.value ?? 0)
    .sort((a, b) => (b.value ?? 0) - (a.value ?? 0))
  d3.treemap<TreeNode>().tile(d3.treemapSquarify.ratio(1.3)).size([width, height]).paddingInner(2).paddingTop((n) => (n.depth === 1 || (n.depth === 2 && n.data.key) ? 20 : 0)).round(true)(root)
  const total = root.value!
  const keyOf = (n: d3.HierarchyNode<TreeNode>): string => (n.data.key && n.depth >= 1 && (n.data.key !== 'rented' || n.depth > 1) ? n.data.key : n.parent ? keyOf(n.parent) : '')
  const leaves = svg
    .append('g')
    .selectAll('g')
    .data(root.leaves() as d3.HierarchyRectangularNode<TreeNode>[])
    .join('g')
    .attr('transform', (n) => `translate(${n.x0},${n.y0})`)
  leaves
    .append('rect')
    .attr('class', (n) => `cell ${TENURE_CLASS[keyOf(n)] ?? ''}`)
    .attr('width', (n) => n.x1 - n.x0)
    .attr('height', (n) => n.y1 - n.y0)
    .attr('rx', 2)
    .on('pointermove', (e: PointerEvent, n) => {
      const group = n.parent!.data.name
      showTip(`<b>${n.data.name}</b><br>${group}<br><b>${fmt(n.value!)}</b> homes<br><span class="k">${((n.value! / n.parent!.value!) * 100).toFixed(1)}% of ${group.toLowerCase()} homes</span>`, e.clientX, e.clientY)
    })
    .on('pointerleave', hideTip)
  leaves
    .filter((n) => n.x1 - n.x0 > 62 && n.y1 - n.y0 > 30)
    .append('text')
    .attr('class', (n) => (keyOf(n) === 'owner' ? 'seg-label on-light' : 'seg-label'))
    .attr('x', 6)
    .attr('y', 16)
    .text((n) => n.data.name)
  leaves
    .filter((n) => n.x1 - n.x0 > 62 && n.y1 - n.y0 > 46)
    .append('text')
    .attr('class', (n) => (keyOf(n) === 'owner' ? 'seg-label seg-value on-light' : 'seg-label seg-value'))
    .attr('x', 6)
    .attr('y', 31)
    .text((n) => `${Math.round(n.value! / 1000)}k`)
  // a name wider than its cell is left to the tooltip
  leaves.selectAll<SVGTextElement, d3.HierarchyRectangularNode<TreeNode>>('text').each(function (n) {
    if (this.getComputedTextLength() > n.x1 - n.x0 - 10) this.remove()
  })
  // group headings: tenure (and the two kinds of landlord inside "Rented")
  const heads = (root.descendants() as d3.HierarchyRectangularNode<TreeNode>[]).filter((n) => n.depth === 1 || (n.depth === 2 && n.data.key))
  svg
    .append('g')
    .selectAll('text')
    .data(heads.filter((n) => n.x1 - n.x0 > 90))
    .join('text')
    .attr('class', 'label-strong')
    .attr('x', (n) => n.x0 + 2)
    .attr('y', (n) => n.y0 + 14)
    .text((n) => `${n.data.name}, ${((n.value! / total) * 100).toFixed(1)}%`)
    .each(function (n) {
      const t = this as SVGTextElement
      const room = n.x1 - n.x0 - 4
      if (t.getComputedTextLength() > room) t.textContent = n.data.name
      if (t.getComputedTextLength() > room) t.remove()
    })
}

export function drawShares(el: HTMLElement, d: Tenure) {
  const rows = [d.facts.first, d.facts.last]
  const { svg, iw, m } = frame(el, 92, { t: 8, r: 8, b: 8, l: 44 })
  const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`)
  const x = d3.scaleLinear().domain([0, 100]).range([0, iw])
  svg.attr('aria-label', `Shares ${rows[0].year} and ${rows[1].year}.`)
  const segs = ['owner', 'social', 'private'] as const
  rows.forEach((r, i) => {
    const row = g.append('g').attr('transform', `translate(0,${i * 38})`)
    row.append('text').attr('class', 'label-strong').attr('x', -8).attr('y', 20).attr('text-anchor', 'end').text(r.year)
    let acc = 0
    for (const k of segs) {
      const w = x(r[k])
      row.append('rect').attr('class', TENURE_CLASS[k]).attr('x', x(acc) + 1).attr('width', Math.max(0, w - 2)).attr('y', 4).attr('height', 26).attr('rx', 3)
      row.append('text').attr('class', k === 'owner' ? 'seg-label on-light' : 'seg-label').attr('x', x(acc) + 7).attr('y', 22).text(`${r[k].toFixed(1)}%`)
      acc += r[k]
    }
  })
}

/* Fig. 7: connected scatter --------------------------------------------------------------------- */

export function drawEurope(el: HTMLElement, d: Europe) {
  const { svg, iw, ih, m } = frame(el, 380, { t: 18, r: 24, b: 44, l: 48 })
  const g = svg.append('g').attr('transform', `translate(${m.l},${m.t})`)
  const pts = d.countries.filter((c) => c.hpiGrowth != null && c.overburdenMarketRent != null)
  const x = d3.scaleLinear().domain([0, (d3.max(pts, (c) => c.hpiGrowth!) as number) * 1.05]).nice().range([0, iw])
  const y = d3.scaleLinear().domain([0, Math.max(50, d3.max(pts, (c) => c.overburdenMarketRent!) as number)]).nice().range([ih, 0])
  svg.attr('aria-label', `Scatter of EU countries: house price growth since 2015 against overburden rate of market-rent tenants.`)
  g.selectAll('.gx').data(x.ticks(6)).join('line').attr('class', 'grid').attr('x1', x).attr('x2', x).attr('y1', 0).attr('y2', ih)
  g.selectAll('.gy').data(y.ticks(5)).join('line').attr('class', 'grid').attr('x1', 0).attr('x2', iw).attr('y1', y).attr('y2', y)
  g.selectAll('.tx').data(x.ticks(6)).join('text').attr('class', 'tick').attr('x', x).attr('y', ih + 17).attr('text-anchor', 'middle').text((v) => `+${v}%`)
  g.selectAll('.ty').data(y.ticks(5)).join('text').attr('class', 'tick').attr('x', -8).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').text((v) => `${v}%`)
  g.append('text').attr('class', 'label').attr('x', iw).attr('y', ih + 36).attr('text-anchor', 'end').text(`House price growth since 2015 →`)
  g.append('text').attr('class', 'label').attr('x', 0).attr('y', -6).text('↑ Market-rent tenants overburdened')
  const dot = g
    .selectAll('circle.c')
    .data(pts.filter((c) => c.geo !== 'NL'))
    .join('circle')
    .attr('class', (c) => (c.geo === 'EU27_2020' ? 'dot c eu' : 'dot c fill-muted'))
    .attr('r', (c) => (c.geo === 'EU27_2020' ? 6 : 5))
    .attr('cx', (c) => x(c.hpiGrowth!))
    .attr('cy', (c) => y(c.overburdenMarketRent!))
  dot
    .on('pointermove', (e: PointerEvent, c) => showTip(`<b>${c.name}</b><br>Prices +${c.hpiGrowth}% since 2015<br>${c.overburdenMarketRent}% of market-rent tenants overburdened<br><span class="k">All households ${c.overburdenAll ?? 'n/a'}%</span>`, e.clientX, e.clientY))
    .on('pointerleave', hideTip)
  // label the extremes and the EU average
  const lab = [...pts].sort((a, b) => b.hpiGrowth! - a.hpiGrowth!).slice(0, 2).concat([...pts].sort((a, b) => b.overburdenMarketRent! - a.overburdenMarketRent!).slice(0, 2))
  for (const c of new Set([...lab, pts.find((p) => p.geo === 'EU27_2020')!])) {
    if (!c || c.geo === 'NL') continue
    const flip = x(c.hpiGrowth!) > iw - 90
    g.append('text').attr('class', 'label halo').attr('x', x(c.hpiGrowth!) + (flip ? -8 : 8)).attr('text-anchor', flip ? 'end' : 'start').attr('y', y(c.overburdenMarketRent!) + 4).text(c.name)
  }
  // the Netherlands' own path
  const path = d.nlPath
  g.append('path').datum(path).attr('class', 'line price').attr('d', d3.line<(typeof path)[number]>().x((p) => x(p.hpiGrowth)).y((p) => y(p.overburdenMarketRent)))
  g.selectAll('circle.nl')
    .data(path)
    .join('circle')
    .attr('class', 'dot nl fill-price')
    .attr('r', (p, i) => (i === path.length - 1 ? 6 : 3.5))
    .attr('cx', (p) => x(p.hpiGrowth))
    .attr('cy', (p) => y(p.overburdenMarketRent))
    .on('pointermove', (e: PointerEvent, p) => showTip(`<b>Netherlands, ${p.year}</b><br>Prices +${p.hpiGrowth}% since 2015<br>${p.overburdenMarketRent}% of market-rent tenants overburdened`, e.clientX, e.clientY))
    .on('pointerleave', hideTip)
  const first = path[0]
  const last = path.at(-1)!
  const jump = path.find((p, i) => i > 0 && p.overburdenMarketRent - path[i - 1].overburdenMarketRent > 10)
  g.append('text').attr('class', 'label-strong halo').attr('x', x(first.hpiGrowth) + 8).attr('y', y(first.overburdenMarketRent) + 14).text(`NL ${first.year}`)
  g.append('text').attr('class', 'label-strong halo').attr('x', x(last.hpiGrowth) + 10).attr('y', y(last.overburdenMarketRent) - 10).text(`Netherlands ${last.year}`)
  // the label sits left of its dot, unless the dot is too near the left edge for it to fit
  const jx = jump ? x(jump.hpiGrowth) : 0
  const flip = jx < 140
  if (jump) g.append('text').attr('class', 'note-text halo').attr('x', flip ? jx + 10 : jx - 10).attr('y', y(jump.overburdenMarketRent) + (flip ? 18 : 4)).attr('text-anchor', flip ? 'start' : 'end').text(`${jump.year}: step in the series`)
}
