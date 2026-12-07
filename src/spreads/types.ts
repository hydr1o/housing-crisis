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
