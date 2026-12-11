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
    <p>The selected <b>${fmtInt(meta.corpusSize)}</b> Tweede Kamer motions run from ${start} to ${end}.
    Lines link terms that share summaries more often than chance would suggest. There are ${meta.nodeCount} terms across
    ${meta.communities.length} themes; the largest are ${lead.map((c) => c.label).join('; ')}.</p>
    <p>Construction terms became more common in these summaries. The construction theme rose from
    <b>${pct(build.shareByPeriod[0])}</b> of the total in ${span(p0.label)} to <b>${pct(build.shareByPeriod[2])}</b> in ${span(p2.label)}.
    "Housing construction" appeared in ${pct(rate('woningbouw', 0))} of motions in the first period and ${pct(rate('woningbouw', 2))} in the last;
    "affordable" rose from ${pct(rate('betaalbaar', 0))} to ${pct(rate('betaalbaar', 2))}, and "homeless" from
    ${pct(rate('dakloos', 0))} to ${pct(rate('dakloos', 2))}.</p>
    <p>Mentions of the landlord levy, a tax on housing associations, fell from
    ${pct(rate('verhuurderheffing', 0))} of motions in ${span(p0.label)} to ${pct(rate('verhuurderheffing', 2))} in ${span(p2.label)}.
    These periods span its abolition in 2023. Choose a period above the chart to compare term shares.</p>`

  const a = meta.precisionAudit.finalRule
  notes.data.innerHTML = `The selection uses motions (<i>moties</i>) from the Tweede Kamer's open data (OData v4), dated ${meta.dateRange[0]} to
    ${meta.dateRange[1]}. Their one-sentence summaries name a housing word such as <i>woning</i>, <i>huur</i>, <i>bouw</i> or
    <i>daklo</i>. Removing ${meta.duplicatesRemoved} repeated amended motions leaves ${fmtInt(meta.corpusSize)} motions:
    ${meta.periods.map((p) => `${p.motions} (${span(p.label)})`).join(', ')}.
    An AI assistant judged ${a.relevant} of ${a.sampleSize} sampled selections relevant (precision ${a.precision.toFixed(2)}).
    Human validation remains outstanding; recall has not been measured. Snapshot retrieved ${meta.snapshotRetrievedAtUtc.slice(0, 10)}.`

  const t = meta.thresholds
  const s = meta.stability
  notes.method.innerHTML = `Processing removes Dutch stopwords and parliamentary boilerplate, such as <i>verzoekt de regering</i>, and folds related word forms.
    Terms in at least ${t.minDocFreq} motions become nodes. A link needs at least ${t.minCooccurrence} shared motions and
    normalised pointwise mutual information of ${t.minNpmi} or more. Keeping each term's ${t.topKPerNode} strongest links gives
    ${meta.nodeCount} terms and ${meta.edgeCount} links. Louvain at resolution ${meta.louvain.resolution} finds the themes, with modularity
    ${meta.modularity.toFixed(2)}. Across ${s.runs} other seeds, adjusted Rand agreement averages ${s.meanAdjustedRandIndex.toFixed(2)}
    and reaches a minimum of ${s.minAdjustedRandIndex.toFixed(2)}. Positions are computed once with d3-force.
    Dot size shows the share of motions using a term, with the same scale for every period.`

  notes.reading.innerHTML = `Summaries lengthened from about 16 to 22 words, giving terms more chances to appear.
    Requiring a housing keyword for selection also affects the links. Motions propose action; adoption does not establish implementation.
    Of those with a decided outcome, ${Math.round(meta.adoptedShareOfDecided * 100)}% were adopted. Co-occurrence cannot distinguish support from opposition:
    motions to freeze and raise rents can share the same words. We name the themes by interpreting their leading terms.`
}
