// L'arrivo della tappa, com'è in una gara vera: la struttura in traliccio col cronometro, il pubblico alle
// transenne, lo spazio per frenare, il parco chiuso in fondo col podio, l'ambulanza e il carro attrezzi.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Tavolozza, Luminoso } from './evento'
import type { Gente } from './gente'
import { siglaDi, type Pista } from './pista'
import * as T from './trame'

export interface Arrivo { cronometro(testo: string): void }

/** Un tubo fra due punti. */
function tubo(a: THREE.Vector3, b: THREE.Vector3, r: number) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r, r, d.length(), 5, 1, true)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()))
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
}

/** Traliccio d'alluminio a sezione quadrata: quattro correnti e le diagonali. */
function traliccio(a: THREE.Vector3, b: THREE.Vector3, lato: number, g: THREE.BufferGeometry[]) {
  const dir = b.clone().sub(a), lungo = dir.length(); dir.normalize()
  const u = Math.abs(dir.y) > 0.5 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), v = new THREE.Vector3().crossVectors(dir, u)
  const ang = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => u.clone().multiplyScalar((i * lato) / 2).addScaledVector(v, (j * lato) / 2))
  const n = Math.max(2, Math.round(lungo / (lato * 1.4)))
  for (const [k, q] of ang.entries()) {
    g.push(tubo(a.clone().add(q), b.clone().add(q), 0.028))
    const r = ang[(k + 1) % 4]
    for (let i = 0; i < n; i++) {
      const p0 = a.clone().addScaledVector(dir, (i / n) * lungo), p1 = a.clone().addScaledVector(dir, ((i + 1) / n) * lungo)
      g.push(tubo(p0.add(i % 2 ? q : r), p1.add(i % 2 ? r : q), 0.013))
    }
  }
}

/** Tre coppe di metallo tornito (base, gambo, coppa con il bordo, due anse) nei punti dati: oro, argento, bronzo. */
function coppe(dove: THREE.Vector3[]) {
  const colori = ['#e3b54a', '#c9ccd1', '#b8744a'], parti: THREE.BufferGeometry[] = []
  dove.forEach((p, i) => {
    const k = [1, 0.86, 0.74][i], c = new THREE.Color(colori[i])
    const profilo = [[0, 0], [0.085, 0], [0.085, 0.03], [0.06, 0.045], [0.022, 0.07], [0.018, 0.16], [0.03, 0.18], [0.05, 0.2], [0.095, 0.26], [0.11, 0.33], [0.112, 0.36], [0.1, 0.36], [0.098, 0.34], [0, 0.3]]
    const corpo = new THREE.LatheGeometry(profilo.map(([x, y]) => new THREE.Vector2(x, y)), 20)
    const ansa = (l: number) => new THREE.TorusGeometry(0.055, 0.009, 5, 10, Math.PI).rotateZ(-Math.PI / 2).translate(l * 0.1, 0.29, 0).scale(l, 1, 1)
    for (const g0 of [corpo, ansa(1), ansa(-1)]) {
      const g = g0.toNonIndexed(); g.deleteAttribute('uv'); g.scale(k, k, k).translate(p.x, p.y, p.z)
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3))
      parti.push(g)
    }
  })
  return mergeGeometries(parti)!
}

