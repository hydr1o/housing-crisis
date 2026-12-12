import * as THREE from 'three'

// Leafthrough draws its paper with one 384 px grain tile stretched about 1.46 times across a
// page, and one 2048 px shadow map over the whole table. At the fitted view that's plenty;
// zoomed in, each grain texel covers a dozen screen pixels and turns into a soft blob, and the
// shadows go mushy. These two helpers add the detail the zoom asks for and leave the fitted
// view as it was.

// --- finish -------------------------------------------------------------------------------

// The issue is printed on two stocks: a glossy coated cover (front and back sheets) wrapped
// around matte uncoated pages. Each sheet takes its finish from the pages it carries.

/** How a sheet takes the light. */
export type Finish = 'matte' | 'glossy'
interface FinishSettings {
  metalness: number
  roughness: number
  /** Scales the fibre grain and its relief: coated stock is smoother. */
  grain: number
  /** How firmly ink keeps its printed value under light (1: never lifted; see INK_HOLD). */
  inkHold: number
  /** Ink density: >1 deepens and saturates the print, as on coated stock. */
  density: number
  /** Albedo of the sheet, to keep its overall brightness when the studio reflections add light. */
  albedo: number
  /** Strength of the studio reflections; 0 is none. */
  reflections: number
}
const FINISHES: Record<Finish, FinishSettings> = {
  // uncoated: no sheen at all, the light only shades the sheet
  matte: { metalness: 0, roughness: 0.66, grain: 1, inkHold: 1, density: 1, albedo: 1, reflections: 0 },
  // coated gloss: soft softbox streaks over everything, ink included, on a smooth, dense print
  glossy: { metalness: 0, roughness: 0.15, grain: 0.5, inkHold: 0.6, density: 1.1, albedo: 0.8, reflections: 1 },
}

/** Per sheet: its own finish uniforms, and the library's (to see which pages it carries). */
interface SheetState {
  own: {
    uPaperGrain: { value: number }
    uInkHold: { value: number }
    uDensity: { value: number }
    uFilmGrain: { value: THREE.Texture }
    uFilmGrainFront: { value: number }
    uFilmGrainBack: { value: number }
  }
  library: Record<string, THREE.IUniform> | null
}
const sheetState = new WeakMap<THREE.Material, SheetState>()

let environment: THREE.Texture | null = null
/** The reflections the glossy stock shows (a prefiltered environment map). */
export function setEnvironment(texture: THREE.Texture) {
  environment = texture
}

// --- film grain over a page ----------------------------------------------------------------

/**
 * A moving film grain laid over a whole page, as an overlay blend at `strength`: done here, in the
 * sheet's shader, at screen resolution, it costs one texture lookup. Drawn into the page's canvas
 * it meant blending the whole page, every frame, and re-sending it to the GPU.
 */
const filmGrain = new Map<THREE.Texture, { map: THREE.Texture; strength: number }>()
const NO_GRAIN = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1)
NO_GRAIN.needsUpdate = true

/** Lays `video` (grey grain around mid grey) over the page whose texture is `page`. */
export function layFilmGrain(page: THREE.Texture, video: HTMLVideoElement, strength: number) {
  const map = new THREE.VideoTexture(video)
  // the grain's values are blended as they are stored, as the canvas's overlay did
  map.colorSpace = THREE.NoColorSpace
  map.generateMipmaps = false
  map.minFilter = THREE.LinearFilter
  filmGrain.set(page, { map, strength })
}

// The page's colour, before lighting: where the grain is laid on.
const FACE = 'vec4 faceColor = gl_FrontFacing ? frontColor : backColor;'
const FILM_GRAIN = /* glsl */ `
  ${FACE}
  {
    float grainStrength = gl_FrontFacing ? uFilmGrainFront : uFilmGrainBack;
    if (grainStrength > 0.0) {
      vec2 grainUv = gl_FrontFacing ? vSheetUv : vec2(1.0 - vSheetUv.x, vSheetUv.y);
      vec3 g = texture2D(uFilmGrain, grainUv).rgb;
      // canvas blends in sRGB values: go there, overlay, come back
      vec3 d = pow(max(faceColor.rgb, vec3(0.0)), vec3(1.0 / 2.2));
      vec3 o = mix(2.0 * d * g, 1.0 - 2.0 * (1.0 - d) * (1.0 - g), step(0.5, d));
      faceColor.rgb = pow(mix(d, o, grainStrength), vec3(2.2));
    }
  }
`

