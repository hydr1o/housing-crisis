// Visual 4, the grid: the large-user queue over small-consumer connections, homes connectable and
// waiting per operator, and the nitrogen and grid events on one time axis.
import * as d3 from 'd3'
import { fmt, plot, tip } from './kit'
import { each } from './each'
import type { Data } from './main'
import type { V4 } from './types'
import { listTimeline } from './v3'

const $ = (id: string) => document.getElementById(id) as HTMLElement
const unchecked = (status: string) => (status === 'pending' ? '<br><span class="k">source not yet checked</span>' : '')

export function drawV4(d: Partial<Data>) {
  each({
    queue: () => drawQueue($('chart-v4-queue'), d.v4!),
    operators: () => drawOperators($('chart-v4-operators'), d.v4!),
    timeline: () => drawDualTimeline($('chart-v4-timeline'), d.v4!),
    list: () => listTimeline($('timeline-v4'), d.v4!.tracks.grid),
  })
}

/** Two panels on one axis of periods: the large-user queue above, small-consumer connections below, each with its own scale. */
export function drawQueue(el: HTMLElement, d: V4) {
  const periods = d.queue.map((q) => q.period.slice(0, 4))
  const top = 150
  const bottom = 80
  const gap = 46
  const { svg, g, iw } = plot(el, top + gap + bottom + 64, { t: 24, r: 16, b: 40, l: 52 })
  const x = d3.scaleBand<string>().domain(periods).range([0, iw]).paddingInner(0.35).paddingOuter(0.1)
  const [lo, hi] = d.connections.yearly.value as number[]
  const h1 = d.connections.firstHalf2026.value as number
  const last = d.queue.at(-1)!
  svg.attr('aria-label', `Requests in the large-user offtake queue of the regional grid operators: ${d.queue.map((q) => `${fmt(q.requests)} in ${q.period}`).join(', ')}. Below, new small-consumer connections: ${fmt(lo)} to ${fmt(hi)} a year from 2022 to 2025, and ${fmt(h1)} in the first half of 2026.`)

  // upper panel: the queue
  const y1 = d3.scaleLinear().domain([0, d3.max(d.queue, (q) => q.requests)! * 1.1]).nice().range([top, 0])
  const t1 = y1.ticks(3)
  g.append('g').selectAll('line').data(t1).join('line').attr('class', 'grid').attr('x1', 0).attr('x2', iw).attr('y1', y1).attr('y2', y1)
  g.append('g').selectAll('text').data(t1).join('text').attr('class', 'tick').attr('x', -8).attr('y', (v) => y1(v) + 4).attr('text-anchor', 'end').text((v) => (v ? `${v / 1000}k` : '0'))
  g.append('text').attr('class', 'label-strong').attr('x', 0).attr('y', -10).text('Requests from large users in the queue')
  tip(
    g.append('g').selectAll('rect').data(d.queue).join('rect')
      .attr('x', (q) => x(q.period.slice(0, 4))!).attr('width', x.bandwidth())
      .attr('y', (q) => y1(q.requests)).attr('height', (q) => top - y1(q.requests))
      .attr('fill', (q) => (q === last ? 'var(--price)' : 'var(--muted-mark)')),
    (q) => `<b>${q.period === last.period ? '30 June 2026' : q.period}</b><br>${fmt(q.requests)} requests in the queue${unchecked(d.queueStatus)}`,
  )
  g.append('g').selectAll('text').data(d.queue).join('text').attr('class', (q) => (q === last ? 'label-strong' : 'tick'))
    .attr('x', (q) => x(q.period.slice(0, 4))! + x.bandwidth() / 2).attr('y', (q) => y1(q.requests) - 6).attr('text-anchor', 'middle').text((q) => fmt(q.requests))

  // lower panel: small-consumer connections, own scale
  const b0 = top + gap
  const y2 = d3.scaleLinear().domain([0, 120000]).range([b0 + bottom, b0])
  const t2 = [0, 50000, 100000]
  g.append('g').selectAll('line').data(t2).join('line').attr('class', 'grid').attr('x1', 0).attr('x2', iw).attr('y1', y2).attr('y2', y2)
  g.append('g').selectAll('text').data(t2).join('text').attr('class', 'tick').attr('x', -8).attr('y', (v) => y2(v) + 4).attr('text-anchor', 'end').text((v) => (v ? `${v / 1000}k` : '0'))
  g.append('text').attr('class', 'label-strong').attr('x', 0).attr('y', b0 - 20).text('New homes and small users connected')
  const x0 = x(periods[0])!
  const x1 = x(periods[3])! + x.bandwidth()
  tip(
    g.append('rect').attr('x', x0).attr('width', x1 - x0).attr('y', y2(hi)).attr('height', y2(lo) - y2(hi)).attr('fill', 'var(--income)') as never,
    () => `<b>2022 to 2025</b><br>${fmt(lo)} to ${fmt(hi)} new small-consumer connections a year<br><span class="k">a range; yearly values not given</span>${unchecked(d.connections.yearly.status)}`,
  )
  g.append('text').attr('class', 'note-text halo').attr('x', x0).attr('y', y2(hi) - 6).text(`${fmt(lo)} to ${fmt(hi)} a year`)
  const xh = x(periods[4])!
  tip(
    g.append('rect').attr('x', xh).attr('width', x.bandwidth()).attr('y', y2(h1)).attr('height', y2(0) - y2(h1)).attr('fill', 'none').attr('stroke', 'var(--income)').attr('stroke-width', 1.5) as never,
    () => `<b>January to June 2026</b><br>${fmt(h1)} new small-consumer connections<br><span class="k">half a year, not a yearly figure</span>${unchecked(d.connections.firstHalf2026.status)}`,
  )
  g.append('text').attr('class', 'tick').attr('x', xh + x.bandwidth() / 2).attr('y', y2(h1) - 6).attr('text-anchor', 'middle').text(fmt(h1))

  // the shared axis of periods
  const yb = b0 + bottom
  g.append('g').selectAll('text').data(periods).join('text').attr('class', 'tick').attr('x', (p) => x(p)! + x.bandwidth() / 2).attr('y', yb + 18).attr('text-anchor', 'middle').text((p) => p)
  g.append('text').attr('class', 'tick').attr('x', xh + x.bandwidth() / 2).attr('y', yb + 32).attr('text-anchor', 'middle').text('to June')
}

