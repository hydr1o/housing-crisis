# Final visual plan

Draft, 6 December 2026. This is the editor's draft (marked **(incl.)**) with the gaps filled in: data for every element, interactions, the text page and open checks. Items marked ⚠ need a decision or a fact check before design starts.

## Overview

| # | Chapter | Visual | Pages | Interactive |
| --- | --- | --- | --- | --- |
| 1 | Background and prerequisites | Introduction to the Netherlands | 1 | — |
| 2 | Background and prerequisites | Construction of the Netherlands | 2 | "Why?" 1970s mode, "Influence?" |
| 3 | Background and prerequisites | The nitrogen block | 2 | Natura 2000 map |
| 4 | Background and prerequisites | The grid block | 1 | — |
| 5 | The crisis | The shortage: demand | 1 | — |
| 6 | The crisis | Buying | 1 | "Why?" on mortgage rates |
| 7 | The crisis | Social housing | 1 | — |
| 8 | The crisis | Rent | 1 | — |
| 9 | Geography | Buying and rent map | 2 | Map with time slider |
| 10 | The way out | Forecast | 1 (+1 optional) | Scenario model |
| 11 | The way out | Where would 384,000 homes go? | 2 | Three modes, one slider |

**Page budget:** 15 visual pages + 11 text pages = 26 pages, or 27 with the optional model page. ⚠ This is above the 8–12 visual pages set earlier. If the budget still holds, the easiest cuts are visual 4 into visual 3 (one "Locks" spread), and visual 10 into visual 11.

**Narrative:** Visuals 1–4 explain why the country can't build: a crowded country, a building machine that slowed down, and two legal and physical locks. Visuals 5–8 show what that does to people who need a home. Visual 9 shows how the crisis spread across the map. Visuals 10–11 show when it could end and where the missing homes would physically go. Visual 11 closes the loop with visual 1: a country that once built new land (Flevoland) could do it again.

---

## Background and prerequisites

### Visual 1. Introduction to the Netherlands

**Role:** the opening slide. The reader meets a small, crowded, engineered country before any crisis number appears.

**Visual page**
- **(incl.)** Map of the Netherlands shaded by population density per municipality, with the Randstad standing out.
- **(incl.)** Density compared with Europe: the Netherlands at 529.5 people/km² against the EU average of 109.7 (Eurostat tps00003, 2024). Neighbours for scale: Belgium 389.1, Germany 236.4, France 108.5. Malta (1,817) is denser. ⚠ Check the full ranking before writing "second-densest in the EU".
- **(incl.)** Ship blueprints as the aesthetic layer: line drawings of Dutch ships behind the map. They link to the shipbuilding and water-engineering tradition behind reclaimed land, which returns in visual 11 (Flevoland, Woningdam).
- Three or four facts about the country set as large figures: 18.04 million people, 8.43 million households, 8.27 million homes (CBS 86165, 2025), and the share of land below sea level.

**Text page:** the people, the culture of living (small homes, row houses, cycling cities), and a country that has always had to make space for itself.

**Data**
- Eurostat tps00003 (density by country, have it).
- CBS 86165 (population and households per municipality, have it).
- CBS municipal land area (86211 or the CBS area table).
- Municipal boundaries from PDOK/CBS Wijk- en Buurtkaart.

**Open checks:** ⚠ licence for any historical ship blueprints; drawing our own avoids the question.

---

### Visual 2. Construction of the Netherlands

**Role:** how fast the Netherlands used to build, why it slowed, and what new homes look like now.

**Visual page**
- **(incl.)** Homes built per year since 1921 (CBS 82235). The 1973 peak of 157,000 is highlighted with a one-line note, against about 70,000 a year now.
- **(incl.) "Why?" button on the 1970s peak.** Clicking it switches the magazine into a 1970s black-and-white newspaper page. It carries a fictional reported article about building in the 1970s, illustrated with period photos.
  - **What to say in it:** the post-war housing shortage (in the late 1940s the shortage was called "public enemy number one"), baby boomers reaching adulthood, smaller households, generous state building subsidies, and the growth-town policy (groeikernen) behind new towns such as Almere, Lelystad and Zoetermeer.
  - **Photos:** the Anefo press-photo collection at the Nationaal Archief is largely released under CC0. ⚠ Check the licence of each photo used.
  - ⚠ **Label the article clearly as a fictional reconstruction**, so readers don't take it as a real 1970s source. Keep every number in it real (CBS 82235).
