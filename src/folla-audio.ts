// Il suono del pubblico, tutto sintetizzato: il brusio della gente che aspetta, l'applauso e il boato quando passi,
// e all'arrivo la festa con le campane della chiesa vicina. Usa il contesto e i rumori di audio.ts (BusMeteo,
// collegato con Audio.suAvvio) e passa dal bus dell'ambienza: si attenua in pausa e tace con il muto.
// gente.ts dice quanta gente c'è vicino alla telecamera e quanto è forte la festa (più vicino all'arrivo, più forte).

import type { BusMeteo } from './audio'

/** Un applauso di folla: tanti battiti di mani brevi, a caso, ognuno con il suo timbro. Si ripete senza cuciture. */
function applauso(ctx: BaseAudioContext, secondi = 4, mani = 70) {
  const sr = ctx.sampleRate, n = Math.floor(sr * secondi), b = ctx.createBuffer(2, n, sr)
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c)
    for (let k = 0; k < mani * secondi; k++) {
      const t0 = Math.floor(Math.random() * n), forza = 0.25 + Math.random() * 0.75, durata = Math.floor(sr * (0.006 + Math.random() * 0.01))
      // un battito: rumore che si spegne subito, appena «colorato» dal passa-basso a un polo
      let y = 0
      const lisc = 0.25 + Math.random() * 0.5
      for (let i = 0; i < durata * 3; i++) {
        y += (Math.random() * 2 - 1 - y) * lisc
        d[(t0 + i) % n] += y * forza * Math.exp(-i / durata)
      }
    }
    let m = 0
    for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i]))
    for (let i = 0; i < n; i++) d[i] /= m * 1.6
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
  private suonate = false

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
    for (const r of [1, 0.93]) loop(ap, r).connect(filtro('highpass', 500)).connect(filtro('peaking', 2200, 0.8)).connect(gain(0.6)).connect(this.mani)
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
    if (festa > 0.05 && !this.suonate) { this.suonate = true; this.campane() }
    if (festa === 0) this.suonate = false
    this.applica()
  }

  private applica() {
    if (!this.bus) return
    const t = this.bus.ctx.currentTime, v = this.vicini, f = this.festa
    this.brusio!.gain.setTargetAtTime(0.05 + v * 0.22, t, 0.6)
    this.mani!.gain.setTargetAtTime(Math.min(0.75, v * v * 0.55 + f * 0.6), t, 0.35)
    this.boato!.gain.setTargetAtTime(Math.min(0.35, v * v * v * 0.25 + f * 0.18), t, 0.4)
  }

  /** Un rintocco: i parziali di una campana di bronzo (la «nota» è il secondo), ognuno che si spegne a suo tempo. */
  private rintocco(f: number, quando: number, forza: number) {
    const ctx = this.bus!.ctx
    for (const [r, a, d] of [[0.5, 0.35, 4.5], [1, 0.5, 3.2], [1.183, 0.32, 2.6], [1.506, 0.22, 2], [2, 0.38, 1.7], [2.514, 0.16, 1.2], [2.662, 0.12, 1], [3.011, 0.1, 0.8], [4.166, 0.05, 0.5]]) {
      const o = ctx.createOscillator(), g = ctx.createGain()
      o.frequency.value = f * r * (1 + (Math.random() - 0.5) * 0.002)
      g.gain.setValueAtTime(0, quando)
      g.gain.linearRampToValueAtTime(a * forza, quando + 0.004)
      g.gain.exponentialRampToValueAtTime(0.0005, quando + d)
      o.connect(g).connect(this.campaneG!)
      o.start(quando); o.stop(quando + d + 0.05)
    }
  }

  /** Il campanile batte le ore: `n` rintocchi lenti, sulla nota di quella campana. */
  ore(n: number, nota: number, forza: number) {
    if (!this.bus || this.festa > 0) return
    const t0 = this.bus.ctx.currentTime + 0.1
    for (let k = 0; k < n; k++) this.rintocco(nota, t0 + k * 1.7, forza)
  }

  /** Lo scoppio di un fuoco d'artificio fra `fra` secondi: il colpo sordo e, dopo, il crepitio. */
  scoppio(fra: number, forza: number) {
    if (!this.bus) return
    const { ctx, marrone, bianco, ambiente } = this.bus, t = ctx.currentTime + fra
    for (const [buf, tipo, f, vol, dopo, dura] of [[marrone, 'lowpass', 190, 1.5, 0, 0.7], [bianco, 'bandpass', 3400, 0.1, 0.5, 1.1]] as const) {
      const s = ctx.createBufferSource(), q = ctx.createBiquadFilter(), g = ctx.createGain()
      s.buffer = buf; q.type = tipo; q.frequency.value = f
      g.gain.setValueAtTime(0, t + dopo); g.gain.linearRampToValueAtTime(vol * forza, t + dopo + (dopo ? 0.15 : 0.008)); g.gain.exponentialRampToValueAtTime(0.0005, t + dopo + dura)
      s.connect(q).connect(g).connect(ambiente)
      s.start(t + dopo, Math.random() * Math.max(0, buf.duration - dura - 0.1)); s.stop(t + dopo + dura + 0.05)
    }
  }

  /** Campane a festa: tre campane che si rincorrono per una ventina di secondi, sempre un po' fuori tempo. */
  private campane() {
    if (!this.bus) return
    const t0 = this.bus.ctx.currentTime + 0.8, note = [392, 330, 262]
    let t = t0
    for (let k = 0; t < t0 + 22; k++) {
      const n = note[k % 3], piano = Math.min(1, (t - t0) / 3) * Math.min(1, (t0 + 22 - t) / 5)
      this.rintocco(n, t, 0.5 + 0.5 * piano)
      t += 0.62 + (Math.random() - 0.5) * 0.12
    }
  }
}

export const suonoFolla = new SuonoFolla()
