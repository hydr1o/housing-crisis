// Builds the semantic (term co-occurrence) network of Tweede Kamer housing motions.
// Reads only data/raw/tk-motions.json (no network). Writes public/data/text-network.json.
//
// Usage: node scripts/data/text-network-build.mjs [--audit]
//   --audit  prints a seeded random sample of 50 selected motions for a manual precision check
//            and exits without writing anything.
//
// Pipeline: select -> strip boilerplate -> tokenise -> stopwords -> fold plurals ->
//           document-level co-occurrence -> NPMI edges -> Louvain -> d3-force layout -> JSON.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Graph from 'graphology';
import louvain from 'graphology-communities-louvain';
import { forceSimulation, forceLink, forceManyBody, forceCollide, forceX, forceY } from 'd3-force';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SNAPSHOT = resolve(ROOT, 'data/raw/tk-motions.json');
const MANIFEST = resolve(ROOT, 'data/raw/MANIFEST.tk.json');
const STOPWORDS = resolve(ROOT, 'scripts/data/nl-stopwords.txt');
const GLOSSARY = resolve(ROOT, 'scripts/data/text-glossary.json');
const OUT = resolve(ROOT, 'public/data/text-network.json');

// ---------------------------------------------------------------- configuration
const CFG = {
  fromYear: 2012,
  toYear: 2025,
  periods: [
    { label: '2012-2017', from: 2012, to: 2017 },
    { label: '2018-2021', from: 2018, to: 2021 },
    { label: '2022-2025', from: 2022, to: 2025 },
  ],
  minDocFreq: 10, // a term must occur in at least this many motions
  minCooc: 3, // an edge needs at least this many motions containing both terms
  minNpmi: 0.15, // and a normalised PMI of at least this
  topKPerNode: 5, // an edge survives only if it is in the top K of one of its endpoints
  resolution: 0.8,
  seed: 2025,
  stabilityRuns: 20,
  layoutTicks: 700,
};

// Optional tuning overrides for exploration, e.g. --cfg=minDocFreq=12,minCooc=5 (the committed output uses the defaults above).
for (const kv of (process.argv.find((x) => x.startsWith('--cfg='))?.slice(6) ?? '').split(',').filter(Boolean)) {
  const [k, v] = kv.split('=');
  CFG[k] = Number(v);
}

// Selection rule on the cleaned summary text (lower-cased). A motion is housing-related
// if its summary contains any of these patterns.
const SELECTION_RULES = [
  ['woning', /woning/],
  ['wonen', /\bwonen\b|\bwoon/],
  ['huur', /\bhuur|verhuur|\bhuren\b/],
  ['hypotheek', /hypothe/],
  ['starter', /\bstarter/],
  ['dakloos', /\bdaklo/],
  ['huisvesting', /huisvest/],
  ['corporatie', /corporatie/],
  ['bouw', /\bbouw(?!stenen)|nieuwbouw|huizenbouw|\bbouwen\b/],
  ['leegstand', /leegstand|kraak/],
  ['erfpacht', /erfpacht/],
];
// Context exclusions found by reading false positives in the precision audit (non-housing uses of
// "bouw", "huisvesting", etc.). A motion matching any of these is not selected.
const EXCLUSIONS =
  /windturbine|ziekenhuis|onderzeeboot|nederzetting|verpleeghuis|universiteit|kerncentrale|landbouw|mijnbouw|defensie|veehouderij|\bstal|vliegtuig|vliegveld|\bschip|\bspoor|tunnel|\bbrug\b|munitie|moskee|kippen|rijksinfrastructuur/;
const SELECTION_RULE_TEXT =
  'Tweede Kamer motions (Soort=Motie, not deleted) started 2012-2025 whose one-sentence summary (Onderwerp), after removing the "Motie van de leden ... over" prefix, contains one of: ' +
  SELECTION_RULES.map(([k]) => k).join(', ') +
  ' (regular expressions and a short context-exclusion list in text-network-build.mjs).';

