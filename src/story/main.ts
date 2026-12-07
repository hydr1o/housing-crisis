import { drawBuilding, drawEurope, drawMap, drawPrices, drawProvinces, drawRatio, drawShares, drawTreemap } from './charts'
import { drawNetwork } from './network'
import { fillFacts } from './facts'
import { setupTabs } from './tabs'
import { drawTextNet, textNetText, type TextNet } from './textnet'
import type { Affordability, Building, Europe, Geo, MapData, Moves, Tenure } from './types'

const BASE = import.meta.env.BASE_URL
const FILES = {
  affordability: 'data/affordability.json',
  building: 'data/building.json',
  map: 'data/map.json',
  geo: 'data/geo-nl-2025.json',
  tenure: 'data/tenure.json',
  europe: 'data/europe.json',
  moves: 'moves/moves-2025.json',
  'text-network': 'data/text-network.json',
} as const
type Name = keyof typeof FILES

interface Data {
  affordability: Affordability
  building: Building
  map: MapData
  geo: Geo
  tenure: Tenure
  europe: Europe
  moves: Moves
  'text-network': TextNet
}

const $ = (id: string) => document.getElementById(id) as HTMLElement

function draw(d: Partial<Data>) {
  const jobs: [string, () => void][] = [
    ['fig-1', () => (drawPrices($('chart-1'), d.affordability!), drawRatio($('chart-1b'), d.affordability!))],
    ['fig-2', () => drawBuilding($('chart-2'), d.building!)],
    ['fig-3', () => (drawMap($('chart-3'), $('legend-3'), d.map!, d.geo!), drawProvinces($('chart-3b'), d.map!))],
    ['fig-4', () => drawNetwork($('chart-4'), $('seg-4'), $('legend-4'), d.moves!)],
    ['fig-5', () => drawTextNet($('chart-5'), $('seg-5'), $('legend-5'), d['text-network']!)],
    ['fig-6', () => (drawTreemap($('chart-6'), d.tenure!), drawShares($('chart-6b'), d.tenure!))],
    ['fig-7', () => drawEurope($('chart-7'), d.europe!)],
  ]
  // one broken figure must not take the others down with it
  for (const [fig, job] of jobs)
    try {
      job()
    } catch (err) {
      console.error(fig, err)
    }
}

async function main() {
  setupTabs()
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
    textNetText($('text-5'), { data: $('notes-5-data'), method: $('notes-5-method'), reading: $('notes-5-reading') }, data['text-network'])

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
