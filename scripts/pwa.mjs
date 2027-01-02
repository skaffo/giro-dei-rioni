// Plugin di Vite per il gioco installabile: a fine build scrive dist/sw.js da scripts/sw.js, con l'elenco del
// «guscio» da tenere offline e una versione legata alla build (cambia se cambia un file del guscio).
// I percorsi sono relativi: il gioco funziona anche in una sottocartella (GitHub Pages) con base './'.
import { createHash } from 'crypto'
import fs from 'fs'
import path from 'path'

/** file di public/ che servono subito, anche senza rete (il resto si tiene man mano che si usa) */
const FISSI = ['./', 'index.html', 'manifest.webmanifest', 'icona.svg', 'favicon.ico', 'icona-180.png', 'icone/icona-192.png', 'icone/icona-512.png', 'icone/icona-maskable-192.png', 'icone/icona-maskable-512.png', 'landing/copertina.webp', 'landing/copertina-alta.webp']

export default function pwa() {
  return {
    name: 'giro-pwa',
    apply: 'build',
    writeBundle(opzioni, pacco) {
      const dir = opzioni.dir
      const caratteri = fs.existsSync(path.join(dir, 'fonts')) ? fs.readdirSync(path.join(dir, 'fonts')).filter((f) => f.endsWith('.woff2')).map((f) => `fonts/${f}`) : []
      const codice = Object.keys(pacco).filter((f) => f.startsWith('assets/') && /\.(js|css|woff2)$/.test(f)) // modelli e immagini importati restano a richiesta
      const guscio = [...new Set([...FISSI, ...caratteri, ...codice])].filter((f) => f === './' || fs.existsSync(path.join(dir, f)))
      const impronta = createHash('sha256')
      for (const f of guscio) if (f !== './') impronta.update(f).update(fs.readFileSync(path.join(dir, f)))
      const versione = impronta.digest('hex').slice(0, 12)
      const modello = fs.readFileSync(new URL('./sw.js', import.meta.url), 'utf8')
      fs.writeFileSync(path.join(dir, 'sw.js'), modello.replace("const VERSIONE = '__VERSIONE__'", `const VERSIONE = '${versione}'`).replace('const GUSCIO = __GUSCIO__', `const GUSCIO = ${JSON.stringify(guscio)}`))
    },
  }
}
