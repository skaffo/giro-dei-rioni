// L'archivio grande del gioco, in IndexedDB (centinaia di MB, contro i 5 MB di localStorage): i fantasmi dei record, il
// replay di ogni record a cronometro e la copia di riserva del profilo (riserva.ts). Resta su questo apparecchio.
//
// I fantasmi stavano in localStorage (`giro.fantasma2.<tappa>`): alla prima apertura si copiano qui e il vecchio si
// toglie solo dopo che la copia è scritta davvero. Finché non c'è (o se IndexedDB manca: navigazione privata, browser
// vecchi) si leggono e si scrivono come prima, così chi ha già giocato non perde niente.
// In memoria si tengono i fantasmi in Float32Array (4 byte a numero): si caricano tutti all'apertura, in pochi
// millisecondi, e `leggiFantasma` resta sincrono come prima.

const DB = 'quel-ramo', VERSIONE = 2
export const RISERVA = 'riserva', FANTASMI = 'fantasmi', REPLAY = 'replay'

let aperto: Promise<IDBDatabase | null> | null = null
/** Il database (uno solo per tutta la pagina); null se IndexedDB non c'è o non si apre. */
export function apriArchivio(): Promise<IDBDatabase | null> {
  return (aperto ??= new Promise((ok) => {
    try {
      const r = indexedDB.open(DB, VERSIONE)
      r.onupgradeneeded = () => { for (const t of [RISERVA, FANTASMI, REPLAY]) if (!r.result.objectStoreNames.contains(t)) r.result.createObjectStore(t) }
      r.onsuccess = () => { const db = r.result; db.onversionchange = () => { db.close(); aperto = null }; ok(db) }
      r.onerror = r.onblocked = () => ok(null)
    } catch { ok(null) }
  }))
}

/** Una lettura o scrittura; null se non riesce (mai un errore). */
export async function operazione<T>(tavola: string, modo: IDBTransactionMode, fa: (t: IDBObjectStore) => IDBRequest | void): Promise<T | null> {
  const db = await apriArchivio(); if (!db) return null
  return new Promise((ok) => {
    try {
      const tr = db.transaction(tavola, modo), r = fa(tr.objectStore(tavola))
      // si risponde a transazione chiusa: quando `ok` arriva, il dato è scritto davvero
      tr.oncomplete = () => ok(r ? (r.result as T) ?? (true as T) : (true as T))
      tr.onerror = tr.onabort = () => ok(null)
    } catch { ok(null) }
  })
}

// ---------------------------------------------------------------- fantasmi
/** Il fantasma come sta qui: come `Registrazione`, ma coi numeri compatti. */
export interface Compatto { tempo: number; passi: number; ogni?: number; dati: Float32Array }
const fantasmi = new Map<string, Compatto>()
const VECCHIO = /^giro\.fantasma2\.(.+)$/
let archivioVivo = false

const compatto = (r: { tempo: number; passi: number; ogni?: number; dati: ArrayLike<number> }): Compatto =>
  ({ tempo: r.tempo, passi: r.passi, ...(r.ogni ? { ogni: r.ogni } : {}), dati: Float32Array.from(r.dati) })

/** Carica i fantasmi e porta qui quelli di localStorage. Si aspetta prima di mettere in pista un fantasma. */
export const fantasmiPronti: Promise<void> = (async () => {
  if (typeof indexedDB === 'undefined') return
  const chiavi = await operazione<IDBValidKey[]>(FANTASMI, 'readonly', (t) => t.getAllKeys())
  const valori = await operazione<Compatto[]>(FANTASMI, 'readonly', (t) => t.getAll())
  if (!chiavi || !valori) return // non si apre: si resta a localStorage
  chiavi.forEach((k, i) => { const v = valori[i]; if (typeof k === 'string' && v?.dati instanceof Float32Array) fantasmi.set(k, v) })
  archivioVivo = true
  // il trasloco da localStorage: il migliore dei due resta, il vecchio si toglie a copia scritta
  let vecchie: string[] = []
  try { vecchie = Object.keys(localStorage).filter((k) => VECCHIO.test(k)) } catch { /* niente */ }
  for (const k of vecchie) {
    const id = VECCHIO.exec(k)![1]
    let r: Compatto | null = null
    try { const o = JSON.parse(localStorage.getItem(k) || 'null'); if (o && typeof o.tempo === 'number' && Array.isArray(o.dati)) r = compatto(o) } catch { /* rovinato */ }
    if (!r) continue
    const qui = fantasmi.get(id)
    if (!qui || r.tempo < qui.tempo) {
      const ok = await operazione(FANTASMI, 'readwrite', (t) => t.put(r, id))
      if (!ok) continue // non scritto: il vecchio resta dov'è
      fantasmi.set(id, r)
    }
    try { localStorage.removeItem(k) } catch { /* niente */ }
  }
})()

/** Il fantasma di una tappa: dall'archivio, o ancora da localStorage se non è passato di qui. */
export function fantasmaArchivio(id: string): Compatto | null { return fantasmi.get(id) ?? null }
/** Salva nell'archivio. false se l'archivio non c'è (chi chiama lo mette in localStorage come prima). */
export function salvaNellArchivio(id: string, r: { tempo: number; passi: number; ogni?: number; dati: ArrayLike<number> }): boolean {
  if (!archivioVivo) return false
  const c = compatto(r)
  fantasmi.set(id, c)
  void operazione(FANTASMI, 'readwrite', (t) => t.put(c, id))
  return true
}

// ---------------------------------------------------------------- replay del record
/** Il replay di un record a cronometro: l'auto, il colore e i campioni della sola auto di chi gioca (replay.ts). */
export interface ReplayRecord { tempo: number; forma: string; colore: string; quando: number; campioni: number; dati: Float32Array }
const conReplay = new Set<string>()
export const replayPronti: Promise<void> = (async () => {
  const k = await operazione<IDBValidKey[]>(REPLAY, 'readonly', (t) => t.getAllKeys())
  for (const x of k ?? []) if (typeof x === 'string') conReplay.add(x)
})()
export const haReplay = (id: string) => conReplay.has(id)
export async function salvaReplay(id: string, r: ReplayRecord) {
  if (await operazione(REPLAY, 'readwrite', (t) => t.put(r, id))) conReplay.add(id)
}
export const leggiReplay = (id: string) => operazione<ReplayRecord | undefined>(REPLAY, 'readonly', (t) => t.get(id)).then((r) => (r?.dati instanceof Float32Array ? r : null))
