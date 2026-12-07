> **Superseded.** `scripts/data/moves-build.mjs` now builds the moves network from the checksummed snapshots in `data/raw` (run `npm run data:build`) and reproduces this script's output exactly. These files are kept for the record.

# moves.html data

Builds `public/moves/moves-2025.json` for `moves.html`.

1. `node fetch.mjs 2025` downloads every municipality-to-municipality move from CBS 81734NED into `moves2025.json`.
2. Download the other inputs into the same folder (see the URLs at the top of `prep.cjs`):
   - `regions.json` (81734NED/RegioVanVertrek)
   - `pop.json` (86165NED population)
   - `price.json` (83625NED average sale price 2025)
   - `geo2025.json` (https://cartomap.github.io/nl/wgs84/gemeente_2025.geojson)
3. `npm i graphology graphology-communities-louvain d3-force`
4. `node prep.cjs` computes the centroids, the Louvain regions, the force layout (each municipality linked to its 6 strongest partners by relative tie strength) and the facts, then writes the JSON.

Asylum reception centres are flagged automatically: any municipality whose net outflow is more than 20% of its population.
