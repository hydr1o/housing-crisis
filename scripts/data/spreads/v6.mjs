// Visual 6, buying: mortgage rates against the euro area, and how far each province's prices rose.
import fs from 'node:fs'
import path from 'node:path'
import { RAW, readRaw, round, sources } from '../lib.mjs'

/** One monthly series per area from an ECB SDMX-JSON message. */
export function ecbSeries(msg) {
  const dims = msg.structure.dimensions
  const areas = dims.series.find((s) => s.id === 'REF_AREA').values.map((v) => v.id)
  const at = dims.series.findIndex((s) => s.id === 'REF_AREA')
  const months = dims.observation[0].values.map((v) => v.id)
  const out = {}
  for (const [key, s] of Object.entries(msg.dataSets[0].series)) {
    const area = areas[Number(key.split(':')[at])]
    out[area] = new Map(Object.entries(s.observations).map(([i, o]) => [months[Number(i)], o[0]]))
  }
  return { months, out }
}

const rowsOf = (x) => x.rows ?? x

const extreme = (rates, from, to, pick) =>
  rates
    .filter((r) => r.nl != null && r.month >= from && r.month <= to)
    .reduce((a, b) => (pick(b.nl, a.nl) ? b : a))

export function buildV6() {
  const { months, out } = ecbSeries(readRaw('ecb-mir-mortgage'))
  const rates = months.filter((m) => m >= '2003-01').map((month) => ({ month, nl: out.NL.get(month) ?? null, ea: out.U2.get(month) ?? null }))
  const low = extreme(rates, '2020-01', '2022-12', (a, b) => a < b)
  const high = extreme(rates, '2022-01', '2024-12', (a, b) => a > b)

  const names = new Map(rowsOf(readRaw('cbs-83625NED-regions')).map((r) => [r.Key, r.Title.replace(/\s*\(PV\)\s*$/, '')]))
  const rows = rowsOf(readRaw('cbs-83625NED-price-region')).filter((r) => /^PV\d\d$/.test(r.RegioS))
  const price = (code, yr) => rows.find((r) => r.RegioS === code && r.Perioden === `${yr}JJ00`)?.GemiddeldeVerkoopprijs_1 ?? null
  const provinces = [...new Set(rows.map((r) => r.RegioS))].map((code) => {
    const p2013 = price(code, 2013)
    const p2025 = price(code, 2025)
    return { code, name: names.get(code), p2013, p2025, growth: p2013 && p2025 ? round(p2025 / p2013, 2) : null }
  })

  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  const monthName = (m) => `${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`
  const byGrowth = provinces.filter((p) => p.growth).sort((a, b) => b.growth - a.growth)
  const facts = {
    low: monthName(low.month),
    high: monthName(high.month),
    fastest: { name: byGrowth[0].name, growth: byGrowth[0].growth },
    slowest: { name: byGrowth.at(-1).name, growth: byGrowth.at(-1).growth },
  }
  const hasOecd = fs.existsSync(path.join(RAW, 'oecd-price-to-income.json'))
  return {
    rates,
    rateLow: { month: low.month, value: low.nl },
    rateHigh: { month: high.month, value: high.nl },
    provinces,
    facts,
    oecd: hasOecd ? readRaw('oecd-price-to-income') : null,
    sources: sources('ecb-mir-mortgage', 'cbs-83625NED-price-region', 'cbs-83625NED-regions'),
  }
}
