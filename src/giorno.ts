// «La sfida del giorno»: ogni giorno una prova uguale per tutti, da rigiocare e da condividere.
// Niente server: tappa, auto e meteo escono dalla data di Lecco (Europe/Rome) con un generatore di numeri seminato
// dal numero del giorno, quindi chiunque apra il gioco oggi, in qualunque parte del mondo, trova la stessa prova.
//
// Come si sceglie (tutto deterministico):
//   - la tappa: le gare in città in un ordine mescolato a cicli (ognuna una volta per ciclo), mai la
//     stessa due giorni di fila, nemmeno a cavallo fra due cicli;
//   - l'auto: lo stesso, a cicli lunghi quanto il parco; mai la stessa entro sette giorni;
//   - il meteo: estratto coi pesi del mese vero (neve solo da novembre a marzo, temporali soprattutto d'estate,
//     nebbia d'autunno e d'inverno). Il meteo vero di oggi (meteoVero) qui non si usa: sarebbe diverso per chi
//     gioca da un'altra parte o a un'altra ora;
//   - ogni tanto un «tratto»: solo la prima parte della tappa (circa un chilometro), fino al portale «Fine tratto»
//     (fineTratto, messo da scena.ts in un punto dritto e lontano dagli archi), una prova da 30–60 secondi.
//
// Regole: cronometro, auto imposta, livello «Normale» fisso. Tentativi illimitati, conta il migliore; il fantasma è
// il proprio migliore di oggi. I settori (cinque, tre nei tratti) si confrontano con il tempo del miglior pilota
// del computer, simulato con la fisica del gioco (rally.ts, Simulazione) sulla stessa strada, con la stessa auto e
// lo stesso meteo: verde sotto il riferimento, giallo entro il 3%, nero oltre. I piloti del riferimento vanno al
// loro passo pieno (quello del livello Esperto): al passo di «Normale» chi tiene solo il gas, con la frenata
// automatica, era già sotto il riferimento in sette settori su dieci (taratura su 24 giorni di prova).
//
// Memoria (localStorage): giro.giorno.storico (tempo, tentativi e settori di ogni giorno giocato),
// giro.giorno.fantasma (la corsa migliore di oggi), giro.giorno.rif (i tempi di riferimento di oggi).

import { AUTO, FORME, type Forma } from './auto-dati'
import { mostraClassifica } from './classifica'
import { condividi, indirizzoGioco, mostraEsito } from './condividi'
import type { Registrazione } from './fantasma'
import { memoria } from './memoria'
import type { Condizione } from './meteo'
import type { Pista } from './pista'
import programma from './tracciati.json'

/** Il giorno del «Giro #1». */
export const LANCIO = '2026-12-28'
/** Il frammento dell'indirizzo che porta dritti alla sfida del giorno. */
export const FRAMMENTO = '#giorno'
/** Valore speciale di `data-t` nella presentazione: «gioca la sfida del giorno». */
export const SCELTA_GIORNO = '@giorno'
/** I piloti del computer che fanno il tempo di riferimento: i più veloci e i più puliti (pilota.ts). */
export const PILOTI_RIFERIMENTO = ['la Rosi', 'Tino', 'la Marisa', 'la Pina']
/** Il passo dei piloti del riferimento: il loro pieno, come nel livello Esperto (assistenza.ts). */
export const PASSO_RIFERIMENTO = 'esperto' as const
/** Entro questa frazione sopra il riferimento il settore è giallo; oltre, nero. */
export const VICINO = 0.03
/** Giorni con il tratto invece della tappa intera, in media. */
const PARTE_TRATTI = 0.3

export interface ProvaGiorno {
  /** numero progressivo: 1 il giorno del lancio */
  n: number
  /** AAAA-MM-GG, a Lecco */
  data: string
  tappa: string
  nome: string
  colore: string
  auto: Forma
  meteo: Condizione
  /** solo la prima parte della tappa, fino al portale «Fine tratto» */
  tratto: boolean
  /** quanti settori colorati */
  settori: number
}

// ---------------------------------------------------------------- date
const fmtRoma = (() => {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }) } catch { return null }
})()

