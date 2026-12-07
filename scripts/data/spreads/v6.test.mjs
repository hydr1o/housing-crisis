import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildV6 } from './v6.mjs'

const d = buildV6()

test('the NL rate low falls in 2021 near 1.6%', () => { assert.match(d.rateLow.month, /^2021/); assert.ok(Math.abs(d.rateLow.value - 1.6) < 0.3) })
test('the NL rate passes 4% in 2023', () => { assert.match(d.rateHigh.month, /^2023/); assert.ok(d.rateHigh.value > 4) })
test('twelve provinces with 2013 and 2025 prices', () => assert.equal(d.provinces.filter((p) => p.p2013 && p.p2025).length, 12))
test('Flevoland grew fastest and Zeeland slowest', () => {
  const s = [...d.provinces].sort((a, b) => b.growth - a.growth); assert.equal(s[0].name, 'Flevoland'); assert.equal(s.at(-1).name, 'Zeeland')
})