- **(incl.)** Heatmap of building material costs over time, with a heatmap of construction wages directly below on the same time axis. Both come from CBS 85728 (input price index for new homes: materials and wages, monthly). It shows the 2022 materials shock first, then the wage wave of 2025.
- **(incl.) "Influence?" button on the materials heatmap.** It brings up the permits / started / completed chart (CBS 86098, monthly since 2015) on the same axis and tests the link.
  - **Method:** correlate cost change with starts at lags of 0–24 months.
  - Show the result honestly, including "no clear link" if that is what the data says.
  - Starts fell by a fifth in 2023 after the cost shock, so a lag is plausible.
- **(incl.)** The pipeline gap. Since 2015 about 120,000 more homes were permitted than completed (CBS 86098).
  - ⚠ **Correction:** this is not "never built". Building takes about 23 months from permit to keys (CBS 86260), so at about 75,000 completions a year roughly 140,000–150,000 homes are always legitimately in the pipeline.
  - The 120,000 is pipeline growth plus permits that lapse; CBS does not count lapsed permits.
  - **Suggested framing:** "Permits at a record, completions flat: 120,000 homes permitted but not finished."
- **(incl.)** New homes are getting smaller (CBS 86084).
  - What the data shows: in 2024, 50–75 m² overtook 100–150 m² as the most common size of a new home.
  - ⚠ The "15–25 m²" in the draft is not supported. CBS's smallest class is "under 50 m²". Show the rising share of homes under 50 m² and 50–75 m² instead. If student or micro units of 15–25 m² matter, that needs another source.

**Text page:** a century of building in four phases: post-war recovery, the 1970s peak, the slowdown, and today's stuck pipeline. Building costs explain only part of the price rise: costs rose ×2.4 since 1996, house prices ×4.6 (CBS 80334, 85773).

**Data:** CBS 82235, 85728, 86098, 86260, 86084 and 80334 (all live in datasets.html). Anefo photos (Nationaal Archief).

---

### Visual 3. The nitrogen block

**Role:** the first lock. Why a home near protected nature can't get a permit.

**Text page**
- **Natura 2000:** about 160 protected nature areas in the Netherlands. Many receive more nitrogen than their habitats can take (the critical deposition value, KDW), mostly ammonia from livestock farming, then traffic and industry. EU law forbids permitting projects that add nitrogen to an overloaded area without proof of no harm.
- **Timeline of the lock:**
  - **29 May 2019:** the Raad van State strikes down the PAS (ECLI:NL:RVS:2019:1603).
  - **1 January 2020:** the Spoedwet aanpak stikstof (a 2019 law) takes effect.
  - **1 July 2021:** construction exemption (bouwvrijstelling) introduced.
  - **2 November 2022:** the Porthos ruling (ECLI:NL:RVS:2022:3159) strikes the exemption down.
  - **18 December 2024:** internal offsetting (intern salderen) can no longer be used without a permit.
  - **22 January 2025:** Greenpeace v. State judgment (ECLI:NL:RBDHA:2025:578); appeal pending.
  - **2027 at the earliest:** the planned 1 mol threshold (rekenkundige ondergrens), currently aimed at 1 July 2027 and conditional.
- **Today:** the de facto threshold is 0.005 mol/ha/year, practically zero, against an average deposition of about 1,305 mol/ha/year (AERIUS 2026).

**Visual page**
- **(incl.)** A large nitrogen atom illustration as the page's picture: nucleus and electron shells drawn in the style of a scientific plate.
- **Research findings:**
  - **EIB, March 2025:**
    - 36% of planned homes add less than 0.005 mol and 78% less than 0.1 mol.
    - The December 2024 rulings make 9,500 homes unpermittable in 2025–2030 and send 45,300 more into ecological assessment.
    - A 1 mol threshold would free 96%.
  - **"Who's counting" strip:** Bouwend Nederland says 244,000 homes to 2030 are blocked (about €93.5 bn); EIB says the impact is at most 9%. The gap is method: exposure versus permits actually refused.
  - **IPO (provinces), October 2025:** nitrogen affects more than 50% of the national target of 999,029 homes. About half of planned homes are within 5 km of a Natura 2000 area: 80% in Gelderland and Noord-Brabant, 41–42% in Zuid- and Noord-Holland.
