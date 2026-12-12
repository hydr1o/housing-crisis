/**
 * Colour-matrix filters for canvas drawing, run on the GPU. Canvas `filter` takes a reference to
 * an SVG filter; each one is put in the document once, and tried once on a probe pixel, so a
 * browser that ignores canvas filters gets null and the caller keeps its slower way.
 */
const NS = 'http://www.w3.org/2000/svg'
const made = new Map<string, string | null>()

/**
 * A filter from a 4 × 5 colour matrix (feColorMatrix values, rows R G B A, in sRGB), or null if
 * this browser can't use it. `probe` is an input grey (0–255) and the alpha it should give.
 */
export function colourMatrix(id: string, values: number[], probe: [number, number]): string | null {
  if (made.has(id)) return made.get(id)!
  let url: string | null = null
  try {
    if (!document.getElementById(id)) {
      const svg = document.createElementNS(NS, 'svg')
      svg.setAttribute('width', '0')
      svg.setAttribute('height', '0')
      svg.setAttribute('aria-hidden', 'true')
      Object.assign(svg.style, { position: 'absolute', width: '0', height: '0', pointerEvents: 'none' })
      const filter = document.createElementNS(NS, 'filter')
      filter.id = id
      filter.setAttribute('color-interpolation-filters', 'sRGB')
      const m = document.createElementNS(NS, 'feColorMatrix')
      m.setAttribute('type', 'matrix')
      m.setAttribute('values', values.map((v) => +v.toFixed(5)).join(' '))
      filter.appendChild(m)
      svg.appendChild(filter)
      document.body.appendChild(svg)
    }
    const candidate = `url(#${id})`
    // try it: a flat grey through the filter should come out with the expected alpha
    const src = document.createElement('canvas')
    src.width = src.height = 4
    const sc = src.getContext('2d')!
    const [grey, want] = probe
    sc.fillStyle = `rgb(${grey},${grey},${grey})`
    sc.fillRect(0, 0, 4, 4)
    const out = document.createElement('canvas')
    out.width = out.height = 4
    const oc = out.getContext('2d', { willReadFrequently: true })!
    oc.filter = candidate
    if (oc.filter === candidate) {
      oc.drawImage(src, 0, 0)
      const a = oc.getImageData(1, 1, 1, 1).data[3]
      if (Math.abs(a - want) <= 8) url = candidate
    }
  } catch {
    url = null
  }
  made.set(id, url)
  return url
}
