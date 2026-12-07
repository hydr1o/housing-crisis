import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildV8 } from './v8.mjs'

const d = buildV8()
const near = (a, b, tol) => assert.ok(Math.abs(a - b) < tol, `${a} is not within ${tol} of ${b}`)

test('the rent index starts at 100 in 1959', () => { assert.equal(d.rentIndex[0].year, 1959); assert.equal(d.rentIndex[0].rent, 100) })
test('rents rose every year since 1960', () => {
  const s = d.rentIndex.filter((r) => r.year >= 1960)
  assert.ok(s.every((r, i) => i === 0 || r.rent > s[i - 1].rent))
})
test('since 1996 rents rose about 121% against inflation of about 97%', () => { near(d.since1996.rentPct, 121, 5); near(d.since1996.cpiPct, 97, 5) })
test('housing costs take about 30% for private renters, 43% for the poorest fifth of them, 25% for association tenants and 16% for owners', () => {
  const g = Object.fromEntries(d.burden.map((b) => [b.group, b.share]))
  near(g['Private renters'], 30, 2); near(g['Poorest fifth of private renters'], 43, 2); near(g['Housing association tenants'], 25, 2); near(g['Owners'], 16, 2)
})