- **Scale ruler:** 0.005 against 1 against 1,305 mol/ha/year.
- **(incl.)** The permits / started / completed chart (CBS 86098) with the 2019, 2022 and 2024 rulings marked as milestones, to test whether permits dipped after each one.
- **Interactive map (idea):**
  - Natura 2000 boundaries (PDOK) with a 5 km buffer, over planned or ongoing building sites.
  - **Correlation idea:** compare lead times or the share of stalled projects per region (CBS 86260 by region, provincial plan capacity) with each region's share inside the buffer.
  - ⚠ Only feasible if project locations can be obtained. See open research below.

**Open research (continue):**
- Project-level data is not public (the AERIUS Register and the housing deposition registry, SSRS). Ask the provinces for their stalled-project lists.
- Find the provincial plan-capacity locations.
- Track the 1 mol threshold bill (November 2026).
- Get RIVM deposition grids (1 km², from 2005) for a deposition map layer.

**Data:** RIVM open data (deposition grids, Natura 2000 deposition per hectare), RIVM Monitor stikstofdepositie (yearly), PDOK Natura 2000 GeoJSON, EIB March 2025, IPO "Nationaal rapport randvoorwaarden woningbouw 2025", Raad van State rulings. Full source list: `reports/Grid and nitrogen housing data.md`.

---

### Visual 4. The grid block

**Role:** the second lock. Homes are finished or ready, and the power grid can't connect them.

**Text page**
- **The problem:** the electricity grid is full in large parts of the country, because demand from electrification (heat pumps, EVs, industry) and supply from solar and wind grew faster than cables and substations.
- **Rules:**
  - New large users wait in a queue (wachtrij).
  - From 1 July 2026 small consumers, including new housing estates, joined one combined queue; reserved capacity for small consumers ended.
  - Under the regulator's priority framework (ACM, December 2025) housing is in the third priority category.
- **Timeline:**
  - **End of 2022:** the national grid-congestion action programme (Landelijk Actieprogramma Netcongestie, LAN) starts.
  - **11 March 2025:** a court orders ACM to redo its priority framework.
  - **December 2025:** the new ACM framework is published.
  - **April 2026:** the grid in Flevoland, Gelderland and Utrecht is declared at its limit.
  - **1 July 2026:** one combined queue.
  - **7 July 2026:** protest letter from the municipalities' association (VNG).
  - **1 October 2026:** municipalities can apply for capacity for homes delivered within 10 years.
  - **2 November 2026:** regional update; 224 organisations connected since June, the Utrecht region still closed.
  - **25 November 2026:** debate in a Tweede Kamer committee.
  - **1 January 2028:** planned national rules for grid-aware new construction.
  - **2033–2035:** TenneT's expansion of the high-voltage grid in the region.

**Visual page:** every number found so far.

| Figure | Value | Source and status |
| --- | --- | --- |
| Large-user offtake queue, regional operators (requests) | 668 (2022) → 6,065 (2023) → 11,922 (2024) → 15,154 (end 2025) → 15,498 (30 Jun 2026) | LAN progress report, Oct 2026. Verified; PDF charts only. 2022–24 labels read from chart order |
| Same queue in MW | 811 → 3,472 → 6,739 → 9,305 → 9,986 | same |
| Feed-in queue, regional operators (requests) | 1,991 → 6,423 → 8,440 → 8,612 → 8,558 | same |
| TenneT queue, offtake / feed-in requests | 107/104 → 237/227 → 279/256 → 210/168 → 205/156 | same |
| New small-consumer connections per year | flat at about 104,000–110,000; 53,245 in H1 2026 | same |
| Homes registered with grid operators before 1 Jul 2026 | about 600,000 for the next three years (normal output about 285,000 over three years, so inflated by the deadline rush); more than half connectable | trade press (Solar Magazine), Sep 2026. No primary release found |
| Enexis | 140,000 registered, about 54,000 connectable, about 86,000 waiting | trade press, Sep 2026 |
| Stedin | about 270,000 registered, 253,000 (90%) connectable, about 24,400 waiting, across about 18 substations | trade press, Oct 2026 |
| Homes waiting, Enexis + Stedin | at least about 110,000 (our sum; Liander unknown) | derived; label "at least" |
| Share of housing construction affected to 2030 | more than 30%, "possibly much more" | IPO (provinces) report, Oct 2025. Verified; expert-scored estimate |
| Homes affected if connections stop from 2027 | at least 120,000 in Flevoland, Gelderland and Utrecht | IPO, Oct 2025 |
| Expected housing production loss | 25% in 2027, rising towards 40% in 2028 | Bouwend Nederland, NEPROM, Aedes, Techniek Nederland, 24 Nov 2026. Estimate, method not published |

