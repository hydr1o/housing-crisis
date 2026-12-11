import * as THREE from 'three'

// What glossy paper reflects: a dim studio with a few softboxes behind the viewer. A sheet
// lying on z = 0 and seen from +z mirrors the directions around +z, so a point on screen shows
// the studio in about the direction it is from the centre of the view: the strips run as
// diagonal streaks across the spread, and bend as a sheet curves through them.

function softbox(w: number, h: number, strength: number, at: [number, number, number], roll: number) {
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color().setScalar(strength), side: THREE.DoubleSide })
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material)
  panel.position.set(...at)
  panel.lookAt(0, 0, 0)
  panel.rotateZ(roll)
  return panel
}

/** Prefilters the studio into an environment map for MeshStandardMaterial.envMap. */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const studio = new THREE.Scene()
  // a dark, neutral room: almost nothing to reflect but the lights
  studio.background = new THREE.Color('#16181c')
  const tilt = THREE.MathUtils.degToRad(-34)
  studio.add(
    // the key: a long, narrow strip crossing the upper left of the view
    softbox(0.36, 14, 4, [-1.5, 0.9, 6], tilt),
    // a thinner echo of it lower right, so the streaks read as a lit studio, not a scratch
    softbox(0.14, 14, 2.2, [1.9, -0.5, 6], tilt),
    // a broad, soft panel high and to the right: a gentle sheen rather than a line
    softbox(5, 3, 0.9, [4.5, 3.2, 4], 0),
    // fill from below, very faint, so the lower page isn't dead black in reflection
    softbox(12, 2, 0.15, [0, -5, 3], 0),
  )
  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromScene(studio, 0, 0.1, 30)
  pmrem.dispose()
  studio.traverse((o) => {
    const mesh = o as THREE.Mesh
    if (mesh.isMesh) {
      mesh.geometry.dispose()
      ;(mesh.material as THREE.Material).dispose()
    }
  })
  return target.texture
}