export function allestisciArrivo(scena: THREE.Scene, p: Pista, tav: Tavolozza, gente: Gente | null, luminosi: Luminoso[], quanti: number): Arrivo {
  const gruppo = (s: number) => { const a = p.a(s), g = new THREE.Group(); g.position.set(a.x, a.y, a.z); g.rotation.y = Math.atan2(a.tx, a.tz); scena.add(g); return { g, a } }
  const metti = (g: THREE.Group, geo: THREE.BufferGeometry, m: THREE.Material, ombra = true) => { const o = new THREE.Mesh(geo, m); o.castShadow = ombra; o.receiveShadow = true; g.add(o); return o }
  const alluminio = new THREE.MeshStandardMaterial({ color: '#b9bec4', roughness: 0.38, metalness: 0.75 })
  const nero = new THREE.MeshStandardMaterial({ color: '#17191e', roughness: 0.7 })
  const telo = (map: THREE.Texture, luce = 0.12) => new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: luce, roughness: 0.8, side: THREE.DoubleSide })

  // ---- la struttura del traguardo (z locale = verso di marcia: chi arriva la vede da z negativo)
  const { g, a } = gruppo(p.traguardo)
  const m = a.w / 2 + 0.75, alto = 5.5, T0: THREE.BufferGeometry[] = [], v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  for (const l of [-1, 1]) traliccio(v(l * m, 0.12, 0), v(l * m, alto + 0.9, 0), 0.34, T0)
  traliccio(v(-m, alto + 0.75, 0), v(m, alto + 0.75, 0), 0.34, T0)
  traliccio(v(-m, alto - 0.55, 0), v(m, alto - 0.55, 0), 0.24, T0)
  metti(g, mergeGeometries(T0.map((q) => q.toNonIndexed()))!, alluminio)
  // zavorre ai piedi e telo stampato fra i due tralicci, davanti e dietro
  metti(g, mergeGeometries([-1, 1].map((l) => new THREE.BoxGeometry(0.75, 0.42, 0.95).translate(l * m, 0.21, 0)))!, nero)
  const largo = 2 * m - 0.45, mTelo = telo(T.striscione('ARRIVO', tav.css, p.dati.nome))
  luminosi.push({ mat: mTelo, giorno: 0.05, notte: 0.6 })
  metti(g, mergeGeometries([new THREE.PlaneGeometry(largo, 1.18).rotateY(Math.PI).translate(0, alto + 0.12, -0.2), new THREE.PlaneGeometry(largo, 1.18).translate(0, alto + 0.12, 0.2)])!, mTelo)

  // ---- il cronometro della gara, appeso sotto il telo
  const c = document.createElement('canvas'); c.width = 512; c.height = 112
  const x = c.getContext('2d')!, tCrono = new THREE.CanvasTexture(c)
  tCrono.colorSpace = THREE.SRGBColorSpace
  const mCrono = telo(tCrono, 1); mCrono.color.set('#111111')
  luminosi.push({ mat: mCrono, giorno: 1.1, notte: 1.5 })
  metti(g, new THREE.BoxGeometry(2.7, 0.66, 0.16).translate(0, alto - 0.98, 0), nero)
  metti(g, new THREE.PlaneGeometry(2.56, 0.56).rotateY(Math.PI).translate(0, alto - 0.98, -0.09), mCrono, false)
  let scritto = ''
  const cronometro = (testo: string) => {
    if (testo === scritto) return
    scritto = testo
    x.fillStyle = '#08090b'; x.fillRect(0, 0, 512, 112)
    x.fillStyle = '#ffb52e'; x.font = "800 104px 'Barlow Condensed', 'Arial Narrow', sans-serif"; x.textBaseline = 'middle'
    // cifre a passo fisso, come su un tabellone: non ballano
    const passo = 58, stretto = 30, L = [...testo].reduce((q, k) => q + (/\d/.test(k) ? passo : stretto), 0)
    let px = 256 - L / 2
    x.textAlign = 'center'
    for (const k of testo) { const w = /\d/.test(k) ? passo : stretto; x.fillText(k, px + w / 2, 58); px += w }
    tCrono.needsUpdate = true
  }
  cronometro('0:00,0')

  // ---- in fondo: la strada è chiusa dal podio di legno, con le coppe e il fondale stampato
  const f = gruppo(p.lunghezza - 3.2), w = f.a.w
  metti(f.g, new THREE.BoxGeometry(w - 0.3, 0.18, 2.6).translate(0, 0.09, 0.1), new THREE.MeshStandardMaterial({ color: tav.evento, roughness: 0.75 }))
  // i tre blocchi (public/ambiente, «podio»): il primo in mezzo, il secondo a destra di chi guarda, il terzo a sinistra
  const blocchi: [number, number, string][] = [[0, 0.85, '1'], [-0.82, 0.63, '2'], [0.82, 0.47, '3']]
  const numeri = (n: string) => { const k = document.createElement('canvas'); k.width = k.height = 64; const y = k.getContext('2d')!; y.fillStyle = '#f1f1ee'; y.fillRect(0, 0, 64, 64); y.fillStyle = '#15171c'; y.font = "italic 900 60px 'Barlow Condensed', sans-serif"; y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillText(n, 30, 35); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t }
  if (gente) {
    f.g.updateMatrixWorld(true)
    const c = f.g.localToWorld(new THREE.Vector3(0, 0.18, 0.1))
    gente.metti('podio', c.x, c.y, c.z, f.g.rotation.y + Math.PI)
    // i numeri, dipinti su una tavoletta avvitata davanti a ogni blocco
    for (const [x, h, n] of blocchi) metti(f.g, new THREE.PlaneGeometry(0.34, 0.34).rotateY(Math.PI).translate(x, 0.18 + h * 0.55, 0.1 - 0.43), new THREE.MeshStandardMaterial({ map: numeri(n), roughness: 0.6 }), false)
    // le coppe: oro, argento e bronzo, ognuna sul suo blocco
    metti(f.g, coppe(blocchi.map(([x, h]) => new THREE.Vector3(x, 0.18 + h, 0.2))), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.22 }))
  } else metti(f.g, mergeGeometries(blocchi.map(([x, h]) => new THREE.BoxGeometry(0.8, h, 0.84).translate(x, 0.18 + h / 2, 0.1)))!, new THREE.MeshStandardMaterial({ color: '#c99a5b', roughness: 0.7 }))
  const fondale: THREE.BufferGeometry[] = [], mf = w / 2 - 0.1
  for (const l of [-1, 1]) traliccio(v(l * mf, 0, 1.55), v(l * mf, 3.3, 1.55), 0.26, fondale)
  traliccio(v(-mf, 3.3, 1.55), v(mf, 3.3, 1.55), 0.26, fondale)
  metti(f.g, mergeGeometries(fondale.map((q) => q.toNonIndexed()))!, alluminio)
  const mFondo = telo(T.fondale(tav.css, p.dati.nome, siglaDi(p.dati), p.dati.gara))
  luminosi.push({ mat: mFondo, giorno: 0.04, notte: 0.5 })
  metti(f.g, new THREE.PlaneGeometry(2 * mf - 0.3, 2.75).rotateY(Math.PI).translate(0, 1.72, 1.5), mFondo)

  // ---- mezzi e gazebo, dove c'è posto davvero
  if (gente) {
    const presi: { x: number; z: number }[] = [], t = p.traguardo, L = p.lunghezza
    const amb = gente.posto(t + 6, L, 5.8, 2.2, presi) ?? gente.posto(t - 90, t - 6, 5.8, 2.2, presi)
    if (amb) gente.metti('ambulanza', amb.x, amb.y, amb.z, amb.θ + Math.PI)
    const car = gente.posto(t + 14, L, 7.6, 2.9, presi) ?? gente.posto(t - 140, t - 12, 7.6, 2.9, presi)
    if (car) gente.metti('carroattrezzi', car.x, car.y, car.z, car.θ + Math.PI)
    const tele: THREE.BufferGeometry[] = [], pali: THREE.BufferGeometry[] = []
    for (let i = 0; i < 4; i++) {
      const q = gente.posto(t - 34, L, 3.2, 3.2, presi)
      if (!q) break
      const M = new THREE.Matrix4().makeRotationY(q.θ).setPosition(q.x, q.y, q.z)
      // tetto a piramide con la mantovana, quattro pali, un tavolo
      const tetto = new THREE.ConeGeometry(2.2, 0.95, 4, 1, true).rotateY(Math.PI / 4).translate(0, 2.92, 0).toNonIndexed(); tetto.computeVertexNormals()
      tele.push(tetto.applyMatrix4(M))
      for (let k = 0; k < 4; k++) tele.push(new THREE.PlaneGeometry(3.1, 0.3).translate(0, 2.32, 1.555).rotateY((k * Math.PI) / 2).toNonIndexed().applyMatrix4(M))
      for (const [i2, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pali.push(new THREE.BoxGeometry(0.06, 2.6, 0.06).translate(i2 * 1.5, 1.2, j * 1.5).toNonIndexed().applyMatrix4(M))
      pali.push(new THREE.BoxGeometry(0.7, 0.05, 2.2).translate(-q.lato * 0.7, 0.78, 0).toNonIndexed().applyMatrix4(M), new THREE.BoxGeometry(0.55, 0.72, 0.05).translate(-q.lato * 0.7, 0.4, 0.9).toNonIndexed().applyMatrix4(M), new THREE.BoxGeometry(0.55, 0.72, 0.05).translate(-q.lato * 0.7, 0.4, -0.9).toNonIndexed().applyMatrix4(M))
    }
    if (tele.length) {
      const o = new THREE.Group(); scena.add(o)
      metti(o, mergeGeometries(tele)!, new THREE.MeshStandardMaterial({ color: tav.evento, roughness: 0.85, side: THREE.DoubleSide }))
      metti(o, mergeGeometries(pali)!, alluminio)
    }
    // commissari con la bandiera a scacchi sulla linea (uno la sventola a ogni arrivo), fotografi subito dopo e sotto il podio
    gente.persona('commissario', t - 1.6, 1, 0.62, 0, undefined, true) || gente.persona('commissario', t - 4, 1, 0.62, 0, undefined, true)
    gente.persona('commissario', t + 1.6, -1, 0.62) || gente.persona('commissario', t + 4, -1, 0.62)
    // i cronometristi al loro tavolo, poco prima della linea, e una tribunetta dove c'è posto
    const crono = gente.posto(t - 16, t - 3, 1.9, 1.2, presi)
    if (crono) gente.metti('cronometristi', crono.x, crono.y, crono.z, crono.θ + (crono.lato > 0 ? Math.PI / 2 : -Math.PI / 2))
    gente.tribuna(t - 60, t + 10, presi, Math.min(0.9, 0.6 * quanti))
    for (const [s, l] of [[t + 7, 1], [t + 8.2, 1], [t + 10, -1], [L - 7, -1], [L - 8, 1]]) gente.persona('fotografo', s, l, 0.65, -0.5 * l)
    // dopo il traguardo la gente si accalca alle transenne: più file e più fitta, con le bandiere del rione
    gente.folla(t - 42, t - 2, [-1, 1], quanti > 1 ? 3 : 2, Math.min(0.85, 0.5 * quanti))
    gente.folla(t + 2, L - 1, [-1, 1], quanti > 1 ? 4 : 3, Math.min(0.95, 0.62 * quanti))
    for (let s = t - 30; s < L - 4; s += 7 + Math.random() * 6) gente.persona('bandiera', s, Math.random() < 0.5 ? -1 : 1, 1.5 + Math.random() * 0.6, (Math.random() - 0.5) * 0.4, new THREE.Color(tav.evento))
  }
  return { cronometro }
}
