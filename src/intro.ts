import * as THREE from 'three'
import type { Text } from './page/elements'
import { PAGE_W } from './page/PageCanvas'

// The opening: the camera starts right up against the cover's title, which types itself
// onto the paper in big letters, then the camera pulls back to the whole magazine
// with a zoom blur. The letters are printed into the cover's own texture (a re-render costs a
// couple of milliseconds), so they sit in the paper with its grain and light, and there is
// nothing to hand over when the camera moves.

export interface Line {
  text: string
  font: string
  tracking: number
  lineHeight: number
  /** Left edge and top of the line, in page units. */
  left: number
  y: number
  el: Text | null
}

export interface IntroHost {
  host: HTMLElement
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  line: Line
  /** Height of a page in page widths. */
  aspect: number
  /** Screen px per world unit at zoom 1. */
  fit(): number
  /** World centre of the fitted view of the closed cover. */
  home(): THREE.Vector2
  /** Puts the camera at zoom `z`, centred on world point `c`. */
  look(z: number, c: THREE.Vector2): void
  done(): void
}

const HOLD_IN = 0.6 // blank paper, before the first letter
const PER_CHAR = 0.085
const HOLD_OUT = 0.75 // title complete, caret still blinking
const ZOOM = 2.2
const SHUTTER = 0.045 // seconds of "exposure" for the motion blur
const CARET = '|'

// a slow start, a long fast middle, a soft landing
const ease = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2)

export function createIntro(h: IntroHost) {
  const { renderer, scene, camera, line: credit } = h
  const el = credit.el
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  // --- zoom blur: the scene into a target, then a radial smear to the screen -----------------
  const size = renderer.getDrawingBufferSize(new THREE.Vector2())
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { samples: 4, type: THREE.HalfFloatType })
  const blur = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: target.texture }, uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uStrength: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene;
      uniform vec2 uCenter;
      uniform float uStrength;
      varying vec2 vUv;
      void main() {
        vec2 d = vUv - uCenter;
        float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        vec4 sum = vec4(0.0);
        float total = 0.0;
        for (int i = 0; i < 28; i++) {
          float t = (float(i) + jitter) / 28.0;
          float w = 1.0 - 0.6 * t;
          // zooming out, each point arrived from further out: smear outward from it
          sum += texture2D(tScene, uCenter + d * (1.0 + uStrength * t)) * w;
          total += w;
        }
        gl_FragColor = sum / total;
        #include <colorspace_fragment>
      }`,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    toneMapped: false,
  })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blur)
  const quadScene = new THREE.Scene().add(quad)
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  // --- the line -----------------------------------------------------------------------------
  const measure = document.createElement('canvas').getContext('2d')!
  measure.font = credit.font
  ;(measure as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${credit.tracking}px`
  const lineWidth = measure.measureText(credit.text).width
  const left = credit.left
  const toWorld = (px: number, py: number) => new THREE.Vector2(px / PAGE_W, h.aspect / 2 - py / PAGE_W)
  const start = toWorld(left + lineWidth / 2, credit.y + credit.lineHeight / 2)
  // frame the line to fill most of the screen's width
  const startZoom = () => THREE.MathUtils.clamp((0.7 * h.host.clientWidth * PAGE_W) / (lineWidth * h.fit()), 2, 9)

  let shown: string | null = null
  function print(text: string) {
    if (!el || text === shown) return
    shown = text
    el.style.text = text
    el.invalidate()
  }

  let time = 0
  let started = false
  let active = !reduced && !!el
  let skipped = false
  let lastZ = 0

  if (active && el) {
    print('')
  }

  // Zooming out from (Z0, start) to (1, home) about one fixed point keeps the motion a pure
  // zoom, so the blur radiates from that point and nothing slides sideways.
  function pathAt(z: number, z0: number) {
    const home = h.home()
    const fixed = start.clone().multiplyScalar(z0).sub(home).divideScalar(z0 - 1)
    return { c: fixed.clone().sub(fixed.clone().sub(home).divideScalar(z)), fixed, home }
  }

  const typeEnd = () => HOLD_IN + credit.text.length * PER_CHAR
  const zoomStart = () => typeEnd() + HOLD_OUT

  function finish() {
    active = false
    print(credit.text)
    target.dispose()
    blur.dispose()
    quad.geometry.dispose()
    document.body.classList.remove('intro')
    h.done()
  }

  if (active) document.body.classList.add('intro')

  return {
    get active() {
      return active
    },
    /** The zoom the opening starts at (the cover's resolution should be ready for it). */
    get startZoom() {
      return startZoom()
    },
    /** Starts the clock, once the magazine is on screen. */
    begin() {
      started = true
    },
    /** Jumps to the zoom-out: any key, wheel or press does this. */
    skip() {
      if (!active || !started || skipped || time >= zoomStart()) return
      skipped = true
      time = zoomStart()
    },
    /** Advances the opening and places the camera. Call before the frame's own framing. */
    update(dt: number) {
      if (!active) return
      if (started) time += dt
      const z0 = startZoom()

      const typeT = time - HOLD_IN
      const chars = skipped ? credit.text.length : THREE.MathUtils.clamp(Math.ceil(typeT / PER_CHAR), 0, credit.text.length)
      // the caret: solid while typing, blinking once done, gone when the camera moves
      const caret = time < zoomStart() && (time < typeEnd() || Math.floor((time - typeEnd()) / 0.38) % 2 === 1)
      print(credit.text.slice(0, chars) + (caret ? CARET : ''))

      const zt = THREE.MathUtils.clamp((time - zoomStart()) / ZOOM, 0, 1)
      const z = Math.exp(Math.log(z0) * (1 - ease(zt)))
      const { c, fixed, home } = pathAt(z, z0)
      h.look(z, c)

      // blur: how far the picture scales during one "exposure", radiating from the fixed point
      const rate = lastZ ? Math.abs(Math.log(lastZ / z)) / Math.max(dt, 1e-3) : 0
      lastZ = z
      const f = h.fit()
      blur.uniforms.uStrength.value = Math.min(0.16, rate * SHUTTER)
      blur.uniforms.uCenter.value.set(
        0.5 + ((fixed.x - home.x) * f) / h.host.clientWidth,
        0.5 + ((fixed.y - home.y) * f) / h.host.clientHeight,
      )

      if (zt >= 1) finish()
    },
    /** Renders the frame (through the blur while it's moving). False if the caller should. */
    render(): boolean {
      if (!active || blur.uniforms.uStrength.value < 0.002) return false
      renderer.getDrawingBufferSize(size)
      if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y)
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      renderer.render(quadScene, quadCamera)
      return true
    },
  }
}