/** Data e ora di Lecco in quell'istante: [anno, mese, giorno, ore, minuti, secondi]. */
function orologioRoma(t: number): number[] {
  if (fmtRoma) {
    const p = Object.fromEntries(fmtRoma.formatToParts(new Date(t)).map((x) => [x.type, x.value]))
    return [+p.year, +p.month, +p.day, +p.hour % 24, +p.minute, +p.second]
  }
  // senza fusi orari nel browser: l'ora d'Italia d'inverno, al più un'ora di differenza d'estate
  const d = new Date(t + 3600e3)
  return [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()]
}

/** L'ora di Lecco in quell'istante: [ore, minuti, secondi] (per i campanili). */
export function oraDiLecco(t = Date.now()): [number, number, number] {
  if (finta === undefined) {
    finta = null
    const q = (import.meta as { env?: { DEV?: boolean } }).env?.DEV && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('ora') : null
    if (q && /^\d{1,2}:\d{2}(:\d{2})?$/.test(q)) { const [a, b, c = 0] = q.split(':').map(Number); finta = { da: t, sec: a * 3600 + b * 60 + c } }
  }
  if (finta) { const x = Math.floor(finta.sec + (t - finta.da) / 1000) % 86400; return [Math.floor(x / 3600), Math.floor(x / 60) % 60, x % 60] }
  const [, , , h, m, sec] = orologioRoma(t)
  return [h, m, sec]
}
/** Solo in sviluppo `?ora=HH:MM[:SS]`: l'orologio dei campanili parte da lì (per le prove). */
let finta: { da: number; sec: number } | null | undefined

const due = (n: number) => String(n).padStart(2, '0')
/** La data di Lecco (AAAA-MM-GG) in quell'istante. */
export function dataDiLecco(t = Date.now()): string {
  const [a, m, g] = orologioRoma(t)
  return `${a}-${due(m)}-${due(g)}`
}
const giornoAssoluto = (iso: string) => { const [a, m, g] = iso.split('-').map(Number); return Math.round(Date.UTC(a, m - 1, g) / 864e5) }
export const numeroDi = (iso: string) => giornoAssoluto(iso) - giornoAssoluto(LANCIO) + 1
export function dataDi(n: number): string {
  const d = new Date((giornoAssoluto(LANCIO) + n - 1) * 864e5)
  return `${d.getUTCFullYear()}-${due(d.getUTCMonth() + 1)}-${due(d.getUTCDate())}`
}

/** Oggi a Lecco. Solo in sviluppo `?oggi=AAAA-MM-GG` finge un altro giorno, per le prove. */
export function oggi(): string {
  if ((import.meta as { env?: { DEV?: boolean } }).env?.DEV && typeof location !== 'undefined') {
    const q = new URLSearchParams(location.search).get('oggi')
    if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) return q
  }
  return dataDiLecco()
}

/** Millisecondi alla prossima mezzanotte di Lecco (anche nei giorni del cambio dell'ora). */
export function msAllaProssima(t = Date.now()): number {
  const scarto = (u: number) => { const [a, m, g, h, mi, s] = orologioRoma(u); return Date.UTC(a, m - 1, g, h, mi, s) - Math.floor(u / 1000) * 1000 }
  const [a, m, g] = orologioRoma(t)
  const muro = Date.UTC(a, m - 1, g + 1)
  let u = muro - scarto(t)
  u = muro - scarto(u)
  return Math.max(0, u - t)
}

/** «5 h 12 min», «12 min», «meno di un minuto» */
export function tempoMancante(ms: number): string {
  const min = Math.ceil(ms / 60000), h = Math.floor(min / 60), m = min % 60
  if (ms <= 0) return 'adesso'
  if (min <= 1) return 'meno di un minuto'
  return h ? `${h} h ${m} min` : `${m} min`
}

// ---------------------------------------------------------------- numeri a caso, ma sempre gli stessi
function semeDi(...parti: (string | number)[]) {
  let h = 0x811c9dc5
  for (const c of parti.join('|')) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0 }
  return h >>> 0
}
/** mulberry32: piccolo, veloce e uguale in tutti i browser (solo interi a 32 bit). */
function generatore(seme: number) {
  let a = seme >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
function mescola<T>(v: readonly T[], caso: () => number): T[] {
  const r = [...v]
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(caso() * (i + 1)); [r[i], r[j]] = [r[j], r[i]] }
  return r
}
const divInt = (a: number, b: number) => Math.floor(a / b)
const resto = (a: number, b: number) => ((a % b) + b) % b

