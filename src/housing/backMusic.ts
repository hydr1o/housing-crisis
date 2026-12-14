/**
 * The back cover's music: Bach's Sinfonia from the second partita, from 0:50.3 of the recording, in
 * the breath before the phrase that opens at 0:50.5. public/audio/partita.m4a is cut there, with a
 * hair of fade in. Its end is the piece's own last chord dying away (the silence after it is
 * trimmed), so the loop back to its start is smooth on every
 * browser, iOS included, where a page can't set a sound's volume. It plays while the back cover is
 * in view, pauses where it is when the page is turned away and goes on from there on return. A
 * small panel names the piece and stops or continues it; a stop holds until it is pressed again.
 *
 * The makers' names come in on the piano's beat, each a cut, no animation: one to each bass
 * beat from the phrase's first note (about 0.6 s apart). The attacks were found in the cut file
 * at 1 ms resolution, from the rise of its level above 1.8 kHz (the hammers).
 */
export const PIECE = 'Partita No. 2 in C Minor, BWV 826: I. Sinfonia'
/** the names' beats, seconds into the cut file */
export const ONSETS = [0.234, 0.891, 1.557, 2.163, 2.761]
/**
 * s the names run ahead of the element's clock: about a frame for the page to reach the screen
 * (set by ear). The browser's clock already allows for the output's own latency.
 */
const NUDGE = 0.015

const SRC = import.meta.env.BASE_URL + 'audio/partita.m4a'
/** without a heartbeat from the page for this long (ms), it has been turned away */
const AWAY_MS = 400

class BackMusic {
  private audio: HTMLAudioElement | null = null
  private panel: HTMLDivElement | null = null
  private button: HTMLButtonElement | null = null
  /** the reader hasn't stopped it */
  private wanted = true
  private onPage = false
  private seen = -1e9
  private fading = 0
  private retry: (() => void) | null = null

  /** Called each frame while the back cover is in view. */
  see() {
    this.seen = performance.now()
    if (this.onPage) return
    this.onPage = true
    this.ensure()
    this.panel!.classList.add('on')
    if (this.wanted) this.start()
  }

  /** Whether the music is sounding (or about to): the names then follow its clock. */
  get sounding() {
    const a = this.audio
    return !!a && this.wanted && this.onPage && !a.paused && !a.error
  }

  /**
   * Seconds since name i came in: negative while it waits for its chord. With the music stopped
   * or unable to play, the names simply stand.
   */
  age(i: number) {
    if (!this.sounding) return Infinity
    return this.audio!.currentTime + NUDGE - ONSETS[i]
  }

  private ensure() {
    if (this.audio) return
    const a = new Audio()
    a.src = SRC
    a.loop = true
    a.preload = 'auto'
    this.audio = a

    const panel = document.createElement('div')
    panel.className = 'music'
    panel.setAttribute('role', 'group')
    panel.setAttribute('aria-label', 'Music')
    const b = document.createElement('button')
    b.type = 'button'
    b.addEventListener('click', () => this.toggle())
    const label = document.createElement('span')
    label.className = 'piece'
    label.innerHTML = `<span class="title"></span><span class="by">J. S. Bach</span>`
    label.querySelector('.title')!.textContent = PIECE
    panel.append(b, label)
    document.body.appendChild(panel)
    this.panel = panel
    this.button = b
    this.paint()

    // turned away: ambient stops being called, so watch for its silence
    setInterval(() => {
      if (this.onPage && performance.now() - this.seen > AWAY_MS) {
        this.onPage = false
        this.panel!.classList.remove('on')
        this.stop()
      }
    }, 150)
  }

  private toggle() {
    this.wanted = !this.wanted
    if (this.wanted) this.start()
    else this.stop()
  }

  private start() {
    const a = this.audio!
    this.paint(true)
    // from the top, full at once so the first note hits; a return mid-piece eases back in
    const fromTop = a.currentTime < 0.1
    this.fading++
    a.volume = fromTop ? 1 : 0
    a.play().then(
      () => {
        if (!fromTop) this.ramp(1, 450)
      },
      () => {
        // the browser wants a press first: the next one, anywhere, starts it
        this.paint(false)
        if (this.retry) return
        this.retry = () => {
          window.removeEventListener('pointerdown', this.retry!, true)
          window.removeEventListener('keydown', this.retry!, true)
          this.retry = null
          if (this.wanted && this.onPage) this.start()
        }
        window.addEventListener('pointerdown', this.retry, true)
        window.addEventListener('keydown', this.retry, true)
      },
    )
  }

  private stop() {
    this.paint()
    const a = this.audio
    if (!a || a.paused) return
    this.ramp(0, 260, () => a.pause())
  }

  /** a quick volume ride (ignored where volume is fixed, as on iOS) */
  private ramp(to: number, ms: number, done?: () => void) {
    const a = this.audio!
    const id = ++this.fading
    const from = a.volume
    const t0 = performance.now()
    const step = () => {
      if (id !== this.fading) return
      const k = Math.min(1, (performance.now() - t0) / ms)
      a.volume = from + (to - from) * k
      if (k < 1) requestAnimationFrame(step)
      else done?.()
    }
    step()
  }

  private paint(playing = this.sounding) {
    const b = this.button
    if (!b) return
    b.innerHTML = playing
      ? '<svg viewBox="0 0 12 12" aria-hidden="true"><rect x="2" y="1.5" width="2.6" height="9" rx=".6"/><rect x="7.4" y="1.5" width="2.6" height="9" rx=".6"/></svg>'
      : '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M3 1.6v8.8a.6.6 0 0 0 .9.5l7-4.4a.6.6 0 0 0 0-1l-7-4.4a.6.6 0 0 0-.9.5z"/></svg>'
    b.setAttribute('aria-label', playing ? 'Stop the music' : 'Play the music')
    this.panel!.classList.toggle('playing', playing)
  }
}

export const backMusic = new BackMusic()
