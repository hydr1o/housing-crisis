import * as THREE from 'three'

// Leafthrough draws its paper with one 384 px grain tile stretched about 1.46 times across a
// page, and one 2048 px shadow map over the whole table. At the fitted view that's plenty;
// zoomed in, each grain texel covers a dozen screen pixels and turns into a soft blob, and the
// shadows go mushy. These two helpers add the detail the zoom asks for and leave the fitted
// view as it was.

// --- grain and fibre relief ---------------------------------------------------------------

// The library's own grain lookup, which this replaces.
const GRAIN = /float pattern = texture2D\(uPattern,[^\n]*\n\s*pattern = 2\.0 \* pow\(pattern, 7\.0\);/

const GRAIN_FUNCTIONS = /* glsl */ `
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
    float h = paperHeight * paperRelief;
    vec3 gradient = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    normal = normalize(abs(det) * normal - gradient);
  }
`

const patched = new WeakSet<THREE.Material>()

function refine(material: THREE.MeshStandardMaterial) {
  patched.add(material)
  const original = material.onBeforeCompile.bind(material)
  material.onBeforeCompile = (program, renderer) => {
    original(program, renderer)
    if (!GRAIN.test(program.fragmentShader) || !program.fragmentShader.includes('#include <normal_fragment_maps>')) {
      if (import.meta.env.DEV) console.warn('[paper] leafthrough shader changed; zoom detail is off')
      return
    }
    program.fragmentShader = program.fragmentShader
      .replace('void main() {', `${GRAIN_FUNCTIONS}\nvoid main() {`)
      .replace(GRAIN, 'float pattern = paperGrain(vSheetUv);')
      .replace('#include <normal_fragment_maps>', RELIEF)
  }
  const key = material.customProgramCacheKey.bind(material)
  material.customProgramCacheKey = () => `${key()}|zoom-detail`
  material.needsUpdate = true
}

/** Gives the magazine's sheets zoom-aware grain and relief. Cheap; call it every frame to catch rebuilt sheets. */
export function refinePaper(root: THREE.Object3D) {
  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh || !mesh.customDepthMaterial) return
    const material = mesh.material as THREE.MeshStandardMaterial
    if (material.isMeshStandardMaterial && !patched.has(material)) refine(material)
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
