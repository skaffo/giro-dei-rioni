// I pezzi per l'auto che si vincono correndo, oltre ai disegni dei rioni (livree.ts): cerchi, fumo delle gomme, luci sotto
// l'auto e oggetti sul tetto. Sono solo da guardare, l'auto va uguale. Come per le auto (carriera.ts) non si salva che cosa si
// è vinto: si guardano vittorie, cartoline e piloti battuti già scritti. Si salva solo che cosa è montato adesso.

import { gareVinte, vintaGara } from './carriera'
import { COPPE } from './coppa'
import { memoria } from './memoria'
import { puntiInTutto } from './punti'
import { RALLY } from './rally'
import { vintiInTutto } from './rivali'

export type Famiglia = 'vernice' | 'cerchi' | 'fumo' | 'fiamme' | 'luci' | 'neon' | 'tetto' | 'clacson' | 'fari' | 'scie'
export interface Pezzo { id: string; famiglia: Famiglia; nome: string; /** il colore, o per il tetto quale oggetto */ valore: string; idea: string; vinto: boolean; /** che cosa manca */ come: string; /** quanto manca, da 0 a 1 */ quota: number }
/** Questo valore al posto di un colore vuol dire che li fa tutti, uno dopo l'altro. */
export const ARCOBALENO = 'arcobaleno'
/** Il colore di adesso, da dare a fumo, fiamme e luci. */
export const coloreOra = (v: string) => (v === ARCOBALENO ? `hsl(${Math.round((performance.now() / 9) % 360)}, 100%, 58%)` : v)
export type Montati = Partial<Record<Famiglia, Pezzo>>

const cartoline = () => { try { const a = JSON.parse(memoria.leggi('giro.album') || '[]'); return Array.isArray(a) ? new Set(a).size : 0 } catch { return 0 } }
const coppe = () => COPPE.filter((c) => vintaGara(c.id)).length
type Regola = [() => number, number, (n: number) => string]
const gare = (n: number): Regola => [gareVinte, n, (x) => (x === 1 ? 'Vinci una gara' : `Vinci ${x} gare diverse`)]
const conCoppe = (n: number): Regola => [coppe, n, (x) => (x === 1 ? 'Vinci una coppa' : `Vinci ${x} coppe`)]
const carte = (n: number): Regola => [cartoline, n, (x) => `Raccogli ${x} cartoline`]
const rivali = (n: number): Regola => [vintiInTutto, n, (x) => (x === 1 ? 'Batti chi ce l’ha con te' : `Batti ${x} volte chi ce l’ha con te`)]
const punti = (n: number): Regola => [puntiInTutto, n, (x) => `Fai ${x} punti nel campionato`]
const lunghe = (n: number): Regola => [() => RALLY.filter((r) => vintaGara(r.id)).length, n, (x) => (x === 1 ? 'Vinci una gara fuori dai rioni' : `Vinci ${x} gare fuori dai rioni`)]
/** quante tappe hanno un tempo a cronometro (fantasma.ts), e quante sfide del giorno sono state corse (giorno.ts) */
const conTempo = () => { let n = 0; try { for (let i = 0; i < localStorage.length; i++) if (localStorage.key(i)?.startsWith('giro.fantasma2.')) n++ } catch { /* niente memoria */ } return n }
const giorni = () => { try { const o = JSON.parse(memoria.leggi('giro.giorno.storico') || '{}'); return o && typeof o === 'object' ? Object.keys(o).length : 0 } catch { return 0 } }
const crono = (n: number): Regola => [conTempo, n, (x) => `Fai un tempo a cronometro in ${x} gare`]
const sfide = (n: number): Regola => [giorni, n, (x) => `Corri la sfida del giorno ${x} volte`]
const in_ = (id: string, nome: string): Regola => [() => (vintaGara(id) ? 1 : 0), 1, () => `Vinci ${nome}`]

