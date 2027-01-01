// Le case lontane: Malgrate, Parè e Valmadrera dall'altra parte del lago, i rioni che la gara non tocca, i paesi della valle.
// Sono gli edifici veri (scripts/paesi.py): pianta, direzione e altezza, senza i particolari che da lontano non si vedono.
// Tutte le case con lo stesso tetto sono un disegno solo per la scheda grafica; finestre e gronde le mette il colore.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { UniformiEvento } from './evento'
import type { Pista } from './pista'
import { visibili } from './luoghi'
import { sullIsola } from './isola'

// gli stessi numeri di scripts/paesi-allarga.py (62 km, da Montevecchia a Colico)
const CENTRO = [45.93, 9.38], LATO = 62000, BYTE = 9
let pronte: Promise<DataView | null> | null = null
/** Un file solo per tutte le gare; se manca, restano i versanti senza case. */
export const caricaPaesi = () => (pronte ??= fetch('./piste/paesi.bin').then((r) => { if (!r.ok) throw new Error('paesi'); return r.arrayBuffer() }).then((b) => new DataView(b)).catch(() => { pronte = null; return null }))

const MURI = ['#e6dcc6', '#dccba6', '#e9e4d8', '#d8b98c', '#d9c4b0', '#cfc8ba', '#e0c08a', '#cfa184', '#efe9dc', '#c9b79a'], TEGOLE = ['#9a4a30', '#a85a3a', '#8a4632', '#b0684a', '#7d5646'], PIANI = ['#a8a49b', '#8f8c86', '#b9b2a4', '#96867a']

