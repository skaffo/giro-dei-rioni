// Intorno alle lucie ormeggiate (luoghi.ts): quello che c'è in ogni porticciolo del lago. Un palo di legno piantato
// nell'acqua a poppa di ogni barca con la sua cima, e nel posto principale (Pescarenico) un pontile di assi su pali
// con due barchini a motore legati di fianco. Le forme sono semplici e fatte qui; la riva è quella vera del rilievo.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Scena } from './scena'

export interface Ormeggiata { x: number; z: number; gx: number; gz: number; gr: number }

const LEGNO = '#5a4632', ASSI = '#8a7458'

/** Il barchino: scafo bianco di 4,8 m con la prua a punta (verso +x), il pozzetto grigio, il fuoribordo e il parabrezza. */
function barchino() {
  const fianco = new THREE.Shape()
  fianco.moveTo(-2.4, -0.85); fianco.lineTo(0.9, -0.85); fianco.quadraticCurveTo(2.2, -0.75, 2.4, 0); fianco.quadraticCurveTo(2.2, 0.75, 0.9, 0.85); fianco.lineTo(-2.4, 0.85); fianco.closePath()
  const scafo = new THREE.ExtrudeGeometry(fianco, { depth: 0.72, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 2, curveSegments: 10 })
  scafo.rotateX(-Math.PI / 2); scafo.translate(0, 0.05, 0) // la pianta sta nel piano x-z, alto 0,72 m
  const dentro = new THREE.Shape()
  dentro.moveTo(-2.2, -0.68); dentro.lineTo(0.6, -0.68); dentro.quadraticCurveTo(1.3, -0.5, 1.4, 0); dentro.quadraticCurveTo(1.3, 0.5, 0.6, 0.68); dentro.lineTo(-2.2, 0.68); dentro.closePath()
  const pozzetto = new THREE.ShapeGeometry(dentro, 8).rotateX(-Math.PI / 2).translate(0, 0.84, 0)
  const motore = mergeGeometries([new THREE.BoxGeometry(0.32, 0.5, 0.42).translate(-2.55, 0.95, 0), new THREE.BoxGeometry(0.12, 0.8, 0.12).translate(-2.6, 0.35, 0)].map((g) => g.toNonIndexed()))
  const vetro = new THREE.BoxGeometry(0.05, 0.38, 1.1).rotateZ(-0.35).translate(0.35, 1.0, 0)
  const sedile = new THREE.BoxGeometry(0.5, 0.35, 1.2).translate(-0.6, 0.95, 0)
  // la fascia blu lungo il bordo (il bottazzo), appena più larga dello scafo
  const fascia = new THREE.ExtrudeGeometry(fianco, { depth: 0.14, bevelEnabled: false, curveSegments: 10 }).rotateX(-Math.PI / 2).scale(1.045, 1, 1.12).translate(0, 0.64, 0)
  const bianco = new THREE.MeshStandardMaterial({ color: '#f1f1ec', roughness: 0.35 })
  return [
    [scafo.toNonIndexed(), bianco],
    [pozzetto.toNonIndexed(), new THREE.MeshStandardMaterial({ color: '#9ea3a6', roughness: 0.8, side: THREE.DoubleSide })],
    [mergeGeometries([motore, sedile.toNonIndexed()]), new THREE.MeshStandardMaterial({ color: '#2a2c30', roughness: 0.5 })],
    [fascia.toNonIndexed(), new THREE.MeshStandardMaterial({ color: '#1f3f73', roughness: 0.5 })],
    [vetro.toNonIndexed(), new THREE.MeshStandardMaterial({ color: '#9fb6c2', roughness: 0.1, transparent: true, opacity: 0.45 })],
  ] as [THREE.BufferGeometry, THREE.Material][]
}

