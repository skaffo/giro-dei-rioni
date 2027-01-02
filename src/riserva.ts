// La copia di riserva del profilo, fuori da localStorage: in IndexedDB, che ha molto più spazio e che i browser svuotano
// meno volentieri. Se localStorage perde il pilota (spazio finito, pulizia del telefono, memoria svuotata a metà di un
// recupero), all'apertura il gioco lo ritrova qui, lo rimette al suo posto e ricarica la pagina.
// Dentro ci sono le stesse chiavi del link «Porta il pilota» (trasferisci.ts): niente fantasmi né preferenze dello schermo.
// Resta solo su questo apparecchio: non va in rete.
// In più si chiede al browser la memoria «persistente» (navigator.storage.persist): per un gioco installato di solito la dà,
// e allora non la cancella da solo quando il telefono ha poco spazio.

import { memoria, quandoScrive } from './memoria'
import { viaggiaChiave } from './trasferisci'

const DB = 'quel-ramo', TAVOLA = 'riserva', VOCE = 'profilo', PILOTA = 'giro.giocatore', GIÀ = 'giro-riserva-rimesso'

function apri(): Promise<IDBDatabase | null> {
  return new Promise((ok) => {
    try {
      const r = indexedDB.open(DB, 1)
      r.onupgradeneeded = () => r.result.createObjectStore(TAVOLA)
      r.onsuccess = () => ok(r.result)
      r.onerror = r.onblocked = () => ok(null)
    } catch { ok(null) }
  })
}

async function leggiRiserva(): Promise<Record<string, string> | null> {
  const db = await apri(); if (!db) return null
  return new Promise((ok) => {
    try {
      const r = db.transaction(TAVOLA, 'readonly').objectStore(TAVOLA).get(VOCE)
      r.onsuccess = () => { db.close(); const v = r.result as { chiavi?: Record<string, string> } | undefined; ok(v?.chiavi ?? null) }
      r.onerror = () => { db.close(); ok(null) }
    } catch { db.close(); ok(null) }
  })
}

/** Le chiavi del profilo adesso in localStorage. */
function profiloQui(): Record<string, string> {
  const o: Record<string, string> = {}
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && viaggiaChiave(k)) o[k] = localStorage.getItem(k) ?? '' } } catch { /* niente */ }
  return o
}

let inCoda = 0, pronta = false
/** Salva la copia adesso (solo se c'è un pilota: una memoria vuota non cancella la riserva buona). */
export async function salvaRiserva() {
  clearTimeout(inCoda); inCoda = 0
  const chiavi = profiloQui(); if (!chiavi[PILOTA]) return
  const db = await apri(); if (!db) return
  try {
    const t = db.transaction(TAVOLA, 'readwrite'); t.objectStore(TAVOLA).put({ t: Date.now(), chiavi }, VOCE)
    t.oncomplete = t.onerror = t.onabort = () => db.close()
  } catch { db.close() }
}

/**
 * All'apertura, prima di tutto il resto. Se qui il pilota non c'è e nella riserva sì, rimette le chiavi che mancano e
 * restituisce true (chi chiama ricarica la pagina). Poi tiene la copia aggiornata a ogni cambio del profilo.
 */
export async function ripristina(): Promise<boolean> {
  try { void navigator.storage?.persist?.() } catch { /* non c'è: pazienza */ }
  let rimesso = false
  try {
    if (!memoria.leggi(PILOTA) && !sessionStorage.getItem(GIÀ)) {
      const r = await leggiRiserva()
      // mentre si leggeva, qualcuno può aver già fatto un pilota nuovo: quello non si tocca
      if (r?.[PILOTA] && !memoria.leggi(PILOTA)) {
        for (const [k, v] of Object.entries(r)) if (viaggiaChiave(k) && memoria.leggi(k) === null) memoria.scrivi(k, v)
        memoria.scrivi(PILOTA, r[PILOTA])
        rimesso = memoria.leggi(PILOTA) === r[PILOTA]
        if (rimesso) sessionStorage.setItem(GIÀ, '1') // una volta sola: se non si riesce a scrivere, niente ricariche a catena
      }
    }
  } catch { /* senza IndexedDB si va avanti come prima */ }
  if (!pronta) {
    pronta = true
    quandoScrive((k) => { if (viaggiaChiave(k) && !inCoda) inCoda = window.setTimeout(() => void salvaRiserva(), 1500) })
    addEventListener('visibilitychange', () => { if (document.hidden && inCoda) void salvaRiserva() })
    addEventListener('pagehide', () => { if (inCoda) void salvaRiserva() })
    if (!rimesso) void salvaRiserva() // la prima copia per chi ha già un pilota
  }
  return rimesso
}
