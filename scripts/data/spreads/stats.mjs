// Small statistics for the build: no library, so every number can be traced to these lines.

/** Pearson's r of two equal-length arrays; null when either side does not vary. */
export function pearson(a, b) {
  const n = a.length
  if (n < 3) return null
  const ma = a.reduce((s, v) => s + v, 0) / n
  const mb = b.reduce((s, v) => s + v, 0) / n
  let sab = 0
  let saa = 0
  let sbb = 0
  for (let i = 0; i < n; i++) {
    sab += (a[i] - ma) * (b[i] - mb)
    saa += (a[i] - ma) ** 2
    sbb += (b[i] - mb) ** 2
  }
  return saa === 0 || sbb === 0 ? null : sab / Math.sqrt(saa * sbb)
}

/** r between x[t] and y[t + lag] over the months where both exist, for lag 0 to maxLag. */
export function lagCorrelation(x, y, maxLag) {
  const out = []
  for (let lag = 0; lag <= maxLag; lag++) {
    const a = []
    const b = []
    for (let t = 0; t < x.length && t + lag < y.length; t++)
      if (x[t] != null && y[t + lag] != null) a.push(x[t]), b.push(y[t + lag])
    out.push({ lag, r: pearson(a, b), n: a.length })
  }
  return out
}

// --- how far to trust a lagged r between two smooth monthly series --------------------------------

/** The x[t], y[t + lag] pairs where both exist, optionally only for t + lag passing `keep`. */
function lagPairs(x, y, lag, keep = () => true) {
  const a = []
  const b = []
  for (let t = 0; t + lag < y.length; t++) if (x[t] != null && y[t + lag] != null && keep(t + lag)) a.push(x[t]), b.push(y[t + lag])
  return [a, b]
}

function autocorr(a, k) {
  const m = a.reduce((s, v) => s + v, 0) / a.length
  let num = 0
  let den = 0
  for (let i = 0; i < a.length; i++) den += (a[i] - m) ** 2
  for (let i = k; i < a.length; i++) num += (a[i] - m) * (a[i - k] - m)
  return num / den
}

/** Two-sided p of Student's t with `df` degrees of freedom (Simpson's rule on the density). */
function tTest(t, df) {
  const lg = (z) => {
    // Lanczos log-gamma
    const g = [676.5203681218851, -1259.1392167224028, 771.3234287776531, -176.6150291621406, 12.507343278686905, -0.13857109526572012, 9.984369578019572e-6, 1.5056327351493116e-7]
    if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lg(1 - z)
    z -= 1
    let x = 0.9999999999998099
    g.forEach((c, i) => (x += c / (z + i + 1)))
    const tt = z + g.length - 0.5
    return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(tt) - tt + Math.log(x)
  }
  const c = Math.exp(lg((df + 1) / 2) - lg(df / 2)) / Math.sqrt(df * Math.PI)
  const f = (u) => c * (1 + (u * u) / df) ** (-(df + 1) / 2)
  const a = Math.abs(t)
  const n = 2000
  const h = a / n
  let s = f(0) + f(a)
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(i * h)
  return Math.max(0, 1 - 2 * ((s * h) / 3))
}

/** AR(p) by least squares: { m, phi } */
function arFit(a, p) {
  const v = a.filter((x) => x != null)
  const m = v.reduce((s, x) => s + x, 0) / v.length
  const A = Array.from({ length: p }, () => Array(p).fill(0))
  const B = Array(p).fill(0)
  for (let t = p; t < a.length; t++) {
    const lagged = Array.from({ length: p }, (_, j) => a[t - 1 - j])
    if (a[t] == null || lagged.some((x) => x == null)) continue
    const r = lagged.map((x) => x - m)
    for (let j = 0; j < p; j++) {
      B[j] += r[j] * (a[t] - m)
      for (let k = 0; k < p; k++) A[j][k] += r[j] * r[k]
    }
  }
  for (let i = 0; i < p; i++) {
    const piv = A[i][i]
    for (let j = i; j < p; j++) A[i][j] /= piv
    B[i] /= piv
    for (let k = 0; k < p; k++)
      if (k !== i) {
        const f = A[k][i]
        for (let j = i; j < p; j++) A[k][j] -= f * A[i][j]
        B[k] -= f * B[i]
      }
  }
  return { m, phi: B }
}

/** Residuals of `a` under an AR model (which may have been fitted to another series). */
function arFilter(a, { phi }) {
  const v = a.filter((x) => x != null)
  const m = v.reduce((s, x) => s + x, 0) / v.length
  return a.map((x, t) => {
    if (x == null || t < phi.length) return null
    let r = x - m
    for (let j = 0; j < phi.length; j++) {
      const p = a[t - 1 - j]
      if (p == null) return null
      r -= phi[j] * (p - m)
    }
    return r
  })
}

/**
 * Three checks on r at one lag between two smooth series:
 * - effective n: neighbouring months overlap, so they count as fewer independent observations
 *   (Bartlett: n / (1 + 2 Σ ρx(k) ρy(k))), and the t-test on that n;
 * - prewhitening: an AR(2) fitted to x, applied to both, and r of what is left, against ±2/√n;
 * - the same r using only the months before `before` (a month index into y).
 */
export function lagRobustness(x, y, lag, before) {
  const [a, b] = lagPairs(x, y, lag)
  const r = pearson(a, b)
  let sum = 0
  for (let k = 1; k < 40; k++) sum += autocorr(a, k) * autocorr(b, k)
  const neff = a.length / (1 + 2 * sum)
  const t = r * Math.sqrt((neff - 2) / (1 - r * r))
  const model = arFit(x, 2)
  const [wa, wb] = lagPairs(arFilter(x, model), arFilter(y, model), lag)
  const early = lagPairs(x, y, lag, (i) => i < before)
  return {
    r,
    n: a.length,
    autocorr: { x: autocorr(a, 1), y: autocorr(b, 1) },
    neff,
    t,
    p: tTest(t, neff - 2),
    prewhitened: { r: pearson(wa, wb), band: 2 / Math.sqrt(wa.length), n: wa.length },
    early: { r: pearson(...early), n: early[0].length },
  }
}
