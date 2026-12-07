// Visual 9, the map: years of income per municipality (the story's figure 3), prices in three years
// on one scale, rent increases per region, and where people move (the story's network).
import * as d3 from 'd3'
import { drawMap, drawProvinces } from '../story/charts'
import { drawNetwork } from '../story/network'
import { fmt, plot, tip } from './kit'
import { each } from './each'
import type { Data } from './main'
import type { Geo, V9 } from './types'

const $ = (id: string) => document.getElementById(id) as HTMLElement
const BREAKS = [200000, 300000, 400000, 500000]
const LABELS = ['<€200k', '€200–300k', '€300–400k', '€400–500k', '€500k+']

export function drawV9(d: Partial<Data>) {
  each({
    map: () => drawMap($('chart-v9-map'), $('legend-v9-map'), d.map!, d.geo!),
    provinces: () => drawProvinces($('chart-v9-provinces'), d.map!),
    prices: () => drawPriceMultiples($('chart-v9-prices'), $('legend-v9-prices'), d.v9!, d.geo!),
    rent: () => drawRentRegions($('chart-v9-rent'), d.v9!),
    moves: () => drawNetwork($('chart-v9-moves'), $('seg-v9-moves'), $('legend-v9-moves'), d.moves!),
  })
}

/** Three maps on one price scale: the average sale price per 2025 municipality in each year. */
export function drawPriceMultiples(el: HTMLElement, legendEl: HTMLElement, d: V9, geo: Geo) {
  el.replaceChildren()
  const width = Math.max(280, el.clientWidth)
  const gap = width < 500 ? 6 : 16
  const mw = (width - gap * 2) / 3
  const mh = Math.round(mw * 1.12)
  const svg = d3.select(el).append('svg').attr('width', width).attr('height', mh + 24).attr('role', 'img')
  const f = d.facts
  svg.attr('aria-label', `Average sale price of a home per municipality in ${d.years.join(', ')}, on one scale. The middle municipality went from €${fmt(f[d.years[0]].median)} to €${fmt(f[d.years[2]].median)}; municipalities at €400,000 or more went from ${f[d.years[0]].over400} to ${f[d.years[2]].over400}.`)
  const proj = d3.geoMercator().fitExtent([[2, 2], [mw - 2, mh - 2]], geo.municipalities as d3.ExtendedFeatureCollection)
  const path = d3.geoPath(proj)
  const cls = (v: number | null) => (v == null ? 'muni none' : `muni r${d3.bisectRight(BREAKS, v) + 1}`)
  d.years.forEach((yr, i) => {
    const g = svg.append('g').attr('transform', `translate(${i * (mw + gap)},22)`)
    g.append('text').attr('class', 'label-strong').attr('x', 2).attr('y', -8).text(i === d.years.length - 1 ? `${yr}, the latest` : String(yr))
    tip(
      g.append('g').selectAll('path').data(geo.municipalities.features).join('path').attr('class', (ft) => cls(d.prices[ft.id as string]?.[i] ?? null)).attr('d', path as never),
      (ft) => {
        const v = d.prices[ft.id as string]?.[i] ?? null
        return `<b>${ft.properties.name}, ${yr}</b><br>${v == null ? 'No price under this municipality’s 2025 code' : `Average sale price <b>€${fmt(v)}</b>`}`
      },
    )
    g.append('g').selectAll('path').data(geo.provinces.features).join('path').attr('class', 'region').attr('stroke-width', 0.6).attr('d', path as never)
  })
  legendEl.innerHTML =
    `<span class="stack"><span class="key-ramp">${LABELS.map((_, i) => `<i class="bg-r${i + 1}"></i>`).join('')}</span>` +
    `<span class="ramp-labels">${LABELS.map((l) => `<i>${l}</i>`).join('')}</span></span>` +
    `<span>average sale price</span><span><i class="key-block bg-none"></i>no price for the 2025 municipality</span>`
}

/** The latest yearly rent increase per province and big city, sorted, against the national figure. */
export function drawRentRegions(el: HTMLElement, d: V9) {
  const s = d.rent
  const { svg, g, iw } = plot(el, s.length * 22 + 48, { t: 26, r: 40, b: 22, l: 118 })
  const lo = d3.min(s, (r) => r.increase) as number
  const hi = d3.max(s, (r) => r.increase) as number
  const x = d3.scaleLinear().domain([lo - 0.3, hi + 0.2]).range([0, iw])
  const y = d3.scaleBand<string>().domain(s.map((r) => r.region)).range([0, s.length * 22]).paddingInner(0.2)
  const yr = s[0].year
  svg.attr('aria-label', `Rent increase on 1 July ${yr} by province and big city: from ${hi}% in ${s[0].region} to ${lo}% in ${s.at(-1)!.region}; ${d.rentNL}% nationally.`)
  const ticks = x.ticks(4)
  g.append('g').selectAll('line').data(ticks).join('line').attr('class', 'grid').attr('x1', x).attr('x2', x).attr('y1', 0).attr('y2', s.length * 22)
  g.append('g').selectAll('text').data(ticks).join('text').attr('class', 'tick').attr('x', x).attr('y', -8).attr('text-anchor', 'middle').text((v) => `${v}%`)
  if (d.rentNL != null) {
    g.append('line').attr('class', 'axis').attr('x1', x(d.rentNL)).attr('x2', x(d.rentNL)).attr('y1', -2).attr('y2', s.length * 22)
    g.append('text').attr('class', 'note-text halo').attr('x', x(d.rentNL) + 4).attr('y', s.length * 22 + 2).attr('dominant-baseline', 'hanging').text(`national ${d.rentNL}%`)
  }
  const cy = (r: (typeof s)[number]) => y(r.region)! + y.bandwidth() / 2
  tip(
    g.append('g').selectAll('circle').data(s).join('circle').attr('cx', (r) => x(r.increase)).attr('cy', cy).attr('r', 5).attr('fill', (r) => (r.city ? 'var(--price)' : 'var(--muted-mark)')),
    (r) => `<b>${r.region}</b><br>Rent increase ${r.increase}%<br><span class="k">1 July ${r.year}</span>`,
  )
  g.append('g').selectAll('text.n').data(s).join('text').attr('class', (r) => (r.city ? 'label-strong' : 'note-text')).attr('x', -10).attr('y', (r) => cy(r) + 4).attr('text-anchor', 'end').text((r) => r.region)
}