// ---------------------------------------------------------------- tappa e auto
/** L'ordine di partenza del mescolamento, fisso: non segue i numeri delle gare, che possono cambiare, o cambierebbero le sfide già uscite. */
const TAPPE = ['castello', 'centro', 'rancio', 'laorca', 'acquate', 'germanedo', 'belledo', 'pescarenico', 'maggianico', 'sangiovanni', 'chiuso', 'bonacina', 'santostefano', 'olate', 'malavedo', 'caleotto']
/** Le auto della sfida: tutte, tranne i mezzi di servizio (soccorso e pattuglia), che in una gara non correrebbero. */
export const AUTO_GIORNO: Forma[] = FORME.filter((f) => f !== 'pattuglia' && f !== 'sanmartino')
/** Come per le tappe: il primo ciclo è partito con 38 auto, quelle aggiunte dopo (sempre in coda a FORME) entrano dal secondo. */
const PRIME_AUTO = 38
const elencoAuto = (c: number) => (c > 0 ? AUTO_GIORNO : AUTO_GIORNO.slice(0, PRIME_AUTO))
/** Nessuna auto torna prima di tanti giorni. */
const SETTIMANA = 7

/** Il primo ciclo (12 giorni) è partito con dodici gare; quelle aggiunte dopo entrano dal ciclo seguente, così le
 *  sfide già uscite non cambiano. Se si aggiungono altre gare serve un altro scaglione. */
const PRIME = 12
const elencoTappe = (c: number) => (c > 0 ? TAPPE : TAPPE.slice(0, PRIME))
/** Ordine delle tappe nel ciclo `c`: mai la stessa dell'ultimo giorno del ciclo prima. */
function cicloTappe(c: number): string[] {
  const v = mescola(elencoTappe(c), generatore(semeDi('tappe', c)))
  const prima = mescola(elencoTappe(c - 1), generatore(semeDi('tappe', c - 1)))
  if (v[0] === prima[prima.length - 1]) [v[0], v[1]] = [v[1], v[0]]
  return v
}
const tappaDi = (n: number) => (n <= PRIME ? cicloTappe(0)[resto(n - 1, PRIME)] : cicloTappe(1 + divInt(n - 1 - PRIME, TAPPE.length))[resto(n - 1 - PRIME, TAPPE.length)])

/** Ordine delle auto nel ciclo `c`: i primi sei giorni non ripetono le ultime sei del ciclo prima. Gli scambi
 *  si fanno solo con la parte di mezzo, così la coda di ogni ciclo resta quella mescolata (e non serve risalire). */
function cicloAuto(c: number): Forma[] {
  const k = SETTIMANA - 1
  const v = mescola(elencoAuto(c), generatore(semeDi('auto', c)))
  const coda = new Set(mescola(elencoAuto(c - 1), generatore(semeDi('auto', c - 1))).slice(-k))
  let j = k
  for (let i = 0; i < k; i++) {
    if (!coda.has(v[i])) continue
    while (coda.has(v[j])) j++
    ;[v[i], v[j]] = [v[j], v[i]]
    j++
  }
  return v
}

// ---------------------------------------------------------------- meteo del mese
/** Pesi per mese (gennaio … dicembre). Lecco: inverni con nebbia e poche nevicate (in città qualche giorno l'anno), primavera e autunno piovosi,
 *  estate di sole con i temporali della sera. */
const PESI: [Condizione, number[]][] = [
  ['sole', [3, 3, 4, 4, 4, 5, 6, 5, 5, 3.5, 2.5, 3]],
  ['tramonto', [2, 2, 2, 2, 2.5, 3, 3, 3, 3, 2.5, 2, 2]],
  ['nebbia', [3, 2, 1, 0.4, 0, 0, 0, 0, 0.4, 2, 3, 3]],
  ['pioggia', [1, 1.5, 2.5, 3, 3, 1.5, 1, 1.2, 2, 3, 3.5, 1.5]],
  ['notte', [3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3]],
  ['nottePioggia', [0, 0, 0.2, 0.6, 1.5, 2.5, 3, 3, 1.5, 0.5, 0.2, 0]],
  ['neve', [1, 0.8, 0.25, 0, 0, 0, 0, 0, 0, 0, 0.2, 0.7]],
  ['notteNeve', [0.6, 0.5, 0.1, 0, 0, 0, 0, 0, 0, 0, 0.15, 0.45]],
]
function meteoDi(n: number, mese: number): Condizione {
  const caso = generatore(semeDi('meteo', n))
  caso()
  const pesi = PESI.map(([c, p]) => [c, p[mese - 1]] as const)
  let x = caso() * pesi.reduce((s, [, p]) => s + p, 0)
  for (const [c, p] of pesi) { if ((x -= p) < 0) return c }
  return 'sole'
}

