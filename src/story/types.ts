/** Shapes of the files in public/data, written by scripts/data/build.mjs and moves-build.mjs. */

export interface Affordability {
  base: number
  series: { year: number; price: number; wages: number; cpi: number; realPrice: number }[]
  ratio: { year: number; avgPrice: number; medianIncome: number; ratio: number; ratioMeanIncome: number }[]
  facts: {
    lastYear: number
    priceX: number
    wagesX: number
    cpiX: number
    realPriceX: number
    peak2008: { year: number; price: number }
    trough: { year: number; price: number; fall: number }
    ratioLow: { year: number; ratio: number }
    ratioLast: { year: number; ratio: number }
  }
}

export interface Building {
  series: { year: number; newBuild: number | null; demolished: number | null; net: number | null; stock: number | null }[]
  target: { homes: number; from: number; source: string }
  facts: {
    peak: { year: number; homes: number }
    over100: { first: number; last: number; years: number }
    last: { year: number; homes: number; shortOfTarget: number }
    mean2015: number
  }
}

export interface Muni {
  code: string
  name: string
  price: number | null
  income: number | null
  households: number | null
  ratio: number | null
  ratio2015: number | null
}

export interface MapData {
  year: number
  municipalities: Muni[]
  provinces: { code: string; name: string; ratio: number | null; ratio2015: number | null }[]
  facts: { median: number; above10: number; count: number }
}

export interface Geo {
  municipalities: GeoJSON.FeatureCollection<GeoJSON.MultiPolygon, { name: string }>
  provinces: GeoJSON.FeatureCollection<GeoJSON.MultiPolygon, { name: string }>
}

export interface TreeNode {
  name: string
  key?: string
  code?: string
  value?: number
  year?: number
  children?: TreeNode[]
}

export interface Share {
  year: number
  total: number
  owner: number
  social: number
  private: number
  unknown: number
}

export interface Tenure {
  tree: TreeNode
  shares: Share[]
  facts: { first: Share; last: Share }
}

export interface Country {
  geo: string
  name: string
  hpiGrowth: number | null
  overburdenMarketRent: number | null
  overburdenAll: number | null
}

export interface Europe {
  hpiYear: number
  overburdenYear: number
  countries: Country[]
  nlPath: { year: number; hpiGrowth: number; overburdenMarketRent: number }[]
}

export interface MoveNode {
  c: string
  n: string
  pop: number
  price: number | null
  in: number
  out: number
  com: number
  flag: string | null
  mx: number
  my: number
  fx: number
  fy: number
}

export interface Moves {
  facts: { communities: { i: number; size: number; pop: number; top: string[] }[] }
  nodes: MoveNode[]
  edges: number[]
}
