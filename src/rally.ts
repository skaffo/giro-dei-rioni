// Le gare extra (17–19): lunghe, su strade divise in settori, in gara o da soli a cronometro. Una gara può avere più prove
// (allora i tempi si sommano), ma oggi ognuna ne ha una.
// In gara gli avversari corrono davvero, anche nei settori che non si vedono (main.ts). A cronometro non sono in strada: i loro tempi escono dalla stessa fisica del gioco, con lo stesso meteo e lo stesso
// livello, simulati a pezzetti mentre si gioca. Il percorso è in rally.json (scripts/tracciati.mjs).

import type { Forma } from './auto'
import { AIUTI, type Livello } from './assistenza'
import { curveStrette } from './curve'
import { Auto, caratteristicheDi, PASSO } from './fisica'
import { memoria } from './memoria'
import type { Condizione, Sfumature } from './meteo'
import { Pilota, PILOTI, type Carattere } from './pilota'
import { INIZIO_SETTORE, type Pista } from './pista'
import elenco from './rally.json'

/** Una prova speciale. È lunga: la strada è in più file, i settori, e il cronometro è uno solo. */
export interface Prova { id: string; alt: string; quote: number[]; nome: string; sottotitolo: string; settori: { id: string; nome: string; metri: number }[]; km: number; salita: number; luoghi: string[]; d: string; m: string; w: number; h: number }
export interface Rally { id: string; numero: number; nome: string; colore: string; prove: Prova[]; km: number }
export const RALLY = elenco as Rally[]
/** Il rally e la prova di un id, che può essere della prova o di un suo settore. */
export function rallyDi(id: string) {
  for (const rally of RALLY) for (const prova of rally.prove) if (prova.id === id || prova.settori.some((s) => s.id === id)) return { rally, prova }
  return null
}

/** Porta l'auto dal settore `da` al seguente, nello stesso punto della strada vera e alla stessa velocità. */
export function passaSettore(auto: Auto, da: Pista, a: Pista) {
  const p = auto.pos, storto = auto.θ - Math.atan2(p.tx, p.tz), { vx, vy, r } = auto, oltre = Math.max(4 - INIZIO_SETTORE, p.s - da.traguardo)
  const s = INIZIO_SETTORE + oltre, mezza = a.a(s).w / 2 - 1
  auto.metti(a, s, Math.max(-mezza, Math.min(mezza, p.d)))
  auto.θ += storto; auto.vx = vx; auto.vy = vy; auto.r = r
}

// ---------------------------------------------------------------- equipaggi
/** Sette piloti del computer (col giocatore si è in otto), ognuno con la stessa auto per tutto il rally: i primi sette, o quelli estratti alla partenza. */
export interface Iscritto { c: Carattere; forma: Forma }
export const EQUIPAGGI: Iscritto[] = PILOTI.slice(0, 7).map((c) => ({ c, forma: c.garage[0] }))
/** Gli equipaggi senza doppioni: chi avrebbe la stessa auto del giocatore prende un'altra del suo garage. */
export function equipaggi(mia: Forma, nomi?: string[]): Iscritto[] {
  const usate = new Set<Forma>(), tutti = !nomi ? EQUIPAGGI : nomi.map((n) => PILOTI.find((p) => p.nome === n)!).filter(Boolean).map((c) => { const forma = c.garage.find((f) => !usate.has(f)) ?? c.garage[0]; usate.add(forma); return { c, forma } })
  const prese = new Set<Forma>([mia, ...tutti.map((e) => e.forma)])
  return tutti.map((e) => {
    if (e.forma !== mia) return e
    const forma = e.c.garage.find((f) => !prese.has(f)) ?? e.forma
    prese.add(forma)
    return { ...e, forma }
  })
}

/** I tempi di una prova: agli intertempi e all'arrivo, in secondi. */
export type Passaggi = number[]

/** Un pezzo di strada da correre: gli intertempi e, se finisce lì, l'arrivo (l'ultimo dei punti). */
export interface Tratto { pista: Pista; punti: number[] }
export const trattoDi = (pista: Pista): Tratto => ({ pista, punti: [...pista.dati.porte.map((p) => pista.sPorta(p)), ...(pista.ultimo ? [pista.traguardo] : [])] })

/** Corre la prova (o la qualifica) da solo con ogni equipaggio, un po' per volta: chiamare `avanza` a ogni fotogramma. */
export class Simulazione {
  readonly tempi: Passaggi[]
  private n = 0
  private corsa: { auto: Auto; pilota: Pilota; passi: number; k: number; fatti: number } | null = null
  constructor(private tratti: Tratto[], private livello: Livello, private partenza: number, readonly iscritti = EQUIPAGGI) { this.tempi = iscritti.map(() => []) }
  get finita() { return this.n >= this.iscritti.length }
  avanza(ms: number) {
    const fine = performance.now() + ms
    while (!this.finita && performance.now() < fine) for (let k = 0; k < 40 && !this.finita; k++) this.passo()
  }
  private passo() {
    const { c, forma } = this.iscritti[this.n]
    if (!this.corsa) {
      const auto = new Auto(caratteristicheDi(forma)), pilota = new Pilota(c, auto, this.n + 1)
      auto.metti(this.tratti[0].pista, this.partenza, 0)
      pilota.ritmo = AIUTI[this.livello].ritmo
      this.corsa = { auto, pilota, passi: 0, k: 0, fatti: 0 }
    }
    const co = this.corsa, { auto, pilota } = co, { pista, punti } = this.tratti[co.k], T = this.tempi[this.n]
    auto.passo(pilota.guida(pista, [], PASSO), pista)
    co.passi++
    while (co.fatti < punti.length && auto.pos.s >= punti[co.fatti]) { T.push(co.passi * PASSO); co.fatti++ }
    const ultimo = co.k === this.tratti.length - 1
    if (!ultimo && auto.pos.s >= pista.traguardo) { passaSettore(auto, pista, this.tratti[++co.k].pista); co.fatti = 0 }
    // un equipaggio fermo da qualche parte non deve bloccare la classifica: dopo mezz'ora è fuori tempo massimo
    const tutti = this.tratti.reduce((s, t) => s + t.punti.length, 0)
    if ((ultimo && co.fatti === punti.length) || co.passi > 108000) { while (T.length < tutti) T.push(1800); this.n++; this.corsa = null }
  }
}