// Audited selection precision. The 50 motions were read and judged by an AI assistant (Claude) during
// development, not yet by a person: "is this about housing (dwellings, rent, ownership, mortgages,
// homelessness, construction of homes)?". A team member should repeat the check and update these counts.
// Reproduce the sample with: node scripts/data/text-network-build.mjs --audit=77
const PRECISION_AUDIT = {
  finalRule: {
    sampleSize: 50,
    sampleSeed: 77,
    relevant: 44,
    precision: 0.88,
    falsePositives: [
      'vaccinating homeless people and asylum-centre residents (homeless, residents)',
      'school building stock (onderwijshuisvesting)',
      'emissions of the construction sector (bouwsector)',
      'building new nuclear power plants (bouwen)',
      'nesting provision in the building decree (Besluit bouwwerken leefomgeving)',
      'car-rental constructions (verhuurconstructies, Road Traffic Act)',
    ],
  },
  developmentSample: {
    note: 'First sample (seed 2025) drawn before the exclusion list and the removal of "bewoner"; 43 of 50 relevant (0.86). It motivated the final rule and is not reproducible with the current script.',
  },
  recall: 'Not measured: motions about housing that use none of the keywords are not in the snapshot.',
};

// Variant merges (checked against the corpus) applied after plural folding (term -> canonical term).
const ALIASES = {
  corporatie: 'woningcorporatie',
  corporaties: 'woningcorporatie',
  woningbouwcorporatie: 'woningcorporatie',
  woningcorporaties: 'woningcorporatie',
  daklozen: 'dakloos',
  dakloze: 'dakloos',
  dakloosheid: 'dakloos',
  woningbouwcorporaties: 'woningcorporatie',
  sociale: 'sociaal',
  zorgen: 'zorgen', // verb ("ervoor zorgen dat"), not the noun zorg
  ouderen: 'ouderen',
  oudere: 'ouderen',
  jongeren: 'jongeren',
  jongere: 'jongeren',
  starters: 'starter',
  huizen: 'huis',
  prijzen: 'prijs',
};

