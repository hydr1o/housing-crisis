/**
 * Visual 7, rent: the figures, as published. Generated from the project's checked downloads
 * (public/data/v8.json and data/raw, built by scripts/data/spreads/v8.mjs).
 *
 * - Rent increase each July, 1960–2026: CBS 70675ENG, 'Rent increase; dwellings, 1959–2026'.
 * - Inflation, 1997–2025: CBS 83131ENG, consumer prices, all items, year on year.
 * - Rent increase by kind of rent, 2015–2026: CBS 83163ENG, including harmonisation (a new
 *   tenant's rent reset). Mid-tier rent (from July 2024) has no published series yet.
 * - Housing costs as a share of income, 2024: CBS 85949NED, the median 'woonquote': total
 *   housing costs (net rent or mortgage costs, plus energy, water and local taxes, after rent
 *   allowance) over spending income. 'Private renters' are tenants of anyone but a housing
 *   association; the poorest fifth is by household income.
 * - Homes let by landlords other than housing associations, 1 January 2012–2025: CBS 82900NED.
 * - Reactions per free-sector listing: Pararius Huurmonitor, quarterly (research/reactions-per-listing.md).
 * - The Affordable Rent Act, 1 July 2024: Rijksoverheid / Volkshuisvesting Nederland.
 */

/** Average rent increase each July, %. */
export const RISE: [number, number][] = [[1960,11],[1961,2.9],[1962,2.3],[1963,6],[1964,4.8],[1965,4.7],[1966,7.7],[1967,4.3],[1968,7.5],[1969,7],[1970,5],[1971,8.7],[1972,8],[1973,8.8],[1974,6.9],[1975,6.2],[1976,10.7],[1977,7.7],[1978,7.5],[1979,5.8],[1980,7.2],[1981,7.8],[1982,8.4],[1983,6.8],[1984,3.6],[1985,3.4],[1986,2.6],[1987,3],[1988,3.6],[1989,3.2],[1990,3.3],[1991,5.9],[1992,5.6],[1993,5.4],[1994,5.1],[1995,4.5],[1996,4.1],[1997,3.8],[1998,3.4],[1999,3],[2000,2.6],[2001,2.7],[2002,2.9],[2003,3.2],[2004,3.1],[2005,2],[2006,2.7],[2007,1.4],[2008,1.9],[2009,2.8],[2010,1.6],[2011,1.8],[2012,2.8],[2013,4.7],[2014,4.4],[2015,2.4],[2016,1.9],[2017,1.6],[2018,2.3],[2019,2.5],[2020,2.9],[2021,0.8],[2022,3],[2023,2],[2024,5.4],[2025,4.9],[2026,4.4]]
/** Inflation, % year on year. */
export const INFLATION: [number, number][] = [[1997,2.1],[1998,2.0],[1999,2.1],[2000,2.4],[2001,4.1],[2002,3.3],[2003,2.1],[2004,1.3],[2005,1.7],[2006,1.1],[2007,1.6],[2008,2.5],[2009,1.2],[2010,1.3],[2011,2.3],[2012,2.5],[2013,2.5],[2014,1.0],[2015,0.6],[2016,0.3],[2017,1.4],[2018,1.7],[2019,2.6],[2020,1.3],[2021,2.7],[2022,10.0],[2023,3.8],[2024,3.3],[2025,3.3]]
/** The rent index (1959 = 100) in 2026. */
export const INDEX_2026 = 1884.61
/** Rents (the level each July, CBS 70675) and consumer prices (the yearly average, CBS 83131), 1996 = 100. */
export const INDEX_1996: [number, number, number][] = [[1996,100.0,100.0],[1997,103.8,102.1],[1998,107.3,104.1],[1999,110.5,106.4],[2000,113.4,108.9],[2001,116.5,113.4],[2002,119.9,117.1],[2003,123.7,119.6],[2004,127.5,121.1],[2005,130.1,123.1],[2006,133.6,124.5],[2007,135.5,126.5],[2008,138.0,129.6],[2009,141.9,131.2],[2010,144.2,132.9],[2011,146.8,136.0],[2012,150.9,139.3],[2013,158.0,142.8],[2014,164.9,144.2],[2015,168.9,145.1],[2016,172.1,145.5],[2017,174.8,147.5],[2018,178.9,150.0],[2019,183.3,154.0],[2020,188.7,155.9],[2021,190.2,160.1],[2022,195.9,176.1],[2023,199.8,182.9],[2024,210.6,189.0],[2025,220.9,195.2]]
/** Since 1996, to 2025: rents and prices, % up. */
export const SINCE_1996 = { rent: 120.9, prices: 95.2 }
/** Rent increase each July by kind of rent, %. */
export const BY_KIND = {
  years: [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026],
  rows: [
    { key: 'social', label: 'Associations', values: [2.6, 1.6, 1.1, 1.7, 2, 2.7, 0.3, 2.6, 0.1, 5.6, 5.1, 4.4] },
    { key: 'otherRegulated', label: 'Others, regulated', values: [2.6, 2.3, 2.5, 3.3, 3.3, 3.4, 0.3, 2.8, 3.7, 5.7, 4.7, 4.1] },
    { key: 'free', label: 'Free sector', values: [1.8, 2.2, 2.3, 3.1, 3.3, 3, 2.2, 3.8, 4.5, 5, 4.4, 4.5] },
  ],
}
/** Median share of income spent on housing, %, 2024. */
export const BURDEN = [
  { key: 'poor', label: 'Poorest fifth of private renters', share: 43.3 },
  { key: 'private', label: 'Private renters', share: 30 },
  { key: 'association', label: 'Housing association tenants', share: 24.6 },
  { key: 'all', label: 'All households', share: 20.2 },
  { key: 'owners', label: 'Owners', share: 16.3 },
]
/** Homes let by landlords other than housing associations, on 1 January. */
export const PRIVATE_LET: [number, number][] = [[2012,852097],[2013,893811],[2014,941767],[2015,939733],[2016,975188],[2017,1010226],[2018,1007582],[2019,999608],[2020,1058836],[2021,1100042],[2022,1128683],[2023,1166607],[2024,1186831],[2025,1180686]]
/** Average reactions per free-sector listing on Pararius. */
export const REACTIONS: [string, number][] = [['Q1 2021', 8], ['Q1 2023', 33], ['Q1 2025', 46], ['Q1 2026', 25], ['Q3 2026', 23]]

