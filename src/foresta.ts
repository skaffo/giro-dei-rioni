// I boschi fitti sui versanti vicini alla gara: chiome vere, una per una, dove dal satellite c'è bosco (monti-*-colori.webp).
// Più lontano continuano dipinte nei versanti (monti.ts); sul bordo della strada ci sono gli alberi curati (bosco.ts).

import * as THREE from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { tinteggia, type Tavolozza, type UniformiEvento } from './evento'
import { RUMORE, spostamento, type Monti } from './monti'
import type { Pista } from './pista'

const LATO = 34000 // come in monti.ts

/** Una chioma bitorzoluta: tonda per le latifoglie, a cono per le conifere. */
function chioma(aghi: boolean, fine: boolean) {
  const g = aghi ? new THREE.ConeGeometry(0.5, 1.5, fine ? 7 : 5, fine ? 3 : 1).translate(0, 0.62, 0) : new THREE.IcosahedronGeometry(0.56, fine ? 1 : 0), m = mergeVertices((g.deleteAttribute('uv'), g.deleteAttribute('normal'), g)), P = m.attributes.position
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), b = 1 + 0.27 * Math.sin(x * 11 + y * 7) * Math.cos(z * 9 - y * 5)
    P.setXYZ(i, x * b, aghi ? y : y * (0.95 + 0.12 * Math.sin(x * 8)) + 0.34, z * b)
  }
  m.computeVertexNormals(); return m
}

