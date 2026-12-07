// Visual 6, buying: prices against pay (the story's figure 1), mortgage rates, and the provinces.
import * as d3 from 'd3'
import { drawPrices, drawRatio } from '../story/charts'
import { endLabels, plot, tip, xTicks, yGrid } from './kit'
import { each } from './each'
import type { Data } from './main'
import type { V6 } from './types'

const $ = (id: string) => document.getElementById(id) as HTMLElement
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const monthName = (m: string) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`
const euro = (v: number) => `€${Math.round(v / 1000)}k`

export function drawV6(d: Partial<Data>) {
  each({
    prices: () => drawPrices($('chart-v6-prices'), d.affordability!),
    ratio: () => drawRatio($('chart-v6-ratio'), d.affordability!),
    rates: () => drawRates($('chart-v6-rates'), d.v6!),
    provinces: () => drawProvinceSlope($('chart-v6-provinces'), d.v6!),
  })
}

/** New-mortgage rates per month, the Netherlands against the euro area. */
export function drawRates(el: HTMLElement, d: V6) {
  const s = d.rates
  const { svg, g, iw, ih } = plot(el, 280, { t: 24, r: 92, b: 26, l: 36 })
  const t = (m: string) => Number(m.slice(0, 4)) + (Number(m.slice(5, 7)) - 1) / 12
  const x = d3.scaleLinear().domain([t(s[0].month), t(s.at(-1)!.month)]).range([0, iw])
  const y = d3.scaleLinear().domain([0, (d3.max(s, (r) => Math.max(r.nl ?? 0, r.ea ?? 0)) as number) * 1.08]).nice().range([ih, 0])
  const last = s.at(-1)!
  svg.attr('aria-label', `Interest on new mortgages for house purchase, ${monthName(s[0].month)} to ${monthName(last.month)}. In the Netherlands it fell to ${d.rateLow.value}% in ${monthName(d.rateLow.month)} and rose to ${d.rateHigh.value}% by ${monthName(d.rateHigh.month)}.`)
  yGrid(g, y, iw, y.ticks(5), (v) => `${v}%`)
  const yrs = d3.range(Math.ceil(t(s[0].month) / 5) * 5, t(last.month) + 0.01, 5)
  xTicks(g, x, ih, iw < 360 ? yrs.filter((_, i) => i % 2 === 0) : yrs)
  const series = [
    { key: 'ea', label: 'Euro area', colour: 'var(--muted-mark)', w: 1.5 },
    { key: 'nl', label: 'Netherlands', colour: 'var(--price)', w: 2.5 },
  ] as const
  for (const sr of series)
    g.append('path').datum(s.filter((r) => r[sr.key] != null)).attr('fill', 'none').attr('stroke', sr.colour).attr('stroke-width', sr.w).attr('d', d3.line<(typeof s)[number]>().x((r) => x(t(r.month))).y((r) => y(r[sr.key]!)))
  // one invisible hit strip per month carries the tooltip
  tip(
    g.append('g').selectAll('rect').data(s).join('rect').attr('x', (r) => x(t(r.month)) - iw / s.length / 2).attr('width', iw / s.length + 0.5).attr('y', 0).attr('height', ih).attr('fill', 'transparent'),
    (r) => `<b>${monthName(r.month)}</b><br>Netherlands <b>${r.nl ?? 'n/a'}%</b><br>Euro area ${r.ea ?? 'n/a'}%`,
  )
  endLabels(g, iw, series.map((sr) => ({ y: y(last[sr.key]!), text: sr.label, strong: sr.key === 'nl' })))
  for (const [p, dy, anchor] of [[d.rateLow, 18, 'middle'], [d.rateHigh, -10, 'middle']] as const) {
    g.append('circle').attr('cx', x(t(p.month))).attr('cy', y(p.value)).attr('r', 4).attr('fill', 'var(--price)')
    g.append('text').attr('class', 'note-text halo').attr('x', x(t(p.month))).attr('y', y(p.value) + dy).attr('text-anchor', anchor).text(`${monthName(p.month)}: ${p.value}%`)
  }
}

/** Average sale price per province in 2013 and 2025, one line each. */
export function drawProvinceSlope(el: HTMLElement, d: V6) {
  const s = d.provinces.filter((p) => p.p2013 && p.p2025)
  const hi = new Set([d.facts.fastest.name, d.facts.slowest.name])
  const narrow = el.clientWidth < 420
  const { svg, g, iw, ih } = plot(el, 380, { t: 28, r: narrow ? 128 : 200, b: 16, l: narrow ? 104 : 130 })
  const y = d3.scaleLinear().domain([(d3.min(s, (p) => p.p2013) as number) * 0.92, (d3.max(s, (p) => p.p2025) as number) * 1.02]).range([ih, 0])
  svg.attr('aria-label', `Average sale price per province, 2013 and 2025. Prices rose ${d.facts.fastest.growth} times in ${d.facts.fastest.name}, the most, and ${d.facts.slowest.growth} times in ${d.facts.slowest.name}, the least.`)
  for (const [xx, yr, anchor] of [[0, 2013, 'end'], [iw, 2025, 'start']] as const)
    g.append('text').attr('class', 'tick').attr('x', xx).attr('y', -12).attr('text-anchor', anchor === 'end' ? 'start' : 'end').text(yr)
  const ordered = [...s].sort((a, b) => Number(hi.has(a.name)) - Number(hi.has(b.name)))
  tip(
    g.append('g').selectAll('line').data(ordered).join('line')
      .attr('x1', 0).attr('x2', iw).attr('y1', (p) => y(p.p2013)).attr('y2', (p) => y(p.p2025))
      .attr('stroke', (p) => (hi.has(p.name) ? 'var(--price)' : 'var(--muted-mark)')).attr('stroke-width', (p) => (hi.has(p.name) ? 2.5 : 1.5)),
    (p) => `<b>${p.name}</b><br>2013 ${euro(p.p2013)}<br>2025 <b>${euro(p.p2025)}</b><br><span class="k">${p.growth} times</span>`,
  )
  // the start is labelled for the two highlighted provinces only; every province is named at the end
  const marked = s.filter((p) => hi.has(p.name))
  const left = d3Spread(marked.map((p) => y(p.p2013)))
  const right = d3Spread(s.map((p) => y(p.p2025)))
  g.append('g').selectAll('text').data(marked).join('text').attr('class', 'label-strong halo').attr('x', -8).attr('y', (_, i) => left[i] + 4).attr('text-anchor', 'end').text((p) => `${p.name} ${euro(p.p2013)}`)
  g.append('g').selectAll('text').data(s).join('text').attr('class', (p) => (hi.has(p.name) ? 'label-strong halo' : 'note-text halo')).attr('x', iw + 8).attr('y', (_, i) => right[i] + 4).text((p) => (narrow ? `${p.name} ×${p.growth}` : `${p.name} ${euro(p.p2025)} ×${p.growth}`))
}

// labels at both ends of the slope keep 14px apart
const d3Spread = (ys: number[]) => {
  const order = ys.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0])
  for (let k = 1; k < order.length; k++) if (order[k][0] - order[k - 1][0] < 14) order[k][0] = order[k - 1][0] + 14
  const out = [...ys]
  for (const [v, i] of order) out[i] = v
  return out
}
