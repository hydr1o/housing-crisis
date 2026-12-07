import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildV7 } from './v7.mjs'

const d = buildV7()
const c = d.corporations

test('corporations hold about 31 per 100 homes in 2012 and about 28 now', () => {
  assert.ok(Math.abs(c.share2012 - 31) < 1); assert.ok(Math.abs(c.shareLast - 28) < 1)
})
test('of about 890,000 homes added since 2012, corporations own about 62,000 more', () => {
  assert.ok(Math.abs(c.added - 890000) < 30000); assert.ok(Math.abs(c.addedByCorporations - 62000) < 10000)
})
