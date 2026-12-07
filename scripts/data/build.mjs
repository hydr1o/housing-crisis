// Turns the raw snapshots in data/raw into the small, tidy files the site draws from
// (public/data/*.json). Reads nothing from the network, so every figure can be rebuilt exactly.
import { isYear, rawInfo, readRaw, writeOut, year } from './lib.mjs'

const round = (v, d = 1) => (v == null || !Number.isFinite(v) ? null : Math.round(v * 10 ** d) / 10 ** d)
const byYear = (rows, key, field) =>
  new Map(rows.filter((r) => isYear(r[key]) && r[field] != null).map((r) => [year(r[key]), r[field]]))
const sources = (...names) => Object.fromEntries(names.map((n) => [n, rawInfo(n)]))

// --- Fig. 1: prices, consumer prices, wages and income ----------------------------------------
{
  const hp = readRaw('cbs-85773ENG-house-prices')
  const price = byYear(hp, 'Periods', 'PriceIndexSellingPrices_1')
  const avg = byYear(hp, 'Periods', 'AveragePurchasePrice_7')
  const cpi = byYear(readRaw('cbs-83131ENG-cpi'), 'Periods', 'CPI_1')
  const wages = byYear(readRaw('cbs-85663NED-cao-wages'), 'Perioden', 'CaoLonenPerMaandInclBijzBeloningen_2')
  const inc = readRaw('cbs-83932NED-income-nl')
  const median = byYear(inc, 'Perioden', 'MediaanInkomen_5')
  const mean = byYear(inc, 'Perioden', 'GemiddeldInkomen_4')

  const BASE = 1996 // first year with all three indices (the CPI table starts in 1996)
  const years = [...price.keys()].filter((y) => y >= BASE && cpi.has(y) && wages.has(y)).sort()
  const idx = (m, y) => round((m.get(y) / m.get(BASE)) * 100)
  const series = years.map((y) => ({
    year: y,
    price: idx(price, y),
    wages: idx(wages, y),
    cpi: idx(cpi, y),
    realPrice: round((price.get(y) / cpi.get(y) / (price.get(BASE) / cpi.get(BASE))) * 100),
  }))
  const ratio = [...median.keys()].sort().filter((y) => avg.has(y)).map((y) => ({
    year: y,
    avgPrice: avg.get(y),
    medianIncome: median.get(y) * 1000,
    ratio: round(avg.get(y) / (median.get(y) * 1000), 2),
    ratioMeanIncome: round(avg.get(y) / (mean.get(y) * 1000), 2),
  }))
  const last = series.at(-1)
  const lo = ratio.reduce((a, b) => (b.ratio < a.ratio ? b : a))
  // the 2008 nominal peak and the 2013 trough, read from the data rather than assumed
  const peak08 = series.filter((d) => d.year <= 2010).reduce((a, b) => (b.price > a.price ? b : a))
  const trough = series.filter((d) => d.year >= peak08.year && d.year <= 2016).reduce((a, b) => (b.price < a.price ? b : a))
  writeOut('affordability', {
    base: BASE,
    series,
    ratio,
    facts: {
      lastYear: last.year,
      priceX: round(last.price / 100, 2),
      wagesX: round(last.wages / 100, 2),
      cpiX: round(last.cpi / 100, 2),
      realPriceX: round(last.realPrice / 100, 2),
      peak2008: { year: peak08.year, price: peak08.price },
      trough: { year: trough.year, price: trough.price, fall: round((1 - trough.price / peak08.price) * 100) },
      ratioLow: lo,
      ratioLast: ratio.at(-1),
    },
    sources: sources('cbs-85773ENG-house-prices', 'cbs-83131ENG-cpi', 'cbs-85663NED-cao-wages', 'cbs-83932NED-income-nl'),
  })
}

