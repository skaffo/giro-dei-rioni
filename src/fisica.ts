// Fisica dell'auto: modello «a bicicletta» con gomme, trasferimento di carico e freno a mano.
// Passo fisso (60 Hz) e nessun numero casuale: la stessa sequenza di comandi dà sempre la stessa corsa,
// per questo il fantasma si può rigiocare identico.
//
// Convenzioni: x a est, z a sud, y in alto. L'auto guarda verso (sin θ, cos θ); la sinistra è (cos θ, -sin θ).
// Velocità locali: vx in avanti, vy verso sinistra; r = dθ/dt, positivo quando gira a sinistra.

import type { Pista, Posizione } from './pista'

export const PASSO = 1 / 60
const g = 9.81

export interface Comandi {
  sterzo: number // -1 sinistra … +1 destra
  gas: number // 0 … 1
  freno: number // 0 … 1
  frenoAMano: boolean
}

export const fermo: Comandi = { sterzo: 0, gas: 0, freno: 0, frenoAMano: false }

export interface Caratteristiche {
  massa: number
  a: number // baricentro → asse anteriore
  b: number // baricentro → asse posteriore
  hBaricentro: number
  inerzia: number
  rigidezzaAnt: number // N/rad
  rigidezzaPost: number
  aderenza: number // μ
  spintaMax: number // N
  potenza: number // W
  freno: number // N
  resistenzaAria: number
  sterzoMax: number // rad
  mezzaLarghezza: number
}

export const UTILITARIA: Caratteristiche = {
  massa: 760, a: 1.05, b: 0.95, hBaricentro: 0.5, inerzia: 820,
  rigidezzaAnt: 52000, rigidezzaPost: 58000, aderenza: 1.15,
  spintaMax: 4200, potenza: 52000, freno: 9500, resistenzaAria: 0.4,
  sterzoMax: 0.6, mezzaLarghezza: 0.8,
}

export interface Urto { forza: number; x: number; z: number; lato: number }

export class Auto {
  x = 0; z = 0; y = 0
  θ = 0
  vx = 0; vy = 0; r = 0
  ax = 0; ay = 0 // accelerazioni locali (per il rollio della scocca e il suono)
  sterzo = 0 // angolo reale delle ruote, segue il comando con un po' di ritardo
  slittamento = 0 // 0 … 1, per il suono delle gomme e i segni sull'asfalto
  giriRuote = 0
  pos!: Posizione
  urto: Urto | null = null

  constructor(readonly c: Caratteristiche = UTILITARIA) {}

  metti(pista: Pista, s: number, d = 0) {
    const p = pista.a(s)
    this.x = p.x + -p.tz * d; this.z = p.z + p.tx * d
    this.θ = Math.atan2(p.tx, p.tz)
    this.vx = this.vy = this.r = this.ax = this.ay = 0
    this.pos = pista.trova(this.x, this.z, p.i)
    this.y = this.pos.y
  }

  get velocità() { return Math.hypot(this.vx, this.vy) }

  /** Velocità nel mondo (x, z). */
  velMondo(): [number, number] {
    const s = Math.sin(this.θ), c = Math.cos(this.θ)
    return [this.vx * s + this.vy * c, this.vx * c - this.vy * s]
  }

  impostaVelMondo(wx: number, wz: number) {
    const s = Math.sin(this.θ), c = Math.cos(this.θ)
    this.vx = wx * s + wz * c
    this.vy = wx * c - wz * s
  }

