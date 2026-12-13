/**
 * Visual 10's forecast model: when does the housing shortage get back to a healthy 2%?
 *
 * Not machine learning: an accounting identity, the one Primos (ABF Research, for the ministry)
 * itself rests on. The statistical shortage is demand minus the housing stock, counted on 1 January:
 *
 *   S(y) = S(2026) + [D(y) − D(2026)] − (homes added 2026 … y−1)
 *   D(y) = households(y) + k · (y − 2026) + hidden demand counted
 *
 * Households start from CBS's actual count on 1 January 2026 (72,000 below what the forecast
 * expected) and grow as CBS's 2025 forecast says, moved by the reader's levers:
 *   - migration: households per extra migrant = households ÷ people in households (≈ 0.48)
 *   - household growth among people already here: CBS's growth without its migration part, scaled
 *   - living alone: more (or fewer) people living alone by 2050 than CBS expects; each one leaves
 *     a household of 2.8 people on average, so adds 1 − 1/2.8 households
 *   - hidden demand: young adults at home who want to leave and can't find a home (WoON 2024)
 *
 * k is demand Primos counts that CBS households don't. It is fitted, here, so that at Primos's own
 * inputs the model gives Primos's own answers (`calibrate`).
 *
 * Homes added: 2026 and 2027 are mostly built already (the pipeline: completions so far and
 * construction starts 18 months earlier). From 2028 the reader's pace takes over, but the pace can
 * rise by at most 20,000 a year: completions never rose faster than 27,000 in a year (1948).
 *
 * Uncertainty: CBS's own 67% and 95% forecast intervals for households (mostly migration), given
 * that 2026 is known, combined with the scatter of completions around a chosen pace (7% a year,
 * persistent). Shown as bands, and the healthy year as a range.
 */

export type Band = { year: number; central: number; lo95: number; hi95: number; lo67: number; hi67: number; persons: number; alone: number }
export type ModelData = {
  base: number
  end: number
  shortage: number
  stock: number
  healthy: number
  households: Band[]
  actual: { year: number; households: number; alone: number }[]
  migration: { year: number; central: number; lo95: number; hi95: number }[]
  migrationMean: number
  migrationLo: number
  migrationHi: number
  demolished: number
  other: number
  netToday: { year: number; net: number; built: number }
  netRecord: { year: number; net: number }
  netHistory: { year: number; net: number }[]
  pipeline: { year: number; built: number; net: number; how: string }[]
  pipelineSd: number
  youngAtHome: number
  youngStuck: number
  primos: { series: { year: number; shortage: number }[]; scenarios: { pace: number; year: number; pct: number; what: string }[] }
}

/** The reader's levers. */
export type Levers = {
  /** homes added to the stock a year (net: new build and conversions, minus demolitions) */
  pace: number
  /** net migration a year, people */
  migration: number
  /** household growth among people already here, × CBS's */
  growth: number
  /** the share of households that are one person in 2050 */
  alone: number
  /** the share of the young adults stuck at home counted as demand, 0–1 */
  hidden: number
}

export type Run = {
  years: number[]
  /** homes short, 1 January */
  shortage: number[]
  stock: number[]
  /** shortage as a share of the stock */
  pct: number[]
  lo67: number[]
  hi67: number[]
  lo95: number[]
  hi95: number[]
  /** homes added during each year */
  added: number[]
  /** the (fractional) year the central path reaches 2%, and the 67% range; null: not by `end` */
  healthy: number | null
  healthyEarly: number | null
  healthyLate: number | null
}

/** Completions can rise by this much a year at most, and fall by this much. */
export const RAMP_UP = 20000
export const RAMP_DOWN = 30000
/** The scatter of a year's homes added around the chosen pace, and how much of it carries over. */
const PACE_SD = 0.07
const PACE_RHO = 0.5
/** Average size of a household of two or more (CBS forecast, steady at 2.8). */
const MULTI_SIZE = 2.82

export class ForecastModel {
  readonly years: number[]
  private H: Map<number, Band>
  private mig: Map<number, number>
  /** households on 1 January 2026, counted */
  private h0: number
  /** extra demand a year (calibrated) */
  k = 0
  readonly d: ModelData

  constructor(d: ModelData) {
    this.d = d
    this.years = []
    for (let y = d.base; y <= d.end; y++) this.years.push(y)
    this.H = new Map(d.households.map((h) => [h.year, h]))
    this.mig = new Map(d.migration.map((m) => [m.year, m.central]))
    this.h0 = d.actual.find((a) => a.year === d.base)!.households
  }

  /** CBS's settings: the levers at which the model is CBS's central forecast. */
  get central(): Levers {
    const last = this.H.get(this.d.end)!
    return { pace: 100000, migration: this.d.migrationMean, growth: 1, alone: last.alone / last.central, hidden: 0 }
  }

  /** Households on 1 January of year y under the levers. */
  households(y: number, L: Levers): number {
    const d = this.d
    const F = (t: number) => this.H.get(t)!.central
    let h = this.h0 + F(y) - F(d.base)
    let migExtra = 0
    let rest = 0
    for (let t = d.base; t < y; t++) {
      const perMigrant = F(t) / this.H.get(t)!.persons
      const mc = this.mig.get(t) ?? d.migrationMean
      migExtra += perMigrant * (L.migration - mc)
      // CBS's growth without its migration part: births, deaths, ageing, people leaving home
      rest += F(t + 1) - F(t) - perMigrant * mc
    }
    h += migExtra + (L.growth - 1) * rest
    // living alone: the difference from CBS's 2050 share, phased in evenly from 2026
    const end = this.H.get(d.end)!
    const ramp = (y - d.base) / (d.end - d.base)
    const extraAlone = (L.alone - end.alone / end.central) * ramp * h
    h += extraAlone * (1 - 1 / MULTI_SIZE)
    return h
  }

