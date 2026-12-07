import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildV11 } from './v11.mjs'

const d = buildV11()
// the editor's table, within 1% because 86211 may have been revised
const near = (a, b) => Math.abs(a - b) / b < 0.01

test('NL density 32.1 homes/ha', () => assert.ok(near(d.nl.homesPerHa, 32.1)))
test('NL residential land for 384,000 homes ≈ 11,980 ha', () => assert.ok(near(d.nl.residentialHa, 11980)))
test('NL full city ratio 2.31 and city ≈ 27,700 ha', () => { assert.ok(near(d.nl.cityRatio, 2.31)); assert.ok(near(d.nl.cityHa, 27700)) })
test('NL province ≈ 1,560 km2', () => assert.ok(near(d.nl.provinceKm2, 1560)))
test('Flevoland 29.4 homes/ha, 13,050 ha, 2.74, 35,800 ha, 2,910 km2', () => {
  const f = d.flevoland
  ;[[f.homesPerHa, 29.4], [f.residentialHa, 13050], [f.cityRatio, 2.74], [f.cityHa, 35800], [f.provinceKm2, 2910]].forEach(([a, b]) => assert.ok(near(a, b), `${a} vs ${b}`))
})
test('people range 575,000 to 837,000', () => { assert.ok(near(d.people[0], 576000)); assert.ok(near(d.people[1], 837000)) })
test('homes come from the Primos figure', () => assert.equal(d.homes, 384000))
test('city mix sums to 100', () => assert.ok(Math.abs(d.cityMix.reduce((s, m) => s + m.share, 0) - 100) < 0.5))
