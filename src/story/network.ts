import { hideTip, showTip } from './charts'
import type { Moves } from './types'

/** Categorical slots in fixed order (reference palette with orange replaced by olive, re-validated); region i takes slot i. */
const DAY_REGIONS = ['#257de0', '#ec4647', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#8a8f1a']

/** A theme token as the page resolves it, or the day value on a page without one. */
export const token = (name: string, day: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || day

/** Region colours for the page's theme: the --region-i tokens where a theme sets them (the night story), else the day set. */
export const regionColours = () => DAY_REGIONS.map((c, i) => token(`--region-${i}`, c))
const fmt = (v: number) => Math.round(v).toLocaleString('en-GB')

/**
 * Fig. 4: the moves network, drawn in the page's theme. Each municipality keeps its three strongest routes
 * (both directions summed) so the figure stays legible; the full 52,000 routes live on moves.html.
 * Region names are drawn on the plot, so colour is never the only way to tell regions apart.
 */
export function drawNetwork(el: HTMLElement, seg: HTMLElement, legendEl: HTMLElement, d: Moves) {
  el.replaceChildren()
  const N = d.nodes
  const regions = d.facts.communities
  const regionName = (g: (typeof regions)[number]) => `${g.top[0].replace("'s-Gravenhage", 'The Hague')} region`
  const REGION = regionColours()
  const ink = {
    tie: token('--muted-mark', '#8f897f'),
    route: token('--ink-2', '#4f4d49'),
    accent: token('--accent', '#6a3fa0'),
    paper: token('--paper', '#fdfcfa'),
    text: token('--ink', '#121212'),
    face: token('--sans', 'Inter, system-ui, sans-serif'),
  }
  legendEl.innerHTML =
    regions.map((g) => `<span><i class="key-dot" style="background:${REGION[g.i % 8]}"></i>${regionName(g)}</span>`).join('') +
    '<span><i class="key-line bg-muted"></i>Tie between regions</span>'
  const flows = new Map<string, number>()
  const routes: [number, number, number][] = []
  for (let i = 0; i < d.edges.length; i += 3) {
    const [a, b, n] = [d.edges[i], d.edges[i + 1], d.edges[i + 2]]
    routes.push([a, b, n])
    if (N[a].flag || N[b].flag) continue
    const k = a < b ? `${a}-${b}` : `${b}-${a}`
    flows.set(k, (flows.get(k) ?? 0) + n)
  }
  const partners = new Map<number, [number, number][]>()
  for (const [k, n] of flows) {
    const [a, b] = k.split('-').map(Number)
    ;(partners.get(a) ?? partners.set(a, []).get(a)!).push([b, n])
    ;(partners.get(b) ?? partners.set(b, []).get(b)!).push([a, n])
  }
  const keep = new Map<string, number>()
  for (const [a, list] of partners) for (const [b, n] of list.sort((x, y) => y[1] - x[1]).slice(0, 3)) keep.set(a < b ? `${a}-${b}` : `${b}-${a}`, n)
  const lines = [...keep].map(([k, n]) => [...k.split('-').map(Number), n] as [number, number, number]).sort((x, y) => x[2] - y[2])
  const maxL = Math.log10(Math.max(...lines.map((l) => l[2])))

  const cv = document.createElement('canvas')
  el.append(cv)
  const ctx = cv.getContext('2d')!
  const W = Math.max(280, el.clientWidth)
  const H = Math.round(W * 0.92)
  const dpr = Math.min(2, devicePixelRatio || 1)
  cv.width = W * dpr
  cv.height = H * dpr
  cv.style.width = `${W}px`
  cv.style.height = `${H}px`
  cv.setAttribute('role', 'img')
  cv.setAttribute('aria-label', `Network of ${N.length} municipalities in ${regions.length} regions detected from moves in 2025.`)

  let t = seg.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.dataset.v === 'map' ? 0 : 1 // 1 = network, 0 = map
  let focus = -1
  const P = N.map(() => ({ x: 0, y: 0 }))
  const place = () => {
    const s = Math.min(W, H) / 2 - 26
    N.forEach((n, i) => {
      P[i].x = W / 2 + (n.mx * (1 - t) + n.fx * t) * s
      P[i].y = H / 2 + (n.my * (1 - t) + n.fy * t) * s
    })
  }
  const r = (i: number) => 1.4 + Math.sqrt(N[i].pop) / 120

  function draw() {
    place()
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, W, H)
    const mine = focus >= 0 ? new Set(routes.filter(([a, b]) => a === focus || b === focus).sort((x, y) => y[2] - x[2]).slice(0, 14)) : null
    for (const [a, b, n] of lines) {
      const L = Math.log10(n) / maxL
      const same = N[a].com === N[b].com
      ctx.strokeStyle = same ? REGION[N[a].com % 8] : ink.tie
      ctx.globalAlpha = (focus >= 0 ? 0.06 : 0.16) + (focus >= 0 ? 0 : 0.5 * L * L)
      ctx.lineWidth = 0.5 + 1.6 * L * L
      ctx.beginPath()
      ctx.moveTo(P[a].x, P[a].y)
      ctx.lineTo(P[b].x, P[b].y)
      ctx.stroke()
    }
    if (mine) {
      const top = Math.max(...[...mine].map((m) => m[2]))
      for (const [a, b, n] of mine) {
        ctx.globalAlpha = 0.35 + 0.65 * (n / top)
        ctx.strokeStyle = a === focus ? ink.accent : ink.route
        ctx.lineWidth = 1 + 3 * (n / top)
        ctx.beginPath()
        ctx.moveTo(P[a].x, P[a].y)
        ctx.lineTo(P[b].x, P[b].y)
        ctx.stroke()
      }
    }
    ctx.globalAlpha = 1
    N.forEach((n, i) => {
      if (n.flag) return
      ctx.beginPath()
      ctx.arc(P[i].x, P[i].y, r(i), 0, Math.PI * 2)
      ctx.fillStyle = REGION[n.com % 8]
      ctx.globalAlpha = focus >= 0 && focus !== i ? 0.45 : 1
      ctx.fill()
      ctx.lineWidth = 1
      ctx.strokeStyle = ink.paper
      ctx.stroke()
    })
    ctx.globalAlpha = 1
    // region names at each region's population-weighted centre
    ctx.font = `500 12px ${ink.face}`
    ctx.textAlign = 'center'
    ctx.lineJoin = 'round'
    for (const g of regions) {
      let sx = 0
      let sy = 0
      let sw = 0
      N.forEach((n, i) => {
        if (n.com === g.i && !n.flag) (sx += P[i].x * n.pop), (sy += P[i].y * n.pop), (sw += n.pop)
      })
      const label = regionName(g)
      ctx.lineWidth = 4
      ctx.strokeStyle = ink.paper
      ctx.strokeText(label, sx / sw, sy / sw - 10)
      ctx.fillStyle = ink.text
      ctx.fillText(label, sx / sw, sy / sw - 10)
    }
    if (focus >= 0) {
      ctx.textAlign = 'left'
      ctx.lineWidth = 4
      ctx.strokeText(N[focus].n, P[focus].x + r(focus) + 4, P[focus].y + 4)
      ctx.fillText(N[focus].n, P[focus].x + r(focus) + 4, P[focus].y + 4)
    }
  }

  const nearest = (mx: number, my: number) => {
    let best = -1
    let bd = 14 * 14
    N.forEach((n, i) => {
      if (n.flag) return
      const dd = (P[i].x - mx) ** 2 + (P[i].y - my) ** 2
      if (dd < bd) (bd = dd), (best = i)
    })
    return best
  }
  cv.addEventListener('pointermove', (e) => {
    const box = cv.getBoundingClientRect()
    const i = nearest(e.clientX - box.left, e.clientY - box.top)
    if (i !== focus) {
      focus = i
      draw()
    }
    if (i < 0) return hideTip()
    const n = N[i]
    const outs = routes.filter((x) => x[0] === i).sort((a, b) => b[2] - a[2]).slice(0, 3)
    const net = n.in - n.out
    showTip(
      `<b>${n.n}</b><br>${fmt(n.pop)} residents · average home ${n.price ? `€${fmt(n.price / 1000)}k` : 'n/a'}<br>Arrived ${fmt(n.in)} · left ${fmt(n.out)} · net ${net > 0 ? '+' : ''}${fmt(net)}<br><span class="k">Most left for ${outs.map((o) => `${N[o[1]].n} (${fmt(o[2])})`).join(', ')}</span>`,
      e.clientX,
      e.clientY,
    )
  })
  cv.addEventListener('pointerleave', () => {
    focus = -1
    hideTip()
    draw()
  })

  const buttons = [...seg.querySelectorAll<HTMLButtonElement>('button')]
  for (const b of buttons) {
    b.onclick = () => {
      buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
      const from = t
      const to = b.dataset.v === 'map' ? 0 : 1
      const t0 = performance.now()
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
      const step = (now: number) => {
        const k = reduce ? 1 : Math.min(1, (now - t0) / 1000)
        const e = k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2
        t = from + (to - from) * e
        draw()
        if (k < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    }
  }
  draw()
}
