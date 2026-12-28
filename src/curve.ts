// Le curve strette si vedono prima di arrivarci: frecce dipinte sull'asfalto (si leggono bene dall'alto)
// e cartelli a chevron sulle transenne all'esterno della curva (si leggono da dietro l'auto).
// Gialle le curve da rallentare, rosse quelle da fare piano. Due sole chiamate di disegno per tappa.

import * as THREE from 'three'
import type { Pista } from './pista'

export interface Curva {
  /** inizio e fine del tratto curvo, punto più stretto (m dalla partenza) */
  s0: number; s1: number; apice: number
  /** +1 a destra, -1 a sinistra */
  verso: number
  /** raggio più stretto (m) */
  raggio: number
}

/** Le curve con raggio sotto `soglia` metri (una curva a gomito, un tornante, un incrocio ad angolo). */
export function curveStrette(pista: Pista, soglia = 17): Curva[] {
  const curve: Curva[] = []
  let c: Curva | null = null
  for (let s = 8; s < pista.lunghezza - 14; s += 2) {
    const k = pista.curvatura(s, true)
    const r = 1 / Math.max(1e-6, Math.abs(k))
    const verso = Math.sign(k)
    if (r < soglia) {
      if (c && c.verso === verso && s - c.s1 <= 6) {
        c.s1 = s
        if (r < c.raggio) { c.raggio = r; c.apice = s }
      } else {
        if (c) curve.push(c)
        c = { s0: s, s1: s, apice: s, verso, raggio: r }
      }
    } else if (c && s - c.s1 > 6) { curve.push(c); c = null }
  }
  if (c) curve.push(c)
  // un punto solo appena sotto la soglia non è una curva da segnalare
  return curve.filter((c) => c.raggio < 12 || c.s1 - c.s0 >= 4)
}

/** Freccia «›» piatta, 1,2 m nel verso della punta e 1,7 m di traverso, che punta verso +x locale (poi si gira con la matrice). */
function freccia() {
  const f = new THREE.Shape()
  f.moveTo(0.6, 0); f.lineTo(-0.1, 0.85); f.lineTo(-0.6, 0.85); f.lineTo(0.1, 0); f.lineTo(-0.6, -0.85); f.lineTo(-0.1, -0.85); f.closePath()
  return new THREE.ShapeGeometry(f).rotateX(-Math.PI / 2)
}

/** Cartello rosso con il chevron bianco che punta a destra (a sinistra si specchia). */
function tramaChevron() {
  const c = document.createElement('canvas')
  c.width = 128; c.height = 96
  const g = c.getContext('2d')!
  g.fillStyle = '#b8322a'; g.fillRect(0, 0, 128, 96)
  g.strokeStyle = '#f3ead6'; g.lineWidth = 6; g.strokeRect(3, 3, 122, 90)
  g.fillStyle = '#f3ead6'
  for (const x0 of [22, 62]) {
    g.beginPath(); g.moveTo(x0, 16); g.lineTo(x0 + 22, 16); g.lineTo(x0 + 48, 48); g.lineTo(x0 + 22, 80); g.lineTo(x0, 80); g.lineTo(x0 + 26, 48); g.closePath(); g.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Mette frecce e cartelli nella scena; ritorna le curve trovate. */
export function segnaCurve(scena: THREE.Scene, pista: Pista): Curva[] {
  const curve = curveStrette(pista)
  const frecce: { m: THREE.Matrix4; c: THREE.Color }[] = []
  const cartelli: THREE.Matrix4[] = []
  const giallo = new THREE.Color('#e8b93a'), rosso = new THREE.Color('#d0452e')
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), P = new THREE.Vector3(), su = new THREE.Vector3(0, 1, 0)
  let finePrima = -99
  for (const c of curve) {
    const colore = c.raggio < 11 ? rosso : giallo
    // tre frecce in mezzo alla strada prima della curva, puntate verso dove gira
    // (nelle esse non si dipingono dentro la curva di prima)
    for (const d of [32, 23, 14]) {
      const s = c.s0 - d
      if (s < 10 || s < finePrima + 4) continue
      const a = pista.a(s)
      // la +x locale della freccia deve andare verso il lato della curva: a destra (-tz, tx), a sinistra (tz, -tx)
      const θ = Math.atan2(a.tx, a.tz) + (c.verso > 0 ? Math.PI : 0)
      Q.setFromAxisAngle(su, θ)
      const k = Math.min(1.3, a.w / 4.8)
      frecce.push({ m: new THREE.Matrix4().compose(P.set(a.x, a.y + 0.035, a.z), Q.clone(), S.set(k, 1, k)), c: colore })
    }
    // cartelli sulla transenna all'esterno della curva, girati verso chi arriva
    const lungo = Math.max(4, c.s1 - c.s0 + 6)
    const n = Math.min(5, Math.max(2, Math.round(lungo / 5)))
    for (let i = 0; i < n; i++) {
      const s = c.s0 - 3 + (lungo * i) / Math.max(1, n - 1)
      const a = pista.a(s)
      const fuori = -c.verso // l'esterno della curva
      const d = (a.w / 2 + 0.25) * fuori
      Q.setFromAxisAngle(su, Math.atan2(-a.tx, -a.tz))
      M.compose(P.set(a.x - a.tz * d, a.y + 1.55, a.z + a.tx * d), Q, S.set(c.verso > 0 ? 1 : -1, 1, 1))
      cartelli.push(M.clone())
    }
    finePrima = c.s1
  }
  if (frecce.length) {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })
    const im = new THREE.InstancedMesh(freccia(), mat, frecce.length)
    frecce.forEach((f, i) => { im.setMatrixAt(i, f.m); im.setColorAt(i, f.c) })
    im.receiveShadow = true
    im.name = 'frecce-curve'
    im.computeBoundingSphere()
    scena.add(im)
  }
  if (cartelli.length) {
    const t = tramaChevron()
    // un filo di luce propria: i cartelli catarifrangenti si vedono anche di notte
    const mat = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.25, roughness: 0.6, side: THREE.DoubleSide })
    const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 0.8), mat, cartelli.length)
    cartelli.forEach((m, i) => im.setMatrixAt(i, m))
    im.name = 'cartelli-curve'
    im.computeBoundingSphere()
    scena.add(im)
  }
  return curve
}
