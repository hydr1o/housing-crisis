import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildV3 } from './v3.mjs'

const d = buildV3()

test('the pipeline marks are exactly the Council of State rulings of 2019, 2022 and 2024', () =>
  assert.deepEqual(d.marks.map((m) => m.date), ['2019-05-29', '2022-11-02', '2024-12-18']))
test('the ruler holds 0.005, 1 and the checked 2024 average of 1,295 mol', () =>
  assert.deepEqual([d.ruler.threshold.value, d.ruler.planned.value, d.ruler.average.value], [0.005, 1, 1295]))
test('every timeline event has a locator', () => assert.ok(d.timeline.length > 0 && d.timeline.every((e) => e.locator)))
