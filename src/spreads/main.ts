import { fillFacts } from '../story/facts'
import { setupTabs } from '../story/tabs'
import { textNetText, type TextNet } from '../story/textnet'
import { setupNav } from './nav'
import { drawV1 } from './v1'
import { drawV2 } from './v2'
import { drawV3 } from './v3'
import { drawV4 } from './v4'
import { drawV5 } from './v5'
import { drawV6 } from './v6'
import { drawV7 } from './v7'
import { drawV8, drawV8Text } from './v8'
import { drawV9 } from './v9'
import { drawV10 } from './v10'
import { drawV11 } from './v11'
import type { Affordability, Building, Europe, Geo, MapData, Moves, Tenure, V1, V2, V3, V4, V5, V6, V7, V8, V9, V10, V11 } from './types'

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
  v1: 'data/v1.json',
  v2: 'data/v2.json',
  v3: 'data/v3.json',
  v4: 'data/v4.json',
  v5: 'data/v5.json',
  v6: 'data/v6.json',
  v7: 'data/v7.json',
  v8: 'data/v8.json',
  v9: 'data/v9.json',
  v10: 'data/v10.json',
  v11: 'data/v11.json',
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
  v1: V1
  v2: V2
  v3: V3
  v4: V4
  v5: V5
  v6: V6
  v7: V7
  v8: V8
  v9: V9
  v10: V10
  v11: V11
}

export const $ = (id: string) => document.getElementById(id) as HTMLElement

const VISUALS: [string, (d: Partial<Data>) => void][] = [
  ['v1', drawV1],
  ['v2', drawV2],
  ['v3', drawV3],
  ['v4', drawV4],
  ['v5', drawV5],
  ['v6', drawV6],
  ['v7', drawV7],
  ['v8', drawV8],
  ['v8c', drawV8Text],
  ['v9', drawV9],
  ['v10', drawV10],
  ['v11', drawV11],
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
