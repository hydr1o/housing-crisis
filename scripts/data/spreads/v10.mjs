// Visual 10, forecast: completions against the target, how long a new home takes, and the households
// still to come.
import fs from 'node:fs'
import path from 'node:path'
import { OUT, manualFigure, readManual, readRaw, round, sources } from '../lib.mjs'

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
    model: modelInputs(building),
    // the construction industry's own forecast of new homes completed (EIB, January 2026)
    eib: { completions: manualFigure('eib-2026', 'completions'), plateau: manualFigure('eib-2026', 'plateau') },
    sources: sources(
      'cbs-82235NED-stock-flows',
      'cbs-86260NED-lead-times',
      'cbs-86030NED-households-forecast',
      'cbs-86036NED-households-intervals',
      'cbs-71486NED-households',
      'cbs-86040NED-population-forecast',
      'cbs-71488NED-young-at-home',
      'cbs-86098ENG-permits-starts-completions',
      'manual-primos-2026',
      'manual-eib-2026',
    ),
  }
}

/**
 * Everything the forecast model (src/housing/forecast-model.ts) reads. Shortage and households are
 * counted on 1 January; flows (homes added, migration) over the calendar year before.
 *
 *  - households: the CBS 2025 forecast (86036, the same run as 86030) with its 67% and 95%
 *    intervals, and the people in households and living alone, for the living-alone lever
 *  - actual households 2015–2026 (71486), for the backtest and to start the forecast from the
 *    real count: on 1 January 2026 there were 72,000 fewer households than the forecast expected
 *  - net migration, the CBS forecast of the same run (86040), with its intervals
 *  - the stock: Primos 2026's shortage (384,000, 4.6%) on CBS's stock (82235); net additions,
 *    demolitions and other additions since 2015
 *  - the pipeline: 2026 from completions so far, 2027 from starts 18 months earlier (86098)
 *  - hidden demand: young adults (20–35) living with their parents (71488) and the share who
 *    want to leave and can't find a home (WoON 2024)
 */
