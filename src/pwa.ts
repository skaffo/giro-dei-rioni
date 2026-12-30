// Il gioco come app: service worker (offline e aggiornamenti), pulsante «Installa» e suggerimento per iPhone.
// Tutto è facoltativo: se il browser non lo permette, o la registrazione fallisce, il gioco va avanti identico.
// Il worker lo scrive scripts/pwa.mjs a ogni build (dist/sw.js); in sviluppo (npm run dev) non c'è.

import { memoria } from './memoria'

/** L'evento beforeinstallprompt (Chrome, Edge, Samsung Internet): non è nei tipi del DOM. */
interface RichiestaInstalla extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

let richiesta: RichiestaInstalla | null = null
const attesi = new Set<(si: boolean) => void>()
const avvisa = () => attesi.forEach((f) => f(!!richiesta))

/** In un iframe (l'artifact di Claude) o in una cornice sandbox: lì niente service worker né installazione. */
export function inCornice(): boolean {
  try { return window.self !== window.top } catch { return true }
}

/** Già aperto come app installata (schermata Home, finestra a sé). */
export const installato = () => matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true

/** Il service worker si può usare: https o localhost, pagina non in cornice, non un artifact, non l'app Capacitor. */
function swPermesso(): boolean {
  if (inCornice() || 'Capacitor' in window || !import.meta.env.PROD) return false
  if (/claude\.ai$|claudeusercontent\.com$|anthropic\.com$/.test(location.hostname)) return false
  const locale = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
  if (location.protocol !== 'https:' && !(location.protocol === 'http:' && locale)) return false
  try { return 'serviceWorker' in navigator && !!navigator.serviceWorker } catch { return false }
}

// ---- installazione (Android e computer)
if (!inCornice()) {
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); richiesta = e as RichiestaInstalla; avvisa() })
  addEventListener('appinstalled', () => { richiesta = null; avvisa() })
}

/** Chiamato subito e ogni volta che l'installazione diventa possibile (true) o non più (false). Restituisce lo stacco. */
export function quandoInstallabile(f: (si: boolean) => void): () => void {
  attesi.add(f); f(!!richiesta)
  return () => attesi.delete(f)
}

/** Apre la finestra di installazione del browser. true se chi gioca ha detto sì. */
export async function installa(): Promise<boolean> {
  const r = richiesta
  if (!r) return false
  richiesta = null; avvisa() // l'evento vale una volta sola
  try { await r.prompt(); return (await r.userChoice).outcome === 'accepted' } catch { return false }
}

/** iPhone o iPad con Safari, non ancora sulla schermata Home e mai suggerito: allora «Condividi → Aggiungi a Home». */
export function suggerisciIOS(): boolean {
  return installabileIOS() && memoria.leggi('giro.ios-home') !== '1'
}
/** iPhone o iPad con Safari e gioco non ancora sulla schermata Home: lì il pulsante «Installa» spiega come si fa
 *  (Safari non ha una finestra di installazione da aprire). Vale sempre, anche dopo aver chiuso il suggerimento. */
export function installabileIOS(): boolean {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const safari = !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(navigator.userAgent)
  return ios && safari && !installato() && !inCornice()
}
export const suggerimentoVisto = () => memoria.scrivi('giro.ios-home', '1')

// ---- service worker
let ricarica = false, avviato = false

/** Registra il worker (una volta, dopo il caricamento della pagina per non rubare banda al gioco). */
export function avviaServiceWorker() {
  if (avviato || !swPermesso()) return
  avviato = true
  const via = async () => {
    try {
      const sw = navigator.serviceWorker
      const reg = await sw.register('./sw.js', { scope: './' })
      sw.addEventListener('controllerchange', () => { if (ricarica) location.reload() })
      // la prima visita: quello che la pagina ha già scaricato (pista della presentazione, auto) lo tiene il worker
      sw.ready.then((r) => r.active?.postMessage({ tipo: 'tieni', indirizzi: performance.getEntriesByType('resource').map((x) => x.name) })).catch(() => {})
      const controlla = (w: ServiceWorker | null) => {
        if (!w) return
        const pronto = () => { if (w.state === 'installed' && sw.controller) nuovaVersione(reg) }
        pronto(); w.addEventListener('statechange', pronto)
      }
      controlla(reg.waiting); controlla(reg.installing)
      reg.addEventListener('updatefound', () => controlla(reg.installing))
      // chi tiene il gioco aperto a lungo: si guarda se c'è una versione nuova quando si torna alla pagina, al più ogni ora
      let ultima = Date.now()
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible' && Date.now() - ultima > 3600000) { ultima = Date.now(); reg.update().catch(() => {}) }
      })
    } catch { /* niente worker: il gioco funziona lo stesso, solo senza offline */ }
  }
  if (document.readyState === 'complete') setTimeout(via, 1500)
  else addEventListener('load', () => setTimeout(via, 1500), { once: true })
}

/** Si può disturbare: si vede la presentazione, il menu o un pannello, non la corsa. */
function momentoBuono() {
  const l = document.getElementById('landing')
  return (l && !l.hidden) || !!document.querySelector('#interfaccia .menu, #interfaccia .pannello, #interfaccia .pausa-gioco')
}

/** L'avviso discreto in basso: «Nuova versione: tocca per aggiornare». Non blocca nulla e si può ignorare. */
function nuovaVersione(reg: ServiceWorkerRegistration) {
  if (document.querySelector('.nuova-versione')) return
  const b = document.createElement('button')
  b.className = 'nuova-versione'
  b.innerHTML = '<b>Nuova versione</b> tocca per aggiornare'
  b.addEventListener('click', () => {
    if (!reg.waiting) { location.reload(); return }
    ricarica = true
    b.innerHTML = '<b>Aggiorno…</b>'
    reg.waiting.postMessage({ tipo: 'aggiorna' })
  })
  const mostra = () => {
    if (!b.isConnected) document.body.append(b)
    b.hidden = !momentoBuono()
  }
  mostra()
  setInterval(mostra, 2000)
}
