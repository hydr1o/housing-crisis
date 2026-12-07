// Visual 8, rent: sixty years of rises, rises by type of rental, what housing costs take, and what
// followed the 2024 rent law. The text network of parliament's motions sits on its own spread.
import * as d3 from 'd3'
import { drawTextNet } from '../story/textnet'
import { endLabels, fmt, plot, tip, xTicks, yGrid } from './kit'
import { each } from './each'
import type { Data } from './main'
import type { V8 } from './types'

const $ = (id: string) => document.getElementById(id) as HTMLElement

export function drawV8(d: Partial<Data>) {
  each({
    index: () => drawRentIndex($('chart-v8-index'), d.v8!),
    types: () => drawRentByType($('chart-v8-types'), d.v8!),
    burden: () => drawBurden($('chart-v8-burden'), d.v8!),
    landlords: () => drawPrivateLandlords($('chart-v8-landlords'), d.v8!),
    reactions: () => drawReactions($('chart-v8-reactions'), d.v8!),
  })
}

export function drawV8Text(d: Partial<Data>) {
  drawTextNet($('chart-v8-text'), $('seg-v8-text'), $('legend-v8-text'), d['text-network']!)
}

/** Rent since 1959 against consumer prices since 1996, in the frame of figure 6.1. */
export function drawRentIndex(el: HTMLElement, d: V8) {
  const s = d.rentIndex
  const { svg, g, iw, ih } = plot(el, 330, { t: 16, r: 142, b: 26, l: 48 })
  const x = d3.scaleLinear().domain(d3.extent(s, (r) => r.year) as [number, number]).range([0, iw])
  const y = d3.scaleLinear().domain([0, (d3.max(s, (r) => r.rent) as number) * 1.06]).nice().range([ih, 0])
  const last = s.at(-1)!
  svg.attr('aria-label', `Rents rose every year since 1959: an index of ${Math.round(last.rent)} in ${last.year} (1959 = 100). Since 1996 rents rose ${d.since1996.rentPct}% and consumer prices ${d.since1996.cpiPct}%.`)
  yGrid(g, y, iw, y.ticks(5), fmt)
  xTicks(g, x, ih, iw < 360 ? [1959, 1990, last.year] : [1959, 1970, 1980, 1990, 2000, 2010, 2020, last.year])
  g.append('line').attr('class', 'axis').attr('x1', 0).attr('x2', iw).attr('y1', y(100)).attr('y2', y(100))
  const cpi = s.filter((r) => r.cpi != null)
  g.append('path').datum(cpi).attr('fill', 'none').attr('stroke', 'var(--cpi)').attr('stroke-width', 2).attr('stroke-dasharray', '5 4').attr('d', d3.line<(typeof s)[number]>().x((r) => x(r.year)).y((r) => y(r.cpi!)))
  g.append('path').datum(s).attr('fill', 'none').attr('stroke', 'var(--price)').attr('stroke-width', 2.5).attr('d', d3.line<(typeof s)[number]>().x((r) => x(r.year)).y((r) => y(r.rent)))
  tip(
    g.append('g').selectAll('rect').data(s).join('rect').attr('x', (r) => x(r.year) - iw / s.length / 2).attr('width', iw / s.length + 0.5).attr('y', 0).attr('height', ih).attr('fill', 'transparent'),
    (r) => `<b>${r.year}</b><br>Rent index <b>${fmt(Math.round(r.rent))}</b>${r.cpi != null ? `<br>Consumer prices, from rent’s 1996 level ${fmt(Math.round(r.cpi))}` : ''}`,
  )
  const lastCpi = cpi.at(-1)!
  endLabels(g, iw, [
    { y: y(last.rent), text: `Rent ${fmt(Math.round(last.rent))}`, strong: true },
    { y: y(lastCpi.cpi!), text: 'Consumer prices' },
  ])
  const r96 = s.find((r) => r.year === 1996)!
  g.append('circle').attr('cx', x(1996)).attr('cy', y(r96.rent)).attr('r', 3.5).attr('fill', 'var(--ink-2)')
  g.append('text').attr('class', 'note-text halo').attr('x', x(1996) - 8).attr('y', y(r96.rent) - 10).attr('text-anchor', 'end').text('1996: the lines part')
}

