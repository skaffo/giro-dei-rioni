// I punti del campionato: contano le gare contro i piloti del computer e le coppe. Di ognuna resta il risultato migliore, e vale di
// più se il livello è più alto. Si tengono qui nel browser; in rete (supabase/schema.sql, `risultati`) vanno solo se chi gioca ha
// scelto di stare in classifica, e quelli non ancora mandati partono alla prima occasione. I conti sono gli stessi del database.

import { LIVELLI, NOMI_LIVELLO, type Livello } from './assistenza'
import { formaValida } from './auto'
import type { Forma } from './auto-dati'
import { chiama, conClassifica, iscritto, nuovoCodice } from './classifica'
import { COPPE, PUNTI } from './coppa'
import { apriGiocatore, codiceVolto, inClassificaDaSolo } from './giocatore'
import { memoria } from './memoria'
import { RALLY } from './rally'
import { leggiNome } from './sfida'
import programma from './tracciati.json'

interface Risultato { posto: number; livello: number; auto: Forma; /** già in rete */ su?: boolean }
const CHIAVE = 'giro.punti'
const ID = new Set([...programma.map((t) => t.id), ...RALLY.map((r) => r.id), ...COPPE.map((c) => c.id)])
export const puntiPer = (id: string, posto: number, livello: number) => (PUNTI[posto - 1] ?? 0) * livello * (id.startsWith('coppa-') ? 3 : 1)

function leggi(): Record<string, Risultato> {
  const buoni: Record<string, Risultato> = {}
  try {
    for (const [id, r] of Object.entries(JSON.parse(memoria.leggi(CHIAVE) || '{}') as Record<string, Risultato>)) {
      if (ID.has(id) && r && r.posto >= 1 && r.posto <= 8 && r.livello >= 1 && r.livello <= 3 && formaValida(r.auto)) buoni[id] = { posto: Math.round(r.posto), livello: Math.round(r.livello), auto: r.auto, su: !!r.su }
    }
  } catch { /* si ricomincia */ }
  // le vittorie di prima non dicono a che livello: valgono come se fossero in Facile
  for (const id of ID) if (!buoni[id] && Number(memoria.leggi(`giro.vittorie.${id}`) || 0) > 0) buoni[id] = { posto: 1, livello: 1, auto: 'gerenzone' }
  return buoni
}
const salva = (r: Record<string, Risultato>) => memoria.scrivi(CHIAVE, JSON.stringify(r))
const totale = (r: Record<string, Risultato>) => Object.entries(r).reduce((s, [id, x]) => s + puntiPer(id, x.posto, x.livello), 0)

export const puntiInTutto = () => totale(leggi())

// Il campionato del mese (supabase/mese.sql): gli stessi punti, ma di ogni gara il migliore fatto in questo mese, e il
// primo del mese (a Lecco) si riparte da zero. Qui si tiene solo il mese in corso; quello vecchio si butta.
const CHIAVE_MESE = 'giro.punti.mese'
/** «2027-01»: il mese di adesso a Lecco */
export const meseDiLecco = (t = Date.now()) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit' }).format(t).slice(0, 7)
function leggiMese(): Record<string, Risultato> {
  const buoni: Record<string, Risultato> = {}
  try {
    const d = JSON.parse(memoria.leggi(CHIAVE_MESE) || '{}') as { mese?: string; r?: Record<string, Risultato> }
    if (d.mese !== meseDiLecco()) return buoni
    for (const [id, r] of Object.entries(d.r ?? {})) if (ID.has(id) && r && r.posto >= 1 && r.posto <= 8 && r.livello >= 1 && r.livello <= 3 && formaValida(r.auto)) buoni[id] = { posto: Math.round(r.posto), livello: Math.round(r.livello), auto: r.auto, su: !!r.su }
  } catch { /* si ricomincia */ }
  return buoni
}
const salvaMese = (r: Record<string, Risultato>, mese = meseDiLecco()) => memoria.scrivi(CHIAVE_MESE, JSON.stringify({ mese, r }))
/** i punti di questo mese, qui nel browser */
export const puntiDelMese = () => totale(leggiMese())

/** Segna un risultato e dice che cosa è cambiato, da scrivere all'arrivo. Va chiamata prima di aggiungere la vittoria. */
export function segnaPunti(id: string, posto: number, livello: Livello, auto: Forma): string {
  const tutti = leggi(), n = LIVELLI.indexOf(livello) + 1, vale = puntiPer(id, posto, n), prima = tutti[id], era = prima ? puntiPer(id, prima.posto, prima.livello) : 0
  if (!ID.has(id) || !vale) return ''
  if (vale > era) tutti[id] = { posto, livello: n, auto }
  salva(tutti)
  const mese = leggiMese(), m = mese[id]
  if (!m || vale > puntiPer(id, m.posto, m.livello)) { mese[id] = { posto, livello: n, auto }; salvaMese(mese) }
  const cosa = id.startsWith('coppa-') ? 'questa coppa' : 'questa gara', somma = `Nel campionato hai ${totale(tutti)} punti`
  if (vale > era) return `<b>+${vale - era} punti</b> (${posto}° in ${NOMI_LIVELLO[livello]}). ${somma}.`
  return `${somma}. Da ${cosa} ne hai già ${era}${n < 3 ? ', a un livello più alto ne vale di più' : ''}.`
}

