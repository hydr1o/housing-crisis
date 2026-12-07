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
    sources: sources('cbs-85728ENG-input-prices', 'cbs-86098ENG-permits-starts-completions', 'cbs-86084NED-new-homes', 'cbs-80334ENG-building-costs', 'cbs-85773ENG-house-prices'),
  }
}