const TUTTI: Record<Famiglia, [string, string, string, string, Regola][]> = {
  vernice: [
    ['opaca', 'Opaca', 'opaca', 'Niente riflessi', punti(40)], ['metallizzata', 'Metallizzata', 'metallizzata', 'Brilla al sole', punti(100)], ['cangiante', 'Cangiante', 'cangiante', 'Cambia colore girando', punti(200)],
    ['sfumata', 'Sfumata', 'sfumata', 'Scura verso la coda', punti(350)], ['cromata', 'Cromata', 'cromata', 'Uno specchio con le ruote', punti(600)],
  ],
  fiamme: [
    ['rosse', 'Rosse', '#ff5a10', 'Dallo scarico, a ogni cambiata', lunghe(1)], ['blu', 'Blu', '#2f8cff', 'Dallo scarico, a ogni cambiata', lunghe(2)], ['verdi', 'Verdi', '#3cff6a', 'Dallo scarico, a ogni cambiata', lunghe(4)], ['viola', 'Viola', '#b04cff', 'Dallo scarico, a ogni cambiata', lunghe(6)],
    ['rosa', 'Rosa', '#ff5ab8', 'Dallo scarico, a ogni cambiata', lunghe(3)], ['arcobaleno', 'Arcobaleno', ARCOBALENO, 'Ogni cambiata un colore', lunghe(8)], ['oro', 'Oro', '#ffc21a', 'Per chi ha corso tutto il territorio', lunghe(14)],
  ],
  neon: [
    ['azzurro', 'Azzurro', '#19c8ff', 'Linee accese sulla carrozzeria', gare(1)], ['verde', 'Verde', '#3dff2e', 'Linee accese sulla carrozzeria', gare(2)], ['fucsia', 'Fucsia', '#ff1fb4', 'Linee accese sulla carrozzeria', gare(4)],
    ['giallo', 'Giallo', '#f4ff1a', 'Linee accese sulla carrozzeria', gare(6)], ['arancio', 'Arancio', '#ff7414', 'Linee accese sulla carrozzeria', gare(9)], ['viola', 'Viola', '#9a4dff', 'Linee accese sulla carrozzeria', gare(12)],
    ['rosso', 'Rosso', '#ff2030', 'Linee accese sulla carrozzeria', gare(15)], ['bianco', 'Bianco', '#eaf4ff', 'Linee accese sulla carrozzeria', gare(18)], ['arcobaleno', 'Arcobaleno', ARCOBALENO, 'I colori corrono lungo l’auto', conCoppe(1)],
  ],
  cerchi: [
    ['bianchi', 'Bianchi', '#f4f4f0', 'Da rally di una volta', gare(1)], ['rossi', 'Rossi', '#e4101f', 'Si vedono da lontano', gare(3)], ['gialli', 'Gialli', '#ffc800', 'Come i cartelli dei cantieri', gare(5)],
    ['azzurri', 'Azzurri', '#00a8e8', 'Il lago quando tira la breva', gare(8)], ['verdi', 'Verdi', '#00a850', 'I prati di Morterone', gare(12)], ['arancio', 'Arancio', '#ff5a00', 'Il colore delle transenne', gare(16)],
    ['viola', 'Viola', '#7a22d8', 'Non passano inosservati', gare(20)], ['oro', 'Oro', '#d9a21b', 'Per chi vince le coppe', conCoppe(2)],
    ['neri', 'Neri', '#15171b', 'Eleganti e cattivi', gare(2)], ['rosa', 'Rosa', '#ff4f9a', 'Il tramonto sul Resegone', gare(4)], ['turchesi', 'Turchesi', '#00c8b4', 'L’acqua del Meria', gare(7)], ['lime', 'Lime', '#b4f000', 'Più fluo di così no', gare(10)],
    ['bronzo', 'Bronzo', '#a6682a', 'Come le campane di San Nicolò', gare(25)], ['argento', 'Argento', '#c9ced4', 'Il bidone del latte', conCoppe(5)],
    ['arcobaleno', 'Arcobaleno', ARCOBALENO, 'Cambiano colore da soli', conCoppe(3)],
  ],
  fumo: [
    ['azzurro', 'Azzurro', '#3fb4f0', 'Aria di lago', carte(5)], ['arancio', 'Arancio', '#ff7a1c', 'Il ferro nella fucina', carte(12)], ['verde', 'Verde', '#3ccf5a', 'Bosco in curva', carte(20)],
    ['rosa', 'Rosa', '#ff6fb0', 'Il Resegone al tramonto', carte(30)], ['rosso', 'Rosso', '#f0282d', 'Brace viva', carte(40)],
    ['giallo', 'Giallo', '#ffd21c', 'Polenta in curva', carte(16)], ['viola', 'Viola', '#9b5cff', 'Una magia', carte(25)], ['turchese', 'Turchese', '#1fd6c4', 'Acqua di torrente', carte(35)], ['bianco', 'Bianco', '#eef2f6', 'La nebbia sul lago', carte(60)], ['arcobaleno', 'Arcobaleno', ARCOBALENO, 'Tutti i colori in una sbandata', carte(48)],
  ],
  luci: [
    ['azzurra', 'Azzurra', '#18b4ff', 'Di notte colora la strada', rivali(1)], ['verde', 'Verde', '#25ff6a', 'Di notte colora la strada', rivali(3)], ['rossa', 'Rossa', '#ff2020', 'Di notte colora la strada', rivali(6)],
    ['viola', 'Viola', '#a13cff', 'Di notte colora la strada', rivali(10)], ['arancio', 'Arancio', '#ff7a10', 'Di notte colora la strada', rivali(15)], ['bianca', 'Bianca', '#dfeaff', 'Di notte colora la strada', rivali(20)],
    ['gialla', 'Gialla', '#ffe81a', 'Di notte colora la strada', rivali(2)], ['rosa', 'Rosa', '#ff3ea8', 'Di notte colora la strada', rivali(4)], ['turchese', 'Turchese', '#12e8d0', 'Di notte colora la strada', rivali(8)], ['arcobaleno', 'Arcobaleno', ARCOBALENO, 'Cambia colore mentre corri', rivali(12)],
  ],
  // il suono è in audio.ts (clacson): il tasto H, o il pulsante col trombone sul telefono
  clacson: [
    ['due-toni', 'Due toni', 'due-toni', 'Quello di tutte le auto, un po’ più deciso', gare(1)], ['acuto', 'Acuto', 'acuto', 'Due colpetti, da motorino', punti(60)],
    ['antico', 'Antico', 'antico', 'A tromba, delle auto di una volta', crono(3)], ['camion', 'Da camion', 'camion', 'La tromba ad aria, tre note', lunghe(3)],
    ['melodia', 'Melodia', 'melodia', 'Sei note, per festeggiare', conCoppe(1)],
  ],
  // colori che esistono davvero sui fari: il giallo dei rally, gli alogeni caldi, i LED freddi e quelli con il riflesso blu o viola
  fari: [
    ['gialli', 'Gialli', '#ffc93a', 'Come nei rally di una volta', gare(2)], ['caldi', 'Alogeni', '#ffd59a', 'Luce calda, da lampadina', sfide(2)],
    ['freddi', 'LED freddi', '#e2ecff', 'Bianco ghiaccio', punti(150)], ['azzurri', 'Azzurrati', '#a9c8ff', 'Con il riflesso blu', rivali(5)],
    ['viola', 'Viola', '#cdb3ff', 'Un riflesso viola sulla strada', lunghe(6)],
  ],
  // le righe di luce che lasciano i fanali dietro quando si va forte: si vedono soprattutto di sera e in galleria
  scie: [
    ['rosse', 'Rosse', '#ff2414', 'Le righe dei fanali di dietro', gare(3)], ['bianche', 'Bianche', '#eef3ff', 'Come una foto a lunga esposizione', punti(250)],
    ['azzurre', 'Azzurre', '#2aa8ff', 'Righe di luce dietro l’auto', rivali(8)], ['viola', 'Viola', '#a24cff', 'Righe di luce dietro l’auto', carte(20)],
    ['oro', 'Oro', '#ffc21a', 'Per chi vince le coppe', conCoppe(3)], ['arcobaleno', 'Arcobaleno', ARCOBALENO, 'Cambiano colore correndo', conCoppe(6)],
  ],
  tetto: [
    ['lucia', 'La Lucia', 'lucia', 'La barca coi tre cerchi', in_('pescarenico', 'a Pescarenico')], ['matitone', 'Il Matitone', 'matitone', 'Il campanile in miniatura', in_('centro', 'in centro')],
    ['incudine', 'L’incudine', 'incudine', 'Dalle officine del Gerenzone', in_('malavedo', 'a Malavedo')], ['sci', 'Gli sci', 'sci', 'Per i Piani Resinelli', in_('ballabio-resinelli', 'la Ballabio – Piani Resinelli')],
    ['polenta', 'Il paiolo', 'polenta', 'La polenta è pronta', in_('ballabio-morterone', 'la Ballabio – Morterone')], ['agone', 'L’agone', 'agone', 'Il pesce dei missoltini', in_('lago-garlate', 'il Giro del lago di Garlate')],
    ['forbici', 'Le forbici', 'forbici', 'Premana le fa per tutto il mondo', in_('ballabio-premana', 'la Ballabio – Premana')], ['libro', 'Il libro', 'libro', 'Quel ramo del lago di Como', in_('manzoniana', 'la Manzoniana')],
    ['salvagente', 'Il salvagente', 'salvagente', 'Per il lago di Annone', in_('lago-annone', 'il Giro del lago di Annone')], ['coppa', 'La coppa', 'coppa', 'Quella grande, dei Rioni', in_('coppa-rioni', 'il Gran Giro dei Rioni')],
    ['bici', 'La bici da corsa', 'bici', 'Sul portabici, verso il Ghisallo', sfide(5)], ['canoa', 'La canoa', 'canoa', 'Per un giro sul lago all’alba', crono(6)],
    ['campanaccio', 'Il campanaccio', 'campanaccio', 'Quello delle mucche negli alpeggi', in_('val-san-martino', 'la Val San Martino')], ['resegone', 'Il Resegone', 'resegone', 'Le sue punte in miniatura', punti(500)],
    ['ponte', 'Il ponte di ferro', 'ponte', 'Il San Michele, sopra l’Adda', in_('brivio-paderno', 'la Brivio – Paderno')], ['torre', 'La torre', 'torre', 'Il castello di Corenno Plinio', in_('dervio-colico', 'la Dervio – Colico')],
    ['gerla', 'La gerla', 'gerla', 'Le castagne della Valvarrone', in_('dervio-valvarrone', 'la Dervio – Valvarrone')], ['bidone', 'Il bidone del latte', 'bidone', 'Dagli alpeggi della Muggiasca', in_('bellano-vendrogno', 'la Bellano – Vendrogno')],
    ['uva', 'La cassetta d’uva', 'uva', 'Dalle vigne di Montevecchia', in_('cernusco-montevecchia', 'la Cernusco – Montevecchia')],
  ],
}
export const FAMIGLIE: [Famiglia, string, string][] = [['vernice', 'Vernice', 'Vernice'], ['cerchi', 'Cerchi', 'Cerchi'], ['fumo', 'Fumo', 'Fumo delle gomme'], ['fiamme', 'Fiamme', 'Fiamme dallo scarico'], ['luci', 'Luci', 'Luce sotto l’auto'], ['neon', 'Neon', 'Neon sulla carrozzeria'], ['tetto', 'Tetto', 'Sul tetto'], ['clacson', 'Clacson', 'Clacson'], ['fari', 'Fari', 'Colore dei fari'], ['scie', 'Scie', 'Scie luminose']]