  /** Homes added during each year: the pipeline, then the pace, reached at most RAMP_UP a year faster. */
  added(L: Levers, flat = false): number[] {
    const out: number[] = []
    let prev = this.d.netToday.net
    for (const y of this.years) {
      const p = flat ? undefined : this.d.pipeline.find((q) => q.year === y)
      let n: number
      if (p) n = p.net
      else if (flat) n = L.pace
      else n = L.pace > prev ? Math.min(L.pace, prev + RAMP_UP) : Math.max(L.pace, prev - RAMP_DOWN)
      out.push(n)
      prev = n
    }
    return out
  }

  /** A run under the levers. `flat`: the pace from 2026 on, no pipeline (as Primos's scenarios). */
  run(L: Levers, flat = false): Run {
    const d = this.d
    const added = this.added(L, flat)
    const hidden = L.hidden * d.youngAtHome * d.youngStuck
    const D0 = this.households(d.base, L)
    const shortage: number[] = []
    const stock: number[] = []
    const pct: number[] = []
    const lo67: number[] = []
    const hi67: number[] = []
    const lo95: number[] = []
    const hi95: number[] = []
    let built = 0
    // supply scatter: each year's error e(t) = ρ·e(t−1) + u(t), u ~ N(0, (σ·added)²); the variance
    // of their sum, and the covariance of the sum with the latest error, carried along exactly
    let varSum = 0
    let varE = 0
    let covSumE = 0
    const base = this.H.get(d.base)!
    // CBS's interval half-widths, given that 2026 is known
    const known = (w: number, w0: number) => Math.sqrt(Math.max(0, w * w - w0 * w0))
    this.years.forEach((y, i) => {
      const S = d.shortage + hidden + (this.households(y, L) - D0) + this.k * (y - d.base) - built
      const st = d.stock + built
      const b = this.H.get(y)!
      const up95 = known(b.hi95 - b.central, base.hi95 - base.central)
      const dn95 = known(b.central - b.lo95, base.central - base.lo95)
      const up67 = known(b.hi67 - b.central, base.hi67 - base.central)
      const dn67 = known(b.central - b.lo67, base.central - base.lo67)
      const sd = Math.sqrt(varSum)
      shortage.push(S)
      stock.push(st)
      pct.push(S / st)
      hi95.push((S + Math.hypot(up95, 1.96 * sd)) / st)
      lo95.push((S - Math.hypot(dn95, 1.96 * sd)) / st)
      hi67.push((S + Math.hypot(up67, 0.97 * sd)) / st)
      lo67.push((S - Math.hypot(dn67, 0.97 * sd)) / st)
      // this year's homes, and their scatter
      const u = PACE_SD * added[i]
      const prevE = varE
      varE = PACE_RHO * PACE_RHO * varE + u * u
      covSumE = PACE_RHO * (covSumE + prevE)
      varSum += varE + 2 * covSumE
      built += added[i]
    })
    const cross = (series: number[]) => crossing(this.years, series, d.healthy)
    return { years: this.years, shortage, stock, pct, lo67, hi67, lo95, hi95, added, healthy: cross(pct), healthyEarly: cross(lo67), healthyLate: cross(hi67) }
  }

  /**
   * Fits k so that Primos's three published scenarios come out as Primos says: at a flat pace from
   * 2026, with CBS's central forecast, the year the shortage reaches each scenario's level.
   * Returns each scenario with the model's answer.
   */
  calibrate() {
    const scen = this.d.primos.scenarios
    const L0 = this.central
    const err = (k: number) => {
      this.k = k
      return scen.reduce((t, s) => {
        const r = this.run({ ...L0, pace: s.pace }, true)
        const yr = crossing(this.years, r.pct, s.pct / 100) ?? this.d.end + 5
        // "2% in 2034" is reached during 2034, "by 2031" by its start, "1.9% in 2041" on 1 January
        const target = s.year + (s.year === 2034 ? 0.5 : 0)
        return t + (yr - target) ** 2
      }, 0)
    }
    let best = 0
    let bestErr = Infinity
    for (let k = 0; k <= 40000; k += 250) {
      const e = err(k)
      if (e < bestErr) {
        bestErr = e
        best = k
      }
    }
    this.k = best
    return scen.map((s) => {
      const r = this.run({ ...L0, pace: s.pace }, true)
      return { ...s, model: crossing(this.years, r.pct, s.pct / 100) }
    })
  }

  /**
   * The backtest: from Primos's 2018 shortage, the actual households and homes added each year,
   * and k: what the model would have said for 2019–2026, against what Primos counted.
   */
  backtest(netByYear: Map<number, number>) {
    const ser = this.d.primos.series
    const hh = new Map(this.d.actual.map((a) => [a.year, a.households]))
    const out: { year: number; primos: number; model: number }[] = []
    let S = ser[0].shortage
    out.push({ year: ser[0].year, primos: ser[0].shortage, model: S })
    for (let i = 1; i < ser.length; i++) {
      const y = ser[i].year
      S += hh.get(y)! - hh.get(y - 1)! + this.k - (netByYear.get(y - 1) ?? 0)
      out.push({ year: y, primos: ser[i].shortage, model: S })
    }
    return out
  }
}

/** The first (fractional) year a series falls to `level` or below; null if it doesn't. */
export function crossing(years: number[], s: number[], level: number): number | null {
  if (s[0] <= level) return years[0]
  for (let i = 1; i < s.length; i++) {
    if (s[i] <= level) return years[i - 1] + (s[i - 1] - level) / (s[i - 1] - s[i])
  }
  return null
}