  passo(cmd: Comandi, pista: Pista) {
    const c = this.c, dt = PASSO
    const L = c.a + c.b
    const v = Math.abs(this.vx)

    // sterzo: più leggero alle alte velocità, e con un ritorno morbido
    const max = c.sterzoMax / (1 + v / 16)
    const voluto = -cmd.sterzo * max
    this.sterzo += Math.max(-dt * 3.2, Math.min(dt * 3.2, voluto - this.sterzo))
    const δ = this.sterzo

    // carichi sugli assi con il trasferimento in frenata e accelerazione
    const trasf = (c.hBaricentro / L) * c.massa * this.ax
    const Nf = Math.max(200, (c.massa * g * c.b) / L - trasf)
    const Nr = Math.max(200, (c.massa * g * c.a) / L + trasf)

    // spinta del motore, freni, freno a mano
    let Fx = 0
    const avanti = this.vx > -0.5
    if (cmd.gas > 0) Fx += cmd.gas * Math.min(c.spintaMax, c.potenza / Math.max(v, 1))
    if (cmd.freno > 0) {
      if (this.vx > 0.6) Fx -= cmd.freno * c.freno
      else Fx -= cmd.freno * (this.vx > -7 ? 2600 : 0) // retromarcia
    }
    let μr = c.aderenza
    if (cmd.frenoAMano) {
      μr *= 0.5
      if (Math.abs(this.vx) > 0.3) Fx -= Math.sign(this.vx) * 2400
    }
    Fx -= c.resistenzaAria * this.vx * Math.abs(this.vx) + 14 * this.vx
    // gravità lungo la salita
    const lungoPista = Math.sin(this.θ) * this.pos.tx + Math.cos(this.θ) * this.pos.tz
    Fx -= c.massa * g * this.pos.pendenza * lungoPista

    // forze laterali delle gomme
    const vxs = Math.max(Math.abs(this.vx), 3)
    const αf = Math.atan2(this.vy + c.a * this.r, vxs) - δ
    const αr = Math.atan2(this.vy - c.b * this.r, vxs)
    const maxF = c.aderenza * Nf
    const Fyf = Math.max(-maxF, Math.min(maxF, -c.rigidezzaAnt * αf))
    const FxPost = Math.min(Math.abs(Fx), μr * Nr * 0.95)
    const maxR = Math.sqrt(Math.max(0, (μr * Nr) ** 2 - FxPost ** 2))
    const Fyr = Math.max(-maxR, Math.min(maxR, -c.rigidezzaPost * αr))

    const ax = (Fx - Fyf * Math.sin(δ)) / c.massa + this.vy * this.r
    const ay = (Fyr + Fyf * Math.cos(δ)) / c.massa - this.vx * this.r
    const ar = (c.a * Fyf * Math.cos(δ) - c.b * Fyr) / c.inerzia

    this.vx += ax * dt; this.vy += ay * dt; this.r += ar * dt
    this.ax += (ax - this.ax) * 0.2; this.ay += (ay - this.ay) * 0.2

    // a passo d'uomo il modello delle gomme non vale: si guida come una bicicletta
    // (e anche in retromarcia)
    const lento = avanti ? Math.max(0, Math.min(1, (Math.abs(this.vx) - 1) / 4)) : 0
    if (lento < 1) {
      const rCin = (this.vx * Math.tan(δ)) / L
      this.r = this.r * lento + rCin * (1 - lento)
      this.vy *= 0.85 + 0.15 * lento
    }
    // l'auto non si mette a fare marcia indietro da sola quando frena
    if (cmd.freno > 0 && Math.abs(this.vx) < 0.4 && cmd.gas === 0 && Fx > -2700) this.vx *= 0.5
    if (cmd.gas === 0 && cmd.freno === 0 && Math.abs(this.vx) < 0.3) this.vx *= 0.9

    // spostamento
    const s = Math.sin(this.θ), co = Math.cos(this.θ)
    this.x += (this.vx * s + this.vy * co) * dt
    this.z += (this.vx * co - this.vy * s) * dt
    this.θ += this.r * dt
    this.giriRuote += (this.vx / 0.29) * dt

    const scivola = Math.max(Math.abs(αr) - 0.07, Math.abs(αf) - 0.12, 0) * 4 * lento
    const sgasata = cmd.gas > 0.5 && v < 6 && Fx > 3000 ? 0.4 : 0
    this.slittamento += (Math.min(1, scivola + sgasata) - this.slittamento) * 0.25

    this.urto = null
    this.pos = pista.trova(this.x, this.z, this.pos?.i ?? -1)
    this.bordi(pista)
    this.y = this.pos.y
  }

