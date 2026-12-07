import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildV2 } from './v2.mjs'

const d = buildV2()
test('permitted minus completed since 2015 is about 120,000', () => assert.ok(d.gap.difference > 100000 && d.gap.difference < 140000))
test('starts fell by about a fifth in 2023', () => {
  const s = (y) => d.pipeline.find((p) => p.year === y).starts
  assert.ok(s(2023) / s(2022) < 0.9)
})
test('the lag result covers 0 to 24 months', () => assert.deepEqual(d.lag.results.map((r) => r.lag), [...Array(25).keys()]))
test('clear means |best r| is outside the 2/sqrt(n) band', () => assert.equal(d.lag.clear, Math.abs(d.lag.best.r) > d.lag.band))
test('building costs rose about 2.4 times and prices about 4.6 times since 1996', () => {
  assert.ok(Math.abs(d.costVsPrice.costX - 2.4) < 0.15)
  assert.ok(Math.abs(d.costVsPrice.priceX - 4.6) < 0.2)
})
// the plan's /15/ would also catch CBS's own "100 to 150 m²" class; what must never appear is a 15 to 25 m² class
test('no size class is labelled 15 to 25 m2', () => assert.ok(d.sizes.every((y) => y.classes.every((c) => !/\b15\b/.test(c.label)))))