function modelInputs(building) {
  const BASE = 2026
  const END = 2050
  const year = (p) => Number(p.slice(0, 4))

  // the forecast and its intervals
  const iv = rowsOf(readRaw('cbs-86036NED-households-intervals'))
  const BAND = { MW00000: 'central', MOG0095: 'lo95', MOG0067: 'lo67', MBG0067: 'hi67', MBG0095: 'hi95' }
  const forecast = {}
  for (const r of iv) {
    const y = year(r.Perioden)
    if (y < BASE || y > END) continue
    const f = (forecast[y] ??= { year: y })
    const k = BAND[r.PrognoseInterval]
    f[k] = r.TotaalParticuliereHuishoudens_9
    if (k === 'central') {
      f.persons = r.TotaalPersonenInParticuliereHuish_2
      f.alone = r.Alleenstaand_4
    }
  }
  const households = Object.values(forecast).sort((a, b) => a.year - b.year)

  // actual households
  const actual = rowsOf(readRaw('cbs-71486NED-households'))
    .map((r) => ({ year: year(r.Perioden), households: r.TotaalParticuliereHuishoudens_1, alone: r.Eenpersoonshuishouden_2 }))
    .filter((r) => r.year >= 2015)
    .sort((a, b) => a.year - b.year)
  const actualBase = actual.find((r) => r.year === BASE)
  if (!actualBase) throw new Error('v10 model: no actual households for 2026')

  // net migration a year, central and the 95% interval
  const pop = rowsOf(readRaw('cbs-86040NED-population-forecast'))
  const mig = {}
  for (const r of pop) {
    const y = year(r.Perioden)
    if (y < BASE - 1 || y > END) continue
    const m = (mig[y] ??= { year: y })
    if (r.PrognoseInterval === 'MW00000') m.central = r.MigratiesaldoInclusiefCorrecties_22
    if (r.PrognoseInterval === 'MOG0095') m.lo95 = r.MigratiesaldoInclusiefCorrecties_22
    if (r.PrognoseInterval === 'MBG0095') m.hi95 = r.MigratiesaldoInclusiefCorrecties_22
  }
  const migration = Object.values(mig).sort((a, b) => a.year - b.year)
  const mean = (a) => a.reduce((t, v) => t + v, 0) / a.length
  const migFuture = migration.filter((m) => m.year >= BASE && m.year < END)

  // the stock: net additions, and what they are made of, since 2015
  const recent = building.series.filter((r) => r.year >= 2015 && r.net != null && r.newBuild != null)
  const demolished = Math.round(mean(recent.map((r) => r.demolished)))
  const other = Math.round(mean(recent.map((r) => r.net - r.newBuild + r.demolished)))
  const last = recent.at(-1)
  const stock = building.series.find((r) => r.year === BASE - 1).stock

  // the pipeline (monthly rows only: the snapshot also holds quarters and years)
  const months = rowsOf(readRaw('cbs-86098ENG-permits-starts-completions')).filter((r) => /MM\d\d$/.test(r.Period))
  const ym = (r) => year(r.Period) * 12 + Number(r.Period.slice(6)) - 1
  const LAG = 18
  const startsFor = (y) => months.filter((r) => ym(r) >= y * 12 - LAG && ym(r) <= y * 12 + 11 - LAG).reduce((t, r) => t + (r.ConstructionStarted_3 ?? 0), 0)
  const doneIn = (y) => months.filter((r) => year(r.Period) === y).reduce((t, r) => t + (r.NewConstructionTotal_6 ?? 0), 0)
  const ratios = []
  for (let y = 2017; y <= BASE - 1; y++) ratios.push(doneIn(y) / startsFor(y))
  const ratio = mean(ratios)
  const ratioSd = Math.sqrt(mean(ratios.map((v) => (v - ratio) ** 2)))
  // 2026: the months so far, the rest at last year's share for those months
  const lastMonth = Math.max(...months.filter((r) => year(r.Period) === BASE).map((r) => ym(r) - BASE * 12))
  const sharePrev = (from, to) => months.filter((r) => year(r.Period) === BASE - 1 && ym(r) - (BASE - 1) * 12 >= from && ym(r) - (BASE - 1) * 12 <= to).reduce((t, r) => t + (r.NewConstructionTotal_6 ?? 0), 0)
  const so = doneIn(BASE)
  const built2026 = Math.round((so * doneIn(BASE - 1)) / sharePrev(0, lastMonth))
  const startsKnown2027 = months.filter((r) => ym(r) >= (BASE + 1) * 12 - LAG && ym(r) <= (BASE + 1) * 12 + 11 - LAG).length
  if (startsKnown2027 < 12) throw new Error('v10 model: starts for 2027 not complete')
  const built2027 = Math.round(startsFor(BASE + 1) * ratio)
  const toNet = (built) => built - demolished + other
  const pipeline = [
    { year: BASE, built: built2026, net: toNet(built2026), how: `completions January to ${['January','February','March','April','May','June','July','August','September','October','November','December'][lastMonth]} 2026, the rest of the year at 2025's pattern` },
    { year: BASE + 1, built: built2027, net: toNet(built2027), how: `construction starts ${LAG} months earlier × ${round(ratio, 2)} (completions per recorded start, 2017–2025)` },
  ]

  // hidden demand
  const young = rowsOf(readRaw('cbs-71488NED-young-at-home')).filter((r) => r.Perioden === '2024JJ00')
  const youngAtHome = young.reduce((t, r) => t + r.ThuiswonendKind_3, 0)
  const stuckShare = manualFigure('woon-2024', 'youngStuck')

  const primos = readManual('primos-2026')
  const fig = primos.figures
  const history = building.series.filter((r) => r.net != null)
  const record = history.reduce((a, r) => (r.net > a.net ? r : a))

  return {
    base: BASE,
    end: END,
    shortage: fig.shortage.value,
    stock,
    healthy: fig.healthyPct.value / 100,
    households,
    actual,
    migration,
    migrationMean: Math.round(mean(migFuture.map((m) => m.central))),
    migrationLo: Math.round(mean(migFuture.map((m) => m.lo95))),
    migrationHi: Math.round(mean(migFuture.map((m) => m.hi95))),
    demolished,
    other,
    netToday: { year: last.year, net: last.net, built: last.newBuild },
    netRecord: { year: record.year, net: record.net },
    netHistory: history.filter((r) => r.year >= 2015).map((r) => ({ year: r.year, net: r.net })),
    pipeline,
    pipelineSd: round(ratioSd / ratio, 3),
    youngAtHome,
    youngStuck: stuckShare.value / 100,
    primos: {
      series: fig.series.value.map((v) => ({ year: Number(v.period), shortage: v.value })),
      // Primos's own scenarios: homes added a year → where the shortage stands
      scenarios: [
        { pace: fig.needed2031.value, year: 2031, pct: 2, what: 'needed to reach 2% by 2031' },
        { pace: 100000, year: fig.endRange.value, pct: 2, what: 'the target: 2% in the course of 2034' },
        { pace: 80000, year: 2041, pct: fig.baseline2041.value, what: 'the Primos baseline: 1.9% in 2041' },
      ],
    },
  }
}
