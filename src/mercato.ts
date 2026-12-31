// Il mercato di Lecco alla Piccola (via Amendola, area ex Piccola Velocità): il mercoledì dalle 7 alle 14 e il sabato
// dalle 7 alle 17.30 (Comune di Lecco; nel 2026 il mercoledì è stato in centro da marzo a novembre, poi è tornato qui).
// Si vede solo in quei giorni e in quelle ore, col giorno e l'ora veri di chi gioca, e non di notte. Il piazzale è il
// parcheggio «La Piccola» di OpenStreetMap (via Overture); i banchi sono gazebo da 3 × 3 m in file schiena contro
// schiena, con le corsie in mezzo, come al mercato vero. ?mercato=si / ?mercato=no per le prove.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Pista } from './pista'
import type { Gente } from './gente'
import type { UniformiEvento } from './evento'

const PIAZZALE: [number, number][] = [[45.851174, 9.397279], [45.8509966, 9.3974868], [45.8509644, 9.3974282], [45.8508498, 9.3975572], [45.8506643, 9.3972418],
  [45.8500908, 9.3979229], [45.8504083, 9.3984581], [45.851399, 9.3976079], [45.8512122, 9.3972963]]

/** Oggi c'è il mercato? (mercoledì 7–14, sabato 7–17.30) */
export function giornoDiMercato(ora = new Date()) {
  const forza = new URLSearchParams(location.search).get('mercato')
  if (forza) return forza === 'si'
  const h = ora.getHours() + ora.getMinutes() / 60, g = ora.getDay()
  return (g === 3 && h >= 7 && h < 14) || (g === 6 && h >= 7 && h < 17.5)
}

const TETTI = ['#f2f0ea', '#e9e6dc', '#1f4e8c', '#2f6b3a', '#c8c3b4', '#9b2d2a', '#f2f0ea', '#e0dccf']
const FRUTTA = ['#c7372b', '#e8892a', '#f0c63a', '#5f9a35', '#8a2c4a', '#d8a05a', '#3d7a2e', '#b8442c']
const STOFFE = ['#2d3e66', '#c9c2b0', '#7a2f3a', '#3a3a3a', '#5d7d9c', '#d9d2c3', '#6b4f3a', '#b84a5c', '#2f5a4a']

