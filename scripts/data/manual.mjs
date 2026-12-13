// Figures taken by hand from reports (Primos, WoON, EIB, IPO, LAN, Pararius and others) live in
// data/manual, one file per source. This checks every file and records it in the raw manifest, so
// the build reads them through the same checksum guard as the downloaded snapshots.
//
//   node scripts/data/manual.mjs
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { recordRaw, ROOT } from './lib.mjs'

const DIR = path.join(ROOT, 'data/manual')
const FIELDS = ['value', 'unit', 'period', 'locator', 'status']
const LABELS = [null, 'trade press', 'estimate']
const STATUS = ['verified', 'pending']

const isNum = (v) => typeof v === 'number' && Number.isFinite(v)
const isValue = (v) =>
  isNum(v) ||
  /^\d{4}-\d{2}-\d{2}$/.test(v) ||
  (Array.isArray(v) && v.length === 2 && v.every(isNum)) ||
  (Array.isArray(v) && v.length > 0 && v.every((p) => p && typeof p.period === 'string' && isNum(p.value)))

const checkStatus = (file, status) => {
  if (!STATUS.includes(status)) throw new Error(`${file}: status must be verified or pending, got ${status}`)
}

export function validateManual(obj, file) {
  if (!obj.source) throw new Error(`${file}: needs source`)
  if (!LABELS.includes(obj.label)) throw new Error(`${file}: label must be null, "trade press" or "estimate", got ${obj.label}`)
  if (!obj.figures || typeof obj.figures !== 'object') throw new Error(`${file}: needs figures`)
  let verified = false
  for (const [key, f] of Object.entries(obj.figures)) {
    for (const field of FIELDS) if (f[field] == null || f[field] === '') throw new Error(`${file}: figure ${key} needs ${field}`)
    checkStatus(file, f.status)
    if (!isValue(f.value)) throw new Error(`${file}: figure ${key} has a value that is not a number, a pair, a date or a series`)
    verified ||= f.status === 'verified'
  }
  for (const [i, e] of (obj.events ?? []).entries()) {
    for (const field of ['date', 'label', 'locator', 'status']) if (!e[field]) throw new Error(`${file}: event ${i} needs ${field}`)
    checkStatus(file, e.status)
    verified ||= e.status === 'verified'
  }
  // a figure someone checked must say where and when it was read
  if (verified) for (const k of ['url', 'retrieved']) if (!obj[k]) throw new Error(`${file}: a verified figure needs ${k}`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  // skips macOS's ._ metadata files, which external drives grow beside every file
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.json') && !f.startsWith('.')).sort()
  for (const f of files) {
    const obj = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))
    validateManual(obj, f)
    recordRaw(`manual-${f.replace(/\.json$/, '')}`, `data/manual/${f}`, obj.source, obj.retrieved ?? null, { manual: true })
  }
  console.log(`checked ${files.length} manual files`)
}
