/**
 * Visual 7's figures, social housing. Typed in from the sources, which are named on the pages.
 *
 * - Platform WoningNet Regio Amsterdam, Jaarrapportage woonruimteverdeling 2024 (WoningNet and
 *   Woonmatch; excludes WOV and De Vooruitgang): homes let, active home seekers, and the wait of
 *   those who found a home ("wachttijd": time registered, plus any extra years granted for a long
 *   tenancy; urgent cases excluded), by municipality and by age.
 * - AFWC (Amsterdamse Federatie van Woningcorporaties), Jaarbericht 2026: Amsterdam in 2025.
 * - CBS 82900NED, homes by ownership on 1 January (corporations, other landlords, owner-occupied).
 * - CBS, "Meer nieuwbouw van woningcorporaties in 2025" (24 March 2026): new homes by corporations.
 * - Nationale prestatieafspraken (cabinet, Aedes, VNG), recalibrated December 2024: 30,000 new
 *   social rental homes a year from 2029.
 * - OECD Affordable Housing Database, PH4.2 social rental housing stock, 2022 or latest year (the
 *   Netherlands counted by rent level, private homes let below market rent included); the
 *   country values as reported by Euronews, 5 December 2026.
 */

/** The Amsterdam region in 2024, and 2023 where given. */
export const REGION = {
  seekers: 170_489,
  seekers2023: 144_157,
  lettings: 12_851,
  lettings2023: 11_764,
  wait: 10.7,
  wait2023: 12.1,
  /** time from first reply to a home */
  search: 5.3,
  /** share of active seekers who found a home */
  success: 4.4,
  success2023: 4.8,
}

/** Amsterdam itself in 2025 (AFWC): homes let through the city's system, active seekers, the wait. */
export const AMSTERDAM_2025 = { lettings: 9_014, seekers: 185_000, wait: 9.9 }

export interface AgeGroup {
  key: string
  label: string
  /** a short label for axes */
  short: string
  wait2023: number
  wait2024: number
  search2023: number
  search2024: number
  /** active home seekers in the group, 2024 */
  seekers: number
}

/** The wait and the search of those who found a home in the Amsterdam region, by age. */
export const AGES: AgeGroup[] = [
  { key: 'u23', label: 'Under 23', short: '<23', wait2023: 3.2, wait2024: 3.2, search2023: 1.9, search2024: 2.2, seekers: 28_854 },
  { key: '23', label: '23 to 28', short: '23–28', wait2023: 6.7, wait2024: 6.1, search2023: 3.6, search2024: 3.6, seekers: 39_006 },
  { key: '28', label: '28 to 35', short: '28–35', wait2023: 11.8, wait2024: 10.8, search2023: 6.6, search2024: 6.1, seekers: 33_792 },
  { key: '35', label: '35 to 45', short: '35–45', wait2023: 14.1, wait2024: 12.0, search2023: 10.1, search2024: 8.9, seekers: 27_688 },
  { key: '45', label: '45 to 55', short: '45–55', wait2023: 16.4, wait2024: 14.2, search2023: 9.3, search2024: 8.6, seekers: 17_581 },
  { key: '55', label: '55 to 65', short: '55–65', wait2023: 13.7, wait2024: 12.7, search2023: 6.6, search2024: 6.1, seekers: 13_713 },
  { key: '65', label: '65 and over', short: '65+', wait2023: 17.7, wait2024: 17.0, search2023: 3.7, search2024: 4.1, seekers: 9_841 },
]

export interface Municipality {
  name: string
  wait2023: number
  wait2024: number
  lettings2023: number
  lettings2024: number
  /** active seekers who replied to a home there in 2024 (one seeker can count in several places) */
  seekers: number
}

