# The Country That Ran Out of Room

The Dutch housing crisis in eleven visuals, laid out as full-screen two-page spreads, built for
Visualising Data (CFBDS04A05, BSc Data Science and Society, University of Groningen). Every chart and
every number in the text is built from open data (CBS StatLine, Eurostat and the Tweede Kamer) or from a
figure in `data/manual`, each with its source and locator. Each figure carries notes on its data, method and
how to read it; with eye tracking on, the notes open while you look at the figure and close when you look
away.

```bash
npm install
npm run dev            # spreads at http://localhost:5173, story at /story.html, blueprint at /blueprint.html
npm test               # the data scripts' tests (node --test)
```

| Page | What it is |
| --- | --- |
| `index.html` | The spreads edition: eleven visuals in four chapters, a text page beside a visual page |
| `story.html` | The seven-figure story (timelines, map, network, text network, tree, hybrid) |
| `blueprint.html` | The course blueprint as an A4 document; print it with Ctrl+P, "Save as PDF" |
| `datasets.html` | Dataset explorer: every table considered, with live API previews |
| `moves.html` | The full moves network (52,135 routes) |
| `magazine.html` | The earlier 3D magazine prototype (illustrative data) |

## Data pipeline

```bash
npm run data:fetch     # download every source once into data/raw (about 5 minutes)
npm run data:build     # rebuild public/data and public/moves from data/raw only (no network)
npm run data:audit     # print the 50 motions used for the text-network precision check
npm run data:manual    # record the files in data/manual in the manifest (data:build runs it too)
```

### Manual figures

Figures that no open API serves (reports, court rulings, the trade press) live in `data/manual/*.json`,
one file per source, each figure with its value, unit, period, locator and `status`. `checked` means a
group member read the number in the source; `pending` means it is the editor's value and still waits for
the source, and the page underlines it with a dotted line. Still pending on 7 December 2026:

| File | Pending | Source |
| --- | --- | --- |
| `nitrogen-timeline` | 7 events | Raad van State, Rechtbank Den Haag and Staatsblad |
| `eib-2025` | every figure | EIB, March 2025 |
| `bouwend-nederland-2025` | the 244,000 blocked homes (an estimate) | Bouwend Nederland, 2025 |
| `ipo-2025` | every figure | IPO, Nationaal rapport randvoorwaarden woningbouw 2025 |
| `lan-2026` | every figure | LAN progress report, October 2026 |
| `grid-operators-2026` | every figure | trade press, September and October 2026 |
| `grid-timeline` | 11 events | ACM, LAN, VNG, Tweede Kamer and TenneT |
| `pararius-2026` | reactions per listing | Pararius Huurmonitor |

The grid and nitrogen files wait for `docs/research/Grid and nitrogen housing data.md`, the Pararius
figure for `docs/research/reactions-per-listing.md`. To check one, read it in the source, set its
`status` to `checked`, fix its value and locator if needed, and run `npm run data:build && npm test`.

- `data/raw` holds the untouched snapshots. `MANIFEST.json` (and `MANIFEST.tk.json` for the motions)
  records each file's source URL, retrieval time, row count and SHA-256; the build refuses a file whose
  checksum does not match.
- The build is deterministic: running it twice gives byte-identical files.
- `scripts/data/lib.mjs` holds the CBS OData helpers. CBS keys are padded with spaces, so filters use
  `startswith`.
- `scripts/data/build.mjs` writes the files for figures 1, 2, 3, 6 and 7; `moves-build.mjs` the moves
  network (Louvain regions plus a stability check over 20 seeds and a resolution sweep);
  `text-network-build.mjs` the motions network (method in `docs/methods/text-network.md`).

| Figure | Structure | Sources |
| --- | --- | --- |
| 1 Prices left pay behind | timeline | CBS 85773ENG, 85663NED, 83131ENG, 83932NED |
| 2 A century of new homes | timeline | CBS 82235NED |
| 3 A crisis with a postcode | map | CBS 83625NED, 86380NED; boundaries via cartomap |
| 4 Where people move | network | CBS 81734NED, 86165NED, 83625NED |
| 5 How parliament talks about housing | text | Tweede Kamer OData v4 (motions) |
| 6 Who owns the homes | tree | CBS 82900NED |
| 7 Seen from Europe | hybrid | Eurostat prc_hpi_a, ilc_lvho07c |

## Code

| Path | Role |
| --- | --- |
| `src/spreads/main.ts` | The spreads edition: loads the data, fills every `data-fact`, draws visuals 1 to 11 |
| `src/spreads/v1.ts` … `v11.ts`, `kit.ts` | One module per visual, and the chart furniture they share |
| `scripts/data/spreads/` | One build module per visual, each with its tests, writing `public/data/vN.json` |
| `src/story/main.ts` | The story: loads the data, fills every `data-fact="file:path"` in the text, draws the figures |
| `src/story/charts.ts` | D3 figures 1, 2, 3, 6 and 7, with tooltips |
| `src/story/network.ts`, `textnet.ts` | Figures 4 (canvas) and 5 (SVG) |
| `src/story/tabs.ts` | Figure notes: gaze targets, dwell feedback, click to pin, WAI-ARIA tabs |
| `src/story/base.css`, `story.css` | Editorial type and chart marks; palettes checked for colour-vision deficiency |
| `src/gaze/gaze.ts` | Camera, calibration, accuracy check, gaze dot and the hysteresis that picks a target |
| `src/gaze/oneEuro.ts` | One Euro filter (Casiez et al., 2012), tuned from the reader's own calibration noise |
| `src/blueprint/` | The blueprint page, drawn with the story's chart code |

