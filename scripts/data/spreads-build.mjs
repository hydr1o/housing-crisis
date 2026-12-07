// Builds the spreads edition's own files (public/data/vN.json) from data/raw and data/manual.
// Each visual has its own module in scripts/data/spreads/; this runs every one that exists.
import { writeOut } from './lib.mjs'

const VISUALS = {}

for (const [name, build] of Object.entries(VISUALS)) writeOut(name, build())
