import { LeafThroughObject } from 'leafthrough'
import './housing/unlockFilms'
import { createFloatShadow } from './page/floatShadow'
import { refinePaper, setEnvironment, shadowFocus } from './page/paperDetail'
import { studioEnvironment } from './page/studio'
import * as THREE from 'three'
import { setupGaze } from './gaze/gaze'
import { focus } from './housing/canvas/focus'
import { buildHousingIssue } from './housing/magazine'
import { createIntro } from './intro'
import { createPaperSwap } from './paperSwap'
import { onGoToPage } from './housing/nav'
import { NEWS_W } from './housing/newspaper-pages'
import { PAGE_H, PAGE_W, PageCanvas } from './page/PageCanvas'
import './style.css'

const host = document.getElementById('scene')!
const hint = document.getElementById('hint')!
const prevButton = document.getElementById('prev') as HTMLButtonElement
const nextButton = document.getElementById('next') as HTMLButtonElement
const zoomInButton = document.getElementById('zoom-in') as HTMLButtonElement
const zoomOutButton = document.getElementById('zoom-out') as HTMLButtonElement
const fitButton = document.getElementById('fit') as HTMLButtonElement
const zoomLabel = document.getElementById('zoom-level')!

/** Canvas text needs the web fonts loaded before the first draw. */
async function loadFonts() {
  const faces = ['600 20px "Antonio"', '400 20px "IM Fell English"', 'italic 400 20px "IM Fell English"', '400 20px "Newsreader"', '500 20px "Newsreader"', '600 20px "Newsreader"', 'italic 400 20px "Newsreader"', '300 20px "Libre Franklin"', '400 20px "Libre Franklin"', '500 20px "Libre Franklin"', '600 20px "Libre Franklin"', '700 20px "Libre Franklin"', '800 20px "Libre Franklin"', '400 20px "Archivo"', '500 20px "Archivo"', '600 20px "Archivo"', '700 20px "Archivo"', '800 20px "Archivo"', '700 20px "Archivo Narrow"', '400 20px "Six Caps"', '300 20px "Jost"', '400 20px "Jost"', '500 20px "Jost"', '600 20px "Jost"', '300 20px "Spectral"', '400 20px "Spectral"', '500 20px "Spectral"', 'italic 400 20px "Spectral"', '700 20px "Bricolage Grotesque"', '400 20px "La Belle Aurore"']
  const timeout = new Promise((resolve) => setTimeout(resolve, 4000))
  await Promise.race([Promise.all(faces.map((f) => document.fonts.load(f))), timeout])
}

/**
 * Updates part of a page's texture in place (a hover, a film frame) instead of re-sending the
 * whole page: at high zoom a page is up to 4416 px square, and a whole upload costs more than a
 * frame. The region is copied, upside down (the texture is stored bottom row first), into a
 * scratch canvas and from there into the texture.
 */
function regionUploader(renderer: THREE.WebGLRenderer) {
  const gl = renderer.getContext() as WebGL2RenderingContext
  if (typeof WebGL2RenderingContext === 'undefined' || !(gl instanceof WebGL2RenderingContext)) return null
  const scratch = document.createElement('canvas')
  const sc = scratch.getContext('2d')!
  return (page: PageCanvas, x: number, y: number, w: number, h: number) => {
    const texture = page.texture
    const props = renderer.properties.get(texture) as { __webglTexture?: WebGLTexture; __version?: number }
    const canvas = page.canvas
    if (!props.__webglTexture || props.__version !== texture.version) return false
    // the scratch canvas only grows, in steps, so most regions reuse it as it is
    if (scratch.width < w || scratch.height < h) {
      scratch.width = Math.max(scratch.width, Math.ceil(w / 256) * 256)
      scratch.height = Math.max(scratch.height, Math.ceil(h / 256) * 256)
    }
    sc.setTransform(1, 0, 0, -1, 0, h)
    sc.globalCompositeOperation = 'copy'
    sc.drawImage(canvas, x, y, w, h, 0, 0, w, h)
    const state = renderer.state
    state.bindTexture(gl.TEXTURE_2D, props.__webglTexture)
    state.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
    state.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, texture.premultiplyAlpha)
    state.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE)
    state.pixelStorei(gl.UNPACK_ALIGNMENT, 4)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, x, canvas.height - y - h, w, h, gl.RGBA, gl.UNSIGNED_BYTE, scratch)
    if (texture.generateMipmaps) gl.generateMipmap(gl.TEXTURE_2D)
    return true
  }
}