- **Suggested charts:**
  - The queue line rising steeply against flat household connections.
  - Per-operator bars of homes connectable versus waiting.
  - The dual-track timeline shared with visual 3.
- **Name the gap on the page:** there is no official monitor of homes waiting for a connection. A dashboard agreed in March 2024 was still not built in October 2025.

**Next data point:** Netbeheer Nederland's "Stand van de Uitvoering" for H2 2026, expected around April 2027. It is the first to show housing inside the queue.

**Data:** LAN progress reports and Netbeheer Nederland "Stand van de Uitvoering" (PDF), the national capacity map (capaciteitskaart, snapshot only, no history), IPO 2025, operator statements. Full source list: `reports/Grid and nitrogen housing data.md`.

---

## The crisis

### Visual 5. The shortage: demand

**Role:** the size of the hole, and who falls into it.

**Visual page**
- **(incl.)** The main number: **384,000 homes short, 4.6% of the stock** (Primos). A healthy market runs about 2% short, so people can move.
  - ⚠ **The draft says ~370,000.** 4.6% of 8.27 million homes is about 380,000, which matches 384,000. Use 384,000 everywhere (also in visual 11), unless a newer Primos figure replaces both.
- **(incl.)** Comparison with the EU.
  - ⚠ No harmonised EU "housing shortage %" exists, so a like-for-like line chart of shortage is impossible.
  - **Credible proxies for a multiple-line graph:**
    - Eurostat overcrowding rate (ilc_lvho05a).
    - Housing cost overburden by tenure (ilc_lvho07a, already in datasets.html: 39.5% of Dutch market renters overburdened, twice the EU rate).
    - Dwellings per 1,000 inhabitants (OECD Affordable Housing Database).
  - Pick one or two, and say on the page that these are proxies.
- **(incl.) Who is at risk?**
  - Young adults living with their parents.
  - Students: shortage of about 20,200 student homes (Landelijke Monitor Studentenhuisvesting 2026).
  - Low-income private renters: 43% of income on housing.
  - People in the social-housing queue.
  - First-time buyers.
  - The homeless: 33,000 adults aged 18–65, up 24% since 2022 (CBS 85616).
- **(incl.) How many homes are missing, and how many people search without finding?**
  - 427,000 households searching against 43,000 homes free (Primos).
  - WoON survey: 1 in 10 adults, and 26.5% of young adults living with their parents, want to move but can't find a home (7.7% in 2018). Nearly 1 in 3 in Flevoland, Noord-Holland and Utrecht, 1 in 8 in Zeeland.
  - The 100-people grid shows this share filled in.
- **Myth box:** "But homes stand empty." Vacancy is 2.5%, mostly between occupants (CBS 86286).

**Text page:** what a shortage means (households minus homes, plus a healthy reserve), and why households grow faster than the population: more people live alone (CBS 86030).

**Data:** Primos (manual), WoON 2024 (manual; per age group and province still to collect), CBS 85616, 86286, 86030, Eurostat ilc_lvho05a / ilc_lvho07a, OECD Affordable Housing Database, Kences student monitor.

---

### Visual 6. Buying

**Role:** door one. A home now costs about ten years of income.

**Visual page**
- **(incl.)** House-price index since 1995, nominal and inflation-adjusted (CBS 85773 monthly + 83131 CPI). Real prices are well above the 2008 peak.
- **(incl.)** Years of salary: average price ÷ median household income. Under 7 in 2013, over 10 now (CBS 83625/85773 + 83932).
  - **Comparison with the US, EU and Asia:** ⚠ absolute "years of salary" is not comparable across countries, because income and price definitions differ.
  - Credible options: the OECD price-to-income ratio index (relative to a base year, covers the US, most EU countries, Japan and Korea), or Eurostat HPI for the EU.
  - Demographia's median-multiple ranking covers the US, UK, Canada, Australia, Hong Kong and Singapore, but ⚠ check whether it covers the Netherlands.