// --- grain and fibre relief ---------------------------------------------------------------

// The library's own grain lookup, which this replaces.
const GRAIN = /float pattern = texture2D\(uPattern,[^\n]*\n\s*pattern = 2\.0 \* pow\(pattern, 7\.0\);/

const GRAIN_FUNCTIONS = /* glsl */ `
  uniform float uPaperGrain;
  uniform float uInkHold;
  uniform float uDensity;
  uniform sampler2D uFilmGrain;
  uniform float uFilmGrainFront;
  uniform float uFilmGrainBack;
  float paperHeight;
  float paperRelief;
  float paperSpeck(float g) { return 2.0 * pow(g, 7.0); }
  // cubic B-spline lookup from four bilinear taps: magnified, it stays smooth where bilinear
  // shows its texel grid (in the specks, and much worse in a bump's derivatives)
  float paperSmooth(vec2 p) {
    vec2 size = vec2(textureSize(uPattern, 0));
    vec2 t = p * size - 0.5;
    vec2 f = fract(t);
    t -= f;
    vec2 f2 = f * f, f3 = f2 * f;
    vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0;
    vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0;
    vec2 w2 = (1.0 + 3.0 * f + 3.0 * f2 - 3.0 * f3) / 6.0;
    vec2 w3 = f3 / 6.0;
    vec2 s0 = w0 + w1, s1 = w2 + w3;
    vec2 c0 = (t - 0.5 + w1 / s0) / size;
    vec2 c1 = (t + 1.5 + w3 / s1) / size;
    return mix(
      mix(textureLod(uPattern, vec2(c1.x, c0.y), 0.0).r, textureLod(uPattern, c0, 0.0).r, s0.x),
      mix(textureLod(uPattern, c1, 0.0).r, textureLod(uPattern, vec2(c0.x, c1.y), 0.0).r, s0.x),
      s1.y);
  }
  // The grain at every scale the screen can show. The base tile is sampled as before; finer
  // copies of it (scaled, turned, offset, so they don't line up) fade in only once the zoom
  // makes them resolvable, and break the magnified specks up into fibres. Their weights keep
  // the paper's average tone where it was.
  float paperGrain(vec2 uv) {
    vec2 p = uv * PATTERN_SIZE * vec2(1.0, SHEET_ASPECT);
    vec2 texels = p * vec2(textureSize(uPattern, 0));
    float footprint = max(length(dFdx(texels)), length(dFdy(texels)));
    float zoom = 1.0 / max(footprint, 1e-4); // screen pixels per base texel
    float fine = smoothstep(3.2, 7.0, zoom);
    float finer = smoothstep(7.5, 14.0, zoom);
    paperRelief = smoothstep(2.6, 6.5, zoom);

    float smooth1 = paperRelief > 0.0 ? paperSmooth(p) : 0.0;
    float g1 = mix(texture2D(uPattern, p).r, smooth1, fine);
    float g2 = texture2D(uPattern, mat2(0.8, -0.6, 0.6, 0.8) * p * 3.7 + vec2(0.37, 0.71)).r;
    float g3 = texture2D(uPattern, mat2(-0.28, 0.96, -0.96, -0.28) * p * 11.3 + vec2(0.13, 0.52)).r;

    float breakup = mix(1.0, 0.35 + 1.3 * smoothstep(0.72, 0.86, g2), fine);
    float pattern = paperSpeck(g1) * breakup * (1.0 - 0.4 * fine - 0.2 * finer)
      + paperSpeck(g2) * 0.4 * fine
      + paperSpeck(g3) * 0.2 * finer;

    // relief in page widths: fibres a few thousandths high, the finer ones shallower in step
    // with their size so every scale tilts the light by about as much
    paperHeight = 0.0011 * (smooth1 + fine * g2 / 3.7 * 0.6);
    return pattern;
  }
`

const RELIEF = /* glsl */ `
  #include <normal_fragment_maps>
  // bump the normal by the fibre relief (screen-space derivatives, as three's bump map does)
  if (paperRelief > 0.0) {
    vec3 sigmaX = dFdx(-vViewPosition);
    vec3 sigmaY = dFdy(-vViewPosition);
    vec3 r1 = cross(sigmaY, normal);
    vec3 r2 = cross(normal, sigmaX);
    float det = dot(sigmaX, r1) * faceDirection;
    float h = paperHeight * paperRelief * uPaperGrain;
    vec3 gradient = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    normal = normalize(abs(det) * normal - gradient);
  }
`

// Where the printed page becomes the sheet's colour: density deepens the print there.
const SHEET = 'diffuseColor *= sheetColor;'

// The library's last word on the colour: grain darkening after lighting.
const DARKEN = 'gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.0), pattern * PATTERN_DARKEN);'

// Printed ink doesn't brighten under a lamp the way paper does: where the page is dark, the lit
// colour may never rise above the ink's own (linear) value. Sheen, bounce light and a strong
// sun can no longer wash black type to grey, while shadows still darken it like the paper.
const INK_HOLD = /* glsl */ `
  ${DARKEN}
  float inkHold = smoothstep(0.42, 0.86, inkAmount) * uInkHold;
  gl_FragColor.rgb = mix(gl_FragColor.rgb, min(gl_FragColor.rgb, faceColor.rgb * 0.96), inkHold);
`

const patched = new WeakSet<THREE.Material>()
let shaderPatched = false
/** Whether the sheets' shaders took the patches (if leafthrough's shader changed, they didn't). */
export const paperPatched = () => shaderPatched

function refine(material: THREE.MeshStandardMaterial) {
  patched.add(material)
  const state: SheetState = {
    own: { uPaperGrain: { value: 1 }, uInkHold: { value: 1 }, uDensity: { value: 1 }, uFilmGrain: { value: NO_GRAIN }, uFilmGrainFront: { value: 0 }, uFilmGrainBack: { value: 0 } },
    library: null,
  }
  sheetState.set(material, state)
  const original = material.onBeforeCompile.bind(material)
  material.onBeforeCompile = (program, renderer) => {
    original(program, renderer)
    state.library = program.uniforms
    const fs = program.fragmentShader
    if (!GRAIN.test(fs) || !fs.includes('#include <normal_fragment_maps>') || !fs.includes(DARKEN) || !fs.includes(SHEET) || !fs.includes(FACE)) {
      if (import.meta.env.DEV) console.warn('[paper] leafthrough shader changed; zoom detail is off')
      return
    }
    Object.assign(program.uniforms, state.own)
    program.fragmentShader = program.fragmentShader
      .replace('void main() {', `${GRAIN_FUNCTIONS}\nvoid main() {`)
      .replace(GRAIN, 'float pattern = paperGrain(vSheetUv) * uPaperGrain;')
      .replace(SHEET, `${SHEET}\n        diffuseColor.rgb = pow(diffuseColor.rgb, vec3(uDensity));`)
      .replace('#include <normal_fragment_maps>', RELIEF)
      .replace(DARKEN, INK_HOLD)
      .replace(FACE, FILM_GRAIN)
    shaderPatched = true
  }
  const key = material.customProgramCacheKey.bind(material)
  material.customProgramCacheKey = () => `${key()}|zoom-detail|ink-hold|film-grain`
  material.needsUpdate = true
}

/**
 * Gives the magazine's sheets zoom-aware grain, relief, held ink and their stock: glossy where a
 * sheet carries one of `cover` (the front and back cover pages), matte elsewhere. Cheap; call it
 * every frame to catch rebuilt sheets and pages that finished loading.
 */
export function refinePaper(root: THREE.Object3D, cover: ReadonlySet<THREE.Texture>) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh || !mesh.customDepthMaterial) return
    const material = mesh.material as THREE.MeshStandardMaterial
    if (!material.isMeshStandardMaterial) return
    if (!patched.has(material)) refine(material)
    const state = sheetState.get(material)!
    const lib = state.library
    const glossy = !!lib && (cover.has(lib.uFront?.value) || cover.has(lib.uBack?.value))
    const f = FINISHES[glossy ? 'glossy' : 'matte']
    // plain uniforms, except the reflections, which recompile once per change
    material.metalness = f.metalness
    material.roughness = f.roughness
    material.color.setScalar(f.albedo)
    state.own.uPaperGrain.value = f.grain
    state.own.uInkHold.value = f.inkHold
    state.own.uDensity.value = f.density
    const front = lib ? filmGrain.get(lib.uFront?.value) : undefined
    const back = lib ? filmGrain.get(lib.uBack?.value) : undefined
    state.own.uFilmGrain.value = front?.map ?? back?.map ?? NO_GRAIN
    state.own.uFilmGrainFront.value = front?.strength ?? 0
    state.own.uFilmGrainBack.value = back && (!front || back.map === front.map) ? back.strength : 0
    const envMap = f.reflections > 0 ? environment : null
    if (material.envMap !== envMap) {
      material.envMap = envMap
      material.needsUpdate = true
    }
    material.envMapIntensity = f.reflections
  })
}

