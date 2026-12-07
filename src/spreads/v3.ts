// Visual 3, nitrogen: the atom, the scale of the deposition rules, and the rulings on the pipeline.
import * as d3 from 'd3'
import { plot, tip } from './kit'
import { each } from './each'
import type { Data } from './main'
import type { V3 } from './types'
import { drawPipeline } from './v2'
import atom from './art/atom.svg?raw'

const $ = (id: string) => document.getElementById(id) as HTMLElement

export function drawV3(d: Partial<Data>) {
  const art = document.getElementById('art-v3')
  if (art && !art.firstChild) art.innerHTML = atom
  each({
    ruler: () => drawScaleRuler($('chart-v3-ruler'), d.v3!),
    pipeline: () => drawPipeline($('chart-v3-pipeline'), d.v2!, d.v3!.marks),
    timeline: () => listTimeline($('timeline-v3'), d.v3!.timeline),
  })
}

/** The timeline from the manual file, as a list; events whose source is unchecked are marked. */
export function listTimeline(el: HTMLElement, events: V3['timeline']) {
  const day = d3.timeFormat('%-d %B %Y')
  el.replaceChildren(
    ...events.map((e) => {
      const li = document.createElement('li')
      const t = document.createElement('time')
      t.dateTime = e.date
      t.textContent = day(new Date(e.date))
      li.append(t, ` ${e.label}`)
      if (e.status === 'pending') {
        li.classList.add('is-pending')
        li.title = 'Source not yet checked'
      }
      return li
    }),
  )
}

/** One log-scale ruler of nitrogen deposition, with the three numbers the rules turn on. */
export function drawScaleRuler(el: HTMLElement, d: V3) {
  const { threshold, planned, average } = d.ruler
  const marks = [
    { v: threshold.value as number, label: 'the smallest amount AERIUS reports', f: threshold },
    { v: planned.value as number, label: 'a proposed threshold, not yet law', f: planned },
    { v: average.value as number, label: 'average on sensitive nature, 2024', f: average },
  ]
  const narrow = el.clientWidth < 448
  const { svg, g, iw } = plot(el, narrow ? 216 : 160, { t: 40, r: 24, b: 40, l: 24 })
  const x = d3.scaleLog().domain([0.001, 10000]).range([0, iw])
  svg.attr('aria-label', `A ruler of nitrogen deposition in mol per hectare per year, log scale: ${marks.map((m) => `${m.v} is ${m.label}`).join('; ')}. The average is about ${Math.round((average.value as number) / (threshold.value as number)).toLocaleString('en-GB')} times the reporting threshold.`)
  const decades = d3.range(-3, 5).map((p) => 10 ** p)
  g.append('line').attr('class', 'axis').attr('x1', 0).attr('x2', iw).attr('y1', 40).attr('y2', 40)
  g.append('g').selectAll('line').data(decades).join('line').attr('class', 'axis').attr('x1', x).attr('x2', x).attr('y1', 34).attr('y2', 46)
  const fmtV = (v: number) => (v < 1 ? String(v) : v.toLocaleString('en-GB'))
  g.append('g').selectAll('text').data(decades).join('text').attr('class', 'tick').attr('x', x).attr('y', 62).attr('text-anchor', 'middle').text((v, i) => (iw < 400 && i % 2 ? '' : fmtV(v)))
  g.append('text').attr('class', 'tick').attr('x', iw).attr('y', 80).attr('text-anchor', 'end').text('mol nitrogen per hectare per year')
  marks.forEach((m, i) => {
    const mx = x(m.v)
    const pending = m.f.status === 'pending'
    const dot = g.append('circle').attr('cx', mx).attr('cy', 40).attr('r', 6).attr('fill', i === 2 ? 'var(--price)' : 'var(--ink)').attr('stroke', 'var(--paper)').attr('stroke-width', 2)
    tip(dot as never, () => `<b>${fmtV(m.v)} mol/ha/year</b><br>${m.label}${pending ? '<br><span class="k">source not yet checked</span>' : ''}`)
    const anchor = i === 0 ? 'start' : i === 2 ? 'end' : 'middle'
    const cls = i === 2 ? 'label-strong halo' : 'note-text halo'
    g.append('text').attr('class', cls).attr('x', mx).attr('y', -14 + i * 18).attr('text-anchor', anchor).text(narrow ? fmtV(m.v) : `${fmtV(m.v)}: ${m.label}`)
    // on a narrow page the meanings go in a key under the ruler
    if (narrow) g.append('text').attr('class', cls).attr('x', 0).attr('y', 104 + i * 18).text(`${fmtV(m.v)}: ${m.label}`)
  })
}
