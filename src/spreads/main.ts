import { drawEurope, drawMap, drawPrices, drawProvinces, drawRatio, drawShares, drawTreemap } from '../story/charts'
import { fillFacts } from '../story/facts'
import { drawNetwork } from '../story/network'
import { setupTabs } from '../story/tabs'
import { drawTextNet, textNetText, type TextNet } from '../story/textnet'
import { setupNav } from './nav'
import { drawV2 } from './v2'
import type { Affordability, Building, Europe, Geo, MapData, Moves, Tenure, V2 } from './types'

const BASE = import.meta.env.BASE_URL
// a visual's own file joins this list in the task that builds it, so a missing file is a real error
const FILES = {
  affordability: 'data/affordability.json',
  building: 'data/building.json',
  map: 'data/map.json',
  geo: 'data/geo-nl-2025.json',
  tenure: 'data/tenure.json',
  europe: 'data/europe.json',
  moves: 'moves/moves-2025.json',
  'text-network': 'data/text-network.json',
  v2: 'data/v2.json',
} as const
type Name = keyof typeof FILES

export interface Data {
  affordability: Affordability
  building: Building
  map: MapData
  geo: Geo
  tenure: Tenure
  europe: Europe
  moves: Moves
  'text-network': TextNet
  v2: V2
}

export const $ = (id: string) => document.getElementById(id) as HTMLElement

const VISUALS: [string, (d: Partial<Data>) => void][] = [
  ['v2', drawV2],
  ['v5', (d) => drawEurope($('chart-v5-europe'), d.europe!)],
  ['v6', (d) => (drawPrices($('chart-v6-prices'), d.affordability!), drawRatio($('chart-v6-ratio'), d.affordability!))],
  ['v7', (d) => (drawTreemap($('chart-v7-tree'), d.tenure!), drawShares($('chart-v7-shares'), d.tenure!))],
  ['v8b', (d) => drawTextNet($('chart-v8-text'), $('seg-v8-text'), $('legend-v8-text'), d['text-network']!)],
  [
    'v9',
    (d) => (
      drawMap($('chart-v9-map'), $('legend-v9-map'), d.map!, d.geo!),
      drawProvinces($('chart-v9-provinces'), d.map!),
      drawNetwork($('chart-v9-moves'), $('seg-v9-moves'), $('legend-v9-moves'), d.moves!)
    ),
  ],
]

function draw(d: Partial<Data>) {
  // one broken visual must not take the others down with it
  for (const [id, job] of VISUALS)
    try {
      job(d)
    } catch (err) {
      console.error(id, err)
    }
}

async function main() {
  setupTabs()
  setupNav()
  const entries = await Promise.all(
    (Object.entries(FILES) as [Name, string][]).map(async ([name, file]) => {
      try {
        const res = await fetch(BASE + file)
        if (!res.ok) throw new Error(`${res.status} ${file}`)
        return [name, await res.json()] as const
      } catch (err) {
        console.error(err)
        return [name, undefined] as const
      }
    }),
  )
  const data = Object.fromEntries(entries) as Partial<Data>
  fillFacts(data as Record<string, unknown>)
  if (data['text-network'])
    textNetText($('text-v8-text'), { data: $('notes-v8-text-data'), method: $('notes-v8-text-method'), reading: $('notes-v8-text-reading') }, data['text-network'])

  await document.fonts.ready
  draw(data)
  let w = innerWidth
  let timer = 0
  addEventListener('resize', () => {
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      if (innerWidth === w) return
      w = innerWidth
      draw(data)
    }, 200)
  })
}

void main()
