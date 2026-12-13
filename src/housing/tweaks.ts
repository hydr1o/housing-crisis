/**
 * Tweaks: named choices between versions of a page, for the editor while the issue is in
 * development. Each choice is read once, when the issue is built; the panel saves a change and
 * reloads, back at the page it was on. In a production build there is no panel, and every tweak
 * is its default.
 */

interface Tweak {
  key: string
  label: string
  options: { value: string; label: string }[]
  value: string
  /** the spread it belongs to, to return to after the reload */
  page: number
}

const DEV = import.meta.env.DEV
const tweaks: Tweak[] = []
const stored = (key: string) => (DEV ? localStorage.getItem(`tweak:${key}`) : null)

/** The chosen value of a tweak; `options[0]` is the default. */
export function tweak<V extends string>(key: string, label: string, options: { value: V; label: string }[], page: number): V {
  const saved = stored(key)
  const value = (options.find((o) => o.value === saved)?.value ?? options[0].value) as V
  if (!tweaks.some((t) => t.key === key)) tweaks.push({ key, label, options, value, page })
  return value
}

/** The page to open at after a tweak's reload, once. */
export function returnPage(): number | null {
  if (!DEV) return null
  const p = sessionStorage.getItem('tweak:return')
  sessionStorage.removeItem('tweak:return')
  return p === null ? null : Number(p)
}

/** The collapsible panel in the corner (development only). */
export function mountTweaks() {
  if (!DEV || !tweaks.length) return
  const css = `
    .tweaks { position: fixed; right: 14px; bottom: 14px; z-index: 50; font: 500 12px/1.35 Archivo, system-ui, sans-serif;
      color: #15181d; background: rgba(255,255,255,0.96); border: 1px solid #d6d7da; border-radius: 8px;
      box-shadow: 0 6px 24px rgba(0,0,0,0.12); min-width: 210px; max-width: 280px; }
    .tweaks summary { cursor: pointer; padding: 8px 12px; font-weight: 700; letter-spacing: 0.04em; list-style: none; user-select: none; }
    .tweaks summary::-webkit-details-marker { display: none; }
    .tweaks summary::after { content: '▸'; float: right; transition: transform 0.15s; }
    .tweaks[open] summary::after { transform: rotate(90deg); }
    .tweaks .body { padding: 2px 12px 12px; display: grid; gap: 10px; }
    .tweaks fieldset { border: 0; padding: 0; margin: 0; }
    .tweaks legend { font-weight: 700; margin-bottom: 4px; color: #4a4f57; }
    .tweaks label { display: flex; gap: 6px; align-items: center; padding: 2px 0; cursor: pointer; }
    .tweaks .go { font-weight: 600; color: #1f4fd1; cursor: pointer; border: 0; background: none; padding: 0; text-align: left; }`
  const style = document.createElement('style')
  style.textContent = css
  document.head.append(style)
  const box = document.createElement('details')
  box.className = 'tweaks'
  box.open = sessionStorage.getItem('tweak:open') === '1'
  box.addEventListener('toggle', () => sessionStorage.setItem('tweak:open', box.open ? '1' : '0'))
  const summary = document.createElement('summary')
  summary.textContent = 'Tweaks'
  const body = document.createElement('div')
  body.className = 'body'
  for (const t of tweaks) {
    const set = document.createElement('fieldset')
    const legend = document.createElement('legend')
    legend.textContent = t.label
    set.append(legend)
    for (const o of t.options) {
      const label = document.createElement('label')
      const input = document.createElement('input')
      input.type = 'radio'
      input.name = `tweak-${t.key}`
      input.value = o.value
      input.checked = o.value === t.value
      input.addEventListener('change', () => {
        localStorage.setItem(`tweak:${t.key}`, o.value)
        sessionStorage.setItem('tweak:return', String(t.page))
        location.reload()
      })
      label.append(input, document.createTextNode(o.label))
      set.append(label)
    }
    body.append(set)
  }
  const pages = [...new Set(tweaks.map((t) => t.page))]
  for (const p of pages) {
    const go = document.createElement('button')
    go.className = 'go'
    go.textContent = `Go to pages ${p}–${p + 1}`
    go.addEventListener('click', () => {
      sessionStorage.setItem('tweak:return', String(p))
      location.reload()
    })
    body.append(go)
  }
  box.append(summary, body)
  document.body.append(box)
}
