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

  // --- the spreads edition ---------------------------------------------------------------------

  // Visual 2: construction costs, the permit pipeline, sizes, building costs since 1914
  'cbs-85728ENG-input-prices': async () => {
    const k = await cbsKeys('85728ENG')
    return cbs('85728ENG', { select: ['CostComponents', 'Periods', pick(k, 'InputPriceIndices'), pick(k, 'ChangesComparedToOneYearEarlier')] })
  },
  'cbs-86098ENG-permits-starts-completions': async () => {
    const k = await cbsKeys('86098ENG')
    return cbs('86098ENG', {
      filter: "startswith(Region,'NL01') and startswith(Purpose,'A045364')",
      // cancelled permits and completions without a registered start explain the permit gap
      select: [
        'Period',
        pick(k, 'BuildingPermitsNewConstruction'),
        pick(k, 'ConstructionStarted'),
        pick(k, 'CanceledNewConstruction'),
        pick(k, 'NewConstructionTotal'),
        pick(k, 'NewConstructionNoConstrStarted'),
        pick(k, 'Demolition'),
      ],
    })
  },
  'cbs-86260NED-lead-times': async () =>
    cbs('86260NED', { filter: "startswith(Gebruiksfunctie,'A045364') and startswith(Regiokenmerken,'NL01') and startswith(Woningtype,'T001100')" }),
  'cbs-86084NED-new-homes': async () =>
    cbs('86084NED', { filter: "startswith(BewoningWoonruimte,'T001697') and startswith(Huishoudenskenmerken,'10000') and startswith(RegioS,'NL01')" }),
  'cbs-80334ENG-building-costs': async () => cbs('80334ENG', { filter: "endswith(Periods,'JJ00')" }),
  // the same input prices without a break since 1990 (2000=100), materials and wages apart
  'cbs-80444NED-input-prices-long': async () => cbs('80444ned'),
  // homes permitted per month: 1995-2012, then 2012-2025 (starts are only counted from 2015, in 86098)
  'cbs-37548-permits-1995': async () => {
    const k = await cbsKeys('37548')
    return cbs('37548', { filter: "startswith(RegioS,'NL01') and substringof('MM',Perioden)", select: ['Perioden', pick(k, 'Totaal')] })
  },
  'cbs-83668NED-permits-2012': async () => {
    const k = await cbsKeys('83668NED')
    return cbs('83668NED', { filter: "substringof('MM',Perioden)", select: ['Perioden', pick(k, 'Woningen')] })
  },

  // Visual 11 and 1: land use 2022, area and population density
  'cbs-86211NED-land-use': async () =>
    cbs('86211NED', {
      filter: "startswith(AlleRegioIndelingen,'NL') or startswith(AlleRegioIndelingen,'PV') or startswith(AlleRegioIndelingen,'GM')",
    }),
  'cbs-86211NED-topics': async () => cbs('86211NED', { entity: 'DataProperties', select: ['Key', 'Title', 'Type', 'ParentID', 'ID'] }),
  'cbs-86165NED-area-gm': async () => {
    const k = await cbsKeys('86165NED')
    return cbs('86165NED', {
      filter: "startswith(WijkenEnBuurten,'GM') or startswith(WijkenEnBuurten,'NL')",
      select: ['WijkenEnBuurten', pick(k, 'AantalInwoners'), pick(k, 'HuishoudensTotaal'), pick(k, 'Woningvoorraad'), pick(k, 'OppervlakteLand'), pick(k, 'Bevolkingsdichtheid')],
    })
  },

  // Visual 5 and 10: households, homelessness, vacancy, housing costs
  'cbs-86030NED-households-forecast': async () =>
    cbs('86030NED', {
      select: ['Perioden', 'TotaalPersonenInHuishoudens_1', 'TotaalParticuliereHuishoudens_9', 'Eenpersoonshuishouden_10', 'TotaalMeerpersoonshuishoudens_11', 'Paar_12', 'Eenouderhuishouden_13', 'OverigHuishouden_14', 'GemiddeldeHuishoudensgrootte_22'],
    }),
  'cbs-85616NED-homeless': async () => cbs('85616NED'),
  // Visual 10, the model: the household forecast's intervals, actual households (backtest), net
  // migration with its intervals, and young adults living with their parents (hidden demand)
  'cbs-86036NED-households-intervals': async () =>
    cbs('86036NED', {
      filter: "Geslacht eq 'T001038'",
      select: ['PrognoseInterval', 'Perioden', 'TotaalPersonenInParticuliereHuish_2', 'Alleenstaand_4', 'TotaalParticuliereHuishoudens_9', 'GemiddeldeHuishoudensgrootte_10'],
    }),
  'cbs-71486NED-households': async () =>
    cbs('71486ned', {
      filter: "startswith(RegioS,'NL01') and LeeftijdReferentiepersoon eq '10000'",
      select: ['Perioden', 'TotaalParticuliereHuishoudens_1', 'Eenpersoonshuishouden_2'],
    }),
  'cbs-86040NED-population-forecast': async () =>
    cbs('86040NED', { select: ['PrognoseInterval', 'Perioden', 'BevolkingOp1Januari_1', 'Immigratie_20', 'EmigratieInclusiefCorrecties_21', 'MigratiesaldoInclusiefCorrecties_22'] }),
  'cbs-71488NED-young-at-home': async () =>
    cbs('71488ned', {
      filter: "startswith(RegioS,'NL01') and Geslacht eq 'T001038' and (Leeftijd eq '70500' or Leeftijd eq '70600' or Leeftijd eq '70700')",
      select: ['Leeftijd', 'Perioden', 'ThuiswonendKind_3'],
    }),
  'cbs-86286NED-vacancy-owner': async () => cbs('86286NED', { filter: "startswith(RegioS,'NL') or startswith(RegioS,'PV')" }),
  'cbs-85949NED-housing-burden': async () => cbs('85949NED', { filter: "startswith(Regiokenmerken,'NL01') and startswith(Woningkenmerken,'T001100')" }),

  // Visual 8 and 9: rents
  'cbs-70675ENG-rent-increase': async () => cbs('70675ENG'),
  'cbs-83163ENG-rent-by-type': async () => cbs('83163ENG'),
  'cbs-83162ENG-rent-by-region': async () => cbs('83162ENG'),

  // Visual 1 and 5: Europe
  'eurostat-tps00003': async () => {
    const url = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/tps00003?format=JSON&lang=EN'
    return { url, rows: await getJSON(url) }
  },
  'eurostat-ilc_lvho05a': async () => {
    const url = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ilc_lvho05a?format=JSON&lang=EN&unit=PC&age=TOTAL&sex=T&rskpovth=TOTAL'
    return { url, rows: await getJSON(url) }
  },
  'eurostat-ilc_lvho07a': async () => {
    const url = 'https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/ilc_lvho07a?format=JSON&lang=EN&unit=PC&age=TOTAL&sex=T&rskpovth=TOTAL'
    return { url, rows: await getJSON(url) }
  },

  // Visual 6: mortgage rates on new loans for house purchase, the Netherlands and the euro area
  'ecb-mir-mortgage': async () => {
    const url = 'https://data-api.ecb.europa.eu/service/data/MIR/M.NL+U2.B.A2C.A.R.A.2250.EUR.N?format=jsondata'
    return { url, rows: await getJSON(url) }
  },
}

for (const [name, job] of Object.entries(jobs)) {
  if (only && !name.includes(only)) continue
  const { url, rows } = await job()
  saveRaw(name, rows, url)
}
