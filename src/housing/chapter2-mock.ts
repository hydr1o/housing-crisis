// Standalone preview of chapter 2's opening spread (chapter2-mock.html), flat, without the
// magazine around it. "Play the opening" runs the same cuts the magazine runs when the spread
// opens; the select shows any one arrangement; the toggles add guides on top. The address presets
// them: ?grid, ?spine, ?flat (no shadows), ?a=0…4 (an arrangement), ?play.
import { drawSpread, frameAt, GUIDES, keyholeBox, layout, loadKeys, OPENING } from './chapter2'

const PAPER = '#F5F6F8'
const { SPREAD_W, SPINE, PAGE_H, VOID_Y } = GUIDES

const canvas = document.getElementById('spread') as HTMLCanvasElement
const ctx = canvas.getContext('2d')!
const el = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const shadows = el<HTMLInputElement>('shadows')
const spine = el<HTMLInputElement>('spine')
const grid = el<HTMLInputElement>('grid')
const arrangement = el<HTMLSelectElement>('arrangement')
const play = el<HTMLButtonElement>('play')

function render(frame = { arrangement: Number(arrangement.value), title: true }) {
  const s = Math.min(2, Math.max(1, window.devicePixelRatio))
  canvas.width = SPREAD_W * s
  canvas.height = PAGE_H * s
  ctx.setTransform(s, 0, 0, s, 0, 0)
  drawSpread(ctx, { shadows: shadows.checked, paper: PAPER, ...frame })

  if (spine.checked) {
    // the fold, with the same soft gutter shading the magazine's paper gives it
    const g = ctx.createLinearGradient(SPINE - 60, 0, SPINE + 60, 0)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(0.5, 'rgba(0,0,0,0.10)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(SPINE - 60, 0, 120, PAGE_H)
  }
  if (grid.checked) {
    ctx.save()
    ctx.strokeStyle = 'rgba(220, 40, 120, 0.7)'
    ctx.lineWidth = 1.5
    ctx.setLineDash([10, 8])
    ctx.beginPath()
    ctx.moveTo(0, VOID_Y)
    ctx.lineTo(SPREAD_W, VOID_Y)
    ctx.moveTo(SPINE, 0)
    ctx.lineTo(SPINE, PAGE_H)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = 'rgba(40, 120, 220, 0.8)'
    for (const p of layout(frame.arrangement)) {
      const side = Math.abs(p.turn) === 90
      const w = side ? p.h : p.w
      const h = side ? p.w : p.h
      ctx.strokeRect(p.cx - w / 2, p.cy - h / 2, w, h)
    }
    const b = keyholeBox()
    ctx.strokeRect(b.x, b.y, b.w, b.h)
    ctx.restore()
  }
}

/** The opening, as the magazine plays it: a beat of the first arrangement, then the cuts. */
function opening() {
  const t0 = performance.now() / 1000 + 0.6
  let last = ''
  const step = () => {
    const t = performance.now() / 1000 - t0
    const frame = t < 0 ? { arrangement: 0, title: false } : frameAt(t)
    const key = `${frame.arrangement}${frame.title}`
    if (key !== last) render(frame)
    last = key
    if (t < OPENING) requestAnimationFrame(step)
    else arrangement.value = '-1'
  }
  step()
}

const q = new URLSearchParams(location.search)
if (q.has('grid')) grid.checked = true
if (q.has('spine')) spine.checked = true
if (q.has('flat')) shadows.checked = false
if (q.has('a')) arrangement.value = q.get('a')!

await Promise.all([loadKeys(), document.fonts.load('600 50px "Antonio"'), document.fonts.load('700 138px "Playfair Display"', 'Demand')])

for (const t of [shadows, spine, grid, arrangement]) t.addEventListener('change', () => render())
play.addEventListener('click', opening)
if (q.has('play')) opening()
else render()
