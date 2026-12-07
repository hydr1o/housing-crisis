import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildV1 } from './v1.mjs'

const d = buildV1()
const near = (a, b, tol) => assert.ok(Math.abs(a - b) < tol, `${a} is not within ${tol} of ${b}`)

test('18.04 million people, 8.43 million households, 8.27 million homes', () => {
  near(d.totals.people / 1e6, 18.04, 0.01); near(d.totals.households / 1e6, 8.43, 0.01); near(d.totals.homes / 1e6, 8.27, 0.01)
})
test('NL density 529.5 and EU average 109.7 in 2024', () => {
  assert.equal(d.densityYear, 2024); near(d.eu.find((c) => c.geo === 'NL').density, 529.5, 1); near(d.euAverage, 109.7, 1)
})
test('nlRank comes from the EU27 list, with Malta above the Netherlands', () => {
  const sorted = [...d.eu].sort((a, b) => b.density - a.density)
  assert.equal(d.nlRank, sorted.findIndex((c) => c.geo === 'NL') + 1)
  assert.ok(sorted.findIndex((c) => c.geo === 'MT') < sorted.findIndex((c) => c.geo === 'NL'))
})
