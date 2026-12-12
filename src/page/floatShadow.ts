import * as THREE from 'three'

// The shadow of a magazine held a little above the backdrop: no surface for the sun to cast
// onto, only the soft, layered falloff of a product shot. It's drawn analytically (a Gaussian-
// blurred rectangle, exact via erf), so it costs one quad and has no shadow-map noise.

const LAYERS = /* glsl */ `
  // a contact layer that defines the edge, a key layer below it, and a wide ambient pool
  const int COUNT = 3;
  // offset down, blur, inset at the sides, strength (in page widths)
  const vec4 LAYER[3] = vec4[3](
    vec4(0.012, 0.014, 0.000, 0.20),
    vec4(0.070, 0.070, 0.030, 0.30),
    vec4(0.190, 0.210, 0.090, 0.17)
  );
`

const fragmentShader = /* glsl */ `
  uniform vec4 uRect;
  uniform vec3 uColor;
  uniform float uOpacity;
  // 0: resting just above the backdrop; 1: held high, so the shadow is wider, softer and fainter
  uniform float uLift;
  varying vec2 vPosition;
  ${LAYERS}

  // Abramowitz and Stegun 7.1.26: plenty for a shadow
  float erf1(float x) {
    float s = sign(x);
    x = abs(x);
    float t = 1.0 / (1.0 + 0.3275911 * x);
    float y = 1.0 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-x * x);
    return s * y;
  }
  // coverage of [a, b] blurred by a Gaussian of deviation sigma, at x
  float band(float x, float a, float b, float sigma) {
    float k = 0.70710678 / sigma;
    return 0.5 * (erf1((x - a) * k) - erf1((x - b) * k));
  }

  void main() {
    float shade = 0.0;
    for (int i = 0; i < COUNT; i++) {
      vec4 l = LAYER[i];
      float offset = l.x * (1.0 + 1.5 * uLift);
      float sigma = l.y * (1.0 + 3.0 * uLift);
      float x = band(vPosition.x, uRect.x + l.z, uRect.z - l.z, sigma);
      float y = band(vPosition.y + offset, uRect.y, uRect.w, sigma);
      shade += x * y * l.w;
    }
    float fade = (1.0 - uLift) * (1.0 - uLift);
    gl_FragColor = vec4(uColor, clamp(shade * uOpacity * fade, 0.0, 1.0));
    #include <colorspace_fragment>
  }
`

const vertexShader = /* glsl */ `
  uniform vec2 uOffset;
  varying vec2 vPosition;
  void main() {
    // the shadow's rectangle, carried by uOffset (a magazine sliding away takes its shadow along)
    vPosition = (modelMatrix * vec4(position, 1.0)).xy - uOffset;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

export interface FloatShadow {
  mesh: THREE.Mesh
  /** Eases the shadow toward the rectangle the visible pages cover (minX, minY, maxX, maxY). */
  update(dt: number, minX: number, minY: number, maxX: number, maxY: number): void
  /** Carries the shadow by (x, y) at once, outside update()'s easing. */
  offset(x: number, y: number): void
  /** How high the magazine is held, 0 (resting) to 1: the shadow spreads and fades with it. */
  lift(amount: number): void
}

export function createFloatShadow(): FloatShadow {
  const rect = new THREE.Vector4(-1, -0.7, 1, 0.7)
  const material = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms: {
      uOffset: { value: new THREE.Vector2() },
      uRect: { value: rect },
      uColor: { value: new THREE.Color('#141c2b') },
      uOpacity: { value: 1 },
      uLift: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), material)
  // well behind the pages: resting sheets dip a little below z = 0 where they wrinkle
  mesh.position.z = -0.06
  mesh.renderOrder = -1

  let primed = false
  return {
    mesh,
    offset(x, y) {
      material.uniforms.uOffset.value.set(x, y)
    },
    lift(amount) {
      material.uniforms.uLift.value = Math.min(1, Math.max(0, amount))
    },
    update(dt, minX, minY, maxX, maxY) {
      if (!primed) {
        rect.set(minX, minY, maxX, maxY)
        primed = true
        return
      }
      // It spreads at the pace of the camera's slide between a closed cover and an open spread,
      // but shrinks at once: a side whose sheet has lifted away must never show its shadow bare.
      const k = Math.min(1, dt * 4)
      rect.x = minX > rect.x ? minX : rect.x + (minX - rect.x) * k
      rect.z = maxX < rect.z ? maxX : rect.z + (maxX - rect.z) * k
      rect.y += (minY - rect.y) * k
      rect.w += (maxY - rect.w) * k
    },
  }
}
