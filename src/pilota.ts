// I piloti del computer: guardano la strada davanti, frenano prima delle curve,
// cambiano corsia per sorpassare e, se restano incastrati, fanno retromarcia.
// Ognuno ha il suo carattere (coraggio in curva, precisione, corsia preferita).

import { fondoStrada, type Auto, type Comandi } from './fisica'
import type { Pista } from './pista'
import type { Livello } from './assistenza'
import { FORME, type Forma } from './auto-dati'
import { pari } from './prestazioni'

export interface Carattere {
  nome: string
  colore: string
  coraggio: number // quanto spinge in curva (0,85 … 1,05)
  precisione: number // quanto segue bene la traiettoria (0 … 1)
  corsia: number // scostamento preferito dal centro, in frazioni di mezza larghezza (-0,5 … 0,5)
  /** le sue auto: ne porta una diversa a ogni tappa */
  garage: Forma[]
}

export const PILOTI: Carattere[] = [
  { nome: 'Tino', colore: '#00a8e8', coraggio: 0.98, precisione: 0.9, corsia: -0.25, garage: ['adda', 'bione', 'tivano', 'gerenzone', 'coltignone', 'varrone'] },
  { nome: 'la Pina', colore: '#ffc800', coraggio: 0.93, precisione: 0.95, corsia: 0.2, garage: ['menaggino', 'caldone', 'cinquina', 'medale', 'barro', 'tassi', 'lariana', 'gertrude'] },
  { nome: 'Bepi', colore: '#00a850', coraggio: 1.03, precisione: 0.75, corsia: 0, garage: ['resegone', 'grigna', 'magnodeno', 'moregallo', 'abbondio', 'bortolo'] },
  { nome: 'il Gianni', colore: '#7a22d8', coraggio: 0.99, precisione: 0.85, corsia: 0.1, garage: ['medale', 'erna', 'pizzetti', 'barro', 'orsa', 'griso'] },
  { nome: 'la Rosi', colore: '#ff5a00', coraggio: 1.0, precisione: 0.92, corsia: 0.05, garage: ['innominato', 'gerenzone', 'breva', 'nibbio', 'ferrer', 'fiumelatte'] },
  { nome: 'il Carletto', colore: '#e23a6e', coraggio: 0.95, precisione: 0.85, corsia: -0.1, garage: ['cristoforo', 'griso', 'bione', 'attilio'] },
  { nome: 'Nando', colore: '#9aa4ae', coraggio: 0.9, precisione: 0.9, corsia: 0.15, garage: ['rodrigo', 'varrone', 'coltignone', 'ferrante', 'troggia'] },
  { nome: 'la Marisa', colore: '#00b8a9', coraggio: 0.97, precisione: 0.95, corsia: -0.15, garage: ['gerenzone', 'tivano', 'menaggino', 'bettina', 'egidio', 'esino'] },
  { nome: 'Peppo', colore: '#1a3fe0', coraggio: 0.92, precisione: 0.8, corsia: 0.25, garage: ['tonio', 'magnodeno', 'grigna', 'menico', 'azzecca'] },
  { nome: 'il Dino', colore: '#8a5a2b', coraggio: 0.88, precisione: 0.88, corsia: 0, garage: ['tassi', 'centina', 'rodrigo', 'prassede', 'ambrogio'] },
  { nome: 'il Giuanin', colore: '#1d6b5a', coraggio: 0.94, precisione: 0.93, corsia: -0.2, garage: ['menaggino', 'breva', 'tivano', 'cristoforo', 'legnone'] },
  { nome: 'la Teresina', colore: '#ff8f7a', coraggio: 0.96, precisione: 0.86, corsia: 0.12, garage: ['tonio', 'menico', 'grigna', 'bettina'] },
  { nome: 'il Luisin', colore: '#8e1b3a', coraggio: 0.91, precisione: 0.94, corsia: 0.05, garage: ['abbondio', 'cristoforo', 'centina', 'prassede', 'perpetua'] },
  { nome: 'la Carmen', colore: '#8fb51c', coraggio: 1.01, precisione: 0.9, corsia: -0.05, garage: ['adda', 'orsa', 'innominato', 'nibbio'] },
  { nome: 'Ercole', colore: '#6fc3f0', coraggio: 1.02, precisione: 0.8, corsia: -0.12, garage: ['bione', 'erna', 'coltignone', 'ferrer', 'pioverna', 'gervaso'] },
  { nome: 'la Gigia', colore: '#b388eb', coraggio: 0.94, precisione: 0.96, corsia: 0.18, garage: ['lariana', 'bettina', 'gertrude', 'tivano', 'prassede', 'federigo'] },
  { nome: 'il Tarcisio', colore: '#d62828', coraggio: 1.0, precisione: 0.87, corsia: -0.08, garage: ['varrone', 'resegone', 'centina', 'ferrante', 'grigna', 'cornizzolo'] },
  { nome: 'la Nives', colore: '#264653', coraggio: 0.97, precisione: 0.91, corsia: 0.08, garage: ['fiumelatte', 'breva', 'menaggino', 'esino', 'orsa', 'duemani'] },
  { nome: 'la Wanda', colore: '#ff4fd8', coraggio: 1.04, precisione: 0.78, corsia: -0.18, garage: ['pioverna', 'magnodeno', 'moregallo', 'nibbio', 'ferrer', 'azzone'] },
  { nome: 'il Pierino', colore: '#c9a227', coraggio: 0.93, precisione: 0.92, corsia: 0.22, garage: ['adda', 'sanmartino', 'attilio', 'egidio', 'bione'] },
]

