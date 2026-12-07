// Visual 1, introduction: density per municipality, the EU's densest countries, and the ship.
import * as d3 from 'd3'
import { fmt, plot, tip } from './kit'
import { each } from './each'
import type { Data } from './main'
import type { Geo, V1 } from './types'
import ship from './art/ship.svg?raw'

const $ = (id: string) => document.getElementById(id) as HTMLElement

export function drawV1(d: Partial<Data>) {
  const art = document.getElementById('art-v1')
  if (art && !art.firstChild) art.innerHTML = ship
  each({
    density: () => drawDensityMap($('chart-v1-density'), $('legend-v1-density'), d.v1!, d.geo!),
    eu: () => drawDensityEU($('chart-v1-eu'), d.v1!),
  })
}

/** People per km² of land per municipality, in quintile classes on the map ramp. */
export function drawDensityMap(el: HTMLElement, legendEl: HTMLElement, d: V1, geo: Geo) {
  el.replaceChildren()
  const width = Math.max(280, Math.min(el.clientWidth, 560))
  const height = Math.round(width * 1.12)
  const svg = d3.select(el).append('svg').attr('width', width).attr('height', height).attr('role', 'img')
  const values = Object.values(d.density).sort(d3.ascending)
  const q = d3.scaleQuantile<number>().domain(values).range([1, 2, 3, 4, 5])
  const bounds = q.quantiles().map(Math.round)
  svg.attr('aria-label', `People per km² of land per municipality, 1 January ${d.totals.year}: from ${fmt(values[0])} to ${fmt(values.at(-1)!)}, the middle municipality ${fmt(Math.round(d3.median(values)!))}.`)
  const proj = d3.geoMercator().fitExtent([[4, 4], [width - 4, height - 4]], geo.municipalities as d3.ExtendedFeatureCollection)
  const path = d3.geoPath(proj)
  tip(
    svg.append('g').selectAll('path').data(geo.municipalities.features).join('path')
      .attr('class', (f) => (d.density[f.id as string] == null ? 'muni none' : `muni r${q(d.density[f.id as string])}`))
      .attr('d', path as never),
    (f) => `<b>${f.properties.name}</b><br>${d.density[f.id as string] == null ? 'no figure' : `<b>${fmt(d.density[f.id as string])}</b> people per km²`}`,
  )
  svg.append('g').selectAll('path').data(geo.provinces.features).join('path').attr('class', 'region').attr('d', path as never)
  const labels = [`under ${fmt(bounds[0])}`, ...bounds.slice(0, -1).map((b, i) => `${fmt(b)}–${fmt(bounds[i + 1])}`), `${fmt(bounds.at(-1)!)}+`]
  legendEl.innerHTML =
    `<span class="stack"><span class="key-ramp">${labels.map((_, i) => `<i class="bg-r${i + 1}"></i>`).join('')}</span>` +
    `<span class="ramp-labels">${labels.map((l) => `<i>${l}</i>`).join('')}</span></span><span>people per km², fifths of municipalities</span>`
}

/** EU countries by population density on a log scale, the EU average as a rule. */
export function drawDensityEU(el: HTMLElement, d: V1) {
  const s = d.eu
  const named = new Set(['NL', 'BE', 'DE', 'FR', 'MT'])
  const { svg, g, iw, ih } = plot(el, 150, { t: 34, r: 16, b: 30, l: 16 })
  const x = d3.scaleLog().domain([d3.min(s, (c) => c.density)! * 0.8, d3.max(s, (c) => c.density)! * 1.2]).range([0, iw])
  const nl = s.find((c) => c.geo === 'NL')!
  svg.attr('aria-label', `Population density of the EU countries, ${d.densityYear}, log scale. The Netherlands has ${nl.density} people per km², number ${d.nlRank} of 27, against an EU average of ${d.euAverage}.`)
  const ticks = [20, 50, 100, 200, 500, 1000, 2000].filter((t) => t >= x.domain()[0] && t <= x.domain()[1])
  g.append('g').selectAll('line').data(ticks).join('line').attr('class', 'grid').attr('x1', x).attr('x2', x).attr('y1', 0).attr('y2', ih)
  g.append('g').selectAll('text').data(ticks).join('text').attr('class', 'tick').attr('x', x).attr('y', ih + 18).attr('text-anchor', 'middle').text(fmt)
  g.append('line').attr('class', 'axis').attr('x1', x(d.euAverage)).attr('x2', x(d.euAverage)).attr('y1', -6).attr('y2', ih)
  g.append('text').attr('class', 'note-text halo').attr('x', x(d.euAverage)).attr('y', -12).attr('text-anchor', 'middle').text(`EU ${d.euAverage}`)
  const cy = ih / 2
  tip(
    g.append('g').selectAll('circle').data(s).join('circle').attr('cx', (c) => x(c.density)).attr('cy', cy).attr('r', (c) => (c.geo === 'NL' ? 6 : 4.5))
      .attr('fill', (c) => (c.geo === 'NL' ? 'var(--price)' : 'var(--muted-mark)')).attr('fill-opacity', (c) => (c.geo === 'NL' ? 1 : 0.8)),
    (c) => `<b>${c.name}</b><br>${c.density} people per km²<br><span class="k">${d.densityYear}</span>`,
  )
  // labels alternate above and below the dots so neighbours do not collide
  // the Netherlands gets a row of its own above them
  const lab = s.filter((c) => named.has(c.geo) && c.geo !== 'NL').sort((a, b) => a.density - b.density)
  g.append('text').attr('class', 'label-strong halo').attr('x', x(nl.density)).attr('y', cy - 26).attr('text-anchor', 'middle').text(`Netherlands ${nl.density}`)
  lab.forEach((c, i) => {
    g.append('text').attr('class', 'note-text halo').attr('x', x(c.density)).attr('y', i % 2 ? cy - 12 : cy + 22).attr('text-anchor', 'middle').text(c.geo === 'NL' ? `Netherlands ${c.density}` : c.name)
  })
}