export function mercato(scena: THREE.Scene, pista: Pista, g: Gente, festa: UniformiEvento) {
  const [lat0, lon0] = pista.dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const P = PIAZZALE.map(([la, lo]) => [(lo - lon0) * kx, -(la - lat0) * 110574] as [number, number])
  const T = pista.dati.terreno, x1 = T.x0 + (T.nx - 1) * T.cella, z1 = T.z0 + (T.nz - 1) * T.cella
  if (P.some(([x, z]) => x < T.x0 || x > x1 || z < T.z0 || z > z1)) return
  const dentro = (x: number, z: number) => {
    let c = false
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c
    return c
  }
  // il piazzale è asfaltato: un velo grigio sul terreno, che ne segue la quota punto per punto
  const fondo = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z)))).rotateX(-Math.PI / 2)
  const pos = fondo.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setY(i, g.superficie(pos.getX(i), pos.getZ(i)) + 0.04)
  fondo.computeVertexNormals()
  const asfalto = new THREE.Mesh(fondo, new THREE.MeshStandardMaterial({ color: '#5d5f60', roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }))
  asfalto.receiveShadow = true; scena.add(asfalto)
  if (!giornoDiMercato()) return
  // le file vanno lungo il lato più lungo del piazzale
  let ax = 1, az = 0, lmax = 0
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > lmax) { lmax = l; ax = (b[0] - a[0]) / l; az = (b[1] - a[1]) / l } }
  const nx = -az, nz = ax
  const us = P.map(([x, z]) => x * ax + z * az), vs = P.map(([x, z]) => x * nx + z * nz)
  const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs)

  let seme = 11
  const r = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  const pezzi: THREE.BufferGeometry[] = [], col = new THREE.Color()
  const scatola = (w: number, h: number, d: number, x: number, y: number, z: number, θ: number, colore: string, inclina = 0) => {
    const b = new THREE.BoxGeometry(w, h, d).toNonIndexed(); b.deleteAttribute('uv')
    if (inclina) b.rotateX(inclina)
    b.rotateY(θ).translate(x, y, z); col.set(colore)
    const n = b.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3)
    b.setAttribute('color', new THREE.BufferAttribute(c, 3)); pezzi.push(b)
  }
  const tetto = (x: number, y: number, z: number, θ: number, colore: string) => {
    const t = new THREE.ConeGeometry(2.15, 0.7, 4, 1, true).toNonIndexed(); t.deleteAttribute('uv'); t.rotateY(Math.PI / 4 + θ).translate(x, y + 0.35, z)
    col.set(colore); const n = t.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([col.r, col.g, col.b], i * 3)
    t.setAttribute('color', new THREE.BufferAttribute(c, 3)); pezzi.push(t)
  }
  // un banco: il gazebo coi quattro pali, il bancone davanti, la merce e il telo dietro; `θ` guarda verso la corsia
  const banco = (x: number, z: number, θ: number) => {
    const y = g.superficie(x, z), c = Math.cos(θ), s = Math.sin(θ)
    const loc = (a: number, b: number) => [x + c * a + s * b, z - s * a + c * b] as const // a di lato, b in avanti
    const tinta = TETTI[Math.floor(r() * TETTI.length)]
    for (const [a, b] of [[-1.45, -1.45], [1.45, -1.45], [-1.45, 1.45], [1.45, 1.45]]) { const [px, pz] = loc(a, b); scatola(0.05, 2.3, 0.05, px, y + 1.15, pz, θ, '#c9ccce') }
    tetto(x, y + 2.3, z, θ, tinta)
    const [bx, bz] = loc(0, 1.0); scatola(2.8, 0.82, 0.9, bx, y + 0.41, bz, θ, '#e7e4dc') // il bancone col telo bianco
    const [tx, tz] = loc(0, -1.45); scatola(2.9, 1.9, 0.03, tx, y + 1.25, tz, θ, tinta === '#f2f0ea' ? '#d9d6cc' : tinta)
    const tipo = r()
    if (tipo < 0.45) {
      // frutta e verdura: le cassette in fila, inclinate verso chi passa
      for (let i = 0; i < 6; i++) { const [cx, cz] = loc(-1.15 + i * 0.46, 1.05); scatola(0.4, 0.14, 0.32, cx, y + 0.9, cz, θ, '#a07a4a', -0.25); scatola(0.36, 0.06, 0.28, cx, y + 0.97, cz, θ, FRUTTA[Math.floor(r() * FRUTTA.length)], -0.25) }
      for (let i = 0; i < 4; i++) { const [cx, cz] = loc(-1.1 + i * 0.72, 0.1); scatola(0.5, 0.3, 0.38, cx, y + 0.15, cz, θ, '#8f6c43') }
    } else if (tipo < 0.8) {
      // abiti: la barra con le grucce e le pile di maglie sul bancone
      const [sx, sz] = loc(0, -0.6); scatola(2.6, 0.03, 0.03, sx, y + 1.85, sz, θ, '#8d9399')
      for (let i = 0; i < 9; i++) { const [cx, cz] = loc(-1.2 + i * 0.3, -0.6); scatola(0.26, 0.85 + r() * 0.3, 0.05, cx, y + 1.3, cz, θ, STOFFE[Math.floor(r() * STOFFE.length)]) }
      for (let i = 0; i < 5; i++) { const [cx, cz] = loc(-1.1 + i * 0.55, 1.0); scatola(0.4, 0.12 + r() * 0.12, 0.32, cx, y + 0.88, cz, θ, STOFFE[Math.floor(r() * STOFFE.length)]) }
    } else {
      // casalinghi e merceria: scatole di tanti colori
      for (let i = 0; i < 7; i++) { const [cx, cz] = loc(-1.2 + i * 0.4, 1.0 + (r() - 0.5) * 0.3); scatola(0.3, 0.15 + r() * 0.25, 0.25, cx, y + 0.9, cz, θ, STOFFE[Math.floor(r() * STOFFE.length)]) }
    }
    g.occupa(x, z, 2.2)
  }
  // a coppie: una fila che guarda la sua corsia, dietro la fila dei furgoni degli ambulanti, poi la fila compagna che
  // guarda l'altra corsia; fra due coppie la corsia di chi compra (5 m). I banchi veri sono un centinaio.
  const posti: { x: number; z: number; θ: number; furgone: boolean; fila: number }[] = []
  const prova = (u: number, v: number, verso: number, fila: number) => {
    const x = ax * u + nx * v, z = az * u + nz * v
    const ok = [[-1.7, -1.7], [1.7, -1.7], [-1.7, 1.7], [1.7, 1.7]].every(([a, b]) => dentro(x + ax * a + nx * b, z + az * a + nz * b)) && g.libero(x, z, 3)
    if (ok) posti.push({ x, z, θ: Math.atan2(nx * verso, nz * verso), furgone: false, fila })
    return ok
  }
  for (let v = v0 + 3, fila = 0; v < v1 - 1.8; v += 3 + 2.6 + 3 + 5, fila++) {
    for (let u = u0 + 2; u < u1 - 2; u += 3.6) {
      const a = prova(u, v, -1, fila), b = prova(u, v + 5.6, 1, fila)
      // il furgone fra i due banchi, uno ogni due posti
      if (a && b && Math.round((u - u0) / 3.6) % 2 === 0) posti[posti.length - 1].furgone = true
    }
  }
  // i banchi veri sono un centinaio: si tengono le coppie di file intere finché ci si arriva, il resto del piazzale resta vuoto
  let tenute = 0, ultima = -1
  while (tenute < 96 && posti.some((p) => p.fila > ultima)) { ultima++; tenute += posti.filter((p) => p.fila === ultima).length }
  for (let i = posti.length - 1; i >= 0; i--) if (posti[i].fila > ultima) posti.splice(i, 1)
  ;(window as { _mercato?: number })._mercato = posti.length
  for (const p of posti) {
    banco(p.x, p.z, p.θ)
    if (p.furgone) {
      // dietro il banco, nella fila di mezzo, parallelo alle file
      const fx = p.x - Math.sin(p.θ) * 2.8, fz = p.z - Math.cos(p.θ) * 2.8
      if (g.libero(fx, fz, 2) && dentro(fx, fz)) { g.appoggia('furgone', fx, fz, Math.atan2(ax, az), new THREE.Color('#e9eaea')); g.occupa(fx, fz, 2.6) }
    }
  }
  if (!pezzi.length) return
  const m = new THREE.Mesh(mergeGeometries(pezzi), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }))
  m.name = 'mercato'; m.castShadow = true; m.receiveShadow = true
  scena.add(m)
  // di notte i banchi non ci sono: si smonta prima di sera
  const ognuno = scena.onBeforeRender
  scena.onBeforeRender = (...a) => { m.visible = festa.uNotte.value < 0.5; ognuno.apply(scena, a) }
}
