import * as d3 from 'd3'
// d3 is marked free of side effects, so a production build drops selection.transition unless it is imported here
import 'd3-transition'
import { hideTip, showTip } from './charts'
import { regionColours } from './network'

/** public/data/text-network.json, written by scripts/data/text-network-build.mjs */
export interface TextNet {
  meta: {
    corpusSize: number
    dateRange: [string, string]
    duplicatesRemoved: number
    snapshotRetrievedAtUtc: string
    precisionAudit: { finalRule: { sampleSize: number; relevant: number; precision: number } }
    periods: { label: string; motions: number }[]
    thresholds: { minDocFreq: number; minCooccurrence: number; minNpmi: number; topKPerNode: number }
    louvain: { seed: number; resolution: number }
    nodeCount: number
    edgeCount: number
    modularity: number
    stability: { runs: number; meanAdjustedRandIndex: number; minAdjustedRandIndex: number; communityCountRange: [number, number] }
    adoptedShareOfDecided: number
    communities: { id: number; label: string; size: number; topTerms: string[]; motionsByPeriod: number[]; shareByPeriod: number[] }[]
  }
  nodes: {
    id: string
    term: string
    gloss: string
    community: number
    df: number
    byPeriod: number[]
    parties: { party: string; n: number; share: number }[]
    adoptedShare: number | null
    x: number
    y: number
  }[]
  edges: { source: string; target: string; weight: number; count: number }[]
}

