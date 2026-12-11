// Visual 2, construction: input costs per month, the permit pipeline, the size of new homes, and
// whether cost shocks are followed by fewer starts.
import { byYear, readRaw, round, sources, year } from '../lib.mjs'
import { lagCorrelation } from './stats.mjs'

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
    sources: sources('cbs-80444NED-input-prices-long', 'cbs-37548-permits-1995', 'cbs-83668NED-permits-2012', 'cbs-85728ENG-input-prices', 'cbs-86098ENG-permits-starts-completions', 'cbs-86084NED-new-homes', 'cbs-80334ENG-building-costs', 'cbs-85773ENG-house-prices'),
  }
}
