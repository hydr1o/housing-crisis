/**
 * One Euro filter (Casiez, Roussel and Vogel, CHI 2012) for the gaze point, with its settings
 * derived from the measured prediction noise instead of hand-tuned.
 *
 * TypeScript port of `OneEuroSmoother` from Diogo Pires's EyeTrax fork
 * (src/eyetrax/filters/one_euro.py, branch local/fixes, November 2026), where it beat a Kalman
 * filter on frame-to-frame jitter and step response in a synthetic benchmark. The maths is
 * unchanged; only the screen geometry comes from the browser.
 *
 * The output follows the raw point through a low-pass whose cutoff rises with the filtered
 * speed, so fixations are smoothed and slow pursuit lags little. A raw point more than `snapK`
 * noise SDs away (a saccade) is taken at once. The resting cutoff minimises lag error plus
 * residual noise for a pursuit of PURSUIT_DEG_S, with the lag held within LAG_BUDGET_S.
 */

const SCREEN_WIDTH_DEG = 30 // a laptop screen at 50 to 70 cm subtends 27 to 41 degrees
const PURSUIT_DEG_S = 10 // the eye speed the lag and noise trade-off is designed for
const LAG_BUDGET_S = 0.04 // pointing suffers from about 75 ms of lag (MacKenzie and Ware, CHI 1993)
const D_CUTOFF_HZ = 1 // Casiez et al. (CHI 2012) and MediaPipe's default
const SNAP_K = 4 // a jump this many noise SDs from the output is a saccade
const NOISE_SPEED_GAIN = 0.5 // speed at the noise level raises the cutoff by half
/** Webcam gaze is far noisier than EyeTrax's desktop default of 25 px; until tuned, assume this. */
export const DEFAULT_SIGMA_PX = 70

type Vec = [number, number]

const alpha = (cutoff: number, dt: number) => 1 / (1 + 1 / (2 * Math.PI * cutoff * dt))

/** Speeds of the derivative filter over successive steps (in noise SDs), once it has settled. */
function filteredSpeeds(steps: Vec[], dt: number): number[] {
  const a = alpha(D_CUTOFF_HZ, dt)
  const out: number[] = []
  let v: Vec | null = null
  steps.forEach(([sx, sy], i) => {
    const s: Vec = [sx / dt, sy / dt]
    v = v ? [v[0] + a * (s[0] - v[0]), v[1] + a * (s[1] - v[1])] : s
    if (i >= 4) out.push(Math.hypot(v[0], v[1]))
  })
  return out
}

/** Deterministic standard normal samples (mulberry32 + Box-Muller), so tuning is repeatable. */
function normals(n: number, seed = 0): number[] {
  let s = seed >>> 0
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  const out: number[] = []
  while (out.length < n) {
    const u = Math.max(rand(), 1e-12)
    const r = Math.sqrt(-2 * Math.log(u))
    const th = 2 * Math.PI * rand()
    out.push(r * Math.cos(th), r * Math.sin(th))
  }
  return out.slice(0, n)
}

/** Mean filtered speed of unit white noise, in noise SDs per second. */
export function whiteNoiseSpeed(dt: number): number {
  const z = normals(4000)
  const steps: Vec[] = []
  for (let i = 2; i < z.length; i += 2) steps.push([z[i] - z[i - 2], z[i + 1] - z[i - 1]])
  const sp = filteredSpeeds(steps, dt)
  return sp.reduce((a, b) => a + b, 0) / sp.length
}

export class OneEuro {
  sigma: Vec = [DEFAULT_SIGMA_PX, DEFAULT_SIGMA_PX]
  minCutoff = 1
  beta = 0
  private state: Vec | null = null
  private raw: Vec = [0, 0]
  private t = 0
  private speed: Vec = [0, 0]

  constructor(
    private pxPerDeg = Math.max(screen.width, innerWidth) / SCREEN_WIDTH_DEG,
    private snapK = SNAP_K,
    fps = 30,
  ) {
    const dt = 1 / fps
    this.configure(this.sigma, whiteNoiseSpeed(dt), dt)
  }