const pct = (v: number) => (v === 0 ? '0%' : `${(v * 100).toFixed(1)}%`)
const span = (label: string) => label.replace('-', ' to ')
const short = (g: string) => g.split(/[,(]/)[0].trim()
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const LABEL_DF = 40

let period = -1 // -1 = all years

/** Fig. 5: the co-occurrence network of terms in housing motions, sized by how often each term appears. */
export function drawTextNet(el: HTMLElement, seg: HTMLElement, legendEl: HTMLElement, d: TextNet) {
  const REGION = regionColours()
  const { meta, nodes, edges } = d
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const share = (n: TextNet['nodes'][number], p: number) => (p < 0 ? n.df / meta.corpusSize : n.byPeriod[p] / meta.periods[p].motions)
  const maxShare = d3.max(nodes, (n) => Math.max(share(n, -1), ...meta.periods.map((_, p) => share(n, p))))!

  el.replaceChildren()
  const width = Math.max(280, el.clientWidth)
  const height = Math.round(width * 0.86)
  const pad = 34
  // one scale for both axes, fitted to the layout's extent, so the force layout keeps its shape
  const [x0, x1] = d3.extent(nodes, (n) => n.x) as [number, number]
  const [y0, y1] = d3.extent(nodes, (n) => n.y) as [number, number]
  const k = Math.min((width - 2 * pad) / (x1 - x0), (height - 2 * pad) / (y1 - y0))
  const x = (v: number) => width / 2 + (v - (x0 + x1) / 2) * k
  const y = (v: number) => height / 2 + (v - (y0 + y1) / 2) * k
  const r = d3.scaleSqrt([0, maxShare], [0, Math.min(24, width / 24)])
  const svg = d3.select(el).append('svg').attr('width', width).attr('height', height).attr('role', 'img')
  svg.attr('aria-label', `Network of ${nodes.length} terms from ${meta.corpusSize} housing motions, in ${meta.communities.length} themes.`)

  const links = svg
    .append('g')
    .selectAll('line')
    .data(edges)
    .join('line')
    .attr('class', 'tn-link')
    .attr('x1', (e) => x(byId.get(e.source)!.x))
    .attr('y1', (e) => y(byId.get(e.source)!.y))
    .attr('x2', (e) => x(byId.get(e.target)!.x))
    .attr('y2', (e) => y(byId.get(e.target)!.y))
    .attr('stroke-width', (e) => 0.6 + 2.4 * e.weight)

  const dots = svg
    .append('g')
    .selectAll('circle')
    .data([...nodes].sort((a, b) => b.df - a.df))
    .join('circle')
    .attr('class', 'tn-node')
    .attr('cx', (n) => x(n.x))
    .attr('cy', (n) => y(n.y))
    .attr('fill', (n) => REGION[n.community % 8])

  const labels = svg
    .append('g')
    .selectAll('text')
    .data(nodes.filter((n) => n.df >= LABEL_DF))
    .join('text')
    .attr('class', 'tn-label halo')
    .attr('text-anchor', 'middle')
    .text((n) => short(n.gloss))

  // themes: a legend in text ink, coloured key beside each name
  legendEl.innerHTML = meta.communities
    .map((c) => `<span><i class="key-dot" style="background:${REGION[c.id % 8]}"></i>${cap(c.label)}</span>`)
    .join('')

  const neighbours = new Map<string, Set<string>>()
  for (const e of edges) {
    ;(neighbours.get(e.source) ?? neighbours.set(e.source, new Set()).get(e.source)!).add(e.target)
    ;(neighbours.get(e.target) ?? neighbours.set(e.target, new Set()).get(e.target)!).add(e.source)
  }
  const focusOn = (id: string | null) => {
    el.classList.toggle('is-focusing', !!id)
    const near = id ? new Set([id, ...(neighbours.get(id) ?? [])]) : new Set<string>()
    dots.classed('is-on', (n) => near.has(n.id))
    labels.classed('is-on', (n) => near.has(n.id))
    links.classed('is-on', (e) => e.source === id || e.target === id)
  }

  dots
    .on('pointermove', (ev: PointerEvent, n) => {
      focusOn(n.id)
      const theme = meta.communities.find((c) => c.id === n.community)!
      showTip(
        `<b>${n.term}</b> · ${n.gloss}<br>In ${n.df} motions: ${meta.periods.map((p, i) => `${n.byPeriod[i]} (${p.label})`).join(', ')}<br>` +
          `Theme: ${theme.label}<br><span class="k">Most often filed by ${n.parties.map((p) => `${p.party} (${p.n})`).join(', ')}` +
          `${n.adoptedShare == null ? '' : ` · ${Math.round(n.adoptedShare * 100)}% of decided motions adopted`}</span>`,
        ev.clientX,
        ev.clientY,
      )
    })
    .on('pointerleave', () => {
      focusOn(null)
      hideTip()
    })

  const size = (p: number) => {
    const t = svg.transition().duration(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600)
    dots.transition(t as never).attr('r', (n) => Math.max(share(n, p) > 0 ? 2 : 0, r(share(n, p))))
    // most frequent terms first; a label that would overlap one already placed is left off (hover still names it)
    const placed: [number, number, number, number][] = []
    const shown = new Set<string>()
    for (const n of [...nodes].filter((q) => q.df >= LABEL_DF).sort((a, b) => share(b, p) - share(a, p))) {
      if (share(n, p) === 0) continue
      const w = short(n.gloss).length * 6.4
      const cy = y(n.y) - Math.max(2, r(share(n, p))) - 4
      const box: [number, number, number, number] = [x(n.x) - w / 2, cy - 11, x(n.x) + w / 2, cy + 3]
      if (placed.some((q) => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) continue
      placed.push(box)
      shown.add(n.id)
    }
    labels
      .transition(t as never)
      .attr('x', (n) => x(n.x))
      .attr('y', (n) => y(n.y) - Math.max(2, r(share(n, p))) - 4)
      .style('opacity', (n) => (shown.has(n.id) ? 1 : 0))
  }

  // period toggle: one size scale for all periods, so sizes compare across them
  seg.replaceChildren()
  const opts = [{ label: 'All years', p: -1 }, ...meta.periods.map((q, p) => ({ label: q.label, p }))]
  for (const o of opts) {
    const b = document.createElement('button')
    b.textContent = o.label
    b.setAttribute('aria-pressed', String(o.p === period))
    b.onclick = () => {
      period = o.p
      seg.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
      size(period)
    }
    seg.append(b)
  }
  size(period)
}

/** The section text and the figure's notes, written from the same file as the chart. */
export function textNetText(textEl: HTMLElement, notes: Record<'data' | 'method' | 'reading', HTMLElement>, d: TextNet) {
  const { meta } = d
  const [p0, , p2] = meta.periods
  const rate = (id: string, p: number) => {
    const n = d.nodes.find((x) => x.id === id)
    return n ? n.byPeriod[p] / meta.periods[p].motions : 0
  }
  const build = meta.communities.find((c) => c.topTerms.includes('woningbouw')) ?? meta.communities[0]
  const fmtInt = (v: number) => v.toLocaleString('en-GB')
  const lead = [...meta.communities].sort((a, b) => b.size - a.size).slice(0, 3)
  const start = new Date(meta.dateRange[0]).getFullYear()
  const end = new Date(meta.dateRange[1]).getFullYear()

  textEl.innerHTML = `
    <p>Total: <b>${fmtInt(meta.corpusSize)}</b> motions from ${start} to ${end}. Lines between keywords indicate that they occur more often than expected in the same motion (see method below).
    Total ${meta.nodeCount} keywords are distinguished in ${meta.communities.length} themes; the most important themes are: ${lead.map((c) => c.label).join('; ')}.</p>
    <p>Keywords about building occur more often in time (see method below). From the construction theme:
    <b>${pct(build.shareByPeriod[0])}</b> of all motions contain this theme in the period ${span(p0.label)} and in the period ${span(p2.label)} this is <b>${pct(build.shareByPeriod[2])}</b>.
    ‘Housing construction’ occurs in ${pct(rate('woningbouw', 0))} of all motions in the first period and in ${pct(rate('woningbouw', 2))} in the last period,
    ‘affordable’ in respectively ${pct(rate('betaalbaar', 0))} and ${pct(rate('betaalbaar', 2))} and ‘homeless’ in respectively ${pct(rate('dakloos', 0))} and ${pct(rate('dakloos', 2))}.</p>
    <p>The keyword ‘landlord levy’ (a tax for housing corporations) occurs in ${pct(rate('verhuurderheffing', 0))} of all motions in the period ${span(p0.label)} and in ${pct(rate('verhuurderheffing', 2))} in the period ${span(p2.label)}
    (note: the periods partly overlap the moment that this tax was taken away (2023)). Choose a period above the graph to see the developments in keywords per period.</p>`

  const a = meta.precisionAudit.finalRule
  notes.data.innerHTML = `Moties (motions) from the open data (OData v4) of the Tweede Kamer between ${meta.dateRange[0]} and ${meta.dateRange[1]} that include in the description (summary of one sentence)
    a keyword related to housing (like <i>woning</i>, <i>huur</i>, <i>bouw</i>, <i>dakloos</i>, …), excluding ${meta.duplicatesRemoved} motions that appear more times because of changes = total ${fmtInt(meta.corpusSize)} motions
    (${meta.periods.map((p) => `${p.motions} (${span(p.label)})`).join(', ')}).
    Precision is ${a.precision.toFixed(2)} (an AI assistant judged ${a.relevant} out of ${a.sampleSize} sampled motions as relevant).
    Still to do: relevance checked by humans; no indication on completeness. Moment of asking the data: ${meta.snapshotRetrievedAtUtc.slice(0, 10)}.`

  const t = meta.thresholds
  const s = meta.stability
  notes.method.innerHTML = `Further the stop words (in Dutch) and standard sentences (like <i>verzoekt de regering</i>) are taken away and comparable words are merged together.
    All keywords that occur in minimum ${t.minDocFreq} motions are shown as circles. Lines are shown when minimum ${t.minCooccurrence} motions include both keywords and the normalised pointwise mutual information is ${t.minNpmi} or higher.
    Per keyword only the ${t.topKPerNode} strongest lines are kept (total ${meta.nodeCount} keywords and ${meta.edgeCount} lines).
    Themes (colour) are calculated with Louvain (resolution ${meta.louvain.resolution}) and have a modularity of ${meta.modularity.toFixed(2)}.
    Themes are quite robust: using ${s.runs} other start situations (seeds) they are almost the same (mean adjusted Rand index ${s.meanAdjustedRandIndex.toFixed(2)}, minimum ${s.minAdjustedRandIndex.toFixed(2)}).
    The place of the circles is calculated one time with d3-force. The size of the circle indicates the % of all motions in which the keyword occurs (same indication for all periods).`

  notes.reading.innerHTML = `Note that the sentences (summaries of the motions) became longer in time (from ca. 16 words to ca. 22 words) so that keywords have more chance to occur.
    Note that motions are selected when including one of the housing related keywords, this also influences the lines.
    Motions are ideas and not always adopted (of motions with known result ${Math.round(meta.adoptedShareOfDecided * 100)}% is adopted), adoption says nothing about realisation.
    Co-occurrence cannot distinguish if a motion is for or against something (motions to raise or freeze rents can include comparable keywords).
    Themes are named by us after looking at the most important keywords within a theme.`
}
