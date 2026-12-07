// Visual 11, Woningdam: the land 384,000 homes need as a city and as a province, the city's and the
// province's land mix, and where such a city would rank.
import * as d3 from 'd3'
import { fmt, plot, tip } from './kit'
import { each } from './each'
import type { Data } from './main'
import type { V11 } from './types'

const $ = (id: string) => document.getElementById(id) as HTMLElement
const SHADES = ['var(--r5)', 'var(--r4)', 'var(--r3)', 'var(--r2)', 'var(--r1)', 'var(--muted-mark)']
const cityName = (n: string) => (n === "'s-Gravenhage" ? 'The Hague' : n)

export function drawV11(d: Partial<Data>) {
  each({
    area: () => drawAreaCompare($('chart-v11-area'), d.v11!),
    cities: () => drawCityRanking($('chart-v11-cities'), d.v11!),
    mix: () => drawLandMix($('chart-v11-mix'), d.v11!),
  })
}

/** Area-true squares on one baseline: the city at two densities, the lake, Flevoland and the province. */
export function drawAreaCompare(el: HTMLElement, d: V11) {
  const pending = d.markermeer.status === 'pending'
  const items = [
    { label: 'City, national density', km2: d.nl.cityKm2, fill: 'var(--price)', stroke: null },
    { label: 'City, Flevoland density', km2: d.flevoland.cityKm2, fill: 'var(--r3)', stroke: null },
    { label: `Markermeer${pending ? ' (unchecked)' : ''}`, km2: d.markermeer.value as number, fill: 'none', stroke: 'var(--ink-2)' },
    { label: 'Flevoland’s land', km2: d.flevolandLand, fill: 'var(--muted-mark)', stroke: null },
    { label: 'Province, national mix', km2: d.nl.provinceKm2, fill: 'none', stroke: 'var(--price)' },
  ]
  const width = Math.max(280, el.clientWidth)
  const narrow = width < 560
  const gap = 12
  const roots = items.map((i) => Math.sqrt(i.km2))
  const sum = d3.sum(roots)
  // horizontal on a wide page; one square per row, label beside it, on a narrow one
  const k = narrow ? Math.min((width - 150) / d3.max(roots)!, 4) : Math.min((width - gap * (items.length - 1)) / sum, 230 / d3.max(roots)!)
  const sides = roots.map((r) => r * k)
  // on a wide page a label that would run into the one before it drops to a second row
  const xs = sides.map((_, i) => d3.sum(sides.slice(0, i)) + gap * i)
  const ends = [-Infinity, -Infinity]
  const rowOf = items.map((it, i) => {
    const w = Math.max(it.label.length, 12) * 6.6
    const r = xs[i] >= ends[0] + 8 ? 0 : 1
    ends[r] = xs[i] + w
    return r
  })
  const rows = narrow ? 1 : d3.max(rowOf)! + 1
  const height = narrow ? d3.sum(sides) + gap * items.length : d3.max(sides)! + 46 + (rows - 1) * 40
  const { svg, g } = plot(el, height, { t: 0, r: 0, b: 0, l: 0 })
  svg.attr('aria-label', `Land needed for 384,000 homes: a city of ${d.nl.cityKm2} km² at national density or ${d.flevoland.cityKm2} km² at Flevoland’s, against the Markermeer’s ${d.markermeer.value} km² and Flevoland’s ${d.flevolandLand} km² of land; with the country’s mix of farmland and nature around it, a province of ${fmt(d.nl.provinceKm2)} km².`)
  let pos = 0
  const base = narrow ? 0 : d3.max(sides)!
  items.forEach((it, i) => {
    const s = sides[i]
    const x = narrow ? 0 : pos
    const y = narrow ? pos : base - s
    const sq = g.append('rect').attr('x', x).attr('y', y).attr('width', s).attr('height', s).attr('fill', it.fill).attr('stroke', it.stroke).attr('stroke-width', it.stroke ? 1.5 : null).attr('stroke-dasharray', it.stroke && it.label.startsWith('Markermeer') && pending ? '4 3' : null)
    tip(sq as never, () => `<b>${it.label}</b><br>${fmt(it.km2)} km²`)
    if (narrow) {
      g.append('text').attr('class', i === 0 ? 'label-strong' : 'note-text').attr('x', d3.max(sides)! + 12).attr('y', y + s / 2).text(it.label)
      g.append('text').attr('class', 'tick').attr('x', d3.max(sides)! + 12).attr('y', y + s / 2 + 16).text(`${fmt(it.km2)} km²`)
      pos += s + gap
    } else {
      const dy = rowOf[i] * 40
      g.append('text').attr('class', i === 0 ? 'label-strong' : 'note-text').attr('x', x).attr('y', base + 18 + dy).text(it.label)
      g.append('text').attr('class', 'tick').attr('x', x).attr('y', base + 36 + dy).text(`${fmt(it.km2)} km²`)
      pos += s + gap
    }
  })
}

