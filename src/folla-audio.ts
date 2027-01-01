// Il suono del pubblico, tutto sintetizzato: il brusio della gente che aspetta, l'applauso e il boato quando passi,
// più forti all'arrivo; e il campanile vicino, che batte le ore. Usa il contesto e i rumori di audio.ts (BusMeteo,
// collegato con Audio.suAvvio) e passa dal bus dell'ambienza: si attenua in pausa e tace con il muto.
// gente.ts dice quanta gente c'è vicino alla telecamera e quanto è forte la festa (più vicino all'arrivo, più forte).

import type { BusMeteo } from './audio'

/** Un applauso di folla sentito da qualche metro: centinaia di mani al secondo, ognuna morbida e quasi tutte lontane, sopra un
 *  fruscio che le lega. Se sono poche e secche non sembra una folla: scoppietta. Si ripete senza cuciture. */
function applauso(ctx: BaseAudioContext, secondi = 4, mani = 520) {
  const sr = ctx.sampleRate, n = Math.floor(sr * secondi), b = ctx.createBuffer(2, n, sr)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c)
    for (let k = 0; k < mani * secondi; k++) {
      // le vicine sono poche: la forza scende in fretta. Il battito sale in 3 ms e si spegne in una ventina
      const t0 = Math.floor(Math.random() * n), forza = 0.15 + 0.5 * Math.random() ** 3, sale = sr * 0.003, cala = sr * (0.012 + Math.random() * 0.014), lisc = 0.12 + Math.random() * 0.2, lungo = Math.floor(cala * 3)
      let y = 0
      for (let i = 0; i < lungo; i++) {
        y += (Math.random() * 2 - 1 - y) * lisc
        d[(t0 + i) % n] += y * forza * Math.min(1, i / sale) * Math.exp(-i / cala)
      }
    }
    // tutti allo stesso livello medio, e le punte arrotondate invece che lasciate scattare
    let m = 0
    for (let i = 0; i < n; i++) m += d[i] * d[i]
    m = Math.sqrt(m / n)
    for (let i = 0; i < n; i++) d[i] = Math.tanh((d[i] / m) * 0.45) * 0.2
  }
  return b
}

export class SuonoFolla {
  private bus: BusMeteo | null = null
  private brusio: GainNode | null = null
  private mani: GainNode | null = null
  private boato: GainNode | null = null
  private campaneG: GainNode | null = null
  private vicini = 0
  private festa = 0
  private arrivati = false
  private daQuando = 0

  /** Da chiamare una volta, quando audio.ts è pronto. */
  collega(bus: BusMeteo) {
    if (this.bus) return
    this.bus = bus
    const ctx = bus.ctx
    const gain = (v: number) => { const g = ctx.createGain(); g.gain.value = v; return g }
    const filtro = (tipo: BiquadFilterType, f: number, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = tipo; n.frequency.value = f; n.Q.value = q; return n }
    const loop = (buf: AudioBuffer, ritmo: number) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = ritmo; s.start(0, Math.random() * buf.duration); return s }
    const lfo = (f: number, quanto: number, dove: AudioParam) => { const o = ctx.createOscillator(); o.frequency.value = f; o.start(); o.connect(gain(quanto)).connect(dove) }

    // brusio: tre «formanti» di voce sul rumore, ognuna che va e viene al ritmo delle sillabe
    this.brusio = gain(0)
    for (const [f, q, v, r] of [[380, 1.6, 0.55, 3.1], [950, 2.2, 0.35, 4.3], [2300, 2.6, 0.14, 5.2]]) {
      const g = gain(v)
      loop(bus.bianco, 0.6 + Math.random() * 0.2).connect(filtro('bandpass', f, q)).connect(g).connect(this.brusio)
      lfo(r, v * 0.45, g.gain); lfo(r * 0.37, v * 0.3, g.gain)
    }
    this.brusio.connect(filtro('lowpass', 3200)).connect(bus.ambiente)

    // le mani: l'applauso registrato qui sopra, letto a due velocità per non sentire il giro
    this.mani = gain(0)
    const ap = applauso(ctx)
    for (const r of [1, 0.93]) loop(ap, r).connect(filtro('highpass', 350)).connect(filtro('lowpass', 3000, 0.5)).connect(gain(0.6)).connect(this.mani)
    this.mani.connect(bus.ambiente)

    // il boato quando l'auto passa davanti: un «oooh» largo di tante voci
    this.boato = gain(0)
    const vocale = filtro('bandpass', 620, 1.1)
    loop(bus.marrone, 1.3).connect(vocale).connect(gain(1.2)).connect(this.boato)
    loop(bus.bianco, 0.5).connect(filtro('bandpass', 1150, 2)).connect(gain(0.25)).connect(this.boato)
    lfo(0.45, 120, vocale.frequency)
    this.boato.connect(bus.ambiente)

