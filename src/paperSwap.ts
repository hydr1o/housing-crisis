import * as THREE from 'three'
import { LeafThroughObject } from 'leafthrough'
import { onOpenNewspaper } from './housing/newspaper'
import { NEWS_H, NEWS_PAGES, NEWS_W, newspaperPages } from './housing/newspaper-pages'
import { createFloatShadow } from './page/floatShadow'
import { refinePaper } from './page/paperDetail'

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
/** after the supplement lands, how long it lies closed before it opens, s */
const OPEN_AFTER = 0.35

/**
 * Newsprint: thinner than the magazine's stock. It shows the other side's print, bends more as it
 * turns, waves a little more at rest and has no gloss at all.
 */
const NEWSPRINT = {
  backColor: '#ebe7dc',
  grainScale: 2.4,
  grainStrength: 0.26,
  inkGloss: 0,
  roughness: 0.92,
  metalness: 0,
  wrinkles: 0.9,
  bulge: 0.35,
  showThrough: 0.045,
  sheetGap: 0.0006,
}

/**
 * "The Building Years", a four-page newsprint supplement, swapped in for the magazine when visual
 * 2's "Why?" is asked: the magazine slides down and away, the supplement slides up closed, front
 * page showing, and then opens gently on its inner spread. It is a leafthrough object of its own,
 * with the magazine's paper shading: drag or the arrow keys turn it. "Back to the magazine" (or
 * Escape) swaps them back.
 */
