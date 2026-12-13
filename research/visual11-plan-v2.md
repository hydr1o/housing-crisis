# Visual 11, round 2: plan

Spread pp 21–22. Built on round 1 (`research/visual11-plan.md`). Decisions taken on 2026-12-13:

- **Title:** "Room for 384,000". It echoes the issue title, *The Country That Ran Out of Room*.
- **Bottom margin:** the slider moves out of the panel into a margin under the map and runs the map's full width.
- **New city's name:** Woningdam.
- **Typeface:** the reader picks one from a specimen page (`/v11-type.html`) with 8 candidates. The design restyle (points 1 and 5) waits for that choice.

## 1. Design: neutral, the way a data scientist would lay it out

The whole spread is one tool, not a newspaper page.

- **Panel:**
  - No serif display type, no IM Fell, no Antonio.
  - One sans for text. Monospaced tabular figures for every number.
  - Small caps-style labels with letter-spacing for section heads.
- **Colours:** taken from the map, plus neutrals.
  - Paper is the map's card white `#F5F3EE`.
  - Ink is a warm graphite `#2a2723`, secondary text `#8a8378`, hairlines `#d9d3c8`.
  - The single accent is the model's red `#E2412F`.
  - Green `#3f6b3a` appears only for "healthy".
- **Map:**
  - A plate on a card base with a thin 1 px graphite rule, not the double newspaper rule.
  - In the corner, a scale bar and a north tick in mono, like a planning drawing.
  - The coordinates of the view centre (RD) appear in tiny mono, bottom left.
  - Place labels are small mono-and-sans tags with a 1 px leader to the point, not white plaques.
- **Panel layout, top to bottom, inside x 64..936:**
  1. Kicker `MODEL · VISUAL 11`, then the title "Room for 384,000" in 64 px sans semibold, then one line of subtitle.
  2. The mode switch as a segmented control: three equal cells with a hairline border; the active cell is filled graphite with white text.
  3. Method text: 4–6 lines of neutral copy per mode.
  4. A readout grid: the big number, the share short, in mono 120 px with a mini bar beneath showing 4.6 → 2 → 0. Then a key-value table (mono values, sans labels) for the city or mode in view.
  5. Footer with sources (CBS, Primos 2026, BAG, 3D BAG, TOP100NL) in 15 px mono.
- **Bottom margin under the map:**
  - The map ends at y = SH − 210.
  - The margin holds the long slider across the map's width (x 1000..2880): a track, labelled ticks, and a draggable knob.
  - In Woningdam mode, the first 18% of the track is a hatched segment labelled "BUILDING LAND". After it come the stops 4.6%, 2% (healthy) and 0%.
  - Current homes and people show above the knob in mono.

## 2. Woningdam: a natural, round city (subagent B)

The generator is rewritten as `scripts/data/v11-woningdam.py`, output `public/v11/woningdam.json` v2.

- **Shape:** roughly round, about 9.4 km in radius for 277 km² of city.
  - The centre is in the southern Markermeer.
  - The edge is imperfect: radius noise, flattened where the 1.2 km channel off the shore forces it, and a bay or two.
  - The dike follows that shape and is smoothed.
- **Structure, in the order a planner draws it:**
  - A historic-style core: dense blocks around a central square and harbour on an inner lake.
  - Ring roads at about 2.5 km and 6 km, both slightly irregular.
  - Six to eight radial avenues that bend.
  - A canal ring, and a green wedge between some of the radials (the Amsterdam "lobben" model).
  - Business parks on the outer ring at the dams.
  - Districts are polygons between rings and radials. Each one is filled with streets by a local grid whose angle varies by district, or by curved streets in the suburbs, with blocks between the streets.
  - Buildings are polygons along block edges. Typology follows distance from the core: perimeter blocks, then terraces, then semi-detached.
  - Parks have paths, ponds and trees.
- **Totals:** unchanged. 384,000 homes on 277 km² in the national mix (v11.json).
- **Growth order:** from the centre outward, so the city grows as a widening ring.

**Schema v2.** All coordinates are integer metres from `origin`, with no rotation.

```
{ origin:[x,y], lakeKm2, polderKm2, cityKm2, homes, centre:[x,y], rLand,      // rLand: radius that covers all land
  dike:[ring], links:[[x0,y0,x1,y1]],
  water:[{ring}],                                     // inner lakes, canals as polygons
  roads:[{w, cls, p:[polyline], c}],                  // cls 0 ring/radial, 1 district street, 2 path; c: homes before it shows (-1 = with the land)
  districts:[{c, homes, ha, k, ring,                  // k 0 homes, 1 business, 2 facilities, 3 park
     b:[[h, x0,y0, x1,y1, ...], ...],                 // building polygons with height
     g:[[ring], ...], t:[x,y,...], w:[[ring], ...] }] // gardens or squares, trees, ponds
}
```

