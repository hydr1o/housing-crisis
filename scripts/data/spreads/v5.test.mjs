import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildV5 } from './v5.mjs'

const d = buildV5()

test('about 33,000 homeless people, up about 24% since 2022', () => {
  assert.ok(Math.abs(d.homeless.last - 33000) < 1000); assert.ok(Math.abs(d.homeless.since2022Pct - 24) < 3)
})
test('about 2.5% of homes stand empty', () => assert.ok(Math.abs(d.vacancyPct - 2.5) < 0.5))
test('the shortage is 384,000 homes at 4.6%', () => { assert.equal(d.shortage.value, 384000); assert.equal(d.shortagePct.value, 4.6) })
test('proxies hold both measures with NL and EU27 series', () => {
  assert.deepEqual(d.proxies.map((p) => p.measure).sort(), ['overburden', 'overcrowding'])
  for (const p of d.proxies) assert.deepEqual(p.series.map((s) => s.geo).sort(), ['EU27_2020', 'NL'])
})