// ---------------------------------------------------------------- helpers
const mulberry32 = (a) => () => {
  a |= 0;
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const round = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
const yearOf = (iso) => Number(iso.slice(0, 4));
const periodOf = (year) => CFG.periods.findIndex((p) => year >= p.from && year <= p.to);

function shuffled(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Strip "Motie van de leden X en Y over" and similar prefixes. Returns {body, names} or null.
const PREFIX = /^(?:(?:nader |gewijzigde )*)motie(?: van (?:de leden|het lid|de commissie|het commissielid|de lid))?[\s-]+(.*?)\s+(?:over|inzake|betreffende|ter zake van)\s+(?:over\s+)?/i;
function stripBoilerplate(onderwerp) {
  const t = onderwerp.replace(/\s+/g, ' ').trim();
  const m = t.match(PREFIX);
  if (!m) return null;
  const names = m[1]
    .split(/,| en | c\.s\.?|\./i)
    .flatMap((s) => s.trim().split(/\s+/))
    .filter((w) => /^\p{Lu}/u.test(w))
    .map((w) => w.toLowerCase());
  return { body: t.slice(m[0].length), names };
}

// ---------------------------------------------------------------- Dutch preprocessing
const VOWELS = 'aeou';
function candidateSingulars(t) {
  const out = [];
  const add = (x) => x && x !== t && x.length >= 3 && out.push(x);
  const variants = (b) => {
    add(b);
    if (/([^aeiou])\1$/.test(b)) add(b.slice(0, -1)); // wetten -> wet
    if (b.length >= 3 && VOWELS.includes(b.at(-2)) && !'aeiou'.includes(b.at(-1)) && !'aeiou'.includes(b.at(-3)))
      add(b.slice(0, -1) + b.at(-2) + b.at(-1)); // sociale -> sociaal, hypotheken -> hypotheek
    if (b.endsWith('z')) add(b.slice(0, -1) + 's'); // huizen -> huis
    if (b.endsWith('v')) add(b.slice(0, -1) + 'f');
  };
  if (t.endsWith('heden')) add(t.slice(0, -5) + 'heid'); // mogelijkheden -> mogelijkheid
  if (t.endsWith('n') && t.length > 4) add(t.slice(0, -1)); // gemeenten -> gemeente, jongeren -> jongere
  if (t.endsWith('en') && t.length > 4) variants(t.slice(0, -2)); // woningen -> woning
  if (t.endsWith('e') && t.length > 4) variants(t.slice(0, -1)); // betaalbare -> betaalbaar
  if (t.endsWith('s') && t.length > 4 && !t.endsWith('ss')) variants(t.slice(0, -1)); // starters -> starter
  return out;
}

async function loadStopwords() {
  const raw = await readFile(STOPWORDS, 'utf8');
  return new Set(
    raw
      .split('\n')
      .filter((l) => !l.trim().startsWith('#'))
      .flatMap((l) => l.toLowerCase().split(/\s+/))
      .filter(Boolean),
  );
}

// ---------------------------------------------------------------- statistics
function adjustedRand(a, b) {
  const n = a.length;
  const choose2 = (x) => (x * (x - 1)) / 2;
  const tab = new Map();
  const ra = new Map();
  const rb = new Map();
  for (let i = 0; i < n; i++) {
    const k = `${a[i]}|${b[i]}`;
    tab.set(k, (tab.get(k) ?? 0) + 1);
    ra.set(a[i], (ra.get(a[i]) ?? 0) + 1);
    rb.set(b[i], (rb.get(b[i]) ?? 0) + 1);
  }
  let sumTab = 0;
  for (const v of tab.values()) sumTab += choose2(v);
  let sumA = 0;
  for (const v of ra.values()) sumA += choose2(v);
  let sumB = 0;
  for (const v of rb.values()) sumB += choose2(v);
  const expected = (sumA * sumB) / choose2(n);
  const max = (sumA + sumB) / 2;
  return max === expected ? 1 : (sumTab - expected) / (max - expected);
}
function pairAgreement(a, b) {
  const n = a.length;
  let same = 0;
  let total = 0;
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      total++;
      if ((a[i] === a[j]) === (b[i] === b[j])) same++;
    }
  return same / total;
}

// ---------------------------------------------------------------- main
const manifest = JSON.parse(await readFile(MANIFEST, 'utf8'))['data/raw/tk-motions.json'];
const snapshot = JSON.parse(await readFile(SNAPSHOT, 'utf8'));
const stop = await loadStopwords();

// 1. selection ---------------------------------------------------------------
const names = new Set();
const selected = [];
let noPrefix = 0;
let outOfRange = 0;
for (const r of snapshot) {
  const y = yearOf(r.gestartOp);
  if (y < CFG.fromYear || y > CFG.toYear) {
    outOfRange++;
    continue;
  }
  const s = stripBoilerplate(r.onderwerp);
  if (!s) {
    noPrefix++;
    continue;
  }
  const lower = s.body.toLowerCase();
  if (EXCLUSIONS.test(lower)) continue;
  const hit = SELECTION_RULES.filter(([, re]) => re.test(lower)).map(([k]) => k);
  if (!hit.length) continue;
  s.names.forEach((n) => names.add(n));
  selected.push({ ...r, year: y, body: s.body, hit });
}
// Amended motions ("Gewijzigde motie") repeat the original summary: keep one per cleaned text and year.
const seen = new Set();
const motions = [];
let duplicates = 0;
for (const m of selected) {
  const key = `${m.vergaderjaar}|${m.body.toLowerCase().replace(/[^\p{L}]+/gu, ' ').trim()}`;
  if (seen.has(key)) {
    duplicates++;
    continue;
  }
  seen.add(key);
  motions.push(m);
}

if (process.argv.some((a) => a.startsWith('--audit'))) {
  const auditSeed = Number((process.argv.find((a) => a.startsWith('--audit='))?.split('=')[1]) ?? CFG.seed);
  const rng = mulberry32(auditSeed);
  shuffled(motions, rng)
    .slice(0, 50)
    .forEach((m, i) => console.log(`${i + 1}\t${m.nummer}\t${m.hit.join('+')}\t${m.onderwerp}`));
  console.log(`\nselected=${motions.length} candidates=${snapshot.length} noPrefix=${noPrefix} duplicates=${duplicates}`);
  process.exit(0);
}

// 2. tokenise ----------------------------------------------------------------
function tokens(m) {
  const cleaned = m.body.replace(/\b(?:motie|amendement)-\p{L}+/giu, ' ').replace(/\([^)]*\)/g, ' ');
  const out = [];
  for (const w of cleaned.matchAll(/\p{L}+/gu)) {
    const lower = w[0].toLowerCase();
    // Capitalised mid-sentence tokens that are also submitter names are dropped (MP names).
    if (w.index > 0 && /^\p{Lu}/u.test(w[0]) && names.has(lower)) continue;
    if (lower.length < 3 || stop.has(lower)) continue;
    out.push(lower);
  }
  return out;
}
const rawTokens = motions.map(tokens);

