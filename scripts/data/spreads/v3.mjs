// Visual 3, nitrogen: the rulings that stopped building, the scale of the deposition rules, and who
// counts how many homes are blocked.
import { manualFigure, readManual, sources } from '../lib.mjs'

const all = (name) => Object.fromEntries(Object.keys(readManual(name).figures).map((k) => [k, manualFigure(name, k)]))

export function buildV3() {
  const timeline = readManual('nitrogen-timeline').events
  return {
    timeline,
    ruler: { threshold: manualFigure('aerius-2026', 'threshold'), planned: manualFigure('aerius-2026', 'planned'), average: manualFigure('aerius-2026', 'average') },
    eib: all('eib-2025'),
    counting: { bouwend: manualFigure('bouwend-nederland-2025', 'blocked'), eib: manualFigure('eib-2025', 'impactMax') },
    ipo: all('ipo-2025'),
    marks: timeline.filter((e) => e.court === 'Raad van State').map((e) => ({ date: e.date, label: e.short ?? e.label })),
    sources: sources('manual-nitrogen-timeline', 'manual-aerius-2026', 'manual-eib-2025', 'manual-bouwend-nederland-2025', 'manual-ipo-2025'),
  }
}
