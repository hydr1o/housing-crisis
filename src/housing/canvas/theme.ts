/** Light editorial palette for the printed pages (validated with the dataviz palette checks). */
export const C = {
  ink: '#1c1b19',
  ink2: '#4f4d49',
  ink3: '#6e6a63',
  rule: '#d6cfc4',
  grid: '#e4dfd6',
  axis: '#b5afa5',
  /** matches the magazine's paper colour, so rings and halos read as paper */
  paper: '#fcfaf6',
  price: '#c4472d',
  income: '#2a6496',
  private: '#1f9a72',
  muted: '#8f897f',
  gap: 'rgba(196, 71, 45, 0.11)',
  band: 'rgba(28, 27, 25, 0.06)',
  hl: '#f6e2a0',
  hlStrong: '#f1cf5e',
  land: '#ebe5da',
  landOther: '#f4f1eb',
  landEdge: '#cbc3b6',
  ramp: ['#e3a07a', '#d57f55', '#c2603a', '#a04424', '#742c13'],
}

export const serif = (weight: number, size: number, italic = false) => `${italic ? 'italic ' : ''}${weight} ${size}px "Newsreader"`
export const sans = (weight: number, size: number) => `${weight} ${size}px "Libre Franklin"`

/** Page geometry (canvas px). The running head sits above y 140, the folio below y 1370. */
export const PAGE = { x: 108, w: 852, top: 176, bottom: 1350 }
