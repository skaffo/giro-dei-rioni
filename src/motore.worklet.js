// Il motore delle auto, sintetizzato campione per campione in un AudioWorklet.
// Questo file arriva al browser così com'è (src/motore.ts lo importa con «?raw» e lo carica da un blob):
// per questo è JavaScript semplice, senza import.
//
// Come funziona, in breve:
// - un albero motore virtuale gira ai giri voluti; il ciclo a quattro tempi dura due giri;
// - ogni cilindro scoppia al suo angolo: lo scoppio è un impulso di pressione (due filtri in cascata
//   danno la forma «sale in fretta, scende piano»), con piccole differenze tra cilindri e da un ciclo
//   all'altro: ne escono le armoniche di accensione e quelle di ordine metà, tipiche del quattro tempi;
// - la pressione entra in un tubo di scarico (una linea di ritardo che riflette) e in una marmitta (passa basso);
// - con il gas sale il rumore di combustione (ruvido) e l'aspirazione (rumore filtrato a ritmo dei cilindri);
// - in rilascio gli scoppi si fanno deboli e irregolari, con qualche scoppiettio nello scarico;
// - la carrozzeria risuona: tre filtri formanti, diversi per ogni auto;
// - in fondo una saturazione morbida, più spinta con il gas, che non supera mai ±1.

const TAU = Math.PI * 2

function passaBanda(f, q, g) {
  const w = TAU * Math.min(f, sampleRate * 0.45) / sampleRate
  const α = Math.sin(w) / (2 * q)
  const a0 = 1 + α
  return { b0: (α / a0) * g, b2: (-α / a0) * g, a1: (-2 * Math.cos(w)) / a0, a2: (1 - α) / a0, z1: 0, z2: 0 }
}

function aggiornaBanda(b, f, q) {
  const w = TAU * Math.min(f, sampleRate * 0.45) / sampleRate
  const α = Math.sin(w) / (2 * q)
  const a0 = 1 + α
  b.b0 = α / a0; b.b2 = -α / a0; b.a1 = (-2 * Math.cos(w)) / a0; b.a2 = (1 - α) / a0
}

// forma diretta II trasposta
function filtra(b, x) {
  const y = b.b0 * x + b.z1
  b.z1 = -b.a1 * y + b.z2
  b.z2 = b.b2 * x - b.a2 * y
  return y
}

// saturazione morbida (approssimazione razionale di tanh), limitata a ±1
function morbido(x) {
  if (x > 3) return 1
  if (x < -3) return -1
  const x2 = x * x
  return (x * (27 + x2)) / (27 + 9 * x2)
}

