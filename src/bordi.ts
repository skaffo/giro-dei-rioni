// I bordi veri delle strade fuori dai paesi: la banchina di ghiaia e terra a filo dell'asfalto al posto del marciapiede,
// e il guardrail dal lato valle dove la strada corre sopra una scarpata.
//
// Paese o no lo dicono le case vere della tappa (entro 40 m dalla strada resta il marciapiede, come in città).
// Il guardrail va dove lo chiede la norma (DM 223/1992 e DM 21/6/2004: barriere dove il ciglio sta sopra una scarpata o un
// dirupo): qui, dove il terreno vero della tappa scende di almeno 2 m entro 8 m dal bordo dell'asfalto. OpenStreetMap e
// Overture ne hanno mappati appena 3,5 km in tutta la provincia: troppo pochi per fidarsi solo di quelli. Per i tratti
// mappati a mano resta `veri` (non ancora usato dalle tappe).
// Nastro d'acciaio zincato a doppia onda su paletti ogni 2 m, come sulle provinciali lombarde; ai capi il terminale che
// scende a terra.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Pista } from './pista'

export interface Bordi {
  /** per punto del percorso: 1 = paese (marciapiede), 0 = fuori (banchina) */
  paese: Uint8Array
  /** per lato (0 sinistra, 1 destra) e per punto: 1 = guardrail */
  guard: [Uint8Array, Uint8Array]
}

const PAESE = 40, SCARPATA = 2, LONTANO = 8, MINIMO = 16, BUCO = 10

/** Dove è paese e dove va il guardrail. `veri`: tratti [s0, s1, lato] di guardrail mappati (OpenStreetMap). */
export function bordiDi(p: Pista, veri: [number, number, number][] = []): Bordi {
  const n = p.n, paese = new Uint8Array(n), guard: [Uint8Array, Uint8Array] = [new Uint8Array(n), new Uint8Array(n)]
  // le tappe in città (senza settori) restano tutte col marciapiede
  if (!p.dati.settore) { paese.fill(1); return { paese, guard } }
  // le case in una griglia da 40 m
  const griglia = new Map<string, number[]>()
  for (const e of p.dati.edifici) for (const [x, z] of e.p) {
    const k = `${Math.floor(x / PAESE)},${Math.floor(z / PAESE)}`; let g = griglia.get(k); if (!g) griglia.set(k, (g = [])); g.push(x, z)
  }
  const vicine = (x: number, z: number) => {
    const i0 = Math.floor(x / PAESE), j0 = Math.floor(z / PAESE)
    for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
      const g = griglia.get(`${i},${j}`); if (!g) continue
      for (let q = 0; q < g.length; q += 2) if (Math.hypot(g[q] - x, g[q + 1] - z) < PAESE) return true
    }
    return false
  }
  for (let i = 0; i < n; i++) paese[i] = vicine(p.X[i], p.Z[i]) ? 1 : 0
  // il paese si allunga di 20 m ai due capi: il marciapiede non finisce sull'ultima casa
  const allarga = Uint8Array.from(paese)
  for (let i = 0; i < n; i++) if (paese[i]) for (let j = i; j >= 0 && p.S[i] - p.S[j] < 20; j--) allarga[j] = 1
  for (let i = n - 1; i >= 0; i--) if (paese[i]) for (let j = i; j < n && p.S[j] - p.S[i] < 20; j++) allarga[j] = 1
  paese.set(allarga)

  for (let i = 0; i < n; i++) {
    if (paese[i] || p.galleria(p.S[i], 6)) continue
    const nx = -p.TZ[i], nz = p.TX[i], w = p.W[i] / 2, y = p.Y[i]
    for (const [k, l] of [[0, -1], [1, 1]] as const) {
      let basso = Infinity
      for (const d of [2.5, 5, LONTANO]) basso = Math.min(basso, p.quotaTerreno(p.X[i] + nx * (w + d) * l, p.Z[i] + nz * (w + d) * l))
      if (y - basso >= SCARPATA) guard[k][i] = 1
    }
  }
  for (const [s0, s1, l] of veri) for (let i = 0; i < n; i++) if (p.S[i] >= s0 && p.S[i] <= s1 && !paese[i]) guard[l > 0 ? 1 : 0][i] = 1
  // si chiudono i buchi corti e si tolgono i pezzi troppo corti
  for (const g of guard) {
    let ultimo = -1
    for (let i = 0; i < n; i++) if (g[i]) {
      if (ultimo >= 0 && i - ultimo > 1 && p.S[i] - p.S[ultimo] < BUCO && !paese.subarray(ultimo, i).some((v) => v)) g.fill(1, ultimo, i)
      ultimo = i
    }
    for (let i = 0; i < n;) {
      if (!g[i]) { i++; continue }
      let j = i; while (j + 1 < n && g[j + 1]) j++
      if (p.S[j] - p.S[i] < MINIMO) g.fill(0, i, j + 1)
      i = j + 1
    }
  }
  return { paese, guard }
}