- **(incl.) Mortgage rates as "Why?"** on spikes and dips (ECB MIR, monthly). Rates went from about 1.6% (autumn 2021) to above 4% (late 2023), so the monthly payment rose while prices fell 6% in 2022–23. Each "Why?" marker opens a short explanation at the anomaly.
- **(incl.)** Prices per region, not as a map: a sorted dot or slope chart per province, 2013 against 2025, from CBS 83625. It shows the levels and the catch-up of cheaper provinces (Flevoland grew fastest, Zeeland slowest). Optionally a top/bottom-10 municipality strip (Blaricum about 4× Kerkrade).
- **Who buys:** first-time buyers against investors, and investors selling rental homes after the 2024 rent law (Kadaster, manual). This links to visual 8.

**Text page:** cheap money in the 2010s, the 2022 rate shock, and why a falling price did not make homes cheaper to buy.

**Data:** CBS 85773, 83131, 83625, 85792, 83932, 86380, ECB MIR, Eurostat prc_hpi_q, OECD house price database, Kadaster (manual).

---

### Visual 7. Social housing

**Role:** door two. A queue as long as a childhood.

**Text page:** how Dutch social housing works.
- **Who owns it:** housing associations (woningcorporaties) are private non-profit organisations with a public task under the Woningwet. They own about 28% of all homes, about 2.3 million (CBS 82900).
- **Who gets in:** rents stay below a legal cap (the liberalisation threshold, ⚠ check the 2026 value). Tenants must be under an income limit.
- **How homes are handed out:** through regional allocation systems, mostly by registration time (inschrijfduur), sometimes by lottery or urgency.
- **Why the stock stopped growing:** the landlord levy (verhuurderheffing, 2013–2022) took billions from associations that could otherwise have gone into building. It was abolished in 2023.

**Visual page**
- **(incl.)** Housing stock by owner and landlord type (CBS 82900).
  - Corporations fell from 31 to 28 of every 100 homes since 2012.
  - Of about 890,000 homes added since 2012 they own only 62,000 more: 6 of every 100.
  - Private individual landlords are now shrinking too (CBS 2026).
- **(incl.)** Waiting time as people in front of a door: from young to old, each figure a year older. Amsterdam region 10–12 years; Utrecht 671 responses per home (allocation reports, manual).
- Only about 4–5 in 100 social homes come free each year: low turnover is why the queue barely moves.

**Data:** CBS 82900, 86286. Allocation reports: WoningNet, Woonnet Haaglanden, Woonmatch and others (manual; more regions to collect).

---

### Visual 8. Rent

**Role:** door three. Up every year, and the heaviest bill.

**Visual page**
- **(incl.)** Rent index since 1959 (CBS 70675), in the same visual language as the house-price index in visual 6 so the two can be compared. Rents rose every year since 1960, and faster than inflation since 1996 (+121% vs +97%).
- **Rent increase by type:** social, mid-tier and free sector (CBS 83163). The free sector led until 2023, then social rents caught up at 4–6% a year.
- **(incl.)** Share of income spent on housing (CBS 85949): private renters 30%, the poorest fifth of private renters 43%, corporation tenants 25%, owners 16%.
- **(incl.)** Pararius: average reactions per free-sector listing, per quarter.
  - Series: 8 (Q1 2021) → 33 (Q1 2023) → 46 (Q1 2025) → 25 (Q1 2026) → 23 (Q3 2026).
  - Pararius's own reading: fewer reactions do not mean less competition, because supply shifted to expensive homes.
  - Source: `reactions-per-listing.md`. Fill the missing quarters.

**The 2024 rent law (text page plus charts)**
- **What changed on 1 July 2024:**
  - The Affordable Rent Act (Wet betaalbare huur) extended the points system (WWS), which caps rent by a home's quality, to mid-rent homes up to 186 points. ⚠ Check the 2026 rent cap that matches it.
  - The Fixed Rental Contracts Act (Wet vaste huurcontracten) largely ended temporary contracts.
- **Intended effect:** lower rents for about 300,000 mid-rent homes. ⚠ Check the ministry's figure.
- **Consequences seen since:**
  - Private investors sell rental homes when tenants leave (uitponding). Reported: "investors sold more than 65,000 rental homes in 2025" (NOS). ⚠ Open the Kadaster source.
  - The free-sector supply on Pararius shrinks.
  - First-time buyers pick up the sold homes.
