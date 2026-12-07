// Visual 5, the shortage: the Primos figures, two EU proxies (no EU shortage measure exists), and who
// is at risk: the homeless, young adults who cannot leave home, students, the poorest private renters.
import { jsonstat, manualFigure, readRaw, round, sources } from '../lib.mjs'

const rowsOf = (x) => x.rows ?? x
const yearOf = (p) => Number(String(p).slice(0, 4))

function proxy(name, measure) {
  const { rows } = jsonstat(readRaw(name))
  return {
    measure,
    series: ['NL', 'EU27_2020'].map((geo) => ({
      geo,
      points: rows.filter((r) => r.geo === geo && r.value != null).map((r) => ({ year: Number(r.time), value: r.value })).sort((a, b) => a.year - b.year),
    })),
  }
}

export function buildV5() {
  const homeless = rowsOf(readRaw('cbs-85616NED-homeless')).filter((r) => r.Persoonskenmerken === 'T009002').sort((a, b) => yearOf(a.Perioden) - yearOf(b.Perioden))
  const first = homeless.find((r) => yearOf(r.Perioden) === 2022)
  const last = homeless.at(-1)

  const vac = rowsOf(readRaw('cbs-86286NED-vacancy-owner')).filter((r) => r.RegioS === 'NL01')
  const vacancyYear = Math.max(...vac.map((r) => yearOf(r.Perioden)))
  const stock = (status) => vac.find((r) => r.StatusVanBewoning === status && yearOf(r.Perioden) === vacancyYear).TotaleWoningvoorraad_1

  const burden = rowsOf(readRaw('cbs-85949NED-housing-burden')).filter((r) => r.Woningkenmerken === 'T001100' && r.Regiokenmerken === 'NL01' && r.EigenaarHuurder === 'A047048' && r.Huishoudenskenmerken === '1014752')
  const burdenLast = burden.sort((a, b) => yearOf(a.Perioden) - yearOf(b.Perioden)).at(-1)

  return {
    shortage: manualFigure('primos-2026', 'shortage'),
    shortagePct: manualFigure('primos-2026', 'shortagePct'),
    healthyPct: manualFigure('primos-2026', 'healthyPct'),
    searching: manualFigure('primos-2026', 'searching'),
    free: manualFigure('primos-2026', 'free'),
    proxies: [proxy('eurostat-ilc_lvho05a', 'overcrowding'), proxy('eurostat-ilc_lvho07a', 'overburden')],
    homeless: { last: Math.round(last.DaklozeMensen_1 * 1000), year: yearOf(last.Perioden), since2022Pct: round((last.DaklozeMensen_1 / first.DaklozeMensen_1 - 1) * 100) },
    vacancyPct: round((stock('A059383') / stock('T001742')) * 100),
    vacancyYear,
    youngStuck: manualFigure('woon-2024', 'youngStuck'),
    adultsStuck: manualFigure('woon-2024', 'adultsStuck'),
    students: manualFigure('kences-2026', 'studentShortage'),
    poorestPrivateBurden: burdenLast.Woonquote_9,
    burdenYear: yearOf(burdenLast.Perioden),
    sources: sources('eurostat-ilc_lvho05a', 'eurostat-ilc_lvho07a', 'cbs-85616NED-homeless', 'cbs-86286NED-vacancy-owner', 'cbs-85949NED-housing-burden', 'manual-primos-2026', 'manual-woon-2024', 'manual-kences-2026'),
  }
}