Districts are sorted by `c`. The file should stay under about 2 MB.

## 3. Woningdam appearance and slider

- **Building land:** in Woningdam mode the slider's first 18% builds the land.
  - A small spot of land appears at the centre and spreads outward, clipped by a wobbly growing circle.
  - The dike forms around it.
  - Homes start after that. The share short stays at 4.6% through the land phase.
- **Once complete (t = 1):**
  - The polder gets a name tag: "Woningdam / 277 km² / 580,000–840,000 people".
  - Comparison tags light up for other cities, each with its area and population: Amsterdam, Almere, Lelystad, Utrecht, Groningen, Leeuwarden and others.
  - Cities in view get tags at the city. Those out of view get edge tags with their bearing.
  - The data comes from `public/v11/places.json` (CBS 86165: municipal land area and population).
- **Tag format:**
  ```
  ● Woningdam
    277 km²
    710,000 people
  ```

## 4. Big cities

- **No automatic zoom to Amsterdam.** The mode opens on the Randstad, with all four cities in view, and the camera stays put. The reader zooms, or clicks a city tag to fly there.
- **True-area red at a distance:** when zoomed out (m > 8 metres per unit), each new home is drawn by its land, not its footprint.
  - Generated lots are filled solid red.
  - Real pipeline buildings are drawn as discs whose area is homes ÷ the city's net density.
  - The red then shows how much city it is. The fill crossfades between m 6 and 10.

## 5. Rotterdam, The Hague, Utrecht (subagent A)

The Amsterdam pipeline is generalised and run per city. Each step takes a city argument:

1. `v11-fetch.py <city>`: 3D BAG, TOP10NL and BAG pipeline, saved to `.work/v11/<city>/`.
2. `v11-tiles.py <city>`: the WebP pyramid at 16/8/4/2 m/px, feathered edges, and `pipeline.json`.
3. `v11-generate.py <city>`: districts outside Natura 2000, up to the city's share.

The city boxes, in RD:

| City | x0 | y0 | x1 | y1 |
|---|---|---|---|---|
| Rotterdam | 82000 | 429000 | 102000 | 445000 |
| The Hague (with Rijswijk and Delft edge) | 72000 | 448000 | 90000 | 462000 |
| Utrecht | 127000 | 448000 | 145000 | 463000 |

- **Homes:** each city's target is its share of the 384,000, the same rule as Amsterdam (population share of the four).
- **BAG prefixes:** 0599 Rotterdam, 0518 The Hague, 0344 Utrecht.
- **The Hague:** the boxes overlap, so the coastal dunes are excluded by Natura 2000.

## 6. Performance (the lag)

Where the time goes, measured or reasoned:

- Both pages redraw the whole map every animation frame.
- `settling()` loops over every block and lot each frame.
- Woningdam builds a convex hull with a sort for each of about 16k buildings per frame.
- Tiles are drawn at fractional positions with no caching.

Fixes:

1. **Layer cache:**
   - Each MapHalf renders the static map (tiles, settled red, settled Woningdam) into an offscreen canvas keyed on camera and state.
   - Animation frames blit the cache and draw only the blocks still dropping in.
   - While the camera moves, the cache is re-rendered at most once per frame.
2. **Precomputed geometry:**
   - Build Path2D objects once, in world metres, per city, kind and LOD bucket.
   - Draw them with `setTransform`. No per-frame lineTo loops.
   - Wall sweeps are precomputed per sun direction: the sweep hull is fixed because the light is fixed.
3. **Cumulative arrays:**
   - `cum` is sorted, so the count of what is shown is a binary search.
   - `born` times are only set for the range between the old and new slider value.
4. **Throttling:**
   - Skip building detail below a pixel.
   - Cap tile decoding at 6 a frame.
   - Stop ambient ticking when nothing is animating. The ambient already returns false then; check that.

## Work split

- **Subagent A (Opus, medium):** section 5. Scripts and data only; touches no TS.
- **Subagent B (Opus, medium):** section 2's generator and data. Touches no TS. Checks its result with a PNG preview rendered in Python, and reports the totals.
- **Me:**
  - The type specimen.
  - `places.json`.
  - The slider in the bottom margin and the land phase.
  - Big-cities camera and true-area red.
  - Performance work.
  - The renderer for Woningdam v2 and for the other cities' tiles.
  - The labels.
  - After the type choice: the full restyle.
