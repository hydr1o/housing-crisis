import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { OUT } from '../lib.mjs'
import { buildV9 } from './v9.mjs'

const d = buildV9()
const geoCodes = JSON.parse(fs.readFileSync(path.join(OUT, 'geo-nl-2025.json'), 'utf8')).municipalities.features.map((f) => f.id)

test('every 2025 municipality has an entry', () => assert.equal(Object.keys(d.prices).length, geoCodes.length))
test('2025 has a price for every municipality', () => assert.equal(d.unmatched['2025'], 0))
test('missing 2013 prices are null and counted, never zero', () => {
  const nulls = Object.values(d.prices).filter((p) => p[0] === null).length
  assert.equal(nulls, d.unmatched['2013']); assert.ok(Object.values(d.prices).every((p) => p.every((v) => v === null || v > 0)))
})
