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
  aiuto: number // 0 … 1: controllo di stabilità e «sponda» morbida vicino alle transenne
}

export const UTILITARIA: Caratteristiche = {
  massa: 760, a: 1.05, b: 0.95, hBaricentro: 0.5, inerzia: 820,
  rigidezzaAnt: 52000, rigidezzaPost: 66000, aderenza: 1.25,
  spintaMax: 4200, potenza: 52000, freno: 9500, resistenzaAria: 0.4,
  sterzoMax: 0.6, mezzaLarghezza: 0.8, aiuto: 1,
}

/** Come va ogni auto (le chiavi sono le forme di auto-dati.ts). Tutte con l'aiuto pieno: cambia il
 *  carattere, non la difficoltà. Si scrive poco: massa in kg, velocità teorica (m/s, quella vera è circa il 90%),
 *  spunto (N per kg), aderenza, baricentro, sterzo, e `coda`: sopra 1 il retro tiene meno del solito.
 *  Il resto viene dalla massa, così l'equilibrio tra davanti e dietro resta quello voluto. */
function auto(massa: number, veloce: number, spunto: number, aderenza: number, hBaricentro: number, sterzoMax: number, coda = 1, largo = 0.82, aria = 0.4): Caratteristiche {
  const a = 1.05, b = 1.0
  return {
    ...UTILITARIA, massa, a, b, hBaricentro, inerzia: massa * a * b * 1.06,
    rigidezzaAnt: massa * 69, rigidezzaPost: (massa * 87) / coda, aderenza,
    spintaMax: massa * spunto, potenza: aria * veloce ** 3, freno: massa * 10 * aderenza, resistenzaAria: aria, sterzoMax, mezzaLarghezza: largo,
  }
}
export const CARATTERISTICHE: Record<string, Caratteristiche> = {
  //              massa  m/s  spunto  ader.  baric. sterzo coda  largh.
  gerenzone: auto(  860, 54.5, 6.1,   1.3,   0.46,  0.63,  1.02, 0.82),
  caldone: auto(    690, 48,   6.5,   1.24,  0.5,   0.66,  1,    0.78),
  bione: auto(      740, 52,   5.9,   1.3,   0.45,  0.65,  1.03, 0.78),
  griso: auto(      760, 53,   6.2,   1.3,   0.47,  0.65,  1.04, 0.79),
  varrone: auto(    800, 52.5, 5.8,   1.29,  0.48,  0.62,  0.99, 0.79),
  gertrude: auto(   780, 51,   5.7,   1.27,  0.48,  0.63,  1,    0.78),
  tonio: auto(      640, 49.5, 5.9,   1.27,  0.48,  0.66,  1.02, 0.75),
  adda: auto(       920, 56,   6.0,   1.29,  0.46,  0.61,  1,    0.82),
  medale: auto(     980, 56.5, 6.3,   1.24,  0.45,  0.64,  1.13, 0.84),
  tivano: auto(     960, 58,   5.7,   1.28,  0.42,  0.59,  1.03, 0.83),
  breva: auto(      880, 60,   6.2,   1.32,  0.38,  0.59,  1.06, 0.84),
  menaggino: auto(  640, 53.5, 6.1,   1.33,  0.38,  0.64,  1.05, 0.8),
  erna: auto(       720, 56,   6.3,   1.37,  0.36,  0.6,   1.02, 0.86),
  coltignone: auto(1000, 56.5, 5.8,   1.27,  0.5,   0.59,  0.98, 0.82),
  barro: auto(     1080, 54.5, 5.9,   1.26,  0.56,  0.59,  0.98, 0.84),
  resegone: auto(  1120, 48.5, 6.0,   1.22,  0.65,  0.59,  0.97, 0.84),
  grigna: auto(    1140, 51.5, 6.1,   1.22,  0.64,  0.6,   1.04, 0.86),
  moregallo: auto(  650, 50.5, 6.4,   1.25,  0.52,  0.66,  1.08, 0.86),
  sanmartino: auto(1160, 50,   6.1,   1.24,  0.64,  0.59,  0.98, 0.84),
  magnodeno: auto( 1120, 52,   5.7,   1.21,  0.66,  0.6,   0.98, 0.85),
  orsa: auto(      1100, 50,   5.6,   1.22,  0.64,  0.61,  0.97, 0.82),
  pizzetti: auto(   800, 48.5, 6.2,   1.22,  0.55,  0.66,  1.02, 0.8),
  lariana: auto(    820, 52.5, 5.7,   1.25,  0.45,  0.61,  1.05, 0.82),
  pattuglia: auto( 1140, 54.5, 6.0,   1.25,  0.58,  0.59,  0.99, 0.84),
  tassi: auto(      800, 50,   5.5,   1.24,  0.5,   0.62,  1,    0.78),
  cinquina: auto(   590, 47.5, 5.8,   1.26,  0.48,  0.66,  1,    0.72),
  centina: auto(    620, 48.5, 5.7,   1.25,  0.48,  0.65,  1.02, 0.73),
  innominato: auto( 740, 55.5, 6.2,   1.32,  0.38,  0.64,  1.1,  0.86),
  rodrigo: auto(    840, 52,   5.7,   1.25,  0.49,  0.61,  1.05, 0.78),
  cristoforo: auto( 700, 52,   5.9,   1.26,  0.45,  0.63,  1.09, 0.76),
  prassede: auto(  1060, 48.5, 5.6,   1.22,  0.62,  0.62,  1.02, 0.84),
  abbondio: auto(  1180, 46.5, 6.6,   1.24,  0.66,  0.66,  0.97, 0.98),
  menico: auto(     640, 50.5, 6.0,   1.28,  0.47,  0.66,  1.01, 0.75),
  nibbio: auto(     820, 55,   6.3,   1.31,  0.46,  0.64,  1.06, 0.84),
  attilio: auto(    690, 53,   5.8,   1.28,  0.41,  0.63,  1.07, 0.77),
  ferrante: auto(   980, 57,   5.8,   1.25,  0.45,  0.6,   1.06, 0.82),
  bettina: auto(    580, 47.5, 6.0,   1.26,  0.46,  0.66,  1.02, 0.73),
  azzecca: auto(    760, 48.5, 6.2,   1.24,  0.55,  0.65,  0.98, 0.76),
  ambrogio: auto(   960, 48,   5.7,   1.21,  0.64,  0.63,  0.99, 0.8),
  egidio: auto(     900, 58,   6.1,   1.3,   0.4,   0.61,  1.08, 0.84),
  bortolo: auto(    630, 48.5, 6.1,   1.25,  0.52,  0.66,  1.03, 0.73),
  ferrer: auto(     800, 54.5, 6.0,   1.32,  0.42,  0.64,  0.98, 0.83),
}

