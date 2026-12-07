import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { OUT } from '../lib.mjs'
import { buildV10 } from './v10.mjs'

const d = buildV10()
const building = JSON.parse(fs.readFileSync(path.join(OUT, 'building.json'), 'utf8'))

test('median lead time rises from about 16 to about 23 months', () => { assert.ok(Math.abs(d.leadFirst - 16) < 1); assert.ok(Math.abs(d.leadLast - 23) < 1) })
test('about 7 in 10 extra households to 2050 are single people', () => { assert.equal(d.singleShareOfGrowth.to, 2050); assert.ok(Math.abs(d.singleShareOfGrowth.share - 0.7) < 0.05) })
test('completions run from 2015 to the last year of building.json', () => {
  assert.equal(d.completions[0].year, 2015); assert.equal(d.completions.at(-1).year, building.series.filter((r) => r.newBuild != null).at(-1).year)
})
test('the target is about 1.6 times the 2015 to 2021 pace, not double', () => {
  assert.deepEqual([d.pace.from, d.pace.to], [2015, 2021])
  assert.ok(Math.abs(d.pace.mean - 63650) < 100)
  assert.equal(d.pace.ratio, 1.6)
})
