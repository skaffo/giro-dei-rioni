// La finestra che mostra un'auto in grande, dalla presentazione: il modello vero del gioco, da girare col dito o col mouse.
// Ha un suo piccolo disegno 3D, acceso solo mentre è aperta.

import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { AUTO, FORME, caricaAuto, congeda, creaAuto, type Forma, type ModelloAuto } from './auto'
import { DOTI, tacche } from './menu'

export function apriAuto(dove: HTMLElement, prima: Forma) {
  const daDove = document.activeElement as HTMLElement | null, el = document.createElement('div')
  let forma = prima
  el.className = 'impostazioni auto-grande'
  el.innerHTML = `<div class="foglio" role="dialog" aria-modal="true" aria-label="L'auto da vicino">
    <div class="ag-scena"><img alt=""><canvas aria-hidden="true"></canvas>
      <button class="freccia prima" aria-label="Auto precedente"><svg viewBox="0 0 24 24"><path d="M15 4l-8 8 8 8"/></svg></button><button class="freccia dopo" aria-label="Auto successiva"><svg viewBox="0 0 24 24"><path d="M9 4l8 8-8 8"/></svg></button></div>
    <button class="chiudi" aria-label="Chiudi">✕</button>
    <div class="ag-testo" aria-live="polite"><div><small></small><b></b><p></p></div><div class="doti"></div></div></div>`
  dove.appendChild(el)
  const q = <T extends Element>(s: string) => el.querySelector<T>(s)!
  const tela = q<HTMLCanvasElement>('canvas'), foto = q<HTMLImageElement>('img'), riquadro = q<HTMLElement>('.ag-scena')

  let r: THREE.WebGLRenderer | null = null
  try { r = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true }) } catch { /* senza 3D resta la miniatura */ }
  const scena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1.6, 0.1, 100)
  let riflessi: THREE.WebGLRenderTarget | null = null
  if (r) {
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.toneMapping = THREE.NeutralToneMapping
    const pm = new THREE.PMREMGenerator(r); riflessi = pm.fromScene(new RoomEnvironment()); pm.dispose()
    scena.environment = riflessi.texture; scena.environmentIntensity = 0.75
    const sole = new THREE.DirectionalLight('#fff', 1.8); sole.position.set(3, 6, 4); scena.add(sole)
  }
  let modello: ModelloAuto | null = null, angolo = 0.62, alto = 0.24, preso: { x: number; y: number } | null = null, fermo = matchMedia('(prefers-reduced-motion: reduce)').matches, giro = 0, vivo = true

  const mostra = async (f: Forma) => {
    forma = f
    const d = AUTO[f]
    foto.src = `./auto/${f}.webp`; foto.hidden = false; tela.style.opacity = '0'
    q('.ag-testo small').textContent = d.tipo; q('.ag-testo b').textContent = d.nome
    q('.ag-testo p').textContent = `${d.descrizione.charAt(0).toUpperCase()}${d.descrizione.slice(1)}.`
    q('.doti').innerHTML = DOTI.map((k) => { const n = tacche(k, f); return `<span class="dote" aria-label="${k}: ${n} su 10"><small>${k}</small><i style="--n:${n}"></i></span>` }).join('')
    if (!r) return
    try { await caricaAuto(f) } catch { return }
    if (!vivo || forma !== f) return
    if (modello) congeda(modello)
    modello = creaAuto(d.tinta, 7, false, f)
    scena.add(modello.gruppo); angolo = 0.62; alto = 0.24
    foto.hidden = true; tela.style.opacity = '1'
  }
  let prec = performance.now()
  const disegna = (ora: number) => {
    if (!vivo) return
    giro = requestAnimationFrame(disegna)
    const dt = Math.min(0.05, (ora - prec) / 1000); prec = ora
    if (!r || !modello) return
    const w = riquadro.clientWidth, h = riquadro.clientHeight, s = r.getSize(new THREE.Vector2())
    if (s.x !== w || s.y !== h) { r.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
    if (!preso && !fermo) angolo += dt * 0.35
    const M = modello.misure, stretto = Math.min(1, camera.aspect / 1.5)
    const d = Math.max(Math.hypot(M.L, M.W) / (2 * Math.tan(0.227) * 1.32 * stretto), (M.H * 1.25) / (2 * Math.tan(0.227)) + M.L / 2)
    camera.position.set(Math.sin(angolo) * Math.cos(alto) * d, M.H * 0.45 + Math.sin(alto) * d, Math.cos(angolo) * Math.cos(alto) * d)
    camera.lookAt(0, M.H * 0.45, 0)
    r.render(scena, camera)
  }
  giro = requestAnimationFrame(disegna)

  riquadro.addEventListener('pointerdown', (e) => { if ((e.target as Element).closest('button')) return; preso = { x: e.clientX, y: e.clientY }; fermo = true; riquadro.setPointerCapture(e.pointerId) })
  riquadro.addEventListener('pointermove', (e) => {
    if (!preso) return
    angolo -= (e.clientX - preso.x) * 0.009; alto = Math.min(1.2, Math.max(0.03, alto + (e.clientY - preso.y) * 0.006)); preso = { x: e.clientX, y: e.clientY }
  })
  for (const n of ['pointerup', 'pointercancel']) riquadro.addEventListener(n, () => { preso = null })

  const passa = (di: number) => void mostra(FORME[(FORME.indexOf(forma) + di + FORME.length) % FORME.length])
  const chiudi = () => {
    vivo = false; cancelAnimationFrame(giro); removeEventListener('keydown', tasti, true)
    if (modello) congeda(modello)
    riflessi?.dispose(); r?.dispose(); r?.forceContextLoss()
    el.remove(); daDove?.focus()
  }
  const tasti = (e: KeyboardEvent) => {
    if (e.key === 'Escape') { e.stopPropagation(); chiudi() } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); passa(e.key === 'ArrowLeft' ? -1 : 1) }
    if (e.key !== 'Tab') return
    const f = [...el.querySelectorAll<HTMLElement>('button')], i = f.indexOf(document.activeElement as HTMLElement)
    if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus() }
  }
  addEventListener('keydown', tasti, true)
  el.addEventListener('click', (e) => { if (e.target === el) chiudi() })
  q('.chiudi').addEventListener('click', chiudi)
  q('.prima').addEventListener('click', () => passa(-1)); q('.dopo').addEventListener('click', () => passa(1))
  void mostra(forma)
  q<HTMLElement>('.chiudi').focus()
}
