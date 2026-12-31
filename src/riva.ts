// La riva del lago e del fiume: dove il terreno scende sotto il pelo dell'acqua. Nei paesi e lungo le strade
// c'è il muraglione di pietra del lungolago, con la fascia scura e bagnata sopra l'acqua e la copertina in cima;
// fuori, la scogliera di massi di calcare che tiene su la sponda. Prima la sponda era un telo liscio che entrava
// nell'acqua. La linea di riva si ricava dal terreno della tappa (quadrati di 6 m), lato per lato.

import * as THREE from 'three'
import type { Pista } from './pista'
import { rumore, type Suolo } from './suolo'
import * as T from './trame'

function casuale(seme: number) { return () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 } }

export function riva(scena: THREE.Scene, pista: Pista, suolo: Suolo | null, leggera: boolean) {
  const A = pista.dati.acqua, D = pista.dati.terreno
  if (A === undefined || A === null) return
  const h = (i: number, j: number) => D.h[j * D.nx + i]
  const r = casuale(5)
  // muraglione: posizione e altezza; scogli: matrici
  const MP: number[] = [], MU: number[] = [], MC: number[] = [], sassi: THREE.Matrix4[] = []
  const su = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler()
  const lontanoMax = leggera ? 110 : 170
  // dove sta il punto sul bordo fra due vertici (a dentro l'acqua o no): interpolazione lineare
  const taglio = (x0: number, z0: number, h0: number, x1: number, z1: number, h1: number) => { const t = (A - h0) / (h1 - h0 || 1e-6); return [x0 + (x1 - x0) * t, z0 + (z1 - z0) * t] }
  // 1. i pezzetti di riva, quadrato per quadrato (marching squares)
  const pezzi: [number, number, number, number][] = []
  for (let j = 0; j < D.nz - 1; j++) for (let i = 0; i < D.nx - 1; i++) {
    const x0 = D.x0 + i * D.cella, z0 = D.z0 + j * D.cella, x1 = x0 + D.cella, z1 = z0 + D.cella
    const a = h(i, j), b = h(i + 1, j), c = h(i + 1, j + 1), d = h(i, j + 1)
    const sotto = [a < A, b < A, c < A, d < A], n = sotto.filter(Boolean).length
    if (n === 0 || n === 4) continue
    const lati: number[][] = []
    if (sotto[0] !== sotto[1]) lati.push(taglio(x0, z0, a, x1, z0, b))
    if (sotto[1] !== sotto[2]) lati.push(taglio(x1, z0, b, x1, z1, c))
    if (sotto[2] !== sotto[3]) lati.push(taglio(x1, z1, c, x0, z1, d))
    if (sotto[3] !== sotto[0]) lati.push(taglio(x0, z1, d, x0, z0, a))
    for (let k = 0; k + 1 < lati.length; k += 2) pezzi.push([lati[k][0], lati[k][1], lati[k + 1][0], lati[k + 1][1]])
  }
  // 2. cuciti in linee: due quadrati vicini hanno lo stesso punto sul lato in comune
  const chiave = (x: number, z: number) => `${Math.round(x * 20)},${Math.round(z * 20)}`
  const capi = new Map<string, number[]>()
  pezzi.forEach((p, k) => { for (const [x, z] of [[p[0], p[1]], [p[2], p[3]]]) { const c = chiave(x, z); (capi.get(c) ?? capi.set(c, []).get(c)!).push(k) } })
  const usato = new Uint8Array(pezzi.length), linee: number[][][] = []
  for (let k = 0; k < pezzi.length; k++) {
    if (usato[k]) continue
    usato[k] = 1
    const linea = [[pezzi[k][0], pezzi[k][1]], [pezzi[k][2], pezzi[k][3]]]
    for (const verso of [1, -1]) for (;;) {
      const fine = verso > 0 ? linea[linea.length - 1] : linea[0], c = chiave(fine[0], fine[1])
      const dopo = (capi.get(c) ?? []).find((m) => !usato[m]); if (dopo === undefined) break
      usato[dopo] = 1
      const p = pezzi[dopo], altro = chiave(p[0], p[1]) === c ? [p[2], p[3]] : [p[0], p[1]]
      if (verso > 0) linea.push(altro); else linea.unshift(altro)
    }
    if (linea.length > 2) linee.push(linea)
  }
  // 3. lisciate: la media mobile toglie gli scalini dei quadrati da 6 m (i muraglioni veri sono dritti o curvano piano)
  for (const l of linee) for (let giro = 0; giro < 3; giro++) {
    const c = l.map((p) => [...p])
    for (let i = 1; i < l.length - 1; i++) { const a = Math.max(0, i - 2), b = Math.min(l.length - 1, i + 2); let x = 0, z = 0; for (let m = a; m <= b; m++) { x += c[m][0]; z += c[m][1] } l[i] = [x / (b - a + 1), z / (b - a + 1)] }
  }
  // 4. lato per lato: muraglione o scogliera
  for (const linea of linee) for (let k = 0; k + 1 < linea.length; k++) {
    {
      const [px, pz] = linea[k], [qx, qz] = linea[k + 1], len = Math.hypot(qx - px, qz - pz)
      if (len < 0.3) continue
      const mx = (px + qx) / 2, mz = (pz + qz) / 2
      const t = pista.trova(mx, mz), w = pista.a(t.s), fuori = Math.abs(t.d) - w.w / 2
      if (fuori > lontanoMax || fuori < 1.2) continue
      // verso terra: perpendicolare al lato, dalla parte dove il terreno sale
      let gx = -(qz - pz) / len, gz = (qx - px) / len
      if (pista.quotaTerreno(mx + gx * 3, mz + gz * 3) < pista.quotaTerreno(mx - gx * 3, mz - gz * 3)) { gx = -gx; gz = -gz }
      const l2 = len
      const terra = (m: number) => pista.quotaTerreno(mx + gx * m, mz + gz * m), l = l2
      if (pista.sullaStrada(mx + gx * 1.5, mz + gz * 1.5, 0.5)) continue
      // muraglione nei paesi (lì intorno è lastricato) e lungo la strada; scogliera nel resto
      const paese = suolo ? [3, 7, 12].some((m) => suolo.uso(mx + gx * m, mz + gz * m) === 'r') : false
      if (paese || fuori < 14) {
        const cima = Math.max(A + 0.75, Math.min(A + 2.6, terra(4) + 0.1)), giu = A - 1.6, bagnato = A + 0.22
        // la faccia guarda l'acqua (verso -g); u lungo la riva, v in altezza (trama di 2 m)
        const ox = -gx * 0.25, oz = -gz * 0.25, s0 = (mx + mz) * 0.37
        const fascia = (y0: number, y1: number, c0: number, c1: number) => {
          for (const [u, y, cc] of [[0, y0, c0], [1, y0, c0], [1, y1, c1], [0, y0, c0], [1, y1, c1], [0, y1, c1]] as const) {
            MP.push((u ? qx : px) + ox, y, (u ? qz : pz) + oz); MU.push((s0 + u * l) / 2, y / 2); MC.push(cc * 0.78, cc * 0.8, cc * 0.78)
          }
        }
        fascia(giu, bagnato, 0.42, 0.62); fascia(bagnato, cima, 0.9, 1)
        // la copertina: lastra larga mezzo metro, un filo sopra
        const cx = gx * 0.3, cz = gz * 0.3
        for (const [u, f] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
          MP.push((u ? qx : px) + ox * 1.4 + cx * f, cima + 0.06, (u ? qz : pz) + oz * 1.4 + cz * f); MU.push((s0 + u * l) / 2, f * 0.25); MC.push(1.25, 1.22, 1.15)
        }
        // e la ringhiera dei lungolago? c'è già dove la mette OpenStreetMap (recinti.ts): qui niente di inventato
      } else {
        // scogliera: massi grossi sul pelo dell'acqua, qualcuno più in su, sparsi lungo il lato
        const quanti = Math.max(1, Math.round(l / (leggera ? 2.6 : 1.7)))
        for (let k2 = 0; k2 < quanti; k2++) {
          const f = (k2 + r()) / quanti, x = px + (qx - px) * f + (r() - 0.5) * 1.2 + gx * (r() - 0.35) * 1.8, z = pz + (qz - pz) * f + (r() - 0.5) * 1.2 + gz * (r() - 0.35) * 1.8
          const k = 0.45 + r() ** 1.6 * 1.1
          sassi.push(new THREE.Matrix4().compose(su.set(x, Math.max(A - 0.35, pista.quotaTerreno(x, z)) + k * 0.1, z), q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)), new THREE.Vector3(k * (1 + r() * 0.5), k * (0.55 + r() * 0.35), k * (0.9 + r() * 0.4))))
        }
      }
    }
  }
  if (MP.length) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(MP, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(MU, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(MC, 3))
    g.computeVertexNormals()
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: T.muroDiPietra(), vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }))
    m.name = 'muraglione'; m.receiveShadow = true; m.castShadow = !leggera; scena.add(m)
  }
  if (sassi.length) {
    const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = 0.75 + 0.45 * rumore(x * 1.7 + 3, y * 1.9 + z * 2.1); P.setXYZ(i, x * f, y * f, z * f) }
    g.computeVertexNormals()
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }), sassi.length), c = new THREE.Color()
    sassi.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, c.set(['#a59e92', '#958f86', '#b3ab9e', '#8a857c'][i % 4]).offsetHSL(0, 0, (r() - 0.5) * 0.08)) })
    im.name = 'scogliera'; im.castShadow = !leggera; im.receiveShadow = true; scena.add(im)
  }
}