  /** Cutoffs for prediction noise `sigma` (px per axis) whose filtered speed is `noiseSpeed`. */
  configure(sigma: Vec, noiseSpeed: number, dt: number) {
    if (!sigma.every(Number.isFinite) || !(dt > 0)) throw new Error(`bad noise ${sigma} or interval ${dt}`)
    this.sigma = [Math.max(sigma[0], 1e-3), Math.max(sigma[1], 1e-3)]
    const sigmaDeg = (this.sigma[0] + this.sigma[1]) / 2 / this.pxPerDeg
    let best = 0.02
    let bestMse = Infinity
    for (let i = 0; i <= 960; i++) {
      const a = 0.02 + (0.96 * i) / 960
      const lag = (PURSUIT_DEG_S * dt * (1 - a)) / a
      const mse = lag * lag + (sigmaDeg * sigmaDeg * a) / (2 - a)
      if (mse < bestMse) [best, bestMse] = [a, mse]
    }
    const aOpt = Math.max(best, 1 / (1 + LAG_BUDGET_S / dt))
    const target = aOpt / ((1 - aOpt) * 2 * Math.PI * dt)
    // noise alone lifts the cutoff, so the resting cutoff sits below the optimum
    this.minCutoff = target / (1 + NOISE_SPEED_GAIN)
    this.beta = (NOISE_SPEED_GAIN * this.minCutoff) / Math.max(noiseSpeed, 1e-3)
    this.reset()
  }

  reset() {
    this.state = null
  }

  /** Set the noise from points recorded while the user fixated one or more targets. */
  tuneFrom(fixations: { x: number; y: number; t: number }[][]): boolean {
    const groups = fixations.filter((g) => g.length > 2 && g.every((p) => Number.isFinite(p.x + p.y)))
    if (!groups.length) return false
    const dof = groups.reduce((n, g) => n + g.length - 1, 0)
    const centred = groups.map((g) => {
      const mx = g.reduce((s, p) => s + p.x, 0) / g.length
      const my = g.reduce((s, p) => s + p.y, 0) / g.length
      return g.map((p) => [p.x - mx, p.y - my] as Vec)
    })
    const ss: Vec = [0, 0]
    for (const c of centred) for (const [x, y] of c) (ss[0] += x * x), (ss[1] += y * y)
    const sigma: Vec = [Math.max(Math.sqrt(ss[0] / dof), 1e-3), Math.max(Math.sqrt(ss[1] / dof), 1e-3)]
    const steps = groups.flatMap((g) => g.slice(1).map((p, i) => p.t - g[i].t)).filter((s) => s > 0).sort((a, b) => a - b)
    const dt = steps.length ? steps[Math.floor(steps.length / 2)] : 1 / 30
    const speeds = centred.flatMap((c) =>
      filteredSpeeds(c.slice(1).map((p, i) => [(p[0] - c[i][0]) / sigma[0], (p[1] - c[i][1]) / sigma[1]] as Vec), dt),
    )
    const noiseSpeed = speeds.length ? speeds.reduce((a, b) => a + b, 0) / speeds.length : whiteNoiseSpeed(dt)
    this.configure(sigma, noiseSpeed, dt)
    return true
  }

  /** Filter one raw point; `t` in seconds. Returns the smoothed point. */
  step(x: number, y: number, t = performance.now() / 1000): Vec {
    if (!Number.isFinite(x + y + t)) return this.state ? [...this.state] : [x, y]
    if (!this.state || t < this.t) return this.restart([x, y], t)
    const dt = t - this.t
    if (dt === 0) return [...this.state]
    const [s0, s1] = this.sigma
    if (Math.hypot((x - this.state[0]) / s0, (y - this.state[1]) / s1) > this.snapK) return this.restart([x, y], t)
    const a = alpha(D_CUTOFF_HZ, dt)
    const sp: Vec = [(x - this.raw[0]) / s0 / dt, (y - this.raw[1]) / s1 / dt]
    this.speed = [this.speed[0] + a * (sp[0] - this.speed[0]), this.speed[1] + a * (sp[1] - this.speed[1])]
    const k = alpha(this.minCutoff + this.beta * Math.hypot(...this.speed), dt)
    this.state = [this.state[0] + k * (x - this.state[0]), this.state[1] + k * (y - this.state[1])]
    this.raw = [x, y]
    this.t = t
    return [...this.state]
  }

  private restart(p: Vec, t: number): Vec {
    this.state = [...p]
    this.raw = [...p]
    this.t = t
    this.speed = [0, 0]
    return [...p]
  }
}
