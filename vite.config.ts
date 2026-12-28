import { defineConfig } from 'vite'
import pwa from './scripts/pwa.mjs' // scrive dist/sw.js (gioco installabile e offline)

// base relativa: lo stesso build funziona sul sito e dentro l'app (Capacitor)
export default defineConfig({
  base: './',
  plugins: [pwa()],
  build: { chunkSizeWarningLimit: 1200 },
})