/** Le caratteristiche di una forma; se la forma non c'è, l'utilitaria di sempre. */
export const caratteristicheDi = (forma: string) => CARATTERISTICHE[forma] ?? UTILITARIA

/** Il fondo della giornata (lo imposta meteo.ts): sul bagnato e sulla neve le gomme tengono meno. */
export const fondoStrada = { aderenza: 1 }

export interface Urto { forza: number; x: number; z: number; lato: number }

export class Auto {
  x = 0; z = 0; y = 0
  θ = 0
  vx = 0; vy = 0; r = 0
  ax = 0; ay = 0 // accelerazioni locali (per il rollio della scocca e il suono)
  guidaSponda = 1 // 0 … 1: vicino alle transenne il muso torna da solo verso la strada (il giocatore: assistenza.ts)
  sterzo = 0 // angolo reale delle ruote, segue il comando con un po' di ritardo
  slittamento = 0 // 0 … 1, per il suono delle gomme e i segni sull'asfalto
  giriRuote = 0
  pos!: Posizione
  urto: Urto | null = null
  /** Transenne morbide (0 … 1, dal livello di difficoltà): a 1 l'auto struscia lungo il bordo senza
   *  rimbalzare né girarsi e quasi senza perdere velocità; a 0 rimbalza come una volta. */
  morbido = 0
  /** Peso negli urti tra auto (il giocatore in «Facile» ne ha di più: gli avversari non lo spostano) */
  peso = 1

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
    const rapido = voluto * this.sterzo < 0 || Math.abs(voluto) < Math.abs(this.sterzo) ? 6 : 3.6 // si raddrizza in fretta
    this.sterzo += Math.max(-dt * rapido, Math.min(dt * rapido, voluto - this.sterzo))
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
      if (this.vx > 0.6) Fx -= cmd.freno * c.freno * Math.min(1, fondoStrada.aderenza) // sul bagnato si frena più lungo
      else Fx -= cmd.freno * (this.vx > -7 ? 2600 : 0) // retromarcia
    }
    let μr = c.aderenza * fondoStrada.aderenza
    if (cmd.frenoAMano) {
      μr *= 0.5
      if (Math.abs(this.vx) > 0.3) Fx -= Math.sign(this.vx) * 2400
    }
    Fx -= c.resistenzaAria * this.vx * Math.abs(this.vx) + 14 * this.vx
    // gravità lungo la salita
    const lungoPista = Math.sin(this.θ) * this.pos.tx + Math.cos(this.θ) * this.pos.tz
    const gravità = c.massa * g * this.pos.pendenza * lungoPista
    const fermo = cmd.gas === 0 && cmd.freno === 0 && !cmd.frenoAMano
    if (fermo && Math.abs(this.vx) < 1.5) {
      // senza gas l'auto ferma resta ferma anche in discesa (è in marcia, col piede sul freno)
      Fx -= this.vx * c.massa * 4
    } else {
      Fx -= gravità
      // freno motore quando si molla il gas
      if (fermo && this.vx > 1.5) Fx -= c.massa * g * 0.12
    }

    // forze laterali delle gomme
    const vxs = Math.max(Math.abs(this.vx), 3)
    const αf = Math.atan2(this.vy + c.a * this.r, vxs) - δ
    const αr = Math.atan2(this.vy - c.b * this.r, vxs)
    const maxF = c.aderenza * fondoStrada.aderenza * Nf
    const Fyf = Math.max(-maxF, Math.min(maxF, -c.rigidezzaAnt * αf))
    const FxPost = Math.min(Math.abs(Fx), μr * Nr * 0.95)
    const maxR = Math.sqrt(Math.max(0, (μr * Nr) ** 2 - FxPost ** 2))
    const Fyr = Math.max(-maxR, Math.min(maxR, -c.rigidezzaPost * αr))

    const ax = (Fx - Fyf * Math.sin(δ)) / c.massa + this.vy * this.r
    const ay = (Fyr + Fyf * Math.cos(δ)) / c.massa - this.vx * this.r
    const ar = (c.a * Fyf * Math.cos(δ) - c.b * Fyr) / c.inerzia

    this.vx += ax * dt; this.vy += ay * dt; this.r += ar * dt
    this.ax += (ax - this.ax) * 0.2; this.ay += (ay - this.ay) * 0.2

    // controllo di stabilità: la coda segue il muso e l'auto non si mette di traverso da sola
    // (con il freno a mano si può ancora fare la sbandata apposta)
    if (c.aiuto > 0 && !cmd.frenoAMano && this.vx > 4) {
      const rCin = (this.vx * Math.tan(δ)) / L
      this.r += (rCin - this.r) * 0.1 * c.aiuto
      this.vy *= 1 - 0.035 * c.aiuto
    }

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
    this.sponda(pista)
    this.bordi(pista)
    this.y = this.pos.y
  }

  /** Angolo tra il muso e la strada (positivo se l'auto punta a sinistra della strada). */
  private angoloStrada() {
    let a = this.θ - Math.atan2(this.pos.tx, this.pos.tz)
    while (a > Math.PI) a -= 2 * Math.PI
    while (a < -Math.PI) a += 2 * Math.PI
    return a
  }

  /** Vicino alle transenne, se l'auto punta verso fuori, il muso viene accompagnato verso la strada. */
  private sponda(pista: Pista) {
    const p = this.pos, aiuto = this.c.aiuto * this.guidaSponda
    if (aiuto <= 0 || this.vx < 3 || p.s < 3 || p.s > pista.fine) return
    const fascia = 1.6 + 0.8 * this.morbido // con le transenne morbide il muso si accompagna da più lontano
    const vicino = Math.abs(p.d) - (p.larghezza / 2 - this.c.mezzaLarghezza - fascia)
    if (vicino <= 0) return
    const lato = Math.sign(p.d)
    const fuori = Math.sin(this.θ) * -p.tz * lato + Math.cos(this.θ) * p.tx * lato
    const a = this.angoloStrada()
    if (fuori <= 0 || Math.abs(a) > Math.PI / 2) return
    const k = (0.05 + 0.07 * this.morbido) * aiuto * Math.min(1, vicino / fascia)
    const [wx, wz] = this.velMondo()
    this.θ -= a * k
    this.r *= 1 - k
    this.impostaVelMondo(wx, wz)
    // anche la velocità gira un poco con il muso, così non si va a sbattere di lato
    const v = Math.hypot(this.vx, this.vy)
    this.vy *= 1 - k
    const v2 = Math.hypot(this.vx, this.vy)
    if (v2 > 0) { this.vx *= v / v2; this.vy *= v / v2 }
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
    if (p.s > pista.fine) { fuori = p.s - (pista.fine); nx = p.tx; nz = p.tz }
    if (fuori <= 0) return

    this.x -= nx * fuori; this.z -= nz * fuori
    const s = Math.sin(this.θ), co = Math.cos(this.θ)
    let wx = this.vx * s + this.vy * co, wz = this.vx * co - this.vy * s
    const vn = wx * nx + wz * nz
    if (vn > 0) {
      const m = this.morbido
      // con l'aiuto si struscia invece di rimbalzare; morbide: la velocità contro il bordo sparisce e basta,
      // quella lungo il bordo resta quasi tutta (di striscio si perde pochissimo)
      const elastico = this.c.aiuto > 0 ? 1.12 - 0.12 * m : 1.35
      wx -= nx * vn * elastico; wz -= nz * vn * elastico
      const strusciata = 0.985 + 0.012 * m
      wx *= strusciata; wz *= strusciata
      this.vx = wx * s + wz * co
      this.vy = wx * co - wz * s
      this.r *= (0.7 - 0.3 * this.c.aiuto) * (1 - 0.7 * m)
      const a = this.angoloStrada()
      if (this.c.aiuto > 0 && Math.abs(a) < Math.PI / 2 && p.s >= 3 && p.s <= pista.fine) {
        this.θ -= a * (0.2 + 0.35 * m) * this.c.aiuto // raddrizza il muso lungo la transenna
        this.vx = wx * Math.sin(this.θ) + wz * Math.cos(this.θ)
        this.vy = wx * Math.cos(this.θ) - wz * Math.sin(this.θ)
      }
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
      // chi pesa di più si sposta di meno (il giocatore in «Facile» pesa più degli avversari)
      const qa = b.peso / (a.peso + b.peso), qb = a.peso / (a.peso + b.peso)
      a.x -= nx * dentro * qa; a.z -= nz * dentro * qa
      b.x += nx * dentro * qb; b.z += nz * dentro * qb
      const [awx, awz] = a.velMondo(), [bwx, bwz] = b.velMondo()
      const vrel = (bwx - awx) * nx + (bwz - awz) * nz
      if (vrel < 0) {
        // urti più morbidi se una delle due ha le transenne morbide (livello facile): poco rimbalzo, poco giro
        const gentile = Math.max(a.morbido, b.morbido)
        const imp = -vrel * (1 + 0.35 - 0.25 * gentile)
        a.impostaVelMondo(awx - nx * imp * qa, awz - nz * imp * qa)
        b.impostaVelMondo(bwx + nx * imp * qb, bwz + nz * imp * qb)
        // un colpo laterale fa girare l'auto
        const giro = Math.min(1.5, imp * 0.125) * (1 - 0.8 * gentile)
        a.r += (ka > 0 ? -1 : 1) * giro * 2 * qa * Math.sign(nx * ca - nz * sa)
        b.r += (kb > 0 ? -1 : 1) * giro * 2 * qb * Math.sign(-(nx * cb - nz * sb))
        if (imp > 1.6) urti.push({ forza: Math.min(1, imp / 16), x: (ax + bx) / 2, z: (az + bz) / 2, lato: 0 })
      }
    }
  }
  return urti
}
