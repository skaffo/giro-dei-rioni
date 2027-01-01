// Le coppe: più gare di fila contro gli stessi sette piloti, con i punti e una classifica che si porta avanti. Auto fissa,
// un tempo diverso a ogni gara, e si parte in ordine rovesciato: chi è in testa deve rimontare. L'ultima gara vale doppio.
// Restano nel browser: si può smettere a metà e riprendere. Qui ci sono le regole e i pezzi di pagina; le corse le fa main.ts.

import { formaValida, type Forma } from './auto'
import { disegnoCoppa } from './coppe-disegni'
import { chiSono } from './giocatore'
import { memoria } from './memoria'
import { NOMI_METEO, type Condizione } from './meteo'
import { PILOTI } from './pilota'
import { RALLY } from './rally'
import programma from './tracciati.json'

export interface GaraCoppa { id: string; nome: string; numero: number; km: number; meteo: Condizione }
export interface Coppa { id: string; numero: number; nome: string; gare: GaraCoppa[] }

const GARE = [...programma.map((t) => ({ id: t.id, nome: t.nome, numero: t.numero, km: t.km })), ...RALLY.map((r) => ({ id: r.prove[0].id, nome: r.nome, numero: r.numero, km: r.km }))]
const fai = (id: string, numero: number, nome: string, gare: [string, Condizione][]): Coppa => ({ id, numero, nome, gare: gare.map(([g, meteo]) => ({ ...GARE.find((x) => x.id === g)!, meteo })) })
const CIELI: Condizione[] = ['sole', 'pioggia', 'tramonto', 'notte', 'nebbia']
// dentro ogni coppa si segue l'ordine delle gare: un giro della città, dal centro su per il Gerenzone e giù fino a Chiuso. Fra le coppe corte
// ogni rione c'è una volta sola; quella del Territorio è fuori città e dura di più
export const COPPE: Coppa[] = [
  fai('coppa-lago', 1, 'Coppa del Lago', [['centro', 'sole'], ['pescarenico', 'pioggia'], ['maggianico', 'tramonto'], ['chiuso', 'notte'], ['santostefano', 'nebbia']]),
  fai('coppa-ferro', 2, 'Coppa del Ferro', [['castello', 'sole'], ['malavedo', 'nebbia'], ['olate', 'pioggia'], ['caleotto', 'notte']]),
  fai('coppa-monti', 3, 'Coppa dei Monti', [['sangiovanni', 'sole'], ['rancio', 'pioggia'], ['laorca', 'tramonto'], ['ballabio-resinelli', 'nebbia']]),
  fai('coppa-resegone', 4, 'Coppa del Resegone', [['bonacina', 'sole'], ['acquate', 'pioggia'], ['germanedo', 'tramonto'], ['belledo', 'notte']]),
  fai('coppa-territorio', 5, 'Coppa del Territorio', [['lecco-valmadrera', 'sole'], ['malgrate-oliveto', 'tramonto'], ['val-san-martino', 'pioggia'], ['ballabio-morterone', 'nebbia']]),
  fai('coppa-lario', 7, 'Coppa del Lario', [['mandello-varenna', 'sole'], ['varenna-esino', 'tramonto'], ['dervio-colico', 'pioggia'], ['dervio-valvarrone', 'nebbia']]),
  fai('coppa-valsassina', 8, 'Coppa della Valsassina', [['barzio-culmine', 'sole'], ['bellano-vendrogno', 'pioggia'], ['ballabio-premana', 'tramonto']]),
  fai('coppa-brianza', 9, 'Coppa della Brianza', [['lago-annone', 'sole'], ['monte-barro', 'nebbia'], ['galbiate-campsirago', 'tramonto'], ['cernusco-montevecchia', 'pioggia']]),
  fai('coppa-adda', 10, 'Coppa dell’Adda', [['lago-garlate', 'sole'], ['somasca-maggiana', 'pioggia'], ['calolzio-erve', 'nebbia'], ['torre-valcava', 'tramonto'], ['brivio-paderno', 'notte']]),
  fai('coppa-ramo', 11, 'Coppa del Ramo', [['malgrate-oliveto', 'nebbia'], ['mandello-varenna', 'sole'], ['dervio-colico', 'pioggia'], ['ramo-lago', 'tramonto']]),
  fai('coppa-rioni', 6, 'Gran Giro dei Rioni', [...programma].sort((a, b) => a.numero - b.numero).map((t, i) => [t.id, CIELI[i % CIELI.length]] as [string, Condizione])),
]
/** L'oro delle livree che si vincono con le coppe. */
export const ORO = '#d9a21b'
/** Nei pulsanti della presentazione una coppa si sceglie con questo prefisso davanti all'id. */
export const SCELTA_COPPA = '@coppa:'

/** Punti dal primo all'ottavo; all'ultima gara valgono doppio, così fino in fondo non è deciso niente. */
export const PUNTI = [10, 8, 6, 5, 4, 3, 2, 1]
export const puntiDi = (c: Coppa, gara: number, posto: number) => (PUNTI[posto] ?? 0) * (gara === c.gare.length - 1 ? 2 : 1)