/** The ten largest municipalities, with Woningdam as a range from 1.5 to the average people per home. */
export function drawCityRanking(el: HTMLElement, d: V11) {
  const rows = [
    ...d.cities.map((c) => ({ name: cityName(c.name), lo: c.people, hi: c.people, woningdam: false })),
    { name: 'Woningdam', lo: d.people[0], hi: d.people[1], woningdam: true },
  ].sort((a, b) => b.hi - a.hi)
  const { svg, g, iw } = plot(el, rows.length * 26 + 30, { t: 22, r: 70, b: 8, l: 110 })
  const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => r.hi)! * 1.02]).nice().range([0, iw])
  const y = d3.scaleBand<string>().domain(rows.map((r) => r.name)).range([0, rows.length * 26]).paddingInner(0.3)
  svg.attr('aria-label', `The ten largest municipalities by population, with Woningdam at ${fmt(d.people[0])} to ${fmt(d.people[1])} people: between number ${d.facts.rank[0]} and ${d.facts.rank[1]}.`)
  const ticks = x.ticks(iw < 320 ? 2 : 4)
  g.append('g').selectAll('line').data(ticks).join('line').attr('class', 'grid').attr('x1', x).attr('x2', x).attr('y1', 0).attr('y2', rows.length * 26)
  g.append('g').selectAll('text').data(ticks).join('text').attr('class', 'tick').attr('x', x).attr('y', -8).attr('text-anchor', 'middle').text((v) => (v ? `${v / 1000}k` : '0'))
  tip(
    g.append('g').selectAll('rect').data(rows).join('rect')
      .attr('x', (r) => (r.woningdam ? x(r.lo) : 0)).attr('width', (r) => (r.woningdam ? x(r.hi) - x(r.lo) : x(r.hi)))
      .attr('y', (r) => y(r.name)!).attr('height', y.bandwidth()).attr('rx', 2)
      .attr('fill', (r) => (r.woningdam ? 'var(--price)' : 'var(--muted-mark)')),
    (r) => (r.woningdam ? `<b>Woningdam</b><br>${fmt(r.lo)} to ${fmt(r.hi)} people<br><span class="k">1.5 to ${d.perHome.average} per home</span>` : `<b>${r.name}</b><br>${fmt(r.hi)} inhabitants`),
  )
  g.append('g').selectAll('text').data(rows).join('text').attr('class', (r) => (r.woningdam ? 'label-strong' : 'note-text')).attr('x', -10).attr('y', (r) => y(r.name)! + y.bandwidth() / 2 + 4).attr('text-anchor', 'end').text((r) => r.name)
}

/** Two 100% bars: what a full city is made of, and what the country's land is made of. */
export function drawLandMix(el: HTMLElement, d: V11) {
  const bars = [
    { title: 'A full city', mix: d.cityMix },
    { title: 'The country’s land', mix: d.provinceMix },
  ]
  const { svg, g, iw } = plot(el, 170, { t: 18, r: 4, b: 8, l: 4 })
  svg.attr('aria-label', bars.map((b) => `${b.title}: ${b.mix.map((m) => `${m.label.toLowerCase()} ${m.share}%`).join(', ')}`).join('. ') + '.')
  const x = d3.scaleLinear().domain([0, 100]).range([0, iw])
  bars.forEach((b, j) => {
    const y = j * 80
    g.append('text').attr('class', 'label-strong').attr('x', 0).attr('y', y - 6).text(b.title)
    let acc = 0
    b.mix.forEach((m, i) => {
      const x0 = x(acc)
      const w = x(acc + m.share) - x0
      acc += m.share
      const fill = j === 0 && i === 0 ? 'var(--price)' : SHADES[Math.min(i + (j === 0 ? 0 : 1), SHADES.length - 1)]
      tip(g.append('rect').attr('x', x0).attr('y', y).attr('width', Math.max(0, w - 1)).attr('height', 30).attr('fill', fill) as never, () => `<b>${m.label}</b><br>${m.share}% of ${b.title === 'A full city' ? 'a full city' : 'all land'}`)
      if (w > `${m.label} ${Math.round(m.share)}%`.length * 6.6 + 8) g.append('text').attr('class', 'tick').attr('x', x0 + 6).attr('y', y + 46).text(`${m.label} ${Math.round(m.share)}%`)
    })
  })
}
