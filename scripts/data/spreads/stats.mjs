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
