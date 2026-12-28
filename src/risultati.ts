// I risultati dei rally finiti. Oggi stanno nel browser di chi gioca; per le gare vere basterà un altro `Archivio`
// che parla con un database: il resto del gioco conosce solo questa interfaccia.
// Prima di premiare qualcuno i tempi andranno ricontrollati dal server: quelli mandati da un browser si possono falsificare.

import type { Forma } from './auto'
import type { Livello } from './assistenza'
import { memoria } from './memoria'
import type { Condizione } from './meteo'

export interface Risultato {
  versione: 1
  id: string
  rally: string
  /** data e ora, ISO 8601 */
  quando: string
  pilota: string
  auto: Forma
  livello: Livello
  meteo: Condizione
  /** per ogni prova i tempi agli intertempi e all'arrivo, in millesimi di secondo dalla partenza */
  prove: { id: string; passaggi: number[] }[]
  totale: number
}

export interface Archivio {
  salva(r: Risultato): Promise<void>
  /** i migliori, dal più veloce */
  migliori(rally: string, quanti: number): Promise<Risultato[]>
}

const CHIAVE = 'giro.risultati'
const leggi = (): Risultato[] => { try { const v = JSON.parse(memoria.leggi(CHIAVE) || '[]'); return Array.isArray(v) ? v : [] } catch { return [] } }
const locale: Archivio = {
  async salva(r) { memoria.scrivi(CHIAVE, JSON.stringify([...leggi(), r].sort((a, b) => a.totale - b.totale).slice(0, 100))) },
  async migliori(rally, quanti) { return leggi().filter((r) => r.rally === rally).slice(0, quanti) },
}
export const archivio: Archivio = locale

export const nuovoId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
