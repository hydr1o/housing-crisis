// Visual 2, construction: input costs per month, the permit pipeline, the size of new homes, and
// whether cost shocks are followed by fewer starts.
import { byYear, readRaw, round, sources, year } from '../lib.mjs'
import { ecbSeries } from './v6.mjs'
import { lagCorrelation, lagRobustness } from './stats.mjs'

const isMonth = (p) => /^\d{4}MM\d{2}$/.test(p)
const month = (p) => `${p.slice(0, 4)}-${p.slice(6, 8)}`
const isYear = (p) => /^\d{4}JJ00$/.test(p)

// CBS 86084 floor-area classes, in its own order; "2 tot 50 m²" is its smallest class
const SIZES = [
  ['A050300', 'under 50 m²'],
  ['A025408', '50 to 75 m²'],
  ['A025409', '75 to 100 m²'],
  ['A025410', '100 to 150 m²'],
  ['A025411', '150 to 250 m²'],
  ['A050301', '250 m² or more'],
  ['A025414', 'size unknown'],
]

const rowsOf = (x) => x.rows ?? x
/**
 * Thirty years, a year at a time (1997 is the first year every series below has a change for):
 * what building inputs cost (CBS 80444, without a break since 1990: CBS's own change on a year
 * earlier), and how many homes were permitted and started, with their change on a year earlier.
 *
 * Permits come from three tables that count slightly differently: 37548 (1995-2012), 83668
 * (2012-2025) and 86098 (from 2015). Each year's change is taken from one table that covers both
 * that year and the one before, so it never compares one table's count with another's; the count
 * shown is that table's. Starts are only counted from 2015 (86098), so their changes begin in 2016.
 * The last year, still running, compares the months so far with the same months a year earlier.
 */
function buildYears() {
  const FROM = 1997
  const long = rowsOf(readRaw('cbs-80444NED-input-prices-long'))
  const costYear = new Map(long.filter((r) => /^\d{4}JJ00$/.test(r.Perioden)).map((r) => [year(r.Perioden), r]))
  const costMonth = new Map(long.filter((r) => isMonth(r.Perioden)).map((r) => [month(r.Perioden), r]))
  const lastMonth = [...costMonth.keys()].sort().at(-1)
  const to = Number(lastMonth.slice(0, 4))

  const p1 = new Map(rowsOf(readRaw('cbs-37548-permits-1995')).map((r) => [month(r.Perioden), r.Totaal_1]))
  const p2 = new Map(rowsOf(readRaw('cbs-83668NED-permits-2012')).map((r) => [month(r.Perioden), r.Woningen_1]))
  const flows = rowsOf(readRaw('cbs-86098ENG-permits-starts-completions')).filter((r) => isMonth(r.Period))
  const p3 = new Map(flows.map((r) => [month(r.Period), r.BuildingPermitsNewConstruction_2]))
  const st = new Map(flows.map((r) => [month(r.Period), r.ConstructionStarted_3]))
  const lastFlow = [...p3].filter(([, v]) => v != null).map(([m]) => m).sort().at(-1)

  /** total over a year's months, up to month `upto` (12 = the whole year); null if any is missing */
  const sum = (map, y, upto) => {
    let t = 0
    for (let mo = 1; mo <= upto; mo++) {
      const v = map.get(`${y}-${String(mo).padStart(2, '0')}`)
      if (v == null) return null
      t += v
    }
    return t
  }
  /** a year's count and its change on the year before, from one table, over the months both have */
  const flow = (map, y) => {
    const upto = y === Number(lastFlow.slice(0, 4)) ? Number(lastFlow.slice(5, 7)) : 12
    const now = sum(map, y, upto)
    const before = sum(map, y - 1, upto)
    return now == null || before == null ? null : { count: now, change: round((now / before - 1) * 100), months: upto }
  }
  const permitsIn = (y) => (y <= 2012 ? flow(p1, y) : y <= 2015 ? flow(p2, y) : flow(p3, y))

  /** costs: CBS's yearly change, or for the running year the mean of its months' changes */
  const cost = (y, key) => {
    const r = costYear.get(y)
    if (r?.[key] != null) return { change: r[key], months: 12 }
    const ms = [...costMonth].filter(([m, row]) => m.startsWith(`${y}-`) && row[key] != null).map(([, row]) => row[key])
    return ms.length ? { change: round(ms.reduce((a, b) => a + b, 0) / ms.length), months: ms.length } : null
  }

  const years = []
  for (let y = FROM; y <= to; y++) {
    years.push({
      year: y,
      materials: cost(y, 'MutatiesTovDezelfdePeriodeVorigJaar_6'),
      wages: cost(y, 'MutatiesTovDezelfdePeriodeVorigJaar_4'),
      permits: permitsIn(y),
      starts: y >= 2016 ? flow(st, y) : null,
    })
  }
  return { from: FROM, to, lastMonth, lastFlow, years }
}

