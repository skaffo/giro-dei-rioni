// Fisica dell'auto: modello «a bicicletta» con gomme, trasferimento di carico e freno a mano.
// Passo fisso (60 Hz) e nessun numero casuale: la stessa sequenza di comandi dà sempre la stessa corsa,
// per questo il fantasma si può rigiocare identico.
//
// Convenzioni: x a est, z a sud, y in alto. L'auto guarda verso (sin θ, cos θ); la sinistra è (cos θ, -sin θ).
// Velocità locali: vx in avanti, vy verso sinistra; r = dθ/dt, positivo quando gira a sinistra.

import MISURE from './auto-misure.json'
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
  /** mezza lunghezza e mezza larghezza vere della scocca (senza specchietti), per gli urti fra auto */
  mezzaLunga: number; mezzoFianco: number
  aiuto: number // 0 … 1: controllo di stabilità e «sponda» morbida vicino alle transenne
}

export const UTILITARIA: Caratteristiche = {
  massa: 760, a: 1.05, b: 0.95, hBaricentro: 0.5, inerzia: 820,
  rigidezzaAnt: 52000, rigidezzaPost: 66000, aderenza: 1.25,
  spintaMax: 4200, potenza: 52000, freno: 9500, resistenzaAria: 0.4,
  sterzoMax: 0.6, mezzaLarghezza: 0.8, mezzaLunga: 1.95, mezzoFianco: 0.85, aiuto: 1,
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
  perpetua: auto(   470, 45.5, 6.3,   1.2,   0.56,  0.68,  1.05, 0.66),
  fiumelatte: auto( 620, 59.5, 6.5,   1.39,  0.32,  0.6,   1.05, 0.9),
  troggia: auto(    520, 56,   6.2,   1.24,  0.36,  0.66,  1.12, 0.86),
  pioverna: auto(   600, 56.5, 6.5,   1.38,  0.35,  0.64,  1.03, 0.9),
  legnone: auto(    860, 59.5, 6.0,   1.35,  0.36,  0.59,  1,    0.92),
  esino: auto(     1020, 58,   6.1,   1.33,  0.4,   0.6,   1.02, 0.9),
  // le ammiraglie: pesanti e spinte, tengono bene ma in curva si sente tutta la massa
  federigo: auto(  1150, 58,   5.6,   1.26,  0.46,  0.57,  0.98, 0.86),
  cornizzolo: auto(1160, 50,   6.0,   1.23,  0.66,  0.58,  0.97, 0.85),
  gervaso: auto(   1100, 53.5, 5.8,   1.24,  0.6,   0.59,  0.98, 0.84),
  duemani: auto(   1040, 59,   6.0,   1.29,  0.42,  0.59,  1.04, 0.86),
  azzone: auto(    1180, 51,   5.5,   1.21,  0.68,  0.58,  0.97, 0.88),
}

/** Le caratteristiche di una forma; se la forma non c'è, l'utilitaria di sempre. */
export const caratteristicheDi = (forma: string) => CARATTERISTICHE[forma] ?? UTILITARIA
for (const [f, m] of Object.entries(MISURE as Record<string, { L: number; W: number }>)) if (CARATTERISTICHE[f]) Object.assign(CARATTERISTICHE[f], { mezzaLunga: m.L / 2 - 0.04, mezzoFianco: m.W * 0.45 })

/** Il fondo della giornata (lo imposta meteo.ts): sul bagnato e sulla neve le gomme tengono meno. */
export const fondoStrada = { aderenza: 1 }

export interface Urto { forza: number; x: number; z: number; lato: number
  /** urto fra due auto: quali (posto nell'elenco passato a urtiTraAuto), e da che parte spinge (dalla prima alla seconda) */
  tra?: [number, number]; nx?: number; nz?: number
  /** le lamiere strusciano senza colpirsi */
  striscia?: boolean
}

export interface Contatto { x: number; z: number; nx: number; nz: number; dentro: number; vt: number }

/** Mezza lunghezza della scocca contro le transenne: uguale per tutte, così in classifica conta la guida. */
const MEZZA_LUNGA = 1.95
/** Le transenne: a quanti metri dal bordo strada si toccano, di quanto possono cedere, e quanto sono rigide (1/s). */
const OLTRE_BORDO = 0.2, CORSA = 0.5, RIGIDA = 20

