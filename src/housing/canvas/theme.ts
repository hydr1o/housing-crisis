/** Light editorial palette for the printed pages (validated with the dataviz palette checks). */
export const C = {
  ink: '#111214',
  ink2: '#44474c',
  ink3: '#66696f',
  rule: '#d3d6db',
  grid: '#e3e5e9',
  axis: '#afb3ba',
  /** matches the magazine's paper colour, so rings and halos read as paper */
  paper: '#f6f7f9',
  price: '#c4472d',
  income: '#2a6496',
  private: '#1f9a72',
  muted: '#878b92',
  gap: 'rgba(196, 71, 45, 0.11)',
  band: 'rgba(17, 18, 22, 0.06)',
  hl: '#f6e2a0',
  hlStrong: '#f1cf5e',
  land: '#e6e8ec',
  landOther: '#f0f1f4',
  landEdge: '#c5c9d0',
  ramp: ['#e3a07a', '#d57f55', '#c2603a', '#a04424', '#742c13'],
}

export const serif = (weight: number, size: number, italic = false) => `${italic ? 'italic ' : ''}${weight} ${size}px "Newsreader"`
export const sans = (weight: number, size: number) => `${weight} ${size}px "Libre Franklin"`

/** Page geometry (canvas px). The running head sits above y 140, the folio below y 1370. */
export const PAGE = { x: 108, w: 852, top: 176, bottom: 1350 }
