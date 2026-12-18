import { defineConfig } from 'vite'

// base relativa: lo stesso build funziona sul sito e dentro l'app (Capacitor)
export default defineConfig({
  base: './',
  build: { chunkSizeWarningLimit: 1200 },
})