/** Mette pali, pontile e barchini; restituisce chi fa dondolare i barchini (t in secondi). */
export function porticciolo(scena: Scena, barche: Ormeggiata[], lungo: number, acqua: number, terra: (x: number, z: number) => boolean): (t: number) => void {
  const leggera = scena.q.nome === 'bassa'
  const legno = new THREE.MeshStandardMaterial({ color: LEGNO, roughness: 0.95 })
  const pezzi: THREE.BufferGeometry[] = [], cime: THREE.BufferGeometry[] = [], assi: THREE.BufferGeometry[] = []
  const palo = (x: number, z: number, alto: number, r = 0.1) => pezzi.push(new THREE.CylinderGeometry(r * 0.9, r, alto + 1.6, 7).translate(x, acqua + (alto - 1.6) / 2, z).toNonIndexed())
  const cima = (a: THREE.Vector3, b: THREE.Vector3) => {
    const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(0.018, 0.018, l, 4)
    g.translate(0, l / 2, 0).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z)
    cime.push(g.toNonIndexed())
  }
  // un palo a poppa di ogni lucia, a un metro dallo scafo, e la cima che li lega
  for (const o of barche) {
    const px = o.x - o.gx * (lungo / 2 + 1), pz = o.z - o.gz * (lungo / 2 + 1)
    if (terra(px, pz)) continue
    palo(px, pz, 1.5)
    cima(new THREE.Vector3(px, acqua + 0.9, pz), new THREE.Vector3(o.x - o.gx * (lungo / 2 - 0.2), acqua + 0.35, o.z - o.gz * (lungo / 2 - 0.2)))
  }
  // il pontile, solo nel posto principale: di fianco all'ultima barca della fila, dalla riva verso il largo
  const prime = barche.filter((o) => o.gr === 0)
  const barchini: { x: number; z: number; θ: number; f: number }[] = []
  if (prime.length >= 2) {
    const gx = prime.reduce((a, o) => a + o.gx, 0), gz = prime.reduce((a, o) => a + o.gz, 0), l = Math.hypot(gx, gz) || 1, ux = gx / l, uz = gz / l
    const sx = -uz, sz = ux // di lato, lungo la riva
    const lati = prime.map((o) => (o.x * sx + o.z * sz)), estremo = prime[lati.indexOf(Math.max(...lati))]
    for (const verso of [1, -1]) {
      const ref = verso === 1 ? estremo : prime[lati.indexOf(Math.min(...lati))]
      const bx = ref.x + sx * verso * 4.2 + ux * (lungo / 2 + 1.5), bz = ref.z + sz * verso * 4.2 + uz * (lungo / 2 + 1.5)
      const L = 14
      // tutto sull'acqua tranne l'attacco, e c'è posto per i barchini dall'altra parte
      let ok = true
      for (let s = 2.5; s <= L; s += 1.5) for (const o of [0, verso * 2.4]) if (terra(bx - ux * s + sx * o, bz - uz * s + sz * o)) ok = false
      if (!ok) continue
      const cx = bx - ux * L / 2, cz = bz - uz * L / 2, θ = Math.atan2(-uz, ux)
      const piano = new THREE.BoxGeometry(L, 0.14, 1.8).rotateY(θ).translate(cx, acqua + 0.6, cz)
      assi.push(piano.toNonIndexed())
      for (let s = 0.4; s <= L; s += 3.2) for (const o of [-0.8, 0.8]) palo(bx - ux * s + sx * o, bz - uz * s + sz * o, 0.55, 0.11)
      // due barchini legati di fianco, la prua verso riva
      for (const s of [4.5, 10]) barchini.push({ x: bx - ux * s + sx * verso * 2.0, z: bz - uz * s + sz * verso * 2.0, θ: Math.atan2(-uz, ux), f: Math.random() * 6 })
      break
    }
  }
  if (pezzi.length) {
    const m = new THREE.Mesh(mergeGeometries(pezzi), legno); m.castShadow = !leggera; m.receiveShadow = true; m.name = 'porticciolo'
    scena.scena.add(m)
  }
  if (assi.length) { const m = new THREE.Mesh(mergeGeometries(assi), new THREE.MeshStandardMaterial({ color: ASSI, roughness: 0.9 })); m.castShadow = !leggera; m.receiveShadow = true; scena.scena.add(m) }
  if (cime.length) scena.scena.add(new THREE.Mesh(mergeGeometries(cime), new THREE.MeshStandardMaterial({ color: '#d8cfb8', roughness: 1 })))
  if (!barchini.length) return () => {}
  const livelli = barchino().map(([g, mat]) => { const im = new THREE.InstancedMesh(g, mat, barchini.length); im.castShadow = !leggera; im.frustumCulled = false; im.name = 'barchini'; scena.scena.add(im); return im })
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1)
  const posa = (t: number) => {
    barchini.forEach((b, i) => {
      e.set(Math.sin(t * 1.1 + b.f) * 0.03, b.θ, Math.sin(t * 0.8 + b.f) * 0.015, 'YXZ'); q.setFromEuler(e)
      m4.compose(v.set(b.x, acqua - 0.16 + Math.sin(t * 1.3 + b.f) * 0.035, b.z), q, uno)
      for (const m of livelli) m.setMatrixAt(i, m4)
    })
    for (const m of livelli) m.instanceMatrix.needsUpdate = true
  }
  posa(0)
  return leggera ? () => {} : posa
}
