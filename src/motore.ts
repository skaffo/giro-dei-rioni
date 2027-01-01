// I motori delle auto, uno per forma: carattere meccanico (cilindri, giri, rapporti del cambio) e timbro.
// La fisica dà solo la velocità: qui la trasformiamo in giri e marce con un cambio automatico credibile
// (cambiate con il taglio del gas, scalate con la «doppietta», frizione che slitta in partenza, limitatore).
// La voce del motore è sintetizzata in un AudioWorklet (src/motore.worklet.js); dove manca, una versione
// più semplice fatta di nodi WebAudio.

import codiceMotore from './motore.worklet.js?raw'
import { caratteristicheDi } from './fisica'

export interface Profilo {
  /** angolo di scoppio di ogni cilindro, in giri dell'albero (ciclo a quattro tempi: 0 … 2) */
  cilindri: number[]
  /** quanto «tira» ogni cilindro: le piccole differenze danno le armoniche di ordine metà */
  guadagni: number[]
  minimo: number
  limite: number
  /** giri al minuto per ogni m/s di velocità, marcia per marcia (ruote da 0,29 m) */
  rapporti: number[]
  /** quanto in fretta salgono i giri a vuoto (1/s): volano leggero = numero alto */
  inerzia: number
  tempoCambio: number
  // timbro (vedi il worklet)
  tau: number
  tubo: number
  tuboFb: number
  smorza: number
  marmitta: number
  secco: number
  formanti: [number, number, number][]
  corpo: number
  ruvido: number
  aspirazione: number
  aspLivello: number
  irregolare: number
  scoppi: number
  saturazione: number
  livello: number
}

const QUATTRO = [0.05, 0.55, 1.05, 1.55] // quattro in linea, scoppi ogni 180° (1-3-4-2)

// I rapporti sono scelti perché in quarta, alla velocità massima che la fisica permette a ogni forma
// (src/fisica.ts), i giri restino appena sotto il limitatore.
const PULCINA: Profilo = {
  // bicilindrico in linea raffreddato ad aria, dietro: scoppi ogni 360°, «borbottio» marcato
  cilindri: [0.05, 1.05], guadagni: [1, 0.8], minimo: 850, limite: 5600,
  rapporti: [400, 235, 160, 126], inerzia: 9, tempoCambio: 0.24,
  tau: 0.2, tubo: 230, tuboFb: -0.45, smorza: 0.5, marmitta: 1300, secco: 0.3,
  formanti: [[330, 3, 1], [820, 4, 0.6], [2000, 5, 0.22]], corpo: 0.55,
  ruvido: 0.4, aspirazione: 950, aspLivello: 0.07, irregolare: 0.13, scoppi: 0.5, saturazione: 1.6, livello: 0.5,
}
const BERLINETTA: Profilo = {
  // quattro cilindri vivace, volano leggero, scarico abbastanza aperto
  cilindri: QUATTRO, guadagni: [1, 0.94, 0.97, 0.9], minimo: 900, limite: 6800,
  rapporti: [420, 270, 190, 145], inerzia: 13, tempoCambio: 0.18,
  tau: 0.16, tubo: 270, tuboFb: -0.5, smorza: 0.45, marmitta: 1900, secco: 0.35,
  formanti: [[460, 2.5, 1], [1250, 3.5, 0.55], [2500, 5, 0.18]], corpo: 0.45,
  ruvido: 0.45, aspirazione: 1300, aspLivello: 0.09, irregolare: 0.06, scoppi: 0.7, saturazione: 2.2, livello: 0.45,
}
const FURGONCINO: Profilo = {
  // quattro cilindri tranquillo e pesante: cassone che rimbomba, marmitta chiusa
  cilindri: QUATTRO, guadagni: [1, 0.9, 0.95, 0.92], minimo: 800, limite: 5000,
  rapporti: [430, 250, 165, 118], inerzia: 6, tempoCambio: 0.32,
  tau: 0.24, tubo: 150, tuboFb: -0.4, smorza: 0.6, marmitta: 750, secco: 0.15,
  formanti: [[190, 2, 1], [640, 3, 0.7], [1500, 4, 0.22]], corpo: 0.65,
  ruvido: 0.28, aspirazione: 700, aspLivello: 0.05, irregolare: 0.08, scoppi: 0.2, saturazione: 1.2, livello: 0.55,
}
const MONTANARA: Profilo = {
  // quattro cilindri robusto di grossa cilindrata: cupo, irregolare, scarico lungo
  cilindri: QUATTRO, guadagni: [1, 0.8, 0.93, 0.85], minimo: 750, limite: 4800,
  rapporti: [380, 220, 150, 108], inerzia: 5, tempoCambio: 0.28,
  tau: 0.26, tubo: 115, tuboFb: -0.55, smorza: 0.55, marmitta: 650, secco: 0.2,
  formanti: [[150, 1.8, 1], [480, 2.5, 0.7], [1100, 3.5, 0.28]], corpo: 0.5,
  ruvido: 0.5, aspirazione: 600, aspLivello: 0.07, irregolare: 0.12, scoppi: 0.4, saturazione: 1.8, livello: 0.55,
}

