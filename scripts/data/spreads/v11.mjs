// Visual 11, Woningdam: how much land the missing homes need as a city, and as a province with the
// country's mix of farmland and nature, at national and at Flevoland density.
import fs from 'node:fs'
import path from 'node:path'
import { geoCentroid, geoContains } from 'd3'
import { OUT, manualFigure, readRaw, round, sources } from '../lib.mjs'

const rowsOf = (x) => x.rows ?? x

// the editor's "full city": built-up land, traffic, urban green, sport, allotments, day recreation, cemeteries
const fullCity = (r) =>
  r.TotaalBebouwdTerrein_14 + r.TotaalVerkeersterrein_9 + r.StedelijkGroen_28 + r.Sportterrein_29 + r.Volkstuin_30 + r.DagrecreatiefTerrein_31 + r.Begraafplaats_22

function calc(land, homesNow, homes) {
  const homesPerHa = homesNow / land.Woonterrein_15
  const residentialHa = homes / homesPerHa
  const cityRatio = fullCity(land) / land.Woonterrein_15
  const cityHa = residentialHa * cityRatio
  const cityShare = (fullCity(land) / land.TotaalLand_5) * 100
  return {
    homesPerHa: round(homesPerHa, 2),
    residentialHa: Math.round(residentialHa),
    cityRatio: round(cityRatio, 3),
    cityHa: Math.round(cityHa),
    cityShare: round(cityShare, 1),
    provinceKm2: Math.round(cityHa / (cityShare / 100) / 100),
    cityKm2: Math.round(cityHa / 100),
  }
}

export function buildV11() {
  const homes = manualFigure('primos-2026', 'shortage').value
  const lu = rowsOf(readRaw('cbs-86211NED-land-use'))
  const landOf = (code) => lu.find((r) => r.AlleRegioIndelingen === code)
  const nlLand = landOf('NL01')
  const flLand = landOf('PV24')

  const area = rowsOf(readRaw('cbs-86165NED-area-gm'))
  const nlKey = area.find((r) => r.WijkenEnBuurten.startsWith('NL'))
  const gm = rowsOf(readRaw('cbs-86165NED-key-figures-gm'))
  // Flevoland's homes: the municipalities whose 2025 outline lies in the province
  const geo = JSON.parse(fs.readFileSync(path.join(OUT, 'geo-nl-2025.json'), 'utf8'))
  const flevo = geo.provinces.features.find((f) => f.id === 'PV24')
  const inFlevo = new Set(geo.municipalities.features.filter((f) => geoContains(flevo, geoCentroid(f))).map((f) => f.id))
  const flHomes = gm.filter((r) => inFlevo.has(r.WijkenEnBuurten)).reduce((s, r) => s + r.Woningvoorraad_35, 0)

  const average = nlKey.AantalInwoners_5 / nlKey.Woningvoorraad_35
  const cityTotal = fullCity(nlLand)
  const share = (v, total) => round((v / total) * 100, 1)
  const greenSport = nlLand.StedelijkGroen_28 + nlLand.Sportterrein_29 + nlLand.Volkstuin_30 + nlLand.DagrecreatiefTerrein_31
  const cityMix = [
    { label: 'Homes', share: share(nlLand.Woonterrein_15, cityTotal) },
    { label: 'Traffic', share: share(nlLand.TotaalVerkeersterrein_9, cityTotal) },
    { label: 'Business parks', share: share(nlLand.Bedrijfsterrein_19, cityTotal) },
    { label: 'Green and sport', share: share(greenSport, cityTotal) },
    { label: 'Shops, facilities and other', share: share(cityTotal - nlLand.Woonterrein_15 - nlLand.TotaalVerkeersterrein_9 - nlLand.Bedrijfsterrein_19 - greenSport, cityTotal) },
  ]
  const L = nlLand.TotaalLand_5
  const provinceMix = [
    { label: 'Farmland', share: share(nlLand.TotaalAgrarischTerrein_33, L) },
    { label: 'Nature', share: share(nlLand.TotaalNatuurlijkTerrein_38, L) },
    { label: 'Built-up', share: share(nlLand.TotaalBebouwdTerrein_14, L) },
    { label: 'Recreation', share: share(nlLand.TotaalRecreatiefTerrein_27, L) },
    { label: 'Traffic', share: share(nlLand.TotaalVerkeersterrein_9, L) },
    { label: 'Semi-built-up', share: share(nlLand.TotaalSemiBebouwdTerrein_20, L) },
  ]
  const names = new Map(geo.municipalities.features.map((f) => [f.id, f.properties.name]))
  const cities = [...gm].sort((a, b) => b.AantalInwoners_5 - a.AantalInwoners_5).slice(0, 10).map((r) => ({ code: r.WijkenEnBuurten, name: names.get(r.WijkenEnBuurten), people: r.AantalInwoners_5 }))

  const nl = calc(nlLand, nlKey.Woningvoorraad_35, homes)
  const people = [Math.round(homes * 1.5), Math.round(homes * average)]
  const markermeer = manualFigure('markermeer', 'area')
  const facts = {
    lakeShare: Math.round((nl.cityKm2 / markermeer.value) * 100),
    rank: [1 + gm.filter((r) => r.AantalInwoners_5 > people[1]).length, 1 + gm.filter((r) => r.AantalInwoners_5 > people[0]).length],
  }
  return {
    facts,
    homes,
    homesStatus: manualFigure('primos-2026', 'shortage').status,
    shortage: manualFigure('primos-2026', 'shortage'),
    shortagePct: manualFigure('primos-2026', 'shortagePct'),
    healthyPct: manualFigure('primos-2026', 'healthyPct'),
    perHome: { average: round(average, 2), low: 1.5 },
    people,
    nl,
    flevoland: calc(flLand, flHomes, homes),
    flevolandHomes: flHomes,
    cityMix,
    provinceMix,
    markermeer,
    flevolandLand: round(flLand.TotaalLand_5 / 100, 0),
    cities,
    sources: sources('cbs-86211NED-land-use', 'cbs-86165NED-area-gm', 'cbs-86165NED-key-figures-gm', 'manual-primos-2026', 'manual-markermeer'),
  }
}
