// Comandi da tastiera, gamepad e schermo touch, riuniti in un solo stato.
// Sul telefono lo sterzo si sceglie tra tre modi (salvati in memoria): pulsanti, trascinamento e inclinazione.

import type { Comandi } from './fisica'
import { memoria } from './memoria'

export type ModoSterzo = 'pulsanti' | 'trascina' | 'inclina'
type Tasto = 'sx' | 'dx' | 'gas' | 'freno' | 'mano'
export const MODI_STERZO: ModoSterzo[] = ['pulsanti', 'trascina', 'inclina']
export const NOMI_STERZO: Record<ModoSterzo, string> = { pulsanti: 'Pulsanti', trascina: 'Trascina il dito', inclina: 'Inclina il telefono' }

/** Telefono o tablet: dito come puntatore principale. */
export const tocco = () => matchMedia('(pointer: coarse)').matches
/** Telefono vero e proprio (non tablet): schermo piccolo sul lato corto. */
export const telefono = () => tocco() && Math.min(screen.width, screen.height) <= 600

/** Schermo intero dove il browser lo permette (dentro un iframe spesso no: allora il pulsante non c'è). */
export function schermoInteroPossibile() {
  const d = document as Document & { webkitFullscreenEnabled?: boolean }
  return !!(d.fullscreenEnabled || d.webkitFullscreenEnabled)
}
export async function alternaSchermoIntero(): Promise<boolean> {
  const d = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> }
  const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> }
  try {
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      await (d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.())
      return false
    }
    await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen?.())
    // a schermo intero si prova anche a fissare l'orizzontale (Android); se non si può, pazienza
    const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }
    o?.lock?.('landscape').catch(() => {})
    return true
  } catch (e) {
    console.info('Schermo intero non disponibile qui', e)
    return false
  }
}

export class Ingressi {
  private tasti = new Set<string>()
  private touch: Record<Tasto, boolean> = { sx: false, dx: false, gas: false, freno: false, mano: false }
  /** Dita sullo schermo: quale comando tiene ciascuna (si può scivolare da un pulsante all'altro). */
  private dita = new Map<number, Tasto | 'trascina' | 'schermo'>()
  private trascina = { id: -1, x0: 0, valore: 0 }
  private inclinazione = 0
  /** l'inclinazione appena letta: `leggi` ci arriva piano, sempre allo stesso modo, ogni quanto il sensore scriva */
  private inclinata = 0
  private pedali = { gas: 0, freno: 0 }
  /** l'inclinazione com'è letta e quella tenuta per «dritto» (calibra) */
  private grezza = 0
  private dritto = 0
  /** il sensore ha mandato almeno una lettura: finché tace restano i pulsanti, così non si resta mai senza comandi */
  private sensore = false
  private sterzoLiscio = 0
  private el: HTMLElement | null = null
  private inAscolto = false
  modoSterzo: ModoSterzo = MODI_STERZO.includes(memoria.leggi('giro.sterzo') as ModoSterzo) ? (memoria.leggi('giro.sterzo') as ModoSterzo) : 'pulsanti'
  /** Sensibilità dello sterzo touch: 0,7 dolce, 1 normale, 1,35 pronta. */
  sensibilità = Number(memoria.leggi('giro.sensibilita')) || 1
  /** Azioni una tantum (ricomincia, cambia vista…) */
  onAzione: (a: 'ricomincia' | 'vista' | 'pausa' | 'audio' | 'strada' | 'radio' | 'clacson') => void = () => {}
  touchAttivo = false
  /** Guida col telefono: si sterza inclinando, il gas va da solo, un dito sullo schermo frena, due tirano il freno a mano. */
  get senzaPulsanti() { return this.touchAttivo && this.modoSterzo === 'inclina' && this.sensore && memoria.leggi('giro.pedali') !== '1' }
  /** gas automatico: il pulsante del gas sparisce, resta il freno */
  private gasAuto = false

