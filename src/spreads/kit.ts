// Small chart furniture the spreads' own figures share: a plot area, gridlines, ticks, end labels
// and tooltips, in the same classes and tokens as the story's charts.
import * as d3 from 'd3'
import { frame, hideTip, showTip, spread } from '../story/charts'

export const fmt = d3.format(',')
export const pct1 = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`
export const minus = (v: number, d = 2) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(d)}`

type G = d3.Selection<SVGGElement, unknown, null, undefined>
type Margin = { t: number; r: number; b: number; l: number }

/** A cleared chart with its inner group already moved into the margins. */
export function plot(el: HTMLElement, height: number, m: Margin) {
  const f = frame(el, height, m)
  const g = f.svg.append('g').attr('transform', `translate(${m.l},${m.t})`) as unknown as G
  return { ...f, g }
}

/** Horizontal gridlines with their values at the left. */
export function yGrid(g: G, y: d3.ScaleLinear<number, number>, iw: number, ticks: number[], label: (v: number) => string = fmt) {
  g.append('g').selectAll('line').data(ticks).join('line').attr('class', 'grid').attr('x1', 0).attr('x2', iw).attr('y1', y).attr('y2', y)
  g.append('g').selectAll('text').data(ticks).join('text').attr('class', 'tick').attr('x', -8).attr('y', (v) => y(v) + 4).attr('text-anchor', 'end').text(label)
}

/** Year (or other) labels under the plot; a label too close to the next one is dropped, the last always kept. */
export function xTicks(g: G, at: (v: number) => number, ih: number, values: number[], label: (v: number) => string = String, gap = 34) {
  const kept: number[] = []
  for (const v of [...values].reverse()) if (!kept.length || at(kept[0]) - at(v) >= gap) kept.unshift(v)
  g.append('g').selectAll('text').data(kept).join('text').attr('class', 'tick').attr('x', at).attr('y', ih + 18).attr('text-anchor', 'middle').text(label)
}

/** Direct labels at the right end of lines, nudged apart so none overlap. */
export function endLabels(g: G, x: number, items: { y: number; text: string; strong?: boolean }[], gap = 15) {
  const ys = spread(items.map((i) => i.y), gap)
  g.append('g')
    .selectAll('text')
    .data(items)
    .join('text')
    .attr('class', (i) => (i.strong ? 'label-strong halo' : 'note-text halo'))
    .attr('x', x + 8)
    .attr('y', (_, k) => ys[k] + 4)
    .text((i) => i.text)
}

/** Hover and focus-free tooltip on any mark. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function tip<D>(sel: d3.Selection<any, D, any, any>, html: (d: D) => string) {
  sel.on('pointermove', (e: MouseEvent, d: D) => showTip(html(d), e.clientX, e.clientY)).on('pointerleave', hideTip)
}

/** A CSS custom property's value, for d3 colour scales and canvas. */
export const cssVar = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()
