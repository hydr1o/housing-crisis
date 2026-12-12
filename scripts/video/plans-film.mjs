// Renders visual 6's film (src/film/plansFilm.ts) to public/video/plans-film.mp4.
//
// Each frame is drawn in headless Chrome by film-plans.html, with the magazine's own faces, and
// piped to ffmpeg. There the scanned film plate is laid over it: HolyGrain's 35mm_G3_DIRTY, five
// seconds, made into fifteen (as it is, mirrored, upside down) so its dirt doesn't come round
// every five, cut to the square and blended as an overlay. Also writes the poster, the first frame.
//
//   npx vite --port 5175 &                    # the dev server serves the render page
//   PLAYWRIGHT=/path/to/playwright-core/index.mjs node scripts/video/plans-film.mjs [--frames N]
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..')
const GRAIN = process.env.GRAIN ?? '/Volumes/A055/HolyGrain_Samples/1. Free_Film_Grain_v1/35mm_G3_DIRTY_v1.mp4'
// LAYER=1: the drawings alone on white (public/video/plans-film-ink.mp4) and the grain plate on its
// own (public/video/film-grain.mp4), for the page to lay over itself
const LAYER = !!process.env.LAYER
const PAGE_URL = process.env.URL ?? `http://localhost:5175/film-plans.html${LAYER ? '?layer' : ''}`
const PW = process.env.PLAYWRIGHT ?? '/Users/nazar/.npm/_npx/9833c18b2d85bc59/node_modules/playwright-core/index.mjs'
const OUT = path.join(ROOT, LAYER ? 'public/video/plans-film-ink.mp4' : 'public/video/plans-film.mp4')
const GRAIN_OUT = path.join(ROOT, 'public/video/film-grain.mp4')
const POSTER = path.join(ROOT, 'public/images/plans-film-poster.jpg')
// how strongly the plate shows: 1 is the plate as scanned
const GRAIN_MIX = Number(process.env.GRAIN_MIX ?? 0.7)
const limit = process.argv.includes('--frames') ? Number(process.argv[process.argv.indexOf('--frames') + 1]) : Infinity

const run = (args) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
  if (r.status !== 0) throw new Error('ffmpeg failed: ' + args.join(' '))
}

// the plate: fifteen seconds, square, grey
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plans-film-'))
const plate = path.join(tmp, 'plate.mp4')
run([
  '-i', GRAIN,
  '-filter_complex', '[0:v]crop=1080:1080,fps=24,format=gray,split=3[a][b][c];[b]hflip[b2];[c]vflip[c2];[a][b2][c2]concat=n=3:v=1',
  '-c:v', 'libx264', '-crf', '12', '-preset', 'veryfast', plate,
])

const { chromium } = await import(PW)
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true })
const page = await browser.newPage({ viewport: { width: 1200, height: 1200 } })
page.on('pageerror', (e) => console.error('page:', e.message))
await page.goto(PAGE_URL)
await page.waitForFunction(() => window.__film, null, { timeout: 120000 })
const { FRAMES, FPS, SIZE } = await page.evaluate(() => ({ FRAMES: window.__film.FRAMES, FPS: window.__film.FPS, SIZE: window.__film.SIZE }))
const n = Math.min(FRAMES, limit)
console.log(`${n} frames, ${(n / FPS).toFixed(1)} s, ${SIZE}px`)

const ff = spawn('ffmpeg', [
  '-hide_banner', '-loglevel', 'error', '-y',
  '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
  '-stream_loop', '-1', '-i', plate,
  '-filter_complex',
  LAYER
    ? `[0:v]scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`
    : `[0:v]format=gbrp[film];[1:v]format=gbrp[g];[film][g]blend=all_mode=overlay:all_opacity=${GRAIN_MIX}:shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`,
  '-map', '[v]', '-frames:v', String(n),
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-pix_fmt', 'yuv420p',
  // converted with, and tagged as, the matrix browsers read HD video with: no colour cast on the paper
  '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
  '-movflags', '+faststart', OUT,
], { stdio: ['pipe', 'inherit', 'inherit'] })

for (let f = 0; f < n; f++) {
  const url = await page.evaluate((f) => window.__film.frame(f), f)
  const buf = Buffer.from(url.split(',')[1], 'base64')
  if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r))
  if (f % 48 === 0) process.stdout.write(`\r${f}/${n}`)
}
ff.stdin.end()
await new Promise((r) => ff.on('close', r))
await browser.close()
console.log(`\r${n}/${n}`)

if (LAYER) {
  // the grain alone: grey, square, light enough to load (grain doesn't compress)
  run(['-i', plate, '-vf', 'scale=1080:1080,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', String(process.env.GRAIN_CRF ?? 30), '-an', '-movflags', '+faststart', GRAIN_OUT])
  console.log(GRAIN_OUT, (fs.statSync(GRAIN_OUT).size / 1e6).toFixed(1) + ' MB')
} else run(['-i', OUT, '-frames:v', '1', '-q:v', '3', POSTER])
fs.rmSync(tmp, { recursive: true, force: true })
const size = (p) => (fs.statSync(p).size / 1e6).toFixed(1) + ' MB'
console.log(OUT, size(OUT), POSTER, size(POSTER))
