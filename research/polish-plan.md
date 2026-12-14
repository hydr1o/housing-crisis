# Polish pass — plan and log

Branch `polish` (from main ea8c37b), started 14 December 2026. Each item is ticked when it is done and checked in a screenshot. Notes under an item record what was changed and where.

## 1. Cover and controls (p.1)
- [x] 1a. Top right: replace "EVERY MAP IN THIS ISSUE, ON ONE COUNTRY" with the names, A–Z: "DIOGO, BOGDAN, MÁTÉ, MORRISON AND NAZAR" (alphabetical: Bogdan, Diogo, Máté, Morrison, Nazar).
- [x] 1b. "On the cover" becomes the three chapters, each in its own chapter-cover face and colour (one: Background, blue; two: Demand, red; three: A way out). A click on a chapter turns to its cover.
- [x] 1c. Rewrite the standfirst in simpler words (humanizer pass).

## 2. Visual 1, Making Room (pp 4-5)
- [x] 2a. EU density bars: cap Malta (break mark + its real value) so the NL vs EU-average gap reads. When the map is opened and a province is picked whose density beats Malta, no bar is capped: real scale.

## 3. Visual 2, Construction (pp 6-7)
- [x] 3a. The blue handwritten labels appear only after Jack takes out his notebook and the film stops, with a soft staggered reveal.
- [x] 3b. The "Why?" newspaper: a two-page spread of thin newsprint, rendered with the magazine's own paper shaders, which opens gently on load. Texture, grain, believable newspaper type.
- [x] 3c. Content: a documentary account (why so many homes were built in the 1960s–70s) instead of a fictional article, so no "not a real newspaper" disclaimer is needed. Side panel on white, no clutter ("What came next" panel removed or redesigned).

## 4. Visual 3, Nitrogen (pp 8-9)
- [x] 4a. Detailed map: drop the "257,000 times today's limit" comparison. 0.005 mol is the per-project threshold, not an area limit.
- [x] 4b. Permits: separate the building permit from the extra nature assessment (Wnb/ecology), rewrite "homes have a permit, not started" and "homes waiting nearby" so it says what they wait for and why.
- [x] 4c. Province borders: use the wave map's detailed geometry on every map that draws provinces.
- [x] 4d. Overload colour: red instead of black, so habitats read green on red.

## 5. Visual 5, The Shortage (pp 13-14)
- [x] 5a. KPI pair: 384,000 and 4.6% (the shortage as a share of the stock) instead of 26.5%.

## 6. Rent (pp 18-19)
- [x] 6a. No flash of the finished picture on turning to the page: start empty, then animate.

## 7. The wave (pp 20-21)
- [x] 7a. No grey flash: hold the opening animation until the data is loaded.

## 8. Chapter 3 cover (pp 22-23)
- [x] 8a. Optimise (lags).

## 9. Forecasts (pp 24-25)
- [x] 9a. Left chart: subtle, thinner bars, no heavy outlines, fits the photographic background.
- [x] 9b. Right page: heavier, bigger numerals in the Forecasts style, better fan chart, bigger sliders with bigger titles, the pink range shown from the start on both sides.
- [x] 9c. Two design options for the right page (A/B toggle), refined, for the user to pick.

## 10. Room for 384,000 (pp 26-27)
- [x] 10a. Label "chapter three A way out" as on Forecasts, instead of "MODEL · WHERE TO BUILD".
- [x] 10b. Restyle to match the other visuals (less generic UI).

## 11. Back cover (p.28)
- [x] 11a. Title matches the front cover (Six Caps), one line; top rule removed.
- [x] 11b. "THE HOUSING ISSUE" in the front cover's face (DM Mono).
- [x] 11c. Names centred, the main emphasis, A–Z by surname: Luchita, Peres, Pires, Sodiko, Tropanets, Weiger. Lit by the film's changing light.
- [x] 11d. The rule above the film: thinner, with side margins.
- [x] 11e. Everything inside a white frame.
- [x] 11f. Lars von Trier credit in white (asked mid-task).

