import { drawAffordability, drawCompletions, drawLadder, drawMap, drawTenure } from './charts'

const charts: [string, (el: HTMLElement) => void][] = [
  ['chart-affordability', drawAffordability],
  ['chart-completions', drawCompletions],
  ['chart-map', drawMap],
  ['chart-ladder', drawLadder],
  ['chart-tenure', drawTenure],
]

function drawAll() {
  for (const [id, draw] of charts) {
    const el = document.getElementById(id)
    if (el) draw(el)
  }
}

/**
 * The one interaction: a highlighted phrase (`<span class="ref" data-ref="a b">`) lights up
 * every chart mark tagged with any of its keys and fades the rest of that chart. Charts with
 * no matching marks are left alone. Works on hover and on keyboard focus.
 */
function light(keys: string[] | null) {
  const selector = keys?.map((k) => `[data-key~="${CSS.escape(k)}"]`).join(',')
  for (const chart of document.querySelectorAll<HTMLElement>('.chart')) {
    chart.querySelectorAll('.is-on').forEach((n) => n.classList.remove('is-on'))
    const hits = selector ? chart.querySelectorAll(selector) : []
    hits.forEach((n) => n.classList.add('is-on'))
    chart.classList.toggle('is-focusing', hits.length > 0)
  }
}

for (const ref of document.querySelectorAll<HTMLElement>('.ref')) {
  const keys = (ref.dataset.ref ?? '').split(/\s+/).filter(Boolean)
  ref.tabIndex = 0
  const on = () => {
    ref.classList.add('is-active')
    light(keys)
  }
  const off = () => {
    ref.classList.remove('is-active')
    light(null)
  }
  ref.addEventListener('pointerenter', on)
  ref.addEventListener('pointerleave', off)
  ref.addEventListener('focus', on)
  ref.addEventListener('blur', off)
}

// Draw once the fonts are in (labels are measured against them), then on width changes.
let lastWidth = 0
const redraw = () => {
  if (window.innerWidth === lastWidth) return
  lastWidth = window.innerWidth
  drawAll()
}
document.fonts.ready.then(redraw)
let pending = 0
new ResizeObserver(() => {
  cancelAnimationFrame(pending)
  pending = requestAnimationFrame(redraw)
}).observe(document.body)
