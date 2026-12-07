const ORD = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 >> 3 ^ 1 && n % 10 < 4 ? n % 10 : 0] ?? 'th'}`

export const FMT: Record<string, (v: number) => string> = {
  '0': (v) => Math.round(v).toLocaleString('en-GB'),
  '1': (v) => v.toFixed(1),
  '2': (v) => v.toFixed(2),
  int: (v) => Math.round(v).toLocaleString('en-GB'),
  abs: (v) => Math.abs(Math.round(v)).toLocaleString('en-GB'),
  pct: (v) => `${Math.round(v * 100)}%`,
  ord: ORD,
}

const show = (v: unknown, fmt: (v: number) => string): string =>
  typeof v === 'number' ? fmt(v) : Array.isArray(v) && v.length === 2 && v.every((x) => typeof x === 'number') ? `${fmt(v[0])} to ${fmt(v[1])}` : String(v)

/**
 * Numbers in the text come from the same files as the charts: `data-fact="file:path.to.value"`.
 * A manual figure arrives as `{ value, status, source, label }`: its value is printed, and one whose
 * source has not been checked yet is marked so the reader can see it.
 */
export function fillFacts(data: Record<string, unknown>) {
  for (const el of document.querySelectorAll<HTMLElement>('[data-fact]')) {
    const [file, path] = el.dataset.fact!.split(':')
    let v: unknown = data[file]
    for (const k of path.split('.')) v = v == null ? undefined : (v as Record<string, unknown>)[k]
    const manual = v != null && typeof v === 'object' && 'value' in v ? (v as { value: unknown; status?: string }) : null
    if (manual) v = manual.value
    if (v == null) {
      el.textContent = '?'
      console.warn('missing fact', el.dataset.fact)
      continue
    }
    el.textContent = show(v, FMT[el.dataset.fmt ?? ''] ?? String)
    const pending = manual?.status === 'pending'
    el.classList.toggle('is-pending', pending)
    if (pending) el.title = 'Source not yet checked'
    else el.removeAttribute('title')
  }
}
