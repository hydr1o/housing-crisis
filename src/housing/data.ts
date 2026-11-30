/**
 * MOCK DATA — every figure in this file is invented to test the layout. The shapes are meant
 * to be plausible, not accurate. Replace with real sources (CBS, Kadaster, BZK) before use.
 */

/** Linear interpolation through [year, value] keyframes. */
function series(keys: [number, number][], years: number[], wiggle = 0) {
  return years.map((year) => {
    const i = keys.findIndex(([y]) => y >= year)
    const [y1, v1] = keys[Math.max(0, i)]
    const [y0, v0] = keys[Math.max(0, i - 1)]
    const t = y1 === y0 ? 0 : (year - y0) / (y1 - y0)
    const v = v0 + (v1 - v0) * t
    return v + Math.sin(year * 2.3) * wiggle
  })
}

export const YEARS = Array.from({ length: 31 }, (_, i) => 1995 + i)

const price = series(
  [[1995, 100], [2000, 172], [2004, 202], [2008, 252], [2010, 238], [2013, 196], [2015, 210], [2017, 248], [2019, 298], [2021, 372], [2022, 432], [2023, 401], [2024, 426], [2025, 462]],
  YEARS,
  3,
)
const income = series(
  [[1995, 100], [2000, 118], [2005, 131], [2008, 141], [2010, 143], [2013, 140], [2015, 145], [2018, 152], [2020, 158], [2022, 164], [2023, 170], [2025, 177]],
  YEARS,
  0.6,
)

/** Indexed, 1995 = 100. */
export const affordability = YEARS.map((year, i) => ({ year, price: price[i], income: income[i] }))

/** New homes completed per year, thousands. */
export const completions = [
  [2010, 56], [2011, 57], [2012, 49], [2013, 49], [2014, 45], [2015, 48], [2016, 54], [2017, 63],
  [2018, 66], [2019, 71], [2020, 69], [2021, 69], [2022, 74], [2023, 73], [2024, 82], [2025, 78],
].map(([year, homes]) => ({ year, homes }))

export const TARGET = 100 // thousand a year, from 2022
export const TARGET_FROM = 2022
export const SHORTAGE = 401_000

export type Group = 'randstad' | 'periphery' | 'other'

export interface City {
  id: string
  name: string
  lon: number
  lat: number
  /** residents, thousands */
  pop: number
  /** years of median household income to buy the average home */
  r2010: number
  r2025: number
  group: Group
  /** label side on the map */
  side: 'l' | 'r' | 't'
  /** labelled on the map without being highlighted */
  major?: boolean
  /** in a crowded region: its label shows only when the city itself is named, not its group */
  minor?: boolean
}

export const cities: City[] = [
  { id: 'amsterdam', name: 'Amsterdam', lon: 4.9, lat: 52.37, pop: 930, r2010: 7.1, r2025: 11.8, group: 'randstad', side: 't', major: true },
  { id: 'rotterdam', name: 'Rotterdam', lon: 4.48, lat: 51.92, pop: 670, r2010: 5.0, r2025: 8.3, group: 'randstad', side: 'l', major: true },
  { id: 'the-hague', name: 'The Hague', lon: 4.3, lat: 52.08, pop: 570, r2010: 5.6, r2025: 8.7, group: 'randstad', side: 'l', major: true },
  { id: 'utrecht', name: 'Utrecht', lon: 5.12, lat: 52.09, pop: 380, r2010: 6.2, r2025: 9.9, group: 'randstad', side: 'r', major: true },
  { id: 'eindhoven', name: 'Eindhoven', lon: 5.47, lat: 51.44, pop: 245, r2010: 5.3, r2025: 8.1, group: 'other', side: 'r', major: true },
  { id: 'groningen', name: 'Groningen', lon: 6.57, lat: 53.22, pop: 240, r2010: 4.6, r2025: 7.4, group: 'periphery', side: 'r', major: true },
  { id: 'tilburg', name: 'Tilburg', lon: 5.09, lat: 51.56, pop: 230, r2010: 4.8, r2025: 7.2, group: 'other', side: 'l' },
  { id: 'almere', name: 'Almere', lon: 5.21, lat: 52.37, pop: 225, r2010: 4.6, r2025: 8.9, group: 'randstad', side: 'r' },
  { id: 'breda', name: 'Breda', lon: 4.78, lat: 51.59, pop: 190, r2010: 5.2, r2025: 7.5, group: 'other', side: 'l' },
  { id: 'nijmegen', name: 'Nijmegen', lon: 5.86, lat: 51.84, pop: 185, r2010: 5.1, r2025: 7.6, group: 'other', side: 'r' },
  { id: 'enschede', name: 'Enschede', lon: 6.89, lat: 52.22, pop: 160, r2010: 4.2, r2025: 5.6, group: 'periphery', side: 'l' },
  { id: 'haarlem', name: 'Haarlem', lon: 4.64, lat: 52.38, pop: 165, r2010: 6.6, r2025: 10.4, group: 'randstad', side: 'l' },
  { id: 'arnhem', name: 'Arnhem', lon: 5.91, lat: 51.98, pop: 165, r2010: 4.7, r2025: 6.9, group: 'other', side: 'r' },
  { id: 'amersfoort', name: 'Amersfoort', lon: 5.39, lat: 52.16, pop: 160, r2010: 5.8, r2025: 8.8, group: 'randstad', side: 'r', minor: true },
  { id: 'zwolle', name: 'Zwolle', lon: 6.08, lat: 52.52, pop: 132, r2010: 4.9, r2025: 7.0, group: 'other', side: 'r' },
  { id: 'leiden', name: 'Leiden', lon: 4.49, lat: 52.16, pop: 127, r2010: 6.0, r2025: 9.2, group: 'randstad', side: 'l', minor: true },
  { id: 'maastricht', name: 'Maastricht', lon: 5.69, lat: 50.85, pop: 122, r2010: 5.0, r2025: 6.6, group: 'periphery', side: 'l' },
  { id: 'leeuwarden', name: 'Leeuwarden', lon: 5.8, lat: 53.2, pop: 125, r2010: 4.1, r2025: 5.5, group: 'periphery', side: 'l' },
  { id: 'heerlen', name: 'Heerlen', lon: 5.98, lat: 50.89, pop: 87, r2010: 3.8, r2025: 4.6, group: 'periphery', side: 'r' },
  { id: 'delft', name: 'Delft', lon: 4.36, lat: 52.01, pop: 105, r2010: 5.9, r2025: 9.0, group: 'randstad', side: 'r', minor: true },
]

