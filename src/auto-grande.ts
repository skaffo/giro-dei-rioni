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
  // il passaggio dalla miniatura al 3D: il modello parte grande e messo come nella foto, poi scivola all'inquadratura sua
  let avvio: { k: number; scala: number; dx: number; dy: number } | null = null, aspetta = 0
  const lento = fermo
  /** dove sta l'auto nella miniatura, in pixel del riquadro: dai pixel non trasparenti */
  const inFoto = () => {
    if (!foto.complete || !foto.naturalWidth) return null
    const c = document.createElement('canvas'), W = (c.width = 120), H = (c.height = Math.round((120 * foto.naturalHeight) / foto.naturalWidth)), x = c.getContext('2d', { willReadFrequently: true })
    if (!x) return null
    x.drawImage(foto, 0, 0, W, H)
    const d = x.getImageData(0, 0, W, H).data
    let x0 = W, x1 = -1, y0 = H, y1 = -1
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) if (d[(j * W + i) * 4 + 3] > 235) { x0 = Math.min(x0, i); x1 = Math.max(x1, i); y0 = Math.min(y0, j); y1 = Math.max(y1, j) }
    if (x1 < 0) return null
    const f = foto.getBoundingClientRect(), q0 = riquadro.getBoundingClientRect(), kx = f.width / W, ky = f.height / H
    return { x0: f.left - q0.left + x0 * kx, x1: f.left - q0.left + (x1 + 1) * kx, y0: f.top - q0.top + y0 * ky, y1: f.top - q0.top + (y1 + 1) * ky }
  }
  /** dove sta il modello sullo schermo con la camera di adesso, in pixel del riquadro */
  const inScena = (w: number, h: number) => {
    if (!modello) return null
    modello.gruppo.updateMatrixWorld(true); camera.updateMatrixWorld()
    const v = new THREE.Vector3()
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    modello.gruppo.traverse((o) => {
      const g = (o as THREE.Mesh).geometry, pos = (o as THREE.Mesh).isMesh && o.visible ? g?.getAttribute('position') : null
      if (!pos || o.name === 'ombra' || (o as THREE.Mesh).renderOrder === 1) return
      const passo = Math.max(1, Math.floor(pos.count / 1500))
      for (let i = 0; i < pos.count; i += passo) {
        v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld).project(camera)
        const x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y)
      }
    })
    return Number.isFinite(x0) ? { x0, x1, y0, y1 } : null
  }

  const mostra = async (f: Forma) => {
    forma = f
    const d = AUTO[f]
    foto.src = `./auto/${f}.webp`; foto.hidden = false; foto.style.transition = ''; foto.style.opacity = '1'; tela.style.opacity = '0'; avvio = null; aspetta = 0
    q('.ag-testo small').textContent = d.tipo; q('.ag-testo b').textContent = d.nome
    q('.ag-testo p').textContent = `${d.descrizione.charAt(0).toUpperCase()}${d.descrizione.slice(1)}.`
    q('.doti').innerHTML = DOTI.map((k) => { const n = tacche(k, f); return `<span class="dote" aria-label="${k}: ${n} su 10"><small>${k}</small><i style="--n:${n}"></i></span>` }).join('')
    if (!r) return
    try { await caricaAuto(f) } catch { return }
    if (!vivo || forma !== f) return
    if (modello) congeda(modello)
    modello = creaAuto(d.tinta, 7, false, f)
    scena.add(modello.gruppo); angolo = 0.62; alto = 0.24
    avvio = null; aspetta = 2 // due fotogrammi: il primo mette a misura la tela, il secondo confronta con la foto
  }
  /** la foto se ne va sfumando mentre il 3D arriva */
  const scambia = () => {
    tela.style.opacity = '1'; foto.style.transition = 'opacity 0.25s'; foto.style.opacity = '0'
    setTimeout(() => { if (tela.style.opacity === '1') { foto.hidden = true; foto.style.opacity = ''; foto.style.transition = '' } }, 280)
  }
  let prec = performance.now()
  const disegna = (ora: number) => {
    if (!vivo) return
    giro = requestAnimationFrame(disegna)
    const dt = Math.min(0.05, (ora - prec) / 1000); prec = ora
    if (!r || !modello) return
    const w = riquadro.clientWidth, h = riquadro.clientHeight, s = r.getSize(new THREE.Vector2())
    if (s.x !== w || s.y !== h) { r.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix() }
    if (!preso && !fermo && (!avvio || avvio.k >= 1)) angolo += dt * 0.35
    const M = modello.misure, stretto = Math.min(1, camera.aspect / 1.5)
    const d0 = Math.max(Math.hypot(M.L, M.W) / (2 * Math.tan(0.227) * 1.32 * stretto), (M.H * 1.25) / (2 * Math.tan(0.227)) + M.L / 2)
    const metti = (d: number, dx: number, dy: number) => {
      camera.position.set(Math.sin(angolo) * Math.cos(alto) * d, M.H * 0.45 + Math.sin(alto) * d, Math.cos(angolo) * Math.cos(alto) * d)
      camera.lookAt(0, M.H * 0.45, 0)
      if (dx || dy) camera.setViewOffset(w, h, -dx, -dy, w, h); else camera.clearViewOffset()
    }
    if (aspetta > 0 && --aspetta === 0) {
      // com'è nella foto e com'è qui: la camera parte da dove la foto e il 3D si sovrappongono
      metti(d0, 0, 0)
      const a = inFoto(), b = inScena(w, h)
      if (a && b && !lento) {
        const scala = Math.min(3, Math.max(0.33, (a.x1 - a.x0) / Math.max(1, b.x1 - b.x0)))
        avvio = { k: 0, scala, dx: (a.x0 + a.x1) / 2 - ((b.x0 + b.x1) / 2 - w / 2) * scala - w / 2, dy: (a.y0 + a.y1) / 2 - ((b.y0 + b.y1) / 2 - h / 2) * scala - h / 2 }
      } else avvio = { k: 1, scala: 1, dx: 0, dy: 0 }
      scambia()
    }
    if (aspetta > 0) { metti(d0, 0, 0); r.render(scena, camera); return }
    if (avvio && avvio.k < 1) avvio.k = Math.min(1, avvio.k + dt / 0.9)
    const k = avvio ? avvio.k : 1, e = k < 1 ? 1 - Math.pow(1 - k, 3) : 1, sc = avvio ? avvio.scala + (1 - avvio.scala) * e : 1
    // più grande vuol dire più vicino: la distanza si divide per la scala (con la prospettiva stretta, a 26°, basta)
    metti(d0 / sc, avvio ? avvio.dx * (1 - e) : 0, avvio ? avvio.dy * (1 - e) : 0)
    r.render(scena, camera)
  }
  giro = requestAnimationFrame(disegna)

  riquadro.addEventListener('pointerdown', (e) => { if ((e.target as Element).closest('button')) return; if (avvio) avvio.k = 1; preso = { x: e.clientX, y: e.clientY }; fermo = true; riquadro.setPointerCapture(e.pointerId) })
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
