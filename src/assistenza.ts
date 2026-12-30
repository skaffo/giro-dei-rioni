// Guida assistita e livelli di difficoltà.
// «Normale» (predefinito): si sterza e si frena da sé; resta solo il controllo di stabilità, che evita i testacoda.
// «Facile»: vicino alle transenne lo sterzo dà una mano, prima delle curve strette l'auto frena da sola, gli avversari
// vanno più piano. «Esperto»: anche la stabilità è ridotta e le transenne fanno male.
// In nessun livello l'auto fa le curve da sola: a mani ferme si finisce contro le transenne.
// Tutto qui è senza numeri casuali: lo usano il gioco e le simulazioni (stesse regole, stessi risultati).

import { fondoStrada, type Auto, type Comandi } from './fisica'
import type { Pista } from './pista'

export type Livello = 'facile' | 'normale' | 'esperto'
export const LIVELLI: Livello[] = ['facile', 'normale', 'esperto']
export const NOMI_LIVELLO: Record<Livello, string> = { facile: 'Facile', normale: 'Normale', esperto: 'Esperto' }

export interface Aiuti {
  /** 0 … 1: quanto lo sterzo aiuta a non toccare le transenne (solo lì vicino) */
  strada: number
  /** 0 … 1: quanto le transenne accompagnano il muso verso la strada (Auto.guidaSponda) */
  sponda: number
  /** 0 … 1: frenata automatica prima delle curve (0 = mai) */
  frenata: number
  /** frazione dell'aderenza che la frenata automatica considera sicura in curva */
  margine: number
  /** transenne morbide (vedi Auto.morbido) */
  morbido: number
  /** controllo di stabilità (Caratteristiche.aiuto) */
  stabilità: number
  /** peso del giocatore negli urti tra auto */
  peso: number
  /** dopo quanti secondi senza andare avanti l'auto torna in strada da sola (0 = solo col pulsante) */
  ritorno: number
  /** passo degli avversari: le loro velocità in curva e il tetto della velocità */
  ritmo: number
}

export const AIUTI: Record<Livello, Aiuti> = {
  facile: { strada: 0.75, sponda: 0.1, frenata: 1, margine: 0.9, morbido: 0.45, stabilità: 1, peso: 2, ritorno: 2, ritmo: 0.74 },
  normale: { strada: 0, sponda: 0, frenata: 0, margine: 1, morbido: 0.35, stabilità: 1, peso: 1.3, ritorno: 2.5, ritmo: 0.8 },
  esperto: { strada: 0, sponda: 0, frenata: 0, margine: 1, morbido: 0.1, stabilità: 0.6, peso: 1, ritorno: 3.5, ritmo: 1.02 },
}

/** A cronometro i tempi vanno in classifica: l'auto è uguale per tutti (transenne, tenuta, ritorno in strada come in «Normale»).
 *  Del livello scelto restano gli aiuti alla guida, che evitano errori ma non fanno andare più forte. */
export const aiutiDi = (l: Livello, aTempo: boolean): Aiuti => aTempo
  ? { ...AIUTI[l], morbido: AIUTI.normale.morbido, stabilità: AIUTI.normale.stabilità, ritorno: AIUTI.normale.ritorno }
  : AIUTI[l]

const g = 9.81
const angolo = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }

/** Velocità a cui si possono fare le curve che arrivano (frenando con `frenata` m/s² fino a lì). */
export function velocitàSicura(pista: Pista, s: number, presa: number, frenata = 7.5, fino = 70) {
  const fondo = fondoStrada.aderenza
  let vMax = 45
  for (let d = 4; d < fino; d += 4) {
    const k = pista.curvatura(s + d)
    if (k < 1e-4) continue
    const vc = Math.sqrt((presa * g * fondo) / k)
    vMax = Math.min(vMax, Math.sqrt(vc * vc + 2 * frenata * fondo * Math.max(0, d - 3)))
  }
  return vMax
}

/** Comando di sterzo (-1 … 1) per puntare un punto della strada più avanti, a `dLat` metri dal centro. */
export function sterzoVerso(auto: Auto, pista: Pista, dLat: number, avanti = 4 + auto.velocità * 0.45) {
  const q = pista.a(auto.pos.s + avanti)
  const tx = q.x - q.tz * dLat, tz = q.z + q.tx * dLat
  const err = angolo(Math.atan2(tx - auto.x, tz - auto.z) - auto.θ)
  return Math.max(-1, Math.min(1, -err * 2.6 + auto.r * 0.25))
}

/** La guida assistita del giocatore: prende i comandi del dito (o della tastiera) e li aggiusta. */
export class Assistenza {
  /** di serie solo in «Facile»; dalle impostazioni si accende o si spegne in ogni livello */
  frenataAccesa = true
  /** gas che va da solo (inclinazione o «Gas automatico»): si alza da solo prima delle curve strette e, se serve, frena un po',
   *  così chi inclina non entra in curva a tutto gas. Chi frena col dito frena quando vuole lui, più tardi e più forte */
  gasAccorto = false
  /** vero mentre la frenata automatica sta frenando (per la spia sul cruscotto) */
  frena = false
  constructor(public aiuti: Aiuti) {}

