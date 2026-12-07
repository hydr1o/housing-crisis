import assert from 'node:assert/strict'
import { test } from 'node:test'
import { each } from '../../../src/spreads/each.ts'

test('a figure that throws leaves the figures after it drawn', () => {
  const drawn = []
  const error = console.error
  console.error = () => {}
  try {
    each({ a: () => drawn.push('a'), b: () => { throw new TypeError('no data') }, c: () => drawn.push('c') })
  } finally {
    console.error = error
  }
  assert.deepEqual(drawn, ['a', 'c'])
})
