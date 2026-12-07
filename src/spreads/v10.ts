// Visual 10, forecast: completions against the target, the time a new home takes, households to 2050.
import * as d3 from 'd3'
import { endLabels, fmt, plot, tip, xTicks, yGrid } from './kit'
import { each } from './each'
import type { Data } from './main'
import type { V10 } from './types'

const $ = (id: string) => document.getElementById(id) as HTMLElement
const k = (v: number) => (v ? `${v / 1000}k` : '0')

export function drawV10(d: Partial<Data>) {
  each({
    completions: () => drawCompletions($('chart-v10-completions'), d.v10!),
    lead: () => drawLeadTime($('chart-v10-lead'), d.v10!),
    households: () => drawHouseholds($('chart-v10-households'), d.v10!),
  })
}

/** New homes completed per year since 2015 against the 100,000 target. */
export function drawCompletions(el: HTMLElement, d: V10) {
  const s = d.completions
  const { svg, g, iw, ih } = plot(el, 220, { t: 24, r: 12, b: 26, l: 40 })
  const x = d3.scaleBand<number>().domain(s.map((r) => r.year)).range([0, iw]).paddingInner(0.25)
  const y = d3.scaleLinear().domain([0, d.target * 1.1]).range([ih, 0])
  const last = s.at(-1)!
  svg.attr('aria-label', `New homes completed per year, ${s[0].year} to ${last.year}, against a target of ${fmt(d.target)}: none reached it; ${fmt(last.homes)} in ${last.year}.`)
  yGrid(g, y, iw, [0, 25000, 50000, 75000, 100000], k)
  xTicks(g, (v) => x(v)! + x.bandwidth() / 2, ih, s.map((r) => r.year).filter((yr, i) => i % (iw < 360 ? 3 : 2) === 0 || yr === last.year))
  tip(
    g.append('g').selectAll('rect').data(s).join('rect').attr('x', (r) => x(r.year)!).attr('width', x.bandwidth()).attr('y', (r) => y(r.homes)).attr('height', (r) => ih - y(r.homes)).attr('rx', 2).attr('fill', 'var(--muted-mark)'),
    (r) => `<b>${r.year}</b><br>${fmt(r.homes)} new homes<br><span class="k">${fmt(d.target - r.homes)} short of ${fmt(d.target)}</span>`,
  )
  g.append('line').attr('class', 'target').attr('x1', 0).attr('x2', iw).attr('y1', y(d.target)).attr('y2', y(d.target))
  g.append('text').attr('class', 'label-strong halo').attr('x', iw).attr('y', y(d.target) - 8).attr('text-anchor', 'end').text(`Target: ${k(d.target)} a year`)
}

/** Median months from permit to completion, per quarter. */
export function drawLeadTime(el: HTMLElement, d: V10) {
  const s = d.leadTime
  const t = (q: string) => Number(q.slice(0, 4)) + (Number(q.slice(-1)) - 1) / 4
  const { svg, g, iw, ih } = plot(el, 200, { t: 20, r: 84, b: 26, l: 34 })
  const x = d3.scaleLinear().domain([t(s[0].quarter), t(s.at(-1)!.quarter)]).range([0, iw])
  const y = d3.scaleLinear().domain([0, d3.max(s, (r) => r.median)! * 1.15]).nice().range([ih, 0])
  svg.attr('aria-label', `Median time from building permit to completion of a new home: ${d.leadFirst} months in ${d.leadFirstYear}, ${d.leadLast} in ${d.leadLastYear}.`)
  yGrid(g, y, iw, y.ticks(3), String)
  const yrs = [...new Set(s.map((r) => Math.floor(t(r.quarter))))]
  xTicks(g, x, ih, yrs.filter((yr, i) => i % (iw < 360 ? 4 : 2) === 0))
  g.append('path').datum(s).attr('fill', 'none').attr('stroke', 'var(--price)').attr('stroke-width', 2).attr('d', d3.line<(typeof s)[number]>().x((r) => x(t(r.quarter))).y((r) => y(r.median)))
  tip(
    g.append('g').selectAll('circle').data(s).join('circle').attr('cx', (r) => x(t(r.quarter))).attr('cy', (r) => y(r.median)).attr('r', 2.5).attr('fill', 'var(--price)'),
    (r) => `<b>${r.quarter.replace('-', ' ')}</b><br>median ${r.median} months`,
  )
  endLabels(g, iw, [{ y: y(s.at(-1)!.median), text: `${s.at(-1)!.median} months`, strong: true }])
}

/** Single-person and multi-person households, forecast to 2050. */
export function drawHouseholds(el: HTMLElement, d: V10) {
  const s = d.households
  const { svg, g, iw, ih } = plot(el, 220, { t: 20, r: 120, b: 26, l: 40 })
  const x = d3.scaleLinear().domain(d3.extent(s, (r) => r.year) as [number, number]).range([0, iw])
  const y = d3.scaleLinear().domain([0, d3.max(s, (r) => Math.max(r.single, r.multi))! * 1.1]).nice().range([ih, 0])
  const g0 = d.singleShareOfGrowth
  svg.attr('aria-label', `Households forecast from ${g0.from} to ${g0.to}: ${fmt(g0.added)} more, ${Math.round(g0.share * 100)}% of them single people.`)
  yGrid(g, y, iw, y.ticks(4), (v) => (v ? `${v / 1e6}m` : '0'))
  xTicks(g, x, ih, [s[0].year, 2030, 2040, s.at(-1)!.year])
  const keys = [
    { key: 'single', label: 'One person', colour: 'var(--price)' },
    { key: 'multi', label: 'Two or more', colour: 'var(--muted-mark)' },
  ] as const
  for (const kk of keys) {
    g.append('path').datum(s).attr('fill', 'none').attr('stroke', kk.colour).attr('stroke-width', kk.key === 'single' ? 2.5 : 1.5).attr('d', d3.line<(typeof s)[number]>().x((r) => x(r.year)).y((r) => y(r[kk.key])))
  }
  tip(
    g.append('g').selectAll('rect').data(s).join('rect').attr('x', (r) => x(r.year) - iw / s.length / 2).attr('width', iw / s.length + 0.5).attr('y', 0).attr('height', ih).attr('fill', 'transparent'),
    (r) => `<b>${r.year}</b><br>One person <b>${fmt(r.single)}</b><br>Two or more ${fmt(r.multi)}`,
  )
  const last = s.at(-1)!
  endLabels(g, iw, keys.map((kk) => ({ y: y(last[kk.key]), text: kk.label, strong: kk.key === 'single' })))
}
