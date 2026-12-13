# Visual 10 plan: Forecasts

Draft, 13 December 2026, branch `visual10`. Builds on `final-visual-plan.md` (visual 10) and the opening already built: the Vivarium roof film along the foot of the left page, "chapter three *A way out*" and **Forecasts** behind its ridge, the film's own sky above.

**Question the spread answers:** *When does the shortage end, and what decides it?*

**Key metric:** the year the shortage falls to a healthy 2% of the housing stock. It is one number a reader can feel ("2034", "2044", "never") and it moves when they change a lever. The chart under it shows the path: the shortage as a % of the stock, 2018 to 2050.

---

## 1. The model: no ML, an accounting identity with honest uncertainty

### Do we need ML, AI or deep learning? No.

1. **The core is an identity, not a pattern.** The statistical shortage is housing demand minus housing stock. Next year's shortage = this year's + growth in demand − net growth in homes. No algorithm can learn this more accurately than writing it down.
2. **There is almost nothing to learn from.** Primos publishes nine yearly shortage values (2018–2026). Any learned model would overfit nine points, and deep learning needs thousands.
3. **The uncertain inputs can't be predicted from history.** What drives the outcome is migration and policy: in 2023 demand jumped by about 154,000 because of arrivals from Ukraine, and in 2021 it grew by only 27,000. These are shocks and choices, not trends. Official forecasters (CBS, ABF) model them as scenarios with intervals, and that is what we should do too.
4. **Trust needs a model readers can follow.** A reader should be able to check the sum by hand. A black box that disagreed with Primos would undermine the whole spread; one that agreed would add nothing.

**Where statistics do help** (simple, explainable methods):
- **Calibration:** one constant fitted so the model reproduces Primos's published scenarios (below).
- **Monte Carlo:** a few thousand runs drawn from CBS's forecast intervals give the uncertainty fan, instead of one false-precise line.
- **Pipeline realism:** the next two years are mostly fixed already. With 23 months from permit to keys (CBS 86260), homes finished in 2027–28 come from permits and starts already recorded (CBS 86098). A simple lag model (starts → completions) sets the near years; the reader's lever only takes over from 2029.
- **A ramp limit from history:** completions have never risen by more than 27,000 in one year (1948; then 26,000 in 1980). A pace of 130,000 can't arrive next year, so the model ramps towards the chosen pace at most about 20,000 a year, and says so.

### The equations

```
S(t+1) = S(t) + ΔH(t+1) · m + k − N(t+1)        shortage, homes
N(t)   = completions(t) − demolitions(t) + other additions(t)   net growth of the stock
shortage % = S / stock
```

| Term | What it is | Source |
| --- | --- | --- |
| S(2026) | 384,000 homes, 4.6% | Primos 2026, table 3.2 (have it) |
| ΔH | growth in households a year | CBS 86030 household forecast (have it: +80,000 in 2026, falling to +18,000 by 2050) |
| m | migration and living-alone multiplier on ΔH, set by the levers; 1 = CBS central | CBS forecast variants and intervals (⚠ to fetch) |
| k | demand that Primos counts and CBS households don't | **calibrated: about 15,000 a year** |
| completions | the reader's building pace, after the pipeline years and the ramp limit | lever; CBS 86098 for 2027–28 |
| demolitions, other additions | about 10,000 demolished, about 13,000 added by conversions and splits a year (average 2015–25) | CBS 82235 (have it) |

### Calibration: does it give Primos's answers?

Tested on 13 December 2026 with the data in `public/data/v10.json`:

| Building a year | Primos 2026 says | This model (k = 15,000) |
| --- | --- | --- |
| 120,200 | 2% in 2031 | **2031** |
| 100,000 | 2% "in the course of 2034" | **2034** |
| 80,000 (Primos baseline) | 1.9% in 2041 | 2039 (two years early) |
| 70,000 (today) | — | 2044 |

