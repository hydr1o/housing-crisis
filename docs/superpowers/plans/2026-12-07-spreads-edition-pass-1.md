# Spreads edition, pass 1 (static spreads) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild `index.html` as the spreads edition: all eleven visuals of the editor's plan as static two-page spreads on real data, ready for the final presentation on Monday 14 December 2026.

**Architecture:** The current seven-figure story moves to `story.html` unchanged. The new `index.html` is a column of full-screen spreads (text page left, visual page right) drawn by `src/spreads/`, one module per visual. Each visual has a build module in `scripts/data/spreads/` that turns snapshots (`data/raw`) and checked manual figures (`data/manual`) into `public/data/vN.json`; node tests pin the numbers before any chart is drawn. Existing story charts are reused in the spreads they belong to.

**Tech Stack:** Vite 8, TypeScript (strict), D3 v7, the night theme (`src/story/night.css`, `night/tokens.css`), WebEyeTrack gaze notes (`src/story/tabs.ts`), Node 26 (`node --test`).

**Spec:** `docs/superpowers/specs/2026-12-07-spreads-edition-design.md`, which argues from `docs/superpowers/specs/final-visual-plan.md` (the editor's plan). Read both.

## Global Constraints

- Work on branch `spreads-edition`. Never push. Commit subjects are imperative, lower case, no prefix (`add the construction spreads`).
- British English, no em dashes, typographic quotes, sentence case. Comments give a reason, never restate the line.
- Every number on a page comes from `public/data/*.json`, through a chart or a `data-fact` span. Manual figures enter only through `data/manual/*.json` (Task 2). No invented or mock number anywhere.
- If a test that encodes a figure from the editor's plan fails because the data says otherwise, the data wins: change the test to the data's value with a comment naming the plan's figure, change the text to match, and list it in the task's commit message.
- A manual figure with `"status": "pending"` renders with its value and the class `is-pending` (dotted underline, title "Source not yet checked"); its Data tab says which source is pending.
- Cross-cutting checks from the editor's plan: 384,000 (4.6%) everywhere; "permitted but not finished", never "never built"; no "15–25 m²"; every EU or international comparison labelled "proxy" in its title or subtitle; trade-press grid figures labelled "trade press"; no forecast end date in pass 1 except the official range, attributed.
- One y-scale per chart (no dual axis); two measures of different scale go in stacked panels on a shared x-axis.
- Colours: only the night tokens through the semantic variables in `src/story/base.css` (`--price`, `--income`, `--cpi`, `--private`, `--owner`, `--muted-mark`, `--r1`, `--r2`, `--ink`, `--land`) and the map ramp in `night/tokens.css`. A new colour becomes a token in `night/tokens.css` and passes `node <dataviz skill>/scripts/validate_palette.js "<hexes>" --mode dark` against `#0a080d` before use.
- Charts follow `src/story/charts.ts`: `frame()` for the SVG, `showTip`/`hideTip` hover on every mark, an `aria-label` that states the reading, ticks at 12px.
- Every chart sits in a `figure.viz[data-gaze]` with notes tabs Data, Method, Reading; those three paragraphs are the blueprint's data, method and interpretation paragraphs, so write them to that standard.
- `npm run data:fetch` and `npm run data:build` stay deterministic; build reads only `data/raw` and `data/manual`.
- Dev server: `.claude/launch.json` configuration `housing-crisis-vis` (port 5174). Do not start the webcam.
- The spread check (used by every task): in the browser pane at `http://localhost:5174/`, run

  ```js
  ({
    charts: [...document.querySelectorAll('#IDS .chart')].map((c) => [c.id, c.querySelectorAll(':scope > svg, :scope > canvas').length]),
    unknownFacts: [...document.querySelectorAll('[data-fact]')].filter((e) => e.textContent === '?').map((e) => e.dataset.fact),
    overflow: document.documentElement.scrollWidth > innerWidth,
  })
  ```

  with `#IDS` replaced by the task's spread ids (`#v2, #v2b`). Pass: every chart count is 1, `unknownFacts` is empty, `overflow` is false, and `read_console_messages` with `onlyErrors` shows nothing new. Run it at 1440 by 900 and at the mobile preset (375 wide), and look at a screenshot of each spread at both sizes for label collisions.

## Review Focus

1. **Phone width (375px).** Spreads stack text then visual, nothing scrolls sideways, year ticks and end labels do not collide (the old figure 1 did). Pinned by the spread check at 375 in every task.
2. **Arrow keys inside notes tabs.** Left and Right arrows in a tablist switch tabs and never move spreads; Up and Down only jump spreads when the current spread is fully scrolled. Pinned in Task 1, step 6.
3. **A data file that fails to load.** The other spreads still draw, and the affected figure shows its notes and an empty chart, not a thrown page. Pinned in Task 1, step 6 (block one file and reload).
4. **Municipal mergers.** 2013 and 2020 prices on 2025 boundaries leave some municipalities without a value; they must draw as "no data" and be counted in the Method tab, never as zero. Pinned by `v9.test.mjs` (`unmatched` count) in Task 8.
5. **Resize.** Redrawing after a width change leaves exactly one SVG per chart and gaze notes still open. Pinned in Task 1, step 6 (resize then spread check).

---

### Task 1: Spreads shell with the seven existing figures

**Files:**
- Move: `index.html` to `story.html` (`git mv`, content unchanged)
- Create: `index.html`, `src/spreads/main.ts`, `src/spreads/nav.ts`, `src/spreads/spreads.css`, `src/spreads/types.ts`
- Create: `src/story/facts.ts`
- Modify: `src/story/main.ts` (import `fillFacts` and `FMT` from `./facts`), `src/story/charts.ts` (export `frame` and `spread`)

**Interfaces:**
- Produces:
  - `fillFacts(data: Record<string, unknown>): void` in `src/story/facts.ts`, moved from `story/main.ts`, extended: when the resolved value is an object with a `value` key, print `value` with the format, and when its `status` is `"pending"` add class `is-pending` and `title="Source not yet checked"`.
  - `export function frame(el, height, m?)` and `export function spread(ys, gap)` in `src/story/charts.ts` (signatures unchanged).
  - `setupNav(): void` in `src/spreads/nav.ts`.
  - In `src/spreads/main.ts`: `const FILES` (the story's eight files plus `v1` to `v11` as `data/vN.json`), `interface Data` (story types plus `V1` to `V11` from `./types`), and `const VISUALS: [string, (d: Partial<Data>) => void][]`. Each later task appends one entry `['v2', drawV2]` and imports `drawVN` from `./vN`. A missing file leaves its key undefined; `draw()` runs every entry in its own try/catch, as `story/main.ts` does.
  - Spread markup, used by every later task:

    ```html
    <section class="sp" id="v2" data-chapter="Background and prerequisites" data-title="Construction of the Netherlands" aria-labelledby="v2-h">
      <div class="page page--text"><p class="runhead">Background and prerequisites, 2</p><h2 id="v2-h">…</h2>…</div>
      <div class="page page--visual"><figure class="viz" id="fig-v2-build" data-gaze="fig-v2-build">…</figure></div>
    </section>
    <section class="sp sp--wide" id="v2b" data-part-of="v2" aria-label="…"><div class="page page--visual">…</div></section>
    ```

    Figure ids are `fig-vN-<name>`, chart containers `chart-vN-<name>`, legends `legend-vN-<name>`.

- [ ] **Step 1: Branch and move the story**

```bash
git switch -c spreads-edition
git mv index.html story.html
```

- [ ] **Step 2: Extract `fillFacts` and export the chart furniture**

Move `ORD`, `FMT` and `fillFacts` from `src/story/main.ts` to `src/story/facts.ts` with the pending extension above; `story/main.ts` imports them. Add `export` to `frame` and `spread` in `src/story/charts.ts`.

Run: `npm run build`
Expected: exit 0, no TypeScript errors.

- [ ] **Step 3: Write `index.html`**

Head as in `story.html` (fonts, `base.css`, `story.css`, `night.css`) plus `./src/spreads/spreads.css`; the folio strip; a contents spread `<section class="sp sp--contents" id="contents">` holding the title "The Country That Ran Out of Room", the reading-mode note from `story.html`, and an empty `<nav class="toc" aria-label="Contents"></nav>`; the `#tip` element; `<script type="module" src="/src/spreads/main.ts">`. Then these spreads, in plan order, each with the existing figure markup and notes copied from `story.html` (ids renamed to the pattern above) and the story's own paragraphs as a first text page:

| Spread | Existing figure(s) | Draw call |
| --- | --- | --- |
| `v2` | figure 2, homes built | `drawBuilding` |
| `v5` | figure 7, Europe (title gains "proxy") | `drawEurope` |
| `v6` | figure 1, prices and years of income | `drawPrices`, `drawRatio` |
| `v7` | figure 6, tenure tree and shares | `drawTreemap`, `drawShares` |
| `v8b` | figure 5, text network (rent law spread) | `textNetText`, `drawTextNet` |
| `v9` | figure 3 map and provinces, figure 4 moves network | `drawMap`, `drawProvinces`, `drawNetwork` |

Builder's call, recorded in the spec's spirit: visual 8 gets a second spread `v8b` because the editor's plan gives the 2024 rent law its own text page and four charts.

End with the coda from `story.html`, its links extended to `story.html` ("the seven-figure story") and `blueprint.html`.

- [ ] **Step 4: Write `src/spreads/main.ts` and `src/spreads/nav.ts`**

`main.ts` follows `story/main.ts`: `setupTabs()`, fetch `FILES` in parallel, `fillFacts`, `await document.fonts.ready`, `draw()`, redraw on width change (200 ms debounce). Until each visual has its own module, `VISUALS` holds inline entries for the table above.

`setupNav()`:
- builds the contents list from `section.sp[data-title]` (skipping `[data-part-of]`), grouped under `data-chapter` headings, each item a link to `#vN` with the visual number;
- at `(min-width: 900px)` only: `PageDown` and `ArrowDown` scroll to the next `section.sp` when the current spread's bottom is within 4px of the viewport bottom (otherwise the browser scrolls as usual); `PageUp` and `ArrowUp` mirror that with the top edge; the current spread is the one containing the viewport's vertical centre;
- ignores keys with a modifier, inside `[role=tablist]`, or in `input, textarea, select, [contenteditable]`;
- scrolls with `behavior: 'auto'` under `prefers-reduced-motion: reduce`, otherwise `'smooth'`.

- [ ] **Step 5: Write `src/spreads/spreads.css`**

At `(min-width: 900px)`: `html { scroll-snap-type: y proximity }`; `.sp` is a two-column grid (`minmax(0, 5fr) minmax(0, 7fr)`), `min-height: 100vh`, `scroll-snap-align: start`, a hairline between pages in `var(--rule)`; `.sp--wide` is one column; the text page caps its measure at 65ch. Below 900px: normal flow, text page then visual page, no snap. `.runhead` uses the `.viz-no` style. `.is-pending` gets a dotted underline in `var(--ink-3)`. Print: each `.sp` breaks after, `min-height: auto`, the reading-mode note and gaze button hidden. Spacing from the night tokens (`--space-*`, `--section-gap*`) only.

- [ ] **Step 6: Verify the shell**

Run: `npm run build` → exit 0.
Start the preview (`housing-crisis-vis`) and run the spread check with `#v2, #v5, #v6, #v7, #v8b, #v9` at 1440 by 900 and 375. Then:
- Press `PageDown` from the contents spread: lands on `#v2`. Focus a notes tab in `#v6` and press `ArrowRight`: the tab changes, the spread does not.
- Resize the pane from 1440 to 1100 wide, wait 300 ms, rerun the spread check: still one SVG per chart. Click a Data tab: the notes open.
- Rename `public/data/tenure.json` to `tenure.json.off`, reload, confirm the other spreads draw and the console shows only the tenure error; rename it back.
- Open `http://localhost:5174/story.html`: the story renders as before.

- [ ] **Step 7: Commit**

```bash
git add -A index.html story.html src/spreads src/story/facts.ts src/story/main.ts src/story/charts.ts
git commit -m "add the spreads shell with the seven existing figures"
```

---

### Task 2: Manual figures with sources

**Files:**
- Create: `scripts/data/manual.mjs`, `scripts/data/manual.test.mjs`, `data/manual/*.json` (list below)
- Modify: `scripts/data/lib.mjs` (add `readManual`), `package.json` (scripts `data:manual`, `test`)

**Interfaces:**
- Produces:
  - Manual file shape (one file per source):

    ```json
    {
      "source": "Primos 2026 (ABF Research for the Ministry of VRO)",
      "url": "https://…",
      "retrieved": "2026-12-08",
      "label": null,
      "figures": {
        "shortage": { "value": 384000, "unit": "homes", "period": "2026", "locator": "p. 7, table 2.1", "status": "verified" }
      }
    }
    ```

    `label` is `null`, `"trade press"` or `"estimate"`. `value` is a number, a `[low, high]` pair, or an array of `{ "period": string, "value": number }`. `status` is `"verified"` (the implementer opened the source and found the figure at `locator`) or `"pending"`.
  - `validateManual(obj: object, file: string): void` exported from `scripts/data/manual.mjs`; throws `Error(\`${file}: figure ${key} needs ${field}\`)` or `Error(\`${file}: status must be verified or pending, got ${status}\`)`.
  - Running `node scripts/data/manual.mjs` validates every `data/manual/*.json` and records each in `data/raw/MANIFEST.json` as `manual-<name>` with `file`, `source`, `retrieved`, `manual: true`, `bytes`, `sha256`.
  - `readManual(name: string): object` in `lib.mjs` returns `readRaw(\`manual-${name}\`)` (same checksum guard). `rawInfo('manual-<name>')` works for the Data tabs.
  - Build modules emit a manual figure as `{ value, status, source, label }`, which `fillFacts` (Task 1) understands. Its type goes in `src/spreads/types.ts`: `export interface ManualFigure { value: number | [number, number] | { period: string; value: number }[]; status: 'verified' | 'pending'; source: string; label: string | null }`.

- [ ] **Step 1: Write the failing test** `scripts/data/manual.test.mjs`

```js
test('validateManual accepts a verified figure', () => {
  assert.doesNotThrow(() => validateManual(GOOD, 'x.json'))
})
test('validateManual rejects a figure without a locator', () => {
  assert.throws(() => validateManual(withoutLocator, 'x.json'), /x\.json: figure shortage needs locator/)
})
test('validateManual rejects an unknown status', () => {
  assert.throws(() => validateManual(withStatus('guess'), 'x.json'), /status must be verified or pending, got guess/)
})
test('every file in data/manual validates and is in the manifest', () => {
  for (const f of manualFiles()) assert.doesNotThrow(() => readManual(f))
})
test('the shortage is 384,000 at 4.6% wherever it appears', () => {
  const p = readManual('primos-2026').figures
  assert.equal(p.shortage.value, 384000)
  assert.equal(p.shortagePct.value, 4.6)
})
```

- [ ] **Step 2: Run it to see it fail**

Add `"test": "node --test \"scripts/data/**/*.test.mjs\""` and `"data:manual": "node scripts/data/manual.mjs"` to `package.json`, and prepend `node scripts/data/manual.mjs && ` to `data:build`.
Run: `npm test`
Expected: FAIL, cannot find module `./manual.mjs`.

- [ ] **Step 3: Implement `manual.mjs`, `readManual`, and the manual files**

Values come from the editor's plan; the sources are the group's research files (`docs/research/Grid and nitrogen housing data.md` and `docs/research/reactions-per-listing.md` once Dodo adds them) and the publications named. Mark a figure `verified` only after opening the source and recording the page or table in `locator`; everything else stays `pending` with the source the plan names.

| File | Figures (keys and the plan's values) |
| --- | --- |
| `below-sea-level.json` | `share` (share of land below sea level; find the PBL or Rijkswaterstaat figure; the plan gives none, so the figure stays out of the page until verified) |
| `primos-2026.json` | `shortage` 384000, `shortagePct` 4.6, `healthyPct` 2, `searching` 427000, `free` 43000, `endRange` [2031, 2034] (with the ministry) |
| `woon-2024.json` | `adultsStuck` 10 (% of adults who want to move and cannot find a home), `youngStuck` 26.5, `youngStuck2018` 7.7, `provinces` series (Flevoland, Noord-Holland, Utrecht ≈ 33; Zeeland ≈ 12.5) |
| `kences-2026.json` | `studentShortage` 20200 |
| `nitrogen-timeline.json` | `events`: the seven dated events of visual 3, `locator` the ECLI or Staatsblad reference |
| `aerius-2026.json` | `threshold` 0.005, `planned` 1, `average` 1305 (mol/ha/year) |
| `eib-2025.json` | `under0005` 36, `under01` 78, `unpermittable` 9500, `assessment` 45300, `freedAt1mol` 96, `impactMax` 9 |
| `bouwend-nederland-2025.json` | `blocked` 244000, `blockedValue` 93.5 (€ bn); `label` "estimate" |
| `ipo-2025.json` | `nitrogenShare` 50 (more than), `target` 999029, `within5km` series (Gelderland 80, Noord-Brabant 80, Zuid-Holland 41, Noord-Holland 42), `gridShare` 30 (more than), `gridAt2027` 120000 |
| `lan-2026.json` | `offtakeRequests`, `offtakeMW`, `feedInRequests`, `tennetOfftake`, `tennetFeedIn` series 2022 to 30 Jun 2026; `smallConnections` series (104,000 to 110,000 a year; 53,245 in H1 2026) |
| `grid-operators-2026.json` | `label` "trade press"; `enexis` {registered 140000, connectable 54000, waiting 86000}, `stedin` {registered 270000, connectable 253000, waiting 24400}, `registeredAll` 600000 |
| `grid-timeline.json` | `events`: the eleven dated events of visual 4 |
| `allocation-2026.json` | `amsterdamWait` [10, 12] years, `utrechtResponses` 671, `turnover` [4, 5] per 100 social homes a year (CBS 86286 holds no turnover, so this needs the allocation reports or Aedes) |
| `pararius-2026.json` | `reactions` series: Q1 2021 8, Q1 2023 33, Q1 2025 46, Q1 2026 25, Q3 2026 23, plus every quarter the research file fills |
| `rent-law-2024.json` | `pointsCap` 186, `midRentHomes` 300000 (ministry, pending), `lawDate` "2024-07-01" |
| `markermeer.json` | `area` 700 (km², pending the Rijkswaterstaat figure) |

City populations are not manual: Task 9 reads them from CBS 86165.

- [ ] **Step 4: Run the tests**

Run: `npm run data:manual && npm test`
Expected: PASS, and `data/raw/MANIFEST.json` has one `manual-*` entry per file.

- [ ] **Step 5: Commit**

```bash
git add scripts/data/manual.mjs scripts/data/manual.test.mjs scripts/data/lib.mjs data/manual data/raw/MANIFEST.json package.json
git commit -m "add checked manual figures with sources to the data pipeline"
```

---

### Task 3: Snapshot the new sources

**Files:**
- Modify: `scripts/data/fetch.mjs`, `scripts/data/lib.mjs`, `scripts/data/build.mjs`
- Create: `scripts/data/spreads-build.mjs`, `scripts/data/snapshots.test.mjs`
- Create (by running fetch): the new `data/raw/*.json`

**Interfaces:**
- Produces:
  - In `lib.mjs`, moved from `build.mjs` and exported: `round(v, d = 1)`, `byYear(rows, key, field)`, `sources(...names)`, `jsonstat(d)` (the JSON-stat flattener), `EU27` (array of codes). `build.mjs` imports them; its outputs stay byte-identical.
  - `scripts/data/spreads-build.mjs`: imports `buildVN` from `./spreads/vN.mjs` for each visual that exists and calls `writeOut('vN', buildVN())`. Appended to `data:build`.
  - Snapshot names (later tasks read exactly these):

| Name | Source and filter |
| --- | --- |
| `cbs-85728ENG-input-prices` | monthly input price index, materials and wages (topic keys as listed for 85728ENG in `datasets.html`) |
| `cbs-86098ENG-permits-starts-completions` | monthly, the Netherlands, permits, starts and completions of homes (keys as in `datasets.html` line 322) |
| `cbs-86260NED-lead-times` | `Gebruiksfunctie eq 'A045364'`, the Netherlands, all dwelling types |
| `cbs-86084NED-new-homes` | `BewoningWoonruimte eq 'T001697' and Huishoudenskenmerken eq '10000' and RegioS eq 'NL01'` |
| `cbs-80334ENG-building-costs` | yearly rows only |
| `cbs-86211NED-land-use` | 2022, the Netherlands, provinces and municipalities |
| `cbs-86030NED-households-forecast` | the `select` list in `datasets.html` |
| `cbs-85616NED-homeless` | all rows |
| `cbs-86286NED-vacancy-owner` | Netherlands and provinces |
| `cbs-70675ENG-rent-increase` | all rows |
| `cbs-83163ENG-rent-by-type` | all rows |
| `cbs-83162ENG-rent-by-region` | all rows |
| `cbs-85949NED-housing-burden` | `Regiokenmerken eq 'NL01' and Woningkenmerken eq 'T001100'` |
| `cbs-86165NED-area-gm` | Netherlands and municipalities: land area and population density (`pick` the topics starting `OppervlakteLand` and `Bevolkingsdichtheid`) and population |
| `eurostat-tps00003` | `tps00003?format=JSON&lang=EN` |
| `eurostat-ilc_lvho05a` | `unit=PC&age=TOTAL&sex=T&incgrp=TOTAL` |
| `eurostat-ilc_lvho07a` | `unit=PC&age=TOTAL&sex=T&rskpovth=TOTAL` |
| `ecb-mir-mortgage` | `https://data-api.ecb.europa.eu/service/data/MIR/M.NL+U2.B.A2C.A.R.A.2250.EUR.N?format=jsondata` |
| `oecd-price-to-income` | OECD analytical house prices (`OECD.ECO.MPD`, `DSD_AN_HOUSE_PRICES@DF_HOUSE_PRICES`): read the dataflow structure first for the dimension order and the price-to-income measure code; if there is none or the API refuses, skip the job and say so in the commit message (Task 5 then drops the panel) |

- [ ] **Step 1: Write the failing test** `scripts/data/snapshots.test.mjs`

```js
for (const name of NEW_SNAPSHOTS)
  test(`${name} is snapshotted with rows`, () => {
    const rows = readRaw(name)
    assert.ok((Array.isArray(rows) ? rows.length : Object.keys(rows.value ?? rows).length) > 0)
  })
test('build.mjs outputs are unchanged by the move to lib.mjs', () => {
  for (const f of ['affordability', 'building', 'map', 'tenure', 'europe']) assert.equal(sha(`public/data/${f}.json`), BEFORE[f])
})
```

`BEFORE` holds the five checksums taken with `sha256sum public/data/*.json` before any change.

- [ ] **Step 2: Run it to see it fail**

Run: `npm test`
Expected: FAIL, `no snapshot cbs-85728ENG-input-prices: run npm run data:fetch first`.

- [ ] **Step 3: Add the jobs, move the helpers, fetch**

Run `node scripts/data/fetch.mjs <part of the name>` once per new snapshot (for example `node scripts/data/fetch.mjs 85728ENG`; the argument matches substrings), so existing snapshots are not refetched.

- [ ] **Step 4: Run the tests**

Run: `npm run data:build && npm test`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add scripts/data data/raw package.json
git commit -m "snapshot the sources the spreads need"
```

---

### Task 4: Visual 2, construction (spreads `v2`, `v2b`)

**Files:**
- Create: `scripts/data/spreads/stats.mjs`, `scripts/data/spreads/stats.test.mjs`, `scripts/data/spreads/v2.mjs`, `scripts/data/spreads/v2.test.mjs`, `src/spreads/v2.ts`
- Modify: `scripts/data/spreads-build.mjs`, `src/spreads/types.ts`, `src/spreads/main.ts`, `index.html` (`#v2`, new `#v2b`)

**Interfaces:**
- Consumes: `readRaw`, `round`, `sources` (Task 3); `building.json` (existing); `frame`, `showTip`, `hideTip`.
- Produces:
  - `lagCorrelation(x: (number | null)[], y: (number | null)[], maxLag: number): { lag: number; r: number; n: number }[]` in `stats.mjs`: Pearson r between `x[t]` and `y[t + lag]` over the months where both exist, for lag 0 to `maxLag`. `pearson(a, b)` beside it.
  - `public/data/v2.json`, typed `V2`:

    ```ts
    interface V2 {
      costs: { month: string; materials: number; wages: number; materialsYoY: number | null; wagesYoY: number | null }[]
      pipeline: { year: number; permits: number; starts: number; completions: number }[]
      gap: { from: number; to: number; permitted: number; completed: number; difference: number }
      sizes: { year: number; classes: { label: string; share: number }[] }[]
      lag: { results: { lag: number; r: number; n: number }[]; best: { lag: number; r: number; n: number }; band: number; clear: boolean }
      costVsPrice: { from: number; to: number; costX: number; priceX: number }
      sources: Record<string, unknown>
    }
    ```
  - `drawV2(d: Partial<Data>): void` in `src/spreads/v2.ts`, drawing `drawBuilding` (existing) plus `drawCostStrips(el, d: V2)`, `drawPipeline(el, d: V2, marks?: { date: string; label: string }[])`, `drawSizes(el, d: V2)`, `drawLag(el, d: V2)`. `drawPipeline` is reused by visual 3 with marks.

- [ ] **Step 1: Write the failing tests**

`stats.test.mjs`:
```js
test('a series that mirrors costs six months later peaks at lag 6', () => {
  const x = Array.from({ length: 120 }, (_, i) => Math.sin(i / 6))
  const y = [...Array(6).fill(null), ...x.map((v) => -v)].slice(0, 120) // y follows x six months later
  const best = lagCorrelation(x, y, 24).reduce((a, b) => (Math.abs(b.r) > Math.abs(a.r) ? b : a))
  assert.equal(best.lag, 6); assert.ok(best.r < -0.99)
})
test('pearson of a constant series is null, not NaN', () => assert.equal(pearson([1, 1, 1], [1, 2, 3]), null))
```

`v2.test.mjs`:
```js
const d = buildV2()
test('permitted minus completed since 2015 is about 120,000', () => assert.ok(d.gap.difference > 100000 && d.gap.difference < 140000))
test('starts fell by about a fifth in 2023', () => { const s = (y) => d.pipeline.find((p) => p.year === y).starts; assert.ok(s(2023) / s(2022) < 0.9) })
test('the lag result covers 0 to 24 months', () => assert.deepEqual(d.lag.results.map((r) => r.lag), [...Array(25).keys()]))
test('clear means |best r| is outside the 2/sqrt(n) band', () => assert.equal(d.lag.clear, Math.abs(d.lag.best.r) > d.lag.band))
test('building costs rose about 2.4 times and prices about 4.6 times since 1996', () => {
  assert.ok(Math.abs(d.costVsPrice.costX - 2.4) < 0.15); assert.ok(Math.abs(d.costVsPrice.priceX - 4.6) < 0.2)
})
test('no size class is labelled 15 to 25 m2', () => assert.ok(d.sizes.every((y) => y.classes.every((c) => !/15/.test(c.label)))))
```

- [ ] **Step 2: Run them to see them fail**

Run: `npm test`
Expected: FAIL, cannot find module `./stats.mjs`.

- [ ] **Step 3: Implement `stats.mjs` and `buildV2()`**

Lag inputs: `x` is the year-on-year % change of the materials index per month (85728); `y` the year-on-year % change of monthly starts (86098). `best` is the lag with the largest |r|; `band` is `2 / Math.sqrt(best.n)`. `gap` sums permits and completions from 2015 to the last full year. `costVsPrice` uses 80334 (incl. VAT) and the 85773 price index, 1996 to the last common year. `sizes` keeps CBS's own floor-area classes and labels.

- [ ] **Step 4: Run the tests**

Run: `npm run data:build && npm test`
Expected: PASS.

- [ ] **Step 5: Draw the charts and write the spreads**

- `drawCostStrips`: two one-row heatmaps on one monthly time axis, materials above wages, colour = year-on-year change on the map ramp (diverging is not needed: the changes in this period are positive; if any month is negative, switch to a diverging scale with a grey midpoint and validate it). Label the 2022 materials peak and the 2025 wage peak from the data.
- `drawPipeline`: permits, starts and completions per year since 2015, one y-axis, direct end labels; the gap annotated "permitted but not finished: N" with N from `gap.difference`.
- `drawSizes`: share of new homes per size class per year, lines, with "under 50 m²" and "50 to 75 m²" in `--price` and the rest `--muted-mark`; annotate the year 50 to 75 m² overtook 100 to 150 m² if the data shows it.
- `drawLag`: 25 thin bars of r by lag, the ±`band` drawn as a shaded band, the best lag labelled; the subtitle states the result in words, including "no clear link" when `clear` is false.
- `#v2`: text page (a century of building in four phases: post-war recovery, the 1970s peak, the slowdown, today's stuck pipeline; costs up `costVsPrice.costX` times against prices up `costVsPrice.priceX` times since 1996, both as `data-fact`), visual page with homes built and the pipeline.
- `#v2b`: wide visual page with the cost strips, the lag result and the sizes chart. Method tab of the lag figure names the autocorrelation caveat: year-on-year changes are autocorrelated, so the band overstates significance.

- [ ] **Step 6: Verify**

Run: `npm run build` → exit 0. The spread check with `#v2, #v2b` at 1440 and 375.

- [ ] **Step 7: Commit**

```bash
git add scripts/data/spreads src/spreads index.html public/data/v2.json scripts/data/spreads-build.mjs
git commit -m "add the construction spreads with the cost and pipeline charts"
```

---

### Task 5: Visual 6, buying (`v6`)

**Files:** Create `scripts/data/spreads/v6.mjs`, `v6.test.mjs`, `src/spreads/v6.ts`; modify `spreads-build.mjs`, `types.ts`, `main.ts`, `index.html` (`#v6`).

**Interfaces:**
- Consumes: `affordability.json` (existing figure 1 charts), snapshots `ecb-mir-mortgage`, `cbs-83625NED-price-region`, `cbs-83625NED-regions`, `oecd-price-to-income` (if present).
- Produces: `V6 { rates: { month: string; nl: number | null; ea: number | null }[]; rateLow: { month: string; value: number }; rateHigh: { month: string; value: number }; provinces: { code: string; name: string; p2013: number; p2025: number; growth: number }[]; oecd: { country: string; series: { year: number; value: number }[] }[] | null; sources }`; `drawV6(d)` drawing `drawPrices`, `drawRatio` (existing) plus `drawRates(el, d: V6)`, `drawProvinceSlope(el, d: V6)`, `drawOecd(el, d: V6)`.

- [ ] **Step 1: Failing tests** in `v6.test.mjs`:

```js
test('the NL rate low falls in 2021 near 1.6%', () => { assert.match(d.rateLow.month, /^2021/); assert.ok(Math.abs(d.rateLow.value - 1.6) < 0.3) })
test('the NL rate passes 4% in 2023', () => { assert.match(d.rateHigh.month, /^2023/); assert.ok(d.rateHigh.value > 4) })
test('twelve provinces with 2013 and 2025 prices', () => assert.equal(d.provinces.filter((p) => p.p2013 && p.p2025).length, 12))
test('Flevoland grew fastest and Zeeland slowest', () => {
  const s = [...d.provinces].sort((a, b) => b.growth - a.growth); assert.equal(s[0].name, 'Flevoland'); assert.equal(s.at(-1).name, 'Zeeland')
})
```

- [ ] **Step 2:** `npm test` → FAIL (module missing).
- [ ] **Step 3:** Implement `buildV6()`; `rateLow` is the NL minimum from 2020 to 2022, `rateHigh` the NL maximum from 2022 to 2024. `oecd` is `null` when the snapshot is missing.
- [ ] **Step 4:** `npm run data:build && npm test` → PASS.
- [ ] **Step 5: Charts and spread.** `drawRates`: NL in `--price`, euro area in `--muted-mark`, one axis, the low and the high annotated with their values and months (pass 2 turns these into "Why?" markers). `drawProvinceSlope`: one line per province from 2013 to 2025, sorted labels both ends, Flevoland and Zeeland in `--price`. `drawOecd` (only when `oecd` is set): price-to-income index lines, the Netherlands highlighted, titled "… (proxy: OECD price-to-income index, not years of salary)". Text page: cheap money in the 2010s, the 2022 rate shock, why a falling price did not make homes cheaper to buy.
- [ ] **Step 6:** `npm run build`; spread check `#v6`.
- [ ] **Step 7:** Commit `add the buying spread with mortgage rates and provinces`.

---

### Task 6: Visual 7, social housing (`v7`)

**Files:** Create `scripts/data/spreads/v7.mjs`, `v7.test.mjs`, `src/spreads/v7.ts`; modify `spreads-build.mjs`, `types.ts`, `main.ts`, `index.html` (`#v7`).

**Interfaces:**
- Consumes: `tenure.json` (existing tree and shares), `readManual('allocation-2026')`.
- Produces: `V7 { corporations: { share2012: number; shareLast: number; added: number; addedByCorporations: number; lastYear: number }; wait: ManualFigure; responses: ManualFigure; turnover: ManualFigure; sources }` (`ManualFigure` from Task 2); `drawV7(d)` drawing `drawTreemap`, `drawShares` plus `drawDoorQueue(el, d: V7)`.

- [ ] **Step 1: Failing tests:** corporations' share falls from about 31 to about 28 per 100 homes (`Math.abs(share2012 - 31) < 1`, `Math.abs(shareLast - 28) < 1`); of about 890,000 homes added since 2012 corporations own about 62,000 more (`Math.abs(added - 890000) < 30000`, `Math.abs(addedByCorporations - 62000) < 10000`), computed from `cbs-82900NED-stock-owner`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `buildV7()`.
- [ ] **Step 4:** `npm run data:build && npm test` → PASS.
- [ ] **Step 5: Chart and spread.** `drawDoorQueue`: a door at the right, one simple figure per year of waiting (the upper bound of `wait`), each a step taller from child to adult, the count labelled; marked pending while `wait.status` is pending. Text page: who owns social housing, who gets in (the liberalisation threshold only if a verified 2026 value exists), allocation by registration time, the landlord levy 2013 to 2022, turnover.
- [ ] **Step 6:** build; spread check `#v7`.
- [ ] **Step 7:** Commit `add the social housing spread with the waiting queue`.

---

### Task 7: Visual 8, rent (`v8`, `v8b`)

**Files:** Create `scripts/data/spreads/v8.mjs`, `v8.test.mjs`, `src/spreads/v8.ts`; modify `spreads-build.mjs`, `types.ts`, `main.ts`, `index.html` (`#v8`, `#v8b`).

**Interfaces:**
- Consumes: snapshots `cbs-70675ENG-rent-increase`, `cbs-83131ENG-cpi`, `cbs-83163ENG-rent-by-type`, `cbs-85949NED-housing-burden`, `cbs-82900NED-stock-owner`, `cbs-86286NED-vacancy-owner`; `readManual('pararius-2026')`, `readManual('rent-law-2024')`; `text-network.json` (existing).
- Produces: `V8 { rentIndex: { year: number; rent: number; cpi: number | null }[]; since1996: { rentPct: number; cpiPct: number }; byType: { year: number; social: number; mid: number | null; free: number }[]; burden: { group: string; share: number }[]; reactions: { period: string; value: number; status: string }[]; privateLandlords: { year: number; homes: number }[]; law: { date: string; pointsCap: ManualFigure; midRentHomes: ManualFigure }; sources }`; `drawV8(d)` drawing `drawRentIndex`, `drawRentByType`, `drawBurden`, `drawReactions`, `drawPrivateLandlords`, plus `textNetText` and `drawTextNet` (existing) in `#v8b`.

- [ ] **Step 1: Failing tests:** rents rose every year since 1960 (`rentIndex` strictly increasing from 1960); since 1996 rents +121% against inflation +97% (`Math.abs(rentPct - 121) < 5`, `Math.abs(cpiPct - 97) < 5`); `burden` has private renters ≈ 30, the poorest fifth of private renters ≈ 43, corporation tenants ≈ 25, owners ≈ 16 (each within 2); `rentIndex[0].year === 1959` and its value is 100.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `buildV8()`; the rent index chains the yearly 1 July increases from 1959 = 100.
- [ ] **Step 4:** `npm run data:build && npm test` → PASS.
- [ ] **Step 5: Charts and spreads.** `drawRentIndex` matches `drawPrices` (same frame, line weights, end labels) so visuals 6 and 8 compare. `drawRentByType`: three lines since 2015, mid-tier in `--price`. `drawBurden`: sorted horizontal bars. `drawReactions`: quarterly line with the 1 July 2024 law date marked, the Reading tab carrying Pararius's own reading (fewer reactions do not mean less competition). `drawPrivateLandlords`: homes owned by private landlords per year, 2024 marked. `#v8` text page: rent since 1959, the heaviest bill. `#v8b` text page: the 2024 law, its intended effect (pending figure), what followed, and the verdict "cheaper rents for sitting tenants, fewer homes for newcomers" with both sides charted; the investor-sales chart (Kadaster) is a stated gap until a source is in `data/manual`.
- [ ] **Step 6:** build; spread check `#v8, #v8b`.
- [ ] **Step 7:** Commit `add the rent spreads and the 2024 rent law`.

---

### Task 8: Visual 9, the map (`v9`, `v9b`)

**Files:** Create `scripts/data/spreads/v9.mjs`, `v9.test.mjs`, `src/spreads/v9.ts`; modify `spreads-build.mjs`, `types.ts`, `main.ts`, `index.html` (`#v9`, new `#v9b`).

**Interfaces:**
- Consumes: `map.json`, `geo-nl-2025.json`, `moves-2025.json` (existing); snapshots `cbs-83625NED-price-region`, `cbs-83162ENG-rent-by-region`.
- Produces: `V9 { years: [2013, 2020, 2025]; prices: Record<string, (number | null)[]>; unmatched: Record<string, number>; rent: { region: string; increase: number; year: number }[]; sources }` (`prices` keyed by 2025 municipality code, one value per year); `drawV9(d)` drawing `drawMap`, `drawProvinces`, `drawNetwork` (existing) plus `drawPriceMultiples(el, legendEl, d: V9, geo: Geo)` and `drawRentRegions(el, d: V9)`.

- [ ] **Step 1: Failing tests:**

```js
test('every 2025 municipality has an entry', () => assert.equal(Object.keys(d.prices).length, geoCodes.length))
test('2025 has a price for every municipality', () => assert.equal(d.unmatched['2025'], 0))
test('missing 2013 prices are null and counted, never zero', () => {
  const nulls = Object.values(d.prices).filter((p) => p[0] === null).length
  assert.equal(nulls, d.unmatched['2013']); assert.ok(Object.values(d.prices).every((p) => p.every((v) => v === null || v > 0)))
})
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `buildV9()`, joining 83625 by code on the 2025 cartomap geography.
- [ ] **Step 4:** `npm run data:build && npm test` → PASS.
- [ ] **Step 5: Charts and spreads.** `drawPriceMultiples`: three maps side by side on one shared price scale (map ramp), no-data municipalities hatched, the unmatched counts in the Method tab. `drawRentRegions`: sorted dot chart of rent increase by province and the four big cities, latest year. `#v9` text page: the wave in three moments, 2013, 2020 and 2026 (state that the data ends in 2025). `#v9`: years-of-income map and provinces; `#v9b` wide: the price multiples, the rent dots and the moves network as the flow layer.
- [ ] **Step 6:** build; spread check `#v9, #v9b`.
- [ ] **Step 7:** Commit `add the map spreads with price small multiples`.

---

### Task 9: Visual 11, where 384,000 homes would go (`v11`, `v11b`)

**Files:** Create `scripts/data/spreads/v11.mjs`, `v11.test.mjs`, `src/spreads/v11.ts`; modify `spreads-build.mjs`, `types.ts`, `main.ts`, `index.html` (`#v11`, `#v11b`).

**Interfaces:**
- Consumes: snapshots `cbs-86211NED-land-use`, `cbs-86165NED-key-figures-gm`, `cbs-86165NED-area-gm`; `readManual('primos-2026')`, `readManual('markermeer')`.
- Produces: `V11 { homes: number; perHome: { average: number; low: 1.5 }; people: [number, number]; nl: Calc; flevoland: Calc; cityMix: { label: string; share: number }[]; provinceMix: { label: string; share: number }[]; markermeer: ManualFigure; flevolandLand: number; cities: { code: string; name: string; people: number }[]; sources }` with `Calc = { homesPerHa: number; residentialHa: number; cityRatio: number; cityHa: number; cityShare: number; provinceKm2: number }`; `drawV11(d)` drawing `drawAreaCompare(el, d: V11)`, `drawLandMix(el, d: V11)`, `drawCityRanking(el, d: V11)`.

- [ ] **Step 1: Failing tests** (the editor's table; tolerance 1% because 86211 may have been revised):

```js
const near = (a, b) => Math.abs(a - b) / b < 0.01
test('NL density 32.1 homes/ha', () => assert.ok(near(d.nl.homesPerHa, 32.1)))
test('NL residential land for 384,000 homes ≈ 11,980 ha', () => assert.ok(near(d.nl.residentialHa, 11980)))
test('NL full city ratio 2.31 and city ≈ 27,700 ha', () => { assert.ok(near(d.nl.cityRatio, 2.31)); assert.ok(near(d.nl.cityHa, 27700)) })
test('NL province ≈ 1,560 km2', () => assert.ok(near(d.nl.provinceKm2, 1560)))
test('Flevoland 29.4 homes/ha, 13,050 ha, 2.74, 35,800 ha, 2,910 km2', () => {
  const f = d.flevoland
  ;[[f.homesPerHa, 29.4], [f.residentialHa, 13050], [f.cityRatio, 2.74], [f.cityHa, 35800], [f.provinceKm2, 2910]].forEach(([a, b]) => assert.ok(near(a, b)))
})
test('people range 575,000 to 837,000', () => { assert.ok(near(d.people[0], 576000)); assert.ok(near(d.people[1], 837000)) })
test('homes come from the Primos figure', () => assert.equal(d.homes, 384000))
test('city mix sums to 100', () => assert.ok(Math.abs(d.cityMix.reduce((s, m) => s + m.share, 0) - 100) < 0.5))
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `buildV11()`. "Full city" is the editor's list: built-up land (homes, shops and hospitality, public and social facilities, business parks) + traffic land + urban green + sports fields + allotments + day recreation + cemeteries; take each from its 86211 topic. `perHome.average` = population ÷ homes from 86165 (≈ 2.18). `cities` = the ten largest municipalities by population from 86165.
- [ ] **Step 4:** `npm run data:build && npm test` → PASS.
- [ ] **Step 5: Charts and spreads.** `drawAreaCompare`: area-true squares on one baseline for the city at national density, the city at Flevoland density, the Markermeer (pending marker until verified), Flevoland's land and the province at the national land mix, each labelled in km². `drawLandMix`: two 100% bars, city mix and province mix. `drawCityRanking`: horizontal bars of the ten largest municipalities with Woningdam drawn as a range bar from `people[0]` to `people[1]` in `--price`. `#v11` text page: the slider idea in words (pass 2 adds it), the 2% healthy reserve, the people range and why it is a range. `#v11b` wide: the ranking and the land mixes, with the caveat that land use is 2022 and homes 2025.
- [ ] **Step 6:** build; spread check `#v11, #v11b`.
- [ ] **Step 7:** Commit `add the woningdam spreads with the land calculation`.

---

### Task 10: Visual 1, introduction (`v1`)

**Files:** Create `scripts/data/spreads/v1.mjs`, `v1.test.mjs`, `src/spreads/v1.ts`, `src/spreads/art/ship.svg`; modify `spreads-build.mjs`, `types.ts`, `main.ts`, `index.html` (`#v1`).

**Interfaces:**
- Consumes: snapshots `cbs-86165NED-key-figures-gm`, `cbs-86165NED-area-gm`, `eurostat-tps00003`; `readManual('below-sea-level')`; `geo-nl-2025.json`; `EU27`, `jsonstat`.
- Produces: `V1 { totals: { people: number; households: number; homes: number; year: number }; density: Record<string, number>; eu: { geo: string; name: string; density: number }[]; euAverage: number; nlRank: number; densityYear: number; belowSea: ManualFigure | null; sources }`; `drawV1(d)` drawing `drawDensityMap(el, legendEl, d: V1, geo: Geo)` and `drawDensityEU(el, d: V1)`, and inserting `ship.svg` (imported with `?raw`) into `#art-v1`.

- [ ] **Step 1: Failing tests:** totals 18.04 million people, 8.43 million households, 8.27 million homes (each within 0.01 million); NL density 529.5 and EU average 109.7 for 2024 (within 1); `nlRank` is computed from the EU27 list and the test asserts Malta ranks above the Netherlands (the page then says "second-densest" only if `nlRank === 2`).
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `buildV1()`.
- [ ] **Step 4:** `npm run data:build && npm test` → PASS.
- [ ] **Step 5: Charts, art and spread.** `drawDensityMap`: choropleth by municipality on the map ramp, quantile classes, legend with the class bounds. `drawDensityEU`: EU27 countries sorted by density as dots on a log scale, the Netherlands, Belgium, Germany, France and Malta labelled, the EU average as a rule. `ship.svg`: an original line drawing of a Dutch sailing ship (side elevation, hull planking lines, masts, rigging), single stroke weight, `stroke="currentColor"`, no fill, drawn by the builder and not traced from a historical plan; it sits behind the map at low contrast (the faintest ink token in `night/tokens.css`). Large figures: people, households, homes as `data-fact`; the below-sea-level share only if verified, otherwise left out. Text page: the people, small homes and row houses, cycling cities, a country that made its own land.
- [ ] **Step 6:** build; spread check `#v1`.
- [ ] **Step 7:** Commit `add the introduction spread with density and the ship drawing`.

---

### Task 11: Visual 5, the shortage (`v5`)

**Files:** Create `scripts/data/spreads/v5.mjs`, `v5.test.mjs`, `src/spreads/v5.ts`; modify `spreads-build.mjs`, `types.ts`, `main.ts`, `index.html` (`#v5`).

**Interfaces:**
- Consumes: `europe.json` (existing figure 7); snapshots `eurostat-ilc_lvho05a`, `eurostat-ilc_lvho07a`, `cbs-85616NED-homeless`, `cbs-86286NED-vacancy-owner`, `cbs-85949NED-housing-burden`; manual `primos-2026`, `woon-2024`, `kences-2026`.
- Produces: `V5 { shortage: ManualFigure; shortagePct: ManualFigure; searching: ManualFigure; free: ManualFigure; proxies: { measure: 'overcrowding' | 'overburden'; series: { geo: 'NL' | 'EU27_2020'; points: { year: number; value: number }[] }[] }[]; homeless: { last: number; year: number; since2022Pct: number }; vacancyPct: number; vacancyYear: number; youngStuck: ManualFigure; students: ManualFigure; poorestPrivateBurden: number; sources }`; `drawV5(d)` drawing `drawEurope` (existing) plus `drawProxies(el, d: V5)` and `drawPeopleGrid(el, share: number)`.

- [ ] **Step 1: Failing tests:** homeless about 33,000, up about 24% since 2022 (within 1,000 and 3 points); vacancy about 2.5% (within 0.5); shortage 384,000 at 4.6% (from the manual file); `proxies` has both measures with NL and EU27 series.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `buildV5()`.
- [ ] **Step 4:** `npm run data:build && npm test` → PASS.
- [ ] **Step 5: Charts and spread.** Hero figure: "384,000 homes short, 4.6% of the stock", with "a healthy market runs about 2% short" beneath. `drawProxies`: two small panels (overcrowding, overburden) of NL against the EU average over time, titled "Proxies: no EU measure of housing shortage exists". `drawPeopleGrid`: 10 by 10 figures with `round(share)` filled in `--price`, for young adults who want to move and cannot (WoON), pending marker while pending. "Who is at risk" as a short list of figures from `V5`. Myth box "But homes stand empty": vacancy `vacancyPct`% in `vacancyYear`, mostly between occupants. Text page: what a shortage means (households minus homes, plus a healthy reserve) and why households grow faster than the population.
- [ ] **Step 6:** build; spread check `#v5`.
- [ ] **Step 7:** Commit `add the shortage spread with proxies and the people grid`.

---

### Task 12: Visual 10, forecast (`v10`)

**Files:** Create `scripts/data/spreads/v10.mjs`, `v10.test.mjs`, `src/spreads/v10.ts`; modify `spreads-build.mjs`, `types.ts`, `main.ts`, `index.html` (`#v10`).

**Interfaces:**
- Consumes: `building.json`; snapshots `cbs-86260NED-lead-times`, `cbs-86030NED-households-forecast`; manual `primos-2026`.
- Produces: `V10 { completions: { year: number; homes: number }[]; target: 100000; leadTime: { quarter: string; median: number }[]; leadFirst: number; leadLast: number; households: { year: number; single: number; multi: number }[]; singleShareOfGrowth: { to: 2050; share: number }; endRange: ManualFigure; sources }`; `drawV10(d)` drawing `drawCompletions(el, d: V10)`, `drawLeadTime(el, d: V10)`, `drawHouseholds(el, d: V10)`.

- [ ] **Step 1: Failing tests:** median lead time rises from about 16 to about 23 months (`leadFirst` within 1 of 16, `leadLast` within 1 of 23); about 7 in 10 extra households to 2050 are single people (`Math.abs(share - 0.7) < 0.05`); `completions` holds 2015 to the last year of `building.json`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `buildV10()`.
- [ ] **Step 4:** `npm run data:build && npm test` → PASS.
- [ ] **Step 5: Charts and spread.** `drawCompletions`: bars since 2015 against the 100,000 line. `drawLeadTime`: median line per quarter. `drawHouseholds`: single and multi-person households to 2050 as two lines, the growth share stated. The official range "a healthy 2% between 2031 and 2034 at 100,000 a year (Primos and the ministry)" as an attributed reference; no own end date in pass 1, and the text says the scenario model follows.
- [ ] **Step 6:** build; spread check `#v10`.
- [ ] **Step 7:** Commit `add the forecast spread with lead times and households`.

---

### Task 13: Visual 3, nitrogen (`v3`, `v3b`)

**Files:** Create `scripts/data/spreads/v3.mjs`, `v3.test.mjs`, `src/spreads/v3.ts`, `src/spreads/art/atom.svg`; modify `spreads-build.mjs`, `types.ts`, `main.ts`, `index.html` (`#v3`, `#v3b`).

**Interfaces:**
- Consumes: `d.v2` (`V2`, the pipeline) and `drawPipeline(el, d.v2, marks)` from Task 4; manual `nitrogen-timeline`, `aerius-2026`, `eib-2025`, `bouwend-nederland-2025`, `ipo-2025`.
- Produces: `V3 { timeline: { date: string; label: string; locator: string; status: string }[]; ruler: { threshold: ManualFigure; planned: ManualFigure; average: ManualFigure }; eib: Record<string, ManualFigure>; counting: { bouwend: ManualFigure; eib: ManualFigure }; ipo: Record<string, ManualFigure>; marks: { date: string; label: string }[]; sources }`; `drawV3(d)` drawing `drawScaleRuler(el, d: V3)`, `drawPipeline` with `marks`, and the atom plate into `#art-v3`.

- [ ] **Step 1: Failing tests:** `marks` are exactly the rulings of 29 May 2019, 2 November 2022 and 18 December 2024; the ruler values are 0.005, 1 and 1305; every timeline event has a `locator`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `buildV3()`.
- [ ] **Step 4:** `npm run data:build && npm test` → PASS.
- [ ] **Step 5: Charts, art and spreads.** `drawScaleRuler`: one log-scale ruler from 0.001 to 10,000 mol/ha/year with the three values marked and labelled. `atom.svg`: a scientific-plate drawing of nitrogen (7 protons and 7 neutrons in the nucleus, electron shells of 2 and 5), `currentColor` strokes, the plate caption "N, 14.007". "Who's counting" strip: Bouwend Nederland 244,000 homes blocked (estimate) against EIB at most 9%, with the line that the gap is method (exposure against permits actually refused). `#v3` text page: Natura 2000, the critical deposition value, the timeline from the manual file, today's threshold. `#v3`: atom, ruler, EIB figures. `#v3b` wide: the pipeline with the rulings marked and the IPO figures. The Natura 2000 map is pass 2; the page does not show a placeholder for it.
- [ ] **Step 6:** build; spread check `#v3, #v3b`.
- [ ] **Step 7:** Commit `add the nitrogen spreads with the ruler and the rulings`.

---

### Task 14: Visual 4, the grid (`v4`)

**Files:** Create `scripts/data/spreads/v4.mjs`, `v4.test.mjs`, `src/spreads/v4.ts`; modify `spreads-build.mjs`, `types.ts`, `main.ts`, `index.html` (`#v4`).

**Interfaces:**
- Consumes: manual `lan-2026`, `grid-operators-2026`, `grid-timeline`, `nitrogen-timeline`, `ipo-2025`.
- Produces: `V4 { queue: { period: string; requests: number }[]; connections: { period: string; homes: number }[]; operators: { name: string; connectable: number; waiting: number; label: string }[]; waitingAtLeast: number; tracks: { nitrogen: V3['timeline']; grid: V3['timeline'] }; sources }`; `drawV4(d)` drawing `drawQueue(el, d: V4)`, `drawOperators(el, d: V4)`, `drawDualTimeline(el, d: V4)`.

- [ ] **Step 1: Failing tests:** the queue goes 668 → 6,065 → 11,922 → 15,154 → 15,498; `waitingAtLeast` = Enexis waiting + Stedin waiting (≈ 110,000); every operator carries the label "trade press".
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `buildV4()`.
- [ ] **Step 4:** `npm run data:build && npm test` → PASS.
- [ ] **Step 5: Charts and spread.** `drawQueue`: two stacked panels on one time axis, queue requests above and small-consumer connections below, each with its own y-axis (not a dual axis). `drawOperators`: connectable against waiting per operator, "trade press" in the subtitle, "at least 110,000 waiting (Enexis and Stedin; Liander unknown)". `drawDualTimeline`: nitrogen and grid events on one time axis, two rows, 2019 to 2035. Name the gap on the page: no official monitor of homes waiting for a connection exists. Text page: why the grid is full, the queue rules, the timeline.
- [ ] **Step 6:** build; spread check `#v4`.
- [ ] **Step 7:** Commit `add the grid spread with the queue and the dual timeline`.

---

### Task 15: Finish pass 1

**Files:** Modify `src/spreads/spreads.css`, `src/story/night/tokens.css` (only if a new colour was added), `blueprint.html` (Appendix A), `README.md`, `.hallmark/log.json`.

- [ ] **Step 1: All spreads in order.** Check `index.html` runs contents, then `v1, v2, v2b, v3, v3b, v4, v5, v6, v7, v8, v8b, v9, v9b, v10, v11, v11b`, with the contents list showing the four chapters and eleven visuals.
- [ ] **Step 2: Palette.** List every hex the spreads draw with (read from computed styles) and run `validate_palette.js --mode dark` with the categorical sets and the ramp; fix any FAIL.
- [ ] **Step 3: Hallmark.** Add a Hallmark stamp to the top of `src/spreads/spreads.css` for the new shape (shape: two-page spreads, text beside visual; genre atmospheric; theme custom, the night tokens; the same idea and vibe as `night.css`; signature: the gaze dwell line). Run sloplint:

  `HALLMARK_PUPPETEER="C:/Users/diogo/AppData/Local/Temp/claude/s/505857556349/scratchpad/hallmark-tools" node ~/.claude/skills/hallmark/scripts/sloplint.mjs index.html src/spreads/spreads.css src/story/night.css src/story/base.css src/story/story.css --genre atmospheric --render --kept --url http://localhost:5174/`

  Expected: no FAIL and no unanswered REFLEX; record waivers and dismissals in the stamp and with `theme.mjs log`.
- [ ] **Step 4: Whole-page check.** The spread check over every spread id at 1440 by 900 and 375; print preview (`window.print` dialog not needed: emulate print media in the browser pane) shows one spread per page with all notes open.
- [ ] **Step 5: Paperwork.** Appendix A of `blueprint.html`: add the spreads' text pages and notes drafted with AI, for group review. `README.md`: `index.html` is the spreads edition, `story.html` the seven-figure story, the `npm test` and `npm run data:manual` commands, and the list of manual figures still pending.
- [ ] **Step 6: Final checks.** `npm run data:build && npm test && npm run build` → all pass.
- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "finish pass 1 of the spreads edition"
```