- **Charts that can show it:**
  1. Homes owned by private landlords before and after 2024 (CBS 82900, 86286).
  2. Investor sales against purchases per quarter (Kadaster).
  3. Pararius supply and reactions per listing, with the law date marked.
  4. Mid-tier rent increases (CBS 83163).
- **The honest verdict:** cheaper rents for sitting tenants, fewer homes for newcomers. Let the charts carry both sides.

**Data:** CBS 70675, 83163, 83162, 85949, 85950, 82900, 86286, Pararius Huurmonitor, NVM/VGM NL (45 reactions per home in Q4 2025, cross-check), Kadaster, Eurostat ilc_lvho07a.

---

## Geography

### Visual 9. Buying and rent map

**Role:** how the crisis moved out of the Randstad. Large, interactive, two pages. The form is still open.

**Visual page:** a map of the Netherlands by municipality with a time slider and a buy/rent switch.
- **Buy layer:** average house price per municipality per year (CBS 83625, from 1995), or the price index per region (CBS 85792).
- **Rent layer:** rent increase per region (CBS 83162).
  - ⚠ No official rent level per municipality exists.
  - Options: Pararius asking rents per city (manual), or WOZ value per municipality as a proxy for housing value.
- **The flow:** animate the year of fastest growth per municipality. The wave starts in Amsterdam (2013–2020), then the order flips after 2020, with the north and east growing fastest. Optional flow arrows from CBS migration between municipalities, already in this project's moves network (moves.html), to show buyers moving out of the Randstad.

**Text page:** the wave in three moments: 2013, 2020 and 2026.

**Data:** CBS 83625, 85792, 83162, 86165, CBS migration flows (moves.html), PDOK boundaries. Municipal mergers need a fixed geography (use the 2026 boundaries, as CBS 86380 does).

---

## The way out

### Visual 10. Forecast

**Role:** when does the crisis end, and what decides it.

**Visual page**
- **(incl.)** When is it expected to end?
  - Official line: at 100,000 homes a year the shortage returns to a healthy 2% between 2031 and 2034 (Primos / ministry).
  - At today's pace of about 70,000, the 2040s, or never.
- **(incl.)** The share of people living alone keeps rising: about 7 in 10 extra households to 2050 are single people (CBS 86030).
- **(incl.)** Building speed made visible: completions per year against the 100,000 target, and lead time from permit to keys (16 → 23 months, CBS 86260).
- **Interactive scenario model** (here or on its own page)
  - **Levers:** building pace, household growth, people living alone, migration, and the share who want to move.
  - **The model:** shortage next year = shortage this year + growth in households − net growth in homes.
  - **Inputs:**
    - Households: CBS 86030, with CBS's own low/high forecast intervals.
    - Net growth in homes: completions minus demolitions (CBS 82235, 86098).
    - Start value: Primos 2026.
    - Migration and living alone: CBS forecast variants.
  - **Credibility rules:**
    1. Backtest 2015–2025 against Primos's published shortage estimates and show the fit.
    2. Show an uncertainty band from CBS's forecast intervals, not a single line.
    3. Show Primos's own forecast as a reference line.
    4. Keep "people who want to move" (WoON) as a separate hidden-demand layer, because it is not part of the Primos shortage definition.
    5. Publish the method and sources in a box on the page.
  - **The punchline** ("at today's pace the crisis ends around 2040") must come out of the model, not be written in advance.

**Data:** CBS 86030, 82235, 86098, 86260, Primos 2026 (manual), CBS population forecast intervals, WoON.

---

### Visual 11. Where would 384,000 homes go?

**Role:** the finale. One slider towards a healthy market, with three ways to place the missing homes. Big and interactive, two pages.

**The slider:** from today's 4.6% shortage down to 2% (healthy) and 0%. The EU average can't be used as a target, because no EU shortage figure exists (see visual 5). The default end point is 2%; 0% is shown as "no reserve left".

**Population that moves in:** 384,000 homes × 2.18 people per home (NL average: 18.04 million people ÷ 8.27 million homes, CBS 86165, 2025) ≈ 837,000 people. That is the upper bound. Shortage households are smaller than average (many singles), so about 575,000 at 1.5 people per home. Show the range.

#### Mode i. New province: Woningdam

As the slider moves, land rises in the Markermeer and the city of Woningdam grows on it.

**Calculation from CBS 86211 (land use 2022) and 86165 (homes 2025):**

