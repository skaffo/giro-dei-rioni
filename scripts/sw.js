// Service worker del gioco: lo scrive scripts/pwa.mjs a ogni build, sostituendo __VERSIONE__ e __GUSCIO__.
// - il «guscio» (pagina, codice, caratteri, icone) va in cache all'installazione, una cassa per versione;
// - piste, auto, trame e foto vanno in cache man mano che si scaricano («stale-while-revalidate»): le tappe già
//   giocate si corrono anche senza rete;
// - la versione nuova aspetta: la pagina mostra «Nuova versione» e solo al tocco le si passa la mano.
// Tutto vale solo per lo stesso indirizzo del gioco: Open-Meteo, Mapillary e il resto vanno in rete come sempre.

const VERSIONE = '__VERSIONE__'
const GUSCIO = __GUSCIO__
const CASSA_GUSCIO = `giro-guscio-${VERSIONE}`
const CASSA_RISORSE = 'giro-risorse-1'
const BASE = new URL('./', self.location.href).href
const PAGINA = new URL('index.html', BASE).href
/** quando si è controllato l'ultima volta un file in rete: al più ogni 10 minuti (si azzera quando il worker dorme) */
const controllati = new Map()

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CASSA_GUSCIO).then((c) => c.addAll(GUSCIO.map((f) => new Request(new URL(f, BASE).href, { cache: 'reload' })))))
  // niente skipWaiting: la prima volta comanda subito (clients.claim), dopo aspetta il tocco su «aggiorna»
})

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('giro-guscio-') && k !== CASSA_GUSCIO) await caches.delete(k)
    await self.clients.claim()
  })())
})

self.addEventListener('message', (e) => {
  const d = e.data || {}
  if (d.tipo === 'aggiorna') self.skipWaiting()
  if (d.tipo === 'versione') e.source?.postMessage({ tipo: 'versione', versione: VERSIONE })
  // la pagina manda quello che aveva già scaricato prima che il worker comandasse (la prima visita)
  if (d.tipo === 'tieni' && Array.isArray(d.indirizzi)) e.waitUntil(tieni(d.indirizzi))
})

async function tieni(indirizzi) {
  const cassa = await caches.open(CASSA_RISORSE)
  for (const u of indirizzi.slice(0, 400)) {
    if (typeof u !== 'string' || !nostro(new URL(u))) continue
    if ((await caches.match(u))) continue
    try { const r = await fetch(u); if (buona(r)) await cassa.put(u, r) } catch { /* senza rete: pazienza */ }
  }
}

const nostro = (url) => url.origin === self.location.origin && url.href.startsWith(BASE) && !/(\/sw\.js|\.mp4)$/.test(url.pathname)
const buona = (r) => r && r.ok && r.status === 200 && r.type === 'basic'

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || req.headers.has('range')) return
  const url = new URL(req.url)
  if (!nostro(url)) return
  if (req.mode === 'navigate') {
    // solo la pagina del gioco (con o senza ?tappa=…); le altre pagine (prove/) vanno in rete
    if (url.href.split(/[?#]/)[0] !== BASE && url.href.split(/[?#]/)[0] !== PAGINA) return
    e.respondWith(caches.match(PAGINA, { cacheName: CASSA_GUSCIO }).then((r) => r || fetch(req)))
    return
  }
  e.respondWith(rispondi(e, req))
})

async function rispondi(e, req) {
  const delGuscio = await caches.match(req, { cacheName: CASSA_GUSCIO })
  if (delGuscio) return delGuscio
  const cassa = await caches.open(CASSA_RISORSE)
  const vecchia = await cassa.match(req)
  const ora = Date.now()
  if (vecchia && ora - (controllati.get(req.url) || 0) < 600000) return vecchia
  controllati.set(req.url, ora)
  // dalla rete (passa dalla cache HTTP: con l'ETag un file uguale costa una risposta 304)
  const nuova = fetch(req).then(async (r) => { if (buona(r)) await cassa.put(req, r.clone()); return r })
  if (vecchia) { e.waitUntil(nuova.catch(() => {})); return vecchia }
  return nuova
}
