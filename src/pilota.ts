// I piloti del computer: guardano la strada davanti, frenano prima delle curve,
// cambiano corsia per sorpassare e, se restano incastrati, fanno retromarcia.
// Ognuno ha il suo carattere (coraggio in curva, precisione, corsia preferita).

import { fondoStrada, type Auto, type Comandi } from './fisica'
import type { Pista } from './pista'
import type { Forma } from './auto'

export interface Carattere {
  nome: string
  colore: string
  coraggio: number // quanto spinge in curva (0,85 … 1,05)
  precisione: number // quanto segue bene la traiettoria (0 … 1)
  corsia: number // scostamento preferito dal centro, in frazioni di mezza larghezza (-0,5 … 0,5)
  forma: Forma
}

export const PILOTI: Carattere[] = [
  { nome: 'Tino', colore: '#6fa6c9', coraggio: 0.98, precisione: 0.9, corsia: -0.25, forma: 'scatoletta' },
  { nome: 'la Pina', colore: '#e3b23c', coraggio: 0.93, precisione: 0.95, corsia: 0.2, forma: 'giardinetta' },
  { nome: 'Bepi', colore: '#3f6b4f', coraggio: 1.03, precisione: 0.75, corsia: 0, forma: 'fuoristrada' },
]

const g = 9.81

export class Pilota {
  private corsia: number
  private fermoDa = 0
  private retro = 0
  private ondeggio: number
  /** spinta in più o in meno per tenere la gara combattuta (la decide la gara) */
  elastico = 1

  constructor(readonly c: Carattere, readonly auto: Auto, seme: number) {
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
      const k = curvatura(pista, p.s + d)
      if (k < 1e-4) continue
      const vc = Math.sqrt((1.05 * g * this.c.coraggio * fondo) / k)
      // spazio per frenare fino a lì
      const vArrivo = Math.sqrt(vc * vc + 2 * 7.5 * fondo * Math.max(0, d - 3))
      vMax = Math.min(vMax, vArrivo)
    }
    vMax *= this.elastico
    const gas = v < vMax - 0.5 ? 1 : v < vMax ? 0.4 : 0
    const freno = v > vMax + 1.5 ? Math.min(1, (v - vMax) / 4) : 0
    return { sterzo, gas, freno, frenoAMano: false }
  }
}

/** Curvatura della strada (1/raggio) alla distanza s, su una finestra di 8 m. */
function curvatura(p: Pista, s: number) {
  const a = p.a(s - 4), b = p.a(s + 4)
  const ang = Math.atan2(a.tx * b.tz - a.tz * b.tx, a.tx * b.tx + a.tz * b.tz)
  return Math.abs(ang) / 8
}