// ---------------------------------------------------------------- la prova
const cache = new Map<number, ProvaGiorno>()
export function provaDelGiorno(n: number): ProvaGiorno {
  const giàFatta = cache.get(n)
  if (giàFatta) return giàFatta
  const data = dataDi(n), mese = Number(data.slice(5, 7))
  const tappa = tappaDi(n)
  const auto = n <= PRIME_AUTO ? cicloAuto(0)[resto(n - 1, PRIME_AUTO)] : cicloAuto(1 + divInt(n - 1 - PRIME_AUTO, AUTO_GIORNO.length))[resto(n - 1 - PRIME_AUTO, AUTO_GIORNO.length)]
  const tratto = generatore(semeDi('tratto', n))() < PARTE_TRATTI
  const t = programma.find((x) => x.id === tappa)!
  const p: ProvaGiorno = { n, data, tappa, nome: t.nome, colore: t.colore, auto, meteo: meteoDi(n, mese), tratto, settori: tratto ? 3 : 5 }
  cache.set(n, p)
  return p
}
export const provaDiOggi = () => provaDelGiorno(numeroDi(oggi()))

/** Dove finisce il tratto: verso il chilometro (al più il 62% della tappa, così nelle tappe corte resta una parte
 *  vera), in un punto dritto e lontano dagli archi dei luoghi, come la fine della qualifica (Pista.fineQualifica). */
export function fineTratto(pista: Pista): number {
  const meta = Math.min(1050, pista.traguardo * 0.62), archi = pista.dati.porte.map((o) => pista.sPorta(o))
  let s = meta, costo = Infinity
  for (let q = meta - 150; q <= Math.min(meta + 150, pista.traguardo - 220); q += 10) {
    let c = Math.abs(q - meta) * 0.001 + (archi.some((a) => Math.abs(a - q) < 45) ? 10 : 0)
    for (let d = -30; d <= 20; d += 5) c += pista.curvatura(q + d)
    if (c < costo) { costo = c; s = q }
  }
  return s
}

/** Dove partono e finiscono i settori, in metri dalla partenza (11 m: la piazzola del cronometro). */
export function confiniDi(pista: Pista, p: ProvaGiorno): number[] {
  const da = 11, a = p.tratto ? fineTratto(pista) : pista.traguardo
  return Array.from({ length: p.settori }, (_, i) => da + ((a - da) * (i + 1)) / p.settori)
}

// ---------------------------------------------------------------- testi
const NOME_METEO: Record<string, string> = {
  sole: 'sole', tramonto: 'tramonto', nebbia: 'nebbia', pioggia: 'pioggia', notte: 'notte',
  nottePioggia: 'temporale di notte', neve: 'neve', notteNeve: 'neve di notte',
}
export const meteoTesto = (c: Condizione) => NOME_METEO[c] ?? String(c)
const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const dove = (p: ProvaGiorno) => `${p.nome}${p.tratto ? ' (tratto)' : ''}`
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** 1:38,24 */
export function tempoTesto(t: number) {
  const c = Math.round(t * 100), m = Math.floor(c / 6000), s = (c - m * 6000) / 100
  return `${m}:${s.toFixed(2).padStart(5, '0')}`.replace('.', ',')
}
const tentativi = (k: number) => `${k} ${k === 1 ? 'tentativo' : 'tentativi'}`
const giorni = (k: number) => `${k} ${k === 1 ? 'giorno' : 'giorni'}`
const virgola = (n: number) => n.toFixed(1).replace('.', ',')

// ---------------------------------------------------------------- settori
export type Colore = 'verde' | 'giallo' | 'nero'
export function coloreSettore(mio: number, rif: number): Colore {
  if (!Number.isFinite(mio)) return 'nero'
  return mio <= rif + 0.005 ? 'verde' : mio <= rif * (1 + VICINO) ? 'giallo' : 'nero'
}
const EMOJI: Record<Colore, string> = { verde: '🟩', giallo: '🟨', nero: '⬛' }
/** Il simbolo dentro il quadretto: i colori non bastano a chi non li distingue. */
const SIMBOLO: Record<Colore, string> = { verde: '✓', giallo: '≈', nero: '✕' }
const SPIEGA: Record<Colore, string> = { verde: 'sotto il riferimento', giallo: 'vicino al riferimento', nero: 'lontano dal riferimento' }