// 3. fold plurals and variants (only towards forms attested in the corpus) -------------
const rawDf = new Map();
for (const ts of rawTokens) for (const t of new Set(ts)) rawDf.set(t, (rawDf.get(t) ?? 0) + 1);
const foldCache = new Map();
function fold(t) {
  if (foldCache.has(t)) return foldCache.get(t);
  let cur = t;
  for (let i = 0; i < 4; i++) {
    const next = ALIASES[cur] ?? candidateSingulars(cur).find((c) => rawDf.has(c) || stop.has(c));
    if (!next || next === cur) break;
    cur = next;
  }
  foldCache.set(t, cur);
  return cur;
}
const docs = rawTokens.map((ts) => new Set(ts.map(fold).filter((t) => !stop.has(t))));
const foldTable = {};
for (const [t, c] of foldCache) if (t !== c) (foldTable[c] ??= []).push(t);

// 4. counts, NPMI edges ------------------------------------------------------------
const N = docs.length;
const df = new Map();
for (const d of docs) for (const t of d) df.set(t, (df.get(t) ?? 0) + 1);
const vocab = [...df.entries()].filter(([, c]) => c >= CFG.minDocFreq).map(([t]) => t).sort();
const vocabSet = new Set(vocab);
const cooc = new Map();
for (const d of docs) {
  const ts = [...d].filter((t) => vocabSet.has(t)).sort();
  for (let i = 0; i < ts.length; i++)
    for (let j = i + 1; j < ts.length; j++) {
      const k = `${ts[i]}\t${ts[j]}`;
      cooc.set(k, (cooc.get(k) ?? 0) + 1);
    }
}
let candidates = [];
for (const [k, c] of cooc) {
  if (c < CFG.minCooc) continue;
  const [a, b] = k.split('\t');
  const pxy = c / N;
  const pmi = Math.log(pxy / ((df.get(a) / N) * (df.get(b) / N)));
  const npmi = pmi / -Math.log(pxy);
  if (npmi >= CFG.minNpmi) candidates.push({ source: a, target: b, weight: npmi, count: c });
}
// keep an edge only if it is in the top-K strongest of at least one endpoint
const byNode = new Map();
for (const e of candidates)
  for (const n of [e.source, e.target]) (byNode.get(n) ?? byNode.set(n, []).get(n)).push(e);
const keep = new Set();
for (const es of byNode.values())
  es.sort((x, y) => y.weight - x.weight || x.source.localeCompare(y.source)).slice(0, CFG.topKPerNode).forEach((e) => keep.add(e));
let edges = candidates.filter((e) => keep.has(e));

