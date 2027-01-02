// Portare il proprio pilota su un altro apparecchio. Il gioco non ha un accesso con email: tutto sta nel browser. Qui si mette
// quello che conta (volto, nome, vittorie, record, coppe, codice della classifica) in un link; il pezzo dopo il # non arriva mai
// a un server. Chi apre il link prende il posto di chi lo manda, quindi va tenuto per sé.

import { indirizzoGioco } from './condividi'
import { memoria } from './memoria'
import { base64url, comprimeQui, daBase64url, passaDa } from './sfida'

const PREFISSO = '#profilo=', MASSIMO = 200_000
/** Restano dove sono: le preferenze di questo schermo e le registrazioni pesanti (i fantasmi si rifanno al primo record). */
const RESTA = /^giro\.(fantasma|meteoVero|generale|volume|radio\.(volume|accesa)|giorno\.(fantasma|rif)|sensibilita|sterzo|qualita|muto|vibra|pulsanti-grandi|testo-grande|ios-home|gas-auto|mancino|meno-movimento|computer|frenata|vista|intro)/
const viaggia = (k: string) => /^giro\.[\w.-]{1,60}$/.test(k) && !RESTA.test(k)

export const viaggiaChiave = (k: string) => viaggia(k)
const chiavi = () => { try { return Object.keys(localStorage).filter(viaggia) } catch { return [] } }

/** Il link con tutto il profilo. */
export async function linkProfilo(): Promise<string> {
  return `${indirizzoGioco()}${PREFISSO}${await codiceProfilo()}`
}
/** Solo il codice del profilo (quello che va dopo «#profilo=»), senza le chiavi `senza` (recupero.ts: la copia in rete). */
export async function codiceProfilo(senza: string[] = []): Promise<string> {
  const b = new TextEncoder().encode(JSON.stringify(Object.fromEntries(chiavi().filter((k) => !senza.includes(k)).map((k) => [k, localStorage.getItem(k)]))))
  return comprimeQui() ? `z${base64url(await passaDa(b, new CompressionStream('deflate-raw'), MASSIMO))}` : `n${base64url(b)}`
}

export type Profilo = Record<string, string>
/** Solo il codice: chi incolla il link con una frase attaccata («Il mio pilota, da aprire…») lo apre lo stesso. */
export const frammentoProfilo = (h = location.hash) => (h.startsWith(PREFISSO) ? /^[\w-]*/.exec(h.slice(PREFISSO.length))![0] : null)
/** Legge un link; null se è rovinato. Un link lo può scrivere chiunque: si tiene solo quello che il gioco si aspetta. */
export async function leggiProfilo(codice: string): Promise<Profilo | null> {
  try {
    let b = daBase64url(codice.slice(1))
    if (codice[0] === 'z') b = await passaDa(b, new DecompressionStream('deflate-raw'), MASSIMO * 5)
    else if (codice[0] !== 'n') return null
    const o: unknown = JSON.parse(new TextDecoder().decode(b))
    if (!o || typeof o !== 'object' || Array.isArray(o)) return null
    const buone = Object.entries(o).filter((x): x is [string, string] => viaggia(x[0]) && typeof x[1] === 'string' && !/[<>]/.test(x[1]))
    return buone.length ? Object.fromEntries(buone) : null
  } catch { return null }
}
/** Mette il profilo al posto di quello che c'è qui. */
export function applicaProfilo(p: Profilo) {
  for (const k of chiavi()) memoria.togli(k)
  // memoria.scrivi fa posto togliendo i fantasmi, se serve: il profilo non resta a metà
  for (const [k, v] of Object.entries(p)) memoria.scrivi(k, v)
}
