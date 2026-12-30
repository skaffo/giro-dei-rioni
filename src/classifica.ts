// La classifica online (Supabase, schema in supabase/schema.sql). Dal gioco si chiamano solo otto funzioni con la chiave
// pubblica. Non parte niente finché chi gioca non lo sceglie: con «Entra in classifica» all'arrivo o creando il suo pilota
// (giocatore.ts); da lì in poi i tempi migliori vanno da soli, finché non lo spegne. Il codice che riconosce chi gioca è casuale e resta in questo browser. Senza rete o senza
// indirizzo il gioco va avanti uguale.

import { AUTO, type Forma } from './auto-dati'
import { tempoTesto } from './giorno'
import { codiceVolto, inClassificaDaSolo, scegliClassifica, voltoGiocatore } from './giocatore'
import { memoria } from './memoria'
import type { Condizione } from './meteo'
import { nomePulito, SCONVENIENTE } from './nomi'
import { leggiNome, NOME_MAX, pulisciNome, scriviNome } from './sfida'

const BASE = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/$/, ''), CHIAVE = import.meta.env.VITE_SUPABASE_KEY ?? ''
export const conClassifica = !!BASE && !!CHIAVE
const CODICE = 'giro.codice'
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

export interface RigaOnline { posizione: number; nome: string; tempo: number; auto: string; meteo: string; mio: boolean; /** il codice del volto (giocatore.ts) */ volto?: string }
export interface Corsa { gara: string; /** il numero della sfida del giorno, 0 per le gare */ giorno: number; tempo: number; auto: Forma; meteo: Condizione }

export async function chiama<T>(funzione: string, dati: object): Promise<T> {
  const r = await fetch(`${BASE}/rest/v1/rpc/${funzione}`, { method: 'POST', headers: { apikey: CHIAVE, 'content-type': 'application/json' }, body: JSON.stringify(dati), signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { message?: string } | null)?.message ?? `errore ${r.status}`)
  return r.json() as Promise<T>
}

export const iscritto = () => memoria.leggi(CODICE)
export function nuovoCodice() {
  const c = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('')
  memoria.scrivi(CODICE, c)
  return c
}

export const leggiClassifica = (gara: string, giorno = 0, quanti = 5) =>
  chiama<RigaOnline[]>('classifica', { p_gara: gara, p_giorno: giorno, p_quanti: quanti, p_codice: iscritto() })
type Esito = { posizione: number; piloti: number; migliore: number }[]
const manda = async (c: Corsa, codice: string, nome: string) => {
  const dati = { p_codice: codice, p_nome: nome, p_gara: c.gara, p_giorno: c.giorno, p_tempo: Math.round(c.tempo * 100) / 100, p_auto: c.auto, p_meteo: c.meteo.toLowerCase() }
  try { return await chiama<Esito>('invia_tempo', { ...dati, p_volto: codiceVolto() }) }
  // il database può avere ancora lo schema senza i volti: il tempo ci va lo stesso
  catch (e) { if (/could not find the function/i.test((e as Error).message)) return chiama<Esito>('invia_tempo', dati); throw e }
}

const OCCUPATO = 'nome occupato'
/** Tiene il nome per chi crea il pilota e sceglie la classifica: due piloti non possono chiamarsi uguale. False se è di un altro.
 *  Senza rete, o con un database ancora senza questa funzione, si va avanti: ci riprova il primo tempo mandato. */
export async function prenotaNome(nome: string, volto: string): Promise<boolean> {
  if (!conClassifica) return true
  const c = iscritto(), codice = c ?? nuovoCodice()
  try { await chiama('prenota_nome', { p_codice: codice, p_nome: nome, p_volto: volto }); return true }
  catch (e) { if (!c) memoria.togli(CODICE); return (e as Error).message !== OCCUPATO }
}

const SPIEGA: Record<string, string> = { [OCCUPATO]: 'C’è già un pilota con questo nome: scegline un altro e il tempo entra.', 'nome non valido': 'Il nome va da 2 a 16 caratteri.', 'nome sconveniente': SCONVENIENTE, 'troppi invii': 'Aspetta qualche secondo e riprova.', 'sfida scaduta': 'Questa sfida è finita: ce n’è già una nuova.', 'tempo non valido': 'Questo tempo non può entrare in classifica.' }

/** Il riquadro dentro il pannello d'arrivo, prima dei pulsanti. */
/** Dove si mette la corsa appena fatta fra tutti i tempi della gara (per il riquadro grande dell'arrivo). */
export interface Posto {
  posizione: number; piloti: number
  /** chi sta subito davanti, e chi è primo */
  davanti?: RigaOnline; primo?: RigaOnline
  /** il proprio migliore, se è meglio di questa corsa */
  migliore?: { posizione: number; tempo: number }
  /** oltre i primi 100: la posizione non si sa con precisione */
  oltre: boolean
  /** non ancora in classifica: «saresti» */
  provvisorio: boolean
}
const QUANTI = 100

function postoDa(l: RigaOnline[], tempo: number, piloti: number | null, provvisorio: boolean): Posto {
  const altri = l.filter((r) => !r.mio), mio = l.find((r) => r.mio)
  const prima = altri.filter((r) => Number(r.tempo) < tempo - 0.004)
  const oltre = altri.length >= QUANTI - (mio ? 1 : 0) && prima.length === altri.length
  const posizione = prima.length + 1
  const totale = Math.max(piloti ?? 0, altri.length + 1, posizione)
  const m = mio && Number(mio.tempo) < tempo - 0.004 ? { posizione: Number(mio.posizione), tempo: Number(mio.tempo) } : undefined
  return { posizione, piloti: totale, davanti: prima[prima.length - 1], primo: altri[0] && Number(altri[0].tempo) < tempo ? altri[0] : undefined, migliore: m, oltre, provvisorio }
}