// familiare: quattro cilindri morbido e rotondo, più cupo della berlinetta, abitacolo grande
const FAMILIARE: Profilo = {
  cilindri: QUATTRO, guadagni: [1, 0.92, 0.96, 0.9], minimo: 820, limite: 6000,
  rapporti: [410, 250, 175, 132], inerzia: 8, tempoCambio: 0.26,
  tau: 0.21, tubo: 190, tuboFb: -0.45, smorza: 0.55, marmitta: 1000, secco: 0.2,
  formanti: [[240, 2.2, 1], [760, 3, 0.6], [1800, 4, 0.2]], corpo: 0.55,
  ruvido: 0.32, aspirazione: 850, aspLivello: 0.06, irregolare: 0.07, scoppi: 0.35, saturazione: 1.5, livello: 0.52,
}
// da corsa: bialbero che sale di giri, aspirazione che soffia, scarico libero e scoppiettante
const CORSA: Profilo = {
  cilindri: QUATTRO, guadagni: [1, 0.95, 0.98, 0.93], minimo: 950, limite: 7200,
  rapporti: [440, 285, 200, 150], inerzia: 16, tempoCambio: 0.15,
  tau: 0.13, tubo: 330, tuboFb: -0.55, smorza: 0.4, marmitta: 2400, secco: 0.42,
  formanti: [[520, 2.2, 1], [1500, 3, 0.5], [2900, 5, 0.15]], corpo: 0.35,
  ruvido: 0.5, aspirazione: 1600, aspLivello: 0.13, irregolare: 0.05, scoppi: 1.3, saturazione: 2.6, livello: 0.42,
}
// otto cilindri: scoppi ogni 90°, cupo sotto e pieno sopra
const OTTO: Profilo = {
  ...CORSA, cilindri: [0.05, 0.3, 0.55, 0.8, 1.05, 1.3, 1.55, 1.8], guadagni: [1, 0.8, 0.95, 0.72, 0.92, 0.84, 0.98, 0.76], minimo: 750, limite: 6600,
  rapporti: [420, 265, 180, 132], inerzia: 11, tubo: 160, marmitta: 1300, formanti: [[190, 2, 1], [560, 2.6, 0.75], [1500, 4, 0.25]], corpo: 0.55, irregolare: 0.09, scoppi: 1.5, livello: 0.46,
}
// elettrico: niente scoppi distinti, un sibilo che sale liscio (tanti «cilindri» uguali e quasi niente rumore)
const ELETTRICO: Profilo = {
  ...CORSA, cilindri: [0.05, 0.3, 0.55, 0.8, 1.05, 1.3, 1.55, 1.8], guadagni: [1, 1, 1, 1, 1, 1, 1, 1], minimo: 500, limite: 9000,
  rapporti: [300, 240, 215, 200], inerzia: 20, tempoCambio: 0.05, tau: 0.09, tubo: 520, tuboFb: -0.2, marmitta: 3200, secco: 0.5,
  formanti: [[900, 3, 1], [2100, 4, 0.6], [3600, 6, 0.2]], corpo: 0.15, ruvido: 0.06, aspirazione: 2400, aspLivello: 0.05, irregolare: 0, scoppi: 0, saturazione: 1, livello: 0.3,
}

