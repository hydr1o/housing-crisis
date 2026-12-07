import { setupGaze, type GazeHost, type GazeTarget } from '../gaze/gaze'

/**
 * Figure notes that open while they are looked at.
 *
 * Every figure has a strip of three tabs (Data, Method, Reading) under it. With eye tracking on,
 * resting the eyes on a figure opens its notes, resting them on a tab switches to that tab, and
 * looking away closes the notes again. A click pins the notes open (click the open tab again to
 * unpin), and the tabs follow the WAI-ARIA tabs pattern for keyboard use, so nothing depends on the
 * camera.
 */

interface Fig {
  id: string
  el: HTMLElement
  notes: HTMLElement
  tabs: HTMLButtonElement[]
  dwell: HTMLElement
  selected: string
  gazed: boolean
  pinned: boolean
}

const TAB_PAD = 22

export function setupTabs() {
  const figs = new Map<string, Fig>()

  for (const el of document.querySelectorAll<HTMLElement>('figure.viz[data-gaze]')) {
    const id = el.dataset.gaze!
    const notes = el.querySelector<HTMLElement>(`.notes[data-for="${id}"]`)
    if (!notes) continue
    const tabs = [...notes.querySelectorAll<HTMLButtonElement>('[role=tab]')]
    const panels = [...notes.querySelectorAll<HTMLElement>('[role=tabpanel]')]
    // wrap the panels so the drawer can animate its height (grid rows 0fr to 1fr)
    const wrap = document.createElement('div')
    wrap.className = 'panels'
    const inner = document.createElement('div')
    wrap.append(inner)
    inner.append(...panels)
    notes.append(wrap)
    for (const t of tabs) {
      const name = t.dataset.tab!
      const panel = panels.find((p) => p.dataset.tab === name)!
      t.id = `${id}-tab-${name}`
      panel.id ||= `${id}-panel-${name}`
      t.setAttribute('aria-controls', panel.id)
      panel.setAttribute('aria-labelledby', t.id)
      panel.tabIndex = 0
    }
    const dwell = document.createElement('div')
    dwell.className = 'dwell'
    dwell.setAttribute('aria-hidden', 'true')
    el.append(dwell)
    const f: Fig = { id, el, notes, tabs, dwell, selected: tabs[0].dataset.tab!, gazed: false, pinned: false }
    figs.set(id, f)
    wire(f)
    render(f)
  }

  function render(f: Fig) {
    const open = f.gazed || f.pinned
    f.el.classList.toggle('is-gazed', f.gazed)
    f.notes.classList.toggle('is-open', open)
    f.notes.classList.toggle('is-pinned', f.pinned)
    const wrap = f.notes.querySelector<HTMLElement>('.panels')!
    wrap.inert = !open
    for (const t of f.tabs) {
      const on = t.dataset.tab === f.selected
      t.setAttribute('aria-selected', String(on && open))
      t.tabIndex = on ? 0 : -1
      document.getElementById(t.getAttribute('aria-controls')!)!.hidden = !on
    }
  }

  function wire(f: Fig) {
    f.tabs.forEach((t, i) => {
      t.addEventListener('click', () => {
        if (f.pinned && f.selected === t.dataset.tab) f.pinned = false
        else (f.selected = t.dataset.tab!), (f.pinned = true)
        render(f)
      })
      t.addEventListener('keydown', (e) => {
        const n = f.tabs.length
        const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key]
        if (to !== undefined) {
          e.preventDefault()
          f.selected = f.tabs[to].dataset.tab!
          f.pinned = true
          render(f)
          f.tabs[to].focus()
        } else if (e.key === 'Escape') {
          f.pinned = false
          render(f)
        }
      })
    })
  }

  // --- gaze ----------------------------------------------------------------------------------

  const dist = (r: DOMRect, x: number, y: number) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom))

  let pendingEl: HTMLElement | null = null
  const host: GazeHost = {
    intro:
      'Look at a figure and its notes open underneath. Rest your eyes on a tab (Data, Method, Reading) to switch it, and look away to close the notes. A click pins them open. The camera image is processed in this browser and never leaves the page.',

    targetAt(x, y, slack): GazeTarget | null {
      // tabs first: they are small and sit inside their figure, so they win when the eyes are on them
      let best: GazeTarget | null = null
      let bd = Infinity
      for (const f of figs.values())
        for (const t of f.tabs) {
          const r = t.getBoundingClientRect()
          if (dist(r, x, y) > Math.min(slack, TAB_PAD)) continue
          const d = Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2)
          if (d < bd) (bd = d), (best = { id: `${f.id}:${t.dataset.tab}`, keys: [f.id, t.dataset.tab!] })
        }
      if (best) return best
      for (const f of figs.values()) {
        const d = dist(f.el.getBoundingClientRect(), x, y)
        if (d <= slack && d < bd) (bd = d), (best = { id: f.id, keys: [f.id] })
      }
      return best
    },

    onTarget(t) {
      const [fig, tab] = t?.keys ?? []
      for (const f of figs.values()) {
        f.gazed = f.id === fig
        if (f.gazed && tab) f.selected = tab
        render(f)
      }
    },

    onPending(id, progress) {
      pendingEl?.style.setProperty('--dwell', '0')
      pendingEl = null
      if (!id) return
      const [fig, tab] = id.split(':')
      const f = figs.get(fig)
      if (!f) return
      pendingEl = tab ? (f.tabs.find((b) => b.dataset.tab === tab) ?? null) : f.dwell
      pendingEl?.style.setProperty('--dwell', progress.toFixed(2))
    },
  }

  setupGaze(host, { enterPx: 60, enterMs: 600, leaveMs: 1100 })
  if (import.meta.env.DEV) (window as unknown as { __tabs: GazeHost }).__tabs = host
}
