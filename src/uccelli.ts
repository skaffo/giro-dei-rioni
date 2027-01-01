// Gli uccelli del posto, pochi e non sempre gli stessi: sul lago gabbiani, cigni, germani e l'airone; il nibbio bruno che
// gira in quota e la poiana sopra i prati; le rondini sopra i tetti nella bella stagione; piccioni in città e cornacchie fuori, che stanno sulla
// strada e si alzano quando arriva un'auto. Forme semplici fatte qui, un disegno per specie.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { UniformiEvento } from './evento'
import type { Pista } from './pista'
import { sullIsola } from './isola'
import type { Stagione } from './stagioni'

type Punto = [number, number, number]
/** Le geometrie guardano verso +z; `ala` = distanza dal corpo lungo l'apertura (col segno), 0 per il corpo. */
function finisci(g: THREE.BufferGeometry, colore: (x: number, y: number, z: number) => string) {
  g = g.index ? g.toNonIndexed() : g
  g.deleteAttribute('uv')
  const P = g.attributes.position, C = new Float32Array(P.count * 3), c = new THREE.Color()
  for (let i = 0; i < P.count; i += 3) {
    const m = [0, 1, 2].map((k) => (P.getComponent(i, k) + P.getComponent(i + 1, k) + P.getComponent(i + 2, k)) / 3)
    c.set(colore(m[0], m[1], m[2])); for (let k = 0; k < 3; k++) c.toArray(C, (i + k) * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3))
  if (!g.attributes.ala) g.setAttribute('ala', new THREE.BufferAttribute(new Float32Array(P.count), 1))
  return g
}
const uovo = (c: Punto, r: Punto, colore: string | ((x: number, y: number, z: number) => string), piega = 0) => {
  const g = new THREE.SphereGeometry(1, 10, 7); g.rotateX(Math.PI / 2); g.scale(...r); if (piega) g.rotateX(piega); g.translate(...c)
  return finisci(g, typeof colore === 'string' ? () => colore : colore)
}
const cono = (da: Punto, a: Punto, r: number, colore: string) => {
  const v = new THREE.Vector3(a[0] - da[0], a[1] - da[1], a[2] - da[2]), g = new THREE.ConeGeometry(r, v.length(), 5)
  g.translate(0, v.length() / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())); g.translate(...da)
  return finisci(g, () => colore)
}
const collo = (punti: Punto[], r: number, colore: string) => finisci(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(punti.map((p) => new THREE.Vector3(...p))), 12, r, 6), () => colore)
/** Le due ali: per ogni passo lungo l'apertura, bordo davanti e dietro. `[distanza, davanti, dietro, colore]` */
function ali(profilo: [number, number, number, string][], y: number) {
  const P: number[] = [], A: number[] = [], C: number[] = [], c = new THREE.Color()
  for (const lato of [-1, 1]) for (let i = 1; i < profilo.length; i++) {
    const [a, af, ab] = profilo[i - 1], [b, bf, bb, tinta] = profilo[i], q: Punto[] = [[a, y, af], [a, y, ab], [b, y, bf], [b, y, bb]]
    for (const k of lato > 0 ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]) { const [x, yy, z] = q[k]; P.push(x * lato, yy, z); A.push(x * lato); C.push(...c.set(tinta).toArray()) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('ala', new THREE.Float32BufferAttribute(A, 1))
  g.computeVertexNormals()
  return g
}
const coda = (z0: number, z1: number, larga: number, forca: number, y: number, colore: string) => {
  const g = new THREE.BufferGeometry(), a: Punto = [-larga * 0.3, y, z0], b: Punto = [larga * 0.3, y, z0], c: Punto = [-larga, y, z1], d: Punto = [larga, y, z1], m: Punto = [0, y, z1 + forca]
  g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...m, ...c, ...a, ...b, ...m, ...b, ...d, ...m].flat(), 3)); g.computeVertexNormals()
  return finisci(g, () => colore)
}