async function start() {
  await loadFonts()

  // --- renderer, scene, light: the same setup as the reference three.js demo -------------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.BasicShadowMap
  renderer.domElement.tabIndex = 0
  renderer.domElement.setAttribute('aria-label', 'Interactive magazine. Use the arrow keys to turn pages.')
  host.append(renderer.domElement)

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50)
  const sunPosition: [number, number, number] = [-3.5, 2.8, 6]

  PageCanvas.uploadRegion = regionUploader(renderer)
  // development: ?verify checks every partial redraw against a whole one
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('verify')) PageCanvas.verify = true
  // development: ?whole redraws whole pages, every page every frame, as before (to compare)
  const whole = import.meta.env.DEV && new URLSearchParams(location.search).has('whole')
  if (whole) PageCanvas.partial = false
  const pages: PageCanvas[] = buildHousingIssue()
  const anisotropy = renderer.capabilities.getMaxAnisotropy()
  for (const page of pages) {
    page.texture.anisotropy = anisotropy
    // start light; the open pages sharpen to the zoom's needs a moment later
    page.setScale(0.5)
    page.render()
  }

  // Cool white stock with a finer, slightly stronger tooth, as heavy as the glossy cover: it
  // lies flat, turns stiffly and hides the other side. Ink gloss is off; each sheet's finish
  // (glossy cover, matte inside) is set in paperDetail.
  const PAPER = {
    backColor: '#f6f7f9',
    grainScale: 1.9,
    grainStrength: 0.2,
    inkGloss: 0,
    wrinkles: 0.18,
    bulge: 0.5,
    showThrough: 0.008,
    sheetGap: 0.0012,
  }
  /** The sheets that carry these pages are glossy cover stock. */
  const cover = new Set<THREE.Texture>([pages[0].texture, pages[pages.length - 1].texture])

  const magazine = new LeafThroughObject(
    { renderer, camera },
    {
      pages: pages.map((p) => ({ src: p.texture, alt: p.options.alt, text: p.options.text })),
      pageAspect: PAGE_H / PAGE_W,
      // Clicks and hovers belong to the page content; drag (at the fitted view), the arrow keys
      // and the buttons turn pages. Keys are handled here, so they work while zoomed too.
      // No press-and-hold riffle: it starts after a fifth of a second still, which is how most
      // people begin a drag, and it drops the drag they meant to make.
      interaction: { keyboard: false, click: false, hover: false, hold: false },
      lighting: { sun: { position: sunPosition } },
      paper: PAPER,
      // An easy swipe. The library measures a drag against its spread view, about 3.1 page
      // widths: a whole turn now takes about 1.2 page widths of travel (half its default), and a
      // flick of about 6% of a page's width (some 40 px on a laptop) is enough to finish one.
      motion: { curl: 0.55, dragDistance: 0.38, commitThreshold: 0.05 },
    },
  )
  scene.add(magazine)

  // A drag far across a page always finishes its turn. leafthrough puts a page back when the
  // browser cancels the gesture (pointercancel, or capture lost near the window's edge) however far
  // it had gone; such a release now counts as a let-go where the pointer last was, so the turn
  // completes once the page is past the threshold.
  type Engine = { press: { id: number } | null; drag: { forward: boolean; base: number; progress: number } | null; release(e: PointerEvent): void; __sure?: boolean }
  const lastPointer = { x: 0, y: 0 }
  window.addEventListener('pointermove', (e) => ((lastPointer.x = e.clientX), (lastPointer.y = e.clientY)), { capture: true, passive: true })
  function sureRelease() {
    const engine = (magazine as unknown as { view?: { engine?: Engine } }).view?.engine
    if (!engine || engine.__sure || typeof engine.release !== 'function') return
    engine.__sure = true
    const release = engine.release.bind(engine)
    engine.release = (e: PointerEvent) => {
      const d = engine.drag
      if (e.type !== 'pointerup' && engine.press && e.pointerId === engine.press.id && d) {
        const travelled = d.forward ? d.progress - d.base : d.base - d.progress
        if (travelled >= 0.25) return release(new PointerEvent('pointerup', { pointerId: e.pointerId, clientX: lastPointer.x, clientY: lastPointer.y }))
      }
      release(e)
    }
  }
  // neutral studio light: a white key and a cool grey bounce, so the stock keeps its own colour
  scene.add(new THREE.HemisphereLight('#fbfcfd', '#c6c9ce', 2.15))
  const sun = new THREE.DirectionalLight('#ffffff', 2.05)
  sun.position.set(...sunPosition)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -3.8, right: 2.4, top: 2, bottom: -2, near: 0.5, far: 14 })
  sun.shadow.bias = -0.0007
  sun.shadow.normalBias = 0.002
  scene.add(sun, sun.target)
  // no table: the magazine floats over the backdrop, with a soft drop shadow under it
  const floatShadow = createFloatShadow()
  scene.add(floatShadow.mesh)
  // zoomed in, the shadow map follows the view and the paper shows finer grain
  const focusShadow = shadowFocus(sun, camera)
  // the 1974 newspaper, which takes the magazine's place when visual 2's "Why?" is asked
  const paper = createPaperSwap({ scene, renderer, camera, sunPosition, magazine, magazineShadow: floatShadow, anisotropy, onSwap: () => fitAll() })
  // a page's own links (the cover's chapter list) turn the magazine
  onGoToPage((n) => paper.active || magazine.goTo(n))

  // --- camera framing and zoom --------------------------------------------------------------
  // At zoom 1 the pages fill the window. Zoom and pan ease toward their targets every frame,
  // so wheel, pinch, buttons and keys all move smoothly.
  const MAX_ZOOM = 6
  const view = { z: 1, x: 0, y: 0 }
  const goal = { z: 1, x: 0, y: 0 }
  let shift = 0
  /**
   * Which sides of the spine have a sheet lying at rest. Reads the spread engine's sheets
   * (progress 0: resting on the right, 1: on the left), which leafthrough keeps private; if they
   * aren't there, falls back to the visible pages, which lag a turn.
   */
  function restingSides(closed: boolean, visible: number[]) {
    const sheets = (magazine as unknown as { view?: { engine?: { sheets?: { progress: number }[] } } }).view?.engine?.sheets
    if (Array.isArray(sheets) && sheets.length && sheets.every((s) => typeof s.progress === 'number')) {
      return { left: sheets.some((s) => s.progress >= 1), right: sheets.some((s) => s.progress <= 0) }
    }
    return { left: !closed || visible[0] !== 0, right: !closed || visible[0] === 0 }
  }
  let fit = 1

  function metrics() {
    const width = Math.max(1, host.clientWidth)
    const height = Math.max(1, host.clientHeight)
    // the magazine, or the newspaper while it stands in for it
    const box = paper.frame(magazine.bounds.pages)
    // The spread reaches almost to the sides; above and below it leaves room for the header,
    // the toolbar and the float shadow
    const padX = Math.min(72, Math.max(20, width * 0.03))
    const padY = Math.min(84, Math.max(20, height * 0.07))
    fit = Math.min((width - 2 * padX) / box.width, (height - 2 * padY) / box.height)
    return { width, height, box }
  }

  function clampGoal() {
    const { box } = metrics()
    goal.z = THREE.MathUtils.clamp(goal.z, 1, MAX_ZOOM)
    const mx = (box.width / 2) * (1 - 1 / goal.z) + (goal.z > 1 ? 0.04 : 0)
    const my = (box.height / 2) * (1 - 1 / goal.z) + (goal.z > 1 ? 0.04 : 0)
    goal.x = THREE.MathUtils.clamp(goal.x, -mx, mx)
    goal.y = THREE.MathUtils.clamp(goal.y, -my, my)
    if (goal.z === 1) goal.x = goal.y = 0
  }

  /** Zooms by `factor`, keeping the point under (px, py) where it is. */
  function zoomAt(factor: number, px: number, py: number) {
    const { width, height, box } = metrics()
    const s0 = fit * goal.z
    const cx = box.x + box.width / 2 + shift + goal.x
    const cy = box.y + box.height / 2 + goal.y
    const wx = cx + (px - width / 2) / s0
    const wy = cy - (py - height / 2) / s0
    goal.z = THREE.MathUtils.clamp(goal.z * factor, 1, MAX_ZOOM)
    const s1 = fit * goal.z
    goal.x = wx - (px - width / 2) / s1 - (box.x + box.width / 2 + shift)
    goal.y = wy + (py - height / 2) / s1 - (box.y + box.height / 2)
    clampGoal()
  }
  const zoomCentre = (factor: number) => zoomAt(factor, host.clientWidth / 2, host.clientHeight / 2)
  const fitAll = () => Object.assign(goal, { z: 1, x: 0, y: 0 })

  function frame(dt: number) {
    const { height, box } = metrics()
    const visible = magazine.visiblePages
    const closed = magazine.layout === 'spread' && visible.length === 1
    const target = closed && !paper.active ? (visible[0] === 0 ? 0.5 : -0.5) : 0
    shift += (target - shift) * Math.min(1, dt * 4)
    // The shadow lies only under a side where a sheet is at rest: while the cover (or the back
    // cover) lifts away or hasn't landed yet, that side is bare and a shadow there would show
    // with nothing above it.
    const mb = magazine.bounds.pages
    const mid = mb.x + mb.width / 2
    const { left, right } = restingSides(closed, visible)
    floatShadow.update(dt, left ? mb.x : mid, mb.y, right ? mb.x + mb.width : mid, mb.y + mb.height)
    const k = 1 - Math.exp(-dt * 14)
    view.z += (goal.z - view.z) * k
    view.x += (goal.x - view.x) * k
    view.y += (goal.y - view.y) * k
    const scale = fit * view.z
    const distance = height / scale / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    camera.position.set(box.x + box.width / 2 + shift + view.x, box.y + box.height / 2 + view.y, distance)
    camera.updateMatrixWorld()
    // zoomed in, a drag pans; at the fitted view it turns the page
    magazine.enabled = goal.z <= 1.01 && !paper.active
    document.body.classList.toggle('zoomed', goal.z > 1.01)
    zoomLabel.textContent = `${Math.round(view.z * 100)}%`
  }

  // --- page resolution follows the zoom ------------------------------------------------------
  const STEPS = [0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3]
  const maxScale = Math.min(3, renderer.capabilities.maxTextureSize / PAGE_H)
  const step = (s: number) => Math.min(maxScale, STEPS.find((v) => v >= s) ?? 3)
  /** The page resolution a zoom needs. */
  const need = (z: number) => step(((fit * z * renderer.getPixelRatio()) / PAGE_W) * 1.05)
  let settled = 0
  /** How many pages away from the open ones. */
  const away = (page: PageCanvas) => Math.min(...magazine.visiblePages.map((v) => Math.abs(v - page.index)))
  function sharpen(dt: number) {
    settled = Math.abs(goal.z - view.z) < 0.004 ? settled + dt : 0
    const near = need(1)
    const distance = away
    for (const page of pages) {
      const d = distance(page)
      if (d === 0) {
        // zooming in: start on the resolution the zoom is heading for, straight away;
        // zooming out: keep the sharp copy until the view settles, then lighten it
        const want = need(Math.max(view.z, goal.z))
        if (want > page.targetScale + 0.01 || (want < page.targetScale - 0.01 && settled > 0.6)) page.requestScale(want)
      } else if (settled > 0.6 && !magazine.turning) {
        page.requestScale(d <= 2 ? near : 0.5)
      }
    }
    // the newspaper, sharper as the zoom settles in
    if (paper.active && (settled > 0.3 || goal.z > view.z)) {
      const px = fit * Math.max(view.z, goal.z) * renderer.getPixelRatio() * paper.width * 1.05
      paper.sharpen([1, 1.5, 2].find((v) => v * NEWS_W >= px) ?? 2)
    }
    // draw pending re-renders a slice at a time, open pages first; at most one finished page
    // swaps in per frame, so two big texture uploads never land in the same frame
    let budget = 5
    for (const page of [...pages].sort((p, q) => distance(p) - distance(q))) {
      if (!page.building) continue
      const t = performance.now()
      const swapped = page.progress(budget)
      budget -= performance.now() - t
      if (swapped || budget <= 0) break
    }
  }

  // --- pointer → page pixel ---------------------------------------------------------------
  // The paper bends in the vertex shader, so a three.js raycast can't hit the bent surface.
  // Resting pages lie (almost) flat on the magazine's z = 0 plane, so intersect that instead
  // and map the point into the page canvas.
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
  const inverse = new THREE.Matrix4()
  const localRay = new THREE.Ray()
  const point = new THREE.Vector3()
  const aspect = PAGE_H / PAGE_W

  /** leafthrough's sheetRestingLift (page x from the spine, 0 to 1), before the bulge factor */
  function restingLift(x: number) {
    const smooth = (a: number, b: number, v: number) => {
      const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
      return t * t * (3 - 2 * t)
    }
    if (x <= 0.14) return 0.04 * Math.sin((x / 0.14) * Math.PI / 2)
    if (x <= 0.58) return 0.04 + (0.035 - 0.04) * smooth(0.14, 0.58, x)
    if (x <= 0.72) return 0.035 + (0.04 - 0.035) * smooth(0.58, 0.72, x)
    const t = (x - 0.72) / 0.28
    return 0.04 + (0.03 - 0.04) * (1 - Math.cos(t * Math.PI / 2))
  }

  function pageAt(clientX: number, clientY: number): { page: PageCanvas; x: number; y: number } | null {
    if (magazine.turning || paper.active) return null
    const rect = renderer.domElement.getBoundingClientRect()
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    magazine.updateWorldMatrix(true, false)
    localRay.copy(raycaster.ray).applyMatrix4(inverse.copy(magazine.matrixWorld).invert())
    // a resting page bulges up off z = 0 (leafthrough's resting lift, times the paper's bulge):
    // meet the ray at the paper's own height, or the pointer lands a few units off, outward
    let z = 0
    for (let i = 0; i < 3; i++) {
      plane.constant = -z
      if (!localRay.intersectPlane(plane, point)) return null
      z = restingLift(Math.min(1, Math.abs(point.x))) * PAPER.bulge
    }
    const v = (aspect / 2 - point.y) / aspect
    if (v < 0 || v > 1) return null
    const visible = magazine.visiblePages
    let index: number | undefined
    let u: number
    if (magazine.layout === 'spread') {
      // the spine is x = 0: even pages (sheet fronts) on the right, odd on the left
      const right = point.x >= 0
      index = visible.find((p) => p % 2 === (right ? 0 : 1))
      u = right ? point.x : point.x + 1
    } else {
      index = visible[0]
      u = point.x
    }
    if (index === undefined || u < 0 || u > 1) return null
    return { page: pages[index], x: u * PAGE_W, y: v * PAGE_H }
  }

  /**
   * Zoomed in, the part of each open page that's on screen (page units, with a margin for the
   * paper's bulge and the next moment of a pan); null at the fitted view, during a turn, and for
   * pages off view. Pages draw their changes only there; the rest waits until it scrolls in.
   */
  const corner = new THREE.Vector2()
  const VIEW_LIMITED = false
  function pageViews() {
    for (const page of pages) page.view = null
    // off: drawing only the part in view left the rest white when zooming back out. Pages now
    // always draw whole (still a slice per frame while sharpening, and changes only where they are)
    if (!VIEW_LIMITED) return
    if (Math.max(view.z, goal.z) < 1.15 || magazine.turning || paper.active || intro.active) return
    magazine.updateWorldMatrix(true, false)
    inverse.copy(magazine.matrixWorld).invert()
    plane.constant = 0
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const [cx, cy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      raycaster.setFromCamera(corner.set(cx, cy), camera)
      localRay.copy(raycaster.ray).applyMatrix4(inverse)
      if (!localRay.intersectPlane(plane, point)) return
      x0 = Math.min(x0, point.x)
      x1 = Math.max(x1, point.x)
      y0 = Math.min(y0, point.y)
      y1 = Math.max(y1, point.y)
    }
    for (const index of magazine.visiblePages) {
      // the spine is x = 0: even pages on the right, odd on the left
      const left = magazine.layout === 'spread' && index % 2 === 1
      const ux0 = left ? x0 + 1 : x0
      const ux1 = left ? x1 + 1 : x1
      const margin = 0.06 * Math.max(ux1 - ux0, (y1 - y0) / aspect) + 0.03
      const px0 = Math.max(0, ux0 - margin) * PAGE_W
      const px1 = Math.min(1, ux1 + margin) * PAGE_W
      const py0 = Math.max(0, (aspect / 2 - y1) / aspect - margin) * PAGE_H
      const py1 = Math.min(1, (aspect / 2 - y0) / aspect + margin) * PAGE_H
      if (px1 <= px0 || py1 <= py0) {
        // off screen altogether: nothing of it needs drawing yet
        pages[index].view = { x: 0, y: 0, w: 0, h: 0 }
        continue
      }
      const all = px0 <= 0 && py0 <= 0 && px1 >= PAGE_W && py1 >= PAGE_H
      pages[index].view = all ? null : { x: px0, y: py0, w: px1 - px0, h: py1 - py0 }
    }
  }

  let hovered: PageCanvas | null = null
  function hover(page: PageCanvas | null) {
    if (hovered && hovered !== page) hovered.leave()
    hovered = page
  }

  const canvas = renderer.domElement
  let pan: { x: number; y: number; gx: number; gy: number } | null = null
  // a zoomed map on a page takes presses and drags before the magazine does (capture phase, so it
  // runs before leafthrough's own listeners and can keep a page from turning)
  let held: PageCanvas | null = null
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0) return
      // where the press began, for the click that may follow: set here too, because a page that
      // takes the press stops it before the listener below would see it
      down = { x: e.clientX, y: e.clientY }
      const hit = pageAt(e.clientX, e.clientY)
      if (hit && hit.page.grab(hit.x, hit.y)) {
        held = hit.page
        canvas.setPointerCapture(e.pointerId)
        canvas.style.cursor = 'grabbing'
        e.stopImmediatePropagation()
      }
    },
    { capture: true },
  )
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!held) return
      const hit = pageAt(e.clientX, e.clientY)
      if (hit?.page === held) held.drag(hit.x, hit.y)
      e.stopImmediatePropagation()
    },
    { capture: true },
  )
  const letGo = () => {
    held?.release()
    held = null
  }
  canvas.addEventListener('pointerup', letGo, { capture: true })
  canvas.addEventListener('pointercancel', letGo, { capture: true })

  canvas.addEventListener('pointermove', (e) => {
    if (pan) {
      const s = fit * goal.z
      goal.x = pan.gx - (e.clientX - pan.x) / s
      goal.y = pan.gy + (e.clientY - pan.y) / s
      clampGoal()
      return
    }
    if (e.buttons) return // dragging a page
    const hit = pageAt(e.clientX, e.clientY)
    hover(hit?.page ?? null)
    const cursor = hit ? hit.page.pointer(hit.x, hit.y) : null
    canvas.style.cursor = cursor ?? (goal.z > 1.01 ? 'grab' : magazine.covers(e.clientX, e.clientY) ? 'grab' : '')
  })
  canvas.addEventListener('pointerleave', () => hover(null))

  // A drag that turns a page also ends in a click: only take presses that stayed put.
  let down = { x: 0, y: 0 }
  canvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY }
    if (goal.z > 1.01 && e.button === 0) {
      pan = { x: e.clientX, y: e.clientY, gx: goal.x, gy: goal.y }
      canvas.setPointerCapture(e.pointerId)
      canvas.style.cursor = 'grabbing'
    }
  })
  const endPan = () => {
    pan = null
  }
  canvas.addEventListener('pointerup', endPan)
  canvas.addEventListener('pointercancel', endPan)

  // At the fitted view a sideways two-finger swipe turns one page: the swipe's travel is summed
  // until it is clearly sideways and long enough, then the page turns and the rest of that gesture
  // (and its momentum) is ignored until the fingers have been still for a moment.
  const SWIPE = { distance: 70, quiet: 220 }
  let swiped = { x: 0, y: 0, last: 0, spent: false }
  function swipe(dx: number, dy: number) {
    const now = performance.now()
    if (now - swiped.last > SWIPE.quiet) swiped = { x: 0, y: 0, last: now, spent: false }
    swiped.last = now
    if (swiped.spent) return
    swiped.x += dx
    swiped.y += dy
    if (Math.abs(swiped.x) < SWIPE.distance || Math.abs(swiped.x) < Math.abs(swiped.y) * 1.5) return
    swiped.spent = true
    if (swiped.x > 0) magazine.next()
    else magazine.prev()
  }

  // Pinch (ctrl + wheel) and a mouse wheel zoom toward the pointer; a two-finger scroll pans.
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      const mouseWheel = e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 40 && Number.isInteger(e.deltaY))
      const zooming = e.ctrlKey || e.metaKey || mouseWheel
      const factor = zooming ? Math.exp(-(e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY) * (e.ctrlKey ? 0.012 : 0.0022)) : 1
      // an open map under the pointer zooms (or scrolls) itself; elsewhere the magazine does
      const hit = pageAt(e.clientX, e.clientY)
      if (hit) {
        const perPx = PAGE_W / (fit * goal.z)
        if (hit.page.wheel(hit.x, hit.y, zooming ? { zoom: factor } : { pan: [e.deltaX * perPx, e.deltaY * perPx] })) return
      }
      if (zooming) {
        zoomAt(factor, e.clientX, e.clientY)
      } else if (goal.z <= 1.01 && !paper.active) {
        swipe(e.deltaX, e.deltaY)
      } else if (goal.z > 1.01) {
        const s = fit * goal.z
        goal.x += e.deltaX / s
        goal.y -= e.deltaY / s
        clampGoal()
      }
    },
    { passive: false },
  )
  canvas.addEventListener('dblclick', (e) => {
    if (goal.z > 1.4) fitAll()
    else zoomAt(2.6, e.clientX, e.clientY)
  })

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return
    if (e.key === 'ArrowRight') paper.active || magazine.next()
    else if (e.key === 'ArrowLeft') paper.active || magazine.prev()
    else if (e.key === '+' || e.key === '=') zoomCentre(1.4)
    else if (e.key === '-' || e.key === '_') zoomCentre(1 / 1.4)
    else if (e.key === '0') fitAll()
    else return
    e.preventDefault()
  })
  zoomInButton.addEventListener('click', () => zoomCentre(1.5))
  zoomOutButton.addEventListener('click', () => zoomCentre(1 / 1.5))
  fitButton.addEventListener('click', fitAll)
  canvas.addEventListener('click', (e) => {
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return
    const hit = pageAt(e.clientX, e.clientY)
    // a click may change the facing page too (a door opens its view there): redraw both whole
    if (hit?.page.click(hit.x, hit.y)) for (const i of magazine.visiblePages) pages[i].refresh()
  })

  // Eye tracking: a viewport point becomes a page point, and the margin (in screen px) becomes
  // page units at the current zoom, so targets are equally forgiving zoomed in or out.
  setupGaze({
    targetAt(x, y, slackPx) {
      const hit = pageAt(x, y)
      if (!hit) return null
      const unitsPerPx = PAGE_W / (fit * view.z)
      return hit.page.gazeTarget(hit.x, hit.y, slackPx * unitsPerPx)
    },
    onTarget: (t) => focus.set(t?.keys ?? null),
  })

  // development only: where a page point lands on screen (to aim synthetic gaze in tests)
  if (import.meta.env.DEV) {
    // the page canvases, so tests can point, click and read a page at its own resolution
    ;(window as unknown as Record<string, unknown>).__pages = pages
    ;(window as unknown as Record<string, unknown>).__magazine = magazine
    ;(window as unknown as Record<string, unknown>).__paper = paper
    ;(window as unknown as Record<string, unknown>).__three = { renderer, scene, camera, sun }
    ;(window as unknown as Record<string, unknown>).__view = () => ({ camera: camera.position.toArray(), view, goal, shift, visible: magazine.visiblePages, layout: magazine.layout })
    ;(window as unknown as Record<string, unknown>).__pageToScreen = (index: number, px: number, py: number) => {
      const u = px / PAGE_W
      const v = py / PAGE_H
      const x = magazine.layout === 'spread' && index % 2 === 1 ? u - 1 : u
      const p = new THREE.Vector3(x, aspect / 2 - v * aspect, 0).applyMatrix4(magazine.matrixWorld).project(camera)
      const rect = renderer.domElement.getBoundingClientRect()
      return [rect.left + ((p.x + 1) / 2) * rect.width, rect.top + ((1 - p.y) / 2) * rect.height]
    }
  }

  prevButton.addEventListener('click', () => paper.active || magazine.prev())
  nextButton.addEventListener('click', () => paper.active || magazine.next())
  function sync() {
    const visible = magazine.visiblePages
    prevButton.disabled = visible.includes(0)
    nextButton.disabled = visible.includes(pages.length - 1)
  }
  magazine.addEventListener('pagechange', sync)

  // what the glossy cover reflects
  setEnvironment(studioEnvironment(renderer))

  // --- the opening ---------------------------------------------------------------------------
  const intro = createIntro({ renderer, scene, camera, magazine, shadow: floatShadow })
  // any key, wheel or press during the opening lands the magazine at once, and does nothing else
  const skipIntro = (e: Event) => {
    if (!intro.active) return
    intro.skip()
    e.preventDefault()
    e.stopPropagation()
  }
  for (const type of ['keydown', 'wheel', 'pointerdown', 'dblclick', 'click']) {
    window.addEventListener(type, skipIntro, { capture: true, passive: false })
  }

  magazine.addEventListener('ready', () => {
    hint.textContent = 'Hover highlighted phrases · pinch or scroll-wheel to zoom · ← → to turn'
    sync()
    if (intro.active) intro.begin()
  })

  function resize() {
    const width = Math.max(1, host.clientWidth)
    const height = Math.max(1, host.clientHeight)
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  new ResizeObserver(resize).observe(host)
  resize()

  let last = performance.now()
  renderer.setAnimationLoop((now) => {
    const dt = Math.min((now - last) / 1000, 0.05)
    last = now
    if (magazine.turning && hovered) hover(null)
    const visible = new Set(magazine.visiblePages)
    sureRelease()
    PageCanvas.turning = magazine.turning
    for (const page of pages) page.update(dt, now / 1000, visible.has(page.index))
    pageViews()
    // Draw what is on view now. Pages a turn or two away keep up, one per frame; the rest wait
    // until they come near (a hover that lights marks across the issue doesn't redraw it all).
    let spare = 1
    for (const page of pages) {
      if (!page.pending) continue
      if (visible.has(page.index) || whole) page.render()
      else if (spare > 0 && away(page) <= 2) {
        page.render()
        spare--
      }
    }
    intro.update(dt)
    paper.update(dt, now)
    frame(dt)
    sharpen(dt)
    magazine.tick(now)
    refinePaper(magazine, cover)
    focusShadow()
    if (!intro.render()) renderer.render(scene, camera)
  })
}

start()
