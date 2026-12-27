// Il suono del meteo: pioggia (fruscio filtrato più il picchiettio delle gocce), vento leggero con la neve
// e i tuoni del temporale. Usa il contesto e i rumori già pronti di audio.ts (BusMeteo): non crea un
// secondo AudioContext e passa dal bus dell'ambienza, così si attenua in pausa e tace con il muto.

import type { BusMeteo } from './audio'

export type SuonoMeteo = 'niente' | 'pioggia' | 'neve'

export class SuonoPioggia {
  private bus: BusMeteo | null = null
  private uscita: GainNode | null = null
  private pioggia: GainNode | null = null
  private vento: GainNode | null = null
  private tipo: SuonoMeteo = 'niente'
  private vol = 1

  /** Da chiamare una volta, quando audio.ts è pronto (Audio.suAvvio). */
  collega(bus: BusMeteo) {
    if (this.bus) return
    this.bus = bus
    const ctx = bus.ctx
    const gain = (v: number) => { const g = ctx.createGain(); g.gain.value = v; return g }
    const filtro = (tipo: BiquadFilterType, f: number, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = tipo; n.frequency.value = f; n.Q.value = q; return n }
    const loop = (buf: AudioBuffer, ritmo: number) => {
      const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = ritmo; s.start(); return s
    }
    this.uscita = gain(0)
    this.uscita.connect(bus.ambiente)

    // pioggia: rumore bianco tra 500 Hz e 7 kHz (il fruscio) più un rumore più cupo (l'acqua sui tetti)
    this.pioggia = gain(0)
    loop(bus.bianco, 1).connect(filtro('highpass', 500)).connect(filtro('lowpass', 7000)).connect(gain(0.32)).connect(this.pioggia)
    loop(bus.marrone, 0.9).connect(filtro('lowpass', 900)).connect(gain(0.5)).connect(this.pioggia)
    // le gocce vicine: lo stesso rumore letto più piano e passato da un filtro stretto, che «picchietta»
    const gocce = gain(0)
    loop(bus.bianco, 0.37).connect(filtro('bandpass', 3200, 6)).connect(gocce).connect(this.pioggia)
    const lfo = ctx.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 13.7; lfo.start()
    const lfoG = gain(0.35); lfo.connect(lfoG).connect(gocce.gain)
    this.pioggia.connect(this.uscita)

    // neve: solo un vento basso che va e viene
    this.vento = gain(0)
    const raffiche = gain(0.06)
    loop(bus.marrone, 0.6).connect(filtro('lowpass', 420)).connect(raffiche).connect(this.vento)
    const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.09; lfo2.start()
    const lfo2G = gain(0.04); lfo2.connect(lfo2G).connect(raffiche.gain)
    this.vento.connect(this.uscita)
    this.applica()
  }

  /** Quale suono: si può chiamare anche prima che l'audio sia pronto. */
  avvia(tipo: SuonoMeteo) { this.tipo = tipo; this.applica() }
  ferma() { this.avvia('niente') }
  volume(v: number) { this.vol = Math.max(0, Math.min(1, v)); this.applica() }

  /** Un tuono lontano: rombo cupo che sale e si spegne piano. */
  tuono(forza = 1) {
    const b = this.bus, u = this.uscita
    if (!b || !u || this.tipo !== 'pioggia') return
    const ctx = b.ctx, t = ctx.currentTime
    const s = ctx.createBufferSource(); s.buffer = b.marrone; s.playbackRate.value = 0.5 + Math.random() * 0.2
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160 + forza * 220
    const g = ctx.createGain()
    const durata = 3 + forza * 3
    g.gain.setValueAtTime(0, t)
    g.gain.linearRampToValueAtTime(0.9 * forza, t + 0.15 + (1 - forza) * 0.5)
    g.gain.setTargetAtTime(0, t + 0.8, durata / 4)
    s.connect(f).connect(g).connect(u)
    s.start(t, Math.random()); s.stop(t + durata + 1)
  }

  private applica() {
    if (!this.bus || !this.uscita || !this.pioggia || !this.vento) return
    const t = this.bus.ctx.currentTime
    this.uscita.gain.setTargetAtTime(this.tipo === 'niente' ? 0 : this.vol, t, 0.6)
    this.pioggia.gain.setTargetAtTime(this.tipo === 'pioggia' ? 0.5 : 0, t, 0.6)
    this.vento.gain.setTargetAtTime(this.tipo === 'neve' ? 1 : 0, t, 0.6)
  }
}
