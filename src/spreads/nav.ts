/**
 * Moving through the spreads: a contents list built from the spreads themselves, and Page and arrow
 * keys that jump to the next spread once the current one has been read to its edge. Under 900px the
 * spreads are a plain column and the keys scroll as the browser always does.
 */

const NEXT = new Set(['PageDown', 'ArrowDown'])
const PREV = new Set(['PageUp', 'ArrowUp'])

export function setupNav() {
  buildContents()
  const wide = matchMedia('(min-width: 900px)')
  const still = matchMedia('(prefers-reduced-motion: reduce)')

  addEventListener('keydown', (e) => {
    if (!wide.matches || (!NEXT.has(e.key) && !PREV.has(e.key))) return
    if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
    const t = e.target as Element | null
    if (t?.closest('[role=tablist], input, textarea, select, [contenteditable]')) return

    const spreads = [...document.querySelectorAll<HTMLElement>('section.sp')]
    const mid = innerHeight / 2
    const i = spreads.findIndex((s) => {
      const r = s.getBoundingClientRect()
      return r.top <= mid && r.bottom >= mid
    })
    if (i < 0) return
    const r = spreads[i].getBoundingClientRect()
    // a spread taller than the screen scrolls as usual until its edge is reached
    const target = NEXT.has(e.key) ? (r.bottom <= innerHeight + 4 ? spreads[i + 1] : null) : r.top >= -4 ? spreads[i - 1] : null
    if (!target) return
    e.preventDefault()
    target.scrollIntoView({ behavior: still.matches ? 'auto' : 'smooth', block: 'start' })
  })
}

function buildContents() {
  const toc = document.querySelector<HTMLElement>('nav.toc')
  if (!toc) return
  const chapters = new Map<string, HTMLElement[]>()
  for (const s of document.querySelectorAll<HTMLElement>('section.sp[data-title]:not([data-part-of])')) {
    const li = document.createElement('li')
    const a = document.createElement('a')
    a.href = `#${s.id}`
    const no = document.createElement('span')
    no.className = 'toc-no'
    no.textContent = s.id.replace(/^v/, '')
    a.append(no, s.dataset.title!)
    li.append(a)
    const ch = s.dataset.chapter ?? ''
    ;(chapters.get(ch) ?? chapters.set(ch, []).get(ch)!).push(li)
  }
  toc.replaceChildren(
    ...[...chapters].map(([name, items]) => {
      const group = document.createElement('div')
      group.className = 'toc-chapter'
      const h = document.createElement('h2')
      h.textContent = name
      const ol = document.createElement('ol')
      ol.append(...items)
      group.append(h, ol)
      return group
    }),
  )
}
