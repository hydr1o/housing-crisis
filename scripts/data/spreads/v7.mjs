// Visual 7, social housing: what corporations own, and the queue for a corporation home.
import { manualFigure, readRaw, round, sources } from '../lib.mjs'

export function buildV7() {
  const rows = readRaw('cbs-82900NED-stock-owner').filter((r) => r.RegioS === 'NL01' && r.StatusVanBewoning === 'T001235')
  const at = (yr) => rows.find((r) => r.Perioden === `${yr}JJ00`)
  const years = rows.map((r) => Number(r.Perioden.slice(0, 4))).sort((a, b) => a - b)
  const first = at(years[0])
  const last = at(years.at(-1))
  const wait = manualFigure('allocation-2026', 'amsterdamWait')
  const share = (r) => round((r.EigendomWoningcorporatie_4 / r.TotaleWoningvoorraad_1) * 100)
  return {
    corporations: {
      share2012: share(first),
      shareLast: share(last),
      added: last.TotaleWoningvoorraad_1 - first.TotaleWoningvoorraad_1,
      addedByCorporations: last.EigendomWoningcorporatie_4 - first.EigendomWoningcorporatie_4,
      lastYear: years.at(-1),
    },
    wait,
    waitLatest: { ...wait, value: wait.value.at(-1).value, period: wait.value.at(-1).period },
    socialCap: manualFigure('rent-law-2024', 'socialCap2026'),
    threshold: manualFigure('rent-law-2024', 'midCap2026'),
    responses: manualFigure('allocation-2026', 'utrechtResponses'),
    turnover: manualFigure('allocation-2026', 'turnover'),
    sources: sources('cbs-82900NED-stock-owner', 'manual-allocation-2026', 'manual-rent-law-2024'),
  }
}