let inCorso: Promise<unknown> | null = null
/** Manda quello che in rete non c'è ancora. Non disturba mai: se non riesce ci riprova la prossima volta. */
export async function mandaPunti(): Promise<void> {
  if (!conClassifica || !(inClassificaDaSolo() ?? !!iscritto()) || leggiNome().length < 2) return
  if (inCorso) { await inCorso; return }
  const tutti = leggi(), nuovi = Object.entries(tutti).filter(([, r]) => !r.su)
  const mese = meseDiLecco(), delMese = senzaMese ? [] : Object.entries(leggiMese()).filter(([, r]) => !r.su)
  if (!nuovi.length && !delMese.length) return
  const c = iscritto(), codice = c ?? nuovoCodice()
  if (!nuovi.length) { inCorso = mandaMese(codice, mese, delMese).finally(() => { inCorso = null }); await inCorso; return }
  inCorso = chiama('invia_risultati', { p_codice: codice, p_nome: leggiNome(), p_volto: codiceVolto(), p_risultati: nuovi.map(([gara, r]) => ({ gara, posto: r.posto, livello: r.livello, auto: r.auto })) })
    .then(() => {
      // mentre si mandava può essere arrivato un risultato migliore: quello resta da mandare
      const ora = leggi()
      for (const [id, r] of nuovi) if (ora[id]?.posto === r.posto && ora[id].livello === r.livello) ora[id].su = true
      salva(ora)
      // la copia del profilo per il recupero (recupero.ts), se il pilota è protetto
      void import('./recupero').then((m) => m.rinnovaCopia())
      if (delMese.length) return mandaMese(codice, mese, delMese)
    }).catch(() => { if (!c) memoria.togli('giro.codice') }).finally(() => { inCorso = null })
  await inCorso
}
/** il database non ha ancora il campionato del mese (supabase/mese.sql non lanciato): per questa visita non si riprova */
let senzaMese = false
/** I risultati del mese non ancora in rete. Non disturba mai: un errore resta zitto, e si riprova al prossimo arrivo. */
async function mandaMese(codice: string, mese: string, delMese: [string, Risultato][]) {
  try {
    await chiama('invia_mese', { p_codice: codice, p_nome: leggiNome(), p_volto: codiceVolto(), p_mese: mese, p_risultati: delMese.map(([gara, r]) => ({ gara, posto: r.posto, livello: r.livello, auto: r.auto })) })
    const ora = leggiMese()
    for (const [id, r] of delMese) if (ora[id]?.posto === r.posto && ora[id].livello === r.livello) ora[id].su = true
    if (meseDiLecco() === mese) salvaMese(ora, mese)
  } catch (e) { if (/could not find the function/i.test((e as Error).message)) senzaMese = true }
}

/** Tolti i dati dalla rete, tutto torna da mandare (se un giorno si rientra). */
export function puntiDaRimandare() {
  const t = leggi(); for (const r of Object.values(t)) r.su = false; salva(t)
  const m = leggiMese(); for (const r of Object.values(m)) r.su = false; salvaMese(m)
}

/** La riga nel pannello d'arrivo, sotto il risultato; intanto i punti partono. */
export function mostraPunti(el: HTMLElement, righe: string[]) {
  const buone = righe.filter(Boolean)
  if (!buone.length) return
  const dentro = conClassifica && (inClassificaDaSolo() ?? !!iscritto()) && leggiNome().length > 1
  const sotto = [...el.children].find((x) => x.matches('.nuovo, .vecchio'))
  ;(sotto ?? el.querySelector('.grande')!).insertAdjacentHTML('afterend', `<div class="punti-arrivo">${buone.map((r) => `<p>${r}</p>`).join('')}</div>`)
  if (conClassifica && !dentro) invitoClassifica(el.querySelector('.punti-arrivo') ?? el.querySelector('.grande')!, 'I punti di questa gara possono già contare: ti servono solo un nome e un volto.')
  void mandaPunti()
}

/** Fine gara senza pilota in classifica: un riquadro ben in vista, subito sotto il risultato, che apre il pilota con
 *  «Entra in classifica» già acceso; salvato, i punti (e i tempi) partono subito. */
export function invitoClassifica(dopo: Element, perche: string, azione?: () => void) {
  dopo.insertAdjacentHTML('afterend', `<div class="invito-classifica"><b>Entra nella classifica di tutti</b><small>${perche}</small><button>Entra in classifica</button></div>`)
  const box = dopo.nextElementSibling as HTMLElement, b = box.querySelector('button')!
  if (azione) { b.addEventListener('click', azione); return }
  b.addEventListener('click', () => apriGiocatore(document.getElementById('interfaccia') ?? document.body, { classifica: true, online: true, poi: (salvato) => {
    if (!salvato || !(inClassificaDaSolo() ?? !!iscritto())) return
    box.classList.add('fatto'); box.innerHTML = `<b>Sei in classifica ✓</b><small>Da ora ogni arrivo conta, con il tuo nome e il tuo volto.</small>`
    void mandaPunti()
  } }))
}