/**
 * The permit pipeline month by month since 2015 (CBS 86098): permits, starts, completions and
 * cancellations, each also as a 12-month rolling total so a month reads as "homes a year".
 * Then where the 120,000 went, and whether costs or mortgage rates lead starts.
 */
function buildPipeline(flows) {
  const rows = flows.filter((r) => isMonth(r.Period)).sort((a, b) => a.Period.localeCompare(b.Period))
  const months = rows.map((r) => ({
    month: month(r.Period),
    permits: r.BuildingPermitsNewConstruction_2,
    starts: r.ConstructionStarted_3,
    completions: r.NewConstructionTotal_6,
    cancelled: r.CanceledNewConstruction_5,
    noStart: r.NewConstructionNoConstrStarted_7,
  }))
  const KEYS = ['permits', 'starts', 'completions']
  const rolling = months.map((m, i) => {
    const out = { month: m.month }
    for (const k of KEYS) out[k] = i < 11 ? null : months.slice(i - 11, i + 1).reduce((t, x) => t + x[k], 0)
    return out
  })

  // the gap: permitted minus finished, full years 2015–2025; CBS counts cancelled permits itself
  const full = months.filter((m) => m.month < '2026')
  const total = (k) => full.reduce((t, m) => t + m[k], 0)
  const permitted = total('permits')
  const completed = total('completions')
  const cancelled = total('cancelled')
  const noStart = total('noStart')

  // lead time from permit to keys (CBS 86260, all new homes): homes in the pipe = completions a
  // year × years in the pipe (Little's law), for the first and last full year
  const lead = rowsOf(readRaw('cbs-86260NED-lead-times')).filter((r) => isYear(r.Perioden))
  const leadIn = (y) => {
    const r = lead.find((x) => year(x.Perioden) === y)
    return { mean: r.GemiddeldeDoorlooptijdMaanden_7, median: r.MediaanDoorlooptijdMaanden_4 }
  }
  const yearTotal = (y, k) => months.filter((m) => m.month.startsWith(`${y}-`)).reduce((t, m) => t + m[k], 0)
  const inPipe = (y) => Math.round((yearTotal(y, 'completions') * leadIn(y).mean) / 12)
  const gap = {
    from: 2015,
    to: 2025,
    permitted,
    completed,
    difference: permitted - completed,
    cancelled,
    remainder: permitted - completed - cancelled,
    noStart,
    lead: { 2015: leadIn(2015), 2025: leadIn(2025) },
    inPipe: { 2015: inPipe(2015), 2025: inPipe(2025), growth: inPipe(2025) - inPipe(2015) },
    cancelledByYear: Array.from({ length: 11 }, (_, i) => ({ year: 2015 + i, cancelled: yearTotal(2015 + i, 'cancelled') })),
  }

  // what leads starts: each driver's change on a year earlier against starts' change on a year
  // earlier, starts summed over three months to calm the month-to-month noise
  const W = 3
  const startsChange = months.map((m, i) => {
    if (i < 12 + W - 1) return null
    const sum = (j) => months.slice(j - W + 1, j + 1).reduce((t, x) => t + x.starts, 0)
    return round((sum(i) / sum(i - 12) - 1) * 100)
  })
  const long = rowsOf(readRaw('cbs-80444NED-input-prices-long')).filter((r) => isMonth(r.Perioden))
  const mat = new Map(long.map((r) => [month(r.Perioden), r.MutatiesTovDezelfdePeriodeVorigJaar_6]))
  const { out } = ecbSeries(readRaw('ecb-mir-mortgage'))
  const nl = out.NL
  const back = (m) => `${Number(m.slice(0, 4)) - 1}${m.slice(4)}`
  const materials = months.map((m) => mat.get(m.month) ?? null)
  const rates = months.map((m) => (nl.get(m.month) != null && nl.get(back(m.month)) != null ? round(nl.get(m.month) - nl.get(back(m.month)), 2) : null))
  const rateLevel = months.map((m) => nl.get(m.month) ?? null)
  // how far the best delay can be trusted; "early" stops before the 2021-23 shock
  const early = months.findIndex((m) => m.month === '2021-07')
  const test = (x) => {
    const results = lagCorrelation(x, startsChange, 24).map((r) => ({ lag: r.lag, r: r.r == null ? null : round(r.r, 3), n: r.n }))
    const best = results.filter((r) => r.r != null && r.r < 0).reduce((a, b) => (b.r < a.r ? b : a))
    const rb = lagRobustness(x, startsChange, best.lag, early)
    const robust = {
      neff: round(rb.neff, 1),
      t: round(rb.t, 2),
      p: round(rb.p, 3),
      autocorr: { driver: round(rb.autocorr.x, 2), starts: round(rb.autocorr.y, 2) },
      prewhitened: { r: round(rb.prewhitened.r, 3), band: round(rb.prewhitened.band, 3), n: rb.prewhitened.n },
      early: { until: '2021-06', r: round(rb.early.r, 3), n: rb.early.n },
    }
    return { results, best, robust }
  }
  const drivers = {
    window: W,
    months: months.map((m) => m.month),
    starts: startsChange,
    materials,
    rates,
    rateLevel,
    tests: { materials: test(materials), rates: test(rates) },
  }
  return { months, rolling, gap, drivers }
}

