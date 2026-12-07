// Downloads every input once and stores it in data/raw with a checksum manifest.
// The build step (build.mjs) reads only these snapshots, so the site is reproducible offline
// and the figures in the blueprint match the files in the repository.
//
//   node scripts/data/fetch.mjs            all sources
//   node scripts/data/fetch.mjs moves      only names that contain "moves"
import { cbs, cbsKeys, getJSON, pick, saveRaw } from './lib.mjs'

const only = process.argv[2]

const jobs = {
  // Fig. 1: prices, consumer prices, wages, income
  'cbs-85773ENG-house-prices': async () => {
    const k = await cbsKeys('85773ENG')
    const sel = ['Periods', pick(k, 'PriceIndexSellingPrices'), pick(k, 'AveragePurchasePrice'), pick(k, 'SoldHomes')]
    return cbs('85773ENG', { filter: "endswith(Periods,'JJ00')", select: sel })
  },
  'cbs-83131ENG-cpi': async () =>
    cbs('83131ENG', {
      filter: "startswith(ExpenditureCategories,'T001112') and endswith(Periods,'JJ00')",
      select: ['Periods', 'CPI_1'],
    }),
  'cbs-85663NED-cao-wages': async () => {
    const k = await cbsKeys('85663NED')
    const sel = ['Perioden', pick(k, 'CaoLonenPerMaandInclBijzBeloningen'), pick(k, 'CaoLonenPerUurInclBijzBeloningen')]
    // all collective agreements, all industries, current figures (not first published)
    return cbs('85663NED', {
      filter:
        "startswith(CaoSectoren,'T001020') and startswith(BedrijfstakkenBranchesSBI2008,'T001081') and startswith(Versie,'A045600') and endswith(Perioden,'JJ00')",
      select: sel,
    })
  },
  'cbs-83932NED-income-nl': async () =>
    cbs('83932NED', {
      filter:
        "Inkomensbegrippen eq 'A043966' and Inkomensklassen eq 'T001226' and KenmerkenVanHuishoudens eq '1050010'",
      select: ['Perioden', 'ParticuliereHuishoudens_1', 'GemiddeldInkomen_4', 'MediaanInkomen_5'],
    }),

  // Fig. 2: a century of building
  'cbs-82235NED-stock-flows': async () => cbs('82235NED'),

  // Fig. 3: years of income by municipality
  'cbs-83625NED-price-region': async () =>
    cbs('83625NED', {
      filter: `(startswith(RegioS,'GM') or startswith(RegioS,'PV') or startswith(RegioS,'NL')) and Perioden ge '2011JJ00'`,
    }),
  'cbs-83625NED-regions': async () => cbs('83625NED', { entity: 'RegioS', select: ['Key', 'Title'] }),
  'cbs-86380NED-income-region': async () => {
    const k = await cbsKeys('86380NED')
    const sel = ['RegioS', 'Perioden', pick(k, 'ParticuliereHuishoudens'), pick(k, 'GemiddeldBesteedbaarInkomen'), pick(k, 'MediaanBesteedbaarInkomen')]
    return cbs('86380NED', {
      filter:
        "Populatie eq '1050010' and KenmerkenVanHuishoudens eq '1050010' and (startswith(RegioS,'GM') or startswith(RegioS,'PV') or startswith(RegioS,'NL'))",
      select: sel,
    })
  },
  'cbs-86380NED-regions': async () => cbs('86380NED', { entity: 'RegioS', select: ['Key', 'Title'] }),
  'geo-cartomap-gemeente-2025': async () => {
    const url = 'https://cartomap.github.io/nl/wgs84/gemeente_2025.geojson'
    return { url, rows: await getJSON(url) }
  },
  'geo-cartomap-provincie-2025': async () => {
    const url = 'https://cartomap.github.io/nl/wgs84/provincie_2025.geojson'
    return { url, rows: await getJSON(url) }
  },

  // Fig. 6: who owns the housing stock
  'cbs-82900NED-stock-owner': async () =>
    cbs('82900NED', {
      filter: "StatusVanBewoning eq 'T001235' and (startswith(RegioS,'PV') or startswith(RegioS,'NL'))",
    }),
  'cbs-82900NED-regions': async () => cbs('82900NED', { entity: 'RegioS', select: ['Key', 'Title'] }),

  // Fig. 7: the Netherlands in Europe
  'eurostat-prc_hpi_a': async () => {
    const url = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/prc_hpi_a?format=JSON&lang=EN&purchase=TOTAL&unit=I15_A_AVG'
    return { url, rows: await getJSON(url) }
  },
  'eurostat-ilc_lvho07c': async () => {
    const url = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ilc_lvho07c?format=JSON&lang=EN&unit=PC'
    return { url, rows: await getJSON(url) }
  },

  // Fig. 4: the moves network
  'cbs-81734NED-moves-2025': async () => {
    // the feed ignores "gt 0" and returns every pair (null and 0 included): keep the moves only,
    // as compact [from, to, persons] triples
    const { url, rows } = await cbs('81734NED', {
      filter: "Perioden eq '2025JJ00' and startswith(RegioVanVestiging,'GM') and startswith(RegioVanVertrek,'GM')",
      select: ['RegioVanVertrek', 'RegioVanVestiging', 'TussenGemeentenVerhuisdePersonen_1'],
    })
    const moves = rows
      .filter((r) => r.TussenGemeentenVerhuisdePersonen_1 > 0)
      .map((r) => [r.RegioVanVertrek, r.RegioVanVestiging, r.TussenGemeentenVerhuisdePersonen_1])
    return { url, rows: moves }
  },
  'cbs-81734NED-regions-moves': async () => cbs('81734NED', { entity: 'RegioVanVertrek', select: ['Key', 'Title'] }),
  'cbs-86165NED-key-figures-gm': async () => {
    const k = await cbsKeys('86165NED')
    const sel = ['WijkenEnBuurten', pick(k, 'AantalInwoners'), pick(k, 'Woningvoorraad'), pick(k, 'HuishoudensTotaal')]
    return cbs('86165NED', { filter: "startswith(WijkenEnBuurten,'GM')", select: sel })
  },
}

for (const [name, job] of Object.entries(jobs)) {
  if (only && !name.includes(only)) continue
  const { url, rows } = await job()
  saveRaw(name, rows, url)
}
