// I parcheggi veri all'aperto, da OpenStreetMap (amenity=parking; scripts/arredo-osm.py): il piazzale d'asfalto che
// segue il terreno, le righe bianche dei posti (2,5 × 5 m, a file doppie con la corsia in mezzo) e le auto ferme,
// non tutti i posti pieni. Le file vanno lungo il lato più lungo del piazzale, come quasi sempre si disegnano.
// Dove il piazzale tocca la strada della gara o una casa, lì non c'è.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Gente } from './gente'
import type { Pista } from './pista'
import type { Area } from './recinti'

const VERNICI = ['#dfe1e2', '#8d949b', '#23272d', '#a8242a', '#2d4f80', '#c7cbcc', '#5b6b5e', '#d9d3c2', '#3c4147', '#f1f1ee']
const CELLA = 2, POSTO = 2.5, FILA = 5, CORSIA = 6

function dentro(x: number, z: number, p: number[]) {
  let si = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const xi = p[i], zi = p[i + 1], xj = p[j], zj = p[j + 1]
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) si = !si
  }
  return si
}

export function parcheggiVeri(scena: THREE.Scene, pista: Pista, aree: Area[], gente: Gente | null, pieno: number, seme = 7) {
  if (!aree.length) return
  let k = seme; const r = () => ((k = (k * 16807) % 2147483647) / 2147483647)
  const asfalto: number[] = [], colori: number[] = [], righe: THREE.BufferGeometry[] = []
  const quota = (x: number, z: number) => pista.quotaTerreno(x, z) + 0.06
  const libero = (x: number, z: number) => !pista.sullaStrada(x, z, 0.8) && !(gente?.dentroCasa(x, z) ?? false)
  let auto = 0
  for (const [, p] of aree) {
    // l'asse delle file: il lato più lungo
    let ux = 1, uz = 0, lung = 0
    for (let i = 0; i < p.length; i += 2) {
      const j = (i + 2) % p.length, dx = p[j] - p[i], dz = p[j + 1] - p[i + 1], l = Math.hypot(dx, dz)
      if (l > lung) { lung = l; ux = dx / l; uz = dz / l }
    }
    const vx = -uz, vz = ux
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity
    for (let i = 0; i < p.length; i += 2) { const u = p[i] * ux + p[i + 1] * uz, v = p[i] * vx + p[i + 1] * vz; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v) }
    const punto = (u: number, v: number): [number, number] => [ux * u + vx * v, uz * u + vz * v]
    // l'asfalto: quadretti di 2 m dentro il poligono, ognuno sul terreno ai suoi quattro angoli
    const tinta = 0.2 + r() * 0.05
    for (let u = u0; u < u1; u += CELLA) for (let v = v0; v < v1; v += CELLA) {
      const [cx, cz] = punto(u + CELLA / 2, v + CELLA / 2)
      if (!dentro(cx, cz, p) || !libero(cx, cz)) continue
      const q = [punto(u, v), punto(u + CELLA, v), punto(u + CELLA, v + CELLA), punto(u, v + CELLA)].map(([x, z]) => [x, quota(x, z), z])
      for (const i of [0, 2, 1, 0, 3, 2]) asfalto.push(...q[i])
      const t = tinta * (0.92 + r() * 0.12)
      for (let n = 0; n < 6; n++) colori.push(t, t, t * 1.04)
    }
    // i posti: file doppie lungo u, il muso verso la corsia
    for (let v = v0 + 0.6; v + FILA * 2 <= v1 + 0.01; v += FILA * 2 + CORSIA) for (const [fv, muso] of [[v, 1], [v + FILA, -1]] as const) {
      for (let u = u0 + 0.6; u + POSTO <= u1; u += POSTO) {
        const angoli = [punto(u, fv), punto(u + POSTO, fv), punto(u + POSTO, fv + FILA), punto(u, fv + FILA)]
        if (!angoli.every(([x, z]) => dentro(x, z, p) && libero(x, z))) continue
        // la riga a sinistra del posto (e a destra per l'ultimo), lunga quanto il posto
        for (const du of [0, POSTO]) {
          const [ax, az] = punto(u + du, fv + 0.2), [bx, bz] = punto(u + du, fv + FILA - 0.2), y = Math.max(quota(ax, az), quota(bx, bz)) + 0.012
          const g = new THREE.PlaneGeometry(0.12, FILA - 0.4).rotateX(-Math.PI / 2).rotateY(Math.atan2(vx, vz)).translate((ax + bx) / 2, y, (az + bz) / 2)
          righe.push(g)
        }
        if (gente && r() < pieno) {
          const [x, z] = punto(u + POSTO / 2, fv + FILA / 2)
          // appoggiata al piazzale (non alle vie laterali che ci passano accanto), dritta: i piazzali sono quasi in piano
          const θ = Math.atan2(vx * muso, vz * muso) + (r() - 0.5) * 0.06, y = (quota(...punto(u + 0.4, fv + 0.6)) + quota(...punto(u + POSTO - 0.4, fv + FILA - 0.6)) + quota(...punto(u + 0.4, fv + FILA - 0.6)) + quota(...punto(u + POSTO - 0.4, fv + 0.6))) / 4
          if (gente.libero(x, z, 1.3)) { gente.metti(r() < 0.1 ? 'furgone' : 'utilitaria', x, y, z, θ, new THREE.Color(VERNICI[Math.floor(r() * VERNICI.length)])); gente.occupa(x, z, 1.4); auto++ }
        }
      }
    }
  }
  if (asfalto.length) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(asfalto, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colori, 3)); g.computeVertexNormals()
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))
    m.receiveShadow = true; m.name = 'parcheggi'; scena.add(m)
  }
  if (righe.length) {
    const m = new THREE.Mesh(mergeGeometries(righe)!, new THREE.MeshStandardMaterial({ color: '#d9d9d2', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }))
    m.receiveShadow = true; m.name = 'righe-parcheggi'; scena.add(m)
  }
  return auto
}
