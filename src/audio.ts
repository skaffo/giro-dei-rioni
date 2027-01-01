// Suoni del gioco, tutti sintetizzati con WebAudio (niente file da scaricare):
// - motore dell'auto del giocatore e di quelle dei piloti del computer (src/motore.ts e src/motore.worklet.js),
//   queste ultime con volume, panorama e un leggero effetto Doppler secondo dove sono;
// - gomme che stridono (diverse su asfalto e porfido), rotolamento, vento, urti metallici, cambiate;
// - eco tra le case: le pareti vicine (gli edifici della tappa) rimandano il suono a destra e a sinistra;
// - un'ambienza leggera di lago e città, e un'API per il meteo (pioggia, strada bagnata, neve che ovatta);
// - campanella delle porte, semaforo, arrivo.
// In fondo alla catena un compressore e un limitatore: il mix resta pulito e non satura mai.
// Il motore dell'auto «pensa» anche senza audio: il cambio automatico serve pure al cruscotto.

import { memoria } from './memoria'
import { Cambio, caricaMotore, creaVoce, profiloDi, type Voce } from './motore'

export interface AutoAudio {
  x: number; z: number
  /** velocità nel mondo */
  wx: number; wz: number
  /** velocità in avanti (negativa in retromarcia) */
  vx: number
  gas: number; freno: number; slittamento: number
  /** forma dell'auto (src/auto.ts): sceglie il motore */
  forma: string
}

/** Quel che serve della tappa per l'eco tra le case (vedi src/pista.ts). */
export interface DatiStrada {
  percorso: [number, number, number, number][]
  edifici: { p: [number, number][]; h: number }[]
}

export interface StatoAudio {
  stato: 'menu' | 'via' | 'corsa' | 'arrivo' | 'pausa'
  io: AutoAudio & { pietra: boolean }
  /** direzione in cui guarda la telecamera (x, z), per il panorama delle altre auto */
  avanti: [number, number]
  rivali: AutoAudio[]
  /** 'alto' = telecamera lontana (motore più morbido, più ambiente), altrimenti vicina */
  vista?: string
  /** l'elicottero della diretta (elicotteri.ts): dov'è, per sentirlo passare */
  elicottero?: { x: number; y: number; z: number } | null
  /** dove è l'auto sulla strada: tratto del percorso e scostamento (positivo a destra) */
  strada?: { dati: DatiStrada; i: number; d: number }
}

/** Per il meteo: contesto, bus e rumori già pronti, così la pioggia non ne crea altri. */
export interface BusMeteo {
  ctx: BaseAudioContext
  /** bus dell'ambienza: si attenua in pausa e nel menu, passa dal compressore finale */
  ambiente: AudioNode
  /** bus del gioco: tace in pausa e nel menu (per i suoni legati alla corsa, gli schizzi per esempio) */
  gioco: AudioNode
  bianco: AudioBuffer
  marrone: AudioBuffer
}

/**
 * Distanza delle pareti a sinistra e a destra lungo il percorso, con un raggio perpendicolare alla strada
 * contro i lati degli edifici: [sinistra, altezza, destra, altezza] per ogni punto (99 = nessuna parete).
 * Si calcola una volta per tappa (qualche millisecondo).
 */
const pareti = new WeakMap<DatiStrada, Float32Array>()
export function chiusura(dati: DatiStrada): Float32Array {
  const pronta = pareti.get(dati)
  if (pronta) return pronta
  const P = dati.percorso, n = P.length, out = new Float32Array(n * 4).fill(99)
  const MAX = 30
  const scatole = dati.edifici.map((e) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
    for (const [x, z] of e.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) }
    return { x0, x1, z0, z1 }
  })
  const passo = 3
  for (let i = 0; i < n; i += passo) {
    const a = P[Math.max(0, i - 2)], b = P[Math.min(n - 1, i + 2)]
    let tx = b[0] - a[0], tz = b[2] - a[2]
    const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l
    const px = P[i][0], pz = P[i][2]
    for (const [lato, nx, nz] of [[0, tz, -tx], [2, -tz, tx]] as const) {
      let migliore = 99, h = 0
      dati.edifici.forEach((e, k) => {
        const q = scatole[k]
        if (q.x1 < px - MAX || q.x0 > px + MAX || q.z1 < pz - MAX || q.z0 > pz + MAX) return
        for (let j = 0; j < e.p.length; j++) {
          const [ax, az] = e.p[j], [bx, bz] = e.p[(j + 1) % e.p.length]
          // raggio p + t·n contro il segmento a + u·(b − a)
          const ex = bx - ax, ez = bz - az
          const den = nx * ez - nz * ex
          if (Math.abs(den) < 1e-9) continue
          const t = ((ax - px) * ez - (az - pz) * ex) / den
          const u = ((ax - px) * nz - (az - pz) * nx) / den
          if (t > 0 && t < migliore && u >= 0 && u <= 1) { migliore = t; h = e.h }
        }
      })
      if (migliore <= MAX) for (let k = i; k < Math.min(n, i + passo); k++) { out[k * 4 + lato] = migliore; out[k * 4 + lato + 1] = h }
    }
  }
  pareti.set(dati, out)
  return out
}

interface VoceAuto {
  forma: string
  voce: Voce
  cambio: Cambio
  gain: GainNode
  lp: BiquadFilterNode | null
  pan: StereoPannerNode | null
  /** solo per il giocatore: timbro secondo la vista */
  timbro: BiquadFilterNode | null
  /** solo per gli altri: stridio delle gomme */
  gomme: GainNode | null
  fonte: AudioBufferSourceNode | null
}

const VOLUME = 0.72
const SUONO = 343 // m/s
const MAX_RIVALI = 3