  constructor() {
    addEventListener('keydown', (e) => {
      if (e.repeat) return
      this.tasti.add(e.code)
      if (e.code === 'KeyR') this.onAzione('ricomincia')
      if (e.code === 'KeyC') this.onAzione('vista')
      if (e.code === 'Escape' || e.code === 'KeyP') this.onAzione('pausa')
      if (e.code === 'KeyM') this.onAzione('audio')
      if (e.code === 'KeyN') this.onAzione('radio')
      if (e.code === 'KeyH') this.onAzione('clacson')
      if (e.code === 'KeyT' || e.code === 'Backspace') this.onAzione('strada')
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
    })
    addEventListener('keyup', (e) => this.tasti.delete(e.code))
    addEventListener('blur', () => { this.tasti.clear(); this.lasciaTutto() })
    if (tocco()) document.documentElement.classList.add('tocco')
    bloccaGesti()

    // le dita si seguono sulla finestra: un dito che scivola fuori da un pulsante lo lascia,
    // uno che entra nel pulsante vicino lo prende (dal ◀ al ▶ senza staccare)
    const opz = { passive: false }
    addEventListener('pointerdown', (e) => this.dito(e, true), opz)
    addEventListener('pointermove', (e) => this.dito(e, false), opz)
    addEventListener('pointerup', (e) => this.lascia(e.pointerId))
    addEventListener('pointercancel', (e) => this.lascia(e.pointerId))
    if (this.modoSterzo === 'inclina') this.ascoltaInclinazione()
    // iPhone chiede il permesso a ogni apertura della pagina, e solo dentro un tocco: al primo clic, finché il sensore tace
    addEventListener('click', () => { if (this.modoSterzo === 'inclina' && !this.sensore) void this.permessoInclinazione() }, true)
  }

  /** Aggiorna i pulsanti a schermo secondo come si guida. */
  vesti() {
    if (!this.el) return
    const modo = this.modoSterzo === 'inclina' && !this.sensore ? 'pulsanti' : this.modoSterzo
    this.el.className = `touch sterzo-${modo}${this.gasAuto ? ' gas-auto' : ''}${this.senzaPulsanti ? ' libero' : ''}${this.leggeri ? ' leggeri' : ''}${this.clacson ? ' con-clacson' : ''}`
    const g = document.querySelector('.guida .g-sterzo'), k = document.querySelector('.guida .g-pedali'), { sterzo, pedali } = this.spiega()
    if (g && k) { g.textContent = sterzo; k.innerHTML = pedali }
  }
  /** Le due righe della guida, secondo come si guida. */
  private spiega() {
    const inclina = this.modoSterzo === 'inclina' && this.sensore
    return { sterzo: this.modoSterzo === 'trascina' ? 'Trascina qui il dito per sterzare' : inclina ? 'Inclina il telefono per sterzare' : 'Tieni premuto per sterzare',
      pedali: this.senzaPulsanti ? 'Il gas va da solo e si alza prima delle curve<br>Un dito sullo schermo frena, due tirano il freno a mano' : this.gasAuto ? 'Il gas va da solo<br>▼ frena e fa retromarcia' : 'Tieni giù ▲ per il gas<br>▼ frena e fa retromarcia' }
  }
  /** Come si tiene il telefono adesso diventa «dritto» (al via), fino a una quindicina di gradi. */
  calibra() {
    this.dritto = Math.max(-0.6, Math.min(0.6, this.grezza))
    // al via i comandi si vedono pieni; dopo qualche secondo si fanno trasparenti e coprono meno la strada (tornano pieni sotto il dito)
    clearTimeout(this.tLeggeri); this.leggeri = false; this.vesti()
    if (memoria.leggi('giro.comandi-leggeri') !== '0') this.tLeggeri = setTimeout(() => { this.leggeri = true; this.vesti() }, 5000)
  }
  private leggeri = false
  /** c'è un clacson montato: allora si vede il suo pulsante */
  clacson = false
  private tLeggeri = 0

  /** Pulsanti a schermo: sterzo a sinistra, pedali a destra (o al contrario per i mancini), lontani dai bordi. */
  creaTouch(contenitore: HTMLElement, gasAuto = false) {
    const el = document.createElement('div')
    this.gasAuto = gasAuto
    el.innerHTML = `
      <div class="gruppo sinistra">
        <button data-k="sx" aria-label="Sinistra">◀</button>
        <button data-k="dx" aria-label="Destra">▶</button>
        <div class="pad" aria-hidden="true"><i></i><span>◀ trascina ▶</span></div>
        </div>
      <div class="livella" aria-hidden="true"><i></i></div><div class="frenando" aria-hidden="true">Freno</div>
      <div class="gruppo destra">
        <button data-k="mano" class="piccolo" aria-label="Freno a mano">⤒<small>mano</small></button>
        <button data-k="freno" class="freno" aria-label="Freno e retromarcia">▼<small>freno</small></button>
        <button data-k="gas" class="gas" aria-label="Gas">▲<small>gas</small></button>
      </div>
      <button class="clacson-t" aria-label="Clacson"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h3l8-5v16l-8-5H3z" fill="currentColor"/><path d="M17 8q3 4 0 8M19.500 5.500q5 6.500 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>`
    contenitore.appendChild(el)
    this.el = el
    el.querySelector('.clacson-t')!.addEventListener('pointerdown', (e) => { e.preventDefault(); this.onAzione('clacson') })
    clearTimeout(this.tLeggeri); this.leggeri = false
    this.lasciaTutto()
    this.touchAttivo = true
    this.vesti()
    return el
  }

