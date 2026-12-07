// Paste into the browser console on the spreads page (or run through a browser tool): lists pairs of
// chart labels whose boxes overlap, per chart. Part of the spread check, next to the clip check.
;(() => {
  const SKIP = new Set(['chart-v8-text']) // the story's force-laid text network, unchanged here
  const out = []
  for (const c of document.querySelectorAll('.sp .chart')) {
    if (SKIP.has(c.id)) continue
    const boxes = [...c.querySelectorAll('svg text')]
      .filter((t) => t.textContent.trim() && getComputedStyle(t).visibility !== 'hidden' && Number(getComputedStyle(t).opacity) > 0)
      .map((t) => ({ t: t.textContent.trim().slice(0, 28), r: t.getBoundingClientRect() }))
      .filter((b) => b.r.width > 0)
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i].r
        const b = boxes[j].r
        const w = Math.min(a.right, b.right) - Math.max(a.left, b.left)
        const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
        if (w > 2 && h > 3) out.push([c.id, boxes[i].t, boxes[j].t, Math.round(w), Math.round(h)])
      }
  }
  return out
})()