/** Yearly rent increase by type of rental since 2015. */
export function drawRentByType(el: HTMLElement, d: V8) {
  const s = d.byType
  const { svg, g, iw, ih } = plot(el, 200, { t: 16, r: 152, b: 26, l: 48 })
  const x = d3.scaleLinear().domain(d3.extent(s, (r) => r.year) as [number, number]).range([0, iw])
  const keys = [
    { key: 'social', label: 'Housing associations', colour: 'var(--muted-mark)' },
    { key: 'otherRegulated', label: 'Other landlords, regulated', colour: 'var(--income)' },
    { key: 'free', label: 'Liberalised', colour: 'var(--price)' },
  ] as const
  const y = d3.scaleLinear().domain([0, (d3.max(s, (r) => Math.max(...keys.map((k) => r[k.key] ?? 0))) as number) * 1.1]).nice().range([ih, 0])
  const last = s.at(-1)!
  svg.attr('aria-label', `Yearly rent increase by type of rental, ${s[0].year} to ${last.year}. In ${last.year}: housing associations ${last.social}%, other regulated ${last.otherRegulated}%, liberalised ${last.free}%.`)
  yGrid(g, y, iw, y.ticks(3), (v) => `${v}%`)
  xTicks(g, x, ih, s.map((r) => r.year).filter((yr) => yr % (iw < 360 ? 4 : 2) === 0 || yr === last.year))
  for (const k of keys) {
    const pts = s.filter((r) => r[k.key] != null)
    g.append('path').datum(pts).attr('fill', 'none').attr('stroke', k.colour).attr('stroke-width', k.key === 'free' ? 2.5 : 1.5).attr('d', d3.line<(typeof s)[number]>().x((r) => x(r.year)).y((r) => y(r[k.key]!)))
    tip(
      g.append('g').selectAll('circle').data(pts).join('circle').attr('cx', (r) => x(r.year)).attr('cy', (r) => y(r[k.key]!)).attr('r', 3).attr('fill', k.colour),
      (r) => `<b>${r.year}</b><br>Housing associations ${r.social}%<br>Other landlords, regulated ${r.otherRegulated}%<br>Liberalised <b>${r.free}%</b>`,
    )
  }
  endLabels(g, iw, keys.map((k) => ({ y: y(last[k.key]!), text: k.label, strong: k.key === 'free' })), 14)
}

/** Median share of disposable income spent on housing, by tenure. */
export function drawBurden(el: HTMLElement, d: V8) {
  const s = d.burden
  // on a narrow screen each label sits above its bar instead of beside it
  const narrow = el.clientWidth < 480
  const row = narrow ? 46 : 34
  const { svg, g, iw } = plot(el, s.length * row + 10, { t: narrow ? 16 : 4, r: 48, b: 6, l: narrow ? 0 : 210 })
  const x = d3.scaleLinear().domain([0, d3.max(s, (b) => b.share) as number]).range([0, iw])
  const y = d3.scaleBand<string>().domain(s.map((b) => b.group)).range([0, s.length * row]).paddingInner(narrow ? 0.55 : 0.3)
  const hi = (b: (typeof s)[number]) => b.group.includes('private')
  svg.attr('aria-label', `Median share of disposable income spent on housing, ${d.burdenYear}: ${s.map((b) => `${b.group.toLowerCase()} ${b.share}%`).join(', ')}.`)
  tip(
    g.append('g').selectAll('rect').data(s).join('rect').attr('x', 0).attr('y', (b) => y(b.group)!).attr('height', y.bandwidth()).attr('width', (b) => x(b.share)).attr('rx', 2).attr('fill', (b) => (hi(b) ? 'var(--price)' : 'var(--muted-mark)')),
    (b) => `<b>${b.group}</b><br>${b.share}% of disposable income<br><span class="k">median, ${d.burdenYear}</span>`,
  )
  g.append('g').selectAll('text').data(s).join('text').attr('class', (b) => (hi(b) ? 'label-strong' : 'note-text'))
    .attr('x', narrow ? 0 : -10).attr('y', (b) => (narrow ? y(b.group)! - 6 : y(b.group)! + y.bandwidth() / 2 + 4)).attr('text-anchor', narrow ? 'start' : 'end').text((b) => b.group)
  g.append('g').selectAll('text.v').data(s).join('text').attr('class', 'tick').attr('x', (b) => x(b.share) + 6).attr('y', (b) => y(b.group)! + y.bandwidth() / 2 + 4).text((b) => `${b.share}%`)
}

