# Visuals 2 and 3: depth plan

12 December 2026. Covers the review of visual 2 (Construction of the Netherlands, pages 6–7) and visual 3 (The Nitrogen Block, pages 8–9). The direction is depth, not breadth: no new spreads. Each chart that raises a question gets a way into its answer, on the same spread.

Decisions taken with the editor:
- "Why?" on the 1973 peak opens the 1970s newspaper now.
- Handwritten labels use **Caveat**.
- The EIB bands chart stays a bar chart.
- The full Natura 2000 map gets all four layers: overload per area, the deposition grid, province exposure, and BAG homes in the pipeline.

---

## 1. One grammar for the whole issue

Readers learn one rule per spread and can then use the spread on their own.

| Element | Means | Behaviour |
| --- | --- | --- |
| **Handwritten blue question** ("Why?", "Influence?", "Where are they?", "Why so low?", "Why so different?") | There is more behind this | Caveat, ink blue (`BLUE` from visual 1, the colour that already means "click" on the map). Pointer cursor. On hover a pen underline draws itself under the word, left to right, in 240 ms, with a slight wobble. It retracts in 160 ms when the pointer leaves. Click opens the answer. |
| **Highlighted phrase** (yellow) | Linked to a chart on the spread | As now: hover lights the linked marks. |
| **Outlined phrase** (green, visual 3) | Opens the map | Green outline at rest, green fill on hover, the map lifts and grows 4%. Click opens it full size. |
| **‹ Back to …** (sans, blue, top left of the stage) | Return | Names where it goes ("Back to the century"). Escape does the same. |

**The stage.** In visual 2 the right page is the stage: the left page tells the story and holds the doors, and every answer opens on the right page in place of the bar chart. Nothing opens in a popup that covers the text the reader came from.

**Teaching once.** The first time a spread rests open (visible for 0.6 s and not turning), each door's underline draws in and retracts once, 350 ms apart. This happens once per session, so readers notice the doors without a tutorial. It is skipped under `prefers-reduced-motion`.

**Guiding inside a deep view.** Every view opens with:
1. A title that asks the question.
2. One line of orientation: what the lines are.
3. At most three numbered notes on the chart.
4. One suggested action, such as "Drag the costs forward in time".

Further notes appear only when the reader points at a region. The reader explores; the page nudges.

---

## 2. Visual 2: Construction of the Netherlands

### 2.1 Right page at rest: the century, then smaller homes

