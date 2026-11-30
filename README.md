# Margins — interactive magazine prototype

A 3D magazine (via [leafthrough](https://github.com/dmtrbrl/leafthrough)) whose pages are **live
canvases** instead of flat images, so elements on the paper can react to hover and click while
keeping the paper's lighting, bend and shadows.

```bash
npm install
npm run dev      # http://localhost:5173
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

---

# Housing mock — `housing.html`

An editorial feature on the Dutch housing crisis with **invented data**: text runs beside
five charts, and highlighted phrases in the text light up the marks they refer to (hover or
keyboard focus). Open http://localhost:5173/housing.html with `npm run dev`.

| File | Role |
| --- | --- |
| `housing.html` | The article: copy, figures, highlighted phrases (`<span class="ref" data-ref="key">`) |
| `src/housing/data.ts` | All mock data, in one place to swap for real sources |
| `src/housing/charts.ts` | D3 charts; marks carry `data-key="…"` that phrases point at |
| `src/housing/main.ts` | Draw-on-resize and the phrase → chart highlighting |
| `src/housing/style.css` | Editorial type, layout, light/dark tokens (palette validated for CVD) |
| `src/housing/countries.json` | NL/BE/DE outlines from holdenhub geocodes (Eurostat 1:20M), reprojected EPSG:3035 → lon/lat |

To link a new phrase: give chart marks a key (`data-key="rotterdam"`) and wrap the phrase in
`<span class="ref" data-ref="rotterdam">`. Marks with class `focus-only` appear only when lit.

---

# Eye tracking

The main page reads gaze with [WebEyeTrack](https://github.com/RedForestAI/WebEyeTrack) (MIT),
built from its `main` branch (2026-08-31) and vendored in `vendor/webeyetrack`; the BlazeGaze
weights are in `public/web/`. To update: rebuild `js/` in that repo (`npm install --ignore-scripts
&& npx webpack`), copy `dist/` over `vendor/webeyetrack/dist`, and `examples/minimal-example/public/web`
over `public/web`.

- `src/gaze.ts`: calibration (5 dots, one click each after a short look, then a held-out
  accuracy check), the gaze point, and the hysteresis that turns noisy samples into stable
  targets (`ENTER_PX`, `ENTER_MS`, `LEAVE_MS`).
- Targets come from the page: phrases (`RefSpan.gaze`) and every chart's `paint.gaze`, which maps
  a point to the keys of the mark under it.
- The library learns from every click on the page (it keeps the last five), so clicking while
  looking at something keeps calibration fresh.
- MediaPipe's face model and WASM download from Google / jsDelivr at first use; the video never
  leaves the browser.