export function createPaperSwap(opts: {
  scene: THREE.Scene
  renderer: THREE.WebGLRenderer
  camera: THREE.Camera
  sunPosition: [number, number, number]
  magazine: THREE.Object3D
  magazineShadow: { offset(x: number, y: number): void }
  anisotropy: number
  onSwap: () => void
}) {
  // one canvas and texture per page, drawn once the photographs are in, redrawn sharper on zoom
  const canvases = Array.from({ length: NEWS_PAGES }, () => {
    const c = document.createElement('canvas')
    c.width = 4
    c.height = 4
    return c
  })
  const textures = canvases.map((c) => {
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = opts.anisotropy
    return t
  })
  const news = new LeafThroughObject(
    { renderer: opts.renderer, camera: opts.camera },
    {
      pages: textures.map((src, i) => ({ src, alt: ['Front page', 'Page 2', 'Page 3', 'Back page'][i] + ' of The Building Years, a supplement on Dutch house building from 1945 to 1975.' })),
      pageAspect: NEWS_H / NEWS_W,
      layout: 'spread',
      interaction: { keyboard: false, click: false, hover: false, hold: false, drag: true },
      lighting: { sun: { position: opts.sunPosition } },
      paper: NEWSPRINT,
      // thin paper: it bends more and turns slowly when it opens by itself
      motion: { curl: 1.25, speed: 0.62, dragDistance: 0.38, commitThreshold: 0.05, hoverLift: 0 },
      preload: Infinity,
    },
  )
  news.visible = false
  news.enabled = false
  opts.scene.add(news)
  const shadow = createFloatShadow()
  shadow.mesh.visible = false
  opts.scene.add(shadow.mesh)

  let pages: Awaited<ReturnType<typeof newspaperPages>> | null = null
  let preparing: Promise<void> | null = null
  let scale = 0
  let to = 0
  let t = 0
  let landed = 0
  let opened = false
  let centre = { x: 0, y: 0 }
  /** where the supplement lies at its own origin: its open spread, and how it shifts while closed */
  let home: SceneBox | null = null
  let shift = 0

  function draw(s: number) {
    if (!pages) return
    canvases.forEach((c, i) => {
      c.width = Math.round(NEWS_W * s)
      c.height = Math.round(NEWS_H * s)
      pages!.draw(i, c.getContext('2d')!, s)
      // a new size needs a new GPU copy
      textures[i].dispose()
      textures[i].needsUpdate = true
    })
    scale = s
  }
  const prepare = () =>
    (preparing ??= newspaperPages().then((p) => {
      pages = p
      draw(1)
    }))

  // the way back, beside the sheet, in the magazine's blue hand: nothing else
  const ui = document.createElement('aside')
  ui.className = 'paper-ui'
  ui.setAttribute('aria-label', 'The Building Years')
  ui.innerHTML = `<button type="button" class="paper-back">‹ Back to the magazine</button>`
  document.body.append(ui)
  ui.querySelector('.paper-back')!.addEventListener('click', () => close())
  window.addEventListener('keydown', (e) => {
    if (to !== 1) return
    if (e.key === 'Escape') close()
    else if (e.key === 'ArrowRight') news.next()
    else if (e.key === 'ArrowLeft') news.prev()
  })

  function open() {
    if (to === 1) return
    void prepare().then(() => {
      news.goTo(0, { animate: false })
      opened = false
      landed = 0
      to = 1
      opts.onSwap()
    })
  }
  function close() {
    if (to === 0) return
    to = 0
    ui.classList.remove('on')
    news.enabled = false
    opts.onSwap()
    ;(document.querySelector('.scene canvas') as HTMLElement | null)?.focus()
  }
  onOpenNewspaper(open)

  /** The open spread's box, with the supplement at its own origin. */
  function spreadBox(): SceneBox {
    if (!home) {
      const p = news.position.clone()
      news.position.set(0, 0, 0)
      news.updateMatrixWorld()
      const b = news.bounds.pages
      // closed, leafthrough frames the one page; open, both: keep the open spread's box
      const pageW = NEWS_W / NEWS_H
      home = b.width < pageW * 1.5 ? { x: b.x - (news.page === 0 ? b.width : 0), y: b.y, width: b.width * 2, height: b.height } : { ...b }
      news.position.copy(p)
    }
    return home
  }

  return {
    /** the supplement's spread width in the scene (for the resolution a zoom needs) */
    get width() {
      return spreadBox().width / 2
    },
    /** true from the moment the swap starts until the magazine is fully back */
    get active() {
      return to === 1 || t > 0
    },
    /** for tests: where the swap is */
    get progress() {
      return { to, t, page: news.page }
    },
    /** for tests: the supplement itself */
    object: news,
    /** the box the camera frames: the magazine's, the supplement's spread, or between them */
    frame(magazineBox: SceneBox): SceneBox {
      centre = { x: magazineBox.x + magazineBox.width / 2, y: magazineBox.y + magazineBox.height / 2 }
      const k = ease(t)
      const s = spreadBox()
      const lerp = (a: number, b: number) => a + (b - a) * k
      return {
        x: lerp(magazineBox.x, centre.x - s.width / 2),
        y: lerp(magazineBox.y, centre.y - s.height / 2),
        width: lerp(magazineBox.width, s.width),
        height: lerp(magazineBox.height, s.height),
      }
    },
    update(dt: number, now: number) {
      // (a first frame's dt can come out negative: it must never move the swap)
      const step = Math.max(0, dt) / DURATION
      t = to === 1 ? Math.min(1, t + step) : Math.max(0, t - step)
      // out first, then in; back the same way round
      const out = ease(clamp01(t / 0.55))
      const inn = ease(clamp01((t - 0.35) / 0.65))
      opts.magazine.position.y = -out * AWAY
      opts.magazineShadow.offset(0, -out * AWAY)
      opts.magazine.visible = out < 1
      news.visible = inn > 0
      shadow.mesh.visible = inn > 0
      // landed and still for a moment: it opens by itself, once per visit
      if (to === 1 && t >= 1) {
        landed += Math.max(0, dt)
        if (!opened && landed > OPEN_AFTER) {
          opened = true
          news.goTo(1)
        }
      }
      news.enabled = to === 1 && t >= 1
      // closed, the front page sits centred; it slides left as the supplement opens
      const s = spreadBox()
      const pageW = s.width / 2
      const closed = news.visiblePages.length === 1 && !news.turning
      const target = closed ? (news.page === 0 ? -pageW / 2 : pageW / 2) : 0
      shift += (target - shift) * Math.min(1, Math.max(0, dt) * 3.2)
      if (to === 1 && t < 0.4) shift = target
      const ox = centre.x - (s.x + s.width / 2) + shift
      const oy = centre.y - (s.y + s.height / 2) - (1 - inn) * AWAY
      news.position.set(ox, oy, 0.002)
      // the soft shadow under whatever lies at rest
      const left = !closed || news.page !== 0
      const right = !closed || news.page === 0
      const mid = ox + s.x + pageW
      // the shadow is placed where the supplement will rest, and carried with the slide
      const restY = oy + (1 - inn) * AWAY
      shadow.offset(0, -(1 - inn) * AWAY)
      shadow.update(Math.max(0, dt), left ? ox + s.x : mid, restY + s.y, right ? ox + s.x + s.width : mid, restY + s.y + s.height)
      ui.classList.toggle('on', to === 1 && t > 0.85)
      if (news.visible) {
        news.tick(now)
        refinePaper(news, NO_GLOSS)
      }
    },
    /** Redraws the pages at the resolution the zoom needs. */
    sharpen(want: number) {
      if (pages && Math.abs(want - scale) > 0.01) draw(want)
    },
  }
}

const NO_GLOSS: ReadonlySet<THREE.Texture> = new Set()