/** Il motore di ogni auto: un tipo, i giri massimi e i ritocchi. I rapporti si accorciano o si allungano perché
 *  in quarta, alla velocità massima della fisica, si arrivi vicino ai giri massimi. */
function monta(tipo: Profilo, forma: string, limite = tipo.limite, ritocchi: Partial<Profilo> = {}): Profilo {
  const c = caratteristicheDi(forma), vMax = 0.9 * Math.cbrt(c.potenza / c.resistenzaAria), k = limite / vMax / tipo.rapporti[tipo.rapporti.length - 1]
  return { ...tipo, limite, rapporti: tipo.rapporti.map((r) => r * k), ...ritocchi }
}
export const PROFILI: Record<string, Profilo> = {
  gerenzone: monta(CORSA, 'gerenzone', 7400, { scoppi: 2.2 }),
  caldone: monta(ELETTRICO, 'caldone'),
  bione: monta(BERLINETTA, 'bione', 7000),
  griso: monta(CORSA, 'griso', 6600, { scoppi: 1.8, corpo: 0.6 }),
  varrone: monta(BERLINETTA, 'varrone', 6500),
  gertrude: monta(FAMILIARE, 'gertrude', 6000),
  tonio: monta(PULCINA, 'tonio', 6200),
  adda: monta(CORSA, 'adda', 7000, { scoppi: 2, corpo: 0.45 }),
  medale: monta(OTTO, 'medale'),
  tivano: monta(OTTO, 'tivano', 7000, { scoppi: 0.8, marmitta: 1700 }),
  breva: monta(OTTO, 'breva', 8400, { inerzia: 18, tubo: 300, marmitta: 2600, corpo: 0.35 }),
  menaggino: monta(CORSA, 'menaggino', 8000),
  erna: monta(CORSA, 'erna', 8800, { inerzia: 20, saturazione: 3 }),
  coltignone: monta(OTTO, 'coltignone', 6800, { livello: 0.42, scoppi: 1 }),
  barro: monta(OTTO, 'barro', 6200),
  resegone: monta(MONTANARA, 'resegone'),
  grigna: monta(MONTANARA, 'grigna', 5600, { scoppi: 0.9 }),
  moregallo: monta(BERLINETTA, 'moregallo', 7600, { ruvido: 0.6, scoppi: 1 }),
  sanmartino: monta(MONTANARA, 'sanmartino', 5000),
  magnodeno: monta(FURGONCINO, 'magnodeno', 5400, { scoppi: 0.6 }),
  orsa: monta(FURGONCINO, 'orsa'),
  pizzetti: monta(ELETTRICO, 'pizzetti', 8000),
  lariana: monta(FAMILIARE, 'lariana', 6000, { marmitta: 800, corpo: 0.7 }),
  pattuglia: monta(OTTO, 'pattuglia', 6000),
  tassi: monta(FAMILIARE, 'tassi'),
  cinquina: monta(PULCINA, 'cinquina'),
  centina: monta(PULCINA, 'centina', 5800),
  innominato: monta(CORSA, 'innominato', 7800, { scoppi: 2, corpo: 0.5, marmitta: 1900 }),
  rodrigo: monta(BERLINETTA, 'rodrigo', 6600, { scoppi: 0.8 }),
  cristoforo: monta(BERLINETTA, 'cristoforo', 6800, { corpo: 0.5 }),
  prassede: monta(PULCINA, 'prassede', 5000, { corpo: 0.6 }),
  abbondio: monta(MONTANARA, 'abbondio', 3600, { ruvido: 0.8, corpo: 0.75, scoppi: 0.5 }),
  menico: monta(FAMILIARE, 'menico', 6400),
  nibbio: monta(CORSA, 'nibbio', 7200, { scoppi: 2.4, corpo: 0.6 }),
  attilio: monta(BERLINETTA, 'attilio', 7000, { corpo: 0.45 }),
  ferrante: monta(OTTO, 'ferrante', 6400, { scoppi: 0.7 }),
  bettina: monta(PULCINA, 'bettina', 5900),
  azzecca: monta(FAMILIARE, 'azzecca', 6200, { corpo: 0.6 }),
  ambrogio: monta(FURGONCINO, 'ambrogio', 5200),
  egidio: monta(OTTO, 'egidio', 7600, { inerzia: 20, marmitta: 2100 }),
  bortolo: monta(PULCINA, 'bortolo', 6100, { scoppi: 0.8 }),
  ferrer: monta(CORSA, 'ferrer', 8200, { scoppi: 1.6, marmitta: 2000 }),
  perpetua: monta(PULCINA, 'perpetua', 6800, { ruvido: 0.7, corpo: 0.35 }),
  fiumelatte: monta(CORSA, 'fiumelatte', 11000, { inerzia: 15, corpo: 0.4, scoppi: 1.4, marmitta: 3000 }),
  troggia: monta(CORSA, 'troggia', 9000, { inerzia: 18, corpo: 0.55, scoppi: 2, marmitta: 2400 }),
  pioverna: monta(CORSA, 'pioverna', 9600, { inerzia: 17, scoppi: 1.2 }),
  legnone: monta(OTTO, 'legnone', 8200, { inerzia: 20, corpo: 0.5, marmitta: 1500 }),
  esino: monta(OTTO, 'esino', 7800, { scoppi: 2, corpo: 0.7, marmitta: 1900 }),
  federigo: monta(OTTO, 'federigo', 6200, { livello: 0.36, scoppi: 0.4 }),
  cornizzolo: monta(OTTO, 'cornizzolo', 6000, { scoppi: 1.4, corpo: 0.9 }),
  gervaso: monta(MONTANARA, 'gervaso'),
  duemani: monta(OTTO, 'duemani', 7000, { scoppi: 1.2, marmitta: 1700 }),
  azzone: monta(FURGONCINO, 'azzone', 5600, { scoppi: 0.5 }),
}