export const pezziDi = (f: Famiglia): Pezzo[] => TUTTI[f].map(([id, nome, valore, idea, [quanti, n, dice]]) => {
  const q = quanti()
  return { id, famiglia: f, nome, valore, idea, vinto: q >= n, come: n > 1 ? `${dice(n)}: ${Math.min(q, n)} di ${n}` : dice(n), quota: Math.min(1, q / n) }
})
/** Il premio più vicino da vincere: quello a cui manca meno (a pari, il primo dell'elenco). */
export const prossimoPezzo = () => FAMIGLIE.flatMap(([f]) => pezziDi(f)).filter((p) => !p.vinto).sort((a, b) => b.quota - a.quota)[0] ?? null
export const pezziVinti = () => FAMIGLIE.flatMap(([f]) => pezziDi(f)).filter((p) => p.vinto)

const scelti = (): Record<string, unknown> => { try { const o = JSON.parse(memoria.leggi('giro.pezzi') || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {} } catch { return {} } }
/** Quello che c'è sull'auto adesso: solo pezzi che esistono e che sono stati vinti. */
export function montati(): Montati {
  const o = scelti(), m: Montati = {}
  for (const [f] of FAMIGLIE) { const p = pezziDi(f).find((x) => x.id === o[f] && x.vinto); if (p) m[f] = p }
  return m
}
/** Monta un pezzo; con l'id vuoto si toglie. */
export function montaPezzo(f: Famiglia, id: string) { const o = scelti(); if (id) o[f] = id; else delete o[f]; memoria.scrivi('giro.pezzi', JSON.stringify(o)) }

/** Il numero di gara lo sceglie chi gioca, da 1 a 99; di serie è il 7. */
export const numeroMio = () => { const n = Number(memoria.leggi('giro.numero')); return Number.isInteger(n) && n >= 1 && n <= 99 ? n : 7 }
export const scegliNumero = (n: number) => memoria.scrivi('giro.numero', String(n))
