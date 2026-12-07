// Visual 4, the grid: the large-user queue, homes connected and waiting per operator, and the
// nitrogen and grid events on one time axis.
import { manualFigure, readManual, sources } from '../lib.mjs'

const OPERATORS = [
  ['Enexis', 'enexis'],
  ['Stedin', 'stedin'],
]

export function buildV4() {
  const fig = (key) => manualFigure('grid-operators-2026', key)
  const queue = manualFigure('lan-2026', 'offtakeRequests')
  const operators = OPERATORS.map(([name, k]) => ({
    name,
    registered: fig(`${k}Registered`).value,
    connectable: fig(`${k}Connectable`).value,
    waiting: fig(`${k}Waiting`).value,
    label: fig(`${k}Waiting`).label,
    status: fig(`${k}Waiting`).status,
  }))
  // numbers the text page prints keep the status of the figures they come from
  const fact = (value, ...from) => ({ value, status: from.every((f) => f.status === 'verified') ? 'verified' : 'pending', source: from[0].source, label: from[0].label })
  const waiting = OPERATORS.map(([, k]) => fig(`${k}Waiting`))
  return {
    facts: {
      queueLatest: fact(queue.value.at(-1).value, queue),
      queueFirst: fact(queue.value[0].value, queue),
      waitingAtLeast: fact(operators.reduce((s, o) => s + o.waiting, 0), ...waiting),
    },
    queue: queue.value.map((q) => ({ period: q.period, requests: q.value })),
    queueStatus: queue.status,
    // the plan gives a yearly range for 2022 to 2025 and one half-year count, not yearly values
    connections: { yearly: manualFigure('lan-2026', 'smallConnections'), firstHalf2026: manualFigure('lan-2026', 'smallConnectionsH1') },
    operators,
    waitingAtLeast: operators.reduce((s, o) => s + o.waiting, 0),
    registeredAll: fig('registeredAll'),
    ipo: { gridShare: manualFigure('ipo-2025', 'gridShare'), gridAt2027: manualFigure('ipo-2025', 'gridAt2027') },
    tracks: { nitrogen: readManual('nitrogen-timeline').events, grid: readManual('grid-timeline').events },
    sources: sources('manual-lan-2026', 'manual-grid-operators-2026', 'manual-grid-timeline', 'manual-nitrogen-timeline', 'manual-ipo-2025'),
  }
}
