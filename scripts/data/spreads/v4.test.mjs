import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildV4 } from './v4.mjs'

const d = buildV4()

test('the large-user queue goes 668, 6,065, 11,922, 15,154, 15,498', () =>
  assert.deepEqual(d.queue.map((q) => q.requests), [668, 6065, 11922, 15154, 15498]))
test('at least this many homes wait: Enexis waiting plus Stedin waiting', () => assert.equal(d.waitingAtLeast, 86000 + 24400))
test('every operator figure is labelled trade press', () =>
  assert.ok(d.operators.length === 2 && d.operators.every((o) => o.label === 'trade press')))
test('both timelines come from the manual files', () => assert.ok(d.tracks.nitrogen.length > 0 && d.tracks.grid.length > 0))
test('the text-page numbers from the pending LAN and trade-press figures stay pending', () => {
  assert.deepEqual([d.facts.queueLatest.value, d.facts.queueFirst.value, d.facts.waitingAtLeast.value], [15498, 668, 110400])
  assert.ok(['queueLatest', 'queueFirst', 'waitingAtLeast'].every((k) => d.facts[k].status === 'pending'))
})
