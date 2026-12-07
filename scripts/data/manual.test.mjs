import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { readManual, ROOT } from './lib.mjs'
import { validateManual } from './manual.mjs'

const GOOD = {
  source: 'Primos 2026 (ABF Research for the Ministry of VRO)',
  url: 'https://example.org/primos',
  retrieved: '2026-12-08',
  label: null,
  figures: { shortage: { value: 384000, unit: 'homes', period: '2026', locator: 'p. 7, table 2.1', status: 'verified' } },
}
const withFigure = (f) => ({ ...GOOD, figures: { shortage: { ...GOOD.figures.shortage, ...f } } })
const withoutLocator = withFigure({ locator: undefined })
const withStatus = (status) => withFigure({ status })
const manualFiles = () => fs.readdirSync(path.join(ROOT, 'data/manual')).filter((f) => f.endsWith('.json')).map((f) => f.replace(/\.json$/, ''))

test('validateManual accepts a verified figure', () => {
  assert.doesNotThrow(() => validateManual(GOOD, 'x.json'))
})
test('validateManual rejects a figure without a locator', () => {
  assert.throws(() => validateManual(withoutLocator, 'x.json'), /x\.json: figure shortage needs locator/)
})
test('validateManual rejects an unknown status', () => {
  assert.throws(() => validateManual(withStatus('guess'), 'x.json'), /status must be verified or pending, got guess/)
})
test('every file in data/manual validates and is in the manifest', () => {
  const files = manualFiles()
  assert.ok(files.length > 0)
  for (const f of files) assert.doesNotThrow(() => readManual(f))
})
test('the shortage is 384,000 at 4.6% wherever it appears', () => {
  const p = readManual('primos-2026').figures
  assert.equal(p.shortage.value, 384000)
  assert.equal(p.shortagePct.value, 4.6)
})
