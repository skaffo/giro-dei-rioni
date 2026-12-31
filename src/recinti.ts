// Recinzioni, muretti e siepi veri, da OpenStreetMap (scripts/arredo-osm.py): il muretto di pietra a secco del
// vecchio borgo, la rete metallica del campo, la staccionata di legno, la ringhiera e la siepe del giardino.
// Seguono il terreno a passi di tre metri; dove toccherebbero la strada che si corre si interrompono.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Pista } from './pista'
import * as T from './trame'

export type Linea = [string, number, number[]]

export type Area = [string, number[]]
let osm: Promise<Record<string, { punti: [string, number, number, null][]; linee: Linea[]; aree?: Area[] }>> | null = null
/** L'arredo vero di OpenStreetMap di una tappa: i punti (idranti, panchine…) e le linee (recinti). */
let pronto: Record<string, { punti: [string, number, number, null][]; linee: Linea[]; aree?: Area[] }> = {}
export function caricaOsm(tappa: string) {
  osm ??= fetch('./piste/osm.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((t) => (pronto = t))
  return osm.then((t) => t[tappa] ?? { punti: [], linee: [] })
}
/** Gli alberi veri mappati uno per uno vicino al percorso (scripts/alberi-osm.py): [x, z, 0 latifoglia | 1 conifera]. */
let alberi: Promise<Record<string, [number, number, number][]>> | null = null, alberiPronti: Record<string, [number, number, number][]> = {}
export function caricaAlberi() {
  alberi ??= fetch('./piste/alberi.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((t) => (alberiPronti = t))
  return alberi
}
export const alberiOsm = (tappa: string) => alberiPronti[tappa] ?? []
let elettrodotti: Promise<Record<string, [number, number[]][]>> | null = null, elettrodottiPronti: Record<string, [number, number[]][]> = {}
/** Gli elettrodotti veri (scripts/elettrodotti-osm.py): [kV, [x, z, …]] con un sostegno a ogni vertice. */
export function caricaElettrodotti() {
  elettrodotti ??= fetch('./piste/elettrodotti.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((t) => (elettrodottiPronti = t))
  return elettrodotti
}
let battelli: Promise<Record<string, { nome: string; p: number[] }[]>> | null = null, battelliPronti: Record<string, { nome: string; p: number[] }[]> = {}
/** Le rotte vere dei battelli di linea (scripts/battelli-osm.py), dalla più vicina al percorso. */
export function caricaBattelli() {
  battelli ??= fetch('./piste/battelli.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((t) => (battelliPronti = t))
  return battelli
}
export const battelliOsm = (tappa: string) => battelliPronti[tappa] ?? []
let locali: Promise<Record<string, [number, number, number][]>> | null = null, localiPronti: Record<string, [number, number, number][]> = {}
/** I bar, caffè, gelaterie, pizzerie, ristoranti e pub veri (scripts/locali-overture.py): [x, z, tipo]. */
export function caricaLocali() {
  locali ??= fetch('./piste/locali.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((t) => (localiPronti = t))
  return locali
}
export const localiVeri = (tappa: string) => localiPronti[tappa] ?? []
export const elettrodottiOsm = (tappa: string) => elettrodottiPronti[tappa] ?? []
/** Le linee già scaricate (caricaArredo le chiede prima di montare la scena). */
export const lineeOsm = (tappa: string): Linea[] => pronto[tappa]?.linee ?? []
/** I parcheggi all'aperto (poligoni x, z, x, z…). */
export const areeOsm = (tappa: string): Area[] => pronto[tappa]?.aree ?? []

/** Una trama trasparente: la rete a maglie romboidali o le sbarre della ringhiera (2 m per ripetizione). */
function grata(tipo: 'rete' | 'ringhiera') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128
  const g = c.getContext('2d')!
  if (tipo === 'rete') {
    g.strokeStyle = '#6e7a6c'; g.lineWidth = 1.6
    for (let i = -16; i < 32; i++) { g.beginPath(); g.moveTo(i * 8, 0); g.lineTo(i * 8 + 128, 128); g.moveTo(i * 8, 128); g.lineTo(i * 8 + 128, 0); g.stroke() }
    g.lineWidth = 3; g.beginPath(); g.moveTo(0, 2); g.lineTo(256, 2); g.moveTo(0, 126); g.lineTo(256, 126); g.stroke()
  } else {
    g.fillStyle = '#2b2f2c'
    g.fillRect(0, 0, 256, 7); g.fillRect(0, 108, 256, 5)
    for (let i = 0; i < 16; i++) g.fillRect(i * 16 + 6, 0, 4, 128)
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

/** Foglie fitte di siepe (lauro, ligustro): macchie di verdi diversi, 1,2 m per ripetizione. */
function foglie() {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#2f4424'; g.fillRect(0, 0, 128, 128)
  let seme = 7
  const caso = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  for (let i = 0; i < 900; i++) {
    const x = caso() * 128, y = caso() * 128, r = 1.5 + caso() * 3.5, v = 0.6 + caso() * 0.7
    g.fillStyle = `rgb(${Math.round(62 * v)},${Math.round(98 * v)},${Math.round(44 * v)})`
    for (const [dx, dy] of [[0, 0], [128, 0], [-128, 0], [0, 128], [0, -128]]) { g.beginPath(); g.ellipse(x + dx, y + dy, r, r * 0.6, caso() * 3, 0, Math.PI * 2); g.fill() }
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

export function recintiVeri(scena: THREE.Scene, pista: Pista, linee: Linea[], occupa: (x: number, z: number, r: number) => void = () => {}, fogliame?: THREE.Material) {
  if (!linee.length) return
  const pezzi: Record<string, THREE.BufferGeometry[]> = {}
  const metti = (k: string, g: THREE.BufferGeometry) => (pezzi[k] ??= []).push(g.index ? g.toNonIndexed() : g)
  // la quota del piede: sul marciapiede se è a filo strada, sul terreno altrimenti; null se sarebbe sulla strada
  const piede = (x: number, z: number) => {
    const p = pista.trova(x, z), a = pista.a(p.s), fuori = Math.abs(p.d) - a.w / 2
    if (fuori < 0.6 || pista.sullaStrada(x, z)) return null
    const t = pista.quotaTerreno(x, z)
    return fuori < 3 ? Math.max(a.y + 0.16, t) : t
  }
  // un parallelepipedo da (x0, z0) a (x1, z1), alto h, con la trama che si ripete ogni `passo` metri
  const muro = (k: string, x0: number, z0: number, y0: number, x1: number, z1: number, y1: number, h: number, sp: number, passo: number) => {
    const l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.05) return
    const affonda = 0.35 + Math.abs(y1 - y0) / 2, alto = h + affonda
    const g = new THREE.BoxGeometry(l + sp * 0.5, alto, sp).translate(0, alto / 2 - affonda, 0)
    const uv = g.attributes.uv as THREE.BufferAttribute
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * l / passo, uv.getY(i) * alto / passo)
    g.rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate((x0 + x1) / 2, Math.max(y0, y1), (z0 + z1) / 2)
    metti(k, g)
  }
  // la siepe come quelle di suolo.ts: il fianco che si gonfia e la cima irregolare, più chiara in alto
  const siepe = (x0: number, z0: number, y: number, x1: number, z1: number, h: number) => {
    const l = Math.hypot(x1 - x0, z1 - z0); if (l < 0.05) return
    const g = new THREE.BoxGeometry(l + 0.3, h + 0.2, 0.85, Math.max(2, Math.round(l * 2)), 2, 2).translate(0, (h + 0.2) / 2 - 0.2, 0)
    g.rotateY(-Math.atan2(z1 - z0, x1 - x0)).translate((x0 + x1) / 2, y, (z0 + z1) / 2)
    const P = g.attributes.position, C = new Float32Array(P.count * 3), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), yy = P.getY(i) - y, z = P.getZ(i), f = Math.sin(x * 2.1 + z * 1.3) * 0.06 + Math.sin(z * 2.9 - x * 1.7) * 0.05
      // in fuori dal centro della linea (il fianco), e su e giù la cima
      const nx = x - cx, nz = z - cz, lungo = ((x1 - x0) * nx + (z1 - z0) * nz) / l, fx = nx - (x1 - x0) / l * lungo, fz = nz - (z1 - z0) / l * lungo
      P.setXYZ(i, x + fx * f * 2.2, P.getY(i) + (yy > h - 0.1 ? f * 1.4 : 0), z + fz * f * 2.2)
      const v = 0.5 + 0.5 * Math.max(0, yy) / h; C[i * 3] = 0.3 * v; C[i * 3 + 1] = 0.45 * v; C[i * 3 + 2] = 0.2 * v
    }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.computeVertexNormals()
    metti('siepe', g)
  }
  const palo = (k: string, x: number, z: number, y: number, h: number, r: number) =>
    metti(k, new THREE.CylinderGeometry(r, r, h + 0.3, 6).translate(x, y + (h - 0.3) / 2, z))
  // un telo verticale (la rete, le sbarre) da un punto all'altro, che segue il terreno
  const telo = (k: string, x0: number, z0: number, y0: number, x1: number, z1: number, y1: number, h: number, s0: number) => {
    const l = Math.hypot(x1 - x0, z1 - z0), g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y0, z0, x1, y1, z1, x1, y1 + h, z1, x0, y0 + h, z0], 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute([s0 / 2, 0, (s0 + l) / 2, 0, (s0 + l) / 2, 1, s0 / 2, 1], 2))
    g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals()
    metti(k, g)
  }
  for (const [tipo, h, c] of linee) {
    let s = 0, ultimoPalo = -9
    for (let i = 0; i + 3 < c.length; i += 2) {
      const [x0, z0, x1, z1] = [c[i], c[i + 1], c[i + 2], c[i + 3]]
      const y0 = piede(x0, z0), y1 = piede(x1, z1)
      const l = Math.hypot(x1 - x0, z1 - z0)
      if (y0 === null || y1 === null) { s += l; continue }
      occupa((x0 + x1) / 2, (z0 + z1) / 2, 1.2)
      if (tipo === 'muro' || tipo === 'muro-cemento') {
        muro(tipo, x0, z0, y0, x1, z1, y1, h, 0.45, 2)
        // la copertina: lastre un filo più larghe sopra il muretto
        muro(tipo === 'muro' ? 'copertina' : 'muro-cemento', x0, z0, Math.max(y0, y1) + h - 0.02, x1, z1, Math.max(y0, y1) + h - 0.02, 0.08, 0.55, 2)
      } else if (tipo === 'siepe') {
        siepe(x0, z0, Math.min(y0, y1), x1, z1, h)
      } else {
        // pali ogni due metri circa, e quello all'inizio e alla fine
        for (let t = 0; t <= l; t += 0.5) if (s + t - ultimoPalo >= 2.2 || (t === 0 && i === 0)) {
          const k = t / (l || 1), y = y0 + (y1 - y0) * k
          palo(tipo === 'staccionata' ? 'legno' : 'ferro', x0 + (x1 - x0) * k, z0 + (z1 - z0) * k, y, h + (tipo === 'rete' ? 0.05 : 0), tipo === 'staccionata' ? 0.06 : 0.03)
          ultimoPalo = s + t
        }
        if (tipo === 'staccionata') {
          for (const q of [0.45, 0.9]) muro('legno', x0, z0, y0 + q * h, x1, z1, y1 + q * h, 0.1, 0.05, 1)
        } else {
          telo(tipo, x0, z0, y0, x1, z1, y1, h, s)
        }
      }
      s += l
    }
  }
  const pietra = T.muroDiPietra()
  const materiali: Record<string, THREE.Material> = {
    muro: new THREE.MeshStandardMaterial({ map: pietra, color: '#d8d2c4', roughness: 0.95 }),
    copertina: new THREE.MeshStandardMaterial({ color: '#a7a397', roughness: 0.85 }),
    'muro-cemento': new THREE.MeshStandardMaterial({ color: '#b3afa5', roughness: 0.9 }),
    siepe: fogliame ?? new THREE.MeshStandardMaterial({ vertexColors: true, map: foglie(), roughness: 1 }),
    legno: new THREE.MeshStandardMaterial({ color: '#7b5a3a', roughness: 0.9 }),
    ferro: new THREE.MeshStandardMaterial({ color: '#4a5450', roughness: 0.55, metalness: 0.5 }),
    rete: new THREE.MeshStandardMaterial({ map: grata('rete'), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4 }),
    ringhiera: new THREE.MeshStandardMaterial({ map: grata('ringhiera'), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 }),
  }
  for (const [k, lista] of Object.entries(pezzi)) {
    const g = mergeGeometries(lista.map((x) => { for (const n of Object.keys(x.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) x.deleteAttribute(n); return x }))
    if (!g) continue
    const m = new THREE.Mesh(g, materiali[k])
    m.name = `recinto:${k}`
    m.castShadow = k !== 'rete'; m.receiveShadow = true
    scena.add(m)
  }
}