/** The rent index, 1959 = 100: each July's level, chained from the yearly increases (CBS 70675). */
export const RENT_INDEX: [number, number][] = [[1959,100],[1960,111],[1961,114.2],[1962,116.8],[1963,123.9],[1964,129.8],[1965,135.9],[1966,146.4],[1967,152.7],[1968,164.1],[1969,175.6],[1970,184.4],[1971,200.4],[1972,216.4],[1973,235.5],[1974,251.8],[1975,267.4],[1976,296.0],[1977,318.8],[1978,342.7],[1979,362.5],[1980,388.6],[1981,418.9],[1982,454.1],[1983,485.0],[1984,502.5],[1985,519.6],[1986,533.1],[1987,549.1],[1988,568.8],[1989,587.0],[1990,606.4],[1991,642.2],[1992,678.2],[1993,714.8],[1994,751.2],[1995,785.0],[1996,817.2],[1997,848.3],[1998,877.1],[1999,903.4],[2000,926.9],[2001,952.0],[2002,979.5],[2003,1010.9],[2004,1042.2],[2005,1063.1],[2006,1091.8],[2007,1107.1],[2008,1128.1],[2009,1159.7],[2010,1178.2],[2011,1199.5],[2012,1233.0],[2013,1291.0],[2014,1347.8],[2015,1380.1],[2016,1406.4],[2017,1428.9],[2018,1461.7],[2019,1498.3],[2020,1541.7],[2021,1554.1],[2022,1600.7],[2023,1632.7],[2024,1720.9],[2025,1805.2],[2026,1884.6]]

/**
 * Homes by owner on 1 January 2026, CBS 86286NED (8,344,955 homes). Private landlords: individuals
 * (natuurlijke personen), companies (BV's and NV's) and other organisations (funds, foundations and
 * other legal entities). 9,275 rented homes have no known owner and are left out of the shares.
 */
export const OWNERS_2026 = {
  total: 8_344_955,
  owners: 4_828_740,
  associations: 2_346_545,
  individuals: 492_140,
  companies: 404_740,
  organisations: 263_510,
}
/** The same on 1 January 2012, CBS 82900NED (an older table, derived differently: indicative). */
export const OWNERS_2012 = { total: 7_386_743, owners: 4_182_889, associations: 2_269_883, landlords: 852_097 }

/** Homes let by landlords other than housing associations, 1 January (82900NED to 2025; 86286NED for 2026). */
export const PRIVATE_STOCK: [number, number][] = [[2019,999_608],[2020,1_058_836],[2021,1_100_042],[2022,1_128_683],[2023,1_166_607],[2024,1_186_831],[2025,1_180_686],[2026,1_160_390]]

/**
 * Net moves of homes between kinds of owner over 2024 and 2025 together, CBS with Kadaster
 * ("Weer minder particuliere verhuur in 2025", 3 November 2026).
 */
export const FLOWS_2024_25 = {
  individualsToOwners: 57_075,
  organisationsToOwners: 26_880,
  individualsToOrganisations: 11_675,
}

