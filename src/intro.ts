import * as THREE from 'three'

// The opening: the magazine settles onto the backdrop from a little above and in front of it,
// out of focus at first and sharpening as it lands, while its shadow gathers underneath.
//
// Kept light for weak laptops: the scene is drawn once per frame into a mipmapped target, and
// the defocus takes 16 taps from the prefiltered mip chain, however wide it is, instead of a
// kernel that grows with the radius. Once it's sharp, rendering goes back to the canvas.

export interface IntroHost {
  renderer: THREE.WebGLRenderer
  scene: THREE.Scene
  camera: THREE.PerspectiveCamera
  /** What lands: moved during the opening, back at the origin when it ends. */
  magazine: THREE.Object3D
  /** The shadow under it, which spreads and fades with the height. */
  shadow: { lift(amount: number): void }
}

const DURATION = 1.6
const FROM = new THREE.Vector3(0, 0.35, 0.3) // above, and nearer the viewer, in page widths
const MAX_BLUR = 5 // log2 of the defocus radius at the start: 32 px
const SHARP = 0.12 // below this, render straight to the canvas
const CHROME_AT = 0.55 // share of the way in when the header and toolbar fade in

// cubic ease-out: it drifts down, slowing as it touches
const land = (t: number) => 1 - (1 - Math.min(1, t)) ** 3

export function createIntro(h: IntroHost) {
  const { renderer, scene, camera, magazine, shadow } = h
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  const size = renderer.getDrawingBufferSize(new THREE.Vector2())
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
  })
  const focus = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: target.texture },
      uLevel: { value: MAX_BLUR },
      uOpacity: { value: 0 },
      uTexel: { value: new THREE.Vector2(1 / size.x, 1 / size.y) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene;
      uniform float uLevel;
      uniform float uOpacity;
      uniform vec2 uTexel;
      varying vec2 vUv;
      void main() {
        // A lens-like defocus: 16 taps over a disc (a Vogel spiral). Each tap reads a mip level
        // whose texels are wider than the gap between taps, so they overlap; and the spiral
        // turns by a different angle at every pixel, so the mip chain's square texels never
        // line up into a visible grid.
        float radius = exp2(uLevel) - 1.0; // 0 px at level 0, so the hand-off to the canvas is seamless
        float lod = max(uLevel - 1.0, 0.0);
        float spin = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        vec4 c = vec4(0.0);
        for (int i = 0; i < 16; i++) {
          float r = sqrt((float(i) + 0.5) / 16.0);
          float theta = float(i) * 2.39996323 + spin;
          c += textureLod(tScene, vUv + vec2(cos(theta), sin(theta)) * r * radius * uTexel, lod);
        }
        c /= 16.0;
        // the scene is premultiplied: convert the colour itself, then put the coverage back
        float a = c.a;
        gl_FragColor = vec4(a > 1e-4 ? c.rgb / a : vec3(0.0), 1.0);
        #include <colorspace_fragment>
        gl_FragColor = vec4(gl_FragColor.rgb, 1.0) * a * uOpacity;
      }`,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NoBlending,
    toneMapped: false,
  })
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), focus)
  const quadScene = new THREE.Scene().add(quad)
  const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)

  let active = !reduced
  let started = false
  let time = 0
  let chromeShown = false

  function place(t: number) {
    const e = land(t)
    magazine.position.copy(FROM).multiplyScalar(1 - e)
    shadow.lift(1 - e)
    // focus follows the height: sharp only as it touches down
    focus.uniforms.uLevel.value = MAX_BLUR * (1 - e)
    focus.uniforms.uOpacity.value = THREE.MathUtils.smoothstep(t, 0, 0.3)
    if (!chromeShown && t >= CHROME_AT) {
      chromeShown = true
      document.body.classList.remove('intro')
    }
  }

  function finish() {
    active = false
    magazine.position.set(0, 0, 0)
    shadow.lift(0)
    document.body.classList.remove('intro')
    target.dispose()
    focus.dispose()
    quad.geometry.dispose()
  }

  if (active) {
    document.body.classList.add('intro')
    place(0)
  }

  return {
    get active() {
      return active
    },
    /** Starts the landing, once the pages are ready. */
    begin() {
      started = true
    },
    /** Any key, wheel or press: land now. */
    skip() {
      if (!active) return
      started = true
      time = DURATION
    },
    /** Advances the landing. Call before the frame is framed and rendered. */
    update(dt: number) {
      if (!active) return
      if (started) time += dt
      const t = Math.min(1, time / DURATION)
      place(t)
      if (t >= 1) finish()
    },
    /** Renders the frame through the defocus while it's soft. False if the caller should render. */
    render(): boolean {
      if (!active || (started && focus.uniforms.uLevel.value < SHARP && focus.uniforms.uOpacity.value >= 1)) return false
      renderer.getDrawingBufferSize(size)
      if (target.width !== size.x || target.height !== size.y) {
        target.setSize(size.x, size.y)
        focus.uniforms.uTexel.value.set(1 / size.x, 1 / size.y)
      }
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(scene, camera)
      renderer.setRenderTarget(null)
      renderer.render(quadScene, quadCamera)
      return true
    },
  }
}