// ---------------------------------------------------------------- il rally in corso (resta in memoria: si può smettere e riprendere)
/** `sfumature`: il tempo vero della partenza («Adesso a Lecco»), fisso per tutto il rally */
export interface InCorso { rally: string; forma: Forma; colore: string; meteo: Condizione; sfumature?: Sfumature; livello: Livello; /** i sette estratti alla partenza; manca nelle gare cominciate prima dei quindici piloti */ piloti?: string[]; miei: Passaggi[]; loro: Passaggi[][] }
const CHIAVE = 'giro.rally'
export function leggiInCorso(id: string): InCorso | null {
  try { const r = JSON.parse(memoria.leggi(`${CHIAVE}.${id}`) || 'null'); return r && Array.isArray(r.miei) && Array.isArray(r.loro) ? r : null } catch { return null }
}
export const salvaInCorso = (r: InCorso) => memoria.scrivi(`${CHIAVE}.${r.rally}`, JSON.stringify(r))
export const chiudiInCorso = (id: string) => memoria.scrivi(`${CHIAVE}.${id}`, 'null')

export interface Riga { nome: string; colore: string; forma: Forma; tempo: number; io: boolean }
const ordina = (r: Riga[]) => r.sort((a, b) => a.tempo - b.tempo)
const ultimo = (p: Passaggi) => p[p.length - 1]
/** Classifica di una sola prova (fatta). */
export const classificaProva = (r: InCorso, n: number): Riga[] => ordina([
  { nome: 'Tu', colore: r.colore, forma: r.forma, tempo: ultimo(r.miei[n]), io: true },
  ...equipaggi(r.forma, r.piloti).map((e, i) => ({ nome: e.c.nome, colore: e.c.colore, forma: e.forma, tempo: ultimo(r.loro[n][i]), io: false }))])
/** Classifica generale dopo le prove fatte. */
export function classificaGenerale(r: InCorso): Riga[] {
  const tot = new Map<string, Riga>()
  r.miei.forEach((_, n) => classificaProva(r, n).forEach((x) => { const y = tot.get(x.nome); if (y) y.tempo += x.tempo; else tot.set(x.nome, { ...x }) }))
  return ordina([...tot.values()])
}

// ---------------------------------------------------------------- note del navigatore
/** grado 1 (lentissima) … 6 (quasi dritta), 0 = tornante */
export interface Nota { s0: number; s1: number; verso: number; grado: number; lunga: boolean }
export function noteDi(pista: Pista): Nota[] {
  return curveStrette(pista, 110).map((c) => {
    let giro = 0
    for (let s = c.s0; s <= c.s1; s += 2) giro += pista.curvatura(s) * 2
    const r = c.raggio, grado = giro > 2.2 && r < 22 ? 0 : r < 13 ? 1 : r < 20 ? 2 : r < 32 ? 3 : r < 50 ? 4 : r < 75 ? 5 : 6
    return { s0: c.s0, s1: c.s1, verso: c.verso, grado, lunga: c.s1 - c.s0 > 45 && grado > 0, giro }
  }).filter((n) => n.giro > 0.14) // meno di 8 gradi: non si alza nemmeno il piede
}
/** La freccia della nota: più la curva è stretta più si piega. */
export function frecciaNota(n: Nota) {
  const a = [178, 118, 95, 74, 55, 38, 22][n.grado] * Math.PI / 180, x = 32, R = n.grado === 0 ? 11 : 16
  // un arco di raggio R che parte verso l'alto e gira di `a`, poi la punta
  const cx = x + R, ex = cx - R * Math.cos(a), ey = 34 - R * Math.sin(a), dx = Math.sin(a), dy = -Math.cos(a), L = n.grado === 0 ? 14 : 13
  const px = ex + dx * L, py = ey + dy * L, ala = (g: number) => { const c = Math.cos(g), s = Math.sin(g); return `${(px - (dx * c - dy * s) * 11).toFixed(1)} ${(py - (dx * s + dy * c) * 11).toFixed(1)}` }
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><g transform="${n.verso < 0 ? 'translate(64 0) scale(-1 1)' : ''}"><path d="M${x} 58V34A${R} ${R} 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}L${px.toFixed(1)} ${py.toFixed(1)}M${ala(0.62)}L${px.toFixed(1)} ${py.toFixed(1)}L${ala(-0.62)}"/></g></svg>`
}
export const testoNota = (n: Nota) => `${n.grado === 0 ? 'Tornante' : n.grado} ${n.verso > 0 ? 'destra' : 'sinistra'}${n.lunga ? ' lunga' : ''}`