/** Il motore di una forma d'auto; se la forma non c'è, quello della berlinetta. */
export const profiloDi = (forma: string): Profilo => PROFILI[forma] ?? BERLINETTA

/** Cambio automatico a quattro marce e giri del motore, ricavati dalla velocità. */
export class Cambio {
  marcia = 1
  giri: number
  carico = 0
  accensione = 1
  /** +1 se in questo aggiornamento ha messo la marcia su, -1 se ha scalato */
  cambiata = 0
  private caricoVoluto = 0
  private taglio = 0 // cambiata in corso: gas tagliato, frizione giù
  private colpo = 0 // colpo di gas della scalata
  private attesa = 0 // pausa tra due cambiate
  private limitatore = 0
  private avviamento = 0

  constructor(readonly p: Profilo) { this.giri = p.minimo }

  /** Motorino d'avviamento, poi il motore si accende. */
  accendi() { this.avviamento = 0.8; this.marcia = 1 }

  aggiorna(dt: number, vx: number, gas: number, freno: number, slittamento: number, folle: boolean) {
    const p = this.p, n = p.rapporti.length, v = Math.abs(vx)
    this.cambiata = 0
    this.attesa -= dt
    let obiettivo: number, k: number

    if (this.avviamento > 0) {
      this.avviamento -= dt
      if (this.avviamento > 0.3) {
        // il motorino trascina l'albero: solo compressioni, a 200-260 giri
        this.giri = 230 + 30 * Math.sin(this.avviamento * 37)
        this.accensione = 0; this.carico = 0
        return
      }
      // si accende con un colpo di gas
      this.accensione = 1
      this.caricoVoluto = 0.5
      obiettivo = p.minimo * 1.8; k = 14
    } else if (folle) {
      this.marcia = 1
      obiettivo = p.minimo + gas * (p.limite * 0.6 - p.minimo) // in griglia si tiene in tiro senza arrivare al limitatore, che a raffica assorda
      k = gas > 0.05 ? p.inerzia * (0.5 + gas) : p.inerzia * 0.4
      this.caricoVoluto = gas
    } else {
      const ruota = (m: number) => v * p.rapporti[m - 1]
      if (vx < -0.3) this.marcia = 1 // retromarcia: rapporto simile alla prima
      else if (this.taglio <= 0 && this.colpo <= 0 && this.attesa <= 0) {
        const r = ruota(this.marcia)
        const soglia = p.limite * (gas > 0.85 ? 0.93 : 0.5 + 0.4 * gas)
        if (this.marcia < n && r > soglia && ruota(this.marcia + 1) > p.minimo * 1.4) {
          this.marcia++; this.taglio = p.tempoCambio; this.attesa = 0.5; this.cambiata = 1
        } else if (this.marcia > 1) {
          const giù = ruota(this.marcia - 1)
          const basso = gas > 0.6 ? p.limite * 0.36 : p.minimo * 1.7
          const frena = freno > 0.3 && r < p.limite * 0.5
          const kickdown = gas > 0.9 && r < p.limite * 0.5
          if ((r < basso || frena || kickdown) && giù < p.limite * (kickdown ? 0.78 : 0.85)) {
            this.marcia--; this.colpo = 0.13; this.attesa = 0.5; this.cambiata = -1
          }
        }
      }
      const r = ruota(this.marcia)
      // in partenza la frizione slitta: i giri salgono col gas prima che l'auto si muova
      // (e si attacca del tutto tra i 5 e i 7 m/s)
      const stacco = Math.min(1, Math.max(0, (7 - v) / 2))
      const partenza = this.marcia === 1 ? (p.minimo + gas * p.limite * 0.36) * stacco + r * (1 - stacco) : 0
      obiettivo = Math.max(r, p.minimo, partenza) + slittamento * gas * p.limite * 0.15
      k = 22
      if (this.taglio > 0) { this.taglio -= dt; k = 13; this.caricoVoluto = 0 }
      else if (this.colpo > 0) { this.colpo -= dt; obiettivo = Math.max(obiettivo, r * 1.06); k = 30; this.caricoVoluto = 0.55 }
      else this.caricoVoluto = gas
    }

    // limitatore: taglia l'accensione per un attimo appena si toccano i giri massimi
    if (this.limitatore > 0) {
      this.limitatore -= dt
      this.accensione = 0
      obiettivo = Math.min(obiettivo, p.limite - 450)
      k = Math.max(k, 11)
      this.caricoVoluto = 0
    } else {
      this.accensione = 1
      if (this.giri >= p.limite - 25 && obiettivo >= p.limite - 25) this.limitatore = 0.075
    }
    obiettivo = Math.min(obiettivo, p.limite + 40)
    this.giri += (obiettivo - this.giri) * (1 - Math.exp(-dt * k))
    this.carico += (this.caricoVoluto - this.carico) * (1 - Math.exp(-dt * 16))
  }
}