  /** Guida breve alle prime due partenze: etichette sopra i comandi, che se ne vanno al primo gas. */
  guida(contenitore: HTMLElement) {
    const volte = Number(memoria.leggi('giro.guida') || 0)
    if (volte >= 2 || new URLSearchParams(location.search).get('tutorial') === '0') return
    memoria.scrivi('giro.guida', String(volte + 1))
    const el = document.createElement('div')
    el.className = 'guida'
    const { sterzo, pedali } = this.spiega()
    const cl = contenitore.classList, porte = `<p class="g-porte">${cl.contains('rally') ? 'In alto le note del navigatore: 1 è la curva più stretta, 6 la più larga' : 'Passa sotto le porte dei luoghi per raccogliere le cartoline'}</p>`
    el.innerHTML = this.touchAttivo
      ? `<p class="g-sterzo">${sterzo}</p><p class="g-pedali">${pedali}</p>
         ${porte}`
      : `<p class="g-tasti"><kbd>↑</kbd> gas · <kbd>↓</kbd> freno e retro · <kbd>←</kbd><kbd>→</kbd> sterzo · <kbd>spazio</kbd> freno a mano · <kbd>C</kbd> vista · <kbd>R</kbd> riparti · <kbd>T</kbd> torna in strada · <kbd>N</kbd> radio</p>
         ${porte}`
    el.insertAdjacentHTML('beforeend', '<button class="g-salta" aria-label="Salta la guida">Ho capito ✕</button>')
    contenitore.appendChild(el)
    let fatto = false
    const via = () => { if (fatto) return; fatto = true; el.classList.add('via'); setTimeout(() => el.remove(), 700) }
    el.querySelector('.g-salta')!.addEventListener('click', () => { memoria.scrivi('giro.guida', '2'); via() })
    const controlla = () => {
      if (!el.isConnected || fatto) return
      if (this.touch.gas || this.gasAuto || this.senzaPulsanti || this.tasti.has('ArrowUp') || this.tasti.has('KeyW')) setTimeout(via, this.gasAuto || this.senzaPulsanti ? 6000 : 2500)
      else requestAnimationFrame(controlla)
    }
    controlla()
    setTimeout(via, 11000)
  }

  /** Sceglie il modo di sterzo (da chiamare in un tocco: su iOS l'inclinazione chiede il permesso). */
  async scegliSterzo(m: ModoSterzo): Promise<ModoSterzo> {
    if (m === 'inclina' && !(await this.permessoInclinazione())) m = this.modoSterzo === 'inclina' ? 'pulsanti' : this.modoSterzo
    this.modoSterzo = m
    memoria.scrivi('giro.sterzo', m)
    if (m === 'inclina') this.ascoltaInclinazione()
    this.vesti()
    this.lasciaTutto()
    return m
  }

  /** Vibrazione breve negli urti (Android; iOS non la offre al web). */
  vibra(forza: number) {
    if (!this.touchAttivo || forza < 0.25 || memoria.leggi('giro.vibra') === '0') return
    const ms = Math.round(12 + Math.min(1, forza) * 30)
    this.vibraFino = performance.now() + ms + 40
    try { navigator.vibrate?.(ms) } catch { /* niente vibrazione */ }
  }