/** Homes per operator that can be connected and that wait, from the trade press; Liander's are not known. */
export function drawOperators(el: HTMLElement, d: V4) {
  const rows = [...d.operators, { name: 'Liander', registered: NaN, connectable: NaN, waiting: NaN, label: 'trade press', status: 'pending' }]
  const band = 58
  const { svg, g, iw } = plot(el, rows.length * band + 20, { t: 20, r: 60, b: 0, l: 66 })
  svg.attr('aria-label', `Homes registered with grid operators, as reported in the trade press: ${d.operators.map((o) => `${o.name}, ${fmt(o.connectable)} connectable and ${fmt(o.waiting)} waiting`).join('; ')}; Liander's figures are not known. At least ${fmt(d.waitingAtLeast)} homes wait.`)
  const x = d3.scaleLinear().domain([0, d3.max(d.operators, (o) => Math.max(o.connectable, o.waiting))!]).nice().range([0, iw])
  const ticks = x.ticks(iw < 300 ? 2 : 4)
  g.append('g').selectAll('line').data(ticks).join('line').attr('class', 'grid').attr('x1', x).attr('x2', x).attr('y1', 0).attr('y2', rows.length * band - 14)
  g.append('g').selectAll('text').data(ticks).join('text').attr('class', 'tick').attr('x', x).attr('y', -6).attr('text-anchor', 'middle').text((v) => (v ? `${v / 1000}k` : '0'))
  rows.forEach((r, i) => {
    const y = i * band
    g.append('text').attr('class', 'note-text').attr('x', -10).attr('y', y + 24).attr('text-anchor', 'end').text(r.name)
    if (Number.isNaN(r.waiting)) {
      g.append('text').attr('class', 'note-text').attr('x', 0).attr('y', y + 24).text('not known')
      return
    }
    const bars = [
      { k: 'connectable', v: r.connectable, fill: 'var(--muted-mark)', y: y + 4 },
      { k: 'waiting', v: r.waiting, fill: 'var(--price)', y: y + 24 },
    ]
    for (const b of bars) {
      tip(g.append('rect').attr('x', 0).attr('y', b.y).attr('width', x(b.v)).attr('height', 16).attr('fill', b.fill) as never, () => `<b>${r.name}</b><br>${fmt(b.v)} homes ${b.k}<br><span class="k">${r.label}</span>${unchecked(r.status)}`)
      g.append('text').attr('class', b.k === 'waiting' ? 'label-strong' : 'tick').attr('x', x(b.v) + 6).attr('y', b.y + 12).text(i === 0 ? `${fmt(b.v)} ${b.k}` : fmt(b.v))
    }
  })
}