/** Una coppa iniziata. `arrivi`: per ogni gara fatta l'ordine d'arrivo, coi nomi dei piloti e 'io' per chi gioca. */
export interface CoppaInCorso { id: string; forma: Forma; colore: string; arrivi: string[][]; /** i sette estratti all'inizio, sempre quelli fino alla fine */ piloti?: string[] }
const CHIAVE = 'giro.coppa'
export const coppaDi = (id: string) => COPPE.find((c) => c.id === id)
export function leggiCoppa(id: string): CoppaInCorso | null {
  try {
    const r = JSON.parse(memoria.leggi(`${CHIAVE}.${id}`) || 'null'), c = coppaDi(id)
    const nomi = new Set(['io', ...PILOTI.map((p) => p.nome)])
    const buono = r && c && r.id === id && formaValida(r.forma) && typeof r.colore === 'string' && Array.isArray(r.arrivi) && r.arrivi.length < c.gare.length
      && r.arrivi.every((a: unknown) => Array.isArray(a) && a.includes('io') && a.every((n) => nomi.has(n)))
    // una coppa cominciata prima dei venti piloti: i suoi sono quelli già arrivati
    if (buono && !Array.isArray(r.piloti) && r.arrivi.length) r.piloti = PILOTI.map((p) => p.nome).filter((n) => r.arrivi[0].includes(n))
    return buono ? r : null
  } catch { return null }
}
export const salvaCoppa = (r: CoppaInCorso) => memoria.scrivi(`${CHIAVE}.${r.id}`, JSON.stringify(r))
export const chiudiCoppa = (id: string) => memoria.scrivi(`${CHIAVE}.${id}`, 'null')
export const vinteCoppa = (id: string) => Number(memoria.leggi(`giro.vittorie.${id}`) || 0)
/** La coppa da proporre: l'ultima aperta, o la prima. */
export const ultimaCoppa = () => coppaDi(memoria.leggi('giro.coppa') ?? '') ?? COPPE[0]

export interface RigaCoppa { chi: string; punti: number }
/** La classifica dopo le prime `quante` gare. A pari punti conta chi ha vinto di più, poi chi è andato meglio nell'ultima. */
export function classificaCoppa(r: CoppaInCorso, quante = r.arrivi.length): RigaCoppa[] {
  const c = coppaDi(r.id)!, fatti = r.arrivi.slice(0, quante), punti = new Map<string, number>(), prime = new Map<string, number>()
  fatti.forEach((a, g) => a.forEach((chi, i) => { punti.set(chi, (punti.get(chi) ?? 0) + puntiDi(c, g, i)); if (!i) prime.set(chi, (prime.get(chi) ?? 0) + 1) }))
  const ultima = fatti[fatti.length - 1] ?? []
  return [...punti].map(([chi, p]) => ({ chi, punti: p })).sort((a, b) => b.punti - a.punti || (prime.get(b.chi) ?? 0) - (prime.get(a.chi) ?? 0) || ultima.indexOf(a.chi) - ultima.indexOf(b.chi))
}
/** La griglia della prossima gara: la classifica al contrario. Alla prima gara si parte in fondo, come sempre. */
export const grigliaCoppa = (r: CoppaInCorso) => (r.arrivi.length ? classificaCoppa(r).map((x) => x.chi).reverse() : null)

