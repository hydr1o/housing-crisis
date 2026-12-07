import '../story/base.css'
import '../story/story.css'
import './blueprint.css'
import { drawBuilding, drawEurope, drawMap, drawPrices, drawProvinces, drawRatio, drawShares, drawTreemap } from '../story/charts'
import { drawNetwork } from '../story/network'
import { drawTextNet, type TextNet } from '../story/textnet'
import type { Affordability, Building, Europe, Geo, MapData, Moves, Tenure } from '../story/types'

/** The blueprint draws its figures with the story's own chart code, from the same files. */
const BASE = import.meta.env.BASE_URL
const get = <T,>(f: string): Promise<T> => fetch(BASE + f).then((r) => r.json() as Promise<T>)
const $ = (id: string) => document.getElementById(id) as HTMLElement

async function main() {
  const [aff, bld, map, geo, ten, eur, mov, txt] = await Promise.all([
    get<Affordability>('data/affordability.json'),
    get<Building>('data/building.json'),
    get<MapData>('data/map.json'),
    get<Geo>('data/geo-nl-2025.json'),
    get<Tenure>('data/tenure.json'),
    get<Europe>('data/europe.json'),
    get<Moves>('moves/moves-2025.json'),
    get<TextNet>('data/text-network.json'),
  ])
  await document.fonts.ready
  const jobs: [string, () => void][] = [
    ['1', () => (drawPrices($('bp-1'), aff), drawRatio($('bp-1b'), aff))],
    ['2', () => drawBuilding($('bp-2'), bld)],
    ['3', () => (drawMap($('bp-3'), $('bp-legend-3'), map, geo), drawProvinces($('bp-3b'), map))],
    ['4', () => drawNetwork($('bp-4'), $('bp-seg-4'), $('bp-legend-4'), mov)],
    ['5', () => drawTextNet($('bp-5'), $('bp-seg-5'), $('bp-legend-5'), txt)],
    ['6', () => (drawTreemap($('bp-6'), ten), drawShares($('bp-6b'), ten))],
    ['7', () => drawEurope($('bp-7'), eur)],
  ]
  for (const [n, job] of jobs)
    try {
      job()
    } catch (err) {
      console.error(`figure ${n}`, err)
    }
  document.body.dataset.ready = 'true'
}

void main()