  /** Le transenne ai lati della strada: l'auto rimbalza e perde un po' di velocità. */
  private bordi(pista: Pista) {
    const p = this.pos
    const lim = p.larghezza / 2 - this.c.mezzaLarghezza
    let fuori = 0, nx = 0, nz = 0
    if (Math.abs(p.d) > lim) {
      fuori = Math.abs(p.d) - lim
      const lato = Math.sign(p.d)
      nx = -p.tz * lato; nz = p.tx * lato // verso l'esterno
    }
    // muro di partenza e d'arrivo
    if (p.s < 3) { fuori = Math.max(fuori, 3 - p.s); nx = -p.tx; nz = -p.tz }
    if (p.s > pista.lunghezza - 2) { fuori = p.s - (pista.lunghezza - 2); nx = p.tx; nz = p.tz }
    if (fuori <= 0) return

    this.x -= nx * fuori; this.z -= nz * fuori
    const s = Math.sin(this.θ), co = Math.cos(this.θ)
    let wx = this.vx * s + this.vy * co, wz = this.vx * co - this.vy * s
    const vn = wx * nx + wz * nz
    if (vn > 0) {
      wx -= nx * vn * 1.35; wz -= nz * vn * 1.35 // rimbalzo con poca elasticità
      wx *= 0.985; wz *= 0.985 // strusciata
      this.vx = wx * s + wz * co
      this.vy = wx * co - wz * s
      this.r *= 0.7
      if (vn > 1.2) {
        const lato = Math.sign(p.d) || 1
        this.urto = { forza: Math.min(1, vn / 12), x: this.x + nx * 0.9, z: this.z + nz * 0.9, lato }
      }
    }
    this.pos = pista.trova(this.x, this.z, p.i)
  }

  /** Giri del motore (per il suono): cambio a quattro marce. */
  giriMotore() {
    const v = Math.abs(this.vx) * 3.6
    const marce = [0, 32, 58, 85, 200]
    let m = 0
    while (m < 3 && v > marce[m + 1]) m++
    const t = (v - marce[m]) / (marce[m + 1] - marce[m])
    return { marcia: m + 1, giri: 900 + Math.min(1, t) * 5200 * (m === 3 ? 0.9 : 1) }
  }
}

/**
 * Urti tra le auto: ogni auto è fatta di due cerchi (davanti e dietro).
 * Le auto si spingono via, si scambiano un po' di velocità e girano un poco su se stesse.
 */
export function urtiTraAuto(auto: Auto[]): Urto[] {
  const R = 0.85, M = 0.75
  const urti: Urto[] = []
  for (let i = 0; i < auto.length; i++) for (let j = i + 1; j < auto.length; j++) {
    const a = auto[i], b = auto[j]
    if (Math.abs(a.pos.s - b.pos.s) > 6) continue
    const sa = Math.sin(a.θ), ca = Math.cos(a.θ), sb = Math.sin(b.θ), cb = Math.cos(b.θ)
    for (const ka of [M, -M]) for (const kb of [M, -M]) {
      const ax = a.x + sa * ka, az = a.z + ca * ka
      const bx = b.x + sb * kb, bz = b.z + cb * kb
      let nx = bx - ax, nz = bz - az
      const d = Math.hypot(nx, nz)
      if (d >= 2 * R || d < 1e-4) continue
      nx /= d; nz /= d
      const dentro = 2 * R - d
      a.x -= nx * dentro / 2; a.z -= nz * dentro / 2
      b.x += nx * dentro / 2; b.z += nz * dentro / 2
      const [awx, awz] = a.velMondo(), [bwx, bwz] = b.velMondo()
      const vrel = (bwx - awx) * nx + (bwz - awz) * nz
      if (vrel < 0) {
        const imp = -vrel * (1 + 0.35) / 2
        a.impostaVelMondo(awx - nx * imp, awz - nz * imp)
        b.impostaVelMondo(bwx + nx * imp, bwz + nz * imp)
        // un colpo laterale fa girare l'auto
        const giro = Math.min(1.5, imp * 0.25)
        a.r += (ka > 0 ? -1 : 1) * giro * Math.sign(nx * ca - nz * sa)
        b.r += (kb > 0 ? -1 : 1) * giro * Math.sign(-(nx * cb - nz * sb))
        if (imp > 0.8) urti.push({ forza: Math.min(1, imp / 8), x: (ax + bx) / 2, z: (az + bz) / 2, lato: 0 })
      }
    }
  }
  return urti
}
