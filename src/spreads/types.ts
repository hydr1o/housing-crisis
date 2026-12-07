/** Shapes of the spreads' own files in public/data, written by scripts/data/spreads/vN.mjs. */
export type { Affordability, Building, Europe, Geo, MapData, Moves, Tenure } from '../story/types'

/** A figure from data/manual: `pending` until someone has opened its source and found it there. */
export interface ManualFigure {
  value: number | [number, number] | { period: string; value: number }[] | string
  status: 'verified' | 'pending'
  source: string
  label: string | null
}

type Lag = { lag: number; r: number; n: number }

/** Visual 2, construction (scripts/data/spreads/v2.mjs). */
export interface V2 {
  costs: { month: string; materials: number; wages: number; materialsYoY: number | null; wagesYoY: number | null }[]
  pipeline: { year: number; permits: number; starts: number; completions: number }[]
  gap: { from: number; to: number; permitted: number; completed: number; difference: number }
  sizes: { year: number; classes: { label: string; share: number }[] }[]
  lag: { results: Lag[]; best: Lag; band: number; clear: boolean; months: { first: string; last: string } }
  costVsPrice: { from: number; to: number; costX: number; priceX: number }
  sources: Record<string, unknown>
}

/** Visual 6, buying (scripts/data/spreads/v6.mjs). */
export interface V6 {
  rates: { month: string; nl: number | null; ea: number | null }[]
  rateLow: { month: string; value: number }
  rateHigh: { month: string; value: number }
  provinces: { code: string; name: string; p2013: number; p2025: number; growth: number }[]
  facts: { low: string; high: string; fastest: { name: string; growth: number }; slowest: { name: string; growth: number } }
  oecd: { country: string; series: { year: number; value: number }[] }[] | null
  sources: Record<string, unknown>
}

/** Visual 7, social housing (scripts/data/spreads/v7.mjs). */
export interface V7 {
  corporations: { share2012: number; shareLast: number; added: number; addedByCorporations: number; lastYear: number }
  wait: ManualFigure
  waitLatest: ManualFigure & { value: number; period: string }
  responses: ManualFigure
  turnover: ManualFigure
  socialCap: ManualFigure
  threshold: ManualFigure
  sources: Record<string, unknown>
}

/** Visual 8, rent (scripts/data/spreads/v8.mjs). */
export interface V8 {
  facts: {
    rentLast: { year: number; rent: number }
    burden: { poorestPrivate: number; private: number; association: number; owners: number }
    landlords: { year: number; homes: number; change: number; lastFallBefore: number | null }
  }
  rentIndex: { year: number; rent: number; cpi: number | null }[]
  since1996: { to: number; rentPct: number; cpiPct: number }
  byType: { year: number; social: number | null; mid: number | null; otherRegulated: number | null; free: number | null }[]
  burden: { group: string; share: number }[]
  burdenYear: number
  reactions: { period: string; value: number; status: string }[]
  reactionsSource: string
  privateLandlords: { year: number; homes: number }[]
  law: { date: string; pointsCap: ManualFigure; midRentHomes: ManualFigure; midRentHomesNew: ManualFigure }
  sources: Record<string, unknown>
}

/** Visual 9, the map (scripts/data/spreads/v9.mjs). */
export interface V9 {
  years: number[]
  prices: Record<string, (number | null)[]>
  unmatched: Record<string, number>
  facts: Record<string, { median: number; over400: number; count: number }>
  rent: { region: string; city: boolean; increase: number; year: number }[]
  rentNL: number | null
  sources: Record<string, unknown>
}

type Calc = { homesPerHa: number; residentialHa: number; cityRatio: number; cityHa: number; cityShare: number; provinceKm2: number; cityKm2: number }

/** Visual 11, Woningdam (scripts/data/spreads/v11.mjs). */
export interface V11 {
  facts: { lakeShare: number; rank: [number, number] }
  homes: number
  homesStatus: string
  shortage: ManualFigure
  shortagePct: ManualFigure
  healthyPct: ManualFigure
  perHome: { average: number; low: number }
  people: [number, number]
  nl: Calc
  flevoland: Calc
  flevolandHomes: number
  cityMix: { label: string; share: number }[]
  provinceMix: { label: string; share: number }[]
  markermeer: ManualFigure
  flevolandLand: number
  cities: { code: string; name: string; people: number }[]
  sources: Record<string, unknown>
}

/** Visual 1, introduction (scripts/data/spreads/v1.mjs). */
export interface V1 {
  totals: { people: number; households: number; homes: number; year: number }
  density: Record<string, number>
  eu: { geo: string; name: string; density: number }[]
  nlDensity: number
  euAverage: number
  nlRank: number
  densityYear: number
  belowSea: ManualFigure | null
  sources: Record<string, unknown>
}

type Proxy = { measure: 'overcrowding' | 'overburden'; series: { geo: 'NL' | 'EU27_2020'; points: { year: number; value: number }[] }[] }

/** Visual 5, the shortage (scripts/data/spreads/v5.mjs). */
export interface V5 {
  shortage: ManualFigure
  shortagePct: ManualFigure
  healthyPct: ManualFigure
  searching: ManualFigure
  free: ManualFigure
  proxies: Proxy[]
  homeless: { last: number; year: number; since2022Pct: number }
  vacancyPct: number
  vacancyYear: number
  youngStuck: ManualFigure
  adultsStuck: ManualFigure
  students: ManualFigure
  poorestPrivateBurden: number
  burdenYear: number
  sources: Record<string, unknown>
}

/** Visual 10, forecast (scripts/data/spreads/v10.mjs). */
export interface V10 {
  completions: { year: number; homes: number }[]
  target: number
  pace: { from: number; to: number; mean: number; ratio: number }
  leadTime: { quarter: string; median: number }[]
  leadFirst: number
  leadFirstYear: number
  leadLast: number
  leadLastYear: number
  households: { year: number; single: number; multi: number }[]
  singleShareOfGrowth: { from: number; to: number; share: number; added: number }
  endRange: ManualFigure
  needed2031: ManualFigure
  sources: Record<string, unknown>
}

type TimelineEvent = { date: string; label: string; locator: string; status: string; court?: string; short?: string }

/** Visual 3, nitrogen (scripts/data/spreads/v3.mjs). */
export interface V3 {
  timeline: TimelineEvent[]
  ruler: { threshold: ManualFigure; planned: ManualFigure; average: ManualFigure }
  eib: Record<string, ManualFigure>
  counting: { bouwend: ManualFigure; eib: ManualFigure }
  ipo: Record<string, ManualFigure>
  marks: { date: string; label: string }[]
  sources: Record<string, unknown>
}

export interface V4 {
  facts: { queueLatest: ManualFigure; queueFirst: ManualFigure; waitingAtLeast: ManualFigure }
  queue: { period: string; requests: number }[]
  queueStatus: string
  connections: { yearly: ManualFigure; firstHalf2026: ManualFigure }
  operators: { name: string; registered: number; connectable: number; waiting: number; label: string; status: string }[]
  waitingAtLeast: number
  registeredAll: ManualFigure
  ipo: { gridShare: ManualFigure; gridAt2027: ManualFigure }
  tracks: { nitrogen: TimelineEvent[]; grid: TimelineEvent[] }
  sources: Record<string, unknown>
}
