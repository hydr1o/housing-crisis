import * as d3 from 'd3'
import * as THREE from 'three'
import neighGeo from '../geo/nl_neigh.json'
import provGeo from '../geo/nl_prov.json'
import { cities, provinces as PROVINCES } from '../data'
import { C } from './theme'

/**
 * The Netherlands as a small 3D model: each province extruded by its value, lit from the top
 * left, casting a soft shadow on a ground the page shows through. Drawn offscreen with its own
 * WebGL context and handed to the page canvas as an image, so it sits on the paper like print.
 *
 * Geometry: province outlines from the holdenhub interests-layer sandbox (nl_prov.geojson).
 */

type Feature = GeoJSON.Feature<GeoJSON.Polygon | GeoJSON.MultiPolygon, { id: string; name: string }>
type Collection<P> = GeoJSON.FeatureCollection<GeoJSON.Polygon | GeoJSON.MultiPolygon, P>

/**
 * d3-geo reads ring winding spherically; these files use the opposite (RFC 7946) order, which
 * d3 takes as "the whole globe minus the province". Flip any polygon claiming over a hemisphere.
 */
function rewind<P>(fc: Collection<P>): Collection<P> {
  const fix = (rings: GeoJSON.Position[][]) =>
    d3.geoArea({ type: 'Polygon', coordinates: rings }) > 2 * Math.PI ? rings.map((r) => [...r].reverse()) : rings
  return {
    ...fc,
    features: fc.features.map((f) => ({
      ...f,
      geometry:
        f.geometry.type === 'Polygon'
          ? { ...f.geometry, coordinates: fix(f.geometry.coordinates) }
          : { ...f.geometry, coordinates: f.geometry.coordinates.map(fix) },
    })),
  }
}

const PROV = rewind(provGeo as unknown as Collection<{ id: string; name: string }>)
const NEIGH = rewind(neighGeo as unknown as Collection<{ CNTR_ID: string }>)

const UNITS = 1000
const ratioOf = (id: string) => PROVINCES.find((p) => p.id === id)?.ratio ?? 6

export interface MapView {
  /** degrees from looking straight down */
  pitch: number
  /** degrees; positive turns the country counter-clockwise (to the left) */
  turn: number
  /** extrusion units per year of income above the base */
  height: number
  /** where the country's centre sits in the image, 0–1 */
  anchor: [number, number]
  /** share of the image the country spans; above 1 it runs off the edges into the fade */
  fill: number
  neighbours?: boolean
}

export interface Fade {
  /** share of the width, from the right edge, over which the map dissolves (0: no fade) */
  right: number
  bottom: number
}

/** Smootherstep: no visible start or end to the fade. */
const ease = (t: number) => {
  t = Math.min(1, Math.max(0, t))
  return t * t * t * (t * (6 * t - 15) + 10)
}

/** How much of the map survives the fade at (u, v), 0–1 across the image. */
export function fadeAt(u: number, v: number, fade: Fade) {
  const x = fade.right > 0 ? 1 - ease((u - (1 - fade.right)) / fade.right) : 1
  const y = fade.bottom > 0 ? 1 - ease((v - (1 - fade.bottom)) / fade.bottom) : 1
  return x * y
}

export interface MapStyle {
  /** per province: 0 = faded to paper, 1 = full colour */
  presence: (id: string) => number
  color: (id: string) => string
}

export class Map3D {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(24, 1, 10, 20000)
  private readonly world = new THREE.Group()
  private readonly projection: d3.GeoProjection
  private readonly items: { id: string; roof: THREE.MeshLambertMaterial; wall: THREE.MeshLambertMaterial; edge: THREE.LineBasicMaterial; z: number; centre: THREE.Vector3 }[] = []
  private readonly bounds: THREE.Vector3[] = []
  private lastKey = ''
  private readonly out = document.createElement('canvas')

  constructor(private view: MapView) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    this.renderer.setPixelRatio(1)
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.setClearColor(0x000000, 0)