/** Dai passaggi (tempo ai confini, l'ultimo è l'arrivo) alla durata di ogni settore, al centesimo. */
export const durate = (passaggi: number[]) => passaggi.map((t, i) => Math.round((t - (i ? passaggi[i - 1] : 0)) * 100) / 100)

// ---------------------------------------------------------------- memoria
export interface Voce {
  /** tempo migliore (bonus delle porte compreso) */
  t: number
  /** corse finite oggi */
  k: number
  /** durata dei settori della corsa migliore, senza bonus */
  s: number[]
}
const K_STORICO = 'giro.giorno.storico', K_FANTASMA = 'giro.giorno.fantasma', K_RIF = 'giro.giorno.rif'
const leggiJSON = <T,>(k: string, vuoto: T): T => { try { return JSON.parse(memoria.leggi(k) || 'null') ?? vuoto } catch { return vuoto } }

export function leggiStorico(): Record<string, Voce> {
  const s = leggiJSON<Record<string, Voce>>(K_STORICO, {})
  return s && typeof s === 'object' ? s : {}
}
export const voceDi = (n: number): Voce | null => leggiStorico()[n] ?? null

/** Giorni consecutivi giocati fino a oggi (se oggi non si è ancora giocato, la serie di ieri è ancora viva). */
export function serieDi(n: number, storico = leggiStorico()): number {
  let k = 0, d = storico[n] ? n : n - 1
  while (storico[d]) { k++; d-- }
  return k
}
/** La serie più lunga di sempre. */
export function serieMigliore(storico = leggiStorico()): number {
  let migliore = 0
  for (const n of Object.keys(storico).map(Number)) if (!storico[n - 1]) { let k = 0; while (storico[n + k]) k++; migliore = Math.max(migliore, k) }
  return migliore
}

/** Una corsa finita: si conta il tentativo e si tiene la migliore (col suo fantasma). */
export function registraTentativo(n: number, tempo: number, settori: number[], corsa: Registrazione) {
  const storico = leggiStorico(), prima = storico[n]
  const migliore = !prima || tempo < prima.t
  const voce: Voce = migliore ? { t: Math.round(tempo * 1000) / 1000, k: (prima?.k ?? 0) + 1, s: settori } : { ...prima, k: prima.k + 1 }
  storico[n] = voce
  memoria.scrivi(K_STORICO, JSON.stringify(storico))
  if (migliore) memoria.scrivi(K_FANTASMA, JSON.stringify({ n, r: corsa }))
  return { voce, migliore, prima: prima?.t, serie: serieDi(n, storico) }
}

/** Il fantasma della sfida: la propria corsa migliore di oggi (quella di ieri non vale più). */
export function fantasmaDi(n: number): Registrazione | null {
  const f = leggiJSON<{ n: number; r: Registrazione } | null>(K_FANTASMA, null)
  return f && f.n === n && Array.isArray(f.r?.dati) ? f.r : null
}

/** I tempi di riferimento dei settori di oggi, se già calcolati su questo telefono. */
export function riferimentoDi(n: number): number[] | null {
  const r = leggiJSON<{ n: number; s: number[] } | null>(K_RIF, null)
  return r && r.n === n && Array.isArray(r.s) && r.s.every(Number.isFinite) ? r.s : null
}
/** Dai passaggi dei piloti simulati (un elenco per pilota) al riferimento: i settori del più veloce, al decimo
 *  (così piccole differenze di calcolo fra un browser e l'altro non cambiano i colori). */
export function salvaRiferimento(n: number, passaggi: number[][]): number[] {
  const validi = passaggi.filter((p) => p.length && p[p.length - 1] < 1800)
  const migliore = (validi.length ? validi : passaggi).reduce((a, b) => (b[b.length - 1] < a[a.length - 1] ? b : a))
  const s = durate(migliore).map((x) => Math.round(x * 10) / 10)
  memoria.scrivi(K_RIF, JSON.stringify({ n, s }))
  return s
}

