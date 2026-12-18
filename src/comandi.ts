// Comandi da tastiera, gamepad e schermo touch, riuniti in un solo stato.

import type { Comandi } from './fisica'

export class Ingressi {
  private tasti = new Set<string>()
  private touch = { sx: false, dx: false, gas: false, freno: false, mano: false }
  private sterzoLiscio = 0
  /** Azioni una tantum (ricomincia, cambia vista…) */
  onAzione: (a: 'ricomincia' | 'vista' | 'pausa' | 'audio') => void = () => {}
  touchAttivo = false

  constructor() {
    addEventListener('keydown', (e) => {
      if (e.repeat) return
      this.tasti.add(e.code)
      if (e.code === 'KeyR') this.onAzione('ricomincia')
      if (e.code === 'KeyC') this.onAzione('vista')
      if (e.code === 'Escape' || e.code === 'KeyP') this.onAzione('pausa')
      if (e.code === 'KeyM') this.onAzione('audio')
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault()
    })
    addEventListener('keyup', (e) => this.tasti.delete(e.code))
    addEventListener('blur', () => this.tasti.clear())
  }

  /** Pulsanti a schermo: pedali a destra, sterzo a sinistra, lontani dai bordi (gesti di sistema). */
  creaTouch(contenitore: HTMLElement) {
    const el = document.createElement('div')
    el.className = 'touch'
    el.innerHTML = `
      <div class="gruppo sinistra">
        <button data-k="sx" aria-label="Sinistra">◀</button>
        <button data-k="dx" aria-label="Destra">▶</button>
      </div>
      <div class="gruppo destra">
        <button data-k="mano" class="piccolo" aria-label="Freno a mano">⏸</button>
        <button data-k="freno" class="freno" aria-label="Freno">▼</button>
        <button data-k="gas" class="gas" aria-label="Gas">▲</button>
      </div>`
    contenitore.appendChild(el)
    const tieni = (b: HTMLElement) => {
      const k = b.dataset.k as keyof typeof this.touch
      const giu = (e: Event) => { e.preventDefault(); this.touch[k] = true; b.classList.add('premuto') }
      const su = (e: Event) => { e.preventDefault(); this.touch[k] = false; b.classList.remove('premuto') }
      b.addEventListener('pointerdown', giu)
      b.addEventListener('pointerup', su)
      b.addEventListener('pointercancel', su)
      b.addEventListener('pointerleave', su)
    }
    el.querySelectorAll<HTMLElement>('button').forEach(tieni)
    this.touchAttivo = true
    return el
  }

  leggi(dt: number): Comandi {
    const t = this.tasti
    let sterzo = 0, gas = 0, freno = 0, mano = false
    if (t.has('ArrowLeft') || t.has('KeyA') || this.touch.sx) sterzo -= 1
    if (t.has('ArrowRight') || t.has('KeyD') || this.touch.dx) sterzo += 1
    if (t.has('ArrowUp') || t.has('KeyW') || this.touch.gas) gas = 1
    if (t.has('ArrowDown') || t.has('KeyS') || this.touch.freno) freno = 1
    if (t.has('Space') || this.touch.mano) mano = true

    // con i tasti lo sterzo arriva gradualmente, come con un volante
    const v = sterzo
    const vel = v === 0 ? 7 : Math.sign(v) !== Math.sign(this.sterzoLiscio) ? 9 : 4.5
    this.sterzoLiscio += Math.max(-vel * dt, Math.min(vel * dt, v - this.sterzoLiscio))
    sterzo = this.sterzoLiscio

    // gamepad (prevale se usato)
    for (const p of navigator.getGamepads?.() ?? []) {
      if (!p) continue
      const ax = p.axes[0] ?? 0
      if (Math.abs(ax) > 0.12) sterzo = Math.sign(ax) * ((Math.abs(ax) - 0.12) / 0.88) ** 1.4
      const rt = p.buttons[7]?.value ?? 0, lt = p.buttons[6]?.value ?? 0
      if (rt > 0.05 || p.buttons[0]?.pressed) gas = Math.max(gas, p.buttons[0]?.pressed ? 1 : rt)
      if (lt > 0.05 || p.buttons[1]?.pressed) freno = Math.max(freno, p.buttons[1]?.pressed ? 1 : lt)
      if (p.buttons[2]?.pressed || p.buttons[5]?.pressed) mano = true
    }
    return { sterzo, gas, freno, frenoAMano: mano }
  }
}