// --- Fig. 2: a century of building -------------------------------------------------------------
{
  const rows = readRaw('cbs-82235NED-stock-flows')
  const series = rows
    .filter((r) => isYear(r.Perioden))
    .map((r) => ({
      year: year(r.Perioden),
      newBuild: r.Nieuwbouw_2,
      demolished: r.Sloop_6,
      net: r.SaldoVoorraad_8,
      stock: r.EindstandVoorraad_9 == null ? null : r.EindstandVoorraad_9 * 1000,
    }))
  const built = series.filter((d) => d.newBuild != null)
  const peak = built.reduce((a, b) => (b.newBuild > a.newBuild ? b : a))
  const over100 = built.filter((d) => d.newBuild >= 100000).map((d) => d.year)
  const since = (y) => built.filter((d) => d.year >= y)
  const mean = (a) => a.reduce((s, d) => s + d.newBuild, 0) / a.length
  const last = built.at(-1)
  writeOut('building', {
    series,
    target: { homes: 100000, from: 2022, source: 'Nationale Woonagenda 2022 to 2030 (Ministry of BZK): 900,000 homes by 2030' },
    facts: {
      peak: { year: peak.year, homes: peak.newBuild },
      over100: { first: over100[0], last: over100.at(-1), years: over100.length },
      last: { year: last.year, homes: last.newBuild, shortOfTarget: 100000 - last.newBuild },
      sinceTarget: since(2022).map((d) => ({ year: d.year, homes: d.newBuild })),
      mean2015: Math.round(mean(since(2015))),
      stockLast: series.at(-1).stock,
    },
    sources: sources('cbs-82235NED-stock-flows'),
  })
}

// --- Fig. 3: years of income to buy the average home, by municipality ---------------------------
{
  const geo = readRaw('geo-cartomap-gemeente-2025')
  const prov = readRaw('geo-cartomap-provincie-2025')
  const codes = new Set(geo.features.map((f) => f.properties.statcode))
  const priceRows = readRaw('cbs-83625NED-price-region')
  const incRows = readRaw('cbs-86380NED-income-region')
  const names = new Map(readRaw('cbs-86380NED-regions').map((r) => [r.Key.trim(), r.Title.replace(/ \((PV|gemeente)\)$/, '')]))

  const priceAt = (y) => new Map(priceRows.filter((r) => year(r.Perioden) === y && r.GemiddeldeVerkoopprijs_1 != null).map((r) => [r.RegioS, r.GemiddeldeVerkoopprijs_1]))
  const incAt = (y) =>
    new Map(incRows.filter((r) => year(r.Perioden) === y && r.MediaanBesteedbaarInkomen_6 != null).map((r) => [r.RegioS, r]))
  // the latest year where both tables cover at least 95% of today's municipalities
  let Y = 2025
  for (; Y > 2015; Y--) {
    const p = priceAt(Y)
    const i = incAt(Y)
    const both = [...codes].filter((c) => p.has(c) && i.has(c)).length
    if (both / codes.size >= 0.95) break
  }
  const p = priceAt(Y)
  const i = incAt(Y)
  const p15 = priceAt(2015)
  const i15 = incAt(2015)
  const ratioOf = (pm, im, c) => (pm.has(c) && im.has(c) ? round(pm.get(c) / (im.get(c).MediaanBesteedbaarInkomen_6 * 1000), 2) : null)
  const munis = [...codes].map((c) => ({
    code: c,
    name: names.get(c) ?? geo.features.find((f) => f.properties.statcode === c).properties.statnaam,
    price: p.get(c) ?? null,
    income: i.has(c) ? i.get(c).MediaanBesteedbaarInkomen_6 * 1000 : null,
    households: i.has(c) ? Math.round(i.get(c).ParticuliereHuishoudens_1 * 1000) : null,
    ratio: ratioOf(p, i, c),
    ratio2015: ratioOf(p15, i15, c),
  }))
  const provinces = prov.features.map((f) => {
    const c = f.properties.statcode
    return { code: c, name: f.properties.statnaam, ratio: ratioOf(p, i, c), ratio2015: ratioOf(p15, i15, c) }
  })
  const nl = { ratio: ratioOf(p, i, 'NL01'), ratio2015: ratioOf(p15, i15, 'NL01') }
  const valid = munis.filter((m) => m.ratio != null).sort((a, b) => b.ratio - a.ratio)
  const q = (f) => valid[Math.floor((1 - f) * (valid.length - 1))].ratio

  // simplified outlines: every other vertex, 4 decimals (about 10 m), as the moves page does
  const r4 = (v) => Math.round(v * 1e4) / 1e4
  // D3 draws on the sphere and reads a ring's winding: outer rings must run clockwise, holes
  // anticlockwise, or a polygon becomes "everything except" itself. The source follows the
  // opposite (RFC 7946) rule, so every ring is set explicitly.
  const area = (ring) => ring.reduce((s, [x1, y1], k) => (k ? s + (ring[k - 1][0] * y1 - x1 * ring[k - 1][1]) : 0), 0)
  const wind = (ring, outer) => ((area(ring) < 0) === outer ? ring : [...ring].reverse())
  const simplify = (g) => ({
    type: g.type,
    coordinates: (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).map((poly) =>
      poly
        .map((ring) => (ring.length > 20 ? ring.filter((_, j) => j % 2 === 0 || j === ring.length - 1) : ring).map(([x, y]) => [r4(x), r4(y)]))
        .filter((ring) => ring.length >= 4 && area(ring) !== 0) // islets that thinning collapsed to a line
        .map((ring, k) => wind(ring, k === 0)),
    ).filter((poly) => poly.length),
  })
  const fc = (src) => ({
    type: 'FeatureCollection',
    features: src.features.map((f) => {
      const s = simplify(f.geometry)
      return { type: 'Feature', id: f.properties.statcode, properties: { name: f.properties.statnaam }, geometry: { type: 'MultiPolygon', coordinates: s.coordinates } }
    }),
  })
  writeOut('geo-nl-2025', { municipalities: fc(geo), provinces: fc(prov) })
  writeOut('map', {
    year: Y,
    municipalities: munis,
    provinces,
    nl,
    facts: {
      top: valid.slice(0, 5).map(({ name, ratio }) => ({ name, ratio })),
      bottom: valid.slice(-5).map(({ name, ratio }) => ({ name, ratio })),
      median: q(0.5),
      above8: valid.filter((m) => m.ratio >= 8).length,
      above10: valid.filter((m) => m.ratio >= 10).length,
      count: valid.length,
      missing: munis.filter((m) => m.ratio == null).map((m) => m.name),
      allRose: munis.filter((m) => m.ratio != null && m.ratio2015 != null).every((m) => m.ratio > m.ratio2015),
      rose: munis.filter((m) => m.ratio != null && m.ratio2015 != null && m.ratio > m.ratio2015).length,
      compared: munis.filter((m) => m.ratio != null && m.ratio2015 != null).length,
    },
    sources: sources('cbs-83625NED-price-region', 'cbs-86380NED-income-region', 'geo-cartomap-gemeente-2025', 'geo-cartomap-provincie-2025'),
  })
}

