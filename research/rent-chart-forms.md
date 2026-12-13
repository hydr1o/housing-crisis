# Rent spread: chart forms beyond bar and line

Research for the Rent spread (plan: Visual 8, built on branch `visual7`). Written 13 December 2026.
Data in hand: `src/housing/rent-data.ts`. The spread: the left page is the photo of the white
social-housing block under a deep blue sky, titled RENT. The right page is sky too. Charts are
drawn in white, with one accent colour used sparingly. Each page is 1472 × 1472 px.

**Rule used throughout:** a non-basic form wins only if it is *more* intuitive for this data than
a bar or line chart. Several unusual forms are listed here so they can be rejected on the record.

Link check: **(200)** means the URL answered when fetched on 13 Dec 2026. **(bot-blocked)** means
the site refuses automated requests (NYT, Bloomberg, FlowingData). Those pieces are confirmed by
secondary write-ups, but the page itself was not opened.

---

## 0. Facts and data gaps found while researching (check before design)

| Item | Value | Source | Status |
| --- | --- | --- | --- |
| Social cap, 143 points, 2026 | €932.93/month | [Rijksoverheid, 25 Nov 2025](https://www.rijksoverheid.nl/actueel/nieuws/2025/11/25/indexering-inkomensgrenzen-woningcorporaties-maximale-huurprijsgrenzen-en-huurtoeslagparameters-2026) (200) | from search summary; open the page |
| Mid-rent cap = liberalisation limit, 186 points, 2026 | €1,228.07/month | same | same |
| 2027 values | €959.71 (143 pts), €1,263.32 (186 pts) | Aedes / [Volkshuisvesting NL](https://www.volkshuisvestingnederland.nl/onderwerpen/huren-en-wonen/inkomensgrenzen-huurprijsgrenzen-en-huurtoeslagparameters/maximale-huurprijsgrenzen) (200) | from search summary; check before 1 Jan 2027 |
| Max. rent rise 2026 | social 4.1%, mid 6.1%, free 4.4% | [Rijksoverheid, 15 Dec 2025](https://www.rijksoverheid.nl/ministeries/ministerie-van-volkshuisvesting-en-ruimtelijke-ordening/nieuws/2025/12/15/maximale-huurverhoging-2026-in-sociale-sector-41-middenhuur-61-en-vrije-sector-44) (200) | headline confirmed |
| Average association rent | **€643**, end of 2025 | [Aedes, 11 Jun 2026](https://aedes.nl/huurbeleid-en-betaalbaarheid/woningcorporaties-verhogen-huren-met-36-2026) (200) | page read. The brief's "€600" should become €643. |
| Free-sector rent | Asking rent for new listings, about €1,900 in Q3 2026 (Pararius/Huurwoningen, from a search summary). The brief's "€1,600" has no source yet. | Pararius Huurmonitor | **unverified**. This is an *asking* rent for new lets; €643 is a *sitting* rent. Never put the two on one axis unlabelled. |
| Private rental stock | Fell by 22k in 2025 to **1.16m** on 1 Jan 2026 (2024: −3k). Individual landlords −37k, companies −14k, foundations etc. +29k. | [CBS, 3 Nov 2026](https://www.cbs.nl/nl-nl/nieuws/2026/45/weer-minder-particuliere-verhuur-in-2025) (page read; curl gets 500) | `PRIVATE_LET` stops at 2025 (1,180,686). Add the 2026 point from CBS 82900. |
| Flows, 2024–25 net | Individuals' rentals → owner-occupied **57k**; companies' rentals → owner-occupied **27k**; individuals → other non-natural owners 12k | same CBS release | **Sankey-ready**. Not yet in `rent-data.ts`. |
| Investor sales 2025 | Sold "ruim 65,000", bought "iets meer dan 27,000"; Q4 2025 sales just over 20,000 | [NOS / Kadaster, 26 Feb 2026](https://nos.nl/l/2604048) (200, read) | No quarterly Kadaster series in hand. Get the Kadaster quarterly investor report ([vastgoeddashboard](https://www.kadaster.nl/zakelijk/vastgoedinformatie/vastgoedcijfers/vastgoeddashboard), 200). |
| 2026 | Kadaster says the sell-off peaked. Starters bought over 40% of owner-occupied homes in Q1 2026. Investors held 745,400 homes (8.9%) on 1 Jul 2026 (secondary). | [Hypotheker, 28 May 2026](https://www.hypotheker.nl/actueel/nieuwsberichten/2026/einde-van-de-uitpondgolf-is-in-zicht/) (200, read); [NOS](https://nos.nl/l/2616129) (200) | secondary; confirm at Kadaster |
| Tenure shares 2012–2025 | associations, owner-occupiers | CBS 82900 | **not in `rent-data.ts`**, which has only `PRIVATE_LET` |
| Mid-rent increase series | none | CBS 83163 (A053178 still empty) | gap; plan for it |

A derived number useful for the ruler (Q3/Q7): between 143 and 186 points the cap rises by
(1,228.07 − 932.93) / 43 ≈ **€6.86 per point**. Check the full WWS points-to-rent table before
drawing intermediate ticks. Do not assume the whole table is linear.

---

## 1. Rendering white-on-sky (applies to every form below)

- **Luminance varies across a photographed sky.** Check text and hairline contrast against the
  *lightest* sky pixel behind each figure, not the average. Place figures in the darker upper sky.
  Where that fails, add a very soft radial scrim (navy at about 20–30% alpha) under the figure.
  Don't use a box.
- **Three white levels only:** 100% (the story), about 55% (context), about 22% (fills and grid).
  Tell series apart by **stroke style and marker shape** (solid, dashed, outline, filled, ring,
  square), not hue.
- **Weights at 1472 px:** data strokes ≥ 2.5 px, gridlines 1–1.5 px at 22% white, labels ≥ 22 px.
  Label lines directly at their ends. A legend costs a lookup on a busy photo.
- **Filled areas** at 15–25% white read as mist, which suits the sky. Hatching (45°, 2 px at 35%)
  is the only second fill that works without colour.
- **One accent, one meaning.** Use the accent for *the 2024 law and what followed*: the law-date
  rule, the private-landlord windows, the flows out of renting, the newcomer's asking rent. The
  reader then learns one colour = one storyline across the spread. Warm amber reads well on deep
  blue. The visual 7 door red (`#c8432b`) is too dark on blue: lighten it a lot or don't use it.
- **Doors:** the magazine's *blue* Caveat question doors will disappear on blue sky. On this
  spread, draw them in white Caveat (or the accent) and keep the Back/Escape grammar.
- Text halo: a 3 px stroke of navy at 35% behind labels. No glows or drop shadows.

---

## A. Catalogue (25 forms)

Format: **Build** / **Good at** / **Bad at, risks** / **Example** / **On sky**.

### A1. Step ("ratchet") chart
- **Build:** a time axis and a value axis. Draw the value as horizontal treads joined by vertical
  risers at the moment the value changes. Here, rents change once a year on 1 July, so each July
  is one riser. Consumer prices, a yearly average, stay a smooth line or dots at mid-year.
- **Good at:** values that change by rule on fixed dates (rents, caps, policy rates). It is more
  honest than a line, which implies rents creep up between Julys. "Every step goes up" is visible
  without reading a number.
- **Bad at:** many series at once; fine detail when steps are tiny.
- **Example:** the standard form for central-bank policy rates. Closest in-house reference: the
  visual 6 house-price index, which the plan wants rent to match.
- **On sky:** white treads at 3 px. CPI as a 55% white line. The gap between them filled with 18% white.

### A2. Log-scale staircase (long index)
- **Build:** A1 on a log y-axis, 1959 = 100 to 1,885 (×18.8) in 2026. On a log scale every step's
  height equals that July's % rise, so 1960 (+11%) and 2024 (+5.4%) compare fairly.
- **Good at:** 67 years of compounding without the early decades flattening to zero.
- **Bad at:** general readers don't know log scales. Label it as "each step is one July's rise"
  and use ×2, ×4, ×8, ×16 gridlines instead of 100/1,000.
- **Example:** log scales were mainstreamed by FT Covid trackers (no single URL checked).
- **On sky:** like A1. The log gridlines (×2 …) at 22% white, labelled at the right edge.

### A3. Annotated timeline
- **Build:** one time axis. Events (laws, freezes, caps) as ticks with short labels, staggered
  above and below. Often laid over a data series.
- **Good at:** connecting numbers to decisions (2021 freeze, 2023 social pause, 1 July 2024 law,
  2026 caps).
- **Bad at:** more than about 8 labels without collisions. Annotation can suggest causation.
- **Example:** the magazine's own visual 3 rulings timeline. NYT "Driving Safety, in Fits and
  Starts" (Fairfield, 2012) uses dense time annotations on a curve:
  https://archive.nytimes.com/www.nytimes.com/interactive/2012/09/17/science/driving-safety-in-fits-and-starts.html (200)
- **On sky:** 55% white ticks. The 2024 law tick only in the accent.

### A4. Slope chart
- **Build:** two vertical axes (two dates). Each category is a point on each axis, joined by a
  straight line. Label both ends.
- **Good at:** the direction and size of change for 3–8 categories between two moments (tenure
  shares 2012 → 2025).
- **Bad at:** hides everything in between (the private-landlord peak in 2024). Small values look
  flat. Crossing lines need care.
- **Example:** FT "Changing Fortunes" (US metro incomes 1999 → 2014), as documented in a
  replication: https://csslab.uc3m.es/dataviz/projects/2025/100570484/ (200; FT original not opened).
  Background: https://www.storytellingwithdata.com/blog/2020/7/27/what-is-a-slopegraph (200).
- **On sky:** excellent. Three lines, three stroke styles, labels at both ends.

### A5. Arrow chart / dumbbell
- **Build:** one row per item, a value axis. An arrow (or dot–line–dot) from value A to value B.
- **Good at:** "from → to" for a handful of items: market asking rent → legal cap for an example
  home, or rents vs prices since 1996 (+95% → +121%).
- **Bad at:** time series. Fails beyond about 12 rows.
- **Example:** Datawrapper's arrow-plot guide, https://academy.datawrapper.de/article/417-how-to-create-an-arrow-plot (200);
  a published Datawrapper arrow chart: https://datawrapper.dwcdn.net/aOVVd/1/ (200).
- **On sky:** white shafts, filled arrowheads. The accent on the arrow that shows the law's effect.

### A6. Connected scatterplot
- **Build:** x = CPI index, y = rent index. One dot per year, joined in time order, plus a 45°
  "rents = prices" diagonal. Above the line means rents outran prices.
- **Good at:** the relationship between two series over time. Shows loops and reversals.
- **Bad at:** intuition. Time is no longer on the x-axis, and the NYT author has said so herself.
  Here both series only climb, so it degenerates into a near-straight wiggle. Poor fit.
- **Example:** NYT, Fairfield 2012 (URL in A3) (200).
- **On sky:** fine technically. Reject on fit.

### A7. Bump chart
- **Build:** x = time, y = rank. Lines join each item's rank.
- **Good at:** rank changes among many items.
- **Bad at:** throws away magnitude. We have three kinds of rent, not a league table.
- **Example:** https://academy.datawrapper.de/article/347-how-to-create-a-bump-chart (200).
- **On sky:** fine. Reject on fit.

### A8. Small multiples
- **Build:** the same small chart repeated per category on shared axes, in a row or grid.
- **Good at:** three kinds of rent increase without a three-line tangle. Each panel can carry
  inflation as a ghost line, which avoids needing colour.
- **Bad at:** direct comparison *between* panels at one year is slower than one chart.
- **Example:** NYT Upshot "How the Recession Reshaped the Economy, in 255 Charts" (2014):
  https://www.nytimes.com/interactive/2014/06/05/upshot/how-the-recession-reshaped-the-economy-in-255-charts.html (bot-blocked; widely cited).
- **On sky:** ideal. One white series per panel, the context at 30%.

### A9. Dot-strip timeline (dot plot over time)
- **Build:** one column per year. In each column, one marker per series at its value (filled
  dot, ring, square). No connecting lines, or only hairlines.
- **Good at:** few years (12) × few series (3). Gaps and convergence (2024: all at about 5%) show
  as dots stacking.
- **Bad at:** long series. Readers may want a trend line.
- **Example:** common in Pew short reads (see the Pew 2025 favourites page in A19).
- **On sky:** strong. Shape, not hue, carries the series.

### A10. Heatmap table (annotated grid)
- **Build:** rows = kind of rent, columns = year. Each cell's fill opacity = % rise, with the
  number printed in the cell.
- **Good at:** freezes read as near-empty cells (0.3%, 0.1%). Exact values with no axis. Matches
  the heatmaps of visual 2 (orange there).
- **Bad at:** precise comparison by fill alone (hence print the numbers). Cells need about 80 px
  for labels.
- **Example:** WSJ "Battling Infectious Diseases in the 20th Century: The Impact of Vaccines"
  (2015): http://graphics.wsj.com/infectious-diseases-and-vaccines/ (200).
- **On sky:** white fill at 8–70% alpha. Numbers in navy on bright cells and white on faint ones.

### A11. Unit / waffle / Isotype (incl. a "facade" waffle)
- **Build:** a grid of identical units, each worth a fixed amount, grouped by category. Isotype
  rule: more of something is more symbols, never bigger symbols. A *facade* variant: 100 windows
  in the grid of a long block like the one on the left page. 1 window = 1% of all homes, about
  83,000. Window state shows the owner: owner-occupier, association, private landlord.
- **Good at:** part-to-whole that anyone can count. "3 windows changed hands" is concrete. Can be
  animated between years.
- **Bad at:** rounding to whole units (state the real %). Small changes need a toggle to notice.
  Very large counts need a large unit size.
- **Example:** Isotype archive, https://www.isotyperevisited.org/ (200). FiveThirtyEight "Gun
  Deaths in America" (2016), a unit chart of about 33,000 deaths:
  https://web.archive.org/web/2016/https://fivethirtyeight.com/features/gun-deaths/ (200, archived).
- **On sky:** natural. Lit window = solid white, association = white outline, private landlord =
  accent.

### A12. Unit queue (people at a door)
- **Build:** one figure per unit (here 1 figure = 1 reaction on average), lined up at a door.
  One queue per date, or one queue that lengthens and shortens as a quarter is scrubbed.
- **Good at:** small exact counts (8, 33, 46, 25, 23). It ties directly to visual 7's 13-person
  queue at the red door, so it reuses the same glyph and grammar.
- **Bad at:** an average looks like real people, and the fall after 2025 looks like relief. The
  Pararius caveat (supply shifted to expensive homes) must sit *in* the figure.
- **Example:** Isotype (A11). In-house: visual 7's door queue.
- **On sky:** white silhouettes. Optional ghost (22%) figures for the 2025 peak while showing 2026.

### A13. Calendar / days-of-the-month unit
- **Build:** a 30-day month as a grid of 30 cells. Shade the share of days whose income goes to
  housing: 43.3% ≈ 13 days, 30% ≈ 9, 24.6% ≈ 7, 16.3% ≈ 5.
- **Good at:** translating a % of income into time, which is memorable and international.
- **Bad at:** suggests a calendar mechanism that doesn't exist (say "of every 30 days' income").
  These are medians, not every household.
- **Example:** the "Tax Freedom Day" framing (days worked to pay tax). Its known flaw, a mean
  that overstates the typical burden, is the reason to keep using medians:
  https://en.wikipedia.org/wiki/Tax_Freedom_Day (not opened).
- **On sky:** 30 small squares, filled white vs outlined.

### A14. Proportional area / price tags / Voronoi
- **Build:** shapes whose *area* is proportional to value (circles, tags, Voronoi cells inside a
  shape).
- **Good at:** a dramatic first impression. A budget split into many parts.
- **Bad at:** people underestimate area ratios. €643 vs €1,900 as circles reads as smaller than
  3×. Use **equal-height price tags whose length** is proportional instead.
- **Example:** NYT "All of Inflation's Little Parts" (2008, Voronoi):
  https://archive.nytimes.com/www.nytimes.com/interactive/2008/05/03/business/20080403_SPENDING_GRAPHIC.html (200).
- **On sky:** white outline tags work. Area forms: avoid.

### A15. Marimekko / mosaic
- **Build:** column width = one variable (e.g. homes per segment), the stack inside = a second
  (e.g. owner type). The total area is 100%.
- **Good at:** two-way part-to-whole (segment × owner).
- **Bad at:** hard to read for the general public. We lack the homes-per-segment-by-owner table.
- **Example:** listed under part-to-whole in the FT Visual Vocabulary:
  https://github.com/Financial-Times/chart-doctor/blob/main/visual-vocabulary/README.md (200).
- **On sky:** hatching plus opacity. Too many fills. Reject.

### A16. Sankey / alluvial (and particle flow)
- **Build:** source nodes on the left, target nodes on the right, bands whose width = the flow.
  Alluvial = the same across 2–3 time columns. A particle variant moves dots along the bands
  (1 dot = 1,000 homes).
- **Good at:** "where did they go": private rentals → owner-occupiers (57k + 27k, 2024–25), and
  investor sales → starters / other buyers.
- **Bad at:** many small flows cause clutter. Bands imply exact accounting, so state "net".
  Animation needs a static fallback.
- **Example:** Pew alluvial of voter flows 2020 → 2024:
  https://www.pewresearch.org/politics/feature/how-changes-in-turnout-and-vote-choice-powered-trumps-victory-in-2024/ (200).
  NYT Upshot race/class particle flows (2018):
  https://www.nytimes.com/interactive/2018/03/19/upshot/race-class-white-and-black-men.html (bot-blocked).
- **On sky:** bands at 25% white, the flow out of renting in the accent. Very legible.

### A17. Ruler / number line / threshold bands
- **Build:** one axis, marked like a ruler. Shaded bands for regimes (≤143 points social,
  144–186 mid, >186 free). A *dual* ruler: points on top, the legal max rent in € beneath, with
  real values as markers (average association rent €643, asking rents).
- **Good at:** classification systems and caps: "where does a home fall, and what does that
  allow". It answers Q3 and Q7 in **one object**.
- **Bad at:** time. Bands can suggest that every home in a band pays the cap, so show actual rents
  as separate markers.
- **Example:** the magazine's own visual 3 log ruler. Interactive tax-bracket bands:
  https://www.nayuki.io/page/tax-brackets-visualizations (200).
- **On sky:** excellent. Bands at 10/18/28% white, ticks at 55%, markers solid. The accent marks
  the 1 July 2024 extension (143 → 186).

### A18. Explorable mechanism (points calculator)
- **Build:** a few inputs (here better: three or four *preset homes* rather than free sliders)
  feed a visible calculation: points → band → maximum rent. Show each step, not just the result.
- **Good at:** making a rule system tangible. Readers learn the system by playing with it.
- **Bad at:** the WWS has dozens of items, so a simplified model can be wrong for a real home.
  Must say "simplified" and link to the official Huurprijscheck. Highest build cost.
- **Example:** NYT "Is It Better to Rent or Buy?" (2014):
  https://webarchive.library.unt.edu/web/20141029230532/http://www.nytimes.com/interactive/2014/upshot/buy-rent-calculator.html (200, archived).
  Official: https://www.huurprijscheck.nl/ (200). Mechanism-as-toy: Nicky Case, "Parable of the
  Polygons", https://ncase.me/polygons/ (200).
- **On sky:** inputs as white Caveat labels and outline controls. The result moves a marker on
  the A17 ruler.

### A19. Beeswarm
- **Build:** one axis. Each item is a dot, packed so dots don't overlap. The spread shows the
  distribution.
- **Good at:** distributions of many items (rents of thousands of listings, 340 municipalities).
- **Bad at:** we have aggregates, not item-level rents. Reject unless listing-level data arrives.
- **Example:** NYT "Four Ways to Slice Obama's 2013 Budget Proposal" (2012):
  https://archive.nytimes.com/www.nytimes.com/interactive/2012/02/13/us/politics/2013-budget-proposal-graphic.html (200).
  Pew 2025 beeswarm list: https://www.pewresearch.org/short-reads/2025/12/15/our-favorite-data-visualizations-of-2025/ (200).
- **On sky:** white dots at 60%. Reject on data.

### A20. Ridgeline
- **Build:** stacked, overlapping distribution curves, one per year or group.
- **Good at:** shifting distributions.
- **Bad at:** same as A19: no distributions in hand. Overlap hides data.
- **Example:** https://en.wikipedia.org/wiki/Ridgeline_plot (200).
- **On sky:** beautiful (Unknown Pleasures look), but no data. Reject.

### A21. Horizon chart
- **Build:** an area chart cut into bands and folded over itself, darker bands = higher values.
- **Good at:** dozens of time series in little height.
- **Bad at:** must be learned. Needs several shades (hue or tone). Overkill for 3 series.
- **Example:** Heer, Kong & Agrawala, "Sizing the Horizon" (CHI 2009): https://idl.uw.edu/papers/horizon (200).
- **On sky:** poor (needs tonal steps). Reject.

### A22. Stream graph / stacked area
- **Build:** stacked areas around a centre or zero baseline, over time.
- **Good at:** the overall rise and fall of a composition.
- **Bad at:** reading any layer except the bottom one. Tenure shares move 1–3 points, which are
  invisible here.
- **Example:** NYT "The Ebb and Flow of Movies" (2008):
  https://archive.nytimes.com/www.nytimes.com/interactive/2008/02/23/movies/20080223_REVENUE_GRAPHIC.html (200).
- **On sky:** layers in white opacities read as clouds but blur together. Reject for Q2.

### A23. Radial: spiral, cycle plot, rose
- **Build:** time wrapped around a circle (spiral per year, or a cycle plot of month-of-year
  panels).
- **Good at:** seasonality and long cycles.
- **Bad at:** rent changes once a year, so there is no seasonality to show. Spirals distort
  comparison (see the NYT Covid spiral debate).
- **Example:** NYT Opinion Covid spiral (Jan 2022) and its critique:
  https://eagereyes.org/blog/2022/the-ny-times-covid-spiral-is-off-center (200).
- **On sky:** striking, wrong for this data. Reject.

### A24. Cartogram
- **Build:** regions resized by a value, or equal tiles per region.
- **Good at:** geography without big empty provinces.
- **Bad at:** this spread is not about place. Visual 9 owns the map.
- **Example:** https://en.wikipedia.org/wiki/Cartogram (200).
- **On sky:** n/a. Reject here.

### A25. Stripes / barcode, "you draw it", and step-by-step layer reveals
Three treatments rather than chart forms. Each can be applied to a form above.
- **Stripes:** one thin bar per year, encoding value by tone (Ed Hawkins' warming stripes,
  https://showyourstripes.info/ (200)). For rents: 67 white stripes 1960–2026, opacity = that
  July's rise, with the count "67 of 67 years up". Very memorable, imprecise, so use it only for
  the binary "never down". On sky it is just white at varying alpha.
- **You draw it:** the reader draws their guess (rents vs prices since 1996), then the real line
  is revealed. NYT Upshot, 2015,
  https://www.nytimes.com/interactive/2015/05/28/upshot/you-draw-it-how-family-income-affects-childrens-college-chances.html
  (bot-blocked; documented widely). It needs pointer drawing on the canvas, and only works once
  per reader.
- **Layer reveal (click-stepped, not scroll):** build one chart in 3–5 clicks, each adding one
  factor with one sentence. Bloomberg "What's Really Warming the World?" (2015),
  https://www.bloomberg.com/graphics/2015-whats-warming-the-world/ (bot-blocked; confirmed by
  NASA's write-up). This fits the magazine's door/stage grammar better than scrolling.

---

## B. Mapping: the 7 story questions

### Q1. Rents up every year since 1960; since 1996 rents +121% vs prices +95%
1. **Step chart, rent vs prices 1996–2025 (A1)** — Rents move once a year, so the staircase is
   the *true* shape, and it puts the "+121% / +95%" ends side by side. It is a better line chart,
   not a gimmick. Prices as a smooth 55% line, the gap filled in mist. Label both end values in
   large type. *Interaction:* hover a tread for that July's rise and that year's inflation; click
   pins it. A door, "Since 1959?", opens the long view.
2. **Log staircase 1959–2026 (A2), or stripes as its compact form (A25)** — Only this shows "not
   one year down in 67 years" honestly at scale. The staircase keeps magnitude. Stripes win if
   space is tight, but give up precision. Rents only, marked as not adjusted for prices, until a
   CPI series back to 1959 is joined. *Interaction:* opened through the door. Hover a step for the
   year card. 1973–82 (high inflation) annotated with A3 ticks.
3. **You draw it (A25)** — The most engaging for international readers, who will guess that rents
   track inflation. It costs a drawing interaction and an extra page state. *Interaction:* draw,
   then reveal, then show "you were off by X points".
   (Connected scatter, A6, rejected: both series only rise.)

### Q2. Who owns the homes (2012–2025; private landlords shrinking since 2025)
1. **Facade waffle, 100 windows (A11)** — It echoes the block on the left page, so the photo
   becomes the chart, and each window is a countable 1%. Shares move only a few points (associations
   31 → 28, private about 12 → 14), and windows make that small shift concrete instead of a
   flat-looking line. *Interaction:* a 2012 / 2024 / 2026 toggle animates windows changing owner.
   Hover a window group for counts (1.16m private homes on 1 Jan 2026). Text links ("private
   landlords") light their windows.
2. **Slope chart 2012 → 2026 (A4)** plus a small line inset for private landlords' absolute
   count — This is the most precise option. The inset is needed because the slope hides the 2024
   peak (1.187m) and the fall to 1.16m. *Interaction:* hover a line to highlight it and its text
   phrase.
3. **Small multiples of absolute counts (A8)** — Use only if the story turns to growth in numbers
   (890k homes added since 2012, of which associations own 62k).
   *Data:* add the CBS 82900 shares for all tenures and the 1 Jan 2026 point.

### Q3. Regulated vs mid-rent vs free: the points system
1. **Dual ruler with threshold bands (A17)** — A classification system is a set of cut-points on
   one scale, and a ruler shows exactly that and nothing else. Top scale: points (0 to about 250).
   Bands ≤143 / 144–186 / >186. Bottom scale: legal max rent (€932.93 at 143, €1,228.07 at 186 in
   2026). The 2024 extension (the mid band) in the accent. *Interaction:* hover a band for its
   rules (who may rent, the 2026 max increase 4.1% / 6.1% / 4.4%, the 2027 caps). A toggle "before
   1 July 2024" collapses the mid band into "free".
2. **Explorable: "How many points is my home?" (A18)** with 3–4 preset homes feeding the ruler —
   Mechanism-first readers learn the system by moving a marker. Presets avoid a false-precision
   calculator. *Interaction:* a door opens the calculator stage. Pick a home, watch the points add
   up, and the marker lands in a band. Link to huurprijscheck.nl.
3. **Band diagram / step table (A17 variant)** — A static three-column "what applies" diagram if
   the build budget is small. Least memorable, very clear.

### Q4. Rent increases by kind of rent, 2015–2026
1. **Heatmap table (A10)** — Three rows × 12 years with the numbers printed. The 2021 and 2023
   freezes show as near-empty cells, and the 2024 jump as a bright column. No legend is needed.
   It shares a grammar with visual 2's heatmaps, and works with white alone. *Interaction:* click a
   year column for the note on what set that July's rise (Rijksoverheid sources only). Hovering a
   row lights the matching text phrase. Add a row for mid-rent when CBS publishes it.
2. **Small multiples with an inflation ghost (A8)** — Use if the "below/above inflation" reading
   matters more than the freeze pattern. *Interaction:* linked hover across panels (same year lit
   in all three).
3. **Dot-strip timeline (A9)** — Shows the 2024 convergence (5.0–5.7%) most directly. Use it if
   the line chart already built (`KindLines`) feels too plain.

### Q5. Investors selling after the 2024 law
1. **Sankey of net flows, 2024–25 (A16)** — The question is "where did the homes go", which is a
   flow question. CBS has the net flows: individuals → owner-occupied 57k, companies →
   owner-occupied 27k. The accent bands *out of* the rental stock make the law's side-effect
   visible. *Interaction:* hover a band for the count and source. A toggle "who bought" splits the
   owner-occupied side by starters vs others once Kadaster figures are in.
2. **Mirrored quarterly columns, sales below / purchases above, with the net line and the law
   date** — The basic form is the right one for a quarterly time series, and the clearest for
   "sales overtook purchases after July 2024, peaked in 2025, eased in 2026". *Interaction:* scrub
   quarters. The law rule in the accent.
   *Data:* the Kadaster quarterly investor series is needed. Only annual totals (2025: sold >65k,
   bought >27k) are in hand.
3. **Facade waffle continuation (A11 → A16)** — Windows leave the "private landlord" state and
   become "owner-occupier". This is the memorable link to Q2, but it duplicates the Sankey. Pick
   one. *Interaction:* the animated transition. Reduced motion shows before/after.

### Q6. Competition: Pararius reactions per listing (8, 33, 46, 25, 23)
1. **Dots on a true quarter axis, gaps visible (lollipop)** — Five irregular quarters must not be
   drawn as equally spaced columns. Dots on true time with no line across missing quarters are the
   honest form. The caveat is written next to the drop. *Interaction:* hover for the quarter and
   source. The 1 July 2024 rule in the accent. Fill missing quarters when confirmed (Q2 2025 = 57
   is unconfirmed).
2. **Unit queue at a door (A12)** — 46 people at one door is unforgettable. It reuses visual 7's
   queue glyph and door. The risk is that the post-2025 fall reads as relief, so the caveat must
   travel with it ("fewer reactions ≠ less competition; supply shifted to dearer homes").
   *Interaction:* click quarters to lengthen or shorten the queue. A ghost queue shows the 2025
   peak.
3. **Arrow chart, Q1 2025 → Q3 2026 (A5)** — Only if the story is "the drop". It hides the rise
   from 8, which is the bigger news.

### Q7. Rent levels in euros: what the cap protects
1. **The same dual ruler as Q3 (A17), with real rents as markers** — One object answers both
   questions: the average association rent (€643, sitting) sits far below the social cap
   (€932.93). The mid cap (€1,228.07) sits below a typical free-sector *asking* rent (about €1,900,
   to verify). The space between cap and asking rent is literally "what the cap protects". Mark
   sitting vs asking rents differently (filled vs outline). *Interaction:* hover a marker for its
   definition and source.
2. **Arrow chart for 2–3 example homes (A5)** — Free-market asking rent → legal maximum after
   2024. The arrow length is the saving, which is concrete. It must be labelled "illustrative" and
   built from the WWS table plus a sourced €/m² (NVM Q2 2026: €19.32/m²). *Interaction:* links to
   the Q3 preset homes.
3. **Days of the month (A13) for the income burden** — Not euros, but what the euros mean: the
   poorest fifth of private renters hand over about 13 of every 30 days' income, association
   tenants about 7. *Interaction:* toggle between groups. Text links light the days.
   (Proportional circles of € values, A14, rejected: area understates the 3× gap.)

---

## C. Two directions for the spread

### Direction 1, "Explainer": the system first, then what it does
The right page reads top to bottom as *rules → who → how fast → side effects*.
1. **The rent ruler (A17, hero, about 40% of the page)** — points above, € below, three bands,
   the 2024 mid band in the accent, real rents as markers (€643 sitting, the caps, the free-sector
   asking rent). Door: *"How many points is my home?"* opens the preset-home calculator (A18).
2. **Facade waffle (A11)** — who owns the 100 windows. Toggle 2012 / 2026.
3. **Heatmap table (A10)** — how fast each band's rent rises each July, with the freezes visible.
   Click a year for the rule that set it.
4. **Consequence pair:** a Sankey of homes leaving private renting (A16, accent), beside the
   reactions dots (Q6 #1) with the caveat.
5. A thin **stripes band** (A25) at the foot: "67 Julys, 67 rises", with a door to the staircase.

*Why:* international readers don't know that Dutch rent is set by points. Once the ruler is
understood, every later chart is read *through* it: the heatmap rows are the bands, and the
Sankey shows homes leaving the bands the law touched. One object (the ruler) does the work of two
questions (Q3, Q7). *Cost:* the calculator is the most expensive build and needs a careful
"simplified" label.

### Direction 2, "Evidence": a few strong charts, the mechanism in the text
1. **Rent staircase vs prices since 1996 (A1, hero)** — "+121% vs +95%" in large type at the
   ends. Door: *"Since 1959?"* opens the log staircase (A2).
2. **Facade waffle → flow (A11 animating into A16)** — the block's windows change owner from 2012
   to 2026, then the 2024–25 flow of 84k homes from landlords to owner-occupiers in the accent.
3. **The queue at the door (A12)** — 8 → 46 → 23 people, with the Pararius caveat in the figure.
   It connects to visual 7's door.
4. **Days of the month (A13)** — 13 of 30 days for the poorest private renters.
5. Optional: a compact **heatmap strip** (A10) under the hero for increases by kind.

*Why:* each chart carries one sentence a reader can repeat ("rents beat prices", "the block
changed hands", "46 people per home", "13 days a month"). The forms are unusual but each is the
most direct reading of its data. The honest verdict needs both sides: the flow chart (homes lost
to renters) must sit with a sitting-tenant gain. Add the ~300,000 mid-rent homes with lower rents
(⚠ the ministry figure still needs checking) as a labelled callout on the waffle or the ruler.
*Cost:* the queue and the waffle animation reuse visual 7 assets. There is no calculator. The
mechanism (points, caps) must then be in the text page.

**Shared by both:** the accent means *the 2024 law and what followed*. Doors are white Caveat, not
blue. Every figure has hover cards and linked phrases (the existing `v7r-*` focus keys). Nothing
animates under reduced motion.
