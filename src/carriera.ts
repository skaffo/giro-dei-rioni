// La carriera: si comincia con quattro auto e le altre si vincono. Ogni auto ha il suo modo di aprirsi: una gara, una coppa,
// un pilota battuto tre volte quando ti punta (rivali.ts), o un certo numero di gare diverse vinte. Non si salva niente di nuovo:
// si guardano le vittorie già scritte, che valgono in carriera e in libera. In libera le auto sono tutte aperte.

import { AUTO, FORME, type Forma } from './auto-dati'
import { COPPE } from './coppa'
import { memoria } from './memoria'
import { RALLY } from './rally'
import { duelli, NOMI } from './rivali'
import programma from './tracciati.json'

export const DA_SUBITO: Forma[] = ['gerenzone', 'varrone', 'menico', 'caldone']
const PER_GARA: Record<string, Forma> = {
  castello: 'tonio', centro: 'ambrogio', rancio: 'resegone', laorca: 'moregallo', acquate: 'centina', germanedo: 'gertrude', belledo: 'bione', pescarenico: 'cristoforo',
  maggianico: 'attilio', sangiovanni: 'prassede', chiuso: 'ferrante', bonacina: 'azzecca', santostefano: 'coltignone', olate: 'abbondio', malavedo: 'pizzetti', caleotto: 'barro',
  'somasca-maggiana': 'lariana', 'ballabio-premana': 'bortolo', 'ballabio-resinelli': 'menaggino', manzoniana: 'bettina', 'lago-garlate': 'fiumelatte',
  'coppa-lago': 'tivano', 'coppa-ferro': 'ferrer', 'coppa-monti': 'erna', 'coppa-rioni': 'breva',
  'coppa-lario': 'duemani', 'coppa-valsassina': 'cornizzolo', 'coppa-brianza': 'gervaso', 'coppa-adda': 'azzone',
}
const PER_PILOTA: Record<string, Forma> = { Tino: 'adda', 'la Pina': 'cinquina', Bepi: 'magnodeno', 'il Gianni': 'medale', 'la Rosi': 'innominato', 'il Carletto': 'griso', Nando: 'rodrigo', 'la Marisa': 'egidio', Peppo: 'grigna', 'il Dino': 'tassi' }
const PER_QUANTE: [number, Forma][] = [[3, 'perpetua'], [5, 'orsa'], [7, 'troggia'], [10, 'nibbio'], [12, 'esino'], [15, 'sanmartino'], [16, 'pioverna'], [17, 'legnone'], [20, 'pattuglia'], [25, 'federigo']]
/** Quante volte va battuto un pilota perché lasci la sua auto. */
export const SFIDE = 3

const GARE = [...programma, ...RALLY].map((g) => ({ id: g.id, nome: g.nome, numero: g.numero }))
export const vintaGara = (id: string) => Number(memoria.leggi(`giro.vittorie.${id}`) || 0) > 0
export const gareVinte = () => GARE.filter((g) => vintaGara(g.id)).length

/** Chi arriva per la prima volta comincia in carriera; chi giocava già resta in libera, con tutte le auto, finché non cambia. */
if (memoria.leggi('giro.carriera') === null) memoria.scrivi('giro.carriera', ['giro.tappa', 'giro.forma', 'giro.guida'].some((k) => memoria.leggi(k) !== null) ? 'no' : 'si')
export const inCarriera = () => memoria.leggi('giro.carriera') === 'si'
export const scegliCarriera = (si: boolean) => memoria.scrivi('giro.carriera', si ? 'si' : 'no')

/** Come si apre un'auto e se è già aperta (conta anche fuori dalla carriera). */
export function comeSiApre(f: Forma): { aperta: boolean; come: string } {
  if (DA_SUBITO.includes(f)) return { aperta: true, come: '' }
  const premio = Object.keys(PER_GARA).find((k) => PER_GARA[k] === f)
  if (premio) {
    const g = GARE.find((x) => x.id === premio)
    return { aperta: vintaGara(premio), come: g ? `Vinci la gara ${g.numero}, ${g.nome}` : `Vinci: ${COPPE.find((c) => c.id === premio)!.nome}` }
  }
  const p = NOMI.find((n) => PER_PILOTA[n] === f)
  if (p) { const n = duelli(p)[0]; return { aperta: n >= SFIDE, come: `Batti ${p} quando ti punta: ${Math.min(n, SFIDE)} di ${SFIDE}` } }
  const [n] = PER_QUANTE.find(([, x]) => x === f)!, q = gareVinte()
  return { aperta: q >= n, come: `Vinci ${n} gare diverse: ${Math.min(q, n)} di ${n}` }
}
/** Le auto vinte finora, più quelle di partenza. */
export const vinteAuto = () => FORME.filter((f) => comeSiApre(f).aperta)
/** Quelle ancora da vincere, nell'ordine in cui si incontrano: le gare, le coppe, i piloti, i traguardi. */
export const daVincere = () => [...Object.values(PER_GARA), ...Object.values(PER_PILOTA), ...PER_QUANTE.map(([, f]) => f)].filter((f) => !comeSiApre(f).aperta)
/** Le auto che si possono scegliere adesso. */
export const autoAperte = (): readonly Forma[] => (inCarriera() ? vinteAuto() : FORME)
/** L'auto scelta l'ultima volta, se si può ancora usare. */
export function autoScelta(): Forma {
  const f = memoria.leggi('giro.forma') as Forma | null
  return f && autoAperte().includes(f) ? f : 'gerenzone'
}
/** L'auto in palio in una gara o in una coppa: solo in carriera e finché non la si vince. */
export const inPalio = (id: string) => (inCarriera() && PER_GARA[id] && !vintaGara(id) ? AUTO[PER_GARA[id]].nome : '')
/** Quanto manca all'auto di un pilota, dopo averlo battuto; vuoto se non serve dirlo. */
export function mancaPilota(nome: string) {
  const n = SFIDE - duelli(nome)[0]
  return inCarriera() && n > 0 && PER_PILOTA[nome] ? `Battendo ancora ${nome} ${n === 1 ? 'una volta' : `${n} volte`}, ${AUTO[PER_PILOTA[nome]].nome} è tua` : ''
}
