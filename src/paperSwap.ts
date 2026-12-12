import * as THREE from 'three'
import { onOpenNewspaper } from './housing/newspaper'
import { broadsheet, NEWS_H, NEWS_W } from './housing/visual2'
import { createFloatShadow } from './page/floatShadow'

/** A box in the scene, as leafthrough's bounds give one. */
export interface SceneBox {
  x: number
  y: number
  width: number
  height: number
}

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
/** how far the magazine and the newspaper travel off the bottom, in page heights */
const AWAY = 2.8
const DURATION = 1.15

/**
 * The 1974 newspaper, swapped in for the magazine: the magazine slides down and away, the
 * newspaper, a single sheet a little taller than a page, slides up into its place with the
 * same soft shadow; "Back to the magazine" (or Escape) swaps them back. The newspaper is drawn
 * once its photographs are in, and redrawn sharper when the reader zooms in.
 */
export function createPaperSwap(opts: { scene: THREE.Scene; magazine: THREE.Object3D; magazineShadow: { offset(x: number, y: number): void }; anisotropy: number; onSwap: () => void }) {
  const H = 1.12
  const W = (H * NEWS_W) / NEWS_H
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = opts.anisotropy
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: texture }))
  mesh.visible = false
  opts.scene.add(mesh)
  const shadow = createFloatShadow()
  shadow.mesh.visible = false
  opts.scene.add(shadow.mesh)

  let sheet: Awaited<ReturnType<typeof broadsheet>> | null = null
  let preparing: Promise<void> | null = null
  let scale = 0
  let to = 0
  let t = 0
  let centre = { x: 0, y: 0 }

  function draw(s: number) {
    if (!sheet) return
    canvas.width = Math.round(NEWS_W * s)
    canvas.height = Math.round(NEWS_H * s)
    sheet.draw(ctx, s)
    // a new size needs a new GPU copy
    texture.dispose()
    texture.needsUpdate = true
    scale = s
  }
  const prepare = () =>
    (preparing ??= broadsheet().then((b) => {
      sheet = b
      note.textContent = b.after
      draw(1)
    }))

  // the way back, and the magazine's own note on what this is, in its blue hand, beside the sheet
  const ui = document.createElement('aside')
  ui.className = 'paper-ui'
  ui.setAttribute('aria-label', 'The 1974 newspaper')
  ui.innerHTML = `
    <button type="button" class="paper-back">‹ Back to the magazine</button>
    <p class="paper-hand">A reconstruction, written in 2026. Not a real newspaper: the numbers are real.</p>
    <p class="paper-next"><b>What came next</b><span class="paper-figs"></span><small>The 1973 record still stands. New homes completed, CBS 82235.</small></p>
  `
  document.body.append(ui)
  const note = ui.querySelector('.paper-figs') as HTMLElement
  ui.querySelector('.paper-back')!.addEventListener('click', () => close())
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && to === 1) close()
  })

  function open() {
    if (to === 1) return
    void prepare().then(() => {
      to = 1
      opts.onSwap()
    })
  }
  function close() {
    if (to === 0) return
    to = 0
    ui.classList.remove('on')
    opts.onSwap()
    ;(document.querySelector('.scene canvas') as HTMLElement | null)?.focus()
  }
  onOpenNewspaper(open)

  return {
    /** the sheet's width in the scene (for the resolution a zoom needs) */
    width: W,
    /** true from the moment the swap starts until the magazine is fully back */
    get active() {
      return to === 1 || t > 0
    },
    /** for tests: where the swap is */
    get progress() {
      return { to, t }
    },
    /** the box the camera frames: the magazine's, the newspaper's, or between them */
    frame(magazineBox: SceneBox): SceneBox {
      centre = { x: magazineBox.x + magazineBox.width / 2, y: magazineBox.y + magazineBox.height / 2 }
      const k = ease(t)
      const pw = W
      const ph = H
      const lerp = (a: number, b: number) => a + (b - a) * k
      return {
        x: lerp(magazineBox.x, centre.x - pw / 2),
        y: lerp(magazineBox.y, centre.y - ph / 2),
        width: lerp(magazineBox.width, pw),
        height: lerp(magazineBox.height, ph),
      }
    },
    update(dt: number) {
      // (a first frame's dt can come out negative: it must never move the swap)
      const step = Math.max(0, dt) / DURATION
      t = to > t ? Math.min(1, t + step) : Math.max(0, t - step)
      // out first, then in; back the same way round
      const out = ease(clamp01(t / 0.55))
      const inn = ease(clamp01((t - 0.35) / 0.65))
      opts.magazine.position.y = -out * AWAY
      opts.magazineShadow.offset(0, -out * AWAY)
      opts.magazine.visible = out < 1
      mesh.visible = inn > 0
      shadow.mesh.visible = inn > 0
      const y = centre.y - (1 - inn) * AWAY
      mesh.position.set(centre.x, y, 0.002)
      shadow.offset(0, y - centre.y)
      shadow.update(1, centre.x - W / 2, centre.y - H / 2, centre.x + W / 2, centre.y + H / 2)
      ui.classList.toggle('on', to === 1 && t > 0.85)
    },
    /** Redraws the sheet at the resolution the zoom needs. */
    sharpen(want: number) {
      if (sheet && Math.abs(want - scale) > 0.01) draw(want)
    },
  }
}