/** Cities shown in the before/after chart. */
export const ladder = ['amsterdam', 'haarlem', 'utrecht', 'leiden', 'almere', 'the-hague', 'amersfoort', 'rotterdam', 'eindhoven', 'groningen', 'enschede', 'heerlen']

/** Bins for the map's colour: years of income in 2025. */
export const RATIO_BINS = [6, 7.5, 9, 10.5]
export const RATIO_LABELS = ['<6', '6', '7.5', '9', '10.5+']

/** Share of homes by tenure, %. */
export const tenure = [
  { year: 1995, owner: 48, social: 38, private: 14 },
  { year: 2005, owner: 55, social: 34, private: 11 },
  { year: 2015, owner: 56, social: 30, private: 14 },
  { year: 2025, owner: 57, social: 26, private: 17 },
]

// --- provinces (mock) -----------------------------------------------------------------------

export interface Province {
  id: string
  name: string
  /** years of median household income to buy the average home, 2025 */
  ratio: number
  /** keys the text can point at (besides the id) */
  keys: string
}

export const provinces: Province[] = [
  { id: 'NL-NH', name: 'Noord-Holland', ratio: 11.2, keys: 'randstad amsterdam haarlem all' },
  { id: 'NL-UT', name: 'Utrecht', ratio: 9.9, keys: 'randstad utrecht amersfoort all' },
  { id: 'NL-ZH', name: 'Zuid-Holland', ratio: 8.9, keys: 'randstad rotterdam the-hague leiden delft all' },
  { id: 'NL-FL', name: 'Flevoland', ratio: 8.6, keys: 'almere all' },
  { id: 'NL-NB', name: 'Noord-Brabant', ratio: 7.6, keys: 'eindhoven tilburg breda all' },
  { id: 'NL-GE', name: 'Gelderland', ratio: 7.2, keys: 'nijmegen arnhem all' },
  { id: 'NL-OV', name: 'Overijssel', ratio: 6.4, keys: 'enschede zwolle all' },
  { id: 'NL-GR', name: 'Groningen', ratio: 6.3, keys: 'groningen periphery all' },
  { id: 'NL-ZE', name: 'Zeeland', ratio: 6.0, keys: 'periphery all' },
  { id: 'NL-DR', name: 'Drenthe', ratio: 5.9, keys: 'periphery all' },
  { id: 'NL-FR', name: 'Fryslân', ratio: 5.7, keys: 'leeuwarden periphery all' },
  { id: 'NL-LI', name: 'Limburg', ratio: 5.5, keys: 'heerlen maastricht periphery all' },
]

/** New homes per year by province, 2010–2025, thousands. Deterministic mock: shares of the national total. */
const SHARE: Record<string, number> = {
  'NL-ZH': 0.2, 'NL-NH': 0.18, 'NL-NB': 0.15, 'NL-GE': 0.12, 'NL-UT': 0.09, 'NL-OV': 0.06,
  'NL-FL': 0.05, 'NL-LI': 0.04, 'NL-GR': 0.035, 'NL-FR': 0.035, 'NL-DR': 0.025, 'NL-ZE': 0.025,
}
export const provinceCompletions = provinces.map((p, k) => ({
  id: p.id,
  name: p.name,
  values: completions.map((d, i) => ({
    year: d.year,
    homes: d.homes * SHARE[p.id] * (1 + 0.18 * Math.sin(i * 0.9 + k * 1.7) + (p.id === 'NL-FL' ? i * 0.02 : 0)),
  })),
}))

/** Share of homes by tenure, % — yearly, 1970–2025 (mock). */
export const tenureSeries = Array.from({ length: 56 }, (_, i) => {
  const year = 1970 + i
  const t = i / 55
  const social = 36 + 6 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.9) - 16 * Math.max(0, t - 0.45) ** 1.1 * 1.9 + Math.sin(i * 1.3) * 0.4
  const priv = 29 - 20 * Math.min(1, t * 1.35) + 9 * Math.max(0, t - 0.75) ** 1.0 * 2.6 + Math.sin(i * 0.7) * 0.3
  const owner = 100 - social - priv
  return { year, owner, social, private: priv }
})