/** Il volante di chi gioca: quante volte la tenuta delle gomme può girare il muso, quanto la traiettoria segue il muso
 *  (a ogni passo di fisica), angolo in più per far lavorare le gomme davanti, quanto si rallenta col volante in fondo (m/s²). */
export const VOLANTE = { tiene: 2.2, segue: 0.15, oltre: 0.04, striscia: 7 }

export class Auto {
  x = 0; z = 0; y = 0
  θ = 0
  vx = 0; vy = 0; r = 0
  ax = 0; ay = 0 // accelerazioni locali (per il rollio della scocca e il suono)
  guidaSponda = 1 // 0 … 1: vicino alle transenne il muso torna da solo verso la strada (il giocatore: assistenza.ts)
  sterzo = 0 // angolo reale delle ruote, segue il comando con un po' di ritardo
  slittamento = 0 // 0 … 1, per il suono delle gomme e i segni sull'asfalto
  giriRuote = 0
  /** col freno a mano le ruote dietro si fermano: quanto sono rimaste indietro rispetto a quelle davanti (rad) */
  fermoDietro = 0
  pos!: Posizione
  urto: Urto | null = null
  /** gli spigoli appoggiati alle transenne in questo passo, e di quanto le spingono in fuori (metri) */
  readonly contatti: Contatto[] = []
  private tocca = [0, 0, 0, 0] // per ogni spigolo: da quanto poco ha toccato (secondi)
  /** Transenne morbide (0 … 1, dal livello di difficoltà): a 1 l'auto struscia lungo il bordo senza
   *  rimbalzare né girarsi e quasi senza perdere velocità; a 0 rimbalza come una volta. */
  morbido = 0
  /** Peso negli urti tra auto (il giocatore in «Facile» ne ha di più: gli avversari non lo spostano) */
  peso = 1
  /** L'auto di chi gioca: il volante si adatta alla velocità (VOLANTE). I piloti del computer dosano già da soli. */
  volante = false
  /** Dopo una botta da un'altra auto (1 → 0 in poco più di mezzo secondo) il controllo di stabilità molla la presa: l'auto
   *  scivola e gira per davvero, e chi guida la deve riprendere. */
  scosso = 0
  /** Dopo la botta di un'altra auto (1 → 0 in un secondo) le gomme strisciano di lato e tengono meno. Solo fra auto: contro
   *  il tempo non succede mai. */
  sbandata = 0
  /** Le auto con cui si è a contatto adesso: quanto manca a dimenticarle, quanto si rimbalza, la botta più forte contata */
  readonly addosso = new Map<Auto, { t: number; torna: number; forza: number }>()

  constructor(readonly c: Caratteristiche = UTILITARIA) {}

  metti(pista: Pista, s: number, d = 0) {
    const p = pista.a(s)
    this.x = p.x + -p.tz * d; this.z = p.z + p.tx * d
    this.θ = Math.atan2(p.tx, p.tz)
    this.vx = this.vy = this.r = this.ax = this.ay = this.scosso = this.sbandata = 0; this.addosso.clear(); this.tocca.fill(0); this.contatti.length = 0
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
    let max = c.sterzoMax / (1 + v / 16)
    // chi gioca ha tutta la corsa del volante a ogni velocità: in fondo c'è la curva più stretta che l'auto può fare lì. Senza,
    // sul dritto bastava un quinto della corsa, e ogni tocco era troppo
    if (this.volante && !cmd.frenoAMano && v > 4) max = Math.min(max, Math.atan((L * VOLANTE.tiene * c.aderenza * fondoStrada.aderenza * g) / (v * v)) + VOLANTE.oltre)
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
    let μr = c.aderenza * fondoStrada.aderenza * (1 - 0.34 * this.sbandata)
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
    const maxF = c.aderenza * fondoStrada.aderenza * (1 - 0.18 * this.sbandata) * Nf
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
      // il muso gira quanto si può davvero curvare a questa velocità, non di più: tenendo lo sterzo premuto non ci si gira
      const tiene = ((this.volante ? VOLANTE.tiene : 1.15) * c.aderenza * fondoStrada.aderenza * g) / this.vx, giro = (this.vx * Math.tan(δ)) / L
      const rCin = Math.max(-tiene, Math.min(tiene, giro)), aiuto = c.aiuto * (1 - 0.85 * Math.max(this.scosso, this.sbandata))
      this.r += (rCin - this.r) * 0.1 * aiuto
      if (this.volante) {
        // la traiettoria segue il muso: si va dove si sterza invece di scivolare in fuori
        this.vy *= 1 - VOLANTE.segue * aiuto
        // col volante in fondo le gomme davanti strisciano e l'auto rallenta: chi entra troppo forte in curva si salva
        const fondo = Math.max(0, Math.abs(δ) / max - 0.55) / 0.45
        this.vx -= VOLANTE.striscia * fondo * Math.min(1, this.vx / 14) * fondoStrada.aderenza * dt
      } else this.vy *= 1 - 0.035 * aiuto
    }
    this.scosso = Math.max(0, this.scosso - dt * 1.7); this.sbandata = Math.max(0, this.sbandata - dt)
    for (const [o, q] of this.addosso) if ((q.t -= dt) <= 0) this.addosso.delete(o)