export class Audio {
  private ctx: BaseAudioContext | null = null
  private master!: GainNode
  private uscita: AudioNode | null = null
  private presa: MediaStreamAudioDestinationNode | null = null
  /** Il suono del gioco come flusso, per il video del replay (video.ts). */
  flusso(): MediaStream | null {
    const ctx = this.ctx
    if (!(ctx instanceof AudioContext) || !this.uscita) return null
    if (!this.presa) { this.presa = ctx.createMediaStreamDestination(); this.uscita.connect(this.presa) }
    return this.presa.stream
  }
  private gioco!: GainNode // motori e contorno: tacciono in pausa e nel menu
  private motori!: GainNode
  private ambiente!: GainNode
  private ui!: GainNode
  private bianco!: AudioBuffer
  private marrone!: AudioBuffer
  private worklet = false
  private pronto = false
  private voceIo: VoceAuto | null = null
  private voceRivali: (VoceAuto | null)[] = []
  private cambioIo = new Cambio(profiloDi('berlinetta'))
  private accesoPrima = false
  private ultimoUrto = -1
  private c!: {
    asfalto: GainNode; stridio1: BiquadFilterNode; stridio2: BiquadFilterNode
    pietra: GainNode; ghiaia: BiquadFilterNode
    rotola: GainNode; rotolaLp: BiquadFilterNode; cubetti: OscillatorNode; cubettiProf: GainNode
    vento: GainNode; ventoBp: BiquadFilterNode
    acqua: GainNode; acquaBp: BiquadFilterNode
    retro: OscillatorNode; retroG: GainNode
    ecoL: DelayNode; ecoR: DelayNode; ecoGL: GainNode; ecoGR: GainNode; ecoFL: GainNode; ecoFR: GainNode
  }
  private ovattaF!: BiquadFilterNode
  private bagnatoQ = 0
  private avvisi: ((b: BusMeteo) => void)[] = []
  muto = memoria.leggi('giro.muto') === '1'

  /** Marcia inserita dal cambio automatico dell'auto del giocatore. */
  get marcia() { return this.cambioIo.marcia }
  /** Giri del motore dell'auto del giocatore. */
  get giri() { return this.cambioIo.giri }