## Log
- 14 Dec: branch `polish`, headless screenshot helper (playwright-core + Chrome; Chrome extension not connected).
- 11f done: back-cover film credit in white.
- 1 done: names top right (first names A–Z, as given: one "Diogo"); "In this issue" lists the three chapters in their own faces (ChapterLink in cover.ts), a click turns there (new src/housing/nav.ts, wired in main.ts). Standfirst: "The Netherlands did not build enough homes for all its people. How that happened, and what it cost a whole generation."
- 2 done: EU bars capped at 1.4× the Netherlands; Malta broken with two cuts and "1,817"; NL labelled "530". A municipality denser than Malta lifts the cap and every bar shows true height (visual1-explore.ts, Bars).
- 3a done: FilmLoop.restedAt; Door gets `appearAt` and writes itself in (soft left-to-right wipe) after Jack stops with his notebook; all three visual 2 doors wait for it.
- 3b/3c done: "The Building Years", a four-page newsprint supplement (src/housing/newspaper-pages.ts) on its own LeafThroughObject (paperSwap.ts) with thin-paper settings and the magazine's paper shading (refinePaper); lands closed, opens by itself on its spread; drag or arrows turn it. Documentary text in the past tense, CBS counts, halftone Anefo photos, justified auto-fitted columns. Side panel is only "Back to the magazine". Old Clipping/broadsheet removed from visual2.ts.
- 4a. Removed the per-square "times today's limit" note and the ruler's 260,000× / 1,300× brackets. The ruler now groups 0.005 and 1 as "what one project may add" and 1,295 as "what falls in total"; the grid layer says plainly that 0.005 is per project.
- 4b. Map layer renamed "Unbuilt homes near it"; pill "Building permit, not started"; guide explains the two permits (municipality's building permit; province's nature permit only above 0.005, plus appeals); notes say what the homes wait for.
- 4c. The straight lines were closePath on open border polylines: province traces in both nitrogen maps now stay open.
- 4d. Overload and deposition ramps run paper to deep red; Natura 2000 outlines green with a paper halo.
- 5a. KPI pair: 384,000 and 4.6% (of all homes, against a healthy 2%).
- 6a. PageCanvas.resetWhenHidden: pages on an intro clock rewind to empty when they leave view; fadeIn starts hidden. Rent's both pages use it.
- 7a. The wave draws nothing and holds its opening until the data and faces are in; the opening clock counts from whichever came last.
- 8a. The film strip covers 55% of each page, over the 45% partial-redraw limit, so every video frame redrew and re-uploaded both whole pages. Those pages now redraw only the strip (PageCanvas.partialMax 0.8); the words sit in bands clear of the strip; the title's measured size is cached.
- 9a. Left chart: slim columns in ink laid over the sky (80/46/20% for counted, so far, from starts), no dashed outline, finer grid and dotted target, small cream rings for the EIB line, title in Playfair Display.
- 9b. Right page: the fan on a warmer ground for the counted years, hairline grid, bigger axis type (14–15), points on each count with today's 384,000 named, the central path labelled "most likely", a ringed 2034 marker, bigger legend. Sliders: 880 wide, 12-px rounded tracks showing the whole cyan-to-pink sky from the start, 20-px titles, bigger knobs and marks. Scenarios at 17 px. Key figures far bigger, with a stronger rule.
- 9c. Two looks behind the Tweaks panel (bottom right, dev only): A, Playfair Display 900 numerals in ink; B, Antonio numerals, the year in pink and 322,000 in blue. Waiting for the pick; the other look and the panel come out once chosen.
- 10a. "chapter three A way out" in Antonio and gold IM Fell italic, as on Forecasts.
- 10b. DM Sans and DM Mono gone: the title and big figure in Playfair Display, the deck and method in Newsreader, the working type in Libre Franklin. The boxed segmented control is now underlined words on a rule; the map tags lost their frames (a rule down the left, red when pointed at) and take serif names.
- 11a. "THE COUNTRY THAT RAN OUT OF ROOM" on one line in the front cover's Six Caps (CoverTitle), across the frame; the two top rules are gone.
- 11b. "THE HOUSING ISSUE" in DM Mono 500, tracked, as on the front.
- 11c. Bogdan Luchita, Diogo Peres, Diogo Pires, Morrison Sodiko, Nazar Tropanets, Máté Weiger, centred, Playfair Display 700 at 50. The film's sky is sampled five times a second; each name is white lit by it (lightest at the top of the letters, the sky's tint at the foot) with a close shadow in its deep shade, so they turn blue and gold with the film.
- 11d. The rule at the shot's top edge: 1 px instead of 1.5, 28 px short of each side.
- 11e. The film sits inset 40 px in a white frame; the credit moved inside it.
- 9c (decided). The user chose B, Antonio: locked in forecast.ts; look A and the Tweaks panel removed.
- Published: the eye-tracking control and the bottom-right hint are hidden (the hint stays for screen readers).
