// L'auto del profilo, in 3D e del colore scelto, al posto del ritratto nella scheda «Auto» del compositore. Sta sul lungolago
// di Santo Stefano: dietro c'è una foto presa dal gioco con questa stessa telecamera, e da quel punto vengono anche i riflessi e
// il sole. La telecamera sta ferma e gira l'auto, come su una pedana: così lo sfondo resta nitido e la strada sotto le ruote è giusta.
// Si scarica solo quando si apre quella scheda. Senza 3D resta la miniatura.

import * as THREE from 'three'
import { caricaAuto, congeda, creaAuto, trameAStrisce, type Forma, type ModelloAuto } from './auto'

/** com'è stata presa la foto: altezza da terra, direzione, inclinazione, campo verticale, larga/alta */
const FOTO = { alta: 1.9, verso: 80 * Math.PI / 180, giù: -5 * Math.PI / 180, campo: 36, forma: 1.6 }
const SOLE = new THREE.Vector3(-0.694, 0.643, -0.324)

export function autoViva(box: HTMLElement) {
  const tela = document.createElement('canvas'), foto = document.createElement('img')
  tela.setAttribute('aria-hidden', 'true'); foto.alt = ''
  box.replaceChildren(foto, tela)
  let r: THREE.WebGLRenderer | null = null, modello: ModelloAuto | null = null, voluta: Forma | null = null, colore = '', angolo = 0.62, giro = 0, vivo = true, prec = 0, preso = 0
  try { r = new THREE.WebGLRenderer({ canvas: tela, antialias: true, alpha: true }) } catch { /* resta la miniatura */ }
  const scena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOTO.campo, 1.6, 0.1, 60), fermo = matchMedia('(prefers-reduced-motion: reduce)').matches
  const avanti = new THREE.Vector3(Math.cos(FOTO.verso), 0, Math.sin(FOTO.verso)), sole = new THREE.DirectionalLight('#fff1dc', 2.6)
  let riflessi: THREE.WebGLRenderTarget | null = null, pronto: Promise<unknown> = Promise.resolve()
  if (r) {
    const R = r
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.toneMapping = THREE.NeutralToneMapping
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap
    camera.position.set(0, FOTO.alta, 0); camera.lookAt(avanti.x * Math.cos(FOTO.giù), FOTO.alta + Math.sin(FOTO.giù), avanti.z * Math.cos(FOTO.giù))
    sole.castShadow = true; sole.shadow.mapSize.set(1024, 1024); sole.shadow.radius = 5; sole.shadow.normalBias = 0.03
    Object.assign(sole.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: 1, far: 24 })
    const terra = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.ShadowMaterial({ opacity: 0.5 })); terra.rotation.x = -Math.PI / 2; terra.receiveShadow = true
    scena.add(sole, sole.target, terra)
    pronto = new THREE.TextureLoader().loadAsync('./profilo/riflessi.webp').then((t) => {
      if (!vivo) return
      t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace
      const pm = new THREE.PMREMGenerator(R); riflessi = pm.fromEquirectangular(t); pm.dispose(); t.dispose()
      scena.environment = riflessi.texture; scena.environmentIntensity = 1.15
    }).catch(() => { scena.add(new THREE.HemisphereLight('#cfe1fa', '#77736c', 2)) })
  }
  const disegna = (ora: number) => {
    if (!vivo) return
    giro = requestAnimationFrame(disegna)
    const dt = Math.min(0.05, (ora - prec) / 1000); prec = ora
    if (!r || !modello || !box.clientWidth) return
    const w = box.clientWidth, h = box.clientHeight, s = r.getSize(new THREE.Vector2()), forma = w / h
    // la foto riempie il riquadro: se è più largo della foto se ne vede meno in alto e in basso, e la telecamera fa lo stesso
    const t = Math.tan(FOTO.campo * Math.PI / 360) * Math.min(1, FOTO.forma / forma)
    if (s.x !== w || s.y !== h) { r.setSize(w, h, false); camera.fov = 2 * Math.atan(t) * 180 / Math.PI; camera.aspect = forma; camera.updateProjectionMatrix() }
    if (!preso && !fermo) angolo += dt * 0.35
    const M = modello.misure, d = Math.max(Math.hypot(M.L, M.W) / (2 * t * forma * 0.9), 5.2) + M.W / 2
    modello.gruppo.position.copy(avanti).multiplyScalar(d); modello.gruppo.rotation.y = Math.PI - FOTO.verso + Math.PI / 2 - angolo
    sole.target.position.copy(modello.gruppo.position); sole.position.copy(modello.gruppo.position).addScaledVector(SOLE, 12)
    r.render(scena, camera)
  }
  giro = requestAnimationFrame(disegna)
  box.onpointerdown = (e) => { preso = e.clientX || 1; box.setPointerCapture(e.pointerId) }
  box.onpointermove = (e) => { if (preso) { angolo -= (e.clientX - preso) * 0.009; preso = e.clientX || 1 } }
  box.onpointerup = box.onpointercancel = () => { preso = 0 }
  const quadro = () => new Promise((ok) => requestAnimationFrame(ok))
  return {
    /** L'auto che c'è resta finché la nuova non è pronta del tutto: scaricata, trame sulla scheda grafica, programmi compilati. */
    async mostra(f: Forma, c: string) {
      colore = c
      if (f === voluta) { modello?.carrozzeria.color.set(c); return }
      voluta = f
      if (!modello) { foto.src = `./auto/${f}.webp`; foto.hidden = false; tela.style.opacity = '0' }
      if (!r) return
      const valida = () => vivo && voluta === f
      try {
        const [m] = await Promise.all([caricaAuto(f), pronto])
        for (const t of Object.values(m.trame)) if (t && valida()) await trameAStrisce(r, t, quadro)
      } catch { if (valida()) voluta = modello?.forma ?? null; return }
      if (!valida()) return
      const nuova = creaAuto(colore, 7, false, f)
      nuova.gruppo.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true })
      await r.compileAsync(nuova.gruppo, camera, scena).catch(() => {})
      if (!valida()) { congeda(nuova); return }
      if (modello) congeda(modello)
      modello = nuova; nuova.carrozzeria.color.set(colore); scena.add(nuova.gruppo); foto.hidden = true; tela.style.opacity = '1'
    },
    /** Col puntatore sopra una miniatura l'auto comincia già ad arrivare. */
    prepara(f: Forma) { if (r) void caricaAuto(f).catch(() => {}) },
    chiudi() { vivo = false; cancelAnimationFrame(giro); if (modello) congeda(modello); riflessi?.dispose(); r?.dispose(); r?.forceContextLoss() },
  }
}