const g = 9.81

/** I sette di una gara, estratti a sorte fra tutti: lo stesso `seme` dà sempre gli stessi. `sempre` = chi non può mancare. */
export function estraiPiloti(seme: string, sempre = '', quanti = 7): string[] {
  let h = 0x811c9dc5
  for (const c of seme) { h ^= c.charCodeAt(0); h = Math.imul(h, 0x01000193) >>> 0 }
  const caso = () => { h = (h + 0x6d2b79f5) >>> 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const altri = PILOTI.map((p) => p.nome).filter((n) => n !== sempre)
  for (let i = altri.length - 1; i > 0; i--) { const k = Math.floor(caso() * (i + 1)); [altri[i], altri[k]] = [altri[k], altri[i]] }
  const presi = altri.slice(0, sempre ? quanti - 1 : quanti)
  if (sempre) presi.splice(Math.floor(caso() * quanti), 0, sempre)
  return presi
}

/** Che auto prende ognuno: una della classe di prestazione di quella del giocatore e di indice vicino (prestazioni.ts),
 *  prima fra le sue, poi fra le altre; mai due uguali. Così la gara è pari con qualunque auto. `giro` le fa ruotare da una gara all'altra. */
export function schiera(piloti: Carattere[], mia: Forma, giro: number): Forma[] {
  const prese = new Set<Forma>([mia]), vicine = pari(mia, 9), ruota = <T,>(L: readonly T[], di: number) => L.map((_, k) => L[(di + k) % L.length])
  return piloti.map((c, i) => {
    const sue = ruota(c.garage, giro), f = [...sue.filter((x) => vicine.includes(x)), ...ruota(vicine, giro * 3 + i * 2), ...pari(mia, FORME.length)].find((x) => !prese.has(x))!
    prese.add(f); return f
  })
}

export class Pilota {
  private corsia: number
  private fermoDa = 0
  private retro = 0
  private ondeggio: number
  /** spinta in più o in meno per tenere la gara combattuta (la decide la gara) */
  elastico = 1
  /** passo secondo il livello di difficoltà (assistenza.ts): in «Facile» vanno un po' più piano */
  ritmo = 1
  /** in «Facile» gli avversari lasciano passare il giocatore quando arriva da dietro */
  cedi: Auto | null = null
  private cedendo = false
  /** il giocatore, per chi ce l'ha con lui (rivali.ts): gli resta attaccato, cerca il varco per passarlo e gli chiude un po' la strada */
  punta: Auto | null = null

  /** metri davanti (o dietro) al giocatore a cui tende l'elastico: dieci auto non devono stare tutte in un mucchio */
  readonly scarto: number

  constructor(readonly c: Carattere, readonly auto: Auto, seme: number) {
    this.scarto = (c.coraggio - 0.95) * 700
    this.corsia = c.corsia
    this.ondeggio = seme * 1.7
  }

  guida(pista: Pista, altre: Auto[], dt: number): Comandi {
    const a = this.auto, p = a.pos
    const v = a.velocità

    // incastrato contro una transenna: un po' di retromarcia sterzando al contrario
    if (this.retro > 0) {
      this.retro -= dt
      return { sterzo: Math.sign(p.d) || 1, gas: 0, freno: 1, frenoAMano: false }
    }
    if (v < 1.2) this.fermoDa += dt; else this.fermoDa = 0
    if (this.fermoDa > 1.6) { this.fermoDa = 0; this.retro = 0.9 }

    // sorpasso: se c'è un'auto davanti vicina nella stessa corsia, cambia corsia
    let voluta = this.c.corsia + Math.sin(this.ondeggio + p.s * 0.01) * 0.12 * (1 - this.c.precisione)
    for (const b of altre) {
      if (b === a) continue
      const ds = b.pos.s - p.s
      if (ds > 0 && ds < 14) {
        const lato = (b.pos.d - p.d) / (p.larghezza / 2)
        if (Math.abs(lato) < 0.45) voluta = b.pos.d > 0 ? -0.45 : 0.45
      }
    }
    // il giocatore arriva da dietro (livello facile): ci si sposta dall'altra parte e si alza un po' il piede
    const io = this.cedi
    this.cedendo = false
    if (io && io !== a) {
      const ds = p.s - io.pos.s
      if (ds > 0 && ds < 16 && io.velocità > v - 1.5) {
        voluta = io.pos.d > 0 ? -0.6 : 0.6
        this.cedendo = ds < 10
      }
    }
    // il rivale: da dietro si affaccia dal lato libero, da davanti si mette verso la corsia di chi lo insegue (mai fino in fondo)
    if (this.punta && !this.cedi) {
      const io = this.punta, ds = io.pos.s - p.s, suo = io.pos.d / (p.larghezza / 2)
      if (ds > 0 && ds < 22) voluta = suo > 0 ? -0.5 : 0.5
      else if (ds < -5 && ds > -18) voluta = Math.max(-0.32, Math.min(0.32, suo))
    }
    // ruota a ruota: ognuno resta dalla sua parte, non si stringe chi è di fianco
    const mezza = Math.max(0.5, p.larghezza / 2 - 1.2)
    for (const b of altre) {
      if (b === a || Math.abs(b.pos.s - p.s) > 4.6) continue
      const spazio = a.c.mezzoFianco + b.c.mezzoFianco + 0.25, lato = p.d >= b.pos.d ? 1 : -1
      if ((voluta * mezza - b.pos.d) * lato < spazio) voluta = Math.max(-1, Math.min(1, (b.pos.d + lato * spazio) / mezza))
    }
    this.corsia += (voluta - this.corsia) * Math.min(1, dt * 1.5)

    // punto da inseguire, più lontano quando va forte
    const avanti = 5 + v * 0.45
    const q = pista.a(p.s + avanti)
    const off = this.corsia * (q.w / 2 - 1.2)
    const tx = q.x + -q.tz * off, tz = q.z + q.tx * off
    let err = Math.atan2(tx - a.x, tz - a.z) - a.θ
    while (err > Math.PI) err -= 2 * Math.PI
    while (err < -Math.PI) err += 2 * Math.PI
    // sterzo: errore di direzione più correzione della rotazione in corso
    const sterzo = Math.max(-1, Math.min(1, -err * 2.6 + a.r * 0.25))

    // velocità giusta per le curve che arrivano
    // sul bagnato e sulla neve curve più piano e frenate più lunghe (meteo.ts)
    const fondo = fondoStrada.aderenza
    let vMax = 40
    for (let d = 4; d < 70; d += 4) {
      const k = pista.curvatura(p.s + d)
      if (k < 1e-4) continue
      const vc = Math.sqrt((1.05 * g * this.c.coraggio * this.ritmo * fondo) / k)
      // spazio per frenare fino a lì
      const vArrivo = Math.sqrt(vc * vc + 2 * 7.5 * fondo * Math.max(0, d - 3))
      vMax = Math.min(vMax, vArrivo)
    }
    vMax = Math.min(vMax, 40 * this.ritmo) * this.elastico * (this.cedendo ? 0.9 : 1)
    // non tamponare: con un'auto appena davanti nella stessa striscia di strada ci si accoda
    for (const b of altre) {
      if (b === a) continue
      const ds = b.pos.s - p.s
      if (ds > 0 && ds < 5 + v * 0.35 && Math.abs(b.pos.d - p.d) < 1.7) vMax = Math.min(vMax, b.velocità + (ds - 4) * 0.6)
    }
    const gas = v < vMax - 0.5 ? 1 : v < vMax ? 0.4 : 0
    const freno = v > vMax + 1.5 ? Math.min(1, (v - vMax) / 4) : 0
    // appena preso un colpo si alza il piede e si riprende l'auto; se è proprio di traverso si frena
    if (a.sbandata > 0.25) {
      let storta = a.θ - Math.atan2(p.tx, p.tz); storta = Math.abs(Math.atan2(Math.sin(storta), Math.cos(storta)))
      return { sterzo, gas: storta > 0.35 ? 0 : Math.min(gas, 0.35), freno: Math.max(freno, storta > 0.6 ? 0.6 : 0), frenoAMano: false }
    }
    return { sterzo, gas, freno, frenoAMano: false }
  }
}

/**
 * Elastico: la gara resta combattuta. Chi è molto dietro al giocatore spinge un po' di più, chi è molto
 * avanti rallenta. In «Facile» è più dolce ma tiene gli avversari a portata di vista; in «Esperto» quasi non c'è.
 * `distacco` = metri del rivale davanti al giocatore (negativo se è dietro).
 */
export function elastico(distacco: number, livello: Livello, rivale = false) {
  // chi ti punta non si fa staccare: recupera prima degli altri e, davanti, ti aspetta un po'
  if (rivale && livello !== 'facile') {
    const e = livello === 'esperto'
    return distacco < -25 ? (e ? 1.05 : 1.09) : distacco > (e ? 70 : 18) ? Math.max(e ? 0.88 : 0.74, 1 - (distacco - (e ? 70 : 18)) * (e ? 0.002 : 0.005)) : 1.01
  }
  if (livello === 'facile') {
    if (distacco > 0) return Math.max(0.7, 1 - Math.max(0, distacco - 6) * 0.008)
    return distacco < -45 ? 1.05 : 1
  }
  if (livello === 'esperto') return distacco < -80 ? 1.04 : distacco > 120 ? 0.96 : 1
  return distacco < -60 ? 1.07 : distacco > 20 ? Math.max(0.84, 1 - (distacco - 20) * 0.002) : 1
}