| Change | Detail |
| --- | --- |
| Bars shorter | The chart ends at about y 800 (54% of the page) instead of 1,050. |
| "War" → "WW2" | In the chart label and the era bracket name. |
| Legend, top right of the chart | ▮ under 100,000 · ▮ 100,000 or more · ▮ since the 2022 target · ─ target 100,000. Swatches with ink labels, in the style of the `Legend` component. |
| 1973 annotation (image 17) | A pen line runs from the "1973: 157,460" label up and to the right, to a three-line note: "The record year. / State money, new towns and a baby boom leaving home." The third line is the door **Why?** in Caveat. The pen line draws itself in when the page first shows. |
| Era notes | Kept, four columns, one line shorter each. |
| **New: "New homes are getting smaller"** (CBS 86084, 2018–2024) | One 100% horizontal bar per year, size classes from small to large. Under 50 m² and 50–75 m² are orange, the larger classes grey. Right-hand column: "under 75 m²: 25% → 44%". Note on 2024: "50–75 m² overtakes 100–150 m² as the most common size". Pointing at a segment gives a card with the year, the class and its share. No 15–25 m² claim (see the plan's cross-check 3). |

**Left-page text.** A new paragraph on smaller homes: the data, plus "smaller homes suit the households growing fastest, people living alone (CBS 86030)". The pipeline paragraph is reworded to "permitted but not finished".

### 2.2 Left page: two doors

- **Influence?** in Caveat, after the "Materials" strip label in the heatmaps. It opens the pipeline view with the cost lens.
- **The pipeline gap as a pull figure**, in the free space between the heatmaps and the film:
  - "120,000" set large (sans 700, 58 px, as the introduction's figures)
  - caption: "more homes permitted than finished since 2015"
  - the door **Where are they?**, which opens the pipeline view with the gap lens

### 2.3 Stage view: "Permitted, started, finished"

One chart with two lenses. A switch at the top of the view moves between them without going back: "Did costs hold building back?" and "Where are the 120,000?".

**Base chart.**
- Monthly data, January 2015 to October 2026 (CBS 86098), each line a 12-month rolling total, so it reads as "homes a year" on the same scale as the bars.
- Permitted in ink (thick), started in blue-grey, finished in orange (the bars' colour since the target), and a dashed target line at 100,000 from 2022.
- Legend top right.
- Pointing anywhere gives a vertical rule and a card: the month and the three totals.
- Under the chart: "Starts are undercounted: for 166,800 of 733,087 homes finished since 2015, no start was ever registered (CBS 86098)".

**Cost lens (from "Influence?").** Two heat strips under the chart, in the left page's colours, monthly:
- materials, change on a year earlier (CBS 85728)
- homes started, change on a year earlier

A drag handle **shifts the materials strip forward in time**, 0–24 months. A small bar chart beside it shows r for each lag, with the current lag lit.
- *Guide:* at 0 months a nudge reads "Slide the costs forward. Where do they line up with starts?" A Caveat "show me" eases the handle to the best lag.
- *At the best lag (9 months)*: the orange 2022 cost peak sits over the blue 2023 drop in starts. Note ② appears: "Nine months after costs jump, starts fall."
- *Honest verdict box:*
  - the link is moderate (r = −0.38 at 9 months)
  - one shock carries most of it
  - mortgage rates doubled in the same months. We show their own best lag and r, computed the same way, so the reader sees that the two can't be separated.
  - wording: "A pattern, not a proof."
- The naive band (2/√n) is not shown as significance: overlapping year-on-year changes are autocorrelated. The method sits in the box's fine print.

**Gap lens (from "Where are they?").**
- The area between permitted and finished is shaded. A running counter follows the pointer: "permitted minus finished since January 2015: N". It reaches 119,922 at the end of 2025.
- **"Where are the 120,000?"**, one stacked bar to the right of the chart:
  - **43,463 cancelled.** Permits withdrawn, or corrected in the register; CBS counts these (86098, "canceled new construction"; it includes permits removed and registered again).
  - **≈ 76,500 still on their way**, the remainder. Building takes longer: the mean time from permit to keys rose from 19.7 to 27.3 months (CBS 86260). At about 70,000 homes a year that holds about 77,000 more homes in the pipe than in 2015, by our estimate (homes in the pipe = completions a year × years in the pipe). The two halves add up, which is the check.
- Pointing at a segment lights its part of the chart: cancellations as thin bars along the foot, lead time as a note.
- A small marker at 2019, "nitrogen ruling, next spread →", bridges to visual 3.

### 2.4 Stage view: the 1970s newspaper (from "Why?")

- **Form.** A newspaper clipping is laid onto the right page: it slides in with a slight turn (−1.2°) and a lifted shadow (the element's `lift` and `rot` channels), on grey newsprint, in black only. "‹ Put it away" lifts it off.
- **Labelled fiction.** Under the masthead it says "A RECONSTRUCTION · written in 2026 in the style of a January 1974 paper · not a real newspaper". The masthead name is invented.
- **Fonts.** Antonio for the headline, IM Fell English for the masthead, Newsreader for the body.
- **Content.** Every number is from CBS 82235. The article covers:
  - the shortage after the war, called "public enemy number one"
  - the baby boomers leaving home and households getting smaller
  - state-supported building: housing-act homes (woningwetwoningen) and premium homes (premiewoningen)
  - Zoetermeer taking The Hague's overflow, Lelystad on the new polder, plans for a city on Southern Flevoland. Almere is not named, because the name came later.
  - the oil crisis winter
- **No unverifiable figures** (no household sizes or town populations in this round).
- **"What happened next" box** in the magazine's own voice: completions in 1974, 1980 and 1990 from CBS 82235.
- **Photos.** Two frames show "Photo: Anefo, Nationaal Archief, to be chosen; licence to be checked per photo". Nothing is placed until each photo's licence is confirmed.

---

## 3. Visual 3: The Nitrogen Block

### 3.1 "Natura 2000" in the text opens the map

- The first "Natura 2000" in the text becomes an outlined phrase: green outline at rest, green fill on hover.
- Hover also lifts the map on the right page (scale 1.04, shadow) and brightens its areas.
- A click on the phrase, or on the map itself, opens the map full size on the right page. The map grows from its own box, and the other charts on the page fade (the visual 1 pattern).
- Under the small map, in blue: "Click the map to see the load on each area and the homes near it."

### 3.2 The full map

**Layers.** Four toggles in a panel at the top right of the map. Each has a mini key and one sentence of reading guide.

| Layer | Data | Default |
| --- | --- | --- |
| Overload per area | Share of each area's nitrogen-sensitive habitat above its critical load; mean deposition per area (RIVM monitor, per the fact-check) | on |
| 5 km zone | existing | on |
| Deposition grid | RIVM 1 km grid, latest year, heat layer under the areas, clipped to land | off |
| Province exposure | IPO Oct 2025: share of each province's planned homes within 1 / 5 / 25 km of overloaded nature, with a ring selector | off |
| Homes in the pipeline | BAG through PDOK: residential units that are formed (permitted or under construction), aggregated to cells of about 500 m; inside the 5 km zone in red, outside in grey | off |

**Hover** gives a card for the topmost active layer: area name, directive, load, overload share; the province's share; or "N homes in the pipeline here".

**Honest box** at the foot of the map: "Can this map show which homes nitrogen held up? No. The permit files behind each project (the AERIUS Register and the housing deposition bank, SSRS) are not public. The dots are homes in the pipeline near overloaded nature: exposure, not proof."

Feasibility of each layer depends on the fact-check (§5). A layer that cannot be sourced openly is dropped and named in the report, not faked.

### 3.3 The ruler: "A limit set at almost nothing"

- Keep 1,295, labelled "2024, at average weather" (§5). Move the planned mark's caption to "1 mol, counting up to 0.49".
- Door **Why so low?** opens an explanation in place, under the ruler. It says the limit is not a policy choice: after the 2019 ruling the government chose a threshold of zero, and the model rounds to two decimals. With overloaded nature, any addition has to be assessed, so the threshold falls to the model's rounding. A fourth mark slides onto the ruler for Germany's cut-off (0.3 kg N, about 21 mol).

### 3.4 Who's counting

- The bars stay.
- Door **Why so different?** turns each row's caption into three tags: *what it counts* (no permit / delay or cost / exposure), *period*, and *with the threshold* (EIB: dropout 40,000 → 17,000, modelled at up to 0.995 mol; Bouwend Nederland: no published threshold scenario; IPO: none). It notes that none of the three accounts for the cabinet's July 2027 plan, which covers only contributions up to 0.49 mol.
- One line sets the frame: the three counts measure different steps from "near nature" to "refused", so they are nested, not competing.

### 3.5 EIB bands

The bars stay. The planned line moves to between the 0.1–0.5 and 0.5–1 bands, and the brace becomes "Freed by the planned threshold: another 57%", because the cabinet's rounding covers up to 0.49 mol (§5). The 0.5–1 band is marked as staying permit-bound. The answer to "what other chart?" is in §6.

---

## 4. Build order

1. **Data.**
   - fetch.mjs: CBS 86098 gains cancelled and no-start fields.
   - v2.mjs adds:
     - monthly rolling pipeline
     - yearly cancellations
     - lead times 2015/2025
     - the rates lag test
     - monthly strips
   - Visual 3 layers are added per the fact-check.
2. **Shared pieces.**
   - Caveat loader
   - `Door` (handwritten label, underline, first-view tap)
   - `Stage` (a right-page view state with fades) and `Back`
3. **Visual 2, right page:**
   1. the bars changes
   2. the sizes chart
   3. the pipeline view with two lenses
   4. the newspaper
4. **Visual 2, left page:** the text, the pull figure, the doors.
5. **Visual 3:**
   1. the outlined phrase and the map open/close
   2. the layers
   3. the ruler and counting doors
6. **Check in Chrome.** Every door, Back and Escape, a page turn in the middle of a view, zoom sharpness, and the console.

## 5. Fact-check (questions 7, 8, 10), 12 December 2026

All primary PDFs were opened unless noted. Page numbers are printed page numbers.

**Q7. Do the EIB and Bouwend Nederland figures assume the 1 mol threshold of 2027?** No. All three sources (EIB March and July 2025, Bouwend Nederland March 2025, IPO October 2025) predate the June 2026 plan.

- **EIB's 9,500 + 45,300** assume today's rule (0.005) and count *extra* homes caused by the December 2024 rulings, 2025–2030 (Table 3.2, p.12). Total dropout is 40,000 (p.14).
- **EIB's threshold scenario** is separate:
  - 96% of building proceeds without measures by 2030 (p.13)
  - 23,300 extra homes proceed; dropout falls from 40,000 to 17,000 (Table 4.1, p.14)
  - it applies the threshold from 2025 and assumes contributions up to 0.995 count as under 1
- **Bouwend Nederland's 244,000** (press release, 14 March 2025) is a proximity count: housing plans to 2030 inside 1, 3 and 5 km zones around Natura 2000 areas in poor condition. The research behind it is unpublished. The €93.5bn is corrected from €138bn.
- **"About 30,000 with a threshold" is not Bouwend Nederland's figure.** It is Binnenlands Bestuur's arithmetic (1 April 2025), applying EIB percentages to about a million homes. Removed from the page.
- **⚠ The cabinet's planned threshold is narrower than EIB modelled.** Minister Van Essen, answer to Kamervragen 2026Z16428 (19 August 2026, p.2): contributions up to 0.49… mol, before rounding, fall under it, so "the effect on housing will be smaller than EIB assumes".
  - On the EIB chart the planned line moves to between the 0.1–0.5 and 0.5–1 bands: 41.6 + 15.2 = **56.8% freed**, not 60%.
  - The 0.5–1 band (3.3%) stays permit-bound.
- **Start of the threshold:** 1 July 2027 if its conditions are met (letter of 3 November 2026, p.5), "by Q4 2027 at the latest" (letter of 26 June 2026). Neither letter gives a figure in mol, and no newer count of homes freed exists.

**Q8. The ruler.**

- **1,295 mol/ha/yr is confirmed:** RIVM Monitor 2026-0018, all nitrogen-sensitive habitat, 2024 emissions at *average weather*, 16 ha grid, ±30%. The 1,305 in AERIUS Calculator 2026 (briefrapport 2026-0017, p.31) is the same thing on a 1 ha grid. With 2024's actual weather the figure is 1,336. The page uses 1,295, labelled "at average weather".
- **0.005 is confirmed, but it is a policy accepted by the courts, not a model artefact.** After the 2019 PAS ruling the government chose a threshold of zero. Computing to zero caused technical problems, so results are rounded to two decimals: anything under 0.005 shows as 0 (Wiersma, Aanhangsel Handelingen 2023-2024 nr. 2444). The Raad van State has accepted this in case law since 2019. The page text that calls it "not a policy" is corrected.
- **Why so low.** Habitats Directive art. 6(3) allows a permit only when there is no reasonable scientific doubt that the project, alone or in combination, does no significant harm. On habitats already over their critical load, Dutch courts won't presume any extra deposition is harmless:
  - The PAS fell (2019) because its permits relied on future cuts.
  - Porthos (2022) fell because the uncertainty about the promised gains was too large.
  - The Raad van State advised in May 2025 that a threshold holds only after robust nature restoration.

  The national average (~1,300) is the load nature already carries. It is the reason the margin is zero, not a yardstick for a single project.
- **Germany:** cut-off 0.3 kg N/ha/yr ≈ 21 mol, case law (BVerwG 7 C 27.17, 15 May 2019; 9 A 2.18). This is from secondary sources; the judgments could not be opened. Added to the ruler as a fourth mark, labelled as such.
- **Flanders:** thresholds are a percentage of the critical load per project (0.025% for livestock ammonia ≈ 0.25 mol at 1,000 mol). This is from search results only, so it is not on the page.

**Q10. Why the counts differ.** They answer three different questions:

| Count | Measures | Basis | Period |
| --- | --- | --- | --- |
| IPO | Exposure: over 50% of the 999,029-home target is within 5 km of overloaded nature | substantially affected = over a year's delay, over €10,000 a home, or not built | 2022–2030 target |
| Bouwend Nederland | A proximity rule: every plan inside the zones counts as unable to get a permit | zones of 1, 3 and 5 km | to 2030 |
| EIB | Modelled permit outcomes, project by project, by deposition | permits actually refused or sent to assessment | 2025–2030, extra |

The three are not rival measurements of one quantity. They are steps of one funnel, from "near nature" to "refused".

**Map layers (question 6).**

| Layer | Source | Licence | Status |
| --- | --- | --- | --- |
| Deposition grid | RIVM, 1 km ASCII grid, 2005–2024 | open | build |
| Load and overload per area | RIVM `Depositieverdeling-gemiddeld_M2026.xlsx` and `PercentageOverschrijdingGekarteerdOppervlak-M2026.xlsx` | Public Domain Mark 1.0 (per the RIVM metadata record, not CC-BY) | built |
| Homes in the pipeline | BAG, PDOK OGC API | — | build if the status field can be queried |
| Province exposure | IPO p.16 gives only the national figure; the per-province 1/5/25 km table (Fig. 4) has to be read from the PDF | — | read from the PDF; if it can't be read reliably, use the four provinces already on the page |
| Projects held up | No public dataset (AERIUS Register, SSRS) | — | the map says so plainly, and names IPO's examples (for example BSK-gebied Apeldoorn, 5,000 homes) |

## 6. Answers to the review's questions

- **9. Other charts for the EIB bands.**
  - 100 house icons with a threshold switch: the most immediate.
  - One stacked bar with a draggable limit: the most exploratory.
  - A cumulative curve on a log axis: the most precise, but the most technical.
  - Kept as bars, by decision.
- **10. Why the counts differ.** See §5. The three counts are steps in one funnel:
  - homes near overloaded nature (IPO, exposure)
  - homes the builders count as unable to get a permit without a threshold (Bouwend Nederland)
  - homes a model expects to be refused or sent to assessment (EIB)

## 7. As built (12 December 2026)

**Data**
- `scripts/data/nitrogen-layers.py` writes `public/data/v3-map.json`: 131 areas, the 2024 1 km grid, BAG pipeline cells and the IPO province table. Run it with Python 3.10+, openpyxl and pypdf, using `-I`.
- The BAG count is larger than expected: 295,803 formed units. The map uses only the two new-build statuses: 137,207 permitted and not started, and 114,657 under construction.
- The grid is 2024 at that year's actual weather, so it differs slightly from the monitor's average-weather area figures. The side panel says so. RIVM's series also has 2025.
- Not yet in `.gitignore`: the new raw downloads in `data/raw` (the BAG CSV is 19 MB).

**Where the build differs from §3**
- **Map layers are exclusive:** four pills, and the "5 km zone" is part of the homes layer rather than a separate toggle. The zone counts only areas with some overloaded habitat, matching IPO's definition. It is computed in the browser at 250 m resolution, so its counts are approximate: 48% of permitted-not-started homes are within it.
- **Why so low?** has no in-place panel. It changes the right page to a view: the ruler stays, the Germany mark slides in, and the three steps sit under it. The way back sits where the question was.
- **Why so different?** is a full-page view: a table with columns for what each count measures, period and threshold. The three rows are labelled as steps: near, within reach, refused or assessed.
- **Province layer:** fills each municipality with its province's value. Groningen and Zeeland are hatched as "no figure per distance".
- **Text:** paragraph 6 no longer says "not a policy". Paragraph 7 and the 2027 timeline card now say that rounding limits the plan to projects adding under 0.5.

---

# Round 2 (12 December 2026): review fixes

## Decisions and findings

- **Mountain (8):** the snowy peak in *The House That Jack Built* loop at the foot of visual 2's left page. It sits at about (580, 1055) on the page, and the camera is static across the loop.
- **Newspaper (2):** a slide swap. The magazine slides down and away; a single broadsheet sheet (1472 × 1840, a little taller than wide) slides up into its place with the same zoom and shadow. A blue "Back to the magazine" link and Escape swap them back. The photos are the user's `construction1–7` files, copied into `public/images/newspaper/`. Captions describe only what is visible. The credit line still needs each photo's source.
- **Correlation (4):** mortgage rates are removed. The lag test does not hold up:

  | Test | Result |
  | --- | --- |
  | Raw | lag 10, r = −0.41, n = 128 |
  | Overlap of year-on-year windows (lag-1 autocorrelation 0.98 for materials, 0.80 for starts) | effective n ≈ 21, t ≈ −2.0: at the edge of chance |
  | Prewhitened (AR(2) / AR(13)) | lag 10, r = −0.18 / −0.13, at or inside the ±0.18 band |
  | Before July 2021 only | lag 10, r = −0.00 |
  | Circular-shift surrogate | the 2021–23 alignment is unusual (p < 0.01), but it is one episode |

  Verdict on the page: *we can't tell.* The pattern comes from one episode, when materials, mortgage rates and prices turned together. Before 2021 there is no link.
- **Nitrogen ruling label (7):** it explained a dip in permits, which narrowed the gap. It does not answer "where are they?". It is removed.
- **June 2026 (3):** 29,756 permits in one month, against 5,000–10,700 in a normal month. That one month lifts the 12-month line from 95,600 to 119,600. The explanation is researched from sources and annotated on the line in both lenses. If no source explains it, the annotation says only what the data shows.
- **Overlap bug (13) and slow layers (14):**
  - Each map kept one cache, keyed by resolution. While the page re-renders at a new zoom (progressively, over several frames), it draws at two resolutions every frame, so the cache repaints twice a frame. Every pointer move restarts this, hence 30 s+.
  - Fix: a cache per resolution (2 slots).
  - Each layer is painted off the critical path, in slices, with a spinner over the map until it's ready.
  - The overlap is rechecked in a real-pointer headless run after the fix.

## Build list

| # | Change |
| --- | --- |
| 1 | Opened maps (visual 1 "intro to NL" and visual 3 full map): wheel or pinch on that page zooms the map, not the magazine; drag pans a zoomed map; on the other page zoom stays normal. Pages get a `wheel` hook; while a map is zoomed in, page turning is off over its page. |
| 2 | Newspaper: a slide swap with the magazine (see above). |
| 3 | June 2026 annotation on the pipeline line graph. |
| 4 | Remove mortgage rates; a new verdict box with the tests above. |
| 5 | Cancellations bars under the gap chart: taller (about 80 px), darker, hover card per month. |
| 6 | KPI shows 119,922, not 120,000. |
| 7 | Drop the May 2019 label from the gap lens. |
| 8 | Proximity hover on the mountain in the film: a red pen circle draws in, with "Mountain in the Netherlands." in red Caveat; fades out when the pointer leaves. |
| 9 | "The record, unbeaten since." becomes "The unbeaten record". |
| 10 | Remove the wages heatmap strip. |
| 11 | "Natura 2000": green underline at rest, green highlighter fill on hover (no outline). |
| 12 | Small map: the same lift on its own hover as from the text; pointer cursor. |
| 13 | Fix home charts showing through the opened map. |
| 14 | Spinner while a layer paints; the cache fix. |
| 15 | Hover outlines with round joins (no miter spikes), on both maps. |

## Round 2, as built

| # | Change |
| --- | --- |
| 1 | Pages get `wheel`, `grab`/`drag`/`release` hooks (`Interaction`, `PageCanvas.wheel/grab/drag/release`). `main.ts` offers the wheel to the page under the pointer before zooming the magazine, and takes drags in the capture phase, so a page never turns under a map drag. Visual 3 `FullMap`: a zoom view folded into `fit()`, up to 12×, clamped to its frame, with a "Whole country" pill. Visual 1: the zoom applies after the map's lean-back projection (positions zoom, lines and labels keep their size), clipped clear of the title, the way back and the key. Both reset when the map closes. |
| 2 | `src/paperSwap.ts`: the magazine slides down and out, the 1472 × 1840 broadsheet (`broadsheet()` in visual2.ts) slides up into its place with its own float shadow; the camera frames whichever is in place. The blue "Back to the magazine" link and the magazine's own note sit in HTML beside the sheet; Escape also swaps back. The sheet's footer says it is a reconstruction. Six of the seven construction photos are used, in `public/images/newspaper/`. |
| 3 | June 2026, on the line graph: CBS (news release of 20 November 2026; 86098 table notes) puts the peak down to councils registering permits early, ahead of the ACM's grid-priority rules from 1 July 2026, and expects most of them to stand. |
| 4 | Mortgage rates are gone. `lagRobustness()` in stats.mjs writes four checks into v2.json, and the page shows them as four cards: "Can we tell? Not from this data." |
| 5 | Cancellations: 84 px tall, on their own axis, with a card per month (that month, against permits granted, that year's total). |
| 6, 9, 10 | 119,922 everywhere the gap is named; "The unbeaten record"; the wages strip is gone, and the strips are 64 px shorter. |
| 7 | The May 2019 label is gone. It explained a dip in permits, not where the homes went. |
| 8 | `MountainNote` over the film. |
| 11, 12, 15 | The span tone draws an underline, and a highlighter when lit. The small map lifts on its own hover. Hover outlines use round joins. |
| 13 | Root cause: `stage.bind` stopped easing within 0.002 of the target, so a hidden element could be left at about 0.0019 opacity and still draw. The ruler and bands then set `globalAlpha` themselves, which threw that fade away and drew them at full strength over the map. Fixed both ways: fades are now exact (also in visual 1's `fadeWithMap`), and `alpha()` from elements.ts keeps an element's own fade. |
| 14 | `FullMap` keeps up to six pictures (layer × resolution × zoom view) and paints a missing one off the draw call, showing a spinner until it is ready, or the nearest picture scaled to the view while a zoom moves. `NatureMap` keeps two, keyed without its hover lift. |

## Round 3 (as built)

| # | Ask | What changed |
|---|-----|--------------|
| 1 | Intro map full view: no white boxes; title fades on a close zoom; Back stays; legend without its box | Clip rects dropped; `fadeWithZoom` (visual1-explore) fades the chapter label and title from 1.4× to 2.3×; Back drawn last with a paper rim; `DensityKey` gets a halo, no panel; "Whole country" pill kept inside the left page |
| 2 | No blank space while zooming (V1 and the Natura 2000 map) | V1: the whole-country picture always under the zoom preview, two-slot cache, municipalities outside the view skipped, 110 ms settle. FullMap: whole-country picture per layer kept and drawn under any zoom; painted alongside a first close zoom |
| 3 | Layer pills seemed to do nothing | Not reproduced with real clicks (DPR 1 and 2): switch, spinner and paint work, 40-110 ms a layer. Hardened: a click now tells the element where it lands (no stale hover), one element failing to draw no longer freezes the page, a failed layer says so instead of spinning. Also fixed a negative first-frame dt that could start the newspaper swap |
| 4 | Drop "Can this map show which homes nitrogen held up?" | Removed |
| 5 | Cancelled bars: hover picks the bar to the right; a bit shorter | Pointer picking meets the paper at its resting height (leafthrough's lift x bulge) instead of z = 0, which shifted hits outward; bars 84 to 66 |
| 6 | Material prices: only what is sure, nothing addressed to the editor | Delay slider, r chart, "Can we tell?" cards, method note and "show me" removed. Now: the two strips on the same months, and four sourced figures (materials +14.8% 2022; starts −21.1% 2023; mortgage rates 1.7% to 3.4% over 2022, so the two can't be separated; permits 87,198 to 27,233 in 2008-2013 while material prices moved 2.1% a year at most) |
