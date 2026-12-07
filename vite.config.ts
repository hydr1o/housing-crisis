import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

// WebEyeTrack is vendored as source and built locally (see the README). Without its dist the
// site still runs: the import resolves to a stub that throws, and the gaze control reports it.
const hasEyeTracker = existsSync(resolve(__dirname, 'vendor/webeyetrack/dist/index.js'))
const STUB = '\0webeyetrack-missing'
const eyeTrackerFallback: Plugin = {
  name: 'webeyetrack-fallback',
  enforce: 'pre',
  resolveId: (id) => (id === 'webeyetrack' && !hasEyeTracker ? STUB : null),
  load: (id) =>
    id === STUB
      ? `const missing = () => { throw new Error('webeyetrack is not built: vendor/webeyetrack/dist is missing') }
         export class WebcamClient { constructor() { missing() } }
         export class WebEyeTrackProxy { constructor() { missing() } }`
      : null,
}
if (!hasEyeTracker) console.warn('[vite] vendor/webeyetrack/dist is missing: eye tracking is disabled (see README)')

export default defineConfig({
  plugins: [eyeTrackerFallback],
  // the vendored UMD bundle is pre-bundled so its named imports work
  optimizeDeps: { include: hasEyeTracker ? ['webeyetrack'] : [] },
  build: {
    rollupOptions: {
      input: {
        spreads: resolve(__dirname, 'index.html'),
        story: resolve(__dirname, 'story.html'),
        magazine: resolve(__dirname, 'magazine.html'),
        datasets: resolve(__dirname, 'datasets.html'),
        moves: resolve(__dirname, 'moves.html'),
        blueprint: resolve(__dirname, 'blueprint.html'),
      },
    },
  },
})