/** I tratti continui di guardrail: [primo punto, ultimo punto, lato ±1]. */
export function tratti(b: Bordi): [number, number, number][] {
  const r: [number, number, number][] = []
  b.guard.forEach((g, k) => { for (let i = 0; i < g.length;) { if (!g[i]) { i++; continue } let j = i; while (j + 1 < g.length && g[j + 1]) j++; r.push([i, j, k ? 1 : -1]); i = j + 1 } })
  return r
}

// il nastro visto in sezione: (in fuori dal filo del paletto verso la strada, quota); due onde, alto 31 cm, in cima a 75 cm
const NASTRO: [number, number][] = [[0.02, 0.44], [0.075, 0.475], [0.08, 0.53], [0.035, 0.595], [0.08, 0.66], [0.075, 0.715], [0.02, 0.75]]

/** Il guardrail lungo i tratti: nastro, paletti ogni 2 m, terminali a terra. `dove` = distanza del nastro dal bordo. */
export function creaGuardrail(scena: THREE.Scene, p: Pista, b: Bordi, dove = 0.42, leggera = false) {
  const P: number[] = [], I: number[] = [], pali: THREE.BufferGeometry[] = []
  const palo = new THREE.BoxGeometry(0.1, 1, 0.055).translate(0, 0.5 - 0.25, 0).toNonIndexed() // 75 cm fuori terra, il resto infisso
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), su = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1)
  for (const [i0, i1, l] of tratti(b)) {
    const s0 = p.S[i0], s1 = p.S[i1], L = s1 - s0
    // il nastro: un anello ogni ~1,5 m, che ai capi (4 m) scende a terra
    const passi = Math.max(2, Math.ceil(L / 1.5)), base = P.length / 3
    for (let k = 0; k <= passi; k++) {
      const s = s0 + (L * k) / passi, a = p.a(s), nx = -a.tz * l, nz = a.tx * l
      const capo = Math.min(s - s0, s1 - s) / 4, giù = capo < 1 ? 1 - capo : 0
      const d = a.w / 2 + dove + giù * 0.35 // il terminale si allarga e scende
      for (const [f, h] of NASTRO) {
        const dd = d + 0.1 - f // il nastro sporge verso la strada dal filo dei paletti
        P.push(a.x + nx * dd, a.y + h * (1 - giù * 0.9) - giù * 0.05, a.z + nz * dd)
      }
      if (k < passi) {
        const r = NASTRO.length, c = base + k * r
        for (let j = 0; j < r - 1; j++) I.push(c + j, c + j + 1, c + r + j, c + j + 1, c + r + j + 1, c + r + j)
      }
    }
    // i paletti: ogni 2 m (ogni 4 in grafica leggera), dietro il nastro
    const ogni = leggera ? 4 : 2
    for (let s = s0 + 2; s < s1 - 2; s += ogni) {
      const a = p.a(s), nx = -a.tz * l, nz = a.tx * l, d = a.w / 2 + dove + 0.14
      q.setFromAxisAngle(su, Math.atan2(a.tx, a.tz))
      pali.push(palo.clone().applyMatrix4(m.compose(v.set(a.x + nx * d, a.y, a.z + nz * d), q, S)))
    }
  }
  if (!I.length) return null
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals()
  const zinco = new THREE.MeshStandardMaterial({ color: '#c3c8c9', metalness: 0.35, roughness: 0.45, side: THREE.DoubleSide })
  const gruppo = new THREE.Group(); gruppo.name = 'guardrail'
  const nastro = new THREE.Mesh(g, zinco); nastro.castShadow = nastro.receiveShadow = true
  gruppo.add(nastro)
  if (pali.length) { const pp = new THREE.Mesh(mergeGeometries(pali)!, new THREE.MeshStandardMaterial({ color: '#a9adaf', metalness: 0.3, roughness: 0.6 })); pp.castShadow = true; gruppo.add(pp) }
  scena.add(gruppo)
  return gruppo
}