  /** All'inizio della corsa e dopo un ritorno in strada. */
  azzera(_auto: Auto) { this.frena = false }

  /** Imposta l'auto del giocatore per il livello (transenne, stabilità, peso). */
  prepara(auto: Auto) {
    auto.morbido = this.aiuti.morbido
    auto.guidaSponda = this.aiuti.sponda
    auto.volante = true
    auto.peso = this.aiuti.peso
    this.azzera(auto)
  }

  guida(cmd: Comandi, auto: Auto, pista: Pista, dt: number, altre: readonly Auto[] = []): Comandi {
    const A = this.aiuti
    const out = { ...cmd }
    const p = auto.pos, v = auto.velocità
    this.frena = false
    if (!p || auto.vx < 1.5) return out

    // aiuto allo sterzo solo vicino al bordo: la curva la fa chi guida,
    // l'assistenza interviene quando l'auto sta per toccare le transenne e la riporta verso il centro
    if (A.strada > 0 && !cmd.frenoAMano) {
      const libero = Math.max(0.3, p.larghezza / 2 - auto.c.mezzaLarghezza)
      const versoFuori = Math.sign(p.d) * (Math.sin(auto.θ) * -p.tz + Math.cos(auto.θ) * p.tx) // >0 se punta verso il bordo vicino
      const vicino = Math.max(0, Math.min(1, (Math.abs(p.d) - (libero - 1.4)) / 1.4))
      // aiuta chi sta sterzando; a mani ferme quasi niente, o l'auto farebbe le curve da sola
      const guida = 0.2 + 0.8 * Math.min(1, Math.abs(cmd.sterzo) * 3)
      const peso = A.strada * guida * vicino * (versoFuori > -0.05 ? 1 : 0.3)
      if (peso > 0) {
        const s = sterzoVerso(auto, pista, p.d * 0.5)
        out.sterzo = Math.max(-1, Math.min(1, cmd.sterzo * (1 - peso) + s * peso))
      }
    }

    // frenata automatica: si toglie il gas e, se serve, si frena prima delle curve strette
    if ((this.frenataAccesa || this.gasAccorto) && auto.vx > 3 && cmd.freno === 0) {
      const vMax = velocitàSicura(pista, p.s, 1.05 * A.margine, 7)
      if (v > vMax) out.gas = Math.min(out.gas, Math.max(0, 1 - (v - vMax) / 1.5))
      if (v > vMax + 1) {
        out.freno = Math.min(1, (v - vMax - 1) / 3) * (A.frenata || 0.8)
        this.frena = out.freno > 0.15
      }
    }
    return out
  }
}

/** Ritorno in pista: se l'auto non va avanti (ferma, incastrata o al contrario) per un po', si rimette in strada. */
export class Ritorno {
  private tempo = 0
  private sRif = -1
  private ultimo = -99
  constructor(public dopo: number) {}

  /** Da chiamare a ogni passo: vero quando è ora di rimettere l'auto in strada. */
  controlla(auto: Auto, dt: number, provando = true): boolean {
    if (this.dopo <= 0 || !auto.pos) return false
    const p = auto.pos
    const storta = Math.abs(angolo(auto.θ - Math.atan2(p.tx, p.tz))) > 1.9
    // chi sta fermo apposta (niente gas né freno) non va rimesso in strada
    if (!provando && !storta) { this.sRif = p.s; this.tempo = 0; return false }
    // conta il cammino lungo la strada, non la velocità: contro un muro le ruote girano ma non si va avanti
    if (this.sRif < 0 || (p.s > this.sRif + 4 && !storta)) { this.sRif = p.s; this.tempo = 0; return false }
    this.tempo += dt
    if (this.tempo > this.dopo) { this.tempo = 0; this.sRif = -1; return true }
    return false
  }

  azzera() { this.tempo = 0; this.sRif = -1; this.ultimo = -99 }

  /** L'auto torna sulla strada nel punto più vicino, diritta, verso il centro e con un filo di velocità.
   *  Se si era già tornati lì vicino (un tornante impossibile, un incastro) la si mette qualche metro più avanti. */
  rimetti(auto: Auto, pista: Pista) {
    const p = auto.pos
    let s = p.s + 1
    if (Math.abs(s - this.ultimo) < 12) s = Math.max(s, this.ultimo) + 10
    s = Math.max(6, Math.min(pista.traguardo - 14, s))
    this.ultimo = s
    const w = pista.a(s).w
    const d = Math.max(-w * 0.2, Math.min(w * 0.2, p.d * 0.4))
    auto.metti(pista, s, d)
    auto.vx = 4
    this.tempo = 0; this.sRif = -1
  }
}