/** Nitrogen and grid events on one time axis, two rows, 2019 to 2035. */
export function drawDualTimeline(el: HTMLElement, d: V4) {
  const tracks = [
    { name: 'Nitrogen', events: d.tracks.nitrogen, fill: 'var(--ink-2)' },
    { name: 'Grid', events: d.tracks.grid, fill: 'var(--price)' },
  ]
  const { svg, g, iw } = plot(el, 150, { t: 28, r: 16, b: 34, l: 70 })
  const x = d3.scaleTime().domain([new Date(2019, 0, 1), new Date(2036, 0, 1)]).range([0, iw])
  const day = d3.timeFormat('%-d %B %Y')
  svg.attr('aria-label', `A time axis from 2019 to 2035 with ${tracks[0].events.length} nitrogen events and ${tracks[1].events.length} grid events. The nitrogen rulings start in 2019; the grid events crowd into 2025 and 2026; relief from TenneT's high-voltage expansion is planned for 2033 to 2035.`)
  const years = d3.range(2019, 2037, iw < 400 ? 4 : 2)
  g.append('g').selectAll('line').data(years).join('line').attr('class', 'grid').attr('x1', (yr) => x(new Date(yr, 0, 1))).attr('x2', (yr) => x(new Date(yr, 0, 1))).attr('y1', 0).attr('y2', 88)
  g.append('g').selectAll('text').data(years).join('text').attr('class', 'tick').attr('x', (yr) => x(new Date(yr, 0, 1))).attr('y', 106).attr('text-anchor', 'middle').text(String)
  // today
  const now = x(new Date(2026, 11, 7))
  g.append('line').attr('class', 'axis').attr('x1', now).attr('x2', now).attr('y1', -10).attr('y2', 88)
  g.append('text').attr('class', 'note-text halo').attr('x', now + 4).attr('y', -12).text('today')
  tracks.forEach((t, i) => {
    const y = 20 + i * 48
    g.append('text').attr('class', 'label-strong').attr('x', -10).attr('y', y + 4).attr('text-anchor', 'end').text(t.name)
    g.append('line').attr('class', 'axis').attr('x1', 0).attr('x2', iw).attr('y1', y).attr('y2', y)
    tip(
      g.append('g').selectAll('circle').data(t.events).join('circle')
        .attr('cx', (e) => x(new Date(e.date))).attr('cy', y).attr('r', 5)
        .attr('fill', t.fill).attr('fill-opacity', 0.75).attr('stroke', 'var(--paper)'),
      (e) => `<b>${day(new Date(e.date))}</b><br>${e.label}${unchecked(e.status)}`,
    )
  })
  const tennet = d.tracks.grid.find((e) => e.date.startsWith('2033'))
  if (tennet) {
    const x0 = x(new Date(2033, 0, 1))
    const x1 = x(new Date(2036, 0, 1))
    g.append('rect').attr('x', x0).attr('width', x1 - x0).attr('y', 63).attr('height', 10).attr('rx', 2).attr('fill', 'var(--price)').attr('fill-opacity', 0.35)
    g.append('text').attr('class', 'note-text halo').attr('x', x1).attr('y', 90).attr('text-anchor', 'end').text('TenneT expansion')
  }
  g.append('text').attr('class', 'note-text halo').attr('x', x(new Date(2019, 4, 29))).attr('y', 6).text('PAS struck down')
}
