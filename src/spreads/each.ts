// Draws a visual's figures one by one, so a figure whose data failed to load (and throws) leaves
// the others drawn; the failed one keeps its notes and an empty chart.
export function each(draws: Record<string, () => void>) {
  for (const [name, draw] of Object.entries(draws)) {
    try {
      draw()
    } catch (err) {
      console.error(`figure ${name} not drawn:`, err)
    }
  }
}
