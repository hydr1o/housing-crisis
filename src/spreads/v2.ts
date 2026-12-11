// Visual 2, construction: a century of new homes, today's pipeline, building costs, the lag from
// costs to starts, and the size of new homes.
import * as d3 from 'd3'
import { drawBuilding } from '../story/charts'
import { cssVar, endLabels, fmt, minus, pct1, plot, tip, xTicks, yGrid } from './kit'
import { each } from './each'
import type { Data } from './main'
import type { V2 } from './types'

const $ = (id: string) => document.getElementById(id) as HTMLElement
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const monthName = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`

export function drawV2(d: Partial<Data>) {
  each({
    built: () => drawBuilding($('chart-v2-built'), d.building!),
    pipeline: () => drawPipeline($('chart-v2-pipeline'), d.v2!),
    costs: () => drawCostStrips($('chart-v2-costs'), d.v2!),
    lag: () => drawLag($('chart-v2-lag'), d.v2!),
    sizes: () => drawSizes($('chart-v2-sizes'), d.v2!),
  })
}

/** Permits, starts and completions per year; reused by visual 3 with dated marks. */
export function drawPipeline(el: HTMLElement, d: V2, marks: { date: string; label: string }[] = []) {
  const s = d.pipeline
  // dated marks get a row each above the plot, so their labels never collide
  const top = marks.length ? 20 + 14 * marks.length : 34
  const { svg, g, iw, ih } = plot(el, 206 + top, { t: top, r: 104, b: 26, l: 46 })
  const x = d3.scaleLinear().domain(d3.extent(s, (r) => r.year) as [number, number]).range([0, iw])
  const y = d3.scaleLinear().domain([0, (d3.max(s, (r) => Math.max(r.permits, r.starts, r.completions)) as number) * 1.08]).nice().range([ih, 0])
  svg.attr('aria-label', `Permits, starts and completions of new homes per year, ${d.gap.from} to ${d.gap.to}. ${fmt(d.gap.permitted)} homes were permitted and ${fmt(d.gap.completed)} completed: ${fmt(d.gap.difference)} permitted but not finished.`)
  yGrid(g, y, iw, y.ticks(4), (v) => (v ? `${v / 1000}k` : '0'))
  xTicks(g, x, ih, iw < 360 ? [s[0].year, 2020, s.at(-1)!.year] : s.map((r) => r.year).filter((yr) => yr % 2 === 1 || yr === s.at(-1)!.year))
  marks.forEach((mk, i) => {
    const mx = x(Number(mk.date.slice(0, 4)) + (Number(mk.date.slice(5, 7) || 1) - 1) / 12)
    const ly = -10 - (marks.length - 1 - i) * 14
    g.append('line').attr('class', 'axis').attr('x1', mx).attr('x2', mx).attr('y1', ly + 4).attr('y2', ih)
    g.append('text').attr('class', 'note-text halo').attr('x', mx + 4).attr('y', ly).text(mk.label)
  })
  const series = [
    { key: 'permits', label: 'Permits', colour: 'var(--income)', dash: '4 3' },
    { key: 'starts', label: 'Starts', colour: 'var(--muted-mark)', dash: null },
    { key: 'completions', label: 'Completed', colour: 'var(--price)', dash: null },
  ] as const
  for (const sr of series) {
    const line = d3.line<(typeof s)[number]>().x((r) => x(r.year)).y((r) => y(r[sr.key]))
    g.append('path').datum(s).attr('fill', 'none').attr('stroke', sr.colour).attr('stroke-width', 2).attr('stroke-dasharray', sr.dash).attr('d', line)
  }
  const dots = g.append('g').selectAll('g').data(s).join('g')
  for (const sr of series)
    tip(
      dots.append('circle').attr('cx', (r) => x(r.year)).attr('cy', (r) => y(r[sr.key])).attr('r', 3).attr('fill', sr.colour),
      (r) => `<b>${r.year}</b><br>Permits ${fmt(r.permits)}<br>Starts ${fmt(r.starts)}<br>Completed <b>${fmt(r.completions)}</b>`,
    )
  const last = s.at(-1)!
  endLabels(g, iw, series.map((sr) => ({ y: y(last[sr.key]), text: sr.label, strong: sr.key === 'completions' })))
  if (!marks.length)
    g.append('text').attr('class', 'note-text halo').attr('x', 0).attr('y', -14).text(`Permits minus completions since ${d.gap.from}: ${fmt(d.gap.difference)}`)
}

/** Two one-row heatmaps on one monthly axis: year-on-year change in material and wage costs. */
export function drawCostStrips(el: HTMLElement, d: V2) {
  const s = d.costs.filter((r) => r.materialsYoY != null && r.wagesYoY != null)
  const { svg, g, iw } = plot(el, 182, { t: 34, r: 16, b: 60, l: 78 })
  const row = 34
  const x = d3.scaleBand<string>().domain(s.map((r) => r.month)).range([0, iw]).paddingInner(0)
  const max = d3.max(s, (r) => Math.max(Math.abs(r.materialsYoY!), Math.abs(r.wagesYoY!))) as number
  // some months fall, so the scale diverges around a grey "no change"
  const colour = d3.scaleDiverging<string>().domain([-max, 0, max]).interpolator(d3.piecewise(d3.interpolateLab, [cssVar('--private'), cssVar('--muted-mark'), cssVar('--r5')]))
  const peakOf = (key: 'materialsYoY' | 'wagesYoY', yr: string) => s.filter((r) => r.month.startsWith(yr)).reduce((a, b) => (b[key]! > a[key]! ? b : a))
  const pm = peakOf('materialsYoY', '2022')
  const pw = peakOf('wagesYoY', '2025')
  svg.attr('aria-label', `Year-on-year change in building material and wage costs per month, ${monthName(s[0].month)} to ${monthName(s.at(-1)!.month)}. Materials peaked at ${pct1(pm.materialsYoY!)} in ${monthName(pm.month)}; wages at ${pct1(pw.wagesYoY!)} in ${monthName(pw.month)}.`)
  const rows = [
    { key: 'materialsYoY', label: 'Materials', y: 0 },
    { key: 'wagesYoY', label: 'Wages', y: row + 6 },
  ] as const
  for (const rw of rows) {
    g.append('text').attr('class', 'label-strong').attr('x', -10).attr('y', rw.y + row / 2 + 4).attr('text-anchor', 'end').text(rw.label)
    tip(
      g.append('g').selectAll('rect').data(s).join('rect').attr('x', (r) => x(r.month)!).attr('width', Math.max(1, x.bandwidth() + 0.5)).attr('y', rw.y).attr('height', row).attr('fill', (r) => colour(r[rw.key]!)),
      (r) => `<b>${monthName(r.month)}</b><br>Materials ${pct1(r.materialsYoY!)}<br>Wages ${pct1(r.wagesYoY!)}<br><span class="k">change on a year earlier</span>`,
    )
  }
  const years = [...new Set(s.map((r) => r.month.slice(0, 4)))].filter((yr) => s.some((r) => r.month === `${yr}-01`))
  xTicks(g, (v) => x(`${v}-01`)! + 2, row * 2 + 6, years.map(Number).filter((yr, i) => iw > 420 || i % 2 === 0))
  const mx = (m: string) => x(m)! + x.bandwidth() / 2
  // on a narrow page the two peak labels take a row each
  g.append('text').attr('class', 'note-text halo').attr('x', mx(pm.month)).attr('y', iw < 420 ? -22 : -8).attr('text-anchor', 'middle').text(`${monthName(pm.month)}: ${pct1(pm.materialsYoY!)}`)
  g.append('text').attr('class', 'note-text halo').attr('x', Math.min(mx(pw.month), iw - 4)).attr('y', -8).attr('text-anchor', 'end').text(`wages ${monthName(pw.month)}: ${pct1(pw.wagesYoY!)}`)
  // the colour key, drawn from the same scale
  const kw = Math.min(180, iw * 0.45)
  const key = g.append('g').attr('transform', `translate(${iw - kw},${row * 2 + 48})`)
  const steps = d3.range(-1, 1.0001, 0.05)
  key.selectAll('rect').data(steps).join('rect').attr('x', (t) => ((t + 1) / 2) * kw).attr('width', kw / steps.length + 0.5).attr('height', 6).attr('fill', (t) => colour(t * max))
  for (const [t, label] of [[-1, `falling`], [0, '0'], [1, `rising`]] as const)
    key.append('text').attr('class', 'tick').attr('x', ((t + 1) / 2) * kw).attr('y', -4).attr('text-anchor', t < 0 ? 'start' : t > 0 ? 'end' : 'middle').text(label)
}

/** Correlation between cost changes and starts some months later, with the band chance alone would fill. */
export function drawLag(el: HTMLElement, d: V2) {
  const L = d.lag
  const { svg, g, iw, ih } = plot(el, 240, { t: 20, r: 16, b: 40, l: 46 })
  const x = d3.scaleBand<number>().domain(L.results.map((r) => r.lag)).range([0, iw]).paddingInner(0.35)
  const lim = Math.max(0.5, (d3.max(L.results, (r) => Math.abs(r.r)) as number) * 1.15)
  const y = d3.scaleLinear().domain([-lim, lim]).range([ih, 0])
  svg.attr('aria-label', lagSentence(d))
  g.append('rect').attr('x', 0).attr('width', iw).attr('y', y(L.band)).attr('height', y(-L.band) - y(L.band)).attr('fill', 'var(--band)')
  yGrid(g, y, iw, [-0.4, -0.2, 0, 0.2, 0.4].filter((t) => Math.abs(t) <= lim), (v) => minus(v, 1))
  g.append('line').attr('class', 'axis').attr('x1', 0).attr('x2', iw).attr('y1', y(0)).attr('y2', y(0))
  tip(
    g.append('g').selectAll('rect').data(L.results).join('rect')
      .attr('x', (r) => x(r.lag)!).attr('width', x.bandwidth())
      .attr('y', (r) => y(Math.max(0, r.r))).attr('height', (r) => Math.abs(y(r.r) - y(0)))
      .attr('fill', (r) => (r.lag === L.best.lag ? 'var(--price)' : 'var(--muted-mark)')),
    (r) => `<b>${r.lag} months later</b><br>r = ${minus(r.r)}<br><span class="k">${r.n} months compared</span>`,
  )
  xTicks(g, (v) => x(v)! + x.bandwidth() / 2, ih, [0, 6, 12, 18, 24])
  g.append('text').attr('class', 'tick').attr('x', iw / 2).attr('y', ih + 34).attr('text-anchor', 'middle').text('months after the cost change')
  const bx = x(L.best.lag)! + x.bandwidth() / 2
  g.append('text').attr('class', 'label-strong halo').attr('x', bx).attr('y', y(L.best.r) + (L.best.r < 0 ? 16 : -6)).attr('text-anchor', 'middle').text(`${L.best.lag} months: r = ${minus(L.best.r)}`)
  g.append('text').attr('class', 'note-text halo').attr('x', iw).attr('y', y(L.band) - 6).attr('text-anchor', 'end').text(`naive band ±${L.band.toFixed(2)}`)
  const sub = document.getElementById('sub-v2-lag')
  if (sub) sub.textContent = lagSentence(d)
}

export function lagSentence(d: V2) {
  const b = d.lag.best
  const { first, last } = d.lag.months
  const span = `${monthName(first)} to ${monthName(last)}`
  if (!d.lag.clear) return `No lag passed the chart's screening rule from 0 to 24 months, ${span}. Autocorrelation limits inference.`
  const dir = b.r < 0 ? 'negative' : 'positive'
  return `The strongest observed correlation is ${dir} at a ${b.lag}-month lag (r = ${minus(b.r)}, ${b.n} months, ${span}); this does not establish causation.`
}

