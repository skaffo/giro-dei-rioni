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
  private dita = new Map<number, Tasto | 'trascina'>()
  private trascina = { id: -1, x0: 0, valore: 0 }
  private inclinazione = 0
  private sterzoLiscio = 0
  private el: HTMLElement | null = null
  private inAscolto = false
  modoSterzo: ModoSterzo = MODI_STERZO.includes(memoria.leggi('giro.sterzo') as ModoSterzo) ? (memoria.leggi('giro.sterzo') as ModoSterzo) : 'pulsanti'
  /** Sensibilità dello sterzo touch: 0,7 dolce, 1 normale, 1,35 pronta. */
  sensibilità = Number(memoria.leggi('giro.sensibilita')) || 1
  /** Azioni una tantum (ricomincia, cambia vista…) */
  onAzione: (a: 'ricomincia' | 'vista' | 'pausa' | 'audio' | 'strada') => void = () => {}
  touchAttivo = false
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
  }

  /** Pulsanti a schermo: sterzo a sinistra, pedali a destra (o al contrario per i mancini), lontani dai bordi. */
  creaTouch(contenitore: HTMLElement, gasAuto = false) {
    const el = document.createElement('div')
    this.gasAuto = gasAuto
    el.className = `touch sterzo-${this.modoSterzo}${gasAuto ? ' gas-auto' : ''}`
    el.innerHTML = `
      <div class="gruppo sinistra">
        <button data-k="sx" aria-label="Sinistra">◀</button>
        <button data-k="dx" aria-label="Destra">▶</button>
        <div class="pad" aria-hidden="true"><i></i><span>◀ trascina ▶</span></div>
        <div class="inclina-segno" aria-hidden="true">📱 inclina per sterzare</div>
      </div>
      <div class="gruppo destra">
        <button data-k="mano" class="piccolo" aria-label="Freno a mano">⤒<small>mano</small></button>
        <button data-k="freno" class="freno" aria-label="Freno e retromarcia">▼<small>freno</small></button>
        <button data-k="gas" class="gas" aria-label="Gas">▲<small>gas</small></button>
      </div>`
    contenitore.appendChild(el)
    this.el = el
    this.lasciaTutto()
    this.touchAttivo = true
    return el
  }

  /** Guida breve alle prime due partenze: etichette sopra i comandi, che se ne vanno al primo gas. */
  guida(contenitore: HTMLElement) {
    const volte = Number(memoria.leggi('giro.guida') || 0)
    if (volte >= 2 || new URLSearchParams(location.search).get('tutorial') === '0') return
    memoria.scrivi('giro.guida', String(volte + 1))
    const el = document.createElement('div')
    el.className = 'guida'
    const sterzo = this.modoSterzo === 'trascina' ? 'Trascina qui il dito per sterzare' : this.modoSterzo === 'inclina' ? 'Inclina il telefono per sterzare' : 'Tieni premuto per sterzare'
    const cl = contenitore.classList, porte = `<p class="g-porte">${cl.contains('rally') ? 'In alto le note del navigatore: 1 è la curva più stretta, 6 la più larga' : 'Passa sotto le porte dei luoghi per raccogliere le cartoline'}</p>`
    el.innerHTML = this.touchAttivo
      ? `<p class="g-sterzo">${sterzo}</p><p class="g-pedali">${this.gasAuto ? 'Il gas va da solo<br>▼ frena e fa retromarcia' : 'Tieni giù ▲ per il gas<br>▼ frena e fa retromarcia'}</p>
         ${porte}`
      : `<p class="g-tasti"><kbd>↑</kbd> gas · <kbd>↓</kbd> freno e retro · <kbd>←</kbd><kbd>→</kbd> sterzo · <kbd>spazio</kbd> freno a mano · <kbd>C</kbd> vista · <kbd>R</kbd> riparti · <kbd>T</kbd> torna in strada</p>
         ${porte}`
    el.insertAdjacentHTML('beforeend', '<button class="g-salta" aria-label="Salta la guida">Ho capito ✕</button>')
    contenitore.appendChild(el)
    let fatto = false
    const via = () => { if (fatto) return; fatto = true; el.classList.add('via'); setTimeout(() => el.remove(), 700) }
    el.querySelector('.g-salta')!.addEventListener('click', () => { memoria.scrivi('giro.guida', '2'); via() })
    const controlla = () => {
      if (!el.isConnected || fatto) return
      if (this.touch.gas || this.gasAuto || this.tasti.has('ArrowUp') || this.tasti.has('KeyW')) setTimeout(via, this.gasAuto ? 6000 : 2500)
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
    if (this.el) this.el.className = `touch sterzo-${m}${this.gasAuto ? ' gas-auto' : ''}`
    this.lasciaTutto()
    return m
  }

  /** Vibrazione breve negli urti (Android; iOS non la offre al web). */
  vibra(forza: number) {
    if (!this.touchAttivo || forza < 0.25 || memoria.leggi('giro.vibra') === '0') return
    try { navigator.vibrate?.(Math.round(12 + Math.min(1, forza) * 30)) } catch { /* niente vibrazione */ }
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
      const g = -lato / Math.sin((24 * Math.PI) / 180)
      const morta = 0.08
      this.inclinazione = Math.abs(g) < morta ? 0 : Math.max(-1, Math.min(1, (g - Math.sign(g) * morta) / (1 - morta)))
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

  private molla(k: Tasto | 'trascina', id: number) {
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

  leggi(dt: number): Comandi {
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
    const vel = v === 0 ? 7 : Math.sign(v) !== Math.sign(this.sterzoLiscio) ? (dolce ? 6 * k : 9) : (dolce ? 2.6 * k : 4.5)
    this.sterzoLiscio += Math.max(-vel * dt, Math.min(vel * dt, v - this.sterzoLiscio))
    sterzo = this.sterzoLiscio

    // trascinamento e inclinazione danno già un valore dosato: una curva morbida vicino al centro
    const curva = (x: number) => Math.sign(x) * Math.min(1, Math.abs(x) * k) ** 1.3
    if (this.touchAttivo && this.modoSterzo === 'trascina' && this.trascina.id >= 0) sterzo = curva(this.trascina.valore)
    if (this.touchAttivo && this.modoSterzo === 'inclina' && !tastiera) sterzo = curva(this.inclinazione)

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
    return { sterzo, gas, freno, frenoAMano: mano }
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
  const scorrevole = (t: EventTarget | null) => !!(t as Element | null)?.closest?.('.menu, .pannello, .diario, .impostazioni, .parco, .scorre')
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
