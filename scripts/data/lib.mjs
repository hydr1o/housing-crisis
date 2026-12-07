// Shared helpers for the data pipeline: fetch with retries, CBS OData paging, raw snapshots
// with a checksum manifest, and tidy outputs for the site.
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'

export const ROOT = path.resolve(import.meta.dirname, '../..')
export const RAW = path.join(ROOT, 'data/raw')
export const OUT = path.join(ROOT, 'public/data')
const MANIFEST = path.join(RAW, 'MANIFEST.json')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function getJSON(url, tries = 4) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { headers: { accept: 'application/json' } })
      if (!r.ok) throw new Error(`HTTP ${r.status} for ${url}`)
      return await r.json()
    } catch (err) {
      if (i >= tries) throw err
      await sleep(1500 * i)
    }
  }
}

const CBS = 'https://opendata.cbs.nl/ODataFeed/odata'

/** All rows of a CBS OData v3 entity, following the feed's paging. */
export async function cbs(table, { entity = 'TypedDataSet', filter, select } = {}) {
  const q = new URLSearchParams({ $format: 'json' })
  if (filter) q.set('$filter', filter)
  if (select) q.set('$select', select.join(','))
  let url = `${CBS}/${table}/${entity}?${q}`
  const first = url
  const rows = []
  while (url) {
    const page = await getJSON(url)
    rows.push(...page.value)
    url = page['odata.nextLink'] ?? null
    if (url) await sleep(200)
  }
  // CBS pads codes with spaces ("NL01  "); trim every string key so joins work
  for (const r of rows) for (const k in r) if (typeof r[k] === 'string') r[k] = r[k].trim()
  return { url: first, rows }
}

/** Keys of a table's topics, so scripts survive CBS renumbering suffixes (`_1`, `_6`, ...). */
export async function cbsKeys(table) {
  const { rows } = await cbs(table, { entity: 'DataProperties', select: ['Key', 'Title', 'Type'] })
  return rows.filter((r) => r.Key).map((r) => r.Key)
}

export const pick = (keys, prefix) => {
  const k = keys.find((x) => x.replace(/_\d+$/, '') === prefix)
  if (!k) throw new Error(`no topic ${prefix} in ${keys.join(', ')}`)
  return k
}

const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex')

function readManifest() {
  return fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : {}
}

/** Write a raw snapshot and record where and when it came from. */
export function saveRaw(name, data, source) {
  fs.mkdirSync(RAW, { recursive: true })
  const file = path.join(RAW, `${name}.json`)
  const buf = Buffer.from(JSON.stringify(data))
  fs.writeFileSync(file, buf)
  const m = readManifest()
  m[name] = {
    file: `data/raw/${name}.json`,
    source,
    retrieved: new Date().toISOString(),
    rows: Array.isArray(data) ? data.length : Array.isArray(data?.rows) ? data.rows.length : undefined,
    bytes: buf.length,
    sha256: sha256(buf),
  }
  fs.writeFileSync(MANIFEST, JSON.stringify(m, null, 2) + '\n')
  console.log(`saved ${name}: ${m[name].rows ?? '-'} rows, ${(buf.length / 1024).toFixed(0)} KB`)
}

/** Read a snapshot, refusing one whose bytes no longer match the manifest. */
export function readRaw(name) {
  const entry = readManifest()[name]
  if (!entry) throw new Error(`no snapshot ${name}: run npm run data:fetch first`)
  const buf = fs.readFileSync(path.join(ROOT, entry.file))
  if (sha256(buf) !== entry.sha256) throw new Error(`${entry.file} does not match its manifest checksum`)
  return JSON.parse(buf.toString('utf8'))
}

/** Record a file that is already on disk (a manual figure file) in the manifest, without rewriting it. */
export function recordRaw(name, file, source, retrieved, extra = {}) {
  const buf = fs.readFileSync(path.join(ROOT, file))
  const m = readManifest()
  m[name] = { file, source, retrieved, ...extra, bytes: buf.length, sha256: sha256(buf) }
  fs.writeFileSync(MANIFEST, JSON.stringify(m, null, 2) + '\n')
}

/** A file from data/manual, through the same checksum guard as the snapshots. */
export const readManual = (name) => readRaw(`manual-${name}`)

export function rawInfo(name) {
  const e = readManifest()[name]
  return e && { source: e.source, retrieved: e.retrieved, sha256: e.sha256 }
}

export function writeOut(name, data) {
  fs.mkdirSync(OUT, { recursive: true })
  const buf = JSON.stringify(data)
  fs.writeFileSync(path.join(OUT, `${name}.json`), buf)
  console.log(`wrote public/data/${name}.json (${(buf.length / 1024).toFixed(0)} KB)`)
}

export const year = (p) => Number(String(p).slice(0, 4))
export const isYear = (p) => /^\d{4}JJ00$/.test(p)

/** One manual figure as the site reads it: value, whether its source has been checked, and where from. */
export function manualFigure(name, key) {
  const m = readManual(name)
  const f = m.figures[key]
  if (!f) throw new Error(`manual ${name} has no figure ${key}`)
  return { value: f.value, status: f.status, source: f.source ?? m.source, label: m.label }
}

export const round = (v, d = 1) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d)
export const byYear = (rows, key, field) =>
  new Map(rows.filter((r) => isYear(r[key]) && r[field] != null).map((r) => [year(r[key]), r[field]]))
export const sources = (...names) => Object.fromEntries(names.map((n) => [n, rawInfo(n)]))

export const EU27 = ['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'EL', 'ES', 'FI', 'FR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK']

/** Flatten a JSON-stat 2.0 dataset into rows of {dim: code, ..., value}. */
export function jsonstat(d) {
  const dims = d.id.map((id) => ({ id, codes: Object.entries(d.dimension[id].category.index).sort((a, b) => a[1] - b[1]).map(([c]) => c) }))
  const out = []
  for (const [k, v] of Object.entries(d.value)) {
    let rest = Number(k)
    const row = { value: v }
    for (let j = dims.length - 1; j >= 0; j--) {
      const n = d.size[j]
      row[dims[j].id] = dims[j].codes[rest % n]
      rest = Math.floor(rest / n)
    }
    out.push(row)
  }
  return { rows: out, labels: d.dimension.geo.category.label }
}