export function mostraClassifica(pannello: HTMLElement, corsa: Corsa, suPosto?: (p: Posto | null) => void) {
  if (!conClassifica) { suPosto?.(null); return }
  let piloti: number | null = null, detto = false
  const el = document.createElement('section')
  el.className = 'online'
  pannello.querySelector('.bottoni')!.before(el)
  const righe = (tutte: RigaOnline[]) => { const l = tutte.filter((r, i) => i < 5 || r.mio); return l.length
    ? `<ol class="ordine">${l.map((r) => `<li class="${r.mio ? 'tu' : ''}" style="counter-set:pos ${Number(r.posizione)}">${voltoGiocatore(r.volto || (r.mio ? codiceVolto() : ''), r.nome)}<b>${esc(r.nome)}</b><em>${esc(AUTO[r.auto as Forma]?.nome ?? '')}</em><span>${tempoTesto(Number(r.tempo))}</span></li>`).join('')}</ol>`
    : '<p>Ancora nessun tempo: il primo può essere il tuo.</p>' }
  const disegna = (l: RigaOnline[] | null, nota = '', cambia = false) => {
    const dentro = !cambia && iscritto() && inClassificaDaSolo() !== false
    el.innerHTML = `<h3>Classifica online</h3>${l ? righe(l) : ''}${nota ? `<p class="online-nota" role="status">${nota}</p>` : ''}${dentro
      ? '<button class="online-esci">Togli tempi e punti dalla classifica</button>'
      : `<form><label>Il tuo nome<input type="text" minlength="2" maxlength="${NOME_MAX}" autocomplete="nickname" enterkeyhint="send" spellcheck="false" required></label><button>Entra in classifica</button></form><p class="online-cosa">Si vedranno nome, volto, tempo, auto e meteo. Dopo, i tempi migliori vanno da soli.</p>`}`
    const form = el.querySelector('form'), esci = el.querySelector<HTMLButtonElement>('.online-esci')
    if (form) {
      const input = form.querySelector('input')!
      input.value = leggiNome()
      // i tasti del gioco (R riparte, C cambia vista…) non devono scattare mentre si scrive
      for (const t of ['keydown', 'keyup'] as const) input.addEventListener(t, (e) => e.stopPropagation())
      form.addEventListener('submit', (e) => {
        e.preventDefault()
        const nome = pulisciNome(input.value)
        if (nome.length < 2) { input.focus(); return }
        if (!nomePulito(nome)) { disegna(l, SCONVENIENTE, true); el.querySelector<HTMLInputElement>('form input')?.focus(); return }
        scriviNome(nome)
        scegliClassifica(true)
        const c = iscritto()
        void entra(nome, c ?? nuovoCodice(), !c)
      })
    }
    esci?.addEventListener('click', async () => {
      // il secondo tocco conferma: cancella davvero
      if (!esci.dataset.sicuro) { esci.dataset.sicuro = 'sì'; esci.textContent = 'Toccalo ancora: cancella tutti i tuoi tempi e punti online'; return }
      esci.disabled = true
      try { await chiama('cancella_pilota', { p_codice: iscritto() }); memoria.togli(CODICE); scegliClassifica(false); void import('./punti').then((m) => m.puntiDaRimandare()); disegna(await leggiClassifica(corsa.gara, corsa.giorno), 'I tuoi tempi e punti online sono stati cancellati.') }
      catch { disegna(l, 'Non ha funzionato: controlla la rete e riprova.') }
    })
  }
  const entra = async (nome: string, codice: string, prima = false) => {
    el.setAttribute('aria-busy', 'true')
    let nota = '', cambia = false
    try {
      const [q] = await manda(corsa, codice, nome)
      piloti = Number(q.piloti)
      nota = `Sei <b>${Number(q.posizione)}°</b> su ${Number(q.piloti)}`
      if (Number(q.migliore) < corsa.tempo - 0.006) nota += `, col tuo migliore: ${tempoTesto(Number(q.migliore))}`
    } catch (e) {
      cambia = [OCCUPATO, 'nome sconveniente'].includes((e as Error).message)
      nota = SPIEGA[(e as Error).message] ?? 'Classifica non raggiungibile: il tempo resta salvato qui.'
      if (prima) memoria.togli(CODICE) // non è entrato: si può riprovare
    }
    await aggiorna(nota, cambia)
  }
  const aggiorna = async (nota = '', cambia = false) => {
    let l: RigaOnline[] | null = null
    try { l = await leggiClassifica(corsa.gara, corsa.giorno, QUANTI) } catch { nota ||= 'Classifica non raggiungibile.' }
    // a ogni giro (anche dopo essere entrati) il posto si ridisegna; senza rete, una volta sola e sparisce
    if (l || !detto) suPosto?.(l ? postoDa(l, corsa.tempo, piloti, !l.some((r) => r.mio)) : null)
    detto = true
    el.removeAttribute('aria-busy')
    if (el.isConnected) disegna(l, nota, cambia)
  }
  el.innerHTML = '<h3>Classifica online</h3><p>Un momento…</p>'
  const codice = iscritto(), nome = leggiNome(), solo = inClassificaDaSolo() ?? !!codice
  void (solo && nome.length > 1 ? entra(nome, codice ?? nuovoCodice(), !codice) : aggiorna())
}