    this.projection = d3.geoMercator().fitSize([UNITS, UNITS], PROV)
    this.camera.up.set(0, 0, 1)
    this.scene.add(this.world)

    // ground: only its shadows show
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(8000, 8000), new THREE.ShadowMaterial({ opacity: 0.2 }))
    ground.receiveShadow = true
    ground.position.z = -0.5
    this.world.add(ground)

    // Belgium and Germany only as faint, unlit ground, so nothing grey sits under the fade
    if (view.neighbours) {
      for (const f of NEIGH.features) {
        const mesh = new THREE.Mesh(new THREE.ShapeGeometry(this.shapes(f.geometry)), new THREE.MeshBasicMaterial({ color: C.landOther }))
        this.world.add(mesh)
      }
    }

    for (const f of PROV.features as Feature[]) {
      const z = 6 + Math.max(0, ratioOf(f.properties.id) - 4) * view.height
      const roof = new THREE.MeshLambertMaterial({ color: '#ffffff' })
      const wall = new THREE.MeshLambertMaterial({ color: '#ffffff' })
      const geometry = new THREE.ExtrudeGeometry(this.shapes(f.geometry), { depth: z, bevelEnabled: false, curveSegments: 1 })
      const mesh = new THREE.Mesh(geometry, [roof, wall])
      mesh.castShadow = true
      mesh.receiveShadow = true
      this.world.add(mesh)
      // borders on the roof, white like the sandbox map's province edges
      const edge = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.95 })
      for (const ring of this.rings(f.geometry)) {
        const pts = ring.map(([x, y]) => new THREE.Vector3(x, y, z + 0.3))
        this.world.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), edge))
        for (let i = 0; i < pts.length; i += 6) this.bounds.push(new THREE.Vector3(pts[i].x, pts[i].y, 0), pts[i])
      }
      const [cx, cy] = this.plane(d3.geoCentroid(f) as [number, number])
      this.items.push({ id: f.properties.id, roof, wall, edge, z, centre: new THREE.Vector3(cx, cy, z) })
    }

    this.scene.add(new THREE.AmbientLight('#ffffff', 1.55))
    const sun = new THREE.DirectionalLight('#ffffff', 1.5)
    sun.position.set(-900, 700, 1500)
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -900, right: 900, top: 900, bottom: -900, near: 100, far: 4000 })
    sun.shadow.radius = 6
    sun.shadow.bias = -0.0005
    this.scene.add(sun)
  }

  /** lon/lat → model plane (x right, y up, centred) */
  private plane([lon, lat]: [number, number]): [number, number] {
    const [x, y] = this.projection([lon, lat])!
    return [x - UNITS / 2, UNITS / 2 - y]
  }

  private rings(g: GeoJSON.Polygon | GeoJSON.MultiPolygon) {
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates
    return polys.flatMap((p) => p.map((ring) => ring.map((c) => this.plane(c as [number, number]))))
  }

  private shapes(g: GeoJSON.Polygon | GeoJSON.MultiPolygon) {
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates
    return polys.map((rings) => {
      const [outer, ...holes] = rings.map((ring) => ring.map((c) => new THREE.Vector2(...this.plane(c as [number, number]))))
      const shape = new THREE.Shape(outer)
      for (const h of holes) shape.holes.push(new THREE.Path(h))
      return shape
    })
  }

  /** Aims the camera so the country fills `fill` of the image, centred on `anchor`. */
  private aim(w: number, h: number) {
    const v = this.view
    this.camera.aspect = w / h
    this.world.rotation.z = (v.turn * Math.PI) / 180
    this.world.updateMatrixWorld(true)
    const pitch = (v.pitch * Math.PI) / 180
    const dist = 3200
    this.camera.clearViewOffset()
    this.camera.position.set(0, -dist * Math.sin(pitch), dist * Math.cos(pitch))
    this.camera.lookAt(0, 0, 0)
    this.camera.updateProjectionMatrix()
    this.camera.updateMatrixWorld(true)
    // measure where the country lands, then crop and scale the frame so it fills `fill` of the
    // image around `anchor` (a view offset is an exact 2D zoom-and-pan of the rendered frame)
    const box = new THREE.Box2()
    for (const p of this.bounds) {
      const s = p.clone().applyMatrix4(this.world.matrixWorld).project(this.camera)
      box.expandByPoint(new THREE.Vector2(((s.x + 1) / 2) * w, ((1 - s.y) / 2) * h))
    }
    const size = box.getSize(new THREE.Vector2())
    const mid = box.getCenter(new THREE.Vector2())
    const k = Math.min((v.fill * w) / size.x, (v.fill * h) / size.y)
    this.camera.setViewOffset(w * k, h * k, mid.x * k - v.anchor[0] * w, mid.y * k - v.anchor[1] * h, w, h)
    this.camera.updateProjectionMatrix()
  }

  /** Where a point on the model lands in the last render, in image px. */
  screen(p: THREE.Vector3, w: number, h: number) {
    const s = p.clone().applyMatrix4(this.world.matrixWorld).project(this.camera)
    return [((s.x + 1) / 2) * w, ((1 - s.y) / 2) * h] as [number, number]
  }

  /** Province roof centres in image px (for labels). */
  centres(w: number, h: number) {
    return this.items.map((it) => ({ id: it.id, at: this.screen(it.centre, w, h) }))
  }

  /** A city on its province's roof, in image px. */
  city(id: string, w: number, h: number) {
    const c = cities.find((k) => k.id === id)!
    const f = (PROV.features as Feature[]).find((p) => d3.geoContains(p, [c.lon, c.lat]))
    const z = this.items.find((it) => it.id === f?.properties.id)?.z ?? 6
    const [x, y] = this.plane([c.lon, c.lat])
    return this.screen(new THREE.Vector3(x, y, z + 0.5), w, h)
  }

  /**
   * Renders at w × h px and returns a canvas with the right and bottom edges faded into the
   * paper. Cached: the same size and style key returns the last image.
   */
  render(w: number, h: number, style: MapStyle, fade: Fade) {
    w = Math.max(16, Math.round(w))
    h = Math.max(16, Math.round(h))
    const key = `${w}x${h}|${this.items.map((it) => style.presence(it.id).toFixed(3) + style.color(it.id)).join()}`
    if (key === this.lastKey) return this.out
    this.lastKey = key

    const faded = new THREE.Color(C.land)
    for (const it of this.items) {
      const p = style.presence(it.id)
      const base = new THREE.Color(style.color(it.id))
      it.roof.color.copy(faded).lerp(base, p)
      it.wall.color.copy(it.roof.color).multiplyScalar(0.8)
      it.edge.opacity = 0.55 + 0.4 * p
    }
    this.renderer.setSize(w, h, false)
    this.aim(w, h)
    this.renderer.render(this.scene, this.camera)

    this.out.width = w
    this.out.height = h
    const ctx = this.out.getContext('2d')!
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(this.renderer.domElement, 0, 0)
    // Two eased masks, multiplied: the map thins out gradually toward the right and bottom
    // edges, and the corner (where both apply) dissolves most.
    ctx.globalCompositeOperation = 'destination-out'
    const eased = (g: CanvasGradient) => {
      for (let i = 0; i <= 12; i++) g.addColorStop(i / 12, `rgba(0,0,0,${ease(i / 12).toFixed(4)})`)
      return g
    }
    if (fade.right > 0) {
      ctx.fillStyle = eased(ctx.createLinearGradient(w * (1 - fade.right), 0, w, 0))
      ctx.fillRect(0, 0, w, h)
    }
    if (fade.bottom > 0) {
      ctx.fillStyle = eased(ctx.createLinearGradient(0, h * (1 - fade.bottom), 0, h))
      ctx.fillRect(0, 0, w, h)
    }
    ctx.globalCompositeOperation = 'source-over'
    return this.out
  }
}