    // le campane: da lontano (passa-basso) e con l'eco delle case
    this.campaneG = gain(0.16)
    const eco = ctx.createDelay(1), ritorno = gain(0.38), scuro = filtro('lowpass', 1800)
    eco.delayTime.value = 0.23
    this.campaneG.connect(filtro('lowpass', 4200)).connect(bus.ambiente)
    this.campaneG.connect(eco).connect(scuro).connect(ritorno).connect(eco)
    ritorno.connect(bus.ambiente)
    this.applica()
  }

  /** vicini = 0 … 1 quanta gente c'è attorno alla telecamera; festa = 0 … 1 dopo il traguardo, già attenuata con la distanza. */
  aggiorna(vicini: number, festa: number) {
    this.vicini = vicini; this.festa = festa
    if (festa > 0.05 && !this.arrivati) this.daQuando = this.bus?.ctx.currentTime ?? 0
    this.arrivati = festa > 0.05
    this.applica()
  }

  private applica() {
    if (!this.bus) return
    const t = this.bus.ctx.currentTime, v = this.vicini
    // l'applauso è pieno all'arrivo e dopo qualche secondo si calma: sotto il pannello dei risultati resta un fondo
    const f = this.festa * (0.3 + 0.7 * Math.exp(-Math.max(0, t - this.daQuando - 3) / 4))
    this.brusio!.gain.setTargetAtTime(0.05 + v * 0.22, t, 0.6)
    this.mani!.gain.setTargetAtTime(Math.min(0.6, v * v * 0.35 + f * 0.5), t, 0.35)
    this.boato!.gain.setTargetAtTime(Math.min(0.35, v * v * v * 0.25 + f * 0.18), t, 0.4)
  }

  /** Un rintocco: i parziali di una campana di bronzo (la «nota» è il secondo), ognuno che si spegne a suo tempo. */
  private rintocco(f: number, quando: number, forza: number, dove: AudioNode = this.campaneG!) {
    const ctx = this.bus!.ctx
    for (const [r, a, d] of [[0.5, 0.35, 4.5], [1, 0.5, 3.2], [1.183, 0.32, 2.6], [1.506, 0.22, 2], [2, 0.38, 1.7], [2.514, 0.16, 1.2], [2.662, 0.12, 1], [3.011, 0.1, 0.8], [4.166, 0.05, 0.5]]) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = f * r * (1 + (Math.random() - 0.5) * 0.002)
      g.gain.setValueAtTime(0, quando)
      g.gain.linearRampToValueAtTime(a * forza, quando + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0005, quando + d)
      o.connect(g).connect(dove)
      o.start(quando); o.stop(quando + d + 0.05)
    }
  }

  /** La voce di un campanile: tutto quello che suona passa da qui, e main.ts ne regola il volume con la distanza. */
  campanile(): GainNode | null {
    if (!this.bus) return null
    const g = this.bus.ctx.createGain()
    g.gain.value = 0
    g.connect(this.campaneG!)
    return g
  }

  /** Il campanile batte le ore: `n` rintocchi lenti, sulla nota di quella campana; `fra` = fra quanti secondi. */
  ore(n: number, nota: number, forza: number, dove?: AudioNode, fra = 0) {
    if (!this.bus || this.festa > 0) return
    const t0 = this.bus.ctx.currentTime + 0.1 + fra
    for (let k = 0; k < n; k++) this.rintocco(nota, t0 + k * 1.7, forza, dove)
  }

  /** I quarti: per ogni quarto passato un «din-don» sulle due campane piccole (più acute della campana delle ore). */
  quarti(q: number, nota: number, dove?: AudioNode, fra = 0) {
    if (!this.bus || this.festa > 0) return
    const t0 = this.bus.ctx.currentTime + 0.1 + fra
    for (let k = 0; k < q; k++) { this.rintocco(nota * 1.498, t0 + k * 2.4, 0.7, dove); this.rintocco(nota * 1.26, t0 + k * 2.4 + 0.75, 0.7, dove) }
  }

  /** A distesa (mezzogiorno): tre campane che oscillano ognuna col suo ritmo, per `dura` secondi, con un attacco e una coda. */
  distesa(nota: number, dura: number, dove?: AudioNode, fra = 0) {
    if (!this.bus || this.festa > 0) return
    const t0 = this.bus.ctx.currentTime + 0.1 + fra
    ;[[1, 2.1], [1.26, 1.75], [1.498, 1.45]].forEach(([r, periodo], i) => {
      for (let t = i * 0.6 + Math.random() * 0.4; t < dura; t += periodo * (1 + (Math.random() - 0.5) * 0.05)) {
        const forza = Math.min(1, t / 6, (dura - t) / 8) * (0.55 + 0.1 * Math.random())
        if (forza > 0.02) this.rintocco(nota * r, t0 + t, forza, dove)
      }
    })
  }

  /** Un fuoco d'artificio fra `fra` secondi, sentito da lontano: un tonfo ovattato che si apre piano e rotola fra i monti. */
  scoppio(fra: number, forza: number) {
    if (!this.bus) return
    const { ctx, marrone, ambiente } = this.bus, t = ctx.currentTime + fra
    for (const [f, vol, dopo, sale, dura] of [[120, 0.5, 0, 0.05, 0.9], [85, 0.2, 0.45, 0.25, 1.6]]) {
      const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = marrone; s.loop = true; q.type = 'lowpass'; q.frequency.value = f
      g.gain.setValueAtTime(0, t + dopo); g.gain.linearRampToValueAtTime(vol * forza, t + dopo + sale); g.gain.exponentialRampToValueAtTime(0.0005, t + dopo + dura)
      s.connect(q).connect(g).connect(ambiente)
      s.start(t + dopo, Math.random()); s.stop(t + dopo + dura + 0.05)
    }
  }
}

export const suonoFolla = new SuonoFolla()