// ---------------------------------------------------------------- voci

export interface Voce {
  uscita: AudioNode
  imposta(t: number, giri: number, carico: number, accensione: number, tono: number, attivo: boolean): void
  chiudi(): void
}

const caricati = new WeakMap<BaseAudioContext, Promise<boolean>>()

/** Carica il worklet del motore (una volta per contesto). Risponde false se il browser non lo permette. */
export function caricaMotore(ctx: BaseAudioContext): Promise<boolean> {
  let p = caricati.get(ctx)
  if (!p) {
    p = (async () => {
      if (!ctx.audioWorklet || typeof AudioWorkletNode === 'undefined') return false
      const url = URL.createObjectURL(new Blob([codiceMotore], { type: 'text/javascript' }))
      try { await ctx.audioWorklet.addModule(url); return true } catch { return false } finally { URL.revokeObjectURL(url) }
    })()
    caricati.set(ctx, p)
  }
  return p
}

/** Voce del motore. «leggera» per le auto degli altri: un solo formante e niente aspirazione. */
export function creaVoce(ctx: BaseAudioContext, p: Profilo, worklet: boolean, leggera: boolean): Voce {
  if (worklet) {
    try { return new VoceWorklet(ctx, p, leggera) } catch { /* si ripiega sui nodi */ }
  }
  return new VoceNodi(ctx, p, leggera)
}