// ---------------------------------------------------------------- condivisione
export const linkGiorno = () => `${indirizzoGioco()}${FRAMMENTO}`
export function quadretti(settori: number[], rif: number[]): Colore[] {
  return rif.map((r, i) => coloreSettore(settori[i], r))
}
/** Il messaggio da mandare: corto, come quelli dei giochi delle parole. Il link lo aggiunge `condividi`. */
export function testoCondiviso(p: ProvaGiorno, voce: Voce, rif: number[] | null): string {
  const righe = [
    `Quel Ramo #${p.n} — ${dove(p)}, ${meteoTesto(p.meteo)}, ${AUTO[p.auto].nome}`,
    `⏱ ${tempoTesto(voce.t)} · ${tentativi(voce.k)}`,
  ]
  if (rif) righe.push(quadretti(voce.s, rif).map((c) => EMOJI[c]).join(''))
  return `${righe.join('\n')}\n`
}

// ---------------------------------------------------------------- interfaccia
interface Colori { rione: string; su: string }

function htmlQuadretti(settori: number[], rif: number[], conDistacco = true) {
  return `<ol class="giorno-settori" aria-label="Settori">${rif.map((r, i) => {
    const c = coloreSettore(settori[i], r), d = settori[i] - r
    const distacco = Number.isFinite(d) ? `${d <= 0 ? '−' : '+'}${Math.abs(d).toFixed(Math.abs(d) < 1 ? 2 : 1).replace('.', ',')}` : '—'
    return `<li class="q-${c}" aria-label="Settore ${i + 1}: ${SPIEGA[c]}${Number.isFinite(d) ? `, ${distacco.replace('−', 'meno ')} secondi` : ''}"><b aria-hidden="true">${SIMBOLO[c]}</b>${conDistacco ? `<small aria-hidden="true">${distacco}</small>` : ''}</li>`
  }).join('')}</ol>`
}

/** La fascia della presentazione: dove si corre oggi, con che tempo e con che auto, quanto manca alla prossima. */
export function fasciaLanding(su: (colore: string) => string): string {
  const p = provaDiOggi(), voce = voceDi(p.n), serie = serieDi(p.n), rif = riferimentoDi(p.n), a = AUTO[p.auto]
  const t = programma.find((x) => x.id === p.tappa)!
  const stato = voce
    ? `<p class="l-sfida-stato">Il tuo tempo: <b>${tempoTesto(voce.t)}</b>, ${tentativi(voce.k)}${serie > 1 ? `. Serie di ${giorni(serie)}` : ''}</p>${rif ? htmlQuadretti(voce.s, rif, false) : ''}`
    : `<p class="l-sfida-stato">Una prova sola, uguale per tutti. Si ritenta quanto si vuole e conta il tempo migliore.${serie ? ` Sei a ${giorni(serie)} di fila.` : ''}</p>`
  return `<section class="l-sfida" style="--c:${p.colore};--sc:${su(p.colore)}">
    <div class="l-sfida-testo"><h2>Sfida del giorno <span>#${p.n}</span></h2>
      <p class="l-sfida-dove"><b>${esc(dove(p))}</b>${esc(maiuscola(meteoTesto(p.meteo)))}, con ${esc(a.nome)}</p>${stato}
      <p class="l-sfida-primo" hidden></p>
      <div class="l-sfida-vai"><button data-t="${SCELTA_GIORNO}" aria-label="Gioca la sfida del giorno numero ${p.n}: ${esc(dove(p))}">${voce ? 'Riprova' : 'Gioca'}</button><p>La prossima tra <b data-manca>${tempoMancante(msAllaProssima())}</b></p></div></div>
    <div class="l-sfida-cosa"><svg class="l-sfida-via" viewBox="-6 -6 ${t.w + 12} ${t.h + 12}" role="img" aria-label="Il percorso di ${esc(dove(p))}"><path d="${t.d}"/><path class="corre" pathLength="1" d="${t.d}"/></svg>
      <img src="./auto/${p.auto}.webp" alt="${esc(a.nome)}" width="480" height="300" loading="lazy" decoding="async"></div>
  </section>`
}

