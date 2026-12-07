// Visual 5, the shortage: Europe (the story's figure 7), two EU proxies, and young adults stuck at home.
import * as d3 from 'd3'
import { drawEurope } from '../story/charts'
import { endLabels, plot, tip, xTicks, yGrid } from './kit'
import { each } from './each'
import type { Data } from './main'
import type { V5 } from './types'

const $ = (id: string) => document.getElementById(id) as HTMLElement
const TITLES = { overcrowding: 'Overcrowded homes', overburden: 'Housing costs over 40% of income' }

export function drawV5(d: Partial<Data>) {
  each({
    people: () => drawPeopleGrid($('chart-v5-people'), d.v5!.youngStuck.value as number, d.v5!.youngStuck.status === 'pending'),
    europe: () => drawEurope($('chart-v5-europe'), d.europe!),
    proxies: () => drawProxies($('chart-v5-proxies'), d.v5!),
  })
}

/** Two small panels, NL against the EU average over time, each on its own scale. */
export function drawProxies(el: HTMLElement, d: V5) {
  const width = Math.max(280, el.clientWidth)
  const stacked = width < 560
  const panelW = stacked ? width : (width - 32) / 2
  const panelH = 190
  el.replaceChildren()
  const svg = d3.select(el).append('svg').attr('width', width).attr('height', stacked ? panelH * 2 + 24 : panelH).attr('role', 'img')
  const last = (p: V5['proxies'][number], geo: string) => p.series.find((s) => s.geo === geo)!.points.at(-1)!
  svg.attr('aria-label', d.proxies.map((p) => `${TITLES[p.measure]}: Netherlands ${last(p, 'NL').value}%, EU ${last(p, 'EU27_2020').value}% in ${last(p, 'NL').year}`).join('. ') + '.')
  d.proxies.forEach((p, i) => {
    const m = { t: 30, r: 96, b: 26, l: 34 }
    const g = svg.append('g').attr('transform', `translate(${(stacked ? 0 : i * (panelW + 32)) + m.l},${(stacked ? i * (panelH + 24) : 0) + m.t})`)
    const iw = panelW - m.l - m.r
    const ih = panelH - m.t - m.b
    const all = p.series.flatMap((s) => s.points)
    const x = d3.scaleLinear().domain(d3.extent(all, (q) => q.year) as [number, number]).range([0, iw])
    const y = d3.scaleLinear().domain([0, d3.max(all, (q) => q.value)! * 1.1]).nice().range([ih, 0])
    g.append('text').attr('class', 'label-strong').attr('x', -m.l).attr('y', -14).text(TITLES[p.measure])
    yGrid(g as never, y, iw, y.ticks(3), (v) => `${v}%`)
    const [x0, x1] = x.domain()
    xTicks(g as never, x, ih, [x0, Math.round((x0 + x1) / 2), x1])
    for (const s of p.series) {
      const nl = s.geo === 'NL'
      g.append('path').datum(s.points).attr('fill', 'none').attr('stroke', nl ? 'var(--price)' : 'var(--muted-mark)').attr('stroke-width', nl ? 2.5 : 1.5).attr('d', d3.line<{ year: number; value: number }>().x((q) => x(q.year)).y((q) => y(q.value)))
      tip(
        g.append('g').selectAll('circle').data(s.points).join('circle').attr('cx', (q) => x(q.year)).attr('cy', (q) => y(q.value)).attr('r', 2.5).attr('fill', nl ? 'var(--price)' : 'var(--muted-mark)') as never,
        (q: { year: number; value: number }) => `<b>${nl ? 'Netherlands' : 'EU'}, ${q.year}</b><br>${q.value}% of people`,
      )
    }
    endLabels(g as never, iw, p.series.map((s) => ({ y: y(s.points.at(-1)!.value), text: `${s.geo === 'NL' ? 'NL' : 'EU'} ${s.points.at(-1)!.value}%`, strong: s.geo === 'NL' })))
  })
}

/** A 10 by 10 grid of figures with the given share, rounded, filled in purple. */
export function drawPeopleGrid(el: HTMLElement, share: number, pending = false) {
  const n = Math.round(share)
  const width = Math.max(280, Math.min(el.clientWidth, 420))
  const cell = width / 10
  const { svg, g } = plot(el, cell * 10 * 1.25 + 4, { t: 2, r: 0, b: 2, l: 0 })
  svg.attr('aria-label', `${n} of 100 figures filled: ${share}% of young adults living with their parents want to move and cannot find a home${pending ? ' (source not yet checked)' : ''}.`)
  const people = g.selectAll('g').data(d3.range(100)).join('g').attr('transform', (i) => `translate(${(i % 10) * cell + cell / 2},${Math.floor(i / 10) * cell * 1.25})`)
  const fill = (i: number) => (i < n ? 'var(--price)' : 'var(--muted-mark)')
  people.append('circle').attr('cy', cell * 0.22).attr('r', cell * 0.15).attr('fill', fill)
  people.append('rect').attr('x', -cell * 0.2).attr('y', cell * 0.42).attr('width', cell * 0.4).attr('height', cell * 0.7).attr('rx', cell * 0.18).attr('fill', fill)
  tip(people as never, (i: number) => (i < n ? `<b>${n} in 100</b><br>want to move and cannot find a home` : `<b>${100 - n} in 100</b><br>not looking, or found a home`))
}