/** Share of new homes per floor-area class per year: the small classes in colour, the rest grey. */
export function drawSizes(el: HTMLElement, d: V2) {
  const labels = d.sizes[0].classes.map((c) => c.label).filter((l) => d.sizes.some((y) => (y.classes.find((c) => c.label === l)?.share ?? 0) >= 0.5))
  const small = new Set(['under 50 m²', '50 to 75 m²'])
  const { svg, g, iw, ih } = plot(el, 260, { t: 16, r: 112, b: 26, l: 40 })
  const yrs = d.sizes.map((y) => y.year)
  const x = d3.scaleLinear().domain(d3.extent(yrs) as [number, number]).range([0, iw])
  const share = (yr: number, l: string) => d.sizes.find((y) => y.year === yr)!.classes.find((c) => c.label === l)!.share
  const y = d3.scaleLinear().domain([0, (d3.max(d.sizes.flatMap((y) => y.classes.map((c) => c.share))) as number) * 1.1]).nice().range([ih, 0])
  const first = yrs[0]
  const lastYr = yrs.at(-1)!
  const over = yrs.find((yr, i) => i > 0 && share(yr, '50 to 75 m²') > share(yr, '100 to 150 m²') && share(yrs[i - 1], '50 to 75 m²') <= share(yrs[i - 1], '100 to 150 m²'))
  svg.attr('aria-label', `Share of new homes by floor area, ${first} to ${lastYr}. Homes of 50 to 75 m² went from ${share(first, '50 to 75 m²')}% to ${share(lastYr, '50 to 75 m²')}%${over ? `, overtaking 100 to 150 m² in ${over}` : ''}.`)
  yGrid(g, y, iw, y.ticks(4), (v) => `${v}%`)
  xTicks(g, x, ih, yrs.filter((yr, i) => iw > 360 || i % 2 === 0))
  const ordered = [...labels].sort((a, b) => Number(small.has(a)) - Number(small.has(b)))
  for (const l of ordered) {
    const c = small.has(l) ? 'var(--price)' : 'var(--muted-mark)'
    g.append('path').datum(yrs).attr('fill', 'none').attr('stroke', c).attr('stroke-width', small.has(l) ? 2.5 : 1.5).attr('d', d3.line<number>().x(x).y((yr) => y(share(yr, l))))
    tip(
      g.append('g').selectAll('circle').data(yrs).join('circle').attr('cx', x).attr('cy', (yr) => y(share(yr, l))).attr('r', 3).attr('fill', c),
      (yr) => `<b>${yr}, ${l}</b><br>${share(yr, l)}% of new homes`,
    )
  }
  endLabels(g, iw, labels.map((l) => ({ y: y(share(lastYr, l)), text: l, strong: small.has(l) })), 14)
  if (over) {
    // one line on a wide page, two on a narrow one, so it stays clear of the axis labels
    const lines = iw < 360 ? [`${over}: 50 to 75 m²`, 'overtakes 100 to 150 m²'] : [`${over}: 50 to 75 m² overtakes 100 to 150 m²`]
    lines.forEach((t, i) => g.append('text').attr('class', 'note-text halo').attr('x', x(over) - 6).attr('y', y(share(over, '50 to 75 m²')) - 10 - (lines.length - 1 - i) * 14).attr('text-anchor', 'end').text(t))
  }
}