// --- Fig. 6: who owns the stock (a tree: tenure > landlord > province) --------------------------
{
  const rows = readRaw('cbs-82900NED-stock-owner')
  const names = new Map(readRaw('cbs-82900NED-regions').map((r) => [r.Key.trim(), r.Title.replace(/ \(PV\)$/, '')]))
  const years = [...new Set(rows.map((r) => year(r.Perioden)))].sort()
  const at = (y, c) => rows.find((r) => year(r.Perioden) === y && r.RegioS === c)
  const tree = (y) => {
    const pv = [...names.keys()].filter((c) => c.startsWith('PV'))
    const leaf = (field) => pv.map((c) => ({ name: names.get(c), code: c, value: at(y, c)[field] }))
    return {
      name: 'Netherlands',
      year: y,
      children: [
        { name: 'Owner-occupied', key: 'owner', children: leaf('Koopwoningen_2') },
        {
          name: 'Rented',
          key: 'rented',
          children: [
            { name: 'Housing association', key: 'social', children: leaf('EigendomWoningcorporatie_4') },
            { name: 'Other landlords', key: 'private', children: leaf('EigendomOverigeVerhuurders_5') },
          ],
        },
        { name: 'Owner unknown', key: 'unknown', children: leaf('EigendomOnbekend_6') },
      ],
    }
  }
  const share = (y) => {
    const n = at(y, 'NL01')
    const t = n.TotaleWoningvoorraad_1
    return {
      year: y,
      total: t,
      owner: round((n.Koopwoningen_2 / t) * 100),
      social: round((n.EigendomWoningcorporatie_4 / t) * 100),
      private: round((n.EigendomOverigeVerhuurders_5 / t) * 100),
      unknown: round((n.EigendomOnbekend_6 / t) * 100),
    }
  }
  const first = years[0]
  const last = years.at(-1)
  writeOut('tenure', {
    tree: tree(last),
    shares: years.map(share),
    facts: { first: share(first), last: share(last) },
    sources: sources('cbs-82900NED-stock-owner'),
  })
}

