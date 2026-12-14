// Renders the cover film (src/film/coverFilm.ts) to public/video/cover-film.mp4, and its last frame,
// where the film rests, to public/images/cover-film-still.jpg.
//
// Each frame is drawn in headless Chrome by film-cover.html and piped to ffmpeg. No grain is laid
// on here: the cover page lays public/video/film-grain.mp4 over the film and its title together.
//
//   npx vite --port 5178 &                    # the dev server serves the render page
//   PLAYWRIGHT=/path/to/playwright-core/index.mjs node scripts/video/cover-film.mjs [--frames N] [--stills 1,5.4,12]
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
const PAGE_URL = process.env.URL ?? 'http://localhost:5178/film-cover.html'
const PW = process.env.PLAYWRIGHT ?? '/Users/nazar/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs'
const OUT = path.join(ROOT, 'public/video/cover-film.mp4')
const STILL = path.join(ROOT, 'public/images/cover-film-still.jpg')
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

const n = Math.min(FRAMES, limit)
console.log(`${n} frames, ${(n / FPS).toFixed(1)} s, ${SIZE}px`)
const ff = spawn('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
  '-frames:v', String(n),
  '-c:v', 'libx264', '-preset', 'slow', '-crf', String(process.env.CRF ?? 24), '-pix_fmt', 'yuv420p',
  // converted with, and tagged as, the matrix browsers read HD video with: no colour cast on the paper
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-movflags', '+faststart', OUT,
], { stdio: ['pipe', 'inherit', 'inherit'] })

let last = null
for (let f = 0; f < n; f++) {
  last = await grab(f)
  if (!ff.stdin.write(last)) await new Promise((r) => ff.stdin.once('drain', r))
  if (f % 24 === 0) process.stdout.write(`\r${f}/${n}`)
}
ff.stdin.end()
await new Promise((r) => ff.on('close', r))
await browser.close()
console.log(`\r${n}/${n}`)
if (n === FRAMES) fs.writeFileSync(STILL, last)
const size = (p) => (fs.statSync(p).size / 1e6).toFixed(1) + ' MB'
console.log(OUT, size(OUT))
