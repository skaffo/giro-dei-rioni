// Suoni sintetizzati con WebAudio: motore, gomme, urti, campanella delle porte, semaforo.
// Niente file audio da scaricare.

import { memoria } from './memoria'

export class Audio {
  private ctx: AudioContext | null = null
  private master!: GainNode
  private motore!: { o1: OscillatorNode; o2: OscillatorNode; filtro: BiquadFilterNode; gain: GainNode }
  private gomme!: { gain: GainNode; filtro: BiquadFilterNode }
  private rumore!: AudioBuffer
  muto = memoria.leggi('giro.muto') === '1'

  avvia() {
    if (this.ctx) { this.ctx.resume(); return }
    const ctx = (this.ctx = new AudioContext())
    this.master = ctx.createGain()
    this.master.gain.value = this.muto ? 0 : 0.6
    const comp = ctx.createDynamicsCompressor()
    this.master.connect(comp).connect(ctx.destination)

    // rumore bianco riutilizzabile
    this.rumore = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const d = this.rumore.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1

    // motore: due onde un po' stonate, filtrate
    const o1 = ctx.createOscillator(); o1.type = 'sawtooth'
    const o2 = ctx.createOscillator(); o2.type = 'square'
    const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.Q.value = 3
    const gain = ctx.createGain(); gain.gain.value = 0
    const g2 = ctx.createGain(); g2.gain.value = 0.35
    o1.connect(filtro); o2.connect(g2).connect(filtro)
    filtro.connect(gain).connect(this.master)
    o1.start(); o2.start()
    this.motore = { o1, o2, filtro, gain }

    // gomme che stridono
    const src = ctx.createBufferSource(); src.buffer = this.rumore; src.loop = true
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 6
    const gg = ctx.createGain(); gg.gain.value = 0
    src.connect(bp).connect(gg).connect(this.master); src.start()
    this.gomme = { gain: gg, filtro: bp }
  }

  alterna() {
    this.muto = !this.muto
    memoria.scrivi('giro.muto', this.muto ? '1' : '0')
    if (this.ctx) this.master.gain.setTargetAtTime(this.muto ? 0 : 0.6, this.ctx.currentTime, 0.05)
  }

  aggiorna(giri: number, gas: number, slittamento: number, acceso: boolean) {
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime
    const f = giri / 60 * 2 // quattro cilindri: due scoppi per giro
    this.motore.o1.frequency.setTargetAtTime(f, t, 0.03)
    this.motore.o2.frequency.setTargetAtTime(f * 0.5 * 1.01, t, 0.03)
    this.motore.filtro.frequency.setTargetAtTime(300 + gas * 1400 + giri * 0.15, t, 0.05)
    this.motore.gain.gain.setTargetAtTime(acceso ? 0.11 + gas * 0.09 : 0, t, 0.08)
    this.gomme.gain.gain.setTargetAtTime(Math.max(0, slittamento - 0.15) * 0.35, t, 0.05)
    this.gomme.filtro.frequency.setTargetAtTime(1100 + slittamento * 700, t, 0.1)
  }

  private nota(freq: number, durata: number, tipo: OscillatorType, vol: number, ritardo = 0) {
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime + ritardo
    const o = ctx.createOscillator(); o.type = tipo; o.frequency.value = freq
    const g = ctx.createGain()
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(vol, t + 0.01)
    g.gain.exponentialRampToValueAtTime(0.0001, t + durata)
    o.connect(g).connect(this.master)
    o.start(t); o.stop(t + durata + 0.05)
  }

  campanella() {
    this.nota(1318, 1.2, 'sine', 0.25)
    this.nota(1976, 0.9, 'sine', 0.12)
    this.nota(2637, 0.6, 'sine', 0.06, 0.02)
  }

  semaforo(verde: boolean) {
    this.nota(verde ? 880 : 440, verde ? 0.6 : 0.25, 'square', 0.12)
  }

  arrivo() {
    ;[523, 659, 784, 1046].forEach((f, i) => this.nota(f, 0.5, 'triangle', 0.18, i * 0.11))
  }

  urto(forza: number) {
    const ctx = this.ctx
    if (!ctx) return
    const t = ctx.currentTime
    const src = ctx.createBufferSource(); src.buffer = this.rumore
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500 + forza * 1500
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.25 + forza * 0.5, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.25 + forza * 0.2)
    src.connect(lp).connect(g).connect(this.master)
    src.start(t, Math.random()); src.stop(t + 0.6)
    this.nota(140 + Math.random() * 60, 0.3, 'triangle', 0.2 * forza)
  }
}
