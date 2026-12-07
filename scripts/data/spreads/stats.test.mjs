import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lagCorrelation, pearson } from './stats.mjs'

test('a series that mirrors costs six months later peaks at lag 6', () => {
  const x = Array.from({ length: 120 }, (_, i) => Math.sin(i / 6))
  const y = [...Array(6).fill(null), ...x.map((v) => -v)].slice(0, 120) // y follows x six months later
  const best = lagCorrelation(x, y, 24).reduce((a, b) => (Math.abs(b.r) > Math.abs(a.r) ? b : a))
  assert.equal(best.lag, 6)
  assert.ok(best.r < -0.99)
})
test('pearson of a constant series is null, not NaN', () => assert.equal(pearson([1, 1, 1], [1, 2, 3]), null))