export function creaForesta(sc: THREE.Scene, pista: Pista, monti: Monti, altezza: (x: number, z: number) => number, t: Tavolozza, festa: UniformiEvento, qualita: string, nudi?: (L: { x: number; y: number; z: number; k: number }[]) => void, vietato?: (x: number, z: number) => boolean) {
  const { terreno: T, edifici, origine, acqua, strade } = pista.dati, [ox, oz] = spostamento(monti, origine), lago = (acqua ?? -1e9) + 1
  const x1 = T.x0 + (T.nx - 1) * T.cella, z1 = T.z0 + (T.nz - 1) * T.cella, FUORI = qualita === 'alta' ? 900 : 200, PASSO = qualita === 'alta' ? 7.6 : 10.5, quanti = qualita === 'alta' ? 16000 : 6000
  // si legge solo il pezzo di mappa attorno alla tappa
  const im = monti.colori.image as HTMLImageElement, W = im.width, px = (v: number, o: number) => ((v + o) / LATO + 0.5) * W
  const a0 = Math.floor(px(T.x0 - FUORI, ox)), b0 = Math.floor(px(T.z0 - FUORI, oz)), w = Math.ceil(px(x1 + FUORI, ox)) - a0 + 1, h = Math.ceil(px(z1 + FUORI, oz)) - b0 + 1
  const c = document.createElement('canvas'); c.width = w; c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(im, -a0, -b0); const D = g.getImageData(0, 0, w, h).data
  const occupate = new Set<number>(), casella = (x: number, z: number) => Math.round((x - T.x0) / 6 + 200) * 100000 + Math.round((z - T.z0) / 6 + 200)
  const segna = (x: number, z: number, r: number) => { for (let i = -r; i <= r; i += 6) for (let j = -r; j <= r; j += 6) occupate.add(casella(x + i, z + j)) }
  for (const e of edifici) for (let i = 0; i < e.p.length; i++) { const p = e.p[i], q = e.p[(i + 1) % e.p.length]; for (let k = 0; k < 1; k += 6 / Math.max(6, Math.hypot(q[0] - p[0], q[1] - p[1]))) segna(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, 6) }
  for (const s of strade) for (let i = 0; i + 1 < s.p.length; i++) { const p = s.p[i], q = s.p[i + 1]; for (let k = 0; k < 1; k += 5 / Math.max(5, Math.hypot(q[0] - p[0], q[1] - p[1]))) segna(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, 6) }
  let seme = 11; const r = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  const VICINO = 200, LONTANO = qualita === 'alta' ? 520 : 380 // oltre bastano le chiome dipinte
  type A = { x: number; y: number; z: number; k: number; l: number; d: number }
  const tonde: A[] = [], punte: A[] = [], centro = [(T.x0 + x1) / 2, (T.z0 + z1) / 2]
  // fino a LONTANO la maglia fitta; con la grafica alta ce n'è un'altra, larga, fino a un chilometro: sui versanti di fronte il bosco non deve finire di colpo
  const giri: [number, number, number, number][] = [[PASSO, 0, LONTANO, Math.min(FUORI, 420)]]; if (qualita === 'alta') giri.push([19, LONTANO, 1000, FUORI])
  for (const [PASSO, da, a, FUORI] of giri) for (let z = T.z0 - FUORI; z < z1 + FUORI; z += PASSO) for (let x = T.x0 - FUORI; x < x1 + FUORI; x += PASSO) {
    const X = x + (r() - 0.5) * PASSO * 0.9, Z = z + (r() - 0.5) * PASSO * 0.9, i = Math.floor(px(X, ox)) - a0, j = Math.floor(px(Z, oz)) - b0; if (i < 0 || j < 0 || i >= w || j >= h) continue
    const o = (j * w + i) * 4, verde = D[o] / 255, tipo = D[o + 2] / 255
    if (verde < 0.72 + r() * 0.15 || tipo > 0.62 + r() * 0.12 || occupate.has(casella(X, Z)) || vietato?.(X, Z)) continue
    const dentro = X > T.x0 + 3 && X < x1 - 3 && Z > T.z0 + 3 && Z < z1 - 3; if (!dentro && X > T.x0 - 3 && X < x1 + 3 && Z > T.z0 - 3 && Z < z1 + 3) continue
    const s = pista.a(pista.trova(X, Z).s), via = Math.hypot(X - s.x, Z - s.z); if (via < 62 + s.w / 2) continue
    // più in là ne basta una su tre, più grande: da lontano è la stessa macchia
    if (via > a || via < da) continue
    const rada = !da && via > VICINO; if (rada && r() > 0.36) continue
    const y = dentro ? pista.quotaTerreno(X, Z) : altezza(X, Z); if (y < lago) continue
    // dove è ripidissimo c'è roccia
    const e = dentro ? Math.hypot(pista.quotaTerreno(X + 4, Z) - y, pista.quotaTerreno(X, Z + 4) - y) / 4 : Math.hypot(altezza(X + 6, Z) - y, altezza(X, Z + 6) - y) / 6; if (e > 1.25) continue
    ;(tipo < 0.22 + (r() - 0.5) * 0.16 ? punte : tonde).push({ x: X, y, z: Z, k: PASSO * (0.84 + r() * 0.46) * (rada ? 1.6 : da ? 0.86 : 1), l: D[o + 1] / 255, d: via })
  }
  sc.userData.foresta = [tonde.length, punte.length, tonde.filter((a) => a.d <= VICINO).length + punte.filter((a) => a.d <= VICINO).length]
  const tieni = quanti / (tonde.length + punte.length)
  if (tieni < 1) for (const L of [tonde, punte]) { L.sort((a, b) => a.d - b.d); L.length = Math.floor(L.length * tieni) }
  // d'inverno le latifoglie sono spoglie: le disegna chi ha chiamato, con le sagome a rami di suolo.ts
  if (nudi && tonde.length) { nudi(tonde.map((a) => ({ x: a.x, y: a.y, z: a.z, k: a.k / 6.6 }))); tonde.length = 0 }
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.5 })
  tinteggia(mat, 'foresta', `
    vec3 n = abs(vManN); vec2 p = n.y > 0.62 ? vManP.xz : n.x > n.z ? vManP.zy : vManP.xy; float px = max(length(dFdx(vManP)), length(dFdy(vManP))), v = 1.0 - smoothstep(0.35, 1.2, px); vec3 r = moR(p / 3.1);
    // ciuffi di foglie: chiari in cima, scuri fra l'uno e l'altro
    float ciuffo = 0.62;
    if (v > 0.01) { vec4 c = moChioma(p / 1.25), f = moChioma(p / 0.5 + 9.0); ciuffo = mix(0.62, (1.0 - smoothstep(0.02, 0.5, c.z)) * (0.55 + 0.6 * (1.0 - smoothstep(0.02, 0.5, f.z))), v); moG = (c.xy * 0.45 + f.xy * 0.35) * v; }
    diffuseColor.rgb *= (0.42 + 0.95 * ciuffo) * (0.8 + 0.4 * r.x) * mix(0.34, 1.16, smoothstep(-0.35, 0.75, vManN.y));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.85, 0.92), uNeveF.x * smoothstep(0.25, 0.75, vManN.y + (r.x - 0.5) * 0.5));`, {})
  const prima = mat.onBeforeCompile
  mat.onBeforeCompile = (sh, x) => {
    prima.call(mat, sh, x); sh.uniforms.uNeveQ = festa.uNeve
    sh.fragmentShader = sh.fragmentShader.replaceAll('uNeveF.x', 'uNeveQ').replace('#include <common>', `#include <common>\nuniform float uNeveQ;${RUMORE}`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - (viewMatrix * vec4(moG.x, 0.0, moG.y, 0.0)).xyz);')
  }
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), su = new THREE.Vector3(0, 1, 0), pos = new THREE.Vector3(), sca = new THREE.Vector3(), col = new THREE.Color(), chiaro = new THREE.Color(t.prato.r * 0.8, t.prato.g * 0.9, t.prato.b * 0.66)
  const parti = (L: A[]) => [L.filter((a) => a.d <= VICINO), L.filter((a) => a.d > VICINO)]
  for (const [L, aghi, fine] of [...parti(tonde).map((l, i) => [l, false, !i] as const), ...parti(punte).map((l, i) => [l, true, !i] as const)]) {
    if (!L.length) continue
    // a spicchi, così quelli fuori vista non si disegnano
    const SP = 8, gruppi: A[][] = Array.from({ length: SP }, () => []); for (const a of L) gruppi[Math.min(SP - 1, Math.floor(((Math.atan2(a.z - centro[1], a.x - centro[0]) / Math.PI + 1) / 2) * SP))].push(a)
    const geo = chioma(aghi, fine)
    for (const G of gruppi) {
      if (!G.length) continue
      const m = new THREE.InstancedMesh(geo, mat, G.length); m.name = 'foresta'
      G.forEach((a, i) => {
        const k = a.k * (aghi ? 0.82 : 1); m.setMatrixAt(i, M.compose(pos.set(a.x, a.y + (aghi ? 0 : k * 0.12), a.z), Q.setFromAxisAngle(su, r() * 6.28), sca.set(k, k * (aghi ? 1.15 + r() * 0.4 : 0.85 + r() * 0.35), k)))
        const l = (0.72 + 0.66 * a.l) * (0.74 + r() * 0.5); col.copy(t.bosco).lerp(chiaro, 0.15 + r() * 0.6); col.r *= 0.9 + r() * 0.35; if (aghi) col.multiply(new THREE.Color(0.52, 0.68, 0.62)); m.setColorAt(i, col.multiplyScalar(l))
      })
      m.computeBoundingSphere(); sc.add(m)
    }
  }
  return tonde.length + punte.length
}