// --- shadows ------------------------------------------------------------------------------

/**
 * Keeps the sun's shadow map on what the camera sees. At the fitted view it covers the whole
 * table as configured; zoomed in, it shrinks onto the view (in quarter-octave steps, snapped to
 * whole texels, so edges don't swim while panning) and the same map holds that much more detail.
 */
export function shadowFocus(sun: THREE.DirectionalLight, camera: THREE.PerspectiveCamera) {
  const shadowCamera = sun.shadow.camera
  const full = { left: shadowCamera.left, right: shadowCamera.right, top: shadowCamera.top, bottom: shadowCamera.bottom }
  const fullW = full.right - full.left
  const fullH = full.top - full.bottom
  const baseRadius = sun.shadow.radius
  const corner = new THREE.Vector3()
  let applied = ''

  return function update() {
    sun.updateMatrixWorld()
    sun.target.updateMatrixWorld()
    sun.shadow.updateMatrices(sun)
    const toLight = shadowCamera.matrixWorldInverse

    // the view's footprint on the table, a little wider for casters just outside it, and
    // raised a little for pages bulging off the spine
    const halfH = camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) + 0.12
    const halfW = halfH * camera.aspect + 0.12
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
    for (const z of [0, 0.15]) {
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        corner.set(camera.position.x + sx * halfW, camera.position.y + sy * halfH, z).applyMatrix4(toLight)
        minX = Math.min(minX, corner.x)
        maxX = Math.max(maxX, corner.x)
        minY = Math.min(minY, corner.y)
        maxY = Math.max(maxY, corner.y)
      }
    }

    const need = Math.max((maxX - minX) / fullW, (maxY - minY) / fullH)
    const ratio = Math.min(1, Math.max(1 / 8, 2 ** (Math.ceil(Math.log2(need) * 4) / 4)))
    const w = fullW * ratio
    const h = fullH * ratio
    const texelX = w / sun.shadow.mapSize.x
    const texelY = h / sun.shadow.mapSize.y
    const cx = THREE.MathUtils.clamp(Math.round((minX + maxX) / 2 / texelX) * texelX, full.left + w / 2, full.right - w / 2)
    const cy = THREE.MathUtils.clamp(Math.round((minY + maxY) / 2 / texelY) * texelY, full.bottom + h / 2, full.top - h / 2)

    const key = `${ratio}:${cx}:${cy}`
    if (key === applied) return
    applied = key
    Object.assign(shadowCamera, { left: cx - w / 2, right: cx + w / 2, bottom: cy - h / 2, top: cy + h / 2 })
    shadowCamera.updateProjectionMatrix()
    // a texel is smaller now: widen the soft lookup a little so penumbrae sharpen, not vanish
    sun.shadow.radius = baseRadius * Math.min(3, 1 / Math.sqrt(ratio))
  }
}
