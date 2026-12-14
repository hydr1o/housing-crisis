// Renders the cover film (src/film/coverFilm.ts) to public/video/cover-film.mp4, and its last frame,
// where the film rests, to public/images/cover-film-still.jpg.
//
// Each frame is drawn in headless Chrome by film-cover.html and piped to ffmpeg, where the scanned
// film plate is laid over it: HolyGrain's 35mm_G3_DIRTY, grain and dirt, at its own pixels, never
// scaled. The scan is 1920 x 1080, so the 1472 square is its 1472 x 1080 top with a 392-pixel strip
// of the same scan under it, taken from another moment and turned over, so no speck shows twice;
// its five seconds run four times, as it is, mirrored, upside down and both, so the dirt doesn't come
// round. Only the land takes it: the page draws the country as a mask under each frame. It is added, not overlaid (an overlay vanishes on the paper's white and the night's black),
// and encoded with x264's grain tuning, so the grain survives the encoder.
//
// Heavy on memory (a large canvas per map, a blur per frame, grain that barely compresses): run it
// on its own. PRESET=slow encodes a little smaller at much more memory.
//
//   npx vite --port 5178 &                    # the dev server serves the render page
//   PLAYWRIGHT=/path/to/playwright-core/index.mjs node scripts/video/cover-film.mjs [--frames N] [--stills 1,5.4,12]
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
const PAGE_URL = process.env.URL ?? 'http://localhost:5178/film-cover.html'
const PW = process.env.PLAYWRIGHT ?? '/Users/nazar/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs'
const OUT = path.join(ROOT, 'public/video/cover-film.mp4')
const STILL = path.join(ROOT, 'public/images/cover-film-still.jpg')
const GRAIN = process.env.GRAIN ?? '/Volumes/A055/HolyGrain_Samples/1. Free_Film_Grain_v1/35mm_G3_DIRTY_v1.mp4'
// how strongly the plate shows: 1 is the plate as scanned (its grey is 128, give or take 9)
const GRAIN_GAIN = Number(process.env.GRAIN_GAIN ?? 1.6)
const arg = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null)
const limit = arg('--frames') ? Number(arg('--frames')) : Infinity
// --stills 1,5.4,12: only those seconds, as JPEGs, into STILLS_DIR (for checking a cut)
const stills = arg('--stills')?.split(',').map(Number)
const STILLS_DIR = process.env.STILLS_DIR ?? path.join(ROOT, '.work/cover-stills')

const { chromium } = await import(PW)
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1200, height: 1200 } })
page.on('pageerror', (e) => console.error('page:', e.message))
page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()))
await page.goto(PAGE_URL)
await page.waitForFunction(() => window.__film, null, { timeout: 180000 })
const { FRAMES, FPS, SIZE } = await page.evaluate(() => ({ FRAMES: window.__film.FRAMES, FPS: window.__film.FPS, SIZE: window.__film.SIZE }))
const grab = async (f) => Buffer.from((await page.evaluate((f) => window.__film.frame(f), f)).split(',')[1], 'base64')

if (stills) {
  fs.mkdirSync(STILLS_DIR, { recursive: true })
  for (const s of stills) {
    const f = Math.min(FRAMES - 1, Math.round(s * FPS))
    const file = path.join(STILLS_DIR, `t${s.toFixed(2)}.jpg`)
    fs.writeFileSync(file, await grab(f))
    console.log(file)
  }
  await browser.close()
  process.exit(0)
}

const run = (args) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
  if (r.status !== 0) throw new Error('ffmpeg failed: ' + args.join(' '))
}
// the plate: 1472 square, grey, twenty seconds, at the scan's own pixels
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cover-film-'))
const plate = path.join(tmp, 'plate.mp4')
run([
  '-i', GRAIN,
  '-ss', '2.5', '-stream_loop', '1', '-i', GRAIN,
  '-filter_complex',
  '[0:v]fps=24,format=gray,crop=1472:1080:0:0[top];' +
    '[1:v]fps=24,format=gray,hflip,vflip,crop=1472:392:448:0[bot];' +
    '[top][bot]vstack=inputs=2:shortest=1,split=4[a][b][c][d];[b]hflip[b2];[c]vflip[c2];[d]hflip,vflip[d2];' +
    `[a][b2][c2][d2]concat=n=4:v=1,eq=contrast=${GRAIN_GAIN}`,
  '-c:v', 'libx264', '-crf', '14', '-preset', 'veryfast', '-threads', '4', '-pix_fmt', 'yuv420p', plate,
])

const n = Math.min(FRAMES, limit)
console.log(`${n} frames, ${(n / FPS).toFixed(1)} s, ${SIZE}px`)
const ff = spawn('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  '-i', plate,
  '-filter_complex',
  // each picture from the page is the frame over its mask: the grain goes in only where the mask
  // is white, the land
  `[0:v]split[top][bottom];[top]crop=${SIZE}:${SIZE}:0:0,format=gbrp,split[film][base];` +
    `[bottom]crop=${SIZE}:${SIZE}:0:${SIZE},format=gray,format=gbrp[mask];` +
    `[1:v]format=gbrp[g];[film][g]blend=all_mode=grainmerge:shortest=1[grained];` +
    `[base][grained][mask]maskedmerge,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`,
  '-map', '[v]', '-frames:v', String(n),
  '-c:v', 'libx264', '-preset', process.env.PRESET ?? 'medium', '-threads', '4', '-tune', 'grain', '-crf', String(process.env.CRF ?? 32), '-pix_fmt', 'yuv420p',
  // converted with, and tagged as, the matrix browsers read HD video with: no colour cast on the paper
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-movflags', '+faststart', OUT,
], { stdio: ['pipe', 'inherit', 'inherit'] })

const grabPair = async (f) => Buffer.from((await page.evaluate((f) => window.__film.pair(f), f)).split(',')[1], 'base64')
for (let f = 0; f < n; f++) {
  const last = await grabPair(f)
  if (!ff.stdin.write(last)) await new Promise((r) => ff.stdin.once('drain', r))
  if (f % 24 === 0) process.stdout.write(`\r${f}/${n}`)
}
ff.stdin.end()
await new Promise((r) => ff.on('close', r))
await browser.close()
console.log(`\r${n}/${n}`)
// the still: the last frame as encoded, grain and all, so the cover at rest is the film's own frame
if (n === FRAMES) run(['-sseof', '-0.1', '-i', OUT, '-frames:v', '1', '-update', '1', '-q:v', '2', STILL])
fs.rmSync(tmp, { recursive: true, force: true })
const size = (p) => (fs.statSync(p).size / 1e6).toFixed(1) + ' MB'
console.log(OUT, size(OUT), STILL, size(STILL))