  private vibraFino = 0
  private vibraPasso = 0
  /** La vibrazione della gara, oltre agli urti (impostazione «In gara», quella di partenza): il semaforo, l'arrivo,
   *  le botte della strada, il pavé e il bordo. Le cose che durano sono colpetti radi, per non dare fastidio né consumare. */
  vibraGara(tipo: 'rosso' | 'verde' | 'arrivo' | 'sobbalzo' | 'pietra' | 'bordo', forza = 1) {
    if (!this.touchAttivo || !('vibrate' in navigator)) return
    const v = memoria.leggi('giro.vibra'); if (v === '0' || v === '1') return
    const ora = performance.now(); if (ora < this.vibraFino) return // non si copre un urto
    const schema: number | number[] = tipo === 'rosso' ? 18 : tipo === 'verde' ? 70 : tipo === 'arrivo' ? [40, 60, 40, 60, 140]
      : tipo === 'sobbalzo' ? Math.round(14 + Math.min(1, forza) * 26) : tipo === 'pietra' ? 7 : 11
    const ogni = tipo === 'pietra' ? 130 : tipo === 'bordo' ? 95 : 0
    if (ogni) { if (ora < this.vibraPasso) return; this.vibraPasso = ora + ogni }
    const dura = Array.isArray(schema) ? schema.reduce((a, b) => a + b, 0) : schema
    if (!ogni) this.vibraFino = ora + dura + 30
    try { navigator.vibrate?.(schema) } catch { /* niente vibrazione */ }
  }

