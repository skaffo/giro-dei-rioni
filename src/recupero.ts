// Recuperare il pilota su un apparecchio nuovo (schema in supabase/recupero.sql). Il database non conosce il codice segreto
// del pilota, solo la sua impronta: chi recupera ne crea uno nuovo qui, e il database lo mette al posto del vecchio, se chi
// chiede sa la parola di recupero (scelta nel gioco) o ha il codice usa e getta che chi gestisce il gioco crea dal cruscotto.
// Chi ha scelto la parola lascia in rete anche una copia del profilo (auto, coppe, carriera), aggiornata dopo le gare:
// col recupero torna tutto. Nella copia non va il codice segreto.

import { chiama, conClassifica, iscritto } from './classifica'
import { memoria } from './memoria'
import { applicaProfilo, codiceProfilo, leggiProfilo } from './trasferisci'

const CODICE = 'giro.codice', PROTETTO = 'giro.recupero', ULTIMA = 'giro.recupero.copia'

export const recuperoPossibile = () => conClassifica
/** Questo pilota ha una parola di recupero (lo si ricorda qui; al primo dubbio lo si chiede al database). */
export const protetto = () => memoria.leggi(PROTETTO) === '1'
export async function controllaProtetto(): Promise<boolean> {
  const c = iscritto(); if (!c) return false
  try { const si = await chiama<boolean>('pilota_protetto', { p_codice: c }); if (si) memoria.scrivi(PROTETTO, '1'); else memoria.togli(PROTETTO); return si } catch { return protetto() }
}

const SPIEGA: Record<string, string> = {
  'pilota sconosciuto': 'Il pilota non è ancora in classifica: fai una gara con «Entra in classifica» acceso e riprova.',
  'parola troppo corta': 'La parola va da 6 a 64 caratteri.',
  'troppi tentativi': 'Troppi tentativi sbagliati: riprova fra un’ora.',
}
const spiega = (e: unknown) => SPIEGA[(e as Error).message] ?? 'Non riesco a raggiungere la classifica. Riprova fra un momento.'

/** Sceglie (o cambia) la parola di recupero e lascia la copia del profilo. Restituisce l'errore da mostrare, o null. */
export async function proteggi(parola: string): Promise<string | null> {
  const c = iscritto(); if (!c) return SPIEGA['pilota sconosciuto']
  try {
    await chiama('proteggi_pilota', { p_codice: c, p_parola: parola, p_copia: await codiceProfilo([CODICE]) })
    memoria.scrivi(PROTETTO, '1'); memoria.scrivi(ULTIMA, String(Date.now()))
    return null
  } catch (e) { return spiega(e) }
}

/** Dopo una gara: la copia in rete si rinnova (al più ogni 10 minuti), se il pilota è protetto. */
export async function rinnovaCopia() {
  const c = iscritto()
  if (!c || !protetto() || Date.now() - Number(memoria.leggi(ULTIMA) ?? 0) < 600e3) return
  memoria.scrivi(ULTIMA, String(Date.now()))
  try { await chiama('copia_pilota', { p_codice: c, p_copia: await codiceProfilo([CODICE]) }) } catch { /* ci si riprova alla prossima */ }
}

/** Il recupero: se va, il profilo di qui diventa quello del pilota e la pagina si ricarica. Altrimenti l'errore da mostrare. */
export async function recupera(nome: string, segreto: string): Promise<string | null> {
  const nuovo = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('')
  let righe: { nome: string; volto: string; copia: string | null }[]
  try { righe = await chiama('recupera_pilota', { p_nome: nome.trim(), p_segreto: segreto.trim(), p_nuovo: nuovo }) } catch (e) { return spiega(e) }
  const r = righe?.[0]
  if (!r) return 'Nome o parola non riconosciuti. Controlla come li hai scritti (il codice del cruscotto è di 12 lettere e numeri).'
  const copia = r.copia ? await leggiProfilo(r.copia) : null
  if (copia) applicaProfilo(copia)
  // il pilota di prima torna com'era: il nome, il volto e, da adesso, il codice nuovo (quello vecchio non vale più)
  memoria.scrivi('giro.nome', r.nome)
  if (r.volto) memoria.scrivi('giro.giocatore', r.volto)
  memoria.scrivi(CODICE, nuovo)
  memoria.scrivi('giro.giocatore.chiesto', '3')
  memoria.scrivi('giro.classifica', 'si') // era in classifica: i tempi tornano ad andarci da soli
  if (copia) memoria.scrivi(PROTETTO, '1'); else memoria.togli(PROTETTO)
  return null
}