// largest connected component only
{
  const g = new Graph({ type: 'undirected' });
  for (const e of edges) {
    for (const n of [e.source, e.target]) if (!g.hasNode(n)) g.addNode(n);
    g.addEdge(e.source, e.target);
  }
  const comp = new Map();
  let best = [];
  for (const n of g.nodes()) {
    if (comp.has(n)) continue;
    const stack = [n];
    const members = [];
    comp.set(n, true);
    while (stack.length) {
      const x = stack.pop();
      members.push(x);
      for (const y of g.neighbors(x)) if (!comp.has(y)) (comp.set(y, true), stack.push(y));
    }
    if (members.length > best.length) best = members;
  }
  const inBest = new Set(best);
  edges = edges.filter((e) => inBest.has(e.source) && inBest.has(e.target));
}
edges.sort((a, b) => b.weight - a.weight || a.source.localeCompare(b.source) || a.target.localeCompare(b.target));
const nodeIds = [...new Set(edges.flatMap((e) => [e.source, e.target]))].sort();

// 5. Louvain with fixed seeds, stability ---------------------------------------------------
const graph = new Graph({ type: 'undirected' });
nodeIds.forEach((n) => graph.addNode(n));
edges.forEach((e) => graph.addEdge(e.source, e.target, { weight: e.weight }));
const runLouvain = (seed) =>
  louvain.detailed(graph, { rng: mulberry32(seed), getEdgeWeight: 'weight', resolution: CFG.resolution });
const main = runLouvain(CFG.seed);
const labelsOf = (res) => nodeIds.map((n) => res.communities[n]);
const mainLabels = labelsOf(main);
const aris = [];
const agree = [];
const counts = [];
for (let i = 1; i <= CFG.stabilityRuns; i++) {
  const r = runLouvain(CFG.seed + 1000 * i);
  aris.push(adjustedRand(mainLabels, labelsOf(r)));
  agree.push(pairAgreement(mainLabels, labelsOf(r)));
  counts.push(r.count);
}
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const stability = {
  runs: CFG.stabilityRuns,
  meanAdjustedRandIndex: round(mean(aris), 3),
  minAdjustedRandIndex: round(Math.min(...aris), 3),
  meanPairAgreement: round(mean(agree), 3),
  communityCountRange: [Math.min(...counts), Math.max(...counts)],
};

// renumber communities by size (desc), ties by anchor term
const members = new Map();
for (const n of nodeIds) (members.get(main.communities[n]) ?? members.set(main.communities[n], []).get(main.communities[n])).push(n);
const order = [...members.entries()]
  .map(([raw, ns]) => ({ raw, ns: ns.sort((a, b) => df.get(b) - df.get(a) || a.localeCompare(b)) }))
  .sort((a, b) => b.ns.length - a.ns.length || a.ns[0].localeCompare(b.ns[0]));
const commOf = new Map();
order.forEach((c, i) => c.ns.forEach((n) => commOf.set(n, i)));

if (process.argv.includes('--top')) console.error([...df.entries()].sort((a, b) => b[1] - a[1]).slice(0, 150).map(([t, c]) => `${t}:${c}`).join(' '));
if (process.argv.includes('--folds'))
  console.error(Object.entries(foldTable).filter(([c]) => vocabSet.has(c)).map(([c, v]) => `${c} <- ${v.join(',')}`).join('\n'));
if (process.argv.includes('--top')) console.error('mean terms per motion', (docs.reduce((a, d) => a + d.size, 0) / N).toFixed(2));
console.error(`corpus ${N}; vocab ${vocab.length}; candidate edges ${candidates.length}; kept ${edges.length}; nodes ${nodeIds.length}; communities ${order.length}; modularity ${main.modularity.toFixed(3)}`);
// 6. glossary (AI-drafted, to be checked) ------------------------------------------------------------------
const glossary = JSON.parse(await readFile(GLOSSARY, 'utf8'));
const missingGloss = nodeIds.filter((n) => !glossary.terms[n]);
const missingLabels = order.filter((c) => !glossary.communityLabels[c.ns[0]]);
if (missingGloss.length || missingLabels.length) {
  console.error('Glossary incomplete.');
  if (missingGloss.length) console.error('Missing term glosses:\n' + missingGloss.map((n) => `  "${n}": "",`).join('\n'));
  if (missingLabels.length)
    console.error(
      'Missing community labels (key = most frequent term):\n' +
        missingLabels.map((c) => `  "${c.ns[0]}": "",   // ${c.ns.slice(0, 12).join(', ')}`).join('\n'),
    );
  process.exit(1);
}