/** Al posto dei modi e del meteo nel menu: che cosa si corre oggi e con quali regole. */
export function schedaMenu(p: ProvaGiorno, lunghezza: number): string {
  const voce = voceDi(p.n), a = AUTO[p.auto]
  return `<div class="giorno-scheda">
    <div class="giorno-capo"><b>Sfida del giorno</b><span>#${p.n}</span></div>
    <p>${p.tratto ? `Solo un tratto: ${Math.round(lunghezza / 10) * 10} m, fino al portale. ` : ''}Uguale per tutti oggi: cronometro, livello Normale, auto imposta. Conta il tuo tempo migliore.</p>
    <ul><li><small>Meteo</small><b>${esc(maiuscola(meteoTesto(p.meteo)))}</b></li><li><small>Auto</small><b>${esc(a.nome)}</b></li>
      <li><small>Oggi</small><b>${voce ? `${tempoTesto(voce.t)} · ${voce.k}×` : 'da fare'}</b></li></ul>
    <button class="giorno-esci">Esci dalla sfida</button>
  </div>`
}

export interface DatiArrivo {
  prova: ProvaGiorno
  tempo: number
  settori: number[]
  rif: number[]
  esito: ReturnType<typeof registraTentativo>
  bonus: number
}

/** Il pannello d'arrivo: tempo, settori colorati, tentativi e serie, «Condividi» e il conto alla rovescia. */
export function apriArrivo(ui: HTMLElement, c: Colori, d: DatiArrivo, az: { riprova(): void; menu(): void }) {
  const { prova: p, esito: e } = d
  const el = document.createElement('div')
  el.className = 'pannello arrivo giorno-arrivo'
  el.style.setProperty('--rione', c.rione); el.style.setProperty('--su', c.su)
  const sotto = e.migliore
    ? e.prima === undefined ? 'Primo tempo di oggi' : `Nuovo migliore di oggi (−${(e.prima - d.tempo).toFixed(2).replace('.', ',')} s)`
    : `Il tuo migliore oggi: ${tempoTesto(e.voce.t)}`
  const serieTop = serieMigliore()
  el.innerHTML = `<div class="soprattitolo">Sfida del giorno #${p.n} · ${esc(dove(p))} · ${esc(meteoTesto(p.meteo))}</div>
    <div class="grande">${tempoTesto(d.tempo)}</div>
    <div class="${e.migliore ? 'nuovo' : 'vecchio'}">${sotto}</div>
    ${htmlQuadretti(d.settori, d.rif)}
    <p class="giorno-legenda"><span class="q-verde"><b>✓</b> sotto il riferimento</span><span class="q-giallo"><b>≈</b> entro il ${Math.round(VICINO * 100)}%</span><span class="q-nero"><b>✕</b> lontano</span></p>
    <p class="giorno-conti"><b>${tentativi(e.voce.k)}</b> oggi · serie: <b>${giorni(e.serie)}</b>${serieTop > e.serie ? ` (record ${serieTop})` : ''}${d.bonus > 0 ? ` · porte pulite −${virgola(d.bonus)} s` : ''}</p>
    <p class="giorno-prossima" aria-live="off"></p>
    <p class="nota">Il riferimento è il miglior pilota del computer, al suo passo pieno, con la stessa auto e lo stesso meteo.</p>
    <div class="bottoni"><button class="riparti">Riprova (R)</button><button class="condividi">Condividi</button><button class="menu-b">Menu</button></div>`
  ui.appendChild(el)
  const prossima = el.querySelector<HTMLElement>('.giorno-prossima')!
  const conta = () => {
    if (!prossima.isConnected) return
    const ms = msAllaProssima()
    prossima.textContent = ms > 1000 ? `Prossima sfida tra ${tempoMancante(ms)}` : 'La nuova sfida è pronta: torna al menu'
    setTimeout(conta, Math.min(30000, ms % 60000 + 50))
  }
  conta()
  el.querySelector('.riparti')!.addEventListener('click', () => az.riprova())
  el.querySelector('.menu-b')!.addEventListener('click', () => az.menu())
  const cond = el.querySelector<HTMLButtonElement>('.condividi')!
  cond.addEventListener('click', async () => {
    const testo = testoCondiviso(p, e.voce, d.rif)
    el.dataset.testo = testo
    mostraEsito(cond, await condividi({ titolo: `Quel Ramo · sfida del giorno #${p.n}`, testo, url: linkGiorno() }))
  })
  mostraClassifica(el, { gara: p.tappa, giorno: p.n, tempo: d.tempo, auto: p.auto, meteo: p.meteo })
  el.querySelector<HTMLButtonElement>('.riparti')!.focus()
  return el
}