const BIANCO = '#f4f4f0', GRIGIO = '#aeb6bf', NERO = '#23252a', BECCO = '#e0a21c'
const zampe = (h: number, dx: number, z: number, c: string) => [-1, 1].map((l) => cono([l * dx, h, z], [l * dx, 0, z + 0.01], 0.012, c))
const FORME: Record<string, () => THREE.BufferGeometry[]> = {
  gabbiano: () => [uovo([0, 0, 0], [0.075, 0.075, 0.2], BIANCO), uovo([0, 0.03, 0.2], [0.048, 0.048, 0.06], BIANCO), cono([0, 0.025, 0.24], [0, 0.015, 0.31], 0.015, BECCO), coda(-0.14, -0.31, 0.075, 0.0, 0.01, BIANCO),
    ali([[0.04, 0.1, -0.09, GRIGIO], [0.24, 0.13, -0.07, GRIGIO], [0.44, 0.07, -0.08, GRIGIO], [0.58, -0.02, -0.11, NERO], [0.66, -0.1, -0.13, NERO]], 0.035)],
  gabbianoFermo: () => [uovo([0, 0.09, 0], [0.085, 0.085, 0.2], (_x, y) => y > 0.1 ? GRIGIO : BIANCO), uovo([0, 0.21, 0.17], [0.05, 0.052, 0.06], BIANCO), cono([0, 0.14, 0.12], [0, 0.24, 0.17], 0.055, BIANCO), cono([0, 0.205, 0.215], [0, 0.19, 0.285], 0.015, BECCO), cono([0, 0.11, -0.12], [0, 0.13, -0.32], 0.045, NERO)],
  cigno: () => [uovo([0, 0.13, -0.05], [0.25, 0.21, 0.5], BIANCO), uovo([0.12, 0.23, -0.12], [0.13, 0.13, 0.4], '#fbfbf8', 0.12), uovo([-0.12, 0.23, -0.12], [0.13, 0.13, 0.4], '#fbfbf8', 0.12), cono([0, 0.2, -0.4], [0, 0.33, -0.7], 0.12, BIANCO),
    collo([[0, 0.16, 0.32], [0, 0.3, 0.47], [0, 0.52, 0.42], [0, 0.72, 0.38], [0, 0.82, 0.47]], 0.052, BIANCO), uovo([0, 0.82, 0.51], [0.058, 0.06, 0.095], BIANCO), cono([0, 0.815, 0.57], [0, 0.76, 0.71], 0.034, '#e4702a'), uovo([0, 0.845, 0.585], [0.022, 0.022, 0.028], NERO)],
  germano: () => [uovo([0, 0.06, -0.02], [0.1, 0.085, 0.21], (_x, _y, z) => z > 0.08 ? '#5b3524' : z < -0.15 ? NERO : '#b9b6ac'), collo([[0, 0.08, 0.13], [0, 0.17, 0.17], [0, 0.22, 0.18]], 0.036, '#1f6b46'), uovo([0, 0.235, 0.195], [0.043, 0.045, 0.06], '#1f6b46'), cono([0, 0.225, 0.24], [0, 0.205, 0.32], 0.02, '#d9b93a'), cono([0, 0.09, -0.18], [0, 0.13, -0.28], 0.035, BIANCO)],
  germana: () => [uovo([0, 0.06, -0.02], [0.095, 0.08, 0.2], (x, _y, z) => Math.sin(x * 90 + z * 70) > 0.2 ? '#7b5c3b' : '#96754d'), collo([[0, 0.08, 0.12], [0, 0.16, 0.16], [0, 0.2, 0.17]], 0.034, '#96754d'), uovo([0, 0.215, 0.185], [0.04, 0.042, 0.056], '#8a6a45'), cono([0, 0.205, 0.23], [0, 0.19, 0.3], 0.019, '#b06b2c'), cono([0, 0.09, -0.17], [0, 0.12, -0.27], 0.035, '#a88a62')],
  airone: () => [...zampe(0.5, 0.05, 0, '#6d6a4e'), uovo([0, 0.6, -0.03], [0.11, 0.12, 0.27], '#8f9aa6', -0.45), cono([0, 0.53, -0.18], [0, 0.42, -0.36], 0.07, '#4a525c'), collo([[0, 0.68, 0.16], [0, 0.78, 0.28], [0, 0.93, 0.2], [0, 1.08, 0.2], [0, 1.15, 0.26]], 0.032, '#dfe2e3'), uovo([0, 1.155, 0.29], [0.036, 0.036, 0.07], BIANCO), cono([0, 1.15, 0.34], [0, 1.13, 0.52], 0.02, '#d79a35'), cono([0, 1.175, 0.27], [0, 1.15, 0.12], 0.014, NERO)],
  nibbio: () => [uovo([0, 0, 0], [0.085, 0.08, 0.27], '#4a3526'), uovo([0, 0.02, 0.27], [0.055, 0.052, 0.075], '#8d7f70'), cono([0, 0.015, 0.32], [0, -0.02, 0.38], 0.018, NERO), coda(-0.2, -0.56, 0.14, 0.09, 0.0, '#5d4230'),
    ali([[0.05, 0.15, -0.12, '#5a412f'], [0.3, 0.19, -0.13, '#6d5039'], [0.55, 0.12, -0.13, '#3d2c21'], [0.72, 0.02, -0.17, '#cbb9a0'], [0.84, -0.06, -0.21, NERO]], 0.03)],
  // la poiana: più raccolta del nibbio, ali larghe a punta tonda con la macchia scura al polso, coda corta e tonda (senza forca)
  poiana: () => [uovo([0, 0, 0], [0.09, 0.085, 0.24], (_x, y) => y < -0.01 ? '#cbb89a' : '#5a4331'), uovo([0, 0.02, 0.24], [0.058, 0.055, 0.07], '#6e5540'), cono([0, 0.015, 0.29], [0, -0.02, 0.34], 0.018, NERO), coda(-0.19, -0.42, 0.13, 0, 0.0, '#8a6c50'),
    ali([[0.05, 0.16, -0.15, '#8a7155'], [0.27, 0.19, -0.18, '#b9a383'], [0.43, 0.16, -0.17, '#4a3626'], [0.56, 0.1, -0.15, '#cdbb9c'], [0.66, 0.0, -0.09, '#2a211a']], 0.03)],
  rondine: () => [uovo([0, 0, 0], [0.028, 0.028, 0.085], (_x, y) => y < -0.004 ? BIANCO : '#1f2c4a'), uovo([0, 0.004, 0.08], [0.022, 0.022, 0.025], '#1f2c4a'), coda(-0.06, -0.17, 0.05, 0.07, 0, '#1a2338'), ali([[0.015, 0.045, -0.025, '#22304f'], [0.09, 0.035, -0.025, '#22304f'], [0.17, -0.05, -0.075, '#1a2338']], 0.01)],
  piccione: () => [...zampe(0.09, 0.03, 0.02, '#b5594b'), uovo([0, 0.14, -0.01], [0.062, 0.062, 0.14], (_x, _y, z) => z > 0.07 ? '#4f6f6a' : '#8b95a1'), uovo([0, 0.235, 0.115], [0.032, 0.034, 0.04], '#5b6674'), cono([0, 0.16, 0.08], [0, 0.26, 0.12], 0.045, '#56706f'), cono([0, 0.23, 0.145], [0, 0.22, 0.185], 0.01, NERO), cono([0, 0.13, -0.1], [0, 0.11, -0.24], 0.04, '#4b535d')],
  piccioneVolo: () => [uovo([0, 0, 0], [0.058, 0.058, 0.14], '#8b95a1'), uovo([0, 0.03, 0.15], [0.032, 0.032, 0.042], '#56706f'), coda(-0.11, -0.25, 0.07, 0, 0, '#5c6570'), ali([[0.03, 0.08, -0.07, '#9aa4b0'], [0.17, 0.1, -0.07, '#9aa4b0'], [0.31, 0.0, -0.08, '#4b535d']], 0.03)],
  cornacchia: () => [...zampe(0.12, 0.035, 0.02, NERO), uovo([0, 0.19, -0.01], [0.075, 0.078, 0.18], (_x, _y, z) => z > 0.12 ? NERO : '#a5a5a0'), uovo([0, 0.305, 0.15], [0.045, 0.047, 0.058], NERO), cono([0, 0.21, 0.1], [0, 0.34, 0.15], 0.06, NERO), cono([0, 0.3, 0.19], [0, 0.285, 0.265], 0.017, NERO), cono([0, 0.18, -0.1], [0, 0.13, -0.33], 0.07, NERO)],
  cornacchiaVolo: () => [uovo([0, 0, 0], [0.07, 0.07, 0.18], '#a5a5a0'), uovo([0, 0.02, 0.19], [0.045, 0.045, 0.06], NERO), cono([0, 0.015, 0.23], [0, 0, 0.31], 0.017, NERO), coda(-0.13, -0.32, 0.08, 0, 0, NERO), ali([[0.04, 0.1, -0.1, NERO], [0.25, 0.12, -0.1, NERO], [0.47, 0.0, -0.14, NERO]], 0.03)],
}