const ritratti = new Map<string, Promise<string>>()
/** La miniatura di un'auto nel colore scelto, col fondo trasparente e nella stessa posa delle foto in public/auto (che hanno
 *  tutte la vernice di fabbrica). Si disegna una volta per auto e colore; se il 3D non c'è, chi chiama tiene la foto. */
export function ritrattoAuto(f: Forma, colore: string): Promise<string> {
  const k = f + colore, fatto = ritratti.get(k)
  if (fatto) return fatto
  const p = (async () => {
    const auto = await caricaAuto(f).then(() => creaAuto(colore, 7, false, f)), r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    try {
      r.setSize(480, 300, false); r.toneMapping = THREE.NeutralToneMapping
      const scena = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1.6, 0.1, 60), sole = new THREE.DirectionalLight('#ffffff', 2.4)
      try {
        const t = await new THREE.TextureLoader().loadAsync('./profilo/riflessi.webp'); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace
        const pm = new THREE.PMREMGenerator(r); scena.environment = pm.fromEquirectangular(t).texture; scena.environmentIntensity = 1.3; pm.dispose(); t.dispose()
      } catch { scena.add(new THREE.HemisphereLight('#ffffff', '#8a8a90', 2.4)) }
      const M = auto.misure, d = Math.max(M.L, 3.4) * 1.62
      sole.position.set(-3, 6, 5); scena.add(sole, auto.gruppo)
      auto.gruppo.rotation.y = -0.86; camera.position.set(0, d * 0.36, d * 0.93); camera.lookAt(0, M.H * 0.42, 0)
      await r.compileAsync(scena, camera).catch(() => {})
      r.render(scena, camera)
      return r.domElement.toDataURL('image/webp', 0.9)
    } finally { congeda(auto); r.dispose(); r.forceContextLoss() }
  })()
  ritratti.set(k, p); p.catch(() => ritratti.delete(k))
  return p
}