/** Homes bought and sold by investors per quarter, Kadaster (Investeerders 4e kwartaal 2025, figure 1). */
export const INVESTORS: { q: string; bought: number; sold: number }[] = [
  { q: 'Q1 2019', bought: 11548, sold: 11252 },
  { q: 'Q2 2019', bought: 11836, sold: 12956 },
  { q: 'Q3 2019', bought: 11368, sold: 12388 },
  { q: 'Q4 2019', bought: 15521, sold: 15811 },
  { q: 'Q1 2020', bought: 11528, sold: 11455 },
  { q: 'Q2 2020', bought: 11637, sold: 13010 },
  { q: 'Q3 2020', bought: 11247, sold: 11705 },
  { q: 'Q4 2020', bought: 36090, sold: 31761 },
  { q: 'Q1 2021', bought: 4693, sold: 8677 },
  { q: 'Q2 2021', bought: 6081, sold: 7887 },
  { q: 'Q3 2021', bought: 7747, sold: 9033 },
  { q: 'Q4 2021', bought: 10689, sold: 11990 },
  { q: 'Q1 2022', bought: 7252, sold: 7189 },
  { q: 'Q2 2022', bought: 8693, sold: 8848 },
  { q: 'Q3 2022', bought: 6560, sold: 7291 },
  { q: 'Q4 2022', bought: 13180, sold: 14752 },
  { q: 'Q1 2023', bought: 2596, sold: 4623 },
  { q: 'Q2 2023', bought: 4279, sold: 6582 },
  { q: 'Q3 2023', bought: 3598, sold: 6965 },
  { q: 'Q4 2023', bought: 6923, sold: 11540 },
  { q: 'Q1 2024', bought: 4612, sold: 9011 },
  { q: 'Q2 2024', bought: 5055, sold: 11125 },
  { q: 'Q3 2024', bought: 4164, sold: 11198 },
  { q: 'Q4 2024', bought: 9264, sold: 19693 },
  { q: 'Q1 2025', bought: 5408, sold: 12891 },
  { q: 'Q2 2025', bought: 7269, sold: 16164 },
  { q: 'Q3 2025', bought: 5562, sold: 15567 },
  { q: 'Q4 2025', bought: 8896, sold: 20739 },
]

/** The government's maximum yearly rise for social (regulated) rents, % (Rijksoverheid). 2021: frozen. */
export const SOCIAL_MAX: [number, number][] = [[2021,0],[2022,2.3],[2023,3.1],[2024,5.8],[2025,5.0],[2026,4.1]]

/** 2026: the rules for each kind of rent (Rijksoverheid, 15 December 2025; Volkshuisvesting Nederland). */
export const RULES_2026 = {
  socialPoints: 143,
  midPoints: 186,
  socialCap: 932.93,
  midCap: 1228.07,
  /** the liberalisation limit before 1 July 2024 (the 143-point amount in 2024) */
  limit2024: 879.66,
  rise: { social: 4.1, mid: 6.1, free: 4.4 },
}
/** Average rent of housing associations' social homes, end of 2025 (Aedes): 63% of the points maximum. */
export const ASSOCIATION_RENT = 643
/** 2023: rents of about 600,000 low-income association households cut to this, per month (Wet huurverlaging). */
export const CUT_2023 = 575.03

/** Consumer prices, yearly average, 1900 = 100 (CBS 71905ned), from 1959: to take inflation out of rents. */
export const CPI_1900: [number, number][] = [[1959,404.1],[1960,414.4],[1961,421.3],[1962,429.4],[1963,445.8],[1964,470.3],[1965,494.9],[1966,523.5],[1967,539.9],[1968,559.8],[1969,601.5],[1970,628.1],[1971,675.5],[1972,728.3],[1973,786.5],[1974,862.3],[1975,950.2],[1976,1033.9],[1977,1103.1],[1978,1147.8],[1979,1196.4],[1980,1274.5],[1981,1360.2],[1982,1441.2],[1983,1482.0],[1984,1530.5],[1985,1564.9],[1986,1567.5],[1987,1559.8],[1988,1570.8],[1989,1588.1],[1990,1627.3],[1991,1690.1],[1992,1752.8],[1993,1788.9],[1994,1838.2],[1995,1871.0],[1996,1910.4],[1997,1951.6],[1998,1989.1],[1999,2032.2],[2000,2082.9],[2001,2178.5],[2002,2251.6],[2003,2299.7],[2004,2326.9],[2005,2366.7],[2006,2393.9],[2007,2432.4],[2008,2493.0],[2009,2522.7],[2010,2554.8],[2011,2614.6],[2012,2678.8],[2013,2746.0],[2014,2772.8],[2015,2790.8],[2016,2799.7],[2017,2838.2],[2018,2886.8],[2019,2962.7],[2020,3000.4],[2021,3080.8],[2022,3388.9],[2023,3518.9],[2024,3636.7],[2025,3755.3]]
