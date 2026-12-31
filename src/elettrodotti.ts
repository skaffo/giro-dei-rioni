// Gli elettrodotti veri, da OpenStreetMap (scripts/elettrodotti-osm.py): i tralicci d'acciaio a traliccio tronco-piramidale
// dell'alta tensione (132, 220 e 380 kV, alti 27, 34 e 44 m come quelli italiani) e i pali della media tensione,
// con i conduttori che pendono a catenaria da un sostegno all'altro e la fune di guardia in cima.
// Un sostegno a ogni vertice della linea, girato sulla bisettrice; se cadrebbe sulla strada lo si sposta di lato.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Pista } from './pista'

interface Modello { alto: number; base: number; cima: number; bracci: { y: number; x: number[] }[]; guardia: number[]; palo?: boolean }
const MODELLI: Record<number, Modello> = {
  // y in frazione dell'altezza; x = dove pendono i conduttori, in metri dall'asse
  132: { alto: 27, base: 5, cima: 1.4, bracci: [{ y: 0.74, x: [-3.8, 3.8] }, { y: 0.88, x: [3.2] }], guardia: [0] },
  220: { alto: 34, base: 6.5, cima: 1.8, bracci: [{ y: 0.72, x: [-6, 6] }, { y: 0.86, x: [5] }], guardia: [0] },
  380: { alto: 44, base: 8.5, cima: 2.4, bracci: [{ y: 0.84, x: [-11.5, 0, 11.5] }], guardia: [-7.5, 7.5] },
  15: { alto: 11, base: 0.42, cima: 0.2, bracci: [{ y: 0.96, x: [-0.9, 0, 0.9] }], guardia: [], palo: true },
}

/** Una trave sottile da a a b (sezione s). */
function trave(a: THREE.Vector3, b: THREE.Vector3, s: number) {
  const l = a.distanceTo(b), g = new THREE.BoxGeometry(s, l, s)
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
  return g.applyMatrix4(new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)))
}

function sostegno(m: Modello) {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  if (m.palo) {
    // palo di cemento centrifugato rastremato, mensola d'acciaio in cima con gli isolatori
    const g = [new THREE.CylinderGeometry(m.cima, m.base / 2, m.alto, 8).translate(0, m.alto / 2, 0),
      trave(V(-1.05, m.alto * 0.96, 0), V(1.05, m.alto * 0.96, 0), 0.1)]
    for (const x of m.bracci[0].x) g.push(new THREE.CylinderGeometry(0.05, 0.07, 0.35, 6).translate(x, m.alto * 0.96 + 0.2, 0))
    return mergeGeometries(g.map((x) => x.toNonIndexed()))!
  }
  const g: THREE.BufferGeometry[] = [], h = m.alto, testa = Math.min(...m.bracci.map((b) => b.y)) * h - 2
  const lato = (y: number) => (y < testa ? m.base / 2 + (m.cima / 2 - m.base / 2) * (y / testa) : m.cima / 2)
  const ang = [[1, 1], [1, -1], [-1, -1], [-1, 1]]
  // i quattro montanti, rastremati fino alla testa, poi dritti
  for (const [sx, sz] of ang) {
    g.push(trave(V(sx * lato(0), 0, sz * lato(0)), V(sx * lato(testa), testa, sz * lato(testa)), 0.22))
    g.push(trave(V(sx * lato(testa), testa, sz * lato(testa)), V(sx * m.cima / 2, h, sz * m.cima / 2), 0.16))
  }
  // le croci di sant'Andrea su ogni faccia, a pannelli che si accorciano salendo
  const quote = [0]; while (quote[quote.length - 1] < h - 0.5) { const y = quote[quote.length - 1]; quote.push(Math.min(h, y + Math.max(1.6, lato(y) * 1.6))) }
  for (let i = 0; i + 1 < quote.length; i++) {
    const y0 = quote[i], y1 = quote[i + 1], a = lato(y0), b = lato(y1)
    for (let f = 0; f < 4; f++) {
      const [sx, sz] = ang[f], [tx, tz] = ang[(f + 1) % 4]
      g.push(trave(V(sx * a, y0, sz * a), V(tx * b, y1, tz * b), 0.08), trave(V(tx * a, y0, tz * a), V(sx * b, y1, sz * b), 0.08))
      g.push(trave(V(sx * b, y1, sz * b), V(tx * b, y1, tz * b), 0.07))
    }
  }
  // le mensole: travi triangolari fino al punto d'attacco, con la catena d'isolatori che pende
  for (const br of m.bracci) {
    const y = br.y * h
    for (const x of br.x) {
      if (x === 0) { g.push(trave(V(-m.cima / 2, y, 0), V(m.cima / 2, y, 0), 0.2)); }
      else {
        const s = Math.sign(x), r = lato(y)
        g.push(trave(V(s * r, y, -r), V(x, y, 0), 0.14), trave(V(s * r, y, r), V(x, y, 0), 0.14), trave(V(s * r, y + 1.6, 0), V(x, y, 0), 0.1))
      }
      g.push(new THREE.CylinderGeometry(0.12, 0.12, 2.2, 6).translate(x, y - 1.1, 0))
    }
    if (br.x.includes(0) && br.x.length === 3) g.push(trave(V(br.x[0], y, 0), V(br.x[2], y, 0), 0.24))
  }
  // i cimini della fune di guardia
  for (const x of m.guardia) if (x) g.push(trave(V(Math.sign(x) * m.cima / 2, h - 1, 0), V(x, h + 1.5, 0), 0.12))
  return mergeGeometries(g.map((x) => x.toNonIndexed()))!
}