// --- Fig. 7: the Netherlands in Europe ----------------------------------------------------------
{
  /** Flatten a JSON-stat 2.0 dataset into rows of {dim: code, ..., value}. */
  const jsonstat = (d) => {
    const dims = d.id.map((id) => ({ id, codes: Object.entries(d.dimension[id].category.index).sort((a, b) => a[1] - b[1]).map(([c]) => c) }))
    const out = []
    for (const [k, v] of Object.entries(d.value)) {
      let rest = Number(k)
      const row = { value: v }
      for (let j = dims.length - 1; j >= 0; j--) {
        const n = d.size[j]
        row[dims[j].id] = dims[j].codes[rest % n]
        rest = Math.floor(rest / n)
      }
      out.push(row)
    }
    return { rows: out, labels: d.dimension.geo.category.label }
  }
  const hpi = jsonstat(readRaw('eurostat-prc_hpi_a'))
  const ovb = jsonstat(readRaw('eurostat-ilc_lvho07c'))
  const EU27 = ['AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'EL', 'ES', 'FI', 'FR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT', 'RO', 'SE', 'SI', 'SK']
  const val = (set, geo, time, extra = {}) =>
    set.rows.find((r) => r.geo === geo && r.time === String(time) && Object.entries(extra).every(([k, v]) => r[k] === v))?.value ?? null
  // latest year with an HPI value for most countries, and the same for the overburden rate
  const latest = (set, extra) => {
    const ys = [...new Set(set.rows.map((r) => Number(r.time)))].sort((a, b) => b - a)
    return ys.find((y) => EU27.filter((g) => val(set, g, y, extra) != null).length >= 22)
  }
  const yH = latest(hpi, {})
  const yO = latest(ovb, { tenure: 'RENT_MKT' })
  const countries = [...EU27, 'EU27_2020']
    .map((g) => ({
      geo: g,
      name: g === 'EU27_2020' ? 'EU average' : hpi.labels[g] ?? ovb.labels[g] ?? g,
      hpiGrowth: val(hpi, g, yH) == null ? null : round(val(hpi, g, yH) - 100),
      overburdenMarketRent: val(ovb, g, yO, { tenure: 'RENT_MKT' }),
      overburdenAll: val(ovb, g, yO, { tenure: 'TOTAL' }),
      overburdenOwners: val(ovb, g, yO, { tenure: 'OWN_L' }),
    }))
    .filter((c) => c.hpiGrowth != null || c.overburdenMarketRent != null)
  // the Netherlands' own path, year by year, for the connected scatter
  const ys = [...new Set(ovb.rows.map((r) => Number(r.time)))].filter((y) => y >= 2015).sort()
  const nlPath = ys
    .map((y) => ({ year: y, hpiGrowth: val(hpi, 'NL', y) == null ? null : round(val(hpi, 'NL', y) - 100), overburdenMarketRent: val(ovb, 'NL', y, { tenure: 'RENT_MKT' }) }))
    .filter((d) => d.hpiGrowth != null && d.overburdenMarketRent != null)
  const ranked = countries.filter((c) => c.geo !== 'EU27_2020' && c.hpiGrowth != null).sort((a, b) => b.hpiGrowth - a.hpiGrowth)
  writeOut('europe', {
    hpiYear: yH,
    overburdenYear: yO,
    countries,
    nlPath,
    facts: {
      nlRankHpi: ranked.findIndex((c) => c.geo === 'NL') + 1,
      ranked: ranked.length,
      nl: countries.find((c) => c.geo === 'NL'),
      eu: countries.find((c) => c.geo === 'EU27_2020'),
    },
    sources: sources('eurostat-prc_hpi_a', 'eurostat-ilc_lvho07c'),
  })
}