/** Chi ti punta nella prossima gara: chi ti sta appena davanti in classifica, o il secondo se sei in testa. Alla prima gara nessuno, ancora. */
export function rivaleCoppa(r: CoppaInCorso) {
  const righe = classificaCoppa(r), i = righe.findIndex((x) => x.chi === 'io')
  return i < 0 ? null : righe[i ? i - 1 : 1].chi
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const maiuscola = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const punti = (n: number) => (n === 1 ? '1 punto' : `${n} punti`)

/** La coppa disegnata, del colore del testo. */
export const TROFEO = '<svg class="trofeo" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h12v2h4v3c0 3-2 5-4.700 5.200A6 6 0 0 1 13.500 14.900V18H17l1 4H6l1-4h3.500v-3.100A6 6 0 0 1 6.700 12.200C4 12 2 10 2 7V4h4zM4 6v1c0 1.600.8 2.700 2.100 3.100L6 8V6zm16 0h-2v2l-.1 2.100C19.200 9.700 20 8.600 20 7z"/></svg>'
/** «gara 2 di 4», per la prossima gara da correre. */
export const aChePunto = (r: CoppaInCorso) => { const c = coppaDi(r.id)!, n = r.arrivi.length + 1; return n === c.gare.length ? `ultima gara, punti doppi` : `gara ${n} di ${c.gare.length}` }
/** Il titolo del menu in una coppa: al posto della tappa, che diventa la gara da correre adesso. */
export function titoloCoppa(r: CoppaInCorso) {
  const c = coppaDi(r.id)!, n = r.arrivi.length
  return `<div class="coppa-titolo">${disegnoCoppa(c.id)}<h2>${esc(c.nome)}</h2><p>${maiuscola(aChePunto(r))}</p><div class="passi" aria-hidden="true">${c.gare.map((_, i) => `<i class="${i < n ? 'fatta' : i === n ? 'ora' : ''}"></i>`).join('')}</div></div>`
}

/** Com'è messa la coppa, in una frase. */
export function situazione(righe: RigaCoppa[], nome: (chi: string) => string) {
  const i = righe.findIndex((x) => x.chi === 'io'), altro = righe[i ? i - 1 : 1], d = Math.abs(altro.punti - righe[i].punti), chi = maiuscola(nome(altro.chi))
  if (!i) return d ? `Sei in testa. ${chi} insegue a ${punti(d)}` : `Sei in testa, ma ${nome(altro.chi)} ha gli stessi punti`
  return `Sei ${i + 1}° su ${righe.length}. ${chi} ${d ? `è avanti di ${punti(d)}` : 'ha gli stessi punti'}`
}

/** Una classifica: `prima` è quella di una gara fa, per dire chi sale e chi scende. */
export function tabellaCoppa(righe: RigaCoppa[], nome: (chi: string) => string, colore: (chi: string) => string, prima: RigaCoppa[] = []) {
  return `<ol class="ordine coppa-punti">${righe.map((x, i) => {
    const era = prima.findIndex((y) => y.chi === x.chi), su = era < 0 ? 0 : era - i
    return `<li class="${x.chi === 'io' ? 'tu' : ''}"><i style="background:${esc(colore(x.chi))}"></i>${esc(nome(x.chi))}${su ? `<em class="${su > 0 ? 'su' : 'giu'}" aria-label="${su > 0 ? 'sale' : 'scende'} di ${Math.abs(su)}">${su > 0 ? '▲' : '▼'}${Math.abs(su)}</em>` : ''}<span>${x.punti}</span></li>`
  }).join('')}</ol>`
}

/** La scheda nel menu, al posto di modo e meteo: quale coppa, le sue gare e a che punto si è. */
export function schedaCoppa(r: CoppaInCorso, colorePilota: (chi: string) => string, palio = '') {
  const c = coppaDi(r.id)!, n = r.arrivi.length, righe = classificaCoppa(r), nome = (x: string) => (x === 'io' ? chiSono() : x), lunga = c.gare.length > 5
  // nel Gran Giro si vedono solo le gare vicine a quella da correre
  const da = lunga ? Math.max(0, Math.min(c.gare.length - 4, n - 1)) : 0, gare = c.gare.slice(da, da + (lunga ? 4 : 5)), io = righe.findIndex((x) => x.chi === 'io'), punta = rivaleCoppa(r)
  const mostra = righe.filter((_, i) => (io > 3 ? i < 2 || i === io - 1 : i < 3) || i === io)
  return `<div class="coppa-scheda">
    <div class="coppa-scelta" role="radiogroup" aria-label="Quale coppa">${COPPE.map((x) => `<button data-coppa="${x.id}" role="radio" aria-checked="${x.id === c.id}">${esc(x.nome.replace(/^Coppa d(el|ei) /, '').replace(' dei Rioni', ''))}</button>`).join('')}</div>
    <ol class="prove">${gare.map((g, k) => { const i = da + k, fatta = r.arrivi[i], posto = fatta ? fatta.indexOf('io') : -1
      return `<li class="${i === n ? 'ora' : ''}"><b>${i + 1}</b><span>${esc(g.nome)}</span><i>${fatta ? `${posto + 1}°, +${puntiDi(c, i, posto)}` : `${NOMI_METEO[g.meteo]}${i === c.gare.length - 1 ? ', punti doppi' : ''}`}</i></li>` }).join('')}</ol>
    ${n ? `<ol class="ordine generale">${mostra.map((x) => `<li class="${x.chi === 'io' ? 'tu' : ''}" style="counter-set:pos ${righe.indexOf(x) + 1}"><i style="background:${esc(colorePilota(x.chi))}"></i>${esc(nome(x.chi))}${x.chi === punta ? '<em>ce l’ha con te</em>' : ''}<span>${x.punti}</span></li>`).join('')}</ol>`
      : `<p>Stessi sette avversari, stessa auto, punti a ogni arrivo. Chi è in testa parte in fondo.${vinteCoppa(c.id) ? ` Già vinta${vinteCoppa(c.id) > 1 ? ` ${vinteCoppa(c.id)} volte` : ''}.` : ` In palio il disegno d’oro per la tua auto${palio ? ` e l’auto ${esc(palio)}` : ''}.`}</p>`}
    <div class="coppa-fondo">${n ? `<button class="coppa-azzera">Ricomincia</button>` : ''}<button class="coppa-esci">Esci dalla coppa</button></div></div>`
}
