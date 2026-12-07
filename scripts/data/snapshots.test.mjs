import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { readRaw, ROOT } from './lib.mjs'

const NEW_SNAPSHOTS = [
  'cbs-85728ENG-input-prices',
  'cbs-86098ENG-permits-starts-completions',
  'cbs-86260NED-lead-times',
  'cbs-86084NED-new-homes',
  'cbs-80334ENG-building-costs',
  'cbs-86211NED-land-use',
  'cbs-86030NED-households-forecast',
  'cbs-85616NED-homeless',
  'cbs-86286NED-vacancy-owner',
  'cbs-70675ENG-rent-increase',
  'cbs-83163ENG-rent-by-type',
  'cbs-83162ENG-rent-by-region',
  'cbs-85949NED-housing-burden',
  'cbs-86165NED-area-gm',
  'eurostat-tps00003',
  'eurostat-ilc_lvho05a',
  'eurostat-ilc_lvho07a',
  'ecb-mir-mortgage',
]

// sha256sum public/data/*.json before helpers moved from build.mjs to lib.mjs
const BEFORE = {
  affordability: '4a52434435b4546aa701b1964015838dc41956b37d07f0b5560ec0895d2df370',
  building: '32c9cf5ed14d4380fcaf644d3909dd36253412a2b26a8026eef966bcc2744fc2',
  map: '42269f581183cc964a678ea15d95f633a33bdd10a25c3ba287ffcaaa54dd71ba',
  tenure: 'e252822431b3a8ef60b508fb12cfa02502217cea5c7db86d7f1c5780fc860eee',
  europe: 'ea455f5e4ab9f86f9830a83f24d387f82d1572822cb46c556865effd2ef14b5d',
}
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, f))).digest('hex')

for (const name of NEW_SNAPSHOTS)
  test(`${name} is snapshotted with rows`, () => {
    const rows = readRaw(name)
    assert.ok((Array.isArray(rows) ? rows.length : Object.keys(rows.value ?? rows).length) > 0)
  })
test('build.mjs outputs are unchanged by the move to lib.mjs', () => {
  for (const f of ['affordability', 'building', 'map', 'tenure', 'europe']) assert.equal(sha(`public/data/${f}.json`), BEFORE[f])
})
