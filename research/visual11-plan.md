# Visual 11 plan: Where would 384,000 homes go?

Draft, 13 December 2026. Branch `visual11`, worktree `/Volumes/A055/magazine-visuals-visual11`.

## What the reader does

One spread, 2944 × 1472, with a map running edge to edge. On top of it:

- **Top left:** the question "Where to build?" and three large switches: **WONINGDAM / BIG CITIES / SMALLER CITIES**, each with one line under it saying what it means.
- **Bottom band:** a short text (it changes with the mode), the slider, and the big number. The number starts at **4.6%** and falls as the slider is pulled. Notches mark **2% (healthy)** and **0% (no reserve left)**. Under the number, live counts: homes built, people housed (a 1.5–2.18 per home range), and land used.
- **Map edges, in big-cities mode:** labels placed on the frame at the true bearing of each city, so the Rotterdam label sits on the lower-left edge:
  ```
  | Rotterdam, Netherlands |
  | ← See                  |
  ```
  Clicking one flies the camera there: zoom out, pan, zoom in, about 1.4 s, then it locks on.
- **Stats card beside the city it describes:** people added, built-up area before and after, density before and after against the densest Dutch municipality, and the city's new rank by population.

## Slider math (needs a decision)

384,000 is the whole shortage (4.6%). Reaching the healthy 2% needs only about 384,000 − 2% × 8.27 M ≈ **219,000 homes**. Building all 384,000 takes the market to 0%.

## Look: one that no other map in the issue uses

Maps already in the issue:
- Visual 1: a blue choropleth.
- Visual 3: Natura 2000 outlines.
- Visual 4: the red congestion grid.
- Visual 8: a tilted map of raised municipal blocks on a heat ramp.
- The cover: 3D provinces.

None of them shows buildings, streets or real urban fabric. That is the gap this visual fills.

**Proposed: "the planning model."** The city looks like an architect's white-card scale model photographed from above:
- Ground: warm grey card.
- Existing buildings: white or pale grey blocks seen from above at an oblique angle. Each roof is shifted by its height, the walls show as a darker side face, and a long soft shadow falls the same way across the whole map.
- Water: flat cut-out blue-grey with a slight paper edge.
- Parks: flocked green.
- Roads: the bare card between blocks, with motorways as engraved lines.
- **New buildings: red foam blocks**, the convention of real planning models. They drop in from slightly above and settle, the way a model maker places them.

This ties in with the "Construction of the Netherlands" story and doesn't look like any data map in the issue.

Alternatives, in case you prefer them:
- **(B) Figure-ground / Nolli:** flat ink footprints on cream, red for new, no height. The cheapest and very legible.
- **(C) Night aerial:** dark ground, buildings as warm light, new buildings glowing red.

## Data

| Layer | Source | Notes |
| --- | --- | --- |
| Existing buildings with height | **3D BAG** (TU Delft, open, CC BY 4.0), LoD 1.2: footprint + `b3_h_dak_70p` | Tiles download as GPKG/CityJSON. Footprint plus one height is all an oblique render needs; full meshes aren't needed. Amsterdam about 180k buildings, Rotterdam about 160k, Utrecht about 90k, The Hague about 130k. |
| Roads, rail, water, parks, land cover | **TOP10NL / BRT** (PDOK, open), with **BGT** for streets in the zoomed cities | Consistent Dutch cartography. OSM (Geofabrik NL extract) is the fallback and is easier to filter. |
| Motorway and main road network, national | **NWB** (Rijkswaterstaat) or TOP10NL road classes | For the zoomed-out modes. |
| Building sites now | **CBS Bestand Bodemgebruik** polygons, class "bouwterrein" | ⚠ Check the latest year with public polygons (86211 is a table only). |
| Permitted / under construction | **BAG pand status** "Bouwvergunning verleend", "Bouw gestart" (PDOK BAG WFS/GPKG) | These are **real future footprints**. They go first, drawn exactly. |
| Planned locations | Provincial plan-capacity monitors: Noord-Holland, Zuid-Holland, Utrecht; Amsterdam's own housing-project map | ⚠ Licences and formats differ: some publish polygons, some only points. To verify. |
| Where homes are needed | Primos 2026 regional shortage, CBS 86165 homes/people per municipality | For splitting the 384k between cities. |
| Woningdam | Markermeer outline (Rijkswaterstaat / TOP10NL water), v11.json land-mix figures | Already in `public/data/v11.json`. |
| Migration (smaller cities mode) | CBS moves network already in `public/moves` | For the gravity estimate of who moves in. |

### Placing red buildings accurately (big and smaller cities)