/** Rental homes owned by landlords other than housing associations, on 1 January of each year. */
export function drawPrivateLandlords(el: HTMLElement, d: V8) {
  const s = d.privateLandlords
  const law = Number(d.law.date.slice(0, 4))
  const { svg, g, iw, ih } = plot(el, 220, { t: 30, r: 12, b: 26, l: 48 })
  const x = d3.scaleBand<number>().domain(s.map((r) => r.year)).range([0, iw]).paddingInner(0.25)
  const y = d3.scaleLinear().domain([0, (d3.max(s, (r) => r.homes) as number) * 1.1]).nice().range([ih, 0])
  const peak = s.reduce((a, b) => (b.homes > a.homes ? b : a))
  const last = s.at(-1)!
  svg.attr('aria-label', `Rental homes owned by landlords other than housing associations on 1 January, ${s[0].year} to ${last.year}: from ${fmt(s[0].homes)} to ${fmt(peak.homes)} in ${peak.year}, then ${fmt(last.homes)} in ${last.year}, the first count after the rent law of July ${law}.`)
  yGrid(g, y, iw, y.ticks(4), (v) => (v ? `${v / 1e6}m` : '0'))
  xTicks(g, (v) => x(v)! + x.bandwidth() / 2, ih, s.map((r) => r.year).filter((yr, i) => i % (iw < 360 ? 4 : 2) === 0 || yr === last.year))
  tip(
    g.append('g').selectAll('rect').data(s).join('rect').attr('x', (r) => x(r.year)!).attr('width', x.bandwidth()).attr('y', (r) => y(r.homes)).attr('height', (r) => ih - y(r.homes)).attr('rx', 2).attr('fill', (r) => (r.year > law ? 'var(--price)' : 'var(--muted-mark)')),
    (r) => `<b>1 January ${r.year}</b><br>${fmt(r.homes)} homes`,
  )
  const lx = x(law)! + x.bandwidth() + (x.step() - x.bandwidth()) / 2
  g.append('line').attr('class', 'target').attr('x1', lx).attr('x2', lx).attr('y1', -6).attr('y2', ih)
  g.append('text').attr('class', 'note-text halo').attr('x', lx - 6).attr('y', -12).attr('text-anchor', 'end').text(`rent law, July ${law}`)
}

/** Reactions per listing on Pararius, a figure still marked while its source is unchecked. */
export function drawReactions(el: HTMLElement, d: V8) {
  const s = d.reactions
  const t = (p: string) => Number(p.slice(0, 4)) + (Number(p.slice(-1)) - 1) / 4
  const pending = s.some((r) => r.status === 'pending')
  const { svg, g, iw, ih } = plot(el, pending ? 214 : 200, { t: pending ? 44 : 30, r: 16, b: 26, l: 36 })
  const x = d3.scaleLinear().domain([t(s[0].period), t(s.at(-1)!.period)]).range([0, iw])
  const y = d3.scaleLinear().domain([0, (d3.max(s, (r) => r.value) as number) * 1.15]).nice().range([ih, 0])
  const law = Number(d.law.date.slice(0, 4)) + (Number(d.law.date.slice(5, 7)) - 1) / 12
  svg.attr('aria-label', `Reactions per rental listing on Pararius: ${s.map((r) => `${r.value} in ${r.period}`).join(', ')}${pending ? ' (source not yet checked)' : ''}.`)
  yGrid(g, y, iw, y.ticks(3), String)
  xTicks(g, x, ih, [...new Set(s.map((r) => Math.floor(t(r.period))))])
  g.append('path').datum(s).attr('fill', 'none').attr('stroke', 'var(--price)').attr('stroke-width', 2).attr('stroke-dasharray', pending ? '3 3' : null).attr('d', d3.line<(typeof s)[number]>().x((r) => x(t(r.period))).y((r) => y(r.value)))
  tip(
    g.append('g').selectAll('circle').data(s).join('circle').attr('cx', (r) => x(t(r.period))).attr('cy', (r) => y(r.value)).attr('r', 3.5).attr('fill', 'var(--price)'),
    (r) => `<b>${r.period}</b><br>${r.value} reactions per listing${r.status === 'pending' ? '<br><span class="k">source not yet checked</span>' : ''}`,
  )
  g.append('line').attr('class', 'axis').attr('x1', x(law)).attr('x2', x(law)).attr('y1', -6).attr('y2', ih)
  g.append('text').attr('class', 'note-text halo').attr('x', x(law) - 6).attr('y', -12).attr('text-anchor', 'end').text('rent law, 1 July 2024')
  // a row above the law's label, so the chart's one pending marker stays readable
  if (pending) g.append('text').attr('class', 'note-text halo').attr('x', 0).attr('y', -28).text('source not yet checked')
}