// 7. layout (d3-force, deterministic) -------------------------------------------------------
const R = 160;
const anchors = order.map((_, i) => ({
  x: order.length === 1 ? 0 : R * Math.cos((2 * Math.PI * i) / order.length),
  y: order.length === 1 ? 0 : R * Math.sin((2 * Math.PI * i) / order.length),
}));
const simNodes = nodeIds.map((id) => ({ id, c: commOf.get(id) }));
const simLinks = edges.map((e) => ({ source: e.source, target: e.target, w: e.weight }));
const sim = forceSimulation(simNodes)
  .randomSource(mulberry32(CFG.seed))
  .force('link', forceLink(simLinks).id((d) => d.id).distance((l) => 70 * (1.15 - l.w)).strength((l) => 0.2 + 0.6 * l.w))
  .force('charge', forceManyBody().strength(-110))
  .force('collide', forceCollide(16))
  .force('x', forceX((d) => anchors[d.c].x).strength(0.07))
  .force('y', forceY((d) => anchors[d.c].y).strength(0.07))
  .stop();
for (let i = 0; i < CFG.layoutTicks; i++) sim.tick();
const xs = simNodes.map((n) => n.x);
const ys = simNodes.map((n) => n.y);
const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
const half = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
const pos = new Map(simNodes.map((n) => [n.id, { x: (n.x - cx) / half, y: (n.y - cy) / half }]));

// 8. per-node statistics -----------------------------------------------------------------------
const periodTotals = CFG.periods.map(() => 0);
motions.forEach((m) => periodTotals[periodOf(m.year)]++);
const outcome = (m) => {
  if (m.besluiten.some((b) => b === 'Stemmen - aangenomen')) return 'adopted';
  if (m.besluiten.some((b) => b === 'Stemmen - verworpen')) return 'rejected';
  return 'other';
};
const stats = new Map(
  nodeIds.map((n) => [n, { byPeriod: CFG.periods.map(() => 0), parties: new Map(), adopted: 0, rejected: 0 }]),
);
const commPeriod = order.map(() => CFG.periods.map(() => 0));
motions.forEach((m, i) => {
  const p = periodOf(m.year);
  const o = outcome(m);
  const parties = [...new Set(m.indieners.map((a) => a.fractie).filter(Boolean))];
  const comms = new Set();
  for (const t of docs[i]) {
    const s = stats.get(t);
    if (!s) continue;
    s.byPeriod[p]++;
    if (o === 'adopted') s.adopted++;
    if (o === 'rejected') s.rejected++;
    for (const f of parties) s.parties.set(f, (s.parties.get(f) ?? 0) + 1);
    comms.add(commOf.get(t));
  }
  for (const c of comms) commPeriod[c][p]++;
});

const nodes = nodeIds.map((id) => {
  const s = stats.get(id);
  const decided = s.adopted + s.rejected;
  const top = [...s.parties.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 3);
  const total = df.get(id);
  return {
    id,
    term: id,
    gloss: glossary.terms[id],
    community: commOf.get(id),
    df: total,
    byPeriod: s.byPeriod,
    parties: top.map(([party, n]) => ({ party, n, share: round(n / total, 3) })),
    adoptedShare: decided ? round(s.adopted / decided, 3) : null,
    x: round(pos.get(id).x, 4),
    y: round(pos.get(id).y, 4),
  };
});

