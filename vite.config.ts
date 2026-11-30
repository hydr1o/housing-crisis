import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  // webeyetrack is a vendored UMD bundle (linked from /vendor): pre-bundle it so named imports work
  optimizeDeps: { include: ['webeyetrack'] },
  build: {
    rollupOptions: {
      input: {
        magazine: resolve(__dirname, 'index.html'),
        housing: resolve(__dirname, 'housing.html'),
      },
    },
  },
})
