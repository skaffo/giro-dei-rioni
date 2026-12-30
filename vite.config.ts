import { defineConfig } from 'vite'
import pwa from './scripts/pwa.mjs' // scrive dist/sw.js (gioco installabile e offline)
import pagine from './scripts/pagine' // le pagine di ogni gara per i motori di ricerca, e la sitemap

// base relativa: lo stesso build funziona sul sito e dentro l'app (Capacitor)
export default defineConfig({
  base: './',
  plugins: [pagine(), pwa()],
  build: { chunkSizeWarningLimit: 1200 },
})
