// Builds the spreads edition's own files (public/data/vN.json) from data/raw and data/manual.
// Each visual has its own module in scripts/data/spreads/; this runs every one that exists.
import { writeOut } from './lib.mjs'
import { buildV1 } from './spreads/v1.mjs'
import { buildV2 } from './spreads/v2.mjs'
import { buildV3 } from './spreads/v3.mjs'
import { buildV4 } from './spreads/v4.mjs'
import { buildV5 } from './spreads/v5.mjs'
import { buildV6 } from './spreads/v6.mjs'
import { buildV7 } from './spreads/v7.mjs'
import { buildV8 } from './spreads/v8.mjs'
import { buildV9 } from './spreads/v9.mjs'
import { buildV10 } from './spreads/v10.mjs'
import { buildV11 } from './spreads/v11.mjs'

const VISUALS = { v1: buildV1, v2: buildV2, v3: buildV3, v4: buildV4, v5: buildV5, v6: buildV6, v7: buildV7, v8: buildV8, v9: buildV9, v10: buildV10, v11: buildV11 }

for (const [name, build] of Object.entries(VISUALS)) writeOut(name, build())