/** The region's fourteen municipalities. Edam-Volendam and Oostzaan without WOV and De Vooruitgang. */
export const MUNICIPALITIES: Municipality[] = [
  { name: 'Aalsmeer', wait2023: 9.2, wait2024: 9.8, lettings2023: 201, lettings2024: 168, seekers: 46_190 },
  { name: 'Amstelveen', wait2023: 13.5, wait2024: 11.0, lettings2023: 530, lettings2024: 586, seekers: 77_163 },
  { name: 'Amsterdam', wait2023: 11.0, wait2024: 9.8, lettings2023: 7_691, lettings2024: 8_473, seekers: 147_522 },
  { name: 'Diemen', wait2023: 15.9, wait2024: 15.0, lettings2023: 111, lettings2024: 108, seekers: 35_803 },
  { name: 'Edam-Volendam', wait2023: 13.4, wait2024: 14.3, lettings2023: 71, lettings2024: 71, seekers: 6_282 },
  { name: 'Haarlemmermeer', wait2023: 14.6, wait2024: 12.8, lettings2023: 695, lettings2024: 762, seekers: 58_757 },
  { name: 'Landsmeer', wait2023: 16.4, wait2024: 9.5, lettings2023: 44, lettings2024: 44, seekers: 19_070 },
  { name: 'Oostzaan', wait2023: 18.1, wait2024: 9.7, lettings2023: 7, lettings2024: 4, seekers: 1_388 },
  { name: 'Ouder-Amstel', wait2023: 14.7, wait2024: 11.3, lettings2023: 86, lettings2024: 99, seekers: 41_449 },
  { name: 'Purmerend', wait2023: 13.8, wait2024: 12.3, lettings2023: 647, lettings2024: 688, seekers: 41_473 },
  { name: 'Uithoorn', wait2023: 11.7, wait2024: 10.9, lettings2023: 224, lettings2024: 189, seekers: 40_545 },
  { name: 'Waterland', wait2023: 20.2, wait2024: 12.7, lettings2023: 68, lettings2024: 97, seekers: 7_630 },
  { name: 'Wormerland', wait2023: 21.1, wait2024: 11.8, lettings2023: 98, lettings2024: 94, seekers: 21_226 },
  { name: 'Zaanstad', wait2023: 13.5, wait2024: 10.6, lettings2023: 1_291, lettings2024: 1_468, seekers: 88_966 },
]

/** Homes on 1 January (CBS 82900NED): all, owned by corporations, other landlords, owner-occupied. */
export const STOCK: [year: number, total: number, corporations: number, otherRent: number, owned: number][] = [
  [2012, 7_386_743, 2_269_883, 852_097, 4_182_889],
  [2013, 7_449_298, 2_277_246, 893_811, 4_216_760],
  [2014, 7_535_315, 2_275_389, 941_767, 4_238_259],
  [2015, 7_587_964, 2_304_505, 939_733, 4_266_966],
  [2016, 7_641_323, 2_281_742, 975_188, 4_300_406],
  [2017, 7_686_178, 2_273_731, 1_010_226, 4_321_868],
  [2018, 7_740_984, 2_268_383, 1_007_582, 4_386_769],
  [2019, 7_814_912, 2_300_031, 999_608, 4_487_894],
  [2020, 7_891_786, 2_298_885, 1_058_836, 4_517_921],
  [2021, 7_966_331, 2_301_737, 1_100_042, 4_549_480],
  [2022, 8_045_580, 2_305_772, 1_128_683, 4_597_518],
  [2023, 8_125_229, 2_312_981, 1_166_607, 4_634_411],
  [2024, 8_204_049, 2_321_421, 1_186_831, 4_686_647],
  [2025, 8_274_478, 2_331_463, 1_180_686, 4_754_054],
]

/** New homes completed by corporations (CBS), thousands; 2025 provisional. */
export const BUILT: [year: number, thousands: number][] = [
  [2021, 15.3],
  [2022, 14.0],
  [2023, 15.3],
  [2024, 19.5],
  [2025, 21.5],
]
/** The agreed pace, a year, from 2029. */
export const BUILD_TARGET = 30_000

/** Social rental homes as a share of all homes, %, 2022 or latest (OECD PH4.2): all 22 European countries. */
export const EUROPE_ALL: [country: string, share: number][] = [
  ['Netherlands', 34.1],
  ['Austria', 23.6],
  ['Denmark', 21.3],
  ['United Kingdom', 16.4],
  ['France', 14.0],
  ['Ireland', 12.7],
  ['Iceland', 11.1],
  ['Finland', 10.9],
  ['Switzerland', 8.0],
  ['Poland', 6.6],
  ['Slovenia', 4.7],
  ['Belgium', 4.2],
  ['Norway', 4.1],
  ['Germany', 2.6],
  ['Hungary', 2.6],
  ['Slovakia', 2.5],
  ['Italy', 2.4],
  ['Latvia', 1.9],
  ['Estonia', 1.1],
  ['Portugal', 1.1],
  ['Spain', 1.1],
  ['Lithuania', 0.8],
]
/** The 15 shown: the largest sectors, the big countries, and the smallest. */
const SHOWN = ['Netherlands', 'Austria', 'Denmark', 'United Kingdom', 'France', 'Ireland', 'Finland', 'Switzerland', 'Poland', 'Belgium', 'Germany', 'Italy', 'Spain', 'Portugal', 'Lithuania']
export const EUROPE = EUROPE_ALL.filter(([c]) => SHOWN.includes(c))
/** The EU average (OECD PH4.2). */
export const EU_AVERAGE = 8