| Step | National average (NL) | Flevoland average |
| --- | --- | --- |
| Homes / residential land | 8,274,478 / 258,068 ha = **32.1 homes/ha** | 187,199 / 6,361 ha = **29.4 homes/ha** |
| Residential land for 384,000 homes | **≈ 11,980 ha (120 km²)** | **≈ 13,050 ha (130 km²)** |
| Full city ÷ residential land | 597,306 / 258,068 = **2.31** | 17,434 / 6,361 = **2.74** |
| Complete city area | **≈ 27,700 ha (277 km²)** | **≈ 35,800 ha (358 km²)** |
| City share of all land | 597,306 / 3,362,600 = 17.8% | 17,434 / 141,494 = 12.3% |
| Province with the same land mix | ≈ 1,560 km² | ≈ 2,910 km² |

- **"Full city"** = built-up land (homes, shops and hospitality, public and social facilities, business parks) + traffic land + urban green + sports fields + allotments + day recreation + cemeteries.
- **City land mix** (NL average, used to draw the city): residential 43%, business parks 16%, traffic 17%, urban green and sport 14%, shops, facilities and other 10%.
- **Province land mix** (NL average): agriculture 64%, nature 16%, built-up 12%, recreation 4%, traffic 3%, semi-built-up 1%.

**What this means:**
- The city fits; the province doesn't. A complete Woningdam at national density needs about 277 km², roughly 40% of the Markermeer (⚠ about 700 km², check the exact surface). A full province with the national mix of farmland and nature would be about 1,560 km², more than double the lake and larger than Flevoland's land (1,415 km²).
- **Suggested design:** the slider builds the city; a second toggle "with farmland and nature like the rest of NL" shows the province outline spilling far beyond the Markermeer. That is a strong closing image.
- **Note:** land use is 2022 and homes are 2025, so densities are slightly overstated; the difference is under 5%.
- With 575,000–837,000 people, Woningdam would be the second- or third-largest city in the Netherlands, after Amsterdam and around Rotterdam's size. ⚠ Check current city populations.

#### Mode ii. Randstad increase

- **Picture:** 3D BAG building data (TU Delft, open, LoD 1.2), simplified to blocks. Existing buildings in white, new buildings in red.
- **Interaction:** as the slider moves, red blocks grow around Amsterdam, Rotterdam, The Hague, Utrecht and other big cities. The user switches between cities.
- **Where the new blocks go:**
  - First on real building sites (CBS 86211 "bouwterrein").
  - Then on permitted and started sites (BAG building status "bouwvergunning verleend" and "bouw gestart").
  - Then on planned locations (the provinces' plan-capacity monitors).
  - Then densification of existing areas.
- **Figures on the chart:** homes added, population increase, density (people/km²) before and after, compared with today's densest Dutch municipality.
- **Optional:** building-level ML. Predict which permitted sites get built and how fast from BAG status history.

#### Mode iii. Small provinces increase

- **Picture:** the Randstad stays untouched. Red blocks grow around cities in Friesland, Drenthe, Groningen, Zeeland and others.
- **Demographic shift:**
  - Estimate where new residents would come from with a gravity model built on CBS migration flows between municipalities (the moves network already in this project).
  - Add CBS commuting data on home and work regions. ⚠ Identify the exact table.
  - Show: population change per province, new commuting flows to Randstad jobs, and the age profile of movers (young households).
- **Honest caveat on the page:** these are scenario estimates, not forecasts.

**Data:** CBS 86211, 86165, 86030, 3D BAG (3dbag.nl), BAG (Kadaster/PDOK), provincial plan-capacity monitors, CBS migration flows, CBS commuting statistics.

---

## Cross-cutting checks before design

1. Use 384,000 (4.6%) everywhere, not 370,000.
2. Reword "120,000 never built" to "permitted but not finished".
3. Drop "15–25 m²" unless a source is found.
4. Label every EU comparison as a proxy.
5. Label the 1970s article as fiction and check the photo licences.
6. Base the forecast punchline on the model output only.
7. Label grid figures from the trade press as such until primary releases are found.
8. Agree the page budget: 26 pages as drafted.

## Related files

- `research/reports/Grid and nitrogen housing data.md`: full grid and nitrogen source report.
- `research/reactions-per-listing.md`: Pararius and other reaction-count sources.
- `datasets.html`: all live datasets (CBS, Eurostat, ECB).