export function buildV2() {
  // input prices: materials and wages, monthly
  const ip = readRaw('cbs-85728ENG-input-prices').filter((r) => isMonth(r.Periods))
  const component = (code) => new Map(ip.filter((r) => r.CostComponents === code).map((r) => [month(r.Periods), r]))
  const mat = component('A043943')
  const wag = component('A043942')
  const costs = [...mat.keys()]
    .filter((m) => wag.has(m))
    .sort()
    .map((m) => ({
      month: m,
      materials: mat.get(m).InputPriceIndices_1,
      wages: wag.get(m).InputPriceIndices_1,
      materialsYoY: mat.get(m).ChangesComparedToOneYearEarlier_2,
      wagesYoY: wag.get(m).ChangesComparedToOneYearEarlier_2,
    }))

  // the pipeline: permits, starts and completions of homes, full years since 2015
  const flows = readRaw('cbs-86098ENG-permits-starts-completions')
  const pipeline = flows
    .filter((r) => isYear(r.Period))
    .map((r) => ({ year: year(r.Period), permits: r.BuildingPermitsNewConstruction_2, starts: r.ConstructionStarted_3, completions: r.NewConstructionTotal_6 }))
    .filter((r) => r.year >= 2015)
    .sort((a, b) => a.year - b.year)
  const permitted = pipeline.reduce((s, r) => s + r.permits, 0)
  const completed = pipeline.reduce((s, r) => s + r.completions, 0)
  const gap = { from: pipeline[0].year, to: pipeline.at(-1).year, permitted, completed, difference: permitted - completed }

  // new homes by floor area: each class's share of new construction per year
  const nh = readRaw('cbs-86084NED-new-homes')
  const sizes = [...new Set(nh.map((r) => r.Perioden))]
    .sort()
    .map((p) => {
      const at = (code) => nh.find((r) => r.Perioden === p && r.Woningkenmerken === code)?.Nieuwbouw_1 ?? 0
      const total = at('T001258')
      return { year: year(p), classes: SIZES.map(([code, label]) => ({ label, share: round((at(code) / total) * 100) })) }
    })

  // lag test: materials' year-on-year change against starts' year-on-year change, month by month
  const monthly = flows.filter((r) => isMonth(r.Period)).sort((a, b) => a.Period.localeCompare(b.Period))
  const months = monthly.map((r) => month(r.Period))
  const starts = new Map(monthly.map((r) => [month(r.Period), r.ConstructionStarted_3]))
  const back = (m) => `${Number(m.slice(0, 4)) - 1}${m.slice(4)}`
  const x = months.map((m) => mat.get(m)?.ChangesComparedToOneYearEarlier_2 ?? null)
  const y = months.map((m) => (starts.get(m) != null && starts.get(back(m)) ? (starts.get(m) / starts.get(back(m)) - 1) * 100 : null))
  const results = lagCorrelation(x, y, 24).map((r) => ({ lag: r.lag, r: round(r.r, 3), n: r.n }))
  const best = results.filter((r) => r.r != null).reduce((a, b) => (Math.abs(b.r) > Math.abs(a.r) ? b : a))
  const band = round(2 / Math.sqrt(best.n), 3)

  // building costs (incl. VAT) against the house price index since 1996
  const cost = byYear(readRaw('cbs-80334ENG-building-costs'), 'Periods', 'Indices_1')
  const price = byYear(readRaw('cbs-85773ENG-house-prices'), 'Periods', 'PriceIndexSellingPrices_1')
  const to = Math.max(...[...cost.keys()].filter((y) => price.has(y)))
  const costVsPrice = { from: 1996, to, costX: round(cost.get(to) / cost.get(1996), 2), priceX: round(price.get(to) / price.get(1996), 2) }

  return {
    costs,
    pipeline,
    gap,
    sizes,
    lag: { results, best, band, clear: Math.abs(best.r) > band, months: { first: months.find((m, i) => x[i] != null && y[i] != null), last: months.at(-1) } },
    costVsPrice,
    years: buildYears(),
    monthly: buildPipeline(flows),
    sources: sources('cbs-80444NED-input-prices-long', 'cbs-86260NED-lead-times', 'ecb-mir-mortgage', 'cbs-37548-permits-1995', 'cbs-83668NED-permits-2012', 'cbs-85728ENG-input-prices', 'cbs-86098ENG-permits-starts-completions', 'cbs-86084NED-new-homes', 'cbs-80334ENG-building-costs', 'cbs-85773ENG-house-prices'),
  }
}