The order in which the slider fills, each step drawn from real geometry:

1. **Under construction:** BAG "bouw gestart" footprints, exact.
2. **Permitted:** BAG "vergunning verleend" footprints, exact.
3. **Planned:** plan-capacity polygons, filled with generated blocks at the plan's own home count.
4. **Building sites:** "bouwterrein" with no plan, filled at the city's new-build density.
5. **Densification:** low-rise blocks that get taller (a red cap on a grey block), and infill on large empty lots.

Every generated block is clipped against roads (BGT road surfaces), water, parks, rail and sports fields, so nothing is built on a street or in Vondelpark. Each building gets a home count (footprint × floors ÷ 90 m²), so the slider position maps to a known number of buildings. The page labels steps 1–2 as "already in the pipeline" and steps 3–5 as "scenario".

### Woningdam

The procedural part:
- **The dike:** a ring dike is drawn in the Markermeer, off the IJburg–Almere line, sized to the slider: 277 km² for the full city, and v11 has the province-size figure for the toggle.
- **Pumping:** the water drains inside the dike, and the floor turns into striped polder parcels (the Flevoland grid, at the orientation of the real 1960s allotments).
- **Streets:** a road skeleton grows from the centre: a ring, radial avenues, then local streets laid out by a tensor-field street generator.
- **Building:** blocks fill with red buildings in the city land mix: 43% homes, 16% business, 17% roads, 16% green.
- **Toggle "with farmland and nature like the rest of NL":** the province outline, at 1,560 km², spills over the lake, Flevoland and Noord-Holland.

The visual 1 ship plates can come back as faint construction lines (a callback to the opening).

## Rendering: keep it light

- **Offline (Python: shapely + skia-python or pycairo):**
  - Render the grey existing city in the oblique style into a **WebP tile pyramid**, 4–5 zoom levels per city and one national base.
  - Draw buildings back to front, so the oblique occlusion is right without a 3D engine.
  - Estimated size: 15–40 MB for four cities. Tiles load lazily, only for the view.
- **Live (canvas):**
  - Only the red buildings are drawn as vectors: at most a few thousand polygons per view, quantised to int16, about 1–2 MB per city.
  - They're drawn into their own layer, which redraws only when the slider moves.
  - The camera is a transform over the tiles: it swaps to a sharper level when settled, and uses the coarser one while flying.
- **No three.js:** this fits the page canvas system (`El`, partial redraws, `Interaction.wheel/grab`), as the price map does.

## Modes

| Mode | Camera | What grows |
| --- | --- | --- |
| WONINGDAM | Amsterdam, Almere and Lelystad around the Markermeer | Dike, polder, streets, city |
| BIG CITIES | Close on Amsterdam; edge labels for Rotterdam, The Hague and Utrecht | Red blocks per city, split by the chosen rule; the stats card follows the city in view |
| SMALLER CITIES | Wide on the north, east and Zeeland: Leeuwarden, Groningen, Assen, Emmen, Hoogeveen, Zwolle, Middelburg, Vlissingen, Goes, Heerlen | Red clusters per town, with migration arcs to Randstad jobs (gravity model), labelled as a scenario |

## Build steps

1. **Data scripts** (`scripts/data/v11-*.py`): 3D BAG + BGT/TOP10NL for Amsterdam first, then the tile render. Check the look on one city before scaling up.
2. **Page shell:** switches, slider, number, text, edge labels and camera flights over the Amsterdam tiles.
3. **Red placement pipeline:** for Amsterdam (steps 1–5), then the other cities.
4. **Woningdam generator.**
5. **Smaller cities and the migration arcs.**
6. Text, sources box, alt text, placement in the issue (probably pp 21–22, after the "A way out" cover), headless checks.

## Decisions (13 Dec 2026)

- **Look:** build both "planning model" (A) and "figure-ground" (B) on Amsterdam, then the user picks one.
- **Slider:** 4.6% → 0% (all 384,000), with a notch at 2% (≈219,000, healthy).
- **Big-cities split:** by each region's Primos shortage share; by population where a region's share is missing.
- **Accuracy:** real pipeline first (BAG permitted / under construction, exact footprints), then generated blocks on plan-capacity sites and building land, clipped to roads, water and parks. Pipeline and scenario are labelled apart.
- **Look locked (13 Dec 2026): A, the planning model.** Tests rendered by `scripts/data/v11-render.py` (B was a flat tan plan after the user's Halifax reference).
- **Real pipeline, Amsterdam area (BAG, Dec 2026):** about 36,000 homes in buildings with status permitted or under construction. It is small against the need, so generated blocks carry most of the slider.