interface Uccello {
  specie: string; i: number
  /** cerchio (volo e galleggianti): centro, raggio, velocità in m/s col segno, fase */
  x: number; y: number; z: number; r: number; v: number; fase: number
  /** in volo: quanto batte le ali; a terra sulla strada: quando è scappato */
  modo: 'gira' | 'nuota' | 'fermo' | 'strada'; scappa?: { t: number; dx: number; dz: number; specie: string; i: number }
}

export class Uccelli {
  private tutti: Uccello[] = []
  private mesh = new Map<string, THREE.InstancedMesh>()
  private quanti = new Map<string, number>()
  private gruppo = new THREE.Group()
  private t = Math.random() * 100
  private lontani = 0
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private p = new THREE.Vector3(); private s = new THREE.Vector3()

  constructor(scena: THREE.Scene, pista: Pista, private u: UniformiEvento, stagione: Stagione, leggera: boolean) {
    const caso = Math.random, tra = (a: number, b: number) => a + caso() * (b - a), L = pista.lunghezza, acqua = pista.dati.acqua ?? 198
    const lato = (s: number, d: number) => { const a = pista.a(s); return { x: a.x - a.tz * d, z: a.z + a.tx * d, y: a.y, tx: a.tx, tz: a.tz } }
    const posa = (o: Omit<Uccello, 'i'>) => { const i = this.quanti.get(o.specie) ?? 0; this.quanti.set(o.specie, i + 1); const n = { ...o, i }; this.tutti.push(n); return n }
    // specchi d'acqua che si vedono dalla strada: abbastanza larghi da girarci dentro
    const isola = sullIsola(pista.dati.origine), inAcqua = (x: number, z: number, r: number) => !isola(x, z, r) && [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => pista.quotaTerreno(x + a, z + b) < acqua - 0.35)
    const specchi: { s: number; x: number; z: number; d: number }[] = []
    for (let s = 60; s < L - 20; s += 25) for (const l of [-1, 1]) for (let d = 10; d < 75; d += 6) { const a = lato(s, d * l); if (a.y < acqua + 25 && inAcqua(a.x, a.z, 6)) { specchi.push({ s, x: a.x, z: a.z, d }); break } }
    const prendi = (lontano = 0) => { const v = specchi.filter((k) => !usati.some((s) => Math.abs(s - k.s) < 120)), k = v[Math.floor(caso() * v.length)]; if (k) usati.push(k.s); return k && { ...k, lontano } }, usati: number[] = []
    if (specchi.length) {
      const giri = Math.max(1, Math.min(3, Math.round(specchi.length / 14)))
      for (let g = 0; g < giri; g++) {
        const k = prendi(); if (!k) break
        for (let n = 0, quanti = leggera ? 3 : 3 + Math.floor(caso() * 3); n < quanti; n++) posa({ specie: 'gabbiano', modo: 'gira', x: k.x + tra(-9, 9), y: acqua + tra(7, 17), z: k.z + tra(-9, 9), r: tra(9, 24), v: tra(6.5, 9) * (caso() < 0.5 ? -1 : 1), fase: tra(0, 6.28) })
        if (caso() < 0.6) for (let n = 0; n < 3; n++) this.nuota(posa, 'gabbianoFermo', k, inAcqua, acqua, caso)
      }
      // i cigni reali a gruppetti (sul lungolago di Lecco sono tanti), i germani in due branchi
      for (let g = 0, gruppi = leggera ? 1 : Math.min(3, 1 + Math.floor(specchi.length / 20)); g < gruppi; g++) {
        const c = prendi(); if (!c) break
        for (let n = 0, quanti = 2 + Math.floor(caso() * 3); n < quanti; n++) this.nuota(posa, 'cigno', c, inAcqua, acqua, caso)
      }
      for (let g = 0; g < (leggera ? 1 : 2); g++) {
        const a = prendi(); if (a) for (const k of ['germano', 'germana', 'germana', 'germano', 'germana', 'germano'].slice(0, 2 + Math.floor(caso() * 5))) this.nuota(posa, k, a, inAcqua, acqua, caso)
      }
      // l'airone sta fermo dove l'acqua è bassa
      if (caso() < 0.6) riva: for (let n = 0; n < 60; n++) {
        const k = specchi[Math.floor(caso() * specchi.length)], b = tra(0, 6.28)
        for (let d = 0; d < 14; d += 1) { const x = k.x + Math.cos(b) * d, z = k.z + Math.sin(b) * d, f = pista.quotaTerreno(x, z) - acqua; if (f > -0.32 && f < -0.08 && !pista.sullaStrada(x, z, 4)) { posa({ specie: 'airone', modo: 'fermo', x, y: Math.min(acqua - 0.14, acqua + f + 0.04), z, r: 0, v: 0, fase: b }); break riva } }
      }
    }
    const freddo = stagione === 'inverno', quota = pista.a(L / 2).y
    if (!freddo && caso() < 0.75) { const a = lato(tra(0.25, 0.75) * L, tra(-70, 70)); for (let n = 0; n < (caso() < 0.4 ? 2 : 1); n++) posa({ specie: 'nibbio', modo: 'gira', x: a.x + n * 14, y: Math.max(a.y, pista.quotaTerreno(a.x, a.z)) + tra(34, 52), z: a.z, r: tra(20, 34), v: 8.5, fase: n * 2.6 }) }
    // la poiana c'è tutto l'anno (il nibbio d'inverno è in Africa): gira larga sopra i prati, più in là della strada
    if (caso() < (freddo ? 0.7 : 0.5)) { const a = lato(tra(0.15, 0.85) * L, tra(60, 140) * (caso() < 0.5 ? -1 : 1)); for (let n = 0; n < (caso() < 0.3 ? 2 : 1); n++) posa({ specie: 'poiana', modo: 'gira', x: a.x + n * 20, y: Math.max(a.y, pista.quotaTerreno(a.x, a.z)) + tra(40, 70), z: a.z, r: tra(26, 44), v: 7.5, fase: n * 3.1 }) }
    if ((stagione === 'primavera' || stagione === 'estate') && quota < 900 && caso() < 0.7) { const a = lato(tra(0.2, 0.8) * L, tra(-14, 14)); for (let n = 0; n < (leggera ? 5 : 9); n++) posa({ specie: 'rondine', modo: 'gira', x: a.x + tra(-12, 12), y: a.y + tra(13, 22), z: a.z + tra(-12, 12), r: tra(10, 26), v: tra(10, 14) * (caso() < 0.5 ? -1 : 1), fase: tra(0, 6.28) }) }
    // sulla strada: piccioni fra le case, cornacchie dove le case sono rade; e uno stormo di piccioni in ogni piazza vera
    // del percorso (le vie di OpenStreetMap che si chiamano «Piazza…»), fino a tre
    const vie = (pista.dati as { vie?: [string, number, string][] }).vie ?? [], tot = vie.reduce((a, v) => a + v[1], 0) || 1, inPiazza: number[] = []
    for (let i = 0, s0 = 0; i < vie.length; i++) { const l = (vie[i][1] / tot) * L; if (/^piazz/i.test(vie[i][0]) && l > 12 && s0 + l / 2 > 40) inPiazza.push(s0 + l / 2); s0 += l }
    const punti = [...inPiazza.slice(0, 3).map((s) => ({ s, piazza: true })), ...Array.from({ length: L > 2500 ? 3 : 2 }, (_, g, n = L > 2500 ? 3 : 2) => ({ s: L * (0.18 + (0.7 * (g + tra(0.15, 0.85))) / n), piazza: false }))]
    for (const { s, piazza } of punti) {
      if (!piazza && (Math.abs(pista.curvatura(s)) > 0.02 || inPiazza.some((q) => Math.abs(q - s) < 60))) continue
      const c0 = lato(s, 0), case_ = pista.dati.edifici.filter((o) => Math.hypot(o.p[0][0] - c0.x, o.p[0][1] - c0.z) < 70).length, specie = piazza || case_ > 9 ? 'piccione' : 'cornacchia', w = pista.a(s).w / 2 - 0.9
      for (let n = 0, quanti = piazza ? (leggera ? 6 : 9 + Math.floor(caso() * 8)) : specie === 'piccione' ? 4 + Math.floor(caso() * 5) : 1 + Math.floor(caso() * 2); n < quanti; n++) {
        const f = lato(s + tra(piazza ? -8 : -2.5, piazza ? 8 : 2.5), tra(-1, 1) * w), v = this.quanti.get(`${specie}Volo`) ?? 0
        this.quanti.set(`${specie}Volo`, v + 1)
        posa({ specie, modo: 'strada', x: f.x, y: f.y + 0.01, z: f.z, r: 0, v: 0, fase: tra(0, 6.28), scappa: { t: -1, dx: 0, dz: 0, specie: `${specie}Volo`, i: v } })
      }
    }
    if (!this.tutti.length) return
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, envMapIntensity: 0.6, side: THREE.DoubleSide })
    // le ali girano attorno alla spalla, la punta un attimo in ritardo; ogni tanto si plana
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ala; attribute vec2 aBatte;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (ala != 0.0) { float su = 0.12 + aBatte.y * sin(aBatte.x - abs(ala) * 1.6), l = abs(ala); transformed.x = sign(ala) * l * cos(su); transformed.y += l * sin(su); }`)
    }
    for (const [k, n] of this.quanti) {
      const g = mergeGeometries(FORME[k]())!, me = new THREE.InstancedMesh(g, mat, n)
      g.setAttribute('aBatte', new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(THREE.DynamicDrawUsage))
      me.name = `uccelli-${k}`; me.frustumCulled = false; me.castShadow = k === 'piccione' || k === 'cornacchia'
      this.mesh.set(k, me); this.gruppo.add(me)
    }
    this.gruppo.name = 'uccelli'; scena.add(this.gruppo); this.aggiorna(0, new THREE.Vector3(), [])
  }

  /** Un galleggiante che gira piano in un posto libero vicino a `k`. */
  private nuota(posa: (o: Omit<Uccello, 'i'>) => void, specie: string, k: { x: number; z: number }, inAcqua: (x: number, z: number, r: number) => boolean, acqua: number, caso: () => number) {
    for (let n = 0; n < 12; n++) {
      const x = k.x + (caso() - 0.5) * 12, z = k.z + (caso() - 0.5) * 12, r = 1.5 + caso() * 3
      if (!inAcqua(x, z, r + 0.6)) continue
      posa({ specie, modo: 'nuota', x, y: acqua - 0.02, z, r, v: (0.25 + caso() * 0.2) * (caso() < 0.5 ? -1 : 1), fase: caso() * 6.28 }); return
    }
  }

  private metti(specie: string, i: number, x: number, y: number, z: number, gira: number, piega: number, su: number, scala: number, batte = 0, quanto = 0) {
    const me = this.mesh.get(specie)!
    this.e.set(-su, gira, piega); this.q.setFromEuler(this.e)
    me.setMatrixAt(i, this.m.compose(this.p.set(x, y, z), this.q, this.s.setScalar(scala)))
    ;(me.geometry.attributes.aBatte as THREE.InstancedBufferAttribute).setXY(i, batte, quanto)
  }

  /** Ogni fotogramma. `auto` = dove sono le auto in gara: chi sta sulla strada si alza prima che arrivino. */
  aggiorna(dt: number, occhio: THREE.Vector3, auto: THREE.Vector3[]) {
    if (!this.tutti.length) return
    const t = (this.t += dt), notte = this.u.uNotte.value > 0.5, brutto = this.u.uBagnato.value > 0.9 || this.u.uNeve.value > 0.6
    // tornano a terra solo quando non c'è più nessuno in giro
    let vicino = false
    for (const o of this.tutti) {
      const lungi = (o.x - occhio.x) ** 2 + (o.z - occhio.z) ** 2 > (o.specie === 'nibbio' || o.specie === 'poiana' ? 500 : 320) ** 2
      if (o.modo === 'gira') {
        const w = o.v / o.r, a = o.fase + t * w, r = o.r * (1 + 0.18 * Math.sin(t * 0.23 + o.fase * 3)), nascosto = lungi || notte || (brutto && o.specie !== 'gabbiano')
        const plana = o.specie === 'nibbio' || o.specie === 'poiana' ? 0.93 : o.specie === 'rondine' ? 0.1 : 0.35, k = THREE.MathUtils.smoothstep(Math.sin(t * 0.55 + o.fase * 5) * 0.5 + 0.5, plana, Math.min(1, plana + 0.2))
        this.metti(o.specie, o.i, o.x + Math.cos(a) * r, o.y + Math.sin(t * 0.4 + o.fase * 2) * o.r * 0.09, o.z + Math.sin(a) * r, o.v > 0 ? -a : Math.PI - a, (o.v > 0 ? -1 : 1) * Math.min(0.6, (o.v * o.v) / (o.r * 9.8)), 0, nascosto ? 0 : o.specie === 'nibbio' ? 1.15 : o.specie === 'poiana' ? 1.05 : 1, t * (o.specie === 'rondine' ? 26 : o.specie === 'nibbio' || o.specie === 'poiana' ? 9 : 14) + o.fase * 7, k * (o.specie === 'rondine' ? 0.7 : 0.5))
      } else if (o.modo === 'nuota') {
        const a = o.fase + (t * o.v) / o.r
        this.metti(o.specie, o.i, o.x + Math.cos(a) * o.r, o.y + Math.sin(t * 1.3 + o.fase) * 0.012, o.z + Math.sin(a) * o.r, o.v > 0 ? -a : Math.PI - a, Math.sin(t * 1.1 + o.fase) * 0.02, 0, lungi ? 0 : 1)
      } else if (o.modo === 'fermo') this.metti(o.specie, o.i, o.x, o.y, o.z, o.fase + Math.sin(t * 0.13) * 0.3, 0, 0, lungi || notte ? 0 : 1)
      else {
        const f = o.scappa!
        for (const c of auto) {
          const dx = o.x - c.x, dz = o.z - c.z, d2 = dx * dx + dz * dz
          if (d2 < 90 * 90) vicino = true
          // quando la gara sta per partire qualcuno è già lì davanti: ognuno si alza un attimo dopo l'altro
          if (f.t < 0 && d2 < (26 + (o.fase % 1) * 9) ** 2) { const d = Math.sqrt(d2) || 1, g = (o.fase - 3.14) * 0.35; f.t = 0; f.dx = (dx * Math.cos(g) - dz * Math.sin(g)) / d; f.dz = (dx * Math.sin(g) + dz * Math.cos(g)) / d }
        }
        if (f.t >= 0) f.t += dt
        const aTerra = f.t < 0, k = Math.max(0, f.t), corre = 7.5 * k + 1.6 * Math.min(k, 3) ** 2, alto = 4.4 * k - 0.18 * Math.min(k, 9) ** 2, via = k > 9
        // a terra beccano: il corpo si china a scatti
        this.metti(o.specie, o.i, o.x, o.y, o.z, o.fase + Math.floor(t * 0.4 + o.fase) * 1.3, 0, -0.5 * Math.max(0, Math.sin(t * 5 + o.fase * 9)) * (Math.sin(t * 0.9 + o.fase * 4) > 0.2 ? 1 : 0), aTerra && !lungi && !notte ? 1 : 0)
        this.metti(f.specie, f.i, o.x + f.dx * corre, o.y + 0.15 + alto, o.z + f.dz * corre, Math.atan2(f.dx, f.dz), 0, k < 2 ? 0.45 : 0.15, aTerra || via ? 0 : 1, t * 30 + o.fase * 7, 0.95)
      }
    }
    this.lontani = vicino ? 0 : this.lontani + dt
    if (this.lontani > 4) for (const o of this.tutti) if (o.scappa) o.scappa.t = -1
    for (const me of this.mesh.values()) { me.instanceMatrix.needsUpdate = true; me.geometry.attributes.aBatte.needsUpdate = true }
  }
}