// Motions per submitting party (main or co-submitter) in the whole corpus, to read party shares against.
const partyCounts = new Map();
for (const m of motions) for (const f of new Set(m.indieners.map((a) => a.fractie).filter(Boolean))) partyCounts.set(f, (partyCounts.get(f) ?? 0) + 1);
const partyMotionCounts = Object.fromEntries([...partyCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12));
const decidedAll = motions.map(outcome);
const meta = {
  title: 'How the Tweede Kamer talks about housing: term co-occurrence in motions',
  source: manifest.source,
  snapshotSha256: manifest.sha256,
  snapshotRetrievedAtUtc: manifest.retrievedAtUtc,
  corpusSize: N,
  candidateRowsInSnapshot: snapshot.length,
  dateRange: [motions.map((m) => m.gestartOp.slice(0, 10)).sort()[0], motions.map((m) => m.gestartOp.slice(0, 10)).sort().at(-1)],
  selectionRule: SELECTION_RULE_TEXT,
  precisionAudit: PRECISION_AUDIT,
  partyMotionCounts,
  duplicatesRemoved: duplicates,
  periods: CFG.periods.map((p, i) => ({ label: p.label, motions: periodTotals[i] })),
  thresholds: {
    minDocFreq: CFG.minDocFreq,
    minCooccurrence: CFG.minCooc,
    minNpmi: CFG.minNpmi,
    topKPerNode: CFG.topKPerNode,
    associationMeasure: 'normalised pointwise mutual information (NPMI), documents = motions',
  },
  louvain: { seed: CFG.seed, resolution: CFG.resolution },
  layout: { engine: 'd3-force (Node, deterministic)', ticks: CFG.layoutTicks, range: [-1, 1] },
  nodeCount: nodes.length,
  edgeCount: edges.length,
  communityCount: order.length,
  modularity: round(main.modularity, 3),
  stability,
  adoptedShareOfDecided: round(decidedAll.filter((o) => o === 'adopted').length / decidedAll.filter((o) => o !== 'other').length, 3),
  communities: order.map((c, i) => ({
    id: i,
    label: glossary.communityLabels[c.ns[0]],
    size: c.ns.length,
    topTerms: c.ns.slice(0, 6),
    motionsByPeriod: commPeriod[i],
    shareByPeriod: commPeriod[i].map((v, p) => round(v / periodTotals[p], 3)),
  })),
  generatedBy: 'scripts/data/text-network-build.mjs',
};

const out = { meta, nodes, edges: edges.map((e) => ({ source: e.source, target: e.target, weight: round(e.weight, 3), count: e.count })) };
const json = JSON.stringify(out);
if (/NaN|Infinity/.test(json)) throw new Error('NaN or Infinity in output');
await mkdir(dirname(OUT), { recursive: true });
const pretty = `{\n"meta": ${JSON.stringify(meta, null, 1)},\n"nodes": [\n${nodes.map((n) => JSON.stringify(n)).join(',\n')}\n],\n"edges": [\n${out.edges.map((e) => JSON.stringify(e)).join(',\n')}\n]\n}\n`;
await writeFile(OUT, pretty);

// ---------------------------------------------------------------- console report
console.log(`snapshot rows ${snapshot.length}; no prefix ${noPrefix}; out of range ${outOfRange}; selected ${selected.length}; duplicates ${duplicates}; corpus ${N}`);
console.log(`vocab (df>=${CFG.minDocFreq}) ${vocab.length}; candidate edges ${candidates.length}; kept ${edges.length}; nodes ${nodes.length}`);
console.log(`communities ${order.length}, modularity ${meta.modularity}`);
order.forEach((c, i) => console.log(`  ${i} [${c.ns.length}] ${glossary.communityLabels[c.ns[0]]}: ${c.ns.slice(0, 10).join(', ')}`));
console.log('stability', JSON.stringify(stability));
console.log(`wrote ${OUT} (${(Buffer.byteLength(pretty) / 1024).toFixed(1)} KB)`);
