// Visual 1, introduction: how many people, households and homes, and how densely the country lives.
import { EU27, jsonstat, manualFigure, readRaw, sources } from '../lib.mjs'

const rowsOf = (x) => x.rows ?? x

export function buildV1() {
  const area = rowsOf(readRaw('cbs-86165NED-area-gm'))
  const nl = area.find((r) => r.WijkenEnBuurten.startsWith('NL'))
  const density = Object.fromEntries(area.filter((r) => r.WijkenEnBuurten.startsWith('GM') && r.Bevolkingsdichtheid_34 != null).map((r) => [r.WijkenEnBuurten, r.Bevolkingsdichtheid_34]))

  const { rows, labels } = jsonstat(readRaw('eurostat-tps00003'))
  const years = [...new Set(rows.filter((r) => r.value != null && r.geo === 'NL').map((r) => Number(r.time)))]
  // the latest year every EU27 country and the EU average have a value
  const densityYear = Math.max(...years.filter((y) => [...EU27, 'EU27_2020'].every((g) => rows.some((r) => r.geo === g && Number(r.time) === y && r.value != null))))
  const at = (g) => rows.find((r) => r.geo === g && Number(r.time) === densityYear)?.value
  const eu = EU27.map((geo) => ({ geo, name: labels[geo], density: at(geo) })).sort((a, b) => b.density - a.density)
  const below = manualFigure('below-sea-level', 'share')

  return {
    totals: { people: nl.AantalInwoners_5, households: nl.HuishoudensTotaal_29, homes: nl.Woningvoorraad_35, year: 2025 },
    density,
    eu,
    nlDensity: at('NL'),
    euAverage: at('EU27_2020'),
    nlRank: eu.findIndex((c) => c.geo === 'NL') + 1,
    densityYear,
    belowSea: below.status === 'verified' ? below : null,
    sources: sources('cbs-86165NED-area-gm', 'eurostat-tps00003', 'manual-below-sea-level'),
  }
}
