/** Shapes of the spreads' own files in public/data, written by scripts/data/spreads/vN.mjs. */
export type { Affordability, Building, Europe, Geo, MapData, Moves, Tenure } from '../story/types'

/** A figure from data/manual: `pending` until someone has opened its source and found it there. */
export interface ManualFigure {
  value: number | [number, number] | { period: string; value: number }[] | string
  status: 'verified' | 'pending'
  source: string
  label: string | null
}
