/**
 * Visual 11's map tiles on the published site: an extra download, kept in the browser.
 *
 * The tiles (public/v11/**\/*.webp, about 80 MB) are not in git, so the GitHub Pages build has none.
 * scripts/data/v11-pack.py packs them into stored zip parts on the repository's `map-data` branch;
 * raw.githubusercontent.com serves those with CORS. "Download the map" on the map's page fetches
 * the parts, cuts each tile out of them (stored entries need no unzipping) and keeps it in Cache
 * Storage under its own path, so the map loads it from there, now and on every later visit.
 *
 * Where the tiles are served with the site (the development server), nothing is downloaded.
 */

/** where the packed tiles are served from (the `map-data` branch); a test can point it elsewhere */
export const mapSource = { url: 'https://raw.githubusercontent.com/hydr1o/housing-crisis/map-data/' }
const CACHE = 'v11-map-1'
/** written last: the pack is whole */
const DONE = '__v11-map-complete'
const BASE = new URL(import.meta.env.BASE_URL, location.href).pathname

type State = 'checking' | 'served' | 'stored' | 'missing' | 'downloading' | 'error'

export const mapPack = {
  state: 'checking' as State,
  /** bytes so far and in all, while downloading */
  got: 0,
  total: 0,
  error: '',
  listeners: new Set<() => void>(),
}

function changed() {
  for (const f of mapPack.listeners) f()
}

/** Whether the map has its tiles, from the site or from a download. */
export const mapReady = () => mapPack.state === 'served' || mapPack.state === 'stored'

/** The tile's path as the site serves it. */
const pathOf = (rel: string) => `${BASE}${rel}`

/** Sets an image's source to a tile: from the stored pack when there is one, else from the site. */
export function tileSrc(img: HTMLImageElement, rel: string) {
  if (mapPack.state !== 'stored') {
    img.src = pathOf(rel)
    return
  }
  void caches
    .open(CACHE)
    .then((c) => c.match(pathOf(rel)))
    .then((r) => r?.blob())
    .then((b) => {
      if (!b) return
      const url = URL.createObjectURL(b)
      img.addEventListener('load', () => URL.revokeObjectURL(url), { once: true })
      img.addEventListener('error', () => URL.revokeObjectURL(url), { once: true })
      img.src = url
    })
    .catch(() => {})
}

/** Finds out where the tiles are: stored from an earlier download, served by the site, or missing. */
async function check() {
  try {
    if ('caches' in window && (await (await caches.open(CACHE)).match(pathOf(DONE)))) {
      mapPack.state = 'stored'
      return changed()
    }
  } catch {
    // no Cache Storage (a private window, say): fall through to the site
  }
  try {
    // the national map's coarsest tile stands for the rest
    const index = await (await fetch(pathOf('v11/nl/tiles.json'))).json()
    const coarse = [...index.levels].sort((a: { m: number }, b: { m: number }) => b.m - a.m)[0]
    const r = await fetch(pathOf(`v11/nl/${coarse.m}/0_0.webp`), { method: 'HEAD' })
    mapPack.state = r.ok && (r.headers.get('content-type') ?? '').includes('image') ? 'served' : 'missing'
  } catch {
    mapPack.state = 'missing'
  }
  changed()
}
void check()

/** Reads a stored zip's entries from a Blob: name, and where its bytes lie. */
async function entries(zip: Blob): Promise<{ name: string; start: number; size: number }[]> {
  const tail = new DataView(await zip.slice(Math.max(0, zip.size - 65558)).arrayBuffer())
  let eocd = -1
  for (let i = tail.byteLength - 22; i >= 0; i--) {
    if (tail.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error('not a zip')
  const count = tail.getUint16(eocd + 10, true)
  const cdSize = tail.getUint32(eocd + 12, true)
  const cdStart = tail.getUint32(eocd + 16, true)
  const cd = new DataView(await zip.slice(cdStart, cdStart + cdSize).arrayBuffer())
  const names = new TextDecoder()
  const out: { name: string; start: number; size: number; local: number }[] = []
  let p = 0
  for (let k = 0; k < count; k++) {
    if (cd.getUint32(p, true) !== 0x02014b50) throw new Error('bad central directory')
    const method = cd.getUint16(p + 10, true)
    const size = cd.getUint32(p + 20, true)
    const nameLen = cd.getUint16(p + 28, true)
    const extraLen = cd.getUint16(p + 30, true)
    const commentLen = cd.getUint16(p + 32, true)
    const local = cd.getUint32(p + 42, true)
    const name = names.decode(new Uint8Array(cd.buffer, cd.byteOffset + p + 46, nameLen))
    if (method !== 0) throw new Error('compressed entry')
    out.push({ name, start: 0, size, local })
    p += 46 + nameLen + extraLen + commentLen
  }
  // each entry's bytes follow its local header, whose name and extra field lengths can differ
  for (const e of out) {
    const h = new DataView(await zip.slice(e.local, e.local + 30).arrayBuffer())
    e.start = e.local + 30 + h.getUint16(26, true) + h.getUint16(28, true)
  }
  return out
}

/** Downloads a part, counting its bytes into the progress as they come. */
async function part(name: string): Promise<Blob> {
  const r = await fetch(mapSource.url + name)
  if (!r.ok || !r.body) throw new Error(`${name}: ${r.status}`)
  const reader = r.body.getReader()
  const chunks: Uint8Array[] = []
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    mapPack.got += value.byteLength
    changed()
  }
  return new Blob(chunks as BlobPart[])
}

let running: Promise<void> | null = null
/** Downloads the map's tiles and keeps them; the map reloads its tiles when done. */
export function downloadMap(onDone: () => void) {
  if (running || mapReady()) return running
  mapPack.state = 'downloading'
  mapPack.got = 0
  mapPack.error = ''
  changed()
  running = (async () => {
    const manifest = await (await fetch(mapSource.url + 'manifest.json', { cache: 'no-store' })).json()
    mapPack.total = manifest.bytes
    const cache = await caches.open(CACHE)
    for (const p of manifest.parts as { name: string }[]) {
      const zip = await part(p.name)
      for (const e of await entries(zip)) {
        await cache.put(pathOf(e.name), new Response(zip.slice(e.start, e.start + e.size), { headers: { 'Content-Type': 'image/webp' } }))
      }
    }
    await cache.put(pathOf(DONE), new Response(String(manifest.files)))
    mapPack.state = 'stored'
    changed()
    onDone()
  })()
    .catch((err: unknown) => {
      mapPack.state = 'error'
      mapPack.error = err instanceof Error ? err.message : String(err)
      changed()
    })
    .finally(() => {
      running = null
    })
  return running
}

// for checks in development: the page's own instance of this module
if (import.meta.env.DEV) Object.assign(window, { __mapPack: { mapPack, mapSource, downloadMap, changed } })