const τ = 0.012

class VoceWorklet implements Voce {
  private nodo: AudioWorkletNode
  uscita: AudioNode
  private par: Record<'giri' | 'carico' | 'accensione' | 'tono' | 'attivo', AudioParam>

  constructor(ctx: BaseAudioContext, p: Profilo, leggera: boolean) {
    const opz = leggera ? { ...p, formanti: p.formanti.slice(0, 1), aspLivello: 0, corpo: p.corpo * 0.6 } : p
    this.nodo = new AudioWorkletNode(ctx, 'motore-rioni', {
      numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [1], processorOptions: opz,
    })
    this.uscita = this.nodo
    const g = (n: string) => this.nodo.parameters.get(n)!
    this.par = { giri: g('giri'), carico: g('carico'), accensione: g('accensione'), tono: g('tono'), attivo: g('attivo') }
  }

  imposta(t: number, giri: number, carico: number, accensione: number, tono: number, attivo: boolean) {
    const q = this.par
    q.giri.setTargetAtTime(giri, t, τ)
    q.carico.setTargetAtTime(carico, t, τ)
    q.accensione.setValueAtTime(accensione, t)
    q.tono.setTargetAtTime(tono, t, 0.05)
    q.attivo.setValueAtTime(attivo ? 1 : 0, t)
  }

  chiudi() { this.nodo.parameters.get('attivo')!.value = 0; this.nodo.disconnect() }
}

/**
 * Ripiego senza worklet: un oscillatore con le armoniche del ciclo (quelle di accensione forti,
 * quelle di ordine metà deboli), una marmitta e due formanti.
 */
class VoceNodi implements Voce {
  uscita: GainNode
  private osc: OscillatorNode
  private lp: BiquadFilterNode
  private fermati: AudioScheduledSourceNode[] = []

  constructor(ctx: BaseAudioContext, readonly p: Profilo, leggera: boolean) {
    const nc = p.cilindri.length, H = leggera ? 24 : 48
    const re = new Float32Array(H + 1), im = new Float32Array(H + 1)
    for (let k = 1; k <= H; k++) {
      const accensione = k % nc === 0
      im[k] = accensione ? 1 / Math.pow(k / nc, 0.9) : (0.25 * (1 - Math.min(...p.guadagni))) / Math.sqrt(k) + 0.03 / k
    }
    this.osc = ctx.createOscillator()
    this.osc.setPeriodicWave(ctx.createPeriodicWave(re, im))
    this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.Q.value = 0.9
    this.uscita = ctx.createGain(); this.uscita.gain.value = 0
    let nodo: AudioNode = this.osc.connect(this.lp)
    for (const [f, q, g] of p.formanti.slice(0, leggera ? 1 : 2)) {
      const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = 5 * g * p.corpo * 2
      nodo = nodo.connect(b)
    }
    nodo.connect(this.uscita)
    this.osc.start()
    this.fermati.push(this.osc)
  }

  imposta(t: number, giri: number, carico: number, accensione: number, tono: number, attivo: boolean) {
    const p = this.p, rel = giri / p.limite
    this.osc.frequency.setTargetAtTime((giri * tono) / 120, t, τ)
    this.lp.frequency.setTargetAtTime(p.marmitta * (0.9 + carico) * (0.6 + 0.8 * rel) * 1.4, t, 0.03)
    const v = !attivo ? 0 : accensione < 0.5 ? 0.05 : (0.13 + 0.17 * carico) * (0.6 + 0.4 * rel)
    this.uscita.gain.setTargetAtTime(v * p.livello * 2, t, accensione < 0.5 ? 0.005 : 0.03)
  }

  chiudi() { for (const s of this.fermati) s.stop(); this.uscita.disconnect() }
}