/** Un corpo di casa largo 1, alto 1 (più il colmo), profondo 1; `tetto` 1 sulle falde. */
function sagoma(colmo: number, punta = false) {
  const P: number[] = [], T: number[] = [], q = (t: number, ...v: number[][]) => { for (const i of v.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { P.push(...v[i]); T.push(t) } }
  const s = 0.5, g = colmo || punta ? 0.54 : 0.5 // la gronda sporge un po'
  q(0, [-s, 0, s], [s, 0, s], [s, 1, s], [-s, 1, s]); q(0, [s, 0, -s], [-s, 0, -s], [-s, 1, -s], [s, 1, -s]); q(0, [s, 0, s], [s, 0, -s], [s, 1, -s], [s, 1, s]); q(0, [-s, 0, -s], [-s, 0, s], [-s, 1, s], [-s, 1, -s])
  if (punta) for (const [a, b] of [[[-g, 1, g], [g, 1, g]], [[g, 1, g], [g, 1, -g]], [[g, 1, -g], [-g, 1, -g]], [[-g, 1, -g], [-g, 1, g]]]) q(1, a, b, [0, 1 + colmo, 0])
  else if (colmo) {
    const c = 1 + colmo
    q(1, [-g, 0.99, g], [g, 0.99, g], [g, c, 0], [-g, c, 0]); q(1, [g, 0.99, -g], [-g, 0.99, -g], [-g, c, 0], [g, c, 0])
    q(0, [s, 1, s], [s, 1, -s], [s, c, 0]); q(0, [-s, 1, -s], [-s, 1, s], [-s, c, 0])
  } else q(1, [-s, 1, s], [s, 1, s], [s, 1, -s], [-s, 1, -s])
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('tetto', new THREE.Float32BufferAttribute(T, 1)); geo.computeVertexNormals()
  return mergeGeometries([geo])!
}

/** Mette le case attorno alla tappa; restituisce fin dove arrivano (i versanti più in là le tengono dipinte). */
export function creaPaesi(sc: THREE.Scene, pista: Pista, dati: DataView, altezza: (x: number, z: number) => number, festa: UniformiEvento, qualita: string) {
  const { origine: O, terreno: T, acqua, edifici } = pista.dati, lago = acqua ?? 198
  const kx = 111320 * Math.cos((O[0] * Math.PI) / 180), ox = (CENTRO[1] - O[1]) * kx, oz = -(CENTRO[0] - O[0]) * 110574, stringe = kx / (111320 * Math.cos((CENTRO[0] * Math.PI) / 180))
  const x1 = T.x0 + (T.nx - 1) * T.cella, z1 = T.z0 + (T.nz - 1) * T.cella, cx = (T.x0 + x1) / 2, cz = (T.z0 + z1) / 2
  // le case della tappa ci sono già: si segnano le caselle che occupano
  const prese = new Set<string>(), casella = (x: number, z: number) => `${Math.round(x / 6)},${Math.round(z / 6)}`
  for (const e of edifici) {
    let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of e.p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z) }
    for (let x = a - 4; x <= b + 7; x += 6) for (let z = c - 4; z <= d + 7; z += 6) prese.add(casella(x, z))
  }
  // al posto dei luoghi col modello loro, niente case
  const luoghi = visibili(pista.dati.id).map((l) => [(l.lon - O[1]) * kx, -(l.lat - O[0]) * 110574, l.ingombro ?? (l.pianta ? Math.max(...l.pianta) * 0.6 : 16)])
  const quante = qualita === 'alta' ? 11000 : qualita === 'media' ? 6000 : 2200
  const VICINE = qualita === 'alta' ? 1800 : qualita === 'media' ? 1400 : 1000
  const isola = sullIsola(O)
  type Casa = { x: number; z: number; l: number; w: number; a: number; h: number; g: number; d: number }
  const case_: Casa[] = []
  for (let i = 0; i + BYTE <= dati.byteLength; i += BYTE) {
    const x = (dati.getUint16(i, true) / 65535 - 0.5) * LATO * stringe + ox, z = (dati.getUint16(i + 2, true) / 65535 - 0.5) * LATO + oz, d = Math.hypot(x - cx, z - cz)
    if (d > 9000 || isola(x, z) || prese.has(casella(x, z)) || luoghi.some(([a, b, r]) => Math.hypot(x - a, z - b) < r)) continue
    // oltre VICINE metri si tiene una casa su (d/VICINE)², sempre le stesse: i paesi lontani restano gruppi di case, il conto non cresce
    if (d > VICINE && ((i / BYTE) * 2654435761 >>> 0) / 4294967296 > (VICINE / d) ** 2) continue
    case_.push({ x, z, d, l: dati.getUint8(i + 4) / 2, w: dati.getUint8(i + 5) / 2, a: (dati.getUint8(i + 6) / 256) * Math.PI, h: dati.getUint8(i + 7) / 4, g: dati.getUint8(i + 8) })
  }
  case_.sort((a, b) => a.d - b.d); case_.length = Math.min(case_.length, quante)
  const raggio = case_.length === quante ? case_[quante - 1].d : 9000
  const gruppi: Casa[][] = [[], [], []]
  for (const c of case_) {
    const dentro = c.x > T.x0 + 4 && c.x < x1 - 4 && c.z > T.z0 + 4 && c.z < z1 - 4
    if (dentro) { const p = pista.trova(c.x, c.z); if (Math.abs(p.d) < Math.max(c.l, c.w) * 0.6 + p.larghezza / 2 + 9) continue }
    gruppi[c.g].push(c)
  }
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.92, envMapIntensity: 0.55 })
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNotteP = festa.uNotte; sh.uniforms.uNeveP = festa.uNeve
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float tetto; attribute vec3 tinta; varying float vTetto; varying vec3 vTinta, vLoc, vLati, vNo; varying float vCaso;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTetto = tetto; vTinta = tinta; vNo = normal; vLati = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vLoc = position * vLati; vCaso = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.071);`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNotteP, uNeveP; varying float vTetto, vCaso; varying vec3 vTinta, vLoc, vLati, vNo; float acceseP;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { // finestre ogni 3 metri, a piani; sotto il punto dello schermo diventano una tinta media
          float lungo = abs(vNo.x) > 0.5 ? vLoc.z + vLati.z * 0.5 : vLoc.x + vLati.x * 0.5, tutto = abs(vNo.x) > 0.5 ? vLati.z : vLati.x, passi = max(1.0, floor(tutto / 3.1));
          vec2 c = vec2(lungo / tutto * passi, (vLoc.y - 2.0) / 3.05), i = floor(c), f = abs(fract(c) - 0.5); float px = max(fwidth(vLoc.y), fwidth(lungo)), v = 1.0 - smoothstep(0.5, 1.7, px);
          float buona = step(0.0, vLoc.y - 2.0) * step(vLoc.y, vLati.y - 0.5) * step(abs(vNo.y), 0.3) * (1.0 - vTetto);
          float vetro = mix(0.16, smoothstep(0.2 + px * 0.2, 0.2 - px * 0.2, f.x) * smoothstep(0.27 + px * 0.2, 0.27 - px * 0.2, f.y), v) * buona;
          vec3 muro = diffuseColor.rgb * (1.0 - 0.3 * smoothstep(1.2, 0.2, vLati.y - vLoc.y) * (1.0 - vTetto)) * (0.86 + 0.14 * smoothstep(1.5, 6.0, vLoc.y));
          vec3 coppi = vTinta * (0.82 + 0.3 * fract(sin(dot(floor(vLoc.xz * vec2(0.7, 1.4)), vec2(12.98, 78.23))) * 43758.5) * v);
          diffuseColor.rgb = mix(mix(muro, vec3(0.075, 0.085, 0.1), vetro * 0.82), mix(coppi, vec3(0.82, 0.86, 0.92), uNeveP), vTetto);
          acceseP = vetro * step(0.58, fract(sin(dot(i + vCaso * 91.0, vec2(41.3, 17.7))) * 9731.7));
          acceseP = mix(vetro * 0.4, acceseP, v) * uNotteP;
        }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.68, 0.34) * acceseP * 1.5;')
  }
  const o = new THREE.Object3D(), col = new THREE.Color(), caso = (c: Casa, k: number) => { const s = Math.sin(c.x * 12.9898 + c.z * 78.233 + k * 37.7) * 43758.5453; return s - Math.floor(s) }
  gruppi.forEach((g, k) => {
    if (!g.length) return
    const geo = k === 1 ? sagoma(0) : k === 2 ? sagoma(0.3, true) : sagoma(0.27), tinte = new Float32Array(g.length * 3), m = new THREE.InstancedMesh(geo, mat, g.length)
    let n = 0
    for (const c of g) {
      const dentro = c.x > T.x0 + 4 && c.x < x1 - 4 && c.z > T.z0 + 4 && c.z < z1 - 4, ca = Math.cos(c.a), sa = Math.sin(c.a)
      const quota = (u: number, v: number) => { const x = c.x + ca * u - sa * v, z = c.z + sa * u + ca * v; return dentro ? pista.quotaTerreno(x, z) : altezza(x, z) }
      const Q = [quota(0, 0), quota(c.l / 2, c.w / 2), quota(-c.l / 2, c.w / 2), quota(c.l / 2, -c.w / 2), quota(-c.l / 2, -c.w / 2)], giù = Math.min(...Q)
      if (Q[0] < lago + 0.3) continue
      const base = Math.max(giù, Q[0] - 6) - 1
      o.position.set(c.x, base, c.z); o.rotation.set(0, -c.a, 0); o.scale.set(c.l, Q[0] - base + c.h * (k === 0 ? 0.86 : 1), c.w); o.updateMatrix(); m.setMatrixAt(n, o.matrix)
      m.setColorAt(n, col.set(k === 2 ? '#d9cdb4' : MURI[(caso(c, 1) * MURI.length) | 0]))
      const L = k === 1 ? PIANI : TEGOLE; col.set(L[(caso(c, 2) * L.length) | 0]).toArray(tinte, n * 3); n++
    }
    m.count = n; geo.setAttribute('tinta', new THREE.InstancedBufferAttribute(tinte, 3)); m.name = 'paesi'; m.computeBoundingSphere(); sc.add(m)
  })
  return raggio
}