    // a passo d'uomo il modello delle gomme non vale: si guida come una bicicletta
    // (e anche in retromarcia)
    // (appoggiata a una transenna no: è la spinta della transenna a girarla)
    const appoggiata = this.tocca.some((t) => t > 0) ? 0.85 : 0
    const lento = avanti ? Math.max(appoggiata, Math.min(1, (Math.abs(this.vx) - 1) / 4)) : 0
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
    if (cmd.frenoAMano && Math.abs(this.vx) > 0.5) this.fermoDietro += (this.vx / 0.29) * dt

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

  /** I quattro spigoli della scocca contro le transenne. La transenna cede come una molla (fino a mezzo metro), assorbe
   *  quasi tutto e resta piegata: di rimbalzo rende poco. La spinta agisce sullo spigolo che tocca, quindi è lei a far
   *  girare l'auto: di striscio il muso si riallinea, di punta la coda parte e sbatte a sua volta. Strusciando si frena.
   *  Nessuno raddrizza il muso da fuori. */
  private bordi(pista: Pista) {
    this.contatti.length = 0
    const p = this.pos, c = this.c, m = this.morbido
    // muro di partenza e d'arrivo: qui l'auto si ferma e basta
    const oltre = p.s < 3 ? 3 - p.s : p.s > pista.fine ? p.s - pista.fine : 0
    if (oltre > 0) {
      const v = p.s < 3 ? -1 : 1, nx = p.tx * v, nz = p.tz * v
      this.x -= nx * oltre; this.z -= nz * oltre
      const [wx, wz] = this.velMondo(), vn = wx * nx + wz * nz
      if (vn > 0) this.impostaVelMondo(wx - nx * vn, wz - nz * vn)
    }
    for (let k = 0; k < 4; k++) this.tocca[k] = Math.max(0, this.tocca[k] - PASSO)
    if (Math.abs(p.d) + MEZZA_LUNGA + 0.3 > p.larghezza / 2) {
      const s = Math.sin(this.θ), co = Math.cos(this.θ), k = c.massa * RIGIDA * RIGIDA
      let spingiX = 0, spingiZ = 0
      for (let i = 0; i < 4; i++) {
        const l = i < 2 ? MEZZA_LUNGA : -MEZZA_LUNGA, w = i % 2 ? c.mezzaLarghezza : -c.mezzaLarghezza
        const rx = s * l + co * w, rz = co * l - s * w, q = pista.trova(this.x + rx, this.z + rz, p.i)
        const dentro = Math.abs(q.d) - q.larghezza / 2 - OLTRE_BORDO
        if (dentro <= 0) continue
        const lato = Math.sign(q.d), nx = -q.tz * lato, nz = q.tx * lato // verso l'esterno
        let [wx, wz] = this.velMondo()
        // velocità dello spigolo: verso la transenna e lungo la strada
        const vx = wx + this.r * rz, vz = wz - this.r * rx, vn = vx * nx + vz * nz, vt = vx * q.tx + vz * q.tz
        const braccio = rz * nx - rx * nz, pesoN = 1 / (1 / c.massa + (braccio * braccio) / c.inerzia)
        // piegandosi spinge forte, tornando indietro rende poco (la lamiera e i piedi si sono spostati)
        let J = (vn > 0 ? k * dentro + 5 * c.massa * vn : k * dentro * 0.12) * PASSO
        // finita la corsa, dietro c'è il muro: quello che resta si ferma lì
        const troppo = dentro - CORSA
        if (troppo > 0) { spingiX = nx * Math.max(troppo, spingiX * nx + spingiZ * nz); spingiZ = nz * troppo; J = Math.max(J, vn * pesoN) }
        J = Math.max(0, Math.min(J, Math.max(vn, 0) * pesoN + c.massa * 0.12))
        const bt = rz * q.tx - rx * q.tz, pesoT = 1 / (1 / c.massa + (bt * bt) / c.inerzia), μ = 0.34 * (1 - 0.55 * m)
        const Jt = Math.max(-μ * J, Math.min(μ * J, vt * pesoT))
        const Jx = nx * J + q.tx * Jt, Jz = nz * J + q.tz * Jt
        wx -= Jx / c.massa; wz -= Jz / c.massa
        this.impostaVelMondo(wx, wz)
        this.r = Math.max(-2.4, Math.min(2.4, this.r - ((rz * Jx - rx * Jz) / c.inerzia) * (0.8 - 0.5 * m)))
        const x = this.x + rx, z = this.z + rz
        this.contatti.push({ x, z, nx, nz, dentro, vt })
        // la botta si conta quando lo spigolo arriva; finché resta appoggiato è uno striscio
        if (vn > 1.2 && this.tocca[i] === 0) {
          const forza = Math.min(1, vn / 12)
          if (!this.urto || this.urto.striscia || this.urto.forza < forza) this.urto = { forza, x, z, lato, nx, nz }
          this.scosso = Math.max(this.scosso, Math.min(1, forza * 1.5) * (1 - 0.6 * m))
        } else if (!this.urto && Math.abs(vt) > 4) this.urto = { forza: Math.min(0.1, 0.03 + Math.abs(vt) * 0.002), x, z, lato, nx, nz, striscia: true }
        this.tocca[i] = 0.25
      }
      this.x -= spingiX; this.z -= spingiZ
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
 * Urti tra le auto: due scatole della misura vera della scocca, col punto dove si toccano. La spinta dipende da massa e
 * velocità, e dal braccio: un colpo sullo spigolo posteriore fa girare, uno in pieno sulla coda spinge e basta. Le lamiere
 * assorbono quasi tutto (poco rimbalzo) e strusciando frenano.
 */
export function urtiTraAuto(auto: Auto[]): Urto[] {
  const urti: Urto[] = []
  for (let i = 0; i < auto.length; i++) for (let j = i + 1; j < auto.length; j++) {
    const a = auto[i], b = auto[j]
    if (Math.abs(a.pos.s - b.pos.s) > 7) continue
    const dx = b.x - a.x, dz = b.z - a.z
    if (dx * dx + dz * dz > 28) continue
    const sa = Math.sin(a.θ), ca = Math.cos(a.θ), sb = Math.sin(b.θ), cb = Math.cos(b.θ), La = a.c.mezzaLunga, Wa = a.c.mezzoFianco, Lb = b.c.mezzaLunga, Wb = b.c.mezzoFianco
    // assi separatori: i due di ogni scatola; vince quello dove entrano di meno
    let meno = Infinity, nx = 0, nz = 0
    for (const [ux, uz] of [[sa, ca], [ca, -sa], [sb, cb], [cb, -sb]]) {
      const ra = La * Math.abs(sa * ux + ca * uz) + Wa * Math.abs(ca * ux - sa * uz), rb = Lb * Math.abs(sb * ux + cb * uz) + Wb * Math.abs(cb * ux - sb * uz)
      const d = dx * ux + dz * uz, dentro = ra + rb - Math.abs(d)
      if (dentro <= 0) { meno = -1; break }
      if (dentro < meno) { meno = dentro; const v = d < 0 ? -1 : 1; nx = ux * v; nz = uz * v }
    }
    if (meno <= 0) continue
    // il punto di contatto: la media degli spigoli di ognuna finiti dentro l'altra
    let px = 0, pz = 0, quanti = 0
    const spigoli = (o: Auto, s: number, c: number, L: number, W: number, q: Auto, qs: number, qc: number, qL: number, qW: number) => {
      for (const l of [L, -L]) for (const w of [W, -W]) {
        const x = o.x + s * l + c * w, z = o.z + c * l - s * w, ex = x - q.x, ez = z - q.z
        if (Math.abs(ex * qs + ez * qc) <= qL + 0.02 && Math.abs(ex * qc - ez * qs) <= qW + 0.02) { px += x; pz += z; quanti++ }
      }
    }
    spigoli(a, sa, ca, La, Wa, b, sb, cb, Lb, Wb); spigoli(b, sb, cb, Lb, Wb, a, sa, ca, La, Wa)
    if (quanti) { px /= quanti; pz /= quanti } else { px = (a.x + b.x) / 2; pz = (a.z + b.z) / 2 }

    // chi pesa di più si sposta di meno (il giocatore in «Facile» pesa più degli avversari)
    const ma = a.c.massa * a.peso, mb = b.c.massa * b.peso, qa = mb / (ma + mb), qb = ma / (ma + mb)
    // le lamiere si schiacciano e si staccano in qualche passo: niente scatti. Oltre i 35 cm c'è il telaio, che non cede
    const via = Math.max(meno - 0.35, Math.max(0, meno - 0.02) * 0.16)
    a.x -= nx * via * qa; a.z -= nz * via * qa
    b.x += nx * via * qb; b.z += nz * via * qb
    const rax = px - a.x, raz = pz - a.z, rbx = px - b.x, rbz = pz - b.z
    let [awx, awz] = a.velMondo(), [bwx, bwz] = b.velMondo()
    // velocità dei due punti che si toccano (r gira verso sinistra: il punto va a (z, −x))
    const vx = bwx + b.r * rbz - (awx + a.r * raz), vz = bwz - b.r * rbx - (awz - a.r * rax)
    const vn = vx * nx + vz * nz, prima = a.addosso.get(b), nuovo = !prima
    const gentile = Math.max(a.morbido, b.morbido)
    // rimbalzo: un tocco piano è un po' elastico, una botta forte accartoccia e resta lì. Si decide al primo contatto
    const c = prima ?? { t: 0, torna: 0, forza: 0 }
    c.t = 0.2
    if (nuovo) a.addosso.set(b, c)
    c.torna = Math.max(c.torna, Math.max(0, -vn) * (0.24 - 0.18 * Math.min(1, -vn / 12)) * (1 - 0.6 * gentile))
    if (vn >= c.torna) continue
    const Ia = a.c.inerzia * a.peso, Ib = b.c.inerzia * b.peso
    const massa = (ux: number, uz: number) => 1 / (1 / ma + 1 / mb + (raz * ux - rax * uz) ** 2 / Ia + (rbz * ux - rbx * uz) ** 2 / Ib)
    // la spinta cresce mentre la lamiera si schiaccia: una botta vera dura un decimo di secondo, non un istante
    const J = (c.torna - vn) * massa(nx, nz) * Math.min(1, 0.3 + meno * 2.2)
    const tx = -nz, tz = nx, vt = vx * tx + vz * tz, freno = 0.34 * (1 - 0.6 * gentile)
    const Jt = Math.max(-freno * J, Math.min(freno * J, -vt * massa(tx, tz)))
    const Jx = nx * J + tx * Jt, Jz = nz * J + tz * Jt
    awx -= Jx / ma; awz -= Jz / ma; bwx += Jx / mb; bwz += Jz / mb
    a.impostaVelMondo(awx, awz); b.impostaVelMondo(bwx, bwz)
    const giro = 1 - 0.5 * gentile, max = 2.8 * (1 - 0.4 * gentile), dentro = (x: number) => Math.max(-max, Math.min(max, x))
    a.r = dentro(a.r - ((raz * Jx - rax * Jz) / Ia) * giro); b.r = dentro(b.r + ((rbz * Jx - rbx * Jz) / Ib) * giro)
    const botta = Math.min(1, -vn / 11)
    // la botta si conta quando arriva (o se ne arriva una più forte mentre si è ancora a contatto): il resto è uno striscio
    if (-vn > 1.3 && botta > c.forza + 0.12) {
      c.forza = botta
      const s = Math.min(1, botta * 1.6) * (1 - 0.4 * gentile), sa = s * Math.min(1, 2 * qa), sb = s * Math.min(1, 2 * qb)
      a.scosso = Math.max(a.scosso, sa); b.scosso = Math.max(b.scosso, sb)
      a.sbandata = Math.max(a.sbandata, a.volante ? sa * 0.5 : sa); b.sbandata = Math.max(b.sbandata, b.volante ? sb * 0.5 : sb) // chi gioca riprende l'auto prima
      urti.push({ forza: botta, x: px, z: pz, lato: 0, tra: [i, j], nx, nz })
    } else if (Math.abs(vt) > 5) urti.push({ forza: 0.06, x: px, z: pz, lato: 0, tra: [i, j], nx, nz, striscia: true })
  }
  return urti
}