export function elettrodotti(scena: THREE.Scene, pista: Pista, linee: [number, number[]][], inCasa: (x: number, z: number) => boolean) {
  if (!linee.length) return
  const posti: Record<number, THREE.Matrix4[]> = {}, fili: number[] = [], guardie: number[] = []
  const su = new THREE.Vector3(0, 1, 0)
  for (const [kv, c] of linee) {
    const m = MODELLI[kv] ?? MODELLI[132], n = c.length / 2
    const pts: { x: number; z: number; y: number; θ: number; ok: boolean }[] = []
    for (let i = 0; i < n; i++) {
      let x = c[i * 2], z = c[i * 2 + 1]
      // la bisettrice tra la campata che arriva e quella che parte
      const pi = Math.max(0, i - 1), ni = Math.min(n - 1, i + 1)
      const ax = c[i * 2] - c[pi * 2], az = c[i * 2 + 1] - c[pi * 2 + 1], bx = c[ni * 2] - c[i * 2], bz = c[ni * 2 + 1] - c[i * 2 + 1]
      const la = Math.hypot(ax, az) || 1, lb = Math.hypot(bx, bz) || 1, dx = ax / la + bx / lb, dz = az / la + bz / lb
      const θ = Math.atan2(dx, dz) // l'asse z del sostegno lungo la linea, le mensole lungo x
      const q = pista.trova(x, z), a = pista.a(q.s), serve = a.w / 2 + m.base / 2 + 2.5
      if (Math.abs(q.d) < serve && q.s > 0 && q.s < pista.lunghezza) { const s = Math.sign(q.d) || 1, rx = -a.tz, rz = a.tx, sp = serve - Math.abs(q.d); x += rx * s * sp; z += rz * s * sp }
      const ok = !pista.sullaStrada(x, z, 1) && !inCasa(x, z)
      // la quota più bassa sotto i quattro piedi, così nessun piede resta per aria
      const r = m.base / 2
      const y = Math.min(...[[r, r], [r, -r], [-r, r], [-r, -r], [0, 0]].map(([u, v]) => pista.quotaTerreno(x + u, z + v)))
      pts.push({ x, z, y, θ, ok })
      if (ok) (posti[kv] ??= []).push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.3, z), new THREE.Quaternion().setFromAxisAngle(su, θ), new THREE.Vector3(1, 1, 1)))
    }
    // i conduttori: catenaria (parabola) da un attacco all'altro, freccia del 3% della campata
    const attacchi = m.bracci.flatMap((b) => b.x.map((x) => [x, b.y * m.alto - (m.palo ? -0.35 : 2.2)]))
    const funi = m.guardia.map((x) => [x, m.alto + (x ? 1.5 : 0)])
    for (let i = 0; i + 1 < pts.length; i++) {
      const A = pts[i], B = pts[i + 1], span = Math.hypot(B.x - A.x, B.z - A.z)
      if (span < 5 || span > 900) continue
      const freccia = span * (m.palo ? 0.02 : 0.03), passi = Math.max(4, Math.min(16, Math.round(span / 25)))
      for (const [lista, dove] of [[fili, attacchi], [guardie, funi]] as const) for (const [ox, oy] of dove) {
        const pa = [A.x + Math.cos(A.θ) * ox, A.y + oy, A.z - Math.sin(A.θ) * ox], pb = [B.x + Math.cos(B.θ) * ox, B.y + oy, B.z - Math.sin(B.θ) * ox]
        let prima: number[] | null = null
        for (let k = 0; k <= passi; k++) {
          const t = k / passi, p = [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t - 4 * freccia * t * (1 - t), pa[2] + (pb[2] - pa[2]) * t]
          if (prima) lista.push(...prima, ...p)
          prima = p
        }
      }
    }
  }
  const acciaio = new THREE.MeshStandardMaterial({ color: '#8f989e', roughness: 0.55, metalness: 0.55 })
  const cemento = new THREE.MeshStandardMaterial({ color: '#a7a8a2', roughness: 0.9 })
  for (const [kv, lista] of Object.entries(posti)) {
    const m = MODELLI[+kv] ?? MODELLI[132]
    const im = new THREE.InstancedMesh(sostegno(m), m.palo ? cemento : acciaio, lista.length)
    lista.forEach((x, i) => im.setMatrixAt(i, x)); im.computeBoundingSphere(); im.castShadow = !m.palo; im.receiveShadow = false
    im.name = `elettrodotto-${kv}`; scena.add(im)
  }
  for (const [lista, colore, nome] of [[fili, '#2f3336', 'conduttori'], [guardie, '#4a4f53', 'funi-guardia']] as const) {
    if (!lista.length) continue
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(lista, 3))
    const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: colore })); l.name = nome; scena.add(l)
  }
}
