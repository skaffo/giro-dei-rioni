// La pausa: la gara si ferma sotto e si sceglie da un elenco di voci grandi, con le frecce, il joypad o il dito.
// Di fianco la mappa della gara con il punto in cui si è arrivati e i numeri di quel momento.

import { menoMovimento } from './impostazioni'

export interface DatiPausa {
  colore: string; su: string
  numero: string; nome: string
  /** la coppa o la prova in corso, già in HTML; vuoto se non c'è */
  sopra: string
  /** la strada vista dall'alto (nord in su): coordinate SVG e misure del disegno */
  mappa: { d: string; w: number; h: number }
  /** quanta strada è già fatta, 0 … 1 */
  fatta: number
  numeri: [string, string][]
  /** cosa si perde uscendo */
  esci: string
}
export interface AzioniPausa {
  continua(): void
  riparti(): void
  esci(): void
  impostazioni(chiuse: () => void): void
  /** cambiano la scelta di `passo` posti e restituiscono il nome di quella nuova; con 0 dicono quella di adesso */
  telecamera(passo: number): string
  audio(passo: number): string
  radio(passo: number): string
}

const FRECCIA = (verso: 'giù' | 'su') => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${verso === 'giù' ? 'M15 4 7 12l8 8' : 'M9 4l8 8-8 8'}"/></svg>`

export function apriPausa(ui: HTMLElement, d: DatiPausa, az: AzioniPausa) {
  const el = document.createElement('div')
  el.className = 'pausa-gioco scorre'
  el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Pausa')
  el.style.setProperty('--rione', d.colore); el.style.setProperty('--su', d.su)
  const voce = (k: string, nome: string, nota = '') => `<button class="pg-voce" data-k="${k}"><b>${nome}</b>${nota ? `<small>${nota}</small>` : ''}</button>`
  const scelta = (k: string, nome: string) => `<div class="pg-voce pg-scelta" data-k="${k}" role="group" aria-label="${nome}"><b>${nome}</b><span><button data-passo="-1" tabindex="-1" aria-label="${nome}: precedente">${FRECCIA('giù')}</button><em aria-live="polite"></em><button data-passo="1" aria-label="${nome}: cambia">${FRECCIA('su')}</button></span></div>`
  const m = 9
  el.innerHTML = `<div class="pg-voci"><h2>Pausa</h2><nav>${voce('continua', 'Continua')}${voce('riparti', 'Ricomincia')}${scelta('telecamera', 'Telecamera')}${scelta('audio', 'Suoni del gioco')}${scelta('radio', 'Radio')}${voce('impostazioni', 'Impostazioni')}${voce('esci', 'Esci', d.esci)}</nav></div>
    <aside><div class="pg-gara">${d.sopra ? `<div class="pg-sopra">${d.sopra}</div>` : ''}<h3><i>${d.numero}</i>${d.nome}</h3></div>
      <svg class="pg-mappa" viewBox="${-m} ${-m} ${d.mappa.w + 2 * m} ${d.mappa.h + 2 * m}" aria-hidden="true"><path d="${d.mappa.d}"/><path class="fatta" d="${d.mappa.d}"/><circle r="4.6"/></svg>
      <dl>${d.numeri.map(([n, v]) => `<div><dt>${n}</dt><dd>${v}</dd></div>`).join('')}</dl></aside>`
  const voci = [...el.querySelectorAll<HTMLElement>('.pg-voce')]
  let qui = 0
  const tasto = (v: HTMLElement) => (v.matches('button') ? v : v.querySelector<HTMLElement>('[data-passo="1"]')!) as HTMLElement
  const segna = (i: number, fuoco = true) => {
    qui = (i + voci.length) % voci.length
    voci.forEach((v, j) => v.classList.toggle('qui', j === qui))
    if (fuoco) tasto(voci[qui]).focus({ preventScroll: false })
  }
  const scrivi = () => { for (const k of ['telecamera', 'audio', 'radio'] as const) el.querySelector(`[data-k=${k}] em`)!.textContent = az[k](0) }
  const cambia = (k: string, passo: number) => { if (k === 'telecamera' || k === 'audio' || k === 'radio') { az[k](passo); scrivi() } }
  let sopra = false // le impostazioni sono aperte: i tasti sono loro
  const fai = (k: string) => {
    if (k === 'continua') az.continua()
    else if (k === 'riparti') az.riparti()
    else if (k === 'esci') az.esci()
    else if (k === 'impostazioni') { sopra = true; el.inert = true; az.impostazioni(() => { sopra = false; el.inert = false; scrivi(); segna(qui) }) }
    else cambia(k, 1)
  }
  voci.forEach((v, i) => {
    v.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') segna(i, false) })
    v.addEventListener('focusin', () => segna(i, false))
    v.addEventListener('click', (e) => {
      const b = (e.target as Element).closest<HTMLElement>('[data-passo]')
      if (b) cambia(v.dataset.k!, Number(b.dataset.passo)); else fai(v.dataset.k!)
    })
  })
  const muovi = (x: number, y: number) => { if (y) segna(qui + y); else if (x) cambia(voci[qui].dataset.k!, x) }

  const tasti = (e: KeyboardEvent) => {
    if (!el.isConnected) { togli(); return }
    if (sopra) return
    const f = ({ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] } as Record<string, [number, number]>)[e.code]
    if (f) { e.preventDefault(); muovi(...f) }
  }
  addEventListener('keydown', tasti)

  // il joypad: si agisce quando il tasto si lascia, così la gara non lo sente ancora premuto e non si rimette in pausa
  let prima = 0, giro = 0
  const pad = () => {
    if (!el.isConnected) { togli(); return }
    giro = requestAnimationFrame(pad)
    let ora = 0
    for (const p of navigator.getGamepads?.() ?? []) {
      if (!p) continue
      const g = (n: number) => !!p.buttons[n]?.pressed, x = p.axes[0] ?? 0, y = p.axes[1] ?? 0
      ora |= +(g(12) || y < -0.6) | +(g(13) || y > 0.6) << 1 | +(g(14) || x < -0.6) << 2 | +(g(15) || x > 0.6) << 3 | +g(0) << 4 | +(g(1) || g(9)) << 5
    }
    const nuovi = ora & ~prima, lasciati = prima & ~ora
    prima = ora
    if (sopra) return
    if (nuovi & 15) muovi(nuovi & 4 ? -1 : nuovi & 8 ? 1 : 0, nuovi & 1 ? -1 : nuovi & 2 ? 1 : 0)
    if (lasciati & 16) fai(voci[qui].dataset.k!)
    else if (lasciati & 32 && pronto) az.continua()
    if (!ora) pronto = true
  }
  let pronto = false // il tasto Start che ha aperto la pausa non deve anche chiuderla
  const togli = () => { removeEventListener('keydown', tasti); cancelAnimationFrame(giro) }

  ui.appendChild(el)
  scrivi(); segna(0)
  const via = el.querySelector<SVGPathElement>('.pg-mappa .fatta')!, lungo = via.getTotalLength(), punto = via.getPointAtLength(lungo * d.fatta), c = el.querySelector('circle')!
  c.setAttribute('cx', punto.x.toFixed(1)); c.setAttribute('cy', punto.y.toFixed(1))
  via.style.strokeDasharray = `${lungo * d.fatta} ${lungo}`
  if (!menoMovimento()) el.classList.add('entra')
  pad()
}