Without k, so with CBS households alone, the model is too optimistic: 2032 at 100,000, two years ahead of Primos. Primos counts more demand than CBS households: it uses its own population forecast (⚠ check its migration assumption against CBS's) and counts some demand outside private households.
- ⚠ **Before publishing, read Primos 2026 chapter 2 and name what k stands for.** If it can't be named, label it on the page as "the gap between CBS's and Primos's demand forecasts".
- The 80,000 row is two years early because CBS's household growth slows faster than Primos's. Option: let k taper over time, fitted to all three points.

### Backtest 2018–2026

Run the model from 2018 with the actual net stock growth (CBS 82235) and actual household growth (⚠ CBS 71486 or 37975, to fetch), and draw the result against Primos's published series (262,000 → 401,000 → 384,000).
- Show the fit in the method box, misses included: 2021 (−52,000) and 2023 (+75,000) are migration shocks that no model saw coming. That is the strongest argument for the fan.

### Uncertainty: a fan, not a line

- **Demand:** CBS publishes 67% and 95% prediction intervals for its population forecast, which are driven mainly by migration (⚠ table to confirm, e.g. "Prognose-intervallen"). Convert them to households with the forecast's persons per household. Sample them as correlated paths, so a high-migration year tends to be followed by another.
- **Supply:** the pace achieved scatters around the chosen pace, with the spread of past years against their plans (2022–25: target 100,000, achieved 69,000–75,000).
- **On the chart:** a central line, a 67% band (dark) and a 95% band (light). The headline year becomes a range: "2% in **2036**, likely between 2034 and 2039".
- **Never** show a single year without its range.

### What the model will not do (said on the page)

- It does not forecast where homes are built (that is visual 11) or prices.
- It does not include people who want to move and can't (WoON: 1 in 10 adults). That demand is not in the Primos definition. It appears as a separate dashed "hidden demand" layer that the reader can switch on, never mixed into the main line.
- It is a scenario tool: "if this, then that", not a prediction.

---

## 2. The right page: the forecast and the model

### Top: the large chart (about 55% of the page)

**"The water level"**, a Dutch gauge. The shortage is drawn as a water level falling over the years, against a tide gauge (peilschaal) set in % of the stock, with a red line at 2% marked "healthy: people can move". It ties to the nation's water-engineering thread (visuals 1 and 11), and it reads at a glance: high water is bad, and it must sink to the mark.
- **2018–2026:** Primos history, solid ink, with a cut-out moment at the 2023 migration jump.
- **2026 onwards:** the reader's scenario as a central line with 67% and 95% bands. Primos's own three scenarios are fine grey reference lines, so the reader can always see the official answer.
- **The headline answer** is set large in the chart's top right and changes live: **2034**, with "healthy by" above it and "likely 2033–2036" below.
- The year axis runs to 2050. A scenario that never reaches 2% runs off the edge with "not before 2050".

### Bottom: the model (about 45%)

**Levers.** Three levers plus one switch. Five is too many on a magazine page and makes the outcome feel arbitrary.
1. **Homes built a year:** slider from 50,000 to 160,000. Marked on it: *today 69,000*, *target 100,000*, *needed for 2031: 120,200*, *1973 record: 157,000*.
2. **Migration:** low, CBS central, high (from CBS's intervals, in plain words: "as 2015–19", "CBS forecast", "as 2022–23").
3. **Living alone:** the CBS trend, stays at today's share, or faster (the share of one-person households 2050: 43% central).
4. **Switch:** show hidden demand (WoON).

**Presets** as door buttons, in the issue's door/stage style (blue Caveat questions): "At today's pace?", "If the target is met?", "Like the 1970s?". Each sets the levers and runs the gauge to its answer.

**Under the levers, three read-outs:**
- homes short in 2030
- the healthy-by year with its range
- extra homes needed a year to make it by 2031

**Method box:** small type, the equation in one line, the calibration table above ("at Primos's inputs, this model gives Primos's answers"), the backtest thumbnail, the sources, and a link to the method note.

**Interaction details:**
- Dragging a slider redraws the central line instantly. The bands follow about 150 ms later, from a 2,000-run Monte Carlo in a worker or precomputed per lever stop. It is cheap: 2,000 runs × 25 years.
- Lever settings show in plain words beside the slider ("you are building 1.4× today's pace").
- Keyboard and screen reader: the sliders are real HTML range inputs over the canvas, or canvas elements with arrow-key steps; the answer is announced through `aria-live`.

---

## 3. The left page: text and the solo-household chart

### Text (expanded, about 420 words in two columns on the sky, above the film)

**Deck (fix):** the current deck says "between 2031 and 2034". The verified Primos figure is **2034 at about 100,000 a year**; 2031 would need 120,200 a year (the manual data note: the editor's "2031–2034" mixed the old 2031 target with this result). Draft:

> When does the shortage end? Building 100,000 homes a year, the Netherlands gets back to a healthy 2% in 2034. At today's pace, the model on the next page says the 2040s.

**Body, four paragraphs:**
1. **The arithmetic.** A shortage closes only when homes grow faster than households. For a decade they didn't: about 70,000–80,000 homes were added a year, while demand grew faster in most years.
2. **The supply side.** Completions stuck at about 69,000 in 2024 and 2025, against a target of 100,000. A home now takes 23 months from permit to keys, against 16 in 2015; the nitrogen and grid locks (visuals 3–4) sit inside that delay. Even if every lever were pulled today, the next two years are mostly built already.
3. **The demand side.** Households grow faster than the population, because more people live alone: of the about 970,000 households the country adds by 2050, seven in ten are one person (the bell chart). And migration swings demand more than anything else: in 2023 alone, demand grew by about 150,000.
4. **What the model can and can't tell.** It gives Primos's own answers at Primos's inputs, and shows how wide the uncertainty is. It can't tell you what migration will be, or whether 100,000 will ever be built. That is a political choice, not a forecast.

(Every figure is verified in the data except "about 150,000 in 2023", which is our implied number from Primos's series and CBS 82235. Label it as "by our count" or drop it.)

### The chart: "Name plates" (instead of a line)

A Dutch front-door **bell panel (bellenbord)**, the strip of doorbells with name plates beside the entrance of a block of flats. **One bell = 100,000 households.**

- **Two panels side by side: 2025 and 2050.**
  - 2025: 85 bells; 34 carry **one name**, 51 carry two or more (a family name, or two names).
  - 2050: 94 bells; 41 carry one name.
- The 9 new bells in 2050 are lit (brass instead of steel): **7 of the 9 have one name.** That is the "7 in 10 extra households" figure, counted by eye.
- **Hover a bell:** "100,000 one-person households". Optionally the panel animates from 2025 to 2050, the new bells screwing in one by one.
- **Why it works:** simple (two grids of rectangles), Dutch, and about homes, not abstract dots, and it says "living alone" without a word. It keeps the type of the opening and sits on the sky in ink.

**Data:** CBS 86030 (have it: one-person 3,415,299 → 4,082,588; total about 8.47 → 9.43 million; one-person share of the growth 68.7%).

**Alternative**, if the bell panel feels too busy at the page's scale: a row of **keys on a key rack**, one key per household, singles on their own hooks and families on rings of several keys. It echoes the Demand cover's keys, but that is also its weakness: a repeat.

---

## 4. Data to collect

| Data | For | Status |
| --- | --- | --- |
| CBS 86030 households forecast | ΔH, bell chart | have it |
| CBS 82235 stock flows | net growth, demolitions, other additions | have it |
| CBS 86098 permits, starts, completions (monthly) | pipeline 2027–28 | have it |
| CBS 86260 lead times | pipeline lag | have it |
| Primos 2026 series, scenarios | start value, calibration, reference lines | have it |
| CBS actual households 2017–2026 (71486 / 37975) | backtest | ⚠ fetch |
| CBS population forecast intervals (67% / 95%) | Monte Carlo band | ⚠ find table, fetch |
| Primos 2026 ch. 2: demographic assumptions, migration | explain k | ⚠ read |
| WoON 2024 hidden demand | switchable layer | manual, partly have it (visual 5) |

## 5. Build order

1. `scripts/data/spreads/v10.mjs`: add the backtest series, the intervals and the calibration; write `v10.json`.
2. `src/housing/forecast-model.ts`: the pure model (deterministic run + Monte Carlo), with a unit check that reproduces the calibration table.
3. The bell panel (left page) and the expanded text.
4. The gauge chart (right page, top).
5. Levers, presets, read-outs and the method box (right page, bottom).
6. Check against Primos once more; write the method note.

## Open decisions

- Key metric for the headline: the year it reaches 2% (proposed) or homes short in 2030.
- The gauge (water level) or a plainer area chart for the large chart.
- The bell panel or the key rack for the solo households.
- Three levers (proposed), or all five from the editor's draft (adding household growth and "share who want to move").

## Built (2026-12-13), and what changed from the plan

- k is 22,500 a year (not 15,000): households now start from CBS's actual 2026 count, 72,000 below its forecast, so more of Primos's demand has to come from k. Calibration: 120.2k → Sep 2030 (Primos 2031), 100k → Sep 2033 (Primos 2034), 80k → 1.9% Apr 2041 (Primos 2041).
- The pace lever is net homes added. 2026 and 2027 come from the pipeline (74k, 95k); after that the pace may rise 20k or fall 30k a year at most. At 100k this gives 2034 (likely 2030–2045); at today's 70k, 2046.
- Supply uncertainty is analytic (AR(1), sd 7%, rho 0.5), not Monte Carlo.
- Lever 3 = scale on household growth among people already here; lever 5 = share of the 261,000 young adults who want to leave home and can't.
- The backtest runs high after 2023 (CBS +104k households in 2024): shown as it is in the method view.
- Files: forecast-model.ts, forecast.ts (right page), solo.ts (bells | keys, tweak v10.solo).
