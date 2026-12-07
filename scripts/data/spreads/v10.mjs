// Visual 10, forecast: completions against the target, how long a new home takes, and the households
// still to come.
import fs from 'node:fs'
import path from 'node:path'
import { OUT, manualFigure, readRaw, round, sources } from '../lib.mjs'

const rowsOf = (x) => x.rows ?? x

export function buildV10() {
  const building = JSON.parse(fs.readFileSync(path.join(OUT, 'building.json'), 'utf8'))
  const completions = building.series.filter((r) => r.year >= 2015 && r.newBuild != null).map((r) => ({ year: r.year, homes: r.newBuild }))

  const lead = rowsOf(readRaw('cbs-86260NED-lead-times'))
  const leadTime = lead.filter((r) => /KW/.test(r.Perioden)).map((r) => ({ quarter: r.Perioden.replace('KW0', '-Q'), median: r.MediaanDoorlooptijdMaanden_4 }))
  const years = lead.filter((r) => /JJ00$/.test(r.Perioden)).sort((a, b) => a.Perioden.localeCompare(b.Perioden))

  const hh = rowsOf(readRaw('cbs-86030NED-households-forecast')).map((r) => ({ year: Number(r.Perioden.slice(0, 4)), single: r.Eenpersoonshuishouden_10, multi: r.TotaalMeerpersoonshuishoudens_11, total: r.TotaalParticuliereHuishoudens_9 })).sort((a, b) => a.year - b.year)
  const h0 = hh[0]
  const h50 = hh.find((r) => r.year === 2050)

  // the pace before the target (2022): the years the target set out to raise
  const before = completions.filter((r) => r.year >= 2015 && r.year <= 2021)
  const mean = before.reduce((t, r) => t + r.homes, 0) / before.length

  return {
    completions,
    target: 100000,
    pace: { from: before[0].year, to: before.at(-1).year, mean: Math.round(mean), ratio: round(100000 / mean, 1) },
    leadTime,
    leadFirst: years[0].MediaanDoorlooptijdMaanden_4,
    leadFirstYear: Number(years[0].Perioden.slice(0, 4)),
    leadLast: years.at(-1).MediaanDoorlooptijdMaanden_4,
    leadLastYear: Number(years.at(-1).Perioden.slice(0, 4)),
    households: hh.filter((r) => r.year <= 2050).map(({ year, single, multi }) => ({ year, single, multi })),
    singleShareOfGrowth: { from: h0.year, to: 2050, share: round((h50.single - h0.single) / (h50.total - h0.total), 3), added: h50.total - h0.total },
    endRange: manualFigure('primos-2026', 'endRange'),
    needed2031: manualFigure('primos-2026', 'needed2031'),
    sources: sources('cbs-82235NED-stock-flows', 'cbs-86260NED-lead-times', 'cbs-86030NED-households-forecast', 'manual-primos-2026'),
  }
}
