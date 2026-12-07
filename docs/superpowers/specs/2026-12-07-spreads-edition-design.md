# Spreads edition: design

Date: 7 December 2026. Source plan: [`final-visual-plan.md`](final-visual-plan.md) (the editor's draft of 6 December 2026, copied here unchanged). This document says how that plan gets built on top of what the repository already has. Where it is silent, the plan rules.

## Intent

The group's final piece on the Dutch housing crisis follows the editor's plan: eleven visuals in four chapters (background and prerequisites, the crisis, geography, the way out), each with a visual page and a text page, about 26 pages. It replaces the seven-figure scrolling story as the main page (`index.html`). It must also carry the course: the blueprint (Week 8, Friday 29 January 2027) needs at least 14 pages and at least 7 visualisations, each with a data, a method and an interpretation paragraph, and the course weeks on networks and text networks should be visible in the work.

## Decided with Dodo (7 December 2026)

1. **Format: flat spreads.** Each chapter is a full-screen two-page spread in the browser: text page on the left, visual page on the right. No WebGL page flip.
2. **Fold in the three structures the plan leaves out**, all already built on real data:
   - the tenure **tree** (treemap, CBS 82900) becomes the stock-by-owner chart of visual 7;
   - the **moves network** (CBS 81734) becomes the migration flow layer of visual 9;
   - the parliamentary **text network** (Tweede Kamer motions) goes into visual 8, beside the 2024 rent law.
3. **Build order: all spreads first, then the interactives.** Pass 1 builds all eleven spreads with every static chart and the text pages on real data. Pass 2 adds the interactives one at a time.
4. **Pass 1 is due for the final presentation, Monday 14 December 2026** (Week 7, 30% of the grade): all eleven static spreads on screen. Pass 2 runs after it, to the blueprint deadline.
5. **Research files:** Dodo adds the group's `Grid and nitrogen housing data.md` and `reactions-per-listing.md` to the repository (under `docs/research/`). The manual grid, nitrogen and Pararius figures are taken from them, with the sources they cite. Until they arrive, those spreads are built with the plan's figures marked as pending.

## Builder's calls (marked, open to correction)

- **Blueprint figures:** the blueprint keeps its seven current write-ups. Every one of those charts carries into a spread: price index (figure 1) into visual 6, homes built (2) into visual 2, the municipality map (3) into visual 9, the moves network (4) into visual 9, the text network (5) into visual 8, the tenure tree (6) into visual 7, the EU hybrid (7) into visual 5 as its EU proxy. `story.html` stays until all seven render in the spreads.
- **Submission format:** the spreads edition is a web piece (shown at the presentation and linked from the blueprint). The blueprint stays the printed document. The spreads get a plain print stylesheet only, no print layout.
- **Drawings:** the ship line art (visual 1) and the nitrogen-atom plate (visual 3) are drawn as SVG in the build; the group may replace them.
- **Forecast data (pass 2):** the model starts with a data check. The backtest uses whichever yearly Primos shortage estimates are public, and the page says how many points it rests on. The band comes from CBS forecast intervals or, if CBS publishes none for households, from its low and high variants, and the method box says which.
- **Pass 2 cut-off:** 29 January 2027. If time runs short, the Randstad 3D BAG mode of visual 11 goes first, then the gravity model of mode iii; the page then shows mode i only.
- **Schedule inside pass 1:** spreads whose data is already snapshotted come first (2, 6, 7, 8, 9, 11), then the ones that need new fetches (1, 5, 10), then those that wait on manual figures (3, 4).

## Approaches considered

| Decision | Options | Chosen, and why |
| --- | --- | --- |
| Format | flat spreads; the 3D magazine (`magazine.html`, WebGL page flip); keep the scrolling story and add chapters | Flat spreads: they keep the plan's page structure and print mapping, and reuse the charts, the night theme and eye tracking. Interactive maps and sliders inside WebGL page textures are much harder, and the scrolling story drops the page idea. |
| Course structures | fold in; follow the plan strictly; add an appendix spread | Fold in: covers tree, network and text network without new pages, each in the chapter where its data belongs. |
| Build order | spreads first; one visual at a time with its interactives; the blueprint's seven first | Spreads first: a complete document exists early, so the blueprint text can be written against it; the risk is that the showpieces land last. One at a time risks missing the closing chapters. The blueprint-first order splits the story. |

## Goals

- All eleven visuals of the plan as spreads, in the plan's order and chapters, with the plan's figures and the corrections in its "Cross-cutting checks" applied (384,000 everywhere; "permitted but not finished"; no "15–25 m²" without a source; every EU comparison labelled a proxy; the 1970s article labelled as fiction; the forecast punchline taken from the model only; trade-press grid figures labelled as such).
- Every number on a page traceable to a snapshot in `data/raw` (with `MANIFEST.json` checksums) or to a manual entry with its source.
- Eye tracking keeps working: looking at a visual opens its notes.
- The night theme and its Hallmark system (`src/story/night.css`, `night/tokens.css`) carry over.

## Non-goals

- The 3D magazine and its page flip.
- Building-level machine learning (the plan marks it optional).
- Nitrogen project locations, unless the provinces supply them during the build. The Natura 2000 map ships without project sites.
- Rewriting the blueprint document in this build. Its seven write-ups are updated after pass 1, from the text pages and notes.

## Anti-goals (a failure even if it works)

- Any invented or mock number. The rubric's lowest band names misleading visualisations, and the old magazine was criticised for mock data.
- A proxy shown as if it were the measure (EU shortage, international years of salary).
- The 1970s newspaper read as a real source.
- A forecast line written before the model produced it.

## Constraints

- **Deadlines:** pass 1 (all eleven static spreads) by Monday 14 December 2026, the final presentation. Pass 2 and the blueprint by Friday 29 January 2027 (Week 8); the blueprint write-ups follow pass 1.
- **Reproducibility (rubric):** `npm run data:fetch` and `npm run data:build` stay deterministic; new sources go through the same pipeline.
- **Licences:** CBS and Eurostat data under their open licences; Anefo photos (Nationaal Archief) checked one by one before use; ship line art drawn by the group, not copied from historical blueprints.
- **Design rules:** Hallmark v2.0.0 (the night stamp, its gates, `sloplint --render` clean of FAIL and unanswered REFLEX), the unslop rules, and every new chart palette checked with the dataviz `validate_palette.js` on the night ground.
- **AI-use log:** the course requires a declaration where AI drafts content; the text pages and glosses drafted with AI go in it.

## Structure of the page

- `index.html` becomes the spreads edition. **Builder's call, marked:** the current seven-figure story moves to `story.html` until the spreads cover all its figures, then it can go; nothing is deleted before that.
- One spread per visual. A visual the plan gives two visual pages (2, 3, 9, 11) gets a second spread used as one wide visual page. A contents spread opens the edition; each spread has an id (`#v1` … `#v11`) so it can be linked.
- **Navigation:** vertical scroll with snap to each spread, arrow and Page keys, and the contents spread. Under 900px the spreads stack (text, then visual) without snap.
- **Text page:** the plan's text-page brief for that visual, written as prose, British English, facts only from the sources. The group reviews every text page before submission.
- **Visual page:** the charts the plan lists for that visual, each a `figure.viz` with the existing notes (tabs Data, Method, Reading). Those three tabs are the blueprint's three paragraphs (data sources, methodology, interpretation), so writing them once serves both.

## Data

Already snapshotted in `data/raw`: CBS 82235, 83131, 83625, 83932, 85663, 85773, 86165, 86380, 82900, 81734; Eurostat prc_hpi_a and ilc_lvho07c; cartomap municipality and province boundaries 2025; the motions corpus.

Called live by `datasets.html` but not snapshotted (add to `fetch.mjs` with checksums): CBS 85728, 86098, 86260, 86084, 80334, 86211, 86030, 85616, 86286, 85792, 70675, 83163, 83162, 85949, 85950; Eurostat ilc_lvho07a and prc_hpi_q; ECB MIR mortgage rates.

Not in the repository yet: Eurostat tps00003 and ilc_lvho05a; OECD Affordable Housing Database and price-to-income index; PDOK Natura 2000 boundaries; 3D BAG and BAG building status (pass 2, visual 11).

**Manual figures** (Primos, WoON 2024, EIB March 2025, IPO 2025, Bouwend Nederland, LAN progress reports, operator statements, Pararius Huurmonitor, Kadaster, allocation reports, Kences student monitor) go in `data/manual/*.json`, one file per source: value, unit, period, source URL, document page or table, retrieval date. `MANIFEST.json` lists them with `"manual": true`, and every chart that uses one names it in its Data tab.

## Pass 1: the spreads (static)

| # | Visual | Pass 1 builds |
| --- | --- | --- |
| 1 | Introduction | density by municipality (map), density against EU countries (tps00003), the large figures from CBS 86165 and the share of land below sea level (source to find), ship line art |
| 2 | Construction | homes built per year since 1921 (existing figure 2, 1973 peak noted); materials and wages heatmaps (85728); permits, starts and completions (86098) with the pipeline gap framed as "permitted but not finished"; new homes by size class (86084); the lag correlation between cost change and starts (0 to 24 months) computed in the build and shown as a small static result |
| 3 | Nitrogen | the ruling timeline; the scale ruler 0.005 / 1 / 1,305 mol/ha/year; the EIB, IPO and "who's counting" figures (manual); permits chart with the 2019, 2022 and 2024 rulings marked; the nitrogen-atom plate |
| 4 | Grid | queue requests against flat small-consumer connections (LAN, manual); connectable against waiting per operator (trade press, labelled); the dual-track timeline shared with visual 3 |
| 5 | Shortage | 384,000 (4.6%); one or two EU proxies (ilc_lvho05a, ilc_lvho07a), labelled; who is at risk; the 100-person grid (WoON); the vacancy myth box (86286) |
| 6 | Buying | price index since 1995, nominal and real (85773, 83131); years of income (existing); mortgage rates (ECB MIR) with the anomalies annotated; provinces 2013 against 2025 as a slope or dot chart (83625); an international comparison only from a comparable index (OECD price-to-income), labelled |
| 7 | Social housing | the tenure tree (folded in) and the shares since 2012 (82900); waiting time as people at a door (allocation reports, manual); turnover (86286) |
| 8 | Rent | rent index since 1959 (70675) in the same visual language as visual 6; increase by type (83163); share of income on housing (85949); Pararius reactions per listing (manual); the four rent-law charts the plan lists; the text network (folded in) |
| 9 | Map | price by municipality as small multiples for 2013, 2020 and 2025 (83625, fixed 2026 geography); the rent layer from 83162 by region; the moves network as the flow layer (folded in) |
| 10 | Forecast | completions against the 100,000 target and lead time 16 to 23 months (86260); living alone (86030); the official end-date range (Primos and the ministry) as a reference |
| 11 | Woningdam | the plan's land-use calculation (86211, 86165) drawn as city against Markermeer against province outline, with the 575,000 to 837,000 people range |

## Pass 2: the interactives (in this order)

1. Visual 9: the time slider and the buy and rent switch on the municipality map, with the growth wave.
2. Visual 10: the scenario model (the plan's levers and credibility rules: backtest 2015–2025 against Primos, an uncertainty band from CBS forecast intervals, Primos as a reference line, the method box). The punchline is whatever the model gives.
3. Visual 11: the shortage slider (4.6% to 2% to 0%) with mode i (Woningdam rising in the Markermeer, and the "with farmland and nature" toggle), then mode ii (Randstad blocks from 3D BAG) and mode iii (small provinces, gravity model on the moves data).
4. Visual 2: the "Why?" 1970s newspaper mode (fiction label, real numbers, licensed photos) and the "Influence?" overlay.
5. Visual 6: the "Why?" markers on the mortgage-rate anomalies.
6. Visual 3: the Natura 2000 map with the 5 km buffer (PDOK), without project sites.

The 1970s newspaper is a light page inside a dark edition: it needs a recorded Hallmark exception when it is built.

## Left to the builder

The chart form within a visual where the plan leaves it open; the spread's internal layout; exact type sizes within the night scale; which manual figures can be found and which become a stated gap on the page; the order of work inside pass 1; the wording of text pages (group review follows).