  private async permessoInclinazione() {
    const D = (globalThis as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent
    if (!D) return false
    if (typeof D.requestPermission !== 'function') return true
    try { return (await D.requestPermission()) === 'granted' } catch { return false }
  }

  private ascoltaInclinazione() {
    if (this.inAscolto) return
    this.inAscolto = true
    addEventListener('deviceorientation', (e) => {
      if (e.beta === null || e.gamma === null) return
      // la verticale vista dal telefono, proiettata sul lato orizzontale dello schermo:
      // va uguale in verticale e in orizzontale, senza gli scatti degli angoli di Eulero
      const β = (e.beta * Math.PI) / 180, γ = (e.gamma * Math.PI) / 180
      const ux = -Math.sin(γ) * Math.cos(β), uy = Math.sin(β)
      const gradi = screen.orientation?.angle ?? Number((window as { orientation?: number }).orientation ?? 0)
      const a = (gradi * Math.PI) / 180
      const lato = ux * Math.cos(a) - uy * Math.sin(a)
      const g = -lato / Math.sin((20 * Math.PI) / 180) // sterzo in fondo a 20 gradi (era 24: per le curve strette bisognava girare troppo il telefono)
      this.grezza = g
      const h = g - this.dritto, morta = 0.06, v = Math.abs(h) < morta ? 0 : Math.max(-1, Math.min(1, (h - Math.sign(h) * morta) / (1 - morta)))
      this.inclinata = v
      if (!this.sensore) { this.sensore = true; this.calibra(); this.vesti() }
    })
  }

  private dito(e: PointerEvent, inizio: boolean) {
    if (!this.el || !this.el.isConnected || (e.pointerType === 'mouse' && e.buttons === 0)) return
    if (!inizio && !this.dita.has(e.pointerId)) return
    const prima = this.dita.get(e.pointerId)
    if (prima === 'trascina') {
      const passo = Math.max(48, Math.min(innerWidth, innerHeight) * 0.14)
      const v = Math.max(-1, Math.min(1, (e.clientX - this.trascina.x0) / passo))
      this.trascina.valore = v
      this.el.style.setProperty('--trascina', v.toFixed(3))
      e.preventDefault()
      return
    }
    const b = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('.touch [data-k]')
    let k = (b?.dataset.k as Tasto | undefined) ?? null
    if ((k === 'sx' || k === 'dx') && this.modoSterzo !== 'pulsanti') k = null
    // trascinamento: un dito posato nella metà dello sterzo (sotto la testata) diventa il volante
    const mancino = document.documentElement.classList.contains('mancino')
    const latoSterzo = mancino ? e.clientX > innerWidth * 0.5 : e.clientX < innerWidth * 0.5
    if (inizio && !k && this.modoSterzo === 'trascina' && this.trascina.id < 0 && latoSterzo && e.clientY > innerHeight * 0.3
      && !(e.target as Element | null)?.closest?.('button, .pannello, .cartolina, .impostazioni')) {
      this.dita.set(e.pointerId, 'trascina')
      this.trascina = { id: e.pointerId, x0: e.clientX, valore: 0 }
      this.el.querySelector('.pad')?.classList.add('premuto')
      this.el.style.setProperty('--trascina', '0')
      e.preventDefault()
      return
    }
    // guida col telefono: tutto lo schermo è il freno
    if (inizio && !k && this.senzaPulsanti && !(e.target as Element | null)?.closest?.('button, a, .pannello, .cartolina, .impostazioni, .menu')) {
      this.dita.set(e.pointerId, 'schermo'); this.frenaASchermo(); e.preventDefault()
      memoria.scrivi('giro.frenato-dito', String(Number(memoria.leggi('giro.frenato-dito') || 0) + 1)) // per smettere di suggerirlo
      return
    }
    if (prima === 'schermo') { e.preventDefault(); return }
    if (inizio && !k) return
    if (k === (prima ?? null)) { if (k) e.preventDefault(); return }
    if (prima) this.molla(prima, e.pointerId)
    if (k) {
      this.dita.set(e.pointerId, k)
      this.touch[k] = true
      this.el.querySelector(`[data-k="${k}"]`)?.classList.add('premuto')
      e.preventDefault()
    } else this.dita.delete(e.pointerId)
  }

  private frenaASchermo(meno = -1) {
    const n = [...this.dita].filter(([i, k]) => k === 'schermo' && i !== meno).length
    this.touch.freno = n === 1; this.touch.mano = n > 1
    const f = this.el?.querySelector('.frenando')
    if (f) { f.classList.toggle('su', n > 0); if (n) f.textContent = n > 1 ? 'Freno a mano' : 'Freno' }
  }

  private molla(k: Tasto | 'trascina' | 'schermo', id: number) {
    if (k === 'schermo') { this.frenaASchermo(id); return }
    if (k === 'trascina') {
      this.trascina = { id: -1, x0: 0, valore: 0 }
      this.el?.querySelector('.pad')?.classList.remove('premuto')
      this.el?.style.setProperty('--trascina', '0')
      return
    }
    // un altro dito può tenere lo stesso pulsante
    for (const [i, j] of this.dita) if (i !== id && j === k) return
    this.touch[k] = false
    this.el?.querySelector(`[data-k="${k}"]`)?.classList.remove('premuto')
  }

  private lascia(id: number) {
    const k = this.dita.get(id)
    if (k) this.molla(k, id)
    this.dita.delete(id)
  }

  private lasciaTutto() {
    for (const id of [...this.dita.keys()]) this.lascia(id)
    for (const k of Object.keys(this.touch) as Tasto[]) this.touch[k] = false
    this.el?.querySelectorAll('.premuto').forEach((b) => b.classList.remove('premuto'))
  }

  /** I comandi per un passo di fisica (`dt` è sempre quello): così l'auto risponde uguale a 30, 60 o 144 fotogrammi. */
  leggi(dt: number): Comandi {
    // la mano trema: si ammorbidisce appena, senza ritardo che si senta
    this.inclinazione += (this.inclinata - this.inclinazione) * (1 - Math.exp(-dt * 30))
    const t = this.tasti
    let sterzo = 0, gas = 0, freno = 0, mano = false
    const tastiera = t.has('ArrowLeft') || t.has('KeyA') || t.has('ArrowRight') || t.has('KeyD')
    if (t.has('ArrowLeft') || t.has('KeyA') || this.touch.sx) sterzo -= 1
    if (t.has('ArrowRight') || t.has('KeyD') || this.touch.dx) sterzo += 1
    if (t.has('ArrowUp') || t.has('KeyW') || this.touch.gas) gas = 1
    if (t.has('ArrowDown') || t.has('KeyS') || this.touch.freno) freno = 1
    if (t.has('Space') || this.touch.mano) mano = true

    // lo sterzo arriva gradualmente, come con un volante; con i pulsanti a schermo è più dolce
    // (il dito non dosa: la rampa fa da dosatore e l'assistenza della fisica fa il resto)
    const dolce = this.touchAttivo && !tastiera
    const k = dolce ? this.sensibilità : 1
    const v = sterzo
    // col dito, appena si preme le ruote girano già di un terzo (prima si partiva da zero e l'auto sembrava non rispondere),
    // poi si arriva in fondo in poco più di un quinto di secondo
    if (dolce && v !== 0) { const ora = Math.sign(this.sterzoLiscio) === Math.sign(v) ? Math.abs(this.sterzoLiscio) : 0; if (ora < 0.32) this.sterzoLiscio = v * 0.32 }
    const vel = v === 0 ? 7 : Math.sign(v) !== Math.sign(this.sterzoLiscio) ? (dolce ? 6 * k : 9) : (dolce ? 3.2 * k : 4.5)
    this.sterzoLiscio += Math.max(-vel * dt, Math.min(vel * dt, v - this.sterzoLiscio))
    sterzo = this.sterzoLiscio

    // trascinamento e inclinazione danno già un valore dosato: una curva morbida vicino al centro
    const curva = (x: number) => Math.sign(x) * Math.min(1, Math.abs(x) * k) ** 1.15
    if (this.touchAttivo && this.modoSterzo === 'trascina' && this.trascina.id >= 0) sterzo = curva(this.trascina.valore)
    if (this.touchAttivo && this.modoSterzo === 'inclina' && this.sensore && !tastiera) {
      sterzo = curva(this.inclinazione)
      this.el?.style.setProperty('--inclina', sterzo.toFixed(2))
    }

    // gamepad (prevale se usato): levetta o croce per sterzare, grilletti per i pedali
    for (const p of navigator.getGamepads?.() ?? []) {
      if (!p) continue
      const ax = p.axes[0] ?? 0
      if (Math.abs(ax) > 0.12) sterzo = Math.sign(ax) * ((Math.abs(ax) - 0.12) / 0.88) ** 1.4
      if (p.buttons[14]?.pressed) sterzo = -1
      if (p.buttons[15]?.pressed) sterzo = 1
      const rt = p.buttons[7]?.value ?? 0, lt = p.buttons[6]?.value ?? 0
      if (rt > 0.05 || p.buttons[0]?.pressed) gas = Math.max(gas, p.buttons[0]?.pressed ? 1 : rt)
      if (lt > 0.05 || p.buttons[1]?.pressed) freno = Math.max(freno, p.buttons[1]?.pressed ? 1 : lt)
      if (p.buttons[2]?.pressed || p.buttons[5]?.pressed) mano = true
      this.tastiGamepad(p)
    }
    // dito, levetta e telefono: il volante non salta da una parte all'altra in un istante
    if (sterzo !== this.sterzoLiscio) { const max = 14 * dt; this.sterzoLiscio += Math.max(-max, Math.min(max, sterzo - this.sterzoLiscio)) }
    // i pedali affondano in un decimo di secondo, e si mollano ancora più in fretta
    const pd = this.pedali, premi = (da: number, a: number) => da + Math.max(-16 * dt, Math.min(9 * dt, a - da))
    pd.gas = premi(pd.gas, gas); pd.freno = premi(pd.freno, freno)
    return { sterzo: this.sterzoLiscio, gas: pd.gas, freno: pd.freno, frenoAMano: mano }
  }

  /** Start = pausa, Select = cambia vista, Y = ricomincia: solo sul fronte di pressione. */
  private premutiPrima = new Set<string>()
  private tastiGamepad(p: Gamepad) {
    const azioni: [number, 'pausa' | 'vista' | 'ricomincia'][] = [[9, 'pausa'], [8, 'vista'], [3, 'ricomincia']]
    for (const [n, a] of azioni) {
      const id = `${p.index}:${n}`, giù = !!p.buttons[n]?.pressed
      if (giù && !this.premutiPrima.has(id)) this.onAzione(a)
      if (giù) this.premutiPrima.add(id); else this.premutiPrima.delete(id)
    }
  }
}

/** Niente zoom, scroll della pagina, menu del tasto lungo o doppio tocco che ingrandisce.
 *  Restano scorrevoli solo i pannelli che lo devono essere (menu, arrivo, diario, impostazioni, parco chiuso). */
function bloccaGesti() {
  // si lascia scorrere dentro i pannelli noti e in qualunque riquadro che scorre davvero (officina, pilota, classifiche…)
  const scorre = (e: Element) => { const o = getComputedStyle(e); return /(auto|scroll)/.test(o.overflowY + o.overflowX) && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1) }
  const scorrevole = (t: EventTarget | null) => {
    const el = t as Element | null
    if (el?.closest?.('.menu, .pannello, .diario, .impostazioni, .parco, .scorre')) return true
    for (let x = el; x && x !== document.body; x = x.parentElement) if (scorre(x)) return true
    return false
  }
  const opz = { passive: false }
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || !scorrevole(e.target)) e.preventDefault() }, opz)
  document.addEventListener('touchstart', (e) => {
    // sui comandi niente clic simulati né lente d'ingrandimento di iOS
    if ((e.target as Element | null)?.closest?.('.touch')) e.preventDefault()
  }, opz)
  for (const ev of ['gesturestart', 'gesturechange', 'dblclick', 'contextmenu']) document.addEventListener(ev, (e) => e.preventDefault(), opz)
  // doppio tocco veloce fuori dai pulsanti: il secondo touchend non diventa zoom
  let ultimo = 0
  document.addEventListener('touchend', (e) => {
    if (e.timeStamp - ultimo < 300 && !(e.target as Element | null)?.closest?.('button, a, input, label')) e.preventDefault()
    ultimo = e.timeStamp
  }, opz)
}
