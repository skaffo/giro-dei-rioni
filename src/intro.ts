// La presentazione prima del via: due riprese in volo sul percorso e la discesa sulla griglia, col nome della gara, la
// quota e i luoghi che si attraversano. Dura cinque secondi e mezzo e si salta con qualsiasi tasto o tocco.

import * as THREE from 'three'
import type { Pista } from './pista'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
const RIPRESE = [1.9, 1.9, 1.7]
export interface DatiIntro { numero: string; nome: string; colore: string; su: string; km: string; /** in una coppa: quale, e a che gara si è */ coppa?: string }

export class Intro {
  private t = 0
  private n = -1
  private el = document.createElement('div')
  private didascalia: HTMLElement
  private punti: { s: number; nome: string; alto: number; vel: number }[]
  finita = false
  private via: () => void

  constructor(private pista: Pista, ui: HTMLElement, d: DatiIntro) {
    const p = pista, porte = p.dati.porte.map((o) => ({ s: p.sPorta(o), nome: o.nome })).filter((o) => o.s > 90 && o.s < p.traguardo - 40)
    let cima = 0; for (let i = 0; i < p.n; i++) if (p.Y[i] > p.Y[cima]) cima = i
    const primo = porte[Math.floor(porte.length / 2)] ?? { s: p.traguardo * 0.45, nome: '' }
    const sale = p.Y[cima] - p.Y[0] > 60 && Math.abs(p.S[cima] - primo.s) > 200, ultimo = porte[porte.length - 1]
    const secondo = sale ? { s: Math.max(80, Math.min(p.S[cima], p.traguardo - 60)), nome: '' } : ultimo && ultimo !== primo ? ultimo : { s: p.traguardo - 40, nome: 'Arrivo' }
    this.punti = [{ ...primo, alto: 11, vel: 15 }, { ...secondo, alto: 19, vel: 12 }]
    const min = Math.round(Math.min(...p.Y)), max = Math.round(Math.max(...p.Y))
    this.el.className = 'intro'; this.el.style.setProperty('--rione', d.colore); this.el.style.setProperty('--su', d.su)
    this.el.innerHTML = `<i class="fascia su"></i><i class="fascia giu"></i><div class="intro-nome">${d.coppa ? `<div class="coppa-targa">${d.coppa}</div>` : ''}<b>${esc(d.numero)}</b><h2>${esc(d.nome)}</h2></div>
      <p class="intro-dati"><span>${d.km} km</span><span>da ${min} a ${max} m</span></p><p class="intro-luogo"></p><button class="intro-salta">Salta</button>`
    this.didascalia = this.el.querySelector('.intro-luogo')!
    ui.appendChild(this.el); ui.classList.add('in-intro')
    // il tasto o il tocco che ha premuto «Parti» non conta
    const da = performance.now()
    this.via = () => { if (performance.now() - da > 250) this.finita = true }
    addEventListener('pointerdown', this.via)
    addEventListener('keydown', this.tasto)
  }
  private tasto = (e: KeyboardEvent) => { if (!e.repeat && !['Shift', 'Control', 'Alt', 'Meta', 'Tab'].includes(e.key)) this.via() }

  /** Muove la camera; falso quando è finita. `auto` = dove aspetta l'auto del giocatore. */
  passo(dt: number, camera: THREE.PerspectiveCamera, pos: THREE.Vector3, guarda: THREE.Vector3, auto: THREE.Vector3, θ: number) {
    this.t += dt
    let n = 0, t = this.t; while (n < RIPRESE.length && t > RIPRESE[n]) t -= RIPRESE[n++]
    if (n >= RIPRESE.length || this.finita) { this.finita = true; return false }
    const taglio = n !== this.n; this.n = n
    const P = new THREE.Vector3(), G = new THREE.Vector3(), q = t / RIPRESE[n]
    if (n < 2) {
      const o = this.punti[n], s = Math.max(12, o.s - 46) + t * o.vel, a = this.pista.a(s), b = this.pista.a(s + 30), c = this.pista.a(s + 58)
      // sopra la strada, tagliando un po' le curve, e mai dentro il pendio
      P.set(a.x * 0.75 + b.x * 0.25, 0, a.z * 0.75 + b.z * 0.25); P.y = Math.max(a.y + o.alto, this.pista.quotaTerreno(P.x, P.z) + 6) + (n ? q * 3 : 0)
      G.set((b.x + c.x) / 2, (b.y + c.y) / 2 + 2 + (n ? 4 : 0), (b.z + c.z) / 2)
      if (taglio) this.scritta(o.nome || `${Math.round(this.pista.a(o.s).y)} metri`)
    } else {
      // dall'alto sulla griglia giù fino al muso della propria auto, sempre al centro (sopra i tetti di chi parte davanti)
      const k = 1 - (1 - q) ** 3, f = [Math.sin(θ), Math.cos(θ)], d = THREE.MathUtils.lerp(17, 6.6, k), l = THREE.MathUtils.lerp(-1.5, 1.7, k)
      P.set(auto.x + f[0] * d + f[1] * l, auto.y + THREE.MathUtils.lerp(9, 2.9, k), auto.z + f[1] * d - f[0] * l)
      G.set(auto.x, auto.y + 0.5, auto.z)
      if (taglio) this.scritta('')
    }
    const m = taglio ? 1 : 1 - Math.exp(-dt * (n < 2 ? 3 : 14))
    pos.lerp(P, m); guarda.lerp(G, m)
    camera.position.copy(pos); camera.lookAt(guarda)
    const fov = camera.aspect < 1 ? 74 : 54; if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix() }
    return true
  }
  private scritta(testo: string) { const e = this.didascalia; e.textContent = testo; e.classList.remove('vista'); if (testo) { void e.offsetWidth; e.classList.add('vista') } }
  togli() { this.finita = true; removeEventListener('pointerdown', this.via); removeEventListener('keydown', this.tasto); this.el.parentElement?.classList.remove('in-intro'); this.el.remove() }
}
