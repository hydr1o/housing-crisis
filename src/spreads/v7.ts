// Visual 7, social housing: who owns the homes (the story's figure 4) and the queue at the door.
import * as d3 from 'd3'
import { drawShares, drawTreemap } from '../story/charts'
import { plot, tip } from './kit'
import { each } from './each'
import type { Data } from './main'
import type { V7 } from './types'

const $ = (id: string) => document.getElementById(id) as HTMLElement

export function drawV7(d: Partial<Data>) {
  each({
    tree: () => drawTreemap($('chart-v7-tree'), d.tenure!),
    shares: () => drawShares($('chart-v7-shares'), d.tenure!),
    queue: () => drawDoorQueue($('chart-v7-queue'), d.v7!),
  })
}

/** One figure per year of waiting, growing from a child to an adult, in line for one door. */
export function drawDoorQueue(el: HTMLElement, d: V7) {
  const w = d.waitLatest
  const n = Math.ceil(w.value)
  const { svg, g, iw, ih } = plot(el, 190, { t: 30, r: 8, b: 24, l: 8 })
  const pending = w.status === 'pending'
  svg.attr('aria-label', `A queue of ${n} figures at a door, one per year of waiting: the average wait for a housing association home in the Amsterdam region was ${w.value} years in ${w.period}${pending ? ' (source not yet checked)' : ''}.`)
  const doorW = 46
  const step = (iw - doorW - 16) / n
  const x = (i: number) => iw - doorW - 16 - step * (i + 0.5) // the first in line stands at the door
  const scale = d3.scaleLinear().domain([n - 1, 0]).range([0.5, 1]) // the longest waiter is the tallest
  const H = ih
  g.append('rect').attr('x', iw - doorW).attr('y', 0).attr('width', doorW).attr('height', H).attr('rx', 3).attr('fill', 'none').attr('stroke', 'var(--ink-2)').attr('stroke-width', 1.5)
  g.append('circle').attr('cx', iw - doorW + 9).attr('cy', H * 0.55).attr('r', 3).attr('fill', 'var(--ink-2)')
  const people = g.append('g').selectAll('g').data(d3.range(n)).join('g').attr('transform', (i) => `translate(${x(i)},${H})`)
  const body = (i: number) => H * 0.92 * scale(i)
  const bw = (i: number) => Math.min(step * 0.42, body(i) * 0.22) // narrow enough that neighbours never touch
  const hr = (i: number) => Math.min(step * 0.24, body(i) * 0.1)
  people.append('circle').attr('cx', 0).attr('cy', (i) => -body(i) * 0.8 - hr(i) - 3).attr('r', hr).attr('fill', (i) => (i === 0 ? 'var(--price)' : 'var(--muted-mark)'))
  people.append('rect').attr('x', (i) => -bw(i) / 2).attr('y', (i) => -body(i) * 0.8).attr('width', bw).attr('height', (i) => body(i) * 0.8).attr('rx', (i) => bw(i) / 2).attr('fill', (i) => (i === 0 ? 'var(--price)' : 'var(--muted-mark)'))
  // the last figure stands for a part of a year
  people.filter((i) => i === n - 1 && w.value % 1 > 0).attr('opacity', w.value % 1)
  tip(people, (i) => (i === 0 ? `<b>Year ${n}</b>: at the door` : `<b>Year ${n - i}</b> of waiting`))
  g.append('text').attr('class', 'label-strong halo').attr('x', 0).attr('y', -12).text(`${w.value} years in line, Amsterdam region, ${w.period}${pending ? ' (source not yet checked)' : ''}`)
}