class MotoreRioni extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'giri', defaultValue: 900, minValue: 0, maxValue: 15000, automationRate: 'k-rate' },
      { name: 'carico', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'accensione', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'tono', defaultValue: 1, minValue: 0.5, maxValue: 2, automationRate: 'k-rate' },
      { name: 'attivo', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
    ]
  }

  constructor(opzioni) {
    super()
    const p = opzioni.processorOptions
    this.p = p
    this.fase = 0 // angolo dell'albero, in giri (0 … 2 = un ciclo a quattro tempi)
    this.oscilla = 0 // piccola irregolarità della rotazione, cambia a ogni ciclo
    this.s1 = 0; this.s2 = 0; this.dc = 0 // impulso di pressione
    this.e = 0 // inviluppo dell'aspirazione
    this.ruv = 0 // rumore di combustione, appena filtrato
    this.tubo = new Float32Array(4096); this.it = 0; this.ritorno = 0
    this.D = Math.max(8, Math.min(4095, Math.round(sampleRate / p.tubo)))
    this.marmitta = 0
    this.formanti = p.formanti.map((f) => passaBanda(f[0], f[1], f[2]))
    this.aspira = passaBanda(p.aspirazione, 1.6, 1)
    this.rilascio = 9 // secondi dall'ultima volta che c'era gas
    this.scoppio = 0; this.pop = 0
    this.seme = (Math.random() * 4294967295) >>> 0 || 1
    this.silenzio = false
  }

  // rumore veloce (xorshift32), tra 0 e 1
  caso() {
    let x = this.seme
    x ^= x << 13; x >>>= 0
    x ^= x >>> 17
    x ^= x << 5; x >>>= 0
    this.seme = x
    return x / 4294967296
  }

  process(_ingressi, uscite, par) {
    const out = uscite[0] && uscite[0][0]
    if (!out) return true
    const N = out.length
    if (par.attivo[0] < 0.5) {
      // voce lontana o spenta: quasi nessun calcolo
      if (!this.silenzio) { out.fill(0); this.silenzio = true; this.s1 = this.s2 = this.dc = 0; this.tubo.fill(0) }
      else out.fill(0)
      return true
    }
    this.silenzio = false

    const p = this.p, sr = sampleRate
    const giri = Math.max(60, par.giri[0] * par.tono[0])
    const carico = par.carico[0]
    const acceso = par.accensione[0] > 0.5
    const rel = Math.min(1.2, giri / p.limite)
    const nc = p.cilindri.length
    const dφ = giri / 60 / sr
    const intervallo = 120 / giri / nc // secondi tra uno scoppio e l'altro

    // forma dell'impulso: più stretto (più brillante) con il gas
    const τ = Math.min(0.006, Math.max(0.00022, intervallo * p.tau * (1.2 - 0.45 * carico)))
    const c = Math.exp(-1 / (τ * sr))
    const cAsp = Math.exp(-1 / (Math.max(0.002, intervallo * 0.7) * sr))

    // rilascio: borbottio e scoppiettii per un secondo e mezzo dopo aver mollato il gas, se i giri sono alti
    if (carico > 0.08) this.rilascio = 0
    else this.rilascio += N / sr
    // (non nelle cambiate né sul limitatore, che tolgono gas solo per un attimo: lì diventerebbe una mitraglia)
    const borbotta = acceso && carico <= 0.08 && giri > p.minimo * 2 && this.rilascio > 0.22 && this.rilascio < 1.6
      ? 0.6 * p.scoppi * (1 - this.rilascio / 1.6) * Math.min(1, (giri - p.minimo * 2) / p.minimo)
      : 0
    const forza = acceso ? (carico > 0.08 ? 0.45 + 0.55 * carico : 0.32) : 0.1

    const ruvido = p.ruvido * (0.12 + 0.88 * carico) * (acceso ? 1 : 0.25)
    const aspLiv = p.aspLivello * (0.12 + 0.88 * carico) * (0.25 + 0.75 * rel)
    if (aspLiv > 0) aggiornaBanda(this.aspira, p.aspirazione * (0.55 + 0.7 * rel), 1.6)
    const fm = p.marmitta * (0.7 + 0.5 * carico) * (0.65 + 0.6 * rel)
    const kMarm = 1 - Math.exp((-TAU * fm) / sr)
    const kTubo = p.smorza
    const fb = p.tuboFb
    const spinta = 1 + p.saturazione * carico
    const livello = p.livello * (0.55 + 0.45 * rel)
    const kDc = (TAU * 28) / sr
    const kScoppio = Math.exp(-1 / (0.014 * sr))
    const kPop = 1 - Math.exp((-TAU * 1400) / sr)
    const corpo = p.corpo, secco = p.secco, F = this.formanti, nf = F.length

    for (let i = 0; i < N; i++) {
      const f0 = this.fase
      let f1 = f0 + dφ * (1 + this.oscilla)
      let imp = 0, impA = 0
      for (let k = 0; k < nc; k++) {
        const o = p.cilindri[k]
        if ((f0 < o && f1 >= o) || (f0 < o + 2 && f1 >= o + 2)) {
          // ogni scoppio un po' diverso: miscela, accensione, cilindro
          let a = p.guadagni[k] * (1 + p.irregolare * (this.caso() + this.caso() + this.caso() - 1.5))
          if (!acceso) a *= forza // solo la compressione: il limitatore o il motorino d'avviamento
          else if (borbotta > 0) {
            const r = this.caso()
            if (r < 0.28 * borbotta) a *= 0.04 // scoppio mancato
            else if (r > 1 - 0.06 * borbotta) { a *= 1.6 + this.caso(); this.scoppio = 0.5 + 0.5 * this.caso() } // scoppiettio
            else a *= forza
          } else a *= forza
          imp += a
          impA += 1
        }
      }
      if (f1 >= 2) {
        f1 -= 2
        // a ogni ciclo la rotazione cambia appena: al minimo si sente di più
        const quanto = p.irregolare * (giri < p.minimo * 1.6 ? 0.05 : 0.012)
        this.oscilla = this.oscilla * 0.6 + (this.caso() - 0.5) * quanto
      }
      this.fase = f1

      // impulso di pressione
      this.s1 = c * this.s1 + imp
      this.s2 = c * this.s2 + (1 - c) * this.s1
      let x = this.s2 * 2.7
      this.dc += (x - this.dc) * kDc
      x -= this.dc

      // rumore di combustione, che segue lo scoppio
      this.ruv += ((this.caso() * 2 - 1) * this.s1 * ruvido - this.ruv) * 0.45
      x += this.ruv

      // scoppiettio nello scarico
      // (rumore passato in un filtro: un «pop» cupo, non uno sfrigolio)
      if (this.scoppio > 0.002) {
        this.pop += ((this.caso() * 2 - 1) - this.pop) * kPop
        x += this.pop * this.scoppio * 1.7
        this.scoppio *= kScoppio
      }

      // tubo di scarico: l'onda torna indietro dall'uscita e si somma (risonanza del tubo)
      const indietro = this.tubo[(this.it - this.D + 4096) & 4095]
      this.ritorno += (indietro - this.ritorno) * kTubo
      const y = x + fb * this.ritorno
      this.tubo[this.it] = y
      this.it = (this.it + 1) & 4095

      // marmitta
      this.marmitta += (y - this.marmitta) * kMarm
      let s = secco * y + (1 - secco) * this.marmitta

      // aspirazione: soffio filtrato a ritmo dei cilindri
      if (aspLiv > 0) {
        this.e = cAsp * this.e + impA * (1 - cAsp) * 6
        s += filtra(this.aspira, (this.caso() * 2 - 1) * this.e) * aspLiv
      }

      // carrozzeria che risuona
      let r = 0
      for (let j = 0; j < nf; j++) r += filtra(F[j], s)
      s = s * (1 - corpo) + r * corpo * 2

      out[i] = morbido(s * spinta) * livello
    }
    return true
  }
}

registerProcessor('motore-rioni', MotoreRioni)
