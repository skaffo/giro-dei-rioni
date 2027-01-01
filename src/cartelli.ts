// I cartelloni coi detti lecchesi, su due pali oltre la transenna e girati verso chi arriva. Nella vista dall'alto si
// sdraiano all'indietro, come un leggio: in piedi, da lassù, si vedrebbe solo il bordo.
// Stanno solo dove si leggono: strada dritta prima, niente case in mezzo; e gli alberi davanti non si piantano (`copre`).

import * as THREE from 'three'
import { PER_TAPPA } from './detti'
import type { Curva } from './curve'
import type { Pista } from './pista'

const LARGO = 6, ALTO = 2.06
interface Posto { s: number; lato: number; k: number; x: number; y: number; z: number; tx: number; tz: number; riga: number; fuori: number }

/** Verso dove guarda: chi arriva, e un po' la mezzeria. I pali stanno dietro al pannello con lo stesso giro. */
const giro = (c: Posto) => Math.atan2(-c.tx, -c.tz) + c.lato * 0.2

export class Cartelli {
  readonly posti: Posto[] = []
  readonly gruppo = new THREE.Group()
  private g = new THREE.BufferGeometry()
  private alto: boolean | null = null

  constructor(p: Pista, curve: Curva[], trama: THREE.Texture, ombre: boolean) {
    const case_ = p.dati.edifici.map((e) => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of e.p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) } return { p: e.p, x0, x1, z0, z1 } })
    const dentroCasa = (x: number, z: number) => case_.some((e) => {
      if (x < e.x0 || x > e.x1 || z < e.z0 || z > e.z1) return false
      let c = false
      for (let i = 0, j = e.p.length - 1; i < e.p.length; j = i++) { const a = e.p[i], b = e.p[j]; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c }
      return c
    })
    const sullaVia = (x: number, z: number) => p.dati.strade.some((st) => st.p.some(([ax, az], k) => {
      if (k === st.p.length - 1) return false
      const [bx, bz] = st.p[k + 1], dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
      return Math.hypot(ax + dx * u - x, az + dz * u - z) < st.w / 2 + 0.4
    }))
    const archi = p.dati.porte.map((o) => p.sPorta(o))
    const prova = (s: number, lato: number, k: number): Posto | null => {
      const a = p.a(s), mezzo = (LARGO / 2) * k, d = a.w / 2 + 0.75 + mezzo
      const punto = (dd: number) => [a.x - a.tz * dd * lato, a.z + a.tx * dd * lato] as const
      for (const u of [-1, -0.5, 0, 0.5, 1]) { const [x, z] = punto(d + mezzo * u * 1.12); if (dentroCasa(x, z) || p.sullaStrada(x, z, 0.2)) return null }
      for (const u of [-0.8, 0.8]) { const [x, z] = punto(d + mezzo * u); if (sullaVia(x, z)) return null }
      // da dove si legge: a 14 e a 30 metri, dalla mezzeria, lo sguardo non deve attraversare una casa
      const [x, z] = punto(d)
      for (const via of [14, 30]) { const o = p.a(s - via); for (let i = 1; i < 8; i++) for (const u of [-0.9, 0.9]) { const [ex, ez] = punto(d + mezzo * u); if (dentroCasa(o.x + ((ex - o.x) * i) / 8, o.z + ((ez - o.z) * i) / 8)) return null } }
      const terra = p.quotaTerreno(x, z), [ex, ez] = punto(d + mezzo), fuori = p.quotaTerreno(ex, ez)
      const sale = Math.max(terra, fuori, a.y) - a.y
      if (sale > 2.6 || terra < a.y - 4) return null
      return { s, lato, k, x, y: a.y + Math.max(1.95, sale + 0.8) + (ALTO * k) / 2, z, tx: a.tx, tz: a.tz, riga: 0, fuori: d + mezzo }
    }
    let lato = -1
    for (let s = 80; s < p.traguardo - 60;) {
      const a = p.a(s), b = p.a(s - 34)
      const bene = a.tx * b.tx + a.tz * b.tz > 0.93 && !p.galleria(s, 40) && !p.galleria(s - 34, 10) && !archi.some((o) => s > o - 6 && s < o + 45) && !curve.some((c) => s > c.s0 - 12 && s < c.s1 + 26)
      let c: Posto | null = null
      if (bene) for (const k of [1, 0.82, 0.66]) { c = prova(s, lato, k) ?? prova(s, -lato, k); if (c) break }
      if (!c) { s += 6; continue }
      c.riga = this.posti.length % PER_TAPPA; this.posti.push(c); lato = -c.lato; s += 135
    }
    if (!this.posti.length) return
    const n = this.posti.length * 36
    this.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    this.g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
    this.g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2))
    const m = new THREE.Mesh(this.g, this.mat = new THREE.MeshStandardMaterial({ map: trama, emissiveMap: trama, emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.75 }))
    m.name = 'detti'; m.castShadow = ombre; m.receiveShadow = true; m.frustumCulled = false
    // i pali: due per cartellone, fermi
    const palo = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.09, 1, 7).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: '#3a4048', roughness: 0.5, metalness: 0.4 }), this.posti.length * 2), M = new THREE.Matrix4(), Q = new THREE.Quaternion()
    this.posti.forEach((c, i) => [-0.62, 0.62].forEach((u, j) => {
      const e = (LARGO / 2) * c.k * u, g = giro(c), x = c.x + Math.cos(g) * e - Math.sin(g) * 0.17, z = c.z - Math.sin(g) * e - Math.cos(g) * 0.17, y = Math.min(p.quotaTerreno(x, z), p.a(c.s).y) - 0.5
      palo.setMatrixAt(i * 2 + j, M.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(1, c.y - y - 0.15, 1)))
    }))
    palo.castShadow = ombre; palo.name = 'pali-detti'
    this.gruppo.add(m, palo)
    this.vista(false)
  }
  mat: THREE.MeshStandardMaterial | null = null

  /** Un albero o un lampione messo qui starebbe davanti a un cartellone. */
  copre(x: number, z: number, r = 0) {
    return this.posti.some((c) => {
      const dx = x - c.x, dz = z - c.z, avanti = dx * c.tx + dz * c.tz
      if (avanti > 3.5 + r || avanti < -34) return false
      const di = (-dx * c.tz + dz * c.tx) * c.lato, mezzo = (LARGO / 2) * c.k // verso l'esterno, dal centro del cartellone
      const largo = avanti < 0 ? mezzo * (1 + avanti / 60) : mezzo
      return di < largo + 0.6 + r
    })
  }

  /** In piedi per chi guida da dietro, sdraiati e un po' più grandi per chi guarda dall'alto. */
  vista(alto: boolean) {
    if (alto === this.alto || !this.posti.length) return
    this.alto = alto
    const P = this.g.attributes.position as THREE.BufferAttribute, N = this.g.attributes.normal as THREE.BufferAttribute, U = this.g.attributes.uv as THREE.BufferAttribute
    const M = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q = new THREE.Quaternion(), v = new THREE.Vector3(), w = new THREE.Vector3()
    let i = 0
    for (const c of this.posti) {
      const f = alto ? 1.28 : 1, spinta = (LARGO / 2) * c.k * (f - 1)
      // girato verso chi arriva: da dietro anche un po' verso la mezzeria
      E.set(alto ? -0.98 : -0.05, giro(c) - (alto ? c.lato * 0.2 : 0), 0)
      M.compose(v.set(c.x - c.tz * c.lato * spinta, c.y + (alto ? 0.5 : 0), c.z + c.tx * c.lato * spinta), Q.setFromEuler(E), w.set(c.k * f, c.k * f, c.k * f))
      const X = LARGO / 2, Y = ALTO / 2, v0 = 1 - (c.riga + 1) / PER_TAPPA, v1 = 1 - c.riga / PER_TAPPA
      const faccia = (q: number[][], n: number[], stampa: boolean) => {
        for (const j of [0, 1, 2, 0, 2, 3]) {
          P.setXYZ(i, ...v.set(q[j][0], q[j][1], q[j][2]).applyMatrix4(M).toArray()); N.setXYZ(i, ...w.set(n[0], n[1], n[2]).applyQuaternion(Q).toArray())
          // retro e bordo: un punto scuro della cornice stampata
          U.setXY(i++, stampa ? [0, 1, 1, 0][j] : 0.5, stampa ? [v0, v0, v1, v1][j] : v1 - 0.002)
        }
      }
      faccia([[-X, -Y, 0.05], [X, -Y, 0.05], [X, Y, 0.05], [-X, Y, 0.05]], [0, 0, 1], true)
      faccia([[X, -Y, -0.05], [-X, -Y, -0.05], [-X, Y, -0.05], [X, Y, -0.05]], [0, 0, -1], false)
      faccia([[-X, Y, 0.05], [X, Y, 0.05], [X, Y, -0.05], [-X, Y, -0.05]], [0, 1, 0], false)
      faccia([[-X, -Y, -0.05], [X, -Y, -0.05], [X, -Y, 0.05], [-X, -Y, 0.05]], [0, -1, 0], false)
      faccia([[X, -Y, 0.05], [X, -Y, -0.05], [X, Y, -0.05], [X, Y, 0.05]], [1, 0, 0], false)
      faccia([[-X, -Y, -0.05], [-X, -Y, 0.05], [-X, Y, 0.05], [-X, Y, -0.05]], [-1, 0, 0], false)
    }
    P.needsUpdate = N.needsUpdate = U.needsUpdate = true
  }
}