  /** Da chiamare dentro un gesto dell'utente. Con un contesto dato (OfflineAudioContext) serve alle prove. */
  async avvia(dato?: BaseAudioContext) {
    if (this.ctx) {
      if (this.ctx instanceof AudioContext && !this.muto && !this.fermo) await this.ctx.resume().catch(() => {})
      return
    }
    const ctx = (this.ctx = dato ?? new AudioContext({ latencyHint: 'interactive' }))
    const sr = ctx.sampleRate

    // rumore bianco e «marrone» (più cupo), riutilizzabili
    this.bianco = ctx.createBuffer(1, sr * 2, sr)
    this.marrone = ctx.createBuffer(1, sr * 2, sr)
    const b = this.bianco.getChannelData(0), m = this.marrone.getChannelData(0)
    let ultimo = 0
    for (let i = 0; i < b.length; i++) {
      b[i] = Math.random() * 2 - 1
      ultimo = (ultimo + 0.02 * b[i]) / 1.02
      m[i] = ultimo * 3.5
    }

    // catena finale: gli acuti un po' ammorbiditi, un compressore che tiene insieme il mix, un limitatore
    this.master = ctx.createGain()
    this.master.gain.value = this.muto ? 0 : VOLUME * this.quota
    const morbido = ctx.createBiquadFilter(); morbido.type = 'highshelf'; morbido.frequency.value = 5500; morbido.gain.value = -5
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 2.5; comp.attack.value = 0.008; comp.release.value = 0.25
    const lim = ctx.createDynamicsCompressor()
    lim.threshold.value = -4; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08
    // filtro «ovattato» (neve): aperto del tutto finché il meteo non lo chiude
    this.ovattaF = ctx.createBiquadFilter(); this.ovattaF.type = 'lowpass'; this.ovattaF.frequency.value = 20000; this.ovattaF.Q.value = 0.5
    this.master.connect(this.ovattaF).connect(morbido).connect(comp).connect(lim).connect(ctx.destination)
    this.uscita = lim

    this.gioco = ctx.createGain(); this.gioco.gain.value = 0; this.gioco.connect(this.master)
    // i motori passano da un'equalizzazione da presa diretta: via il rombo sotto i 60 Hz che impasta (e sul telefono non si
    // sente comunque), un po' meno pancia, più morso fra 1 e 3 kHz dove si sentono le cambiate e il carattere del motore
    this.motori = ctx.createGain(); this.motori.gain.value = 0.82
    const passa = ctx.createBiquadFilter(); passa.type = 'highpass'; passa.frequency.value = 58; passa.Q.value = 0.7
    const pancia = ctx.createBiquadFilter(); pancia.type = 'lowshelf'; pancia.frequency.value = 170; pancia.gain.value = -4
    const morso = ctx.createBiquadFilter(); morso.type = 'peaking'; morso.frequency.value = 1500; morso.Q.value = 0.8; morso.gain.value = 3.5
    const aria = ctx.createBiquadFilter(); aria.type = 'peaking'; aria.frequency.value = 3400; aria.Q.value = 1; aria.gain.value = 2
    this.motori.connect(passa).connect(pancia).connect(morso).connect(aria).connect(this.gioco)
    this.ambiente = ctx.createGain(); this.ambiente.gain.value = 0.7; this.ambiente.connect(this.master)
    this.ui = ctx.createGain(); this.ui.gain.value = 1; this.ui.connect(this.master)

    this.contorno(ctx)
    this.ambienza(ctx)

    if (ctx instanceof AudioContext) {
      // fuori dalla pagina (altra scheda, telefono in tasca) l'audio si ferma: niente CPU sprecata
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) ctx.suspend().catch(() => {})
        else if (!this.muto && !this.fermo) ctx.resume().catch(() => {})
      })
      if (this.muto || this.fermo) ctx.suspend().catch(() => {})
    }

    this.worklet = await caricaMotore(ctx)
    this.pronto = true
    const bus = this.busMeteo()
    for (const f of this.avvisi.splice(0)) f(bus)
  }

  private busMeteo(): BusMeteo {
    return { ctx: this.ctx!, ambiente: this.ambiente, gioco: this.gioco, bianco: this.bianco, marrone: this.marrone }
  }

  /** Chiama `fn` appena l'audio è pronto (subito, se lo è già): per collegare la pioggia ai bus. */
  suAvvio(fn: (b: BusMeteo) => void) {
    if (this.pronto && this.ctx) fn(this.busMeteo())
    else this.avvisi.push(fn)
  }

  private quota = ((v) => (v === null ? 1 : Math.min(1, Math.max(0, Number(v) || 0))))(memoria.leggi('giro.volume'))
  /** Il volume dei suoni del gioco, da 0 a 1. Non tocca la radio, che ha il suo (radio.ts). */
  get volume() { return this.muto ? 0 : this.quota }
  set volume(v: number) {
    if (v > 0) { this.quota = v; memoria.scrivi('giro.volume', String(v)) }
    if (this.muto !== v <= 0) this.alterna()
    else if (this.ctx && !this.muto) this.master.gain.setTargetAtTime(VOLUME * this.quota, this.ctx.currentTime, 0.1)
  }
  private fermo = false
  /** Ferma o riprende il contesto audio (pausa lunga, pagina nascosta): con il muto resta fermo. */
  sospendi(sì: boolean) {
    this.fermo = sì // vale anche se l'audio non è ancora nato: il primo clic nella presentazione lo prepara, ma zitto
    const ctx = this.ctx
    if (!(ctx instanceof AudioContext)) return
    if (sì) ctx.suspend().catch(() => {})
    else if (!this.muto) ctx.resume().catch(() => {})
  }

  /** Neve: 0 = niente, 1 = tutto ovattato (gli acuti spariscono piano piano, come sotto la neve che cade). */
  ovatta(quanto: number) {
    const q = Math.max(0, Math.min(1, quanto))
    if (this.ctx) this.ovattaF.frequency.setTargetAtTime(20000 * Math.pow(2600 / 20000, q), this.ctx.currentTime, 0.5)
  }

  /** Strada bagnata: 0 … 1. Le gomme soffiano sull'acqua e stridono meno. */
  bagnato(quanto: number) { this.bagnatoQ = Math.max(0, Math.min(1, quanto)) }

  private sorgente(buf: AudioBuffer, ritmo = 1) {
    const ctx = this.ctx!
    const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = ritmo
    s.start(0, Math.random() * buf.duration)
    return s
  }

  /** Gomme, rotolamento e vento: nodi fissi, se ne cambiano solo i livelli. */
  private contorno(ctx: BaseAudioContext) {
    const bianco = this.sorgente(this.bianco), marrone = this.sorgente(this.marrone, 0.93)
    const filtro = (tipo: BiquadFilterType, f: number, q: number) => {
      const n = ctx.createBiquadFilter(); n.type = tipo; n.frequency.value = f; n.Q.value = q; return n
    }
    const guadagno = (v: number) => { const g = ctx.createGain(); g.gain.value = v; return g }
    const oscillatore = (f: number, tipo: OscillatorType = 'sine') => {
      const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = f; o.start(); return o
    }

    // asfalto: stridio in due bande strette, con il tremolio dell'«attacca e stacca» della gomma
    const stridio1 = filtro('bandpass', 900, 9), stridio2 = filtro('bandpass', 1500, 11)
    const tremolio = guadagno(0.7)
    oscillatore(11, 'triangle').connect(guadagno(0.3)).connect(tremolio.gain)
    bianco.connect(stridio1).connect(tremolio)
    bianco.connect(stridio2).connect(guadagno(0.45)).connect(tremolio)
    const asfalto = guadagno(0)
    tremolio.connect(filtro('lowpass', 3000, 0.7)).connect(asfalto).connect(this.gioco)

    // porfido: le gomme non cantano, raspano
    const ghiaia = filtro('bandpass', 450, 1.2)
    const grani = guadagno(0.6)
    oscillatore(23, 'sawtooth').connect(guadagno(0.4)).connect(grani.gain)
    const pietra = guadagno(0)
    bianco.connect(ghiaia).connect(grani).connect(pietra).connect(this.gioco)

    // rotolamento: rumore cupo che sale con la velocità; sul porfido batte a ritmo dei cubetti
    const rotolaLp = filtro('lowpass', 200, 0.8)
    const battito = guadagno(1)
    const cubetti = oscillatore(60, 'triangle'), cubettiProf = guadagno(0)
    cubetti.connect(cubettiProf).connect(battito.gain)
    const rotola = guadagno(0)
    marrone.connect(rotolaLp).connect(battito).connect(rotola).connect(this.gioco)

    // vento: soffio largo che sale con il quadrato della velocità, con qualche raffica
    const ventoBp = filtro('bandpass', 400, 0.6)
    const raffica = guadagno(0.8)
    oscillatore(0.23).connect(guadagno(0.2)).connect(raffica.gain)
    const vento = guadagno(0)
    bianco.connect(ventoBp).connect(raffica).connect(filtro('lowpass', 2200, 0.7)).connect(vento).connect(this.gioco)

    // strada bagnata: il soffio delle gomme sull'acqua
    const acquaBp = filtro('bandpass', 1500, 0.7)
    const acqua = guadagno(0)
    bianco.connect(acquaBp).connect(filtro('lowpass', 3500, 0.7)).connect(acqua).connect(this.gioco)

    // retromarcia: i denti diritti degli ingranaggi fischiano piano, in proporzione alla velocità
    const retro = oscillatore(200, 'triangle'), retroG = guadagno(0)
    retro.connect(filtro('lowpass', 1800, 0.7)).connect(retroG).connect(this.gioco)

    // eco tra le case: due ritardi (pareti a sinistra e a destra) che si rimandano il suono tra loro
    const eco = filtro('lowpass', 2600, 0.6)
    const giù = filtro('highpass', 160, 0.6) // le basse si perdono, le pareti rimandano il «corpo» del suono
    this.motori.connect(eco); asfalto.connect(eco)
    eco.connect(giù)
    const ecoL = ctx.createDelay(0.25), ecoR = ctx.createDelay(0.25)
    ecoL.delayTime.value = 0.05; ecoR.delayTime.value = 0.05
    const ecoGL = guadagno(0), ecoGR = guadagno(0), ecoFL = guadagno(0), ecoFR = guadagno(0)
    giù.connect(ecoL); giù.connect(ecoR)
    ecoL.connect(ecoFL).connect(ecoR) // da una parete all'altra: le vie strette «suonano»
    ecoR.connect(ecoFR).connect(ecoL)
    const unisci = ctx.createChannelMerger(2)
    ecoL.connect(ecoGL).connect(unisci, 0, 0)
    ecoR.connect(ecoGR).connect(unisci, 0, 1)
    unisci.connect(this.gioco)

    this.c = { asfalto, stridio1, stridio2, pietra, ghiaia, rotola, rotolaLp, cubetti, cubettiProf, vento, ventoBp,
      acqua, acquaBp, retro, retroG, ecoL, ecoR, ecoGL, ecoGR, ecoFL, ecoFR }
  }

  /** Il lago che sciaborda piano e un brusio lontano di città: si sente solo quando il motore tace. */
  private ambienza(ctx: BaseAudioContext) {
    const onde = ctx.createBiquadFilter(); onde.type = 'lowpass'; onde.frequency.value = 380
    const onda = ctx.createGain(); onda.gain.value = 0.05
    const lfo = ctx.createOscillator(); lfo.frequency.value = 0.11; lfo.start()
    const lfoG = ctx.createGain(); lfoG.gain.value = 0.035
    lfo.connect(lfoG).connect(onda.gain)
    this.sorgente(this.marrone, 0.8).connect(onde).connect(onda).connect(this.ambiente)

    const città = ctx.createBiquadFilter(); città.type = 'bandpass'; città.frequency.value = 1200; città.Q.value = 0.5
    const brusio = ctx.createGain(); brusio.gain.value = 0.006
    this.sorgente(this.bianco, 0.97).connect(città).connect(brusio).connect(this.ambiente)
  }

  alterna() {
    this.muto = !this.muto
    memoria.scrivi('giro.muto', this.muto ? '1' : '0')
    const ctx = this.ctx
    if (!ctx) return
    this.master.gain.setTargetAtTime(this.muto ? 0 : VOLUME * this.quota, ctx.currentTime, 0.05)
    if (ctx instanceof AudioContext) {
      if (this.muto) setTimeout(() => { if (this.muto) ctx.suspend().catch(() => {}) }, 250)
      else if (!this.fermo) ctx.resume().catch(() => {})
    }
  }

  private pale: { gain: GainNode; pan: StereoPannerNode; lp: BiquadFilterNode } | null = null
  /** L'elicottero: il battito delle pale (quattro, sei giri al secondo: 25 colpi) su un soffio basso, e il fischio della turbina. */
  private voceElicottero() {
    if (this.pale || !this.ctx) return this.pale
    const ctx = this.ctx, gain = ctx.createGain(); gain.gain.value = 0
    const pan = ctx.createStereoPanner(), lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800
    const soffio = ctx.createBiquadFilter(); soffio.type = 'bandpass'; soffio.frequency.value = 260; soffio.Q.value = 0.9
    const battito = ctx.createGain(); battito.gain.value = 0.25
    // un'onda a impulsi corti, che apre e chiude il soffio: «wop wop»
    const H = 24, re = new Float32Array(H + 1), im = new Float32Array(H + 1)
    for (let k = 1; k <= H; k++) re[k] = Math.exp(-k / 7) * 0.9
    const giro = ctx.createOscillator(); giro.setPeriodicWave(ctx.createPeriodicWave(re, im)); giro.frequency.value = 25.5; giro.start()
    const forza = ctx.createGain(); forza.gain.value = 0.75
    giro.connect(forza).connect(battito.gain)
    this.sorgente(this.marrone, 1).connect(soffio).connect(battito).connect(lp)
    const turbina = ctx.createOscillator(); turbina.type = 'sine'; turbina.frequency.value = 3150; turbina.start()
    const tg = ctx.createGain(); tg.gain.value = 0.012; turbina.connect(tg).connect(lp)
    lp.connect(gain).connect(pan).connect(this.ambiente)
    return (this.pale = { gain, pan, lp })
  }

  private voceAuto(prima: VoceAuto | null, forma: string, leggera: boolean): VoceAuto {
    if (prima && prima.forma === forma) return prima
    const ctx = this.ctx!
    if (prima) { prima.voce.chiudi(); prima.gain.disconnect(); prima.fonte?.stop() }
    const voce = creaVoce(ctx, profiloDi(forma), this.worklet, leggera)
    const gain = ctx.createGain(); gain.gain.value = 0
    let lp: BiquadFilterNode | null = null, pan: StereoPannerNode | null = null, timbro: BiquadFilterNode | null = null
    let gomme: GainNode | null = null, fonte: AudioBufferSourceNode | null = null
    if (leggera) {
      lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000
      pan = ctx.createStereoPanner()
      voce.uscita.connect(lp).connect(gain).connect(pan).connect(this.motori)
      // le gomme degli altri: una banda stretta sola, nello stesso filtro della distanza
      fonte = this.sorgente(this.bianco, 0.9 + Math.random() * 0.2)
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 820 + Math.random() * 200; bp.Q.value = 8
      gomme = ctx.createGain(); gomme.gain.value = 0
      fonte.connect(bp).connect(gomme).connect(lp)
    } else {
      gain.gain.value = 0.62
      timbro = ctx.createBiquadFilter(); timbro.type = 'highshelf'; timbro.frequency.value = 1800; timbro.gain.value = 0
      voce.uscita.connect(timbro).connect(gain).connect(this.motori)
    }
    const cambio = leggera ? new Cambio(profiloDi(forma)) : this.cambioIo
    return { forma, voce, cambio, gain, lp, pan, timbro, gomme, fonte }
  }

  /**
   * Un fotogramma: cambio, motori, gomme, vento, ambienza.
   * `tempo` serve solo alle prove con OfflineAudioContext (altrimenti è l'ora del contesto).
   */
  private sgasataDa = 0
  private mioVerde = 1
  private dopoVerde = 1
  private sgasataFino = 0
  /** Nel menu, appena arriva l'auto scelta: avviamento e una sgasata in folle, come al banco del concessionario. */
  sgasa() {
    if (!this.ctx || !this.pronto || this.ctx.state !== 'running') return
    this.sgasataDa = this.ctx.currentTime; this.sgasataFino = this.sgasataDa + 2.6
  }

  aggiorna(dt: number, s: StatoAudio, tempo?: number) {
    // nel menu il motore tace, tranne la sgasata di quando si sceglie un'auto (sgasa): si accende, due colpi di gas in folle, si spegne
    const ora = this.ctx?.currentTime ?? 0, vetrina = s.stato === 'menu' && ora < this.sgasataFino, ks = ora - this.sgasataDa
    const io = vetrina ? { ...s.io, gas: (ks > 0.75 && ks < 1.1) || (ks > 1.45 && ks < 1.62) ? 1 : 0 } : s.io
    if (this.cambioIo.p !== profiloDi(io.forma)) this.cambioIo = new Cambio(profiloDi(io.forma))
    const acceso = s.stato !== 'menu' || vetrina, pausa = s.stato === 'pausa', folle = s.stato === 'via' || vetrina
    const accensione = acceso && !this.accesoPrima
    this.accesoPrima = acceso
    if (accensione) this.cambioIo.accendi()
    if (!pausa) this.cambioIo.aggiorna(dt, io.vx, io.gas, io.freno, io.slittamento, folle)

    const ctx = this.ctx
    if (!ctx || !this.pronto) return
    const t = tempo ?? ctx.currentTime
    const suona = acceso && !pausa

    this.gioco.gain.setTargetAtTime(suona ? 1 : 0, t, pausa ? 0.06 : 0.15)
    this.ambiente.gain.setTargetAtTime(pausa ? 0.3 : s.stato === 'menu' ? 0.6 : 1, t, 0.3)

    // motore del giocatore
    const v = this.voceIo = this.voceAuto(this.voceIo, io.forma, false)
    v.cambio = this.cambioIo
    const c = this.cambioIo
    // dopo il traguardo si molla il gas ad alti giri: un filo di carico toglie i botti dello scarico, e il motore si fa da parte
    const finita = s.stato === 'arrivo', griglia = s.stato === 'via'
    v.voce.imposta(t, c.giri, finita ? Math.max(0.09, c.carico) : c.carico, c.accensione, 1, suona)
    // telecamera lontana: il motore arriva più morbido e un po' più piano
    const lontana = s.vista === 'alto'
    // al verde il motore non salta di colpo al volume pieno: sale in tre secondi, con gli acuti della frizione che slitta un po' smorzati
    this.mioVerde = s.stato === 'corsa' ? Math.min(1, this.mioVerde + dt / 3) : griglia ? 0 : 1
    const kv = this.mioVerde * this.mioVerde * (3 - 2 * this.mioVerde), pieno = lontana ? 0.44 : 0.54
    v.gain.gain.setTargetAtTime(finita ? 0.24 : griglia ? 0.28 : 0.3 + (pieno - 0.3) * kv, t, finita ? 0.7 : 0.3)
    v.timbro!.gain.setTargetAtTime(finita ? -9 : griglia ? -6 : (lontana ? -5 : 0) - 5 * (1 - kv), t, 0.3)
    if (c.cambiata && suona) this.cambiata(t)

    // motori degli altri: volume e filtro secondo la distanza, panorama, Doppler
    const [fx, fz] = s.avanti
    const fl = Math.hypot(fx, fz) || 1
    // tanti motori insieme si sommano in un muro: come al microfono vero, il gruppo vicino conta più o meno come due o tre auto
    let vicini = 0
    for (const r of s.rivali) vicini += 1 / (1 + Math.pow(Math.hypot(r.x - io.x, r.z - io.z) / 12, 2))
    const folti = 1 / Math.sqrt(Math.max(1, vicini * 0.8))
    // al verde il gruppo parte insieme: i motori degli altri salgono in tre secondi invece che di colpo
    this.dopoVerde = s.stato === 'corsa' ? Math.min(1, this.dopoVerde + dt / 3) : s.stato === 'via' ? 0.35 : 1
    for (let i = 0; i < MAX_RIVALI; i++) {
      const r = s.rivali[i]
      const prima = this.voceRivali[i] ?? null
      if (!r) { if (prima) prima.voce.imposta(t, 800, 0, 1, 1, false); continue }
      const w = this.voceRivali[i] = this.voceAuto(prima, r.forma, true)
      if (accensione) w.cambio.accendi()
      if (!pausa) w.cambio.aggiorna(dt, r.vx, r.gas, r.freno, r.slittamento, folle)
      const dx = r.x - io.x, dz = r.z - io.z
      const d = Math.max(0.5, Math.hypot(dx, dz)), nx = dx / d, nz = dz / d
      const vol = 1 / (1 + Math.pow(d / 7, 1.6))
      const lato = (dx * (-fz / fl) + dz * (fx / fl)) / d
      const verso = io.wx * nx + io.wz * nz // l'ascoltatore va verso l'auto
      const via = r.wx * nx + r.wz * nz // l'auto si allontana
      const tono = Math.min(1.1, Math.max(0.9, (SUONO + 0.7 * verso) / (SUONO + 0.7 * via)))
      const vicina = d < 150
      w.voce.imposta(t, w.cambio.giri, finita ? Math.max(0.09, w.cambio.carico) : w.cambio.carico, w.cambio.accensione, tono, suona && vicina && s.stato !== 'menu')
      w.gain.gain.setTargetAtTime(vicina ? vol * (griglia ? 0.16 : 0.36 * this.dopoVerde) * folti : 0, t, griglia ? 0.05 : 0.15)
      w.lp!.frequency.setTargetAtTime(700 + 9000 / (1 + d / 10), t, 0.05)
      w.pan!.pan.setTargetAtTime(Math.max(-1, Math.min(1, lato * Math.min(1, d / 4))) * 0.8, t, 0.05)
      const sr = Math.max(0, r.slittamento - 0.2) / 0.8
      w.gomme!.gain.setTargetAtTime(suona && vicina && s.stato !== 'menu' ? sr * sr * 0.25 * (1 - this.bagnatoQ * 0.6) : 0, t, 0.05)
    }

    // l'elicottero della diretta: si sente quando è vicino, più cupo da lontano, e da che parte sta
    const el = s.elicottero
    if (el && s.stato !== 'menu') {
      const e = this.voceElicottero()!, dx = el.x - io.x, dz = el.z - io.z, d = Math.max(5, Math.hypot(dx, dz, el.y))
      e.gain.gain.setTargetAtTime(suona ? 0.5 / (1 + (d / 45) ** 2) : 0, t, 0.3)
      e.lp.frequency.setTargetAtTime(500 + 6000 / (1 + d / 30), t, 0.3)
      e.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, ((dx * (-fz / fl) + dz * (fx / fl)) / d) * 0.7)), t, 0.2)
    } else if (this.pale) this.pale.gain.gain.setTargetAtTime(0, t, 0.3)

    // gomme, rotolamento, vento
    const vel = Math.abs(io.vx)
    const k = this.c
    const sl = Math.max(0, io.slittamento - 0.15) / 0.85
    const presa = Math.pow(sl, 1.3) * Math.min(1, vel / 4)
    const T = 0.05
    const asciutto = 1 - this.bagnatoQ * 0.65 // sul bagnato le gomme cantano meno
    k.asfalto.gain.setTargetAtTime(suona ? presa * (io.pietra ? 0.05 : 0.2) * asciutto : 0, t, T)
    k.pietra.gain.setTargetAtTime(suona && io.pietra ? presa * 0.32 : 0, t, T)
    k.stridio1.frequency.setTargetAtTime(760 + sl * 260 + Math.min(vel, 30) * 5, t, 0.1)
    k.stridio2.frequency.setTargetAtTime(1300 + sl * 400 + Math.min(vel, 30) * 6, t, 0.1)
    k.ghiaia.frequency.setTargetAtTime(380 + vel * 6, t, 0.1)
    const rot = Math.min(1, vel / 25)
    k.rotola.gain.setTargetAtTime(suona ? rot * (io.pietra ? 0.2 : 0.09) : 0, t, 0.1)
    k.rotolaLp.frequency.setTargetAtTime((io.pietra ? 260 : 130) + vel * (io.pietra ? 20 : 12), t, 0.1)
    k.cubetti.frequency.setTargetAtTime(Math.max(4, vel / 0.11), t, 0.05) // cubetti da 11 cm
    k.cubettiProf.gain.setTargetAtTime(io.pietra ? 0.65 : 0.06, t, 0.1)
    const ve = Math.min(1, Math.max(0, (vel - 10) / 35))
    k.vento.gain.setTargetAtTime(suona ? ve * ve * 0.16 : 0, t, 0.2)
    k.ventoBp.frequency.setTargetAtTime(300 + vel * 14, t, 0.2)

    // strada bagnata: soffio che sale con la velocità (e un po' con lo slittamento)
    const bv = Math.min(1, vel / 22)
    k.acqua.gain.setTargetAtTime(suona ? this.bagnatoQ * (bv * Math.sqrt(bv) * 0.22 + sl * 0.05) : 0, t, 0.1)
    k.acquaBp.frequency.setTargetAtTime(900 + vel * 40, t, 0.2)

    // fischio della retromarcia
    const indietro = io.vx < -0.4 && suona
    k.retro.frequency.setTargetAtTime(Math.max(60, -io.vx * 110), t, 0.05)
    k.retroG.gain.setTargetAtTime(indietro ? Math.min(1, -io.vx / 3) * (0.3 + 0.7 * io.gas) * 0.05 : 0, t, 0.08)

    // il motore copre l'ambienza quando si va forte
    if (suona) this.ambiente.gain.setTargetAtTime(1 - 0.45 * Math.min(1, vel / 30), t, 0.5)

    // eco tra le case: ritardo = andata e ritorno fino alla parete, più forte se è vicina e alta
    let gl = 0, gr = 0, dl = 20, dr = 20
    if (s.strada && suona) {
      const P = chiusura(s.strada.dati), i = Math.max(0, Math.min(s.strada.dati.percorso.length - 1, s.strada.i)) * 4
      dl = Math.max(1.5, P[i] + s.strada.d); dr = Math.max(1.5, P[i + 2] - s.strada.d)
      const forza = (dist: number, h: number) => dist > 28 ? 0 : Math.min(1, (28 - dist) / 20) * Math.min(1, 0.35 + h / 12)
      gl = forza(dl, P[i + 1]) * 0.3; gr = forza(dr, P[i + 3]) * 0.3
    }
    const lontanaEco = lontana ? 1.25 : 1
    k.ecoL.delayTime.setTargetAtTime(Math.min(0.2, (2 * dl) / SUONO + 0.004), t, 0.15)
    k.ecoR.delayTime.setTargetAtTime(Math.min(0.2, (2 * dr) / SUONO + 0.004), t, 0.15)
    k.ecoGL.gain.setTargetAtTime(gl * lontanaEco, t, 0.15)
    k.ecoGR.gain.setTargetAtTime(gr * lontanaEco, t, 0.15)
    const rimbalzo = Math.min(gl, gr) * 1.1 // solo con pareti da tutte e due le parti
    k.ecoFL.gain.setTargetAtTime(rimbalzo, t, 0.15)
    k.ecoFR.gain.setTargetAtTime(rimbalzo, t, 0.15)
  }

  /** Il «clac» leggero della leva e della frizione. */
  private cambiata(t: number) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource(); src.buffer = this.bianco
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1700; bp.Q.value = 2
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.035, t); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.03)
    src.connect(bp).connect(g).connect(this.gioco)
    src.start(t, Math.random()); src.stop(t + 0.05)
    this.nota(105, 0.05, 'sine', 0.05, 0, this.gioco, t)
  }

  private nota(freq: number, durata: number, tipo: OscillatorType, vol: number, ritardo = 0, dove?: AudioNode, ora?: number, attacco = 0.008) {
    const ctx = this.ctx
    if (!ctx || !this.master) return
    const t = (ora ?? ctx.currentTime) + ritardo
    const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + attacco)
    g.gain.exponentialRampToValueAtTime(0.0001, t + durata)
    o.connect(g).connect(dove ?? this.ui)
    o.start(t); o.stop(t + durata + 0.05)
  }

  /** Un colpo grave che scende di tono mentre si spegne. */
  private tonfo(t: number, da: number, a: number, dura: number, vol: number) {
    const ctx = this.ctx!, o = ctx.createOscillator(), g = ctx.createGain()
    o.frequency.setValueAtTime(da, t); o.frequency.exponentialRampToValueAtTime(a, t + dura * 0.6)
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0005, t + dura)
    o.connect(g).connect(this.gioco); o.start(t); o.stop(t + dura + 0.03)
  }

  /** Il clacson vinto in officina (premi.ts). Passa dal canale dei menu, così nell'officina si prova.
   *  Come quelli veri: un disco che vibra (onda quadra ricca di armoniche) chiuso in una tromba che fa risuonare
   *  fra 1 e 3 kHz. Due toni a 410 e 510 Hz, una terza maggiore come le coppie vendute per le auto; quello da
   *  camion è aria in tre trombe, più basse e impastate; quello antico sale di tono mentre il disco prende la corsa. */
  clacson(tipo: string) {
    const ctx = this.ctx
    if (!ctx || !this.pronto) return
    const t = ctx.currentTime
    const suona = (f: number[], da: number, dura: number, onda: OscillatorType, vol: number, tromba: number, fino = 1) => {
      const g = ctx.createGain(), bp = ctx.createBiquadFilter(), eco = ctx.createBiquadFilter()
      bp.type = 'bandpass'; bp.frequency.value = tromba; bp.Q.value = 0.9
      eco.type = 'peaking'; eco.frequency.value = tromba * 2.3; eco.Q.value = 2; eco.gain.value = 5
      g.gain.setValueAtTime(0, t + da); g.gain.linearRampToValueAtTime(vol, t + da + 0.018)
      g.gain.setValueAtTime(vol, t + da + dura - 0.05); g.gain.linearRampToValueAtTime(0, t + da + dura)
      for (const x of f) {
        const o = ctx.createOscillator(); o.type = onda
        o.frequency.setValueAtTime(x * (fino < 1 ? fino : 1), t + da)
        if (fino !== 1) o.frequency.exponentialRampToValueAtTime(x, t + da + dura * 0.45)
        o.detune.value = (Math.random() - 0.5) * 8
        o.connect(bp); o.start(t + da); o.stop(t + da + dura + 0.05)
      }
      bp.connect(eco).connect(g).connect(this.ui)
    }
    if (tipo === 'acuto') { suona([620, 780], 0, 0.11, 'square', 0.2, 1900); suona([620, 780], 0.17, 0.2, 'square', 0.2, 1900) }
    else if (tipo === 'antico') { suona([170], 0, 0.16, 'sawtooth', 0.3, 700, 0.75); suona([330], 0.19, 0.5, 'sawtooth', 0.3, 800, 0.55) }
    else if (tipo === 'camion') suona([233, 294, 349], 0, 1.05, 'sawtooth', 0.2, 650)
    else if (tipo === 'melodia') [392, 523, 659, 784, 659, 784].forEach((f, i) => suona([f, f * 1.005], i * 0.14, i === 5 ? 0.42 : 0.12, 'square', 0.15, 1500))
    else suona([410, 510], 0, 0.5, 'square', 0.22, 1400)
  }

  private eco: { g: GainNode; ora: number } | null = null
  /** In galleria il motore rimbomba: due ritorni corti dalle pareti (una quindicina e una quarantina di metri) che si
   *  ripetono smorzandosi, sempre più cupi. Si sente solo il suono della corsa, non i menu. */
  galleria(quanto: number) {
    const ctx = this.ctx
    if (!ctx || !this.pronto) return
    if (!this.eco) {
      if (quanto < 0.01) return
      const g = ctx.createGain(); g.gain.value = 0
      for (const [t, fb] of [[0.047, 0.42], [0.118, 0.33]] as const) {
        const d = ctx.createDelay(0.5); d.delayTime.value = t
        const giro = ctx.createGain(); giro.gain.value = fb
        const cupo = ctx.createBiquadFilter(); cupo.type = 'lowpass'; cupo.frequency.value = 1800
        this.gioco.connect(d); d.connect(cupo).connect(giro).connect(d); cupo.connect(g)
      }
      g.connect(this.master); this.eco = { g, ora: 0 }
    }
    if (Math.abs(quanto - this.eco.ora) < 0.01) return
    this.eco.ora = quanto; this.eco.g.gain.setTargetAtTime(quanto * 0.55, ctx.currentTime, 0.08)
  }

  campanella() {
    this.nota(1318, 1.2, 'sine', 0.22)
    this.nota(1976, 0.9, 'sine', 0.09)
    this.nota(2637, 0.6, 'sine', 0.04, 0.02)
  }

  semaforo(verde: boolean) {
    // rosso: un tocco di legno, corto e tondo; verde: lo stesso un'ottava sopra, con la quinta, che resta nell'aria.
    // Piano e con l'attacco morbido: è un segnale, non deve coprire i motori né pungere in cuffia
    const f = verde ? 659 : 330
    this.nota(f, verde ? 0.8 : 0.28, 'sine', 0.12, 0, undefined, undefined, 0.02)
    this.nota(f * 2, verde ? 0.4 : 0.1, 'sine', 0.025, 0, undefined, undefined, 0.02)
    if (verde) this.nota(f * 1.5, 0.7, 'sine', 0.05, 0.015, undefined, undefined, 0.03)
  }

  arrivo() {
    // quattro note che salgono e si posano su un accordo, come un vibrafono: fondamentale, un'ottava appena e il tocco
    ;[392, 523, 659, 784].forEach((f, i) => this.vibra(f, i * 0.12, 0.13, 1.1))
    ;[523, 659, 784, 1046].forEach((f, i) => this.vibra(f, 0.52 + i * 0.012, 0.11, 2.4))
  }

  private vibra(f: number, fra: number, vol: number, dura: number) {
    this.nota(f, dura, 'sine', vol, fra)
    this.nota(f * 2, dura * 0.5, 'sine', vol * 0.22, fra)
    this.nota(f * 4, 0.09, 'sine', vol * 0.16, fra)
  }

  private graffio: { g: GainNode; bp: BiquadFilterNode } | null = null
  /** Lamiera che gratta sulla transenna: un rumore continuo che dura finché si tocca (da chiamare a ogni passo). */
  struscia(forza: number, v: number) {
    const ctx = this.ctx
    if (!ctx || !this.pronto) return
    if (!this.graffio) {
      const s = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = this.bianco; s.loop = true; bp.type = 'bandpass'; bp.Q.value = 1.4; g.gain.value = 0
      s.connect(bp).connect(g).connect(this.gioco); s.start(); this.graffio = { g, bp }
    }
    const t = ctx.currentTime, { g, bp } = this.graffio
    bp.frequency.setTargetAtTime(900 + v * 55 + Math.random() * 500, t, 0.03)
    g.gain.cancelScheduledValues(t)
    g.gain.setTargetAtTime(forza * Math.min(1, v / 22) * (0.16 + Math.random() * 0.1), t, 0.02)
    g.gain.setTargetAtTime(0, t + 0.07, 0.05)
  }

  /** Botta contro la transenna: tonfo basso, poi i tubi e i piedi di ferro che sbatacchiano. */
  transenna(forza: number) {
    const ctx = this.ctx
    if (!ctx || !this.pronto) return
    const t = ctx.currentTime, f = Math.max(0.08, Math.min(1, forza))
    if (t - this.ultimoUrto < 0.07) return
    this.ultimoUrto = t
    const soffio = (q: number, tipo: BiquadFilterType, freq: number, Q: number, vol: number, dura: number) => {
      const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = this.bianco; b.type = tipo; b.frequency.value = freq; b.Q.value = Q
      g.gain.setValueAtTime(vol, q); g.gain.exponentialRampToValueAtTime(0.001, q + dura)
      s.connect(b).connect(g).connect(this.gioco); s.start(q, Math.random()); s.stop(q + dura + 0.02)
    }
    soffio(t, 'lowpass', 260 + f * 900, 0.7, 0.35 + f * 0.65, 0.1 + f * 0.16)
    this.nota(74 - f * 22, 0.16 + f * 0.16, 'sine', 0.55 * f, 0, this.gioco, t)
    // la plastica del paraurti che scricchiola
    for (let k = 0; k < f * 6; k++) soffio(t + 0.01 + k * (0.014 + Math.random() * 0.02), 'bandpass', 800 + Math.random() * 1600, 2.5, 0.34 * f, 0.045)
    // il ferro: colpetti sempre più radi e più piano
    for (let k = 0, q = t + 0.05; k < 3 + f * 7; k++, q += 0.03 + Math.random() * 0.05 + k * 0.006) {
      const v = f * 0.13 * Math.exp(-k * 0.3), tubo = 420 + Math.random() * 380
      this.nota(tubo, 0.09, 'sine', v, 0, this.gioco, q); this.nota(tubo * 2.76, 0.05, 'sine', v * 0.6, 0, this.gioco, q)
    }
  }

  /** Contro le gomme o la paglia: un colpo sordo che si spegne subito, la gomma che rimbalza o la paglia che fruscia. */
  riparo(forza: number, paglia: boolean) {
    const ctx = this.ctx
    if (!ctx || !this.pronto) return
    const t = ctx.currentTime, f = Math.max(0.08, Math.min(1, forza))
    if (t - this.ultimoUrto < 0.07) return
    this.ultimoUrto = t
    const soffio = (q: number, tipo: BiquadFilterType, freq: number, Q: number, vol: number, dura: number) => {
      const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = this.bianco; b.type = tipo; b.frequency.value = freq; b.Q.value = Q
      g.gain.setValueAtTime(vol, q); g.gain.exponentialRampToValueAtTime(0.001, q + dura)
      s.connect(b).connect(g).connect(this.gioco); s.start(q, Math.random()); s.stop(q + dura + 0.02)
    }
    soffio(t, 'lowpass', 160 + f * 320, 0.8, 0.45 + f * 0.6, 0.12 + f * 0.12)
    this.nota(58 - f * 14, 0.18 + f * 0.12, 'sine', 0.7 * f, 0, this.gioco, t)
    if (paglia) for (let k = 0; k < 2 + f * 5; k++) soffio(t + 0.02 + k * 0.03, 'bandpass', 2400 + Math.random() * 2600, 0.9, 0.12 * f, 0.09)
    // la gomma: un secondo colpo più piano, quando la pila torna indietro
    else this.nota(70, 0.12, 'sine', 0.25 * f, 0, this.gioco, t + 0.11 + Math.random() * 0.03)
  }

  /** Urto: colpo di lamiera (modi inarmonici), botta sorda se è forte, sfregamento. forza 0 … 1. */
  urto(forza: number, ora?: number, lamiera = false) {
    const ctx = this.ctx
    if (!ctx || !this.pronto) return
    const t = ora ?? ctx.currentTime
    // gli urti a raffica (strisciando sulla transenna) non si sommano: uno ogni 90 ms
    if (t - this.ultimoUrto < 0.09) return
    this.ultimoUrto = t
    const f = Math.max(0.05, Math.min(1, forza))
    const base = 150 + Math.random() * 90
    ;[[1, 0.34, 0.16], [2.31, 0.2, 0.12], [3.87, 0.12, 0.09], [5.43, 0.06, 0.05]].forEach(([r, g, d]) =>
      this.nota(base * r * (1 + (Math.random() - 0.5) * 0.04), d + f * 0.12, 'sine', g * f * 0.5, 0, this.gioco, t))
    // fra due auto: lo scricchiolio della plastica che cede, a scatti, e se è forte i vetri dei fari
    if (lamiera && f > 0.15) for (let k = 0; k < 3 + f * 5; k++) {
      const q = t + k * (0.018 + Math.random() * 0.03), s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), v = ctx.createGain(), vetro = f > 0.5 && k > 3
      s.buffer = this.bianco; b.type = 'bandpass'; b.frequency.value = vetro ? 4200 + Math.random() * 2600 : 700 + Math.random() * 1500; b.Q.value = vetro ? 9 : 2.5
      v.gain.setValueAtTime((vetro ? 0.22 : 0.4) * f, q); v.gain.exponentialRampToValueAtTime(0.001, q + (vetro ? 0.09 : 0.045))
      s.connect(b).connect(v).connect(this.gioco); s.start(q, Math.random()); s.stop(q + 0.12)
    }
    // il peso della botta: un tonfo che scende di tono, non una nota ferma
    this.tonfo(t, 96, 44, 0.16 + f * 0.16, 0.7 * f)
    const src = ctx.createBufferSource(); src.buffer = this.bianco
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(600 + f * 1900, t); lp.frequency.exponentialRampToValueAtTime(220, t + 0.2)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.15 + f * 0.35, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.12 + f * 0.15)
    src.connect(lp).connect(g).connect(this.gioco)
    src.start(t, Math.random()); src.stop(t + 0.4)
  }
}