## Eye tracking

Gaze comes from [WebEyeTrack](https://github.com/RedForestAI/WebEyeTrack) (MIT), vendored as source in
`vendor/webeyetrack`; the BlazeGaze weights are in `public/web/`. Its built `dist/` is committed
(commit 75fbd2f of WebEyeTrack, with `magazine-visuals.patch`). To rebuild it:

```bash
git clone https://github.com/RedForestAI/WebEyeTrack.git
cd WebEyeTrack
git checkout 75fbd2f
git apply ../housing-crisis-vis/vendor/webeyetrack/magazine-visuals.patch
cd js && npm install --ignore-scripts && npx webpack
cp -r dist ../../housing-crisis-vis/vendor/webeyetrack/dist
```

Then commit `vendor/webeyetrack/dist` (`.gitignore` only ignores the top-level `/dist`) and restart
`npm run dev`, which checks for the build when it starts. Without it the site runs normally: Vite resolves `webeyetrack` to a stub, and the eye-tracking control explains that
the library is missing. Mouse, touch and keyboard always work.

How the notes respond:

1. Calibration: five dots, one click each after a short look, then a held-out point measures accuracy
   and noise. The One Euro filter's settings are derived from that noise.
2. A figure or tab becomes the target once it holds 60% of the gaze samples in a 600 ms window
   (`enterMs`), within 60 px (`enterPx`); tabs are checked first.
3. The notes close after the eyes have mostly been elsewhere for 1.1 s (`leaveMs`), so a glance at the
   text does not close them. A thin bar shows a target gathering looks.
4. A click pins the notes open; clicking the open tab again unpins them. Arrow keys, Home and End move
   between tabs; Escape unpins.

MediaPipe's face model and WASM download from Google and jsDelivr at first use; the video never leaves
the browser. In development, `window.__gaze(x, y)` feeds a gaze point and `window.__tabs` exposes the
notes' gaze host, for testing without a camera.

## Use of AI

Much of the pipeline, the charts, the text network and the blueprint draft were written with Claude Code
(Claude Opus 5.5). The English glosses, theme labels and the 50-motion precision judgement were made by
the AI and still need checking by a group member. See Appendix A of the blueprint.

---

# The 3D magazine prototype (`magazine.html`)

A 3D magazine (via [leafthrough](https://github.com/dmtrbrl/leafthrough)) whose pages are **live
canvases** instead of flat images, so elements on the paper can react to hover and click while
keeping the paper's lighting, bend and shadows.

```bash
npm install
npm run dev      # http://localhost:5173/magazine.html
```

## How it works

```
pointer ──► ray onto the magazine's z=0 plane ──► which page + page pixel (main.ts › pageAt)
        ──► PageCanvas.pointer(x, y) ──► topmost interactive El ──► hover/click callbacks
        ──► springs animate channels ──► canvas redrawn ──► CanvasTexture.needsUpdate
        ──► leafthrough maps the texture onto the paper
```

| File | Role |
| --- | --- |
| `src/main.ts` | three.js scene, `LeafThroughObject`, camera framing, pointer → page mapping, loop |
| `src/page/PageCanvas.ts` | One page: 1068×1472 canvas, its elements, texture, header/footer |
| `src/page/elements.ts` | `El` base (springs, pose, hit test) + `Art`, `Text`, `Pencil`, `Dot` |
| `src/page/spring.ts` | Damped spring used for every animated channel |
| `src/issue.ts` | The six pages: layout in page px, with behaviour next to each element |
| `src/art/` | Generated placeholder collage material (torn paper, mountain, moon, leaf, stone) |

### Building a page

```ts
const orb = new Art({ x: 490, y: 610, w: 420, h: 420 }, [image], 0.5) // box in page px, shadow
orb.on({ hover: (on) => orb.nudge({ lift: 1, scale: 0.05 }, on) })    // animate relative to pose
orb.on({ click: () => nav.goTo(4) })                                    // any action
```

Channels: `tx ty rot scale lift opacity` on every element, plus custom ones a subclass reads
with `v('name')` (`swipe`, `draw`, `mix`, `t`…). `ambient` runs every frame while the page is
visible, for continuous motion.

### Replacing the placeholders

Every `Art` takes any `CanvasImageSource`. Swap the generated canvases for real transparent
PNG cutouts (load them as `HTMLImageElement`s before `buildIssue`). Hover follows each cutout's
alpha, so keep backgrounds transparent.

## Known limits

- Hover is paused while a page is turning (the bent sheet isn't hit-testable; resting pages are).
- Page clicks are off in leafthrough (`interaction.click: false`) so content clicks don't turn
  the page; drag, arrow keys and the buttons turn pages.
- Text is canvas text: wrapping is a simple greedy wrap, no hyphenation or rich inline styles.
- Screen readers get each page's `alt`/`text`; interactive elements are mouse/touch only so far.
- `prefers-reduced-motion` isn't honoured by the page animations yet.
