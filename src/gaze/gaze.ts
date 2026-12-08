import type { GazeResult, WebcamClient as Webcam, WebEyeTrackProxy as Proxy } from 'webeyetrack'
import './gaze.css'
import { OneEuro } from './oneEuro'

/**
 * Eye tracking with WebEyeTrack (RedForestAI, MIT; vendored in /vendor/webeyetrack, built from
 * source). A small CNN (BlazeGaze, weights in /public/web) predicts the point of gaze from the
 * webcam in a worker; every click teaches it, few-shot, where the eyes were. The video never
 * leaves the browser; MediaPipe's face model is downloaded from Google / jsDelivr on first use.
 *
 * The gaze point drives the same linking as the pointer: a phrase, a bar, an area, a province.
 * Webcam gaze is still rough (a couple of centimetres on screen at best), so state changes slowly:
 *  - the point is smoothed by a One Euro filter whose settings come from the noise measured in
 *    the accuracy check (see oneEuro.ts), and targets reach `ENTER_PX` past their marks;
 *  - a new target wins only when it holds most of the last `ENTER_MS` of samples;
 *  - the current target is dropped only after `LEAVE_MS` mostly spent on nothing.
 *
 * Calibration follows the library's own rules: it keeps the last five points and ignores clicks
 * less than a second apart, so there are five dots, one click each, each armed after a short
 * steady look.
 */

export interface GazeTarget {
  id: string
  keys: string[]
}

export interface GazeHost {
  /** The target around a viewport point, reaching `slackPx` screen pixels past its marks. */
  targetAt(x: number, y: number, slackPx: number): GazeTarget | null
  /** The eyes settled on a target (or left every target: `null`). */
  onTarget(target: GazeTarget | null): void
  /** A target that is gathering looks but has not won yet, with its share of the needed dwell. */
  onPending?(id: string | null, progress: number): void
  /** Replaces the first paragraph of the calibration card (plain text). */
  intro?: string
}

let ENTER_PX = 80
let ENTER_MS = 450
let LEAVE_MS = 900
/** a dot can be clicked once the eyes have rested on it this long (and the library's 1 s debounce has passed) */
const ARM_MS = 1300
/** waiting for the first prediction (camera, face model download, network weights) */
const FIRST_RESULT_MS = 30000

type State = 'off' | 'starting' | 'calibrating' | 'measuring' | 'on'

const html = (tag: string, cls: string, text = '') => {
  const el = document.createElement(tag)
  el.className = cls
  if (text) el.textContent = text
  return el
}

const EYE = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12Z" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="12" r="3.2" fill="currentColor"/></svg>'

/** Five calibration points (the model keeps five), then a held-out point to measure accuracy. */
const POINTS: [number, number][] = [
  [10, 12],
  [90, 12],
  [50, 50],
  [10, 88],
  [90, 88],
]
const CHECK: [number, number] = [50, 26]

