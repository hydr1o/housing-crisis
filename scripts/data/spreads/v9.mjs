// Visual 9, the map: average sale prices per 2025 municipality in three years, and the latest rent
// increase per province and big city.
import fs from 'node:fs'
import path from 'node:path'
import { OUT, readRaw, sources } from '../lib.mjs'

const rowsOf = (x) => x.rows ?? x
const YEARS = [2013, 2020, 2025]
const CITIES = { GM0363: 'Amsterdam', GM0518: 'The Hague', GM0599: 'Rotterdam', GM0344: 'Utrecht (city)' }

export function buildV9() {
  // the 2025 municipalities, as drawn; a municipality merged since 2013 has no price of its own then
  const geo = JSON.parse(fs.readFileSync(path.join(OUT, 'geo-nl-2025.json'), 'utf8'))
  const codes = geo.municipalities.features.map((f) => f.id)
  const rows = rowsOf(readRaw('cbs-83625NED-price-region'))
  const price = new Map(rows.filter((r) => /^GM/.test(r.RegioS) && r.GemiddeldeVerkoopprijs_1 > 0).map((r) => [`${r.RegioS}:${r.Perioden.slice(0, 4)}`, r.GemiddeldeVerkoopprijs_1]))
  const prices = Object.fromEntries(codes.map((c) => [c, YEARS.map((y) => price.get(`${c}:${y}`) ?? null)]))
  const unmatched = Object.fromEntries(YEARS.map((y, i) => [String(y), Object.values(prices).filter((p) => p[i] === null).length]))

  const names = new Map(rowsOf(readRaw('cbs-83625NED-regions')).map((r) => [r.Key, r.Title.replace(/\s*\(PV\)\s*$/, '')]))
  const rent = rowsOf(readRaw('cbs-83162ENG-rent-by-region'))
  const year = Math.max(...rent.map((r) => Number(r.Periods.slice(0, 4))))
  const rentRegions = rent
    .filter((r) => Number(r.Periods.slice(0, 4)) === year && (/^PV/.test(r.Regions) || CITIES[r.Regions]) && r.RentIncreaseIncludingHarmonisation_1 != null)
    .map((r) => ({ region: CITIES[r.Regions] ?? names.get(r.Regions), city: Boolean(CITIES[r.Regions]), increase: r.RentIncreaseIncludingHarmonisation_1, year }))
    .sort((a, b) => b.increase - a.increase)
  const nl = rent.find((r) => r.Regions === 'NL01' && Number(r.Periods.slice(0, 4)) === year)?.RentIncreaseIncludingHarmonisation_1 ?? null

  const median = (a) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2 }
  const facts = Object.fromEntries(YEARS.map((y, i) => {
    const v = Object.values(prices).map((p) => p[i]).filter((x) => x != null)
    return [String(y), { median: Math.round(median(v)), over400: v.filter((x) => x >= 400000).length, count: v.length }]
  }))
  return { years: YEARS, prices, unmatched, facts, rent: rentRegions, rentNL: nl, sources: sources('cbs-83625NED-price-region', 'cbs-83625NED-regions', 'cbs-83162ENG-rent-by-region') }
}
