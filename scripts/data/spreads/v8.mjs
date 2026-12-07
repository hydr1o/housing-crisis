// Visual 8, rent: sixty years of rent rises, rises by type of rental, what housing costs take, the
// reactions per listing, and the homes private landlords own around the 2024 rent law.
import { manualFigure, readManual, readRaw, round, sources } from '../lib.mjs'

const rowsOf = (x) => x.rows ?? x
const yearOf = (p) => Number(p.slice(0, 4))

export function buildV8() {
  // the index chains the yearly 1 July rent increases from 1959 = 100
  let level = 100
  const rentIndex = rowsOf(readRaw('cbs-70675ENG-rent-increase')).map((r) => {
    const year = yearOf(r.Periods)
    if (year > 1959) level *= 1 + r.RentIncrease_1 / 100
    return { year, rent: round(level, 2), cpi: null }
  })
  // consumer prices start in 1996; they are drawn from the rent index's 1996 level so the two part there
  const cpi = new Map(rowsOf(readRaw('cbs-83131ENG-cpi')).map((r) => [yearOf(r.Periods), r.CPI_1]))
  const at = (yr) => rentIndex.find((r) => r.year === yr)
  for (const r of rentIndex) if (cpi.has(r.year)) r.cpi = round((at(1996).rent * cpi.get(r.year)) / cpi.get(1996), 2)
  const common = Math.max(...[...cpi.keys()].filter((y) => at(y)))
  const since1996 = {
    to: common,
    rentPct: round((at(common).rent / at(1996).rent - 1) * 100),
    cpiPct: round((cpi.get(common) / cpi.get(1996) - 1) * 100),
  }

  const type = rowsOf(readRaw('cbs-83163ENG-rent-by-type'))
  const rise = (code, yr) => type.find((r) => r.TypeOfRental === code && yearOf(r.Periods) === yr)?.RentIncreaseIncludingHarmonisation_1 ?? null
  const byType = [...new Set(type.map((r) => yearOf(r.Periods)))].map((year) => ({
    year,
    social: rise('A049498', year),
    mid: rise('A053178', year),
    otherRegulated: rise('A049499', year),
    free: rise('A048269', year),
  }))

  // median share of disposable income spent on housing (woonquote, median), whole country, all homes
  const burdenRows = rowsOf(readRaw('cbs-85949NED-housing-burden')).filter((r) => r.Woningkenmerken === 'T001100' && r.Regiokenmerken === 'NL01')
  const burdenYear = Math.max(...burdenRows.map((r) => yearOf(r.Perioden)))
  const quote = (owner, household) => burdenRows.find((r) => yearOf(r.Perioden) === burdenYear && r.EigenaarHuurder === owner && r.Huishoudenskenmerken === household)?.Woonquote_9
  const burden = [
    { group: 'Poorest fifth of private renters', share: quote('A047048', '1014752') },
    { group: 'Private renters', share: quote('A047048', 'T001139') },
    { group: 'Housing association tenants', share: quote('A047047', 'T001139') },
    { group: 'All households', share: quote('T001096', 'T001139') },
    { group: 'Owners', share: quote('A025403', 'T001139') },
  ].sort((a, b) => b.share - a.share)

  const pararius = readManual('pararius-2026')
  const reactions = pararius.figures.reactions.value.map((p) => ({ ...p, status: pararius.figures.reactions.status }))

  const stock = rowsOf(readRaw('cbs-82900NED-stock-owner')).filter((r) => r.RegioS === 'NL01' && r.StatusVanBewoning === 'T001235')
  const privateLandlords = stock.map((r) => ({ year: yearOf(r.Perioden), homes: r.EigendomOverigeVerhuurders_5 })).sort((a, b) => a.year - b.year)

  const lastL = privateLandlords.at(-1)
  const prevL = privateLandlords.at(-2)
  const fallsBefore = privateLandlords.slice(0, -1).filter((r, i, a) => i > 0 && r.homes < a[i - 1].homes)
  const group = (g) => burden.find((b) => b.group === g).share
  const facts = {
    rentLast: rentIndex.at(-1),
    burden: { poorestPrivate: group('Poorest fifth of private renters'), private: group('Private renters'), association: group('Housing association tenants'), owners: group('Owners') },
    landlords: { year: lastL.year, homes: lastL.homes, change: lastL.homes - prevL.homes, lastFallBefore: fallsBefore.at(-1)?.year ?? null },
  }
  return {
    facts,
    rentIndex,
    since1996,
    byType,
    burden,
    burdenYear,
    reactions,
    reactionsSource: pararius.source,
    privateLandlords,
    law: {
      date: manualFigure('rent-law-2024', 'lawDate').value,
      pointsCap: manualFigure('rent-law-2024', 'pointsCap'),
      midRentHomes: manualFigure('rent-law-2024', 'midRentHomes'),
      midRentHomesNew: manualFigure('rent-law-2024', 'midRentHomesNew'),
    },
    sources: sources('cbs-70675ENG-rent-increase', 'cbs-83131ENG-cpi', 'cbs-83163ENG-rent-by-type', 'cbs-85949NED-housing-burden', 'cbs-82900NED-stock-owner', 'manual-pararius-2026', 'manual-rent-law-2024'),
  }
}