export function setupGaze(host: GazeHost, timing: { enterPx?: number; enterMs?: number; leaveMs?: number } = {}) {
  ENTER_PX = timing.enterPx ?? ENTER_PX
  ENTER_MS = timing.enterMs ?? ENTER_MS
  LEAVE_MS = timing.leaveMs ?? LEAVE_MS
  const filter = new OneEuro()
  let state: State = 'off'
  let showDot = true
  let webcam: Webcam | null = null
  let proxy: Proxy | null = null
  let gotResult: (() => void) | null = null

  // --- top-right control and its menu ------------------------------------------------------
  const control = html('div', 'gaze-control')
  const button = html('button', 'gaze-button') as HTMLButtonElement
  button.type = 'button'
  const label = html('span', 'gaze-label', 'Eye tracking')
  button.innerHTML = EYE
  button.append(label)
  const menu = html('div', 'gaze-menu')
  menu.hidden = true
  menu.setAttribute('role', 'menu')
  const recal = html('button', '', 'Recalibrate') as HTMLButtonElement
  const dotToggle = html('button', '', 'Hide gaze point') as HTMLButtonElement
  const stop = html('button', '', 'Turn off') as HTMLButtonElement
  for (const b of [recal, dotToggle, stop]) {
    b.type = 'button'
    b.setAttribute('role', 'menuitem')
    menu.append(b)
  }
  control.append(button, menu)

  // --- calibration overlay ------------------------------------------------------------------
  const overlay = html('div', 'gaze-overlay')
  overlay.hidden = true
  overlay.setAttribute('role', 'dialog')
  overlay.setAttribute('aria-modal', 'true')
  overlay.setAttribute('aria-labelledby', 'gaze-title')
  const card = html('div', 'gaze-card')
  card.innerHTML = `
    <h2 id="gaze-title">Read with your eyes</h2>
    <p class="gaze-intro"></p>
    <p class="gaze-fine">The video stays in this browser. The face model (a few MB) downloads from Google’s and jsDelivr’s servers the first time. Your browser will ask for the camera.</p>
    <ol class="gaze-steps"><li>Sit about an arm’s length away, face lit from the front.</li><li>Look at each dot until its ring fills, then click it.</li><li>Look at the last dot for three seconds.</li></ol>`
  const actions = html('div', 'gaze-actions')
  const startBtn = html('button', 'primary', 'Start calibration') as HTMLButtonElement
  const cancelBtn = html('button', '', 'Cancel') as HTMLButtonElement
  for (const b of [startBtn, cancelBtn]) b.type = 'button'
  actions.append(startBtn, cancelBtn)
  card.append(actions)
  card.querySelector('.gaze-intro')!.textContent =
    host.intro ??
    'Your webcam estimates where you are looking. Highlighted phrases light up as you read them, and charts answer your gaze: a bar you look at is selected, an area deepens and explains itself.'
  const status = html('p', 'gaze-status')
  status.setAttribute('aria-live', 'polite')
  const video = document.createElement('video')
  video.id = 'gaze-video'
  video.className = 'gaze-video'
  video.muted = true
  video.playsInline = true
  video.hidden = true
  overlay.append(card, status, video)

  const target = html('button', 'gaze-dot-target') as HTMLButtonElement
  target.type = 'button'
  target.hidden = true
  overlay.append(target)

  const dot = html('div', 'gaze-point')
  dot.hidden = true
  document.body.append(control, overlay, dot)

  // --- state ----------------------------------------------------------------------------
  function setState(next: State) {
    state = next
    document.body.dataset.gaze = next
    label.textContent = next === 'on' ? 'Eye tracking on' : next === 'off' ? 'Eye tracking' : 'Calibrating…'
    button.classList.toggle('is-on', next === 'on')
    dot.hidden = !(next === 'on' && showDot)
    if (next !== 'on') clearTarget()
  }

  function openOverlay() {
    menu.hidden = true
    overlay.hidden = false
    card.hidden = false
    status.textContent = ''
    target.hidden = true
    startBtn.focus()
  }

  function closeOverlay() {
    overlay.hidden = true
    target.hidden = true
    video.hidden = true
  }

  async function start() {
    card.hidden = true
    setState('starting')
    status.textContent = 'Starting the camera…'
    try {
      // ask first: the library only logs a refusal, so check the permission ourselves
      const probe = await navigator.mediaDevices.getUserMedia({ video: true })
      probe.getTracks().forEach((t) => t.stop())
    } catch {
      return fail('The camera could not start. Check the browser’s camera permission, then try again.')
    }
    status.textContent = 'Loading the eye model…'
    try {
      const mod = await import('webeyetrack')
      // the dev server pre-bundles the UMD build as CommonJS, so the classes can sit on `default`
      const lib = typeof mod.WebcamClient === 'function' ? mod : (mod as unknown as { default: typeof mod }).default
      const { WebcamClient, WebEyeTrackProxy } = lib
      video.hidden = false
      webcam = new WebcamClient(video.id)
      proxy = new WebEyeTrackProxy(webcam)
    } catch (err) {
      console.error(err)
      return fail('The eye-tracking library is not built in this copy of the site (see the README, "Eye tracking"). The tabs still work with mouse and keyboard.')
    }
    proxy.onGazeResults = onGaze
    // wait for the first prediction: the face model and weights have to arrive first
    const first = new Promise<boolean>((resolve) => {
      gotResult = () => resolve(true)
      setTimeout(() => resolve(false), FIRST_RESULT_MS)
    })
    status.textContent = 'Looking for your face…'
    if (!(await first)) return fail('No face found yet. Check the light and that your face is in the camera view, then try again.')
    calibrate()
  }

  function fail(message: string) {
    shutdown()
    overlay.hidden = false
    card.hidden = false
    status.textContent = message
    setState('off')
  }

  // one dot at a time; each arms after the eyes have rested on it, then takes one click
  let step = 0
  let armTimer = 0
  function calibrate() {
    setState('calibrating')
    overlay.hidden = false
    card.hidden = true
    video.hidden = false
    step = 0
    showPoint()
  }

  function place(el: HTMLElement, [x, y]: [number, number]) {
    el.style.left = `${x}%`
    el.style.top = `${y}%`
  }

  function showPoint() {
    clearTimeout(armTimer)
    place(target, POINTS[step])
    target.hidden = false
    target.disabled = true
    target.classList.remove('armed', 'done')
    target.setAttribute('aria-label', `Calibration point ${step + 1} of ${POINTS.length}`)
    // restart the fill animation
    target.classList.remove('arming')
    void target.offsetWidth
    target.classList.add('arming')
    status.textContent = `Look at the dot (${step + 1} of ${POINTS.length}). Click it when its ring is full.`
    armTimer = window.setTimeout(() => {
      target.disabled = false
      target.classList.add('armed')
      target.focus({ preventScroll: true })
    }, ARM_MS)
  }

  // the library's own window click listener does the learning; this only moves the sequence on
  target.addEventListener('click', () => {
    if (target.disabled || state !== 'calibrating') return
    target.classList.add('done')
    step++
    if (step < POINTS.length) window.setTimeout(showPoint, 250)
    else window.setTimeout(measure, 250)
  })

  // accuracy: three seconds on a point the model was not trained on
  let samples: { x: number; y: number; t: number }[] = []
  function measure() {
    setState('measuring')
    place(target, CHECK)
    target.disabled = true
    target.classList.remove('arming', 'armed', 'done')
    target.classList.add('check')
    status.textContent = 'Now just look at this dot for three seconds…'
    samples = []
    Object.assign(seen, { open: 0, closed: 0, noFace: 0 })
    window.setTimeout(() => {
      const cx = (CHECK[0] / 100) * innerWidth
      const cy = (CHECK[1] / 100) * innerHeight
      const errors = samples.map((p) => Math.hypot(p.x - cx, p.y - cy)).sort((a, b) => a - b)
      const median = errors.length ? Math.round(errors[Math.floor(errors.length / 2)]) : NaN
      // the spread around the dot is the tracker's noise: set the smoothing from it, skipping the
      // first half second while the eyes travel to the dot
      const settled = samples.filter((p) => p.t - (samples[0]?.t ?? 0) > 0.5)
      const tuned = filter.tuneFrom([settled])
      target.classList.remove('check')
      target.hidden = true
      status.innerHTML = ''
      const total = seen.open + seen.closed + seen.noFace
      const verdict = Number.isNaN(median)
        ? total === 0
          ? 'The tracker sent nothing for three seconds: it seems to have stalled. Try Recalibrate; if it repeats, reload the page.'
          : seen.closed >= seen.noFace
            ? `Your eyes read as closed in ${seen.closed} of ${total} frames. Raise the screen or sit a little higher so you look straight at it, then recalibrate.`
            : `No face in ${seen.noFace} of ${total} frames. Move into the camera’s view with light on your face, then recalibrate.`
        : `Typical error about ${median} px (${seen.open} readings in three seconds${tuned ? `; jitter about ${Math.round((filter.sigma[0] + filter.sigma[1]) / 2)} px, smoothing set to match` : ''}). ${median <= 160 ? 'Good enough to read with: targets are generous.' : 'That is rough; recalibrating with steady light usually helps.'}`
      const p = html('p', '', verdict)
      const row = html('div', 'gaze-actions')
      const go = html('button', 'primary', 'Start reading') as HTMLButtonElement
      const again = html('button', '', 'Recalibrate') as HTMLButtonElement
      go.type = again.type = 'button'
      go.onclick = finish
      again.onclick = calibrate
      row.append(go, again)
      status.append(p, row)
      go.focus()
    }, 3000)
  }

  // Watchdog: the proxy only sends a frame while it believes the worker is idle. If results stop
  // for a few seconds, reopen that gate (the worker side is patched to always return to idle).
  window.setInterval(() => {
    if (!proxy || state === 'off' || !lastResultAt) return
    if (performance.now() - lastResultAt > 4000 && proxy.status !== 'idle') {
      console.warn('[gaze] no results for 4 s; resuming frames')
      proxy.status = 'idle'
      lastResultAt = performance.now()
    }
  }, 1000)

  function finish() {
    closeOverlay()
    status.textContent = ''
    setState('on')
  }

  function shutdown() {
    clearTimeout(armTimer)
    webcam?.stopWebcam()
    // the proxy has no stop: end its worker (its window click listener then posts to nothing)
    ;(proxy as unknown as { worker?: Worker } | null)?.worker?.terminate()
    webcam = null
    proxy = null
    gotResult = null
  }

  function turnOff() {
    menu.hidden = true
    shutdown()
    closeOverlay()
    setState('off')
  }

  // --- gaze → target, with hysteresis ------------------------------------------------------
  let sx = innerWidth / 2
  let sy = innerHeight / 2
  let history: { t: number; id: string | null; keys?: string[] }[] = []
  let current: { id: string; keys: string[] } | null = null

  function clearTarget() {
    history = []
    dot.classList.remove('locked')
    host.onPending?.(null, 0)
    if (current) {
      current = null
      host.onTarget(null)
    }
  }

  // what the tracker has been sending, for the accuracy check's report
  const seen = { open: 0, closed: 0, noFace: 0 }
  let lastResultAt = 0

  function onGaze(result: GazeResult) {
    lastResultAt = performance.now()
    // With no face in view the library still reports, with the gaze at (0, 0) — the middle of
    // the screen. That is "no reading", not "looking at the middle".
    if (!result.facialLandmarks?.length || !result.normPog) {
      seen.noFace++
      return lost()
    }
    gotResult?.()
    gotResult = null
    dot.classList.remove('lost')
    if (result.gazeState === 'closed') {
      seen.closed++
      return // a blink: keep the last point
    }
    seen.open++
    feed((result.normPog[0] + 0.5) * innerWidth, (result.normPog[1] + 0.5) * innerHeight)
  }

  /** No face: record "nothing" so a selection lets go, but don't move the gaze point. */
  function lost() {
    if (state !== 'on') return
    dot.classList.add('lost')
    const now = performance.now()
    history.push({ t: now, id: null })
    history = history.filter((h) => now - h.t <= LEAVE_MS)
    if (current && history.length >= 6 && history.every((h) => !h.id)) clearTarget()
  }

  function feed(x: number, y: number) {
    const now = performance.now()
    if (state === 'measuring') samples.push({ x, y, t: now / 1000 })
    if (state !== 'on') return
    ;[sx, sy] = filter.step(x, y, now / 1000)
    dot.style.transform = `translate(${sx}px, ${sy}px)`

    const hit = host.targetAt(sx, sy, ENTER_PX)
    history.push({ t: now, id: hit?.id ?? null, keys: hit?.keys })
    history = history.filter((h) => now - h.t <= LEAVE_MS)

    // switch: one target holds most of the recent window
    const recent = history.filter((h) => now - h.t <= ENTER_MS)
    if (recent.length >= 4) {
      const counts = new Map<string, number>()
      for (const h of recent) if (h.id) counts.set(h.id, (counts.get(h.id) ?? 0) + 1)
      let best: string | null = null
      let n = 0
      for (const [id, c] of counts) if (c > n) [best, n] = [id, c]
      if (best && best !== current?.id && n / recent.length >= 0.6) {
        current = { id: best, keys: recent.find((h) => h.id === best)!.keys! }
        host.onPending?.(null, 0)
        host.onTarget(current)
        dot.classList.add('locked')
        return
      }
      // feedback while a new target gathers looks: its share of the 60% it needs
      host.onPending?.(best && best !== current?.id ? best : null, best ? Math.min(1, n / recent.length / 0.6) : 0)
    }
    // let go: the eyes have mostly been on nothing for the whole leave window
    if (current && history.length >= 6 && now - history[0].t >= LEAVE_MS * 0.8) {
      const on = history.filter((h) => h.id === current!.id).length
      const none = history.filter((h) => !h.id).length
      if (on / history.length < 0.15 && none / history.length > 0.6) {
        current = null
        host.onTarget(null)
        dot.classList.remove('locked')
      }
    }
  }

  // --- wiring --------------------------------------------------------------------------------
  button.addEventListener('click', () => {
    if (state === 'on') {
      menu.hidden = !menu.hidden
      button.setAttribute('aria-expanded', String(!menu.hidden))
    } else if (state === 'off') openOverlay()
  })
  startBtn.addEventListener('click', () => void start())
  cancelBtn.addEventListener('click', () => (state === 'off' ? closeOverlay() : turnOff()))
  recal.addEventListener('click', () => {
    menu.hidden = true
    calibrate()
  })
  dotToggle.addEventListener('click', () => {
    showDot = !showDot
    dotToggle.textContent = showDot ? 'Hide gaze point' : 'Show gaze point'
    dot.hidden = !(state === 'on' && showDot)
    menu.hidden = true
  })
  stop.addEventListener('click', turnOff)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return
    if (!menu.hidden) menu.hidden = true
    else if (!overlay.hidden) cancelBtn.click()
  })
  document.addEventListener('pointerdown', (e) => {
    if (!menu.hidden && !control.contains(e.target as Node)) menu.hidden = true
  })
  // keys pressed while the overlay is up belong to it, not to the magazine behind
  overlay.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') cancelBtn.click()
    e.stopPropagation()
  })
  window.addEventListener('beforeunload', shutdown)

  // development only: feed synthetic gaze samples (no camera) to test targets and hysteresis
  if (import.meta.env.DEV) {
    const w = window as unknown as { __gaze: (x: number, y: number) => void; __gazeCalibrate: () => void }
    w.__gaze = (x, y) => {
      if (state !== 'on') setState('on')
      feed(x, y)
    }
    ;(window as unknown as { __gazeFilter: OneEuro }).__gazeFilter = filter
    w.__gazeCalibrate = calibrate
  }

  setState('off')
}
