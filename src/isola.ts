// L'Isola Viscontea, in mezzo all'Adda davanti a Pescarenico: le mura di pietra che scendono in acqua, la casa rossa e bianca, la
// torretta tonda a fasce gialle e il giardino coi grandi abeti. Mura, casa, torre e alberi stanno dove li mette il rilievo della
// Regione (DBGT di Lecco, CC BY 4.0); colori e finestre vengono da due foto di Commons («Isola Viscontea Lecco ponte» di Florixc,
// CC0, e «Isola viscontea» di Nello Bizzoco, CC BY-SA 4.0). Il terreno della tappa, a quadretti, lì farebbe una riva a denti di
// sega: sotto l'isola si toglie e si disegna questa.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { alberiVicini } from './bosco'
import type { DatiTappa } from './pista'
import type { Scena } from './scena'

const LAT = 45.84705, LON = 9.39459, RAGGIO = 62
type P2 = [number, number]
// metri dal centro: est, sud
const MURA: P2[] = [[-21.2, -43.4], [-40.8, -39.9], [-18.2, -7.5], [-4.3, 11.8], [5.4, 20.4], [18.1, 34.6], [23.5, 42.3], [29.8, 46], [33.4, 39.7], [22.9, 14.1], [18.2, 1.6], [2.5, -30.4], [0.4, -32.2], [-10.4, -39.6], [-17.3, -43.3]]
const CASA: P2[] = [[33.4, 39.7], [22.9, 14.1], [17.5, 17], [28.4, 41.8]], TORRE: P2 = [32.3, 44.7]
const ABETI: P2[] = [[-29.4, -26.9], [-26.7, -22.1], [-23.7, -17.9], [3.2, -7.6], [-3.1, 6.4], [10.6, -6.8], [15, 0.2], [2, 14.6], [-8.2, -18.9], [-20, -23]]
const FRONDE: P2[] = [[10.5, -0.1], [3.1, 1.3], [8.8, 7.6], [9.1, 14.9], [1.8, -28.3], [5.7, -18.2], [-13.4, -34.2], [-20, -37], [-27, -35.2], [13.5, 23.4]]

const posto = (o: number[]) => [(LON - o[1]) * 111320 * Math.cos((o[0] * Math.PI) / 180), -(LAT - o[0]) * 110574]
/** Se un punto della tappa è sull'isola o a meno di `m` metri: lì niente case generiche, barche o uccelli. */
export function sullIsola(origine: number[]) { const [X, Z] = posto(origine); return (x: number, z: number, m = 0) => Math.hypot(x - X, z - Z) < RAGGIO - 6 + m }

/** Prima di costruire la tappa: via il terreno a quadretti e le case generiche dell'isola. */
export function preparaIsola(dati: DatiTappa) {
  const T = dati.terreno, [X, Z] = posto(dati.origine), lago = dati.acqua ?? 198
  if (X < T.x0 - RAGGIO || X > T.x0 + T.nx * T.cella + RAGGIO || Z < T.z0 - RAGGIO || Z > T.z0 + T.nz * T.cella + RAGGIO) return
  // le mura allargate di una maglia: fuori di lì c'è la riva vera, che resta
  for (let j = 0; j < T.nz; j++) for (let i = 0; i < T.nx; i++) {
    const x = T.x0 + i * T.cella - X, z = T.z0 + j * T.cella - Z
    if (Math.hypot(x, z) < RAGGIO && MURA.concat([TORRE]).some((a, k, L) => { const b = L[(k + 1) % L.length]; return vicino(x, z, a, b) < Math.max(15, T.cella * 1.6) }) || dentro(x, z)) T.h[j * T.nx + i] = Math.min(T.h[j * T.nx + i], lago - 6)
  }
  dati.edifici = dati.edifici.filter((e) => { let x = 0, z = 0; for (const p of e.p) { x += p[0] / e.p.length; z += p[1] / e.p.length } x -= X; z -= Z; return !(dentro(x, z) || Math.hypot(x - TORRE[0], z - TORRE[1]) < 6 || (Math.hypot(x, z) < RAGGIO && vicino(x, z, CASA[0], CASA[1]) < 6)) })
}
const vicino = (x: number, z: number, a: P2, b: P2) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) }
const dentro = (x: number, z: number) => { let d = false; for (let i = 0, j = MURA.length - 1; i < MURA.length; j = i++) { const a = MURA[i], b = MURA[j]; if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) d = !d } return d }

// ---------------------------------------------------------------- la trama: tutto su un foglio
const F = 1024
const R = { pietra: [0, 0, 512, 256], est: [0, 256, 1024, 220], ovest: [0, 476, 1024, 160], testa: [512, 0, 256, 160], coppi: [0, 640, 512, 256], torre: [512, 640, 512, 384] } as const
type Pezzo = readonly [number, number, number, number]
function trama() {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = F
  let seme = 41; const r = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  const riempi = ([x, y, w, h]: Pezzo, col: string) => { g.fillStyle = col; g.fillRect(x, y, w, h) }
  // l'umido sale dal basso, la pioggia cola dall'alto
  const vissuto = ([x, y, w, h]: Pezzo, n: number) => { for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.65 ? 'rgba(70,58,44,0.07)' : 'rgba(255,248,230,0.08)'; const s = 8 + r() * 50; g.fillRect(x + r() * (w - s), y + r() * (h - 20), s, 6 + r() * 20) } }
  { const [x, y, w, h] = R.pietra; riempi(R.pietra, '#857c6c'); g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip()
    for (let j = 0, k = 0; j < h; j += 17, k++) for (let i = -(k % 2) * 16; i < w;) { const l = 20 + r() * 26; g.fillStyle = ['#a39a88', '#968c7a', '#aea592', '#8c8372', '#b4aa96', '#9d9079'][(r() * 6) | 0]; g.fillRect(x + i + 1, y + j + 1, l - 2, 15); i += l }
    g.restore(); const o = g.createLinearGradient(0, y + h * 0.7, 0, y + h); o.addColorStop(0, 'rgba(48,52,36,0)'); o.addColorStop(1, 'rgba(48,52,36,0.62)'); g.fillStyle = o; g.fillRect(x, y, w, h) }
  const finestra = (x: number, y: number, w: number, h: number, ante: 'aperte' | 'chiuse' | '') => {
    g.fillStyle = '#d9cfba'; g.fillRect(x - 4, y - 4, w + 8, h + 8); g.fillStyle = '#2b2a28'; g.fillRect(x, y, w, h); g.fillStyle = '#6d5b48'; g.fillRect(x + w / 2 - 1, y, 3, h)
    const anta = (a: number, l: number) => { g.fillStyle = '#5c4434'; g.fillRect(a, y - 2, l, h + 4); g.fillStyle = 'rgba(0,0,0,0.28)'; for (let j = 3; j < h; j += 5) g.fillRect(a + 2, y + j, l - 4, 2) }
    if (ante === 'aperte') { anta(x - w * 0.55 - 4, w * 0.55); anta(x + w + 4, w * 0.55) } else if (ante === 'chiuse') { anta(x, w / 2); anta(x + w / 2, w / 2) }
  }
  // verso Pescarenico: zoccolo grigio, fascia rossa con le finestre, fascia chiara sotto la gronda
  { const [x, y, w, h] = R.est; riempi(R.est, '#b9605a'); riempi([x, y, w, h * 0.2], '#cdbf9f'); riempi([x, y + h * 0.66, w, h * 0.34], '#a79c88'); g.fillStyle = '#d8cdb6'; g.fillRect(x, y + h * 0.19, w, 4); g.fillRect(x, y + h * 0.65, w, 4)
    for (const [k, a] of [[0.07, ''], [0.23, ''], [0.51, 'aperte'], [0.64, 'aperte'], [0.77, 'chiuse'], [0.9, 'aperte']] as const) finestra(x + k * w - 17, y + h * 0.3, 34, 48, a)
    finestra(x + 0.38 * w - 16, y + h * 0.28, 32, 78, 'chiuse'); for (let i = 0; i < 9; i++) { g.fillStyle = '#3d332b'; g.fillRect(x + (0.04 + i * 0.115) * w, y + h * 0.07, 16, 12) } vissuto(R.est, 260) }
  { const [x, y, w, h] = R.ovest; riempi(R.ovest, '#c9bc9e'); for (let i = 0; i < 6; i++) finestra(x + (0.1 + i * 0.16) * w - 16, y + h * 0.3, 32, i % 3 === 1 ? h * 0.66 : 50, i % 2 ? 'chiuse' : 'aperte'); vissuto(R.ovest, 200) }
  riempi(R.testa, '#c3b598'); vissuto(R.testa, 60)
  { const [x, y, w, h] = R.coppi; riempi(R.coppi, '#7e4a34'); for (let i = 0; i < w; i += 16) for (let j = 0; j < h; j += 18) { g.fillStyle = ['#a0603f', '#8f5538', '#ad6d4a', '#94593d', '#7f5a45'][(r() * 5) | 0]; g.fillRect(x + i + 2, y + j, 12, 16) } }
  // la torretta: fasce gialle e crema in basso, intonaco e finestre in alto, la gronda
  { const [x, y, w, h] = R.torre; riempi(R.torre, '#c8b48c'); for (let i = 0; i < 9; i++) riempi([x, y + h * 0.42 + i * h * 0.055, w, h * 0.055], i % 2 ? '#e2d5b0' : '#cfa23f'); riempi([x, y + h * 0.915, w, h * 0.085], '#8b8271'); riempi([x, y + h * 0.4, w, 6], '#dccfae')
    riempi([x, y, w, 12], '#8a6f52'); for (let i = 0; i < 4; i++) { finestra(x + (0.125 + i * 0.25) * w - 15, y + h * 0.14, 30, 54, ''); if (i % 2) finestra(x + (0.125 + i * 0.25) * w - 11, y + h * 0.56, 22, 36, '') } vissuto(R.torre, 220) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}

/** Il prato tagliato: ciuffi e chiazze, si ripete senza cuciture. */
function prati() {
  const c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = 256; g.fillStyle = '#66823f'; g.fillRect(0, 0, 256, 256)
  let seme = 7; const r = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  for (let i = 0; i < 40; i++) { const x = r() * 256, y = r() * 256, s = 24 + r() * 40; for (const a of [-256, 0, 256]) for (const b of [-256, 0, 256]) { const o = g.createRadialGradient(x + a, y + b, 0, x + a, y + b, s); o.addColorStop(0, i % 2 ? 'rgba(128,146,74,0.3)' : 'rgba(66,96,42,0.3)'); o.addColorStop(1, 'rgba(90,120,50,0)'); g.fillStyle = o; g.fillRect(x + a - s, y + b - s, s * 2, s * 2) } }
  for (let i = 0; i < 2600; i++) { g.fillStyle = ['rgba(122,150,76,0.5)', 'rgba(74,104,46,0.5)', 'rgba(146,160,88,0.4)'][(r() * 3) | 0]; g.fillRect(r() * 254, r() * 252, 1.5, 2 + r() * 3) }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t
}

/** Un quadrilatero (in basso a sinistra, in basso a destra, in alto a destra, in alto a sinistra) con un pezzo della trama. */
class Mucchio {
  p: number[] = []; uv: number[] = []
  quattro(a: number[], b: number[], c: number[], d: number[], R: Pezzo, u0 = 0, u1 = 1, v0 = 0, v1 = 1) {
    const U = (k: number) => (R[0] + 1.5 + k * (R[2] - 3)) / F, V = (k: number) => 1 - (R[1] + R[3] - 1.5 - k * (R[3] - 3)) / F
    this.p.push(...a, ...b, ...c, ...a, ...c, ...d); this.uv.push(U(u0), V(v0), U(u1), V(v0), U(u1), V(v1), U(u0), V(v0), U(u1), V(v1), U(u0), V(v1))
  }
  tre(a: number[], b: number[], c: number[], R: Pezzo) { this.quattro(a, b, c, c, R); this.p.length -= 9; this.uv.length -= 6 }
  /** Una parete da a a b (viste da fuori: a sinistra e a destra), ripetendo la trama ogni `passo` metri. */
  muro(a: P2, b: P2, y0: number, y1: number, R: Pezzo, passo = 0) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = passo ? Math.max(1, Math.round(l / passo)) : 1
    for (let i = 0; i < n; i++) { const s = i / n, e = (i + 1) / n, x = (k: number) => a[0] + (b[0] - a[0]) * k, z = (k: number) => a[1] + (b[1] - a[1]) * k; this.quattro([x(s), y0, z(s)], [x(e), y0, z(e)], [x(e), y1, z(e)], [x(s), y1, z(s)], R) }
  }
  geometria() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.computeVertexNormals(); return g }
}

/** Mette l'isola nell'acqua della tappa, se da lì si può vedere. */
export function mettiIsola(scena: Scena) {
  const D = scena.pista.dati, T = D.terreno, [X, Z] = posto(D.origine), lago = D.acqua ?? 198
  const fx = Math.max(T.x0 - X, 0, X - T.x0 - T.nx * T.cella), fz = Math.max(T.z0 - Z, 0, Z - T.z0 - T.nz * T.cella)
  if (!D.acqua || Math.hypot(fx, fz) > 1400) return
  const m = new Mucchio(), prato = 2.2, bordo = 2.75 // sul pelo dell'acqua
  // le mura girano da nord in senso antiorario: viste da fuori, ogni tratto va dal punto seguente a questo
  const verso = MURA.reduce((s, a, i) => { const b = MURA[(i + 1) % MURA.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) > 0
  const G = verso ? [...MURA].reverse() : MURA, cx = -4, cz = -8
  const dentroDi = (a: P2): P2 => { const l = Math.hypot(a[0] - cx, a[1] - cz); return [a[0] - ((a[0] - cx) / l) * 0.6, a[1] - ((a[1] - cz) / l) * 0.6] }
  G.forEach((a, i) => {
    const b = G[(i + 1) % G.length], A = dentroDi(a), B = dentroDi(b)
    m.muro(a, b, -4, bordo, R.pietra, 11)
    m.quattro([a[0], bordo, a[1]], [b[0], bordo, b[1]], [B[0], bordo, B[1]], [A[0], bordo, A[1]], R.testa, 0, 1, 0.3, 0.5); m.muro(B, A, prato - 0.1, bordo, R.pietra, 11)
  })
  const verde: number[] = []
  for (const t of THREE.ShapeUtils.triangulateShape(G.map((p) => new THREE.Vector2(p[0], p[1])), [])) {
    const [a, b, c] = t.map((i) => G[i]), su = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) < 0
    for (const p of su ? [a, b, c] : [a, c, b]) verde.push(p[0], prato, p[1])
  }
  // la casa: la parete verso Pescarenico scende in acqua
  const [a, b, c, d] = CASA, gronda = 5.95, colmo = 7.3
  m.muro(a, b, -0.4, gronda, R.est); m.muro(b, c, 0, gronda, R.testa); m.muro(c, d, prato - 0.2, gronda, R.ovest); m.muro(d, a, 0, gronda, R.testa)
  const M = (p: P2, q: P2): P2 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], n = M(b, c), s = M(a, d), lx = b[0] - a[0], lz = b[1] - a[1], ll = Math.hypot(lx, lz), tx = lx / ll, tz = lz / ll, gx = -tz, gz = tx
  const lato = (gx * (a[0] - s[0]) + gz * (a[1] - s[1])) > 0 ? 1 : -1, sp = 0.55, giù = gronda - 0.2
  const E = (p: P2, k: number, w: number, y: number) => [p[0] + gx * lato * w + tx * k, y, p[1] + gz * lato * w + tz * k]
  const falda = (p: number[], q: number[], q1: number[], p1: number[]) => { for (let i = 0; i < 4; i++) { const f = (u: number[], v: number[], k: number) => u.map((x, j) => x + (v[j] - x) * k); m.quattro(f(p, q, i / 4), f(p, q, (i + 1) / 4), f(p1, q1, (i + 1) / 4), f(p1, q1, i / 4), R.coppi, 0, 0.9, 0, 0.7) } }
  falda(E(a, -sp, sp, giù), E(b, sp, sp, giù), E(n, sp, 0, colmo), E(s, -sp, 0, colmo)); falda(E(c, sp, -sp, giù), E(d, -sp, -sp, giù), E(s, -sp, 0, colmo), E(n, sp, 0, colmo))
  for (const [p, q, k] of [[b, c, n], [d, a, s]] as const) m.tre([p[0], gronda, p[1]], [q[0], gronda, q[1]], [k[0], colmo - 0.1, k[1]], R.testa)
  // il balconcino sull'acqua e il comignolo
  const scatola = (w: number, h: number, l: number, x: number, y: number, z: number, θ: number, P: Pezzo) => { const g = new THREE.BoxGeometry(w, h, l).toNonIndexed(), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (P[0] + 2 + u.getX(i) * (P[2] - 4)) / F, 1 - (P[1] + P[3] - 2 - u.getY(i) * (P[3] - 4)) / F); return g.rotateY(θ).translate(x, y, z) }
  const θ = Math.atan2(tx, tz), balcone = E([a[0] + lx * 0.38, a[1] + lz * 0.38], 0, 0.55, 0), pezzi: THREE.BufferGeometry[] = [scatola(1.1, 0.18, 8, balcone[0], 2.25, balcone[2], θ, R.testa)]
  const ringhiera = E([a[0] + lx * 0.38, a[1] + lz * 0.38], 0, 1.05, 0); pezzi.push(scatola(0.06, 0.06, 8, ringhiera[0], 3.25, ringhiera[2], θ, [512, 646, 60, 4])); for (let i = 0; i <= 16; i++) { const q = E([a[0] + lx * 0.38, a[1] + lz * 0.38], (i - 8) * 0.5, 1.05, 0); pezzi.push(scatola(0.04, 0.95, 0.04, q[0], 2.78, q[2], θ, [512, 646, 60, 4])) }
  const camino = E([s[0] + lx * 0.3, s[1] + lz * 0.3], 0, -1, 0); pezzi.push(scatola(0.7, 1.7, 0.7, camino[0], 7.3, camino[2], θ, R.testa))
  // il casottino di servizio in riva, verso Pescate
  pezzi.push(scatola(6, 2, 3.4, -3.7, prato + 0.9, -32, -0.55, R.testa))
  const g = m.geometria()
  // la torretta tonda col tetto a cono
  const vesti = (h: THREE.BufferGeometry, P: Pezzo) => { const q = h.toNonIndexed(), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, (P[0] + 1.5 + u.getX(i) * (P[2] - 3)) / F, 1 - (P[1] + P[3] - 1.5 - u.getY(i) * (P[3] - 3)) / F); return q }
  pezzi.push(vesti(new THREE.CylinderGeometry(2.75, 2.8, 8.9, 24, 1, true).translate(TORRE[0], 3.85, TORRE[1]), R.torre), vesti(new THREE.ConeGeometry(3.3, 1.7, 24, 1, true).translate(TORRE[0], 9.05, TORRE[1]), R.coppi), vesti(new THREE.CylinderGeometry(3.3, 2.7, 0.2, 24, 1, true).translate(TORRE[0], 8.15, TORRE[1]), R.testa))
  const tutto = mergeGeometries([g, ...pezzi.map((q) => { for (const k of Object.keys(q.attributes)) if (!['position', 'uv', 'normal'].includes(k)) q.deleteAttribute(k); return q })])!
  const mat = new THREE.MeshStandardMaterial({ map: trama(), roughness: 0.92, envMapIntensity: 0.55 })
  const erba = new THREE.MeshStandardMaterial({ map: prati(), roughness: 1, envMapIntensity: 0.4 })
  mat.onBeforeCompile = erba.onBeforeCompile = (sh) => {
    sh.uniforms.uNeveI = scena.festa.uNeve
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSuI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSuI = normal.y;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSuI; uniform float uNeveI;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8, 0.84, 0.9), uNeveI * smoothstep(0.5, 0.8, vSuI));')
  }
  const isola = new THREE.Mesh(tutto, mat); isola.name = 'isola'; isola.position.set(X, lago, Z); isola.castShadow = isola.receiveShadow = true; scena.scena.add(isola)
  const terra = new THREE.BufferGeometry(); terra.setAttribute('position', new THREE.Float32BufferAttribute(verde, 3)); terra.setAttribute('uv', new THREE.Float32BufferAttribute(verde.flatMap((_, i) => (i % 3 ? [] : [verde[i] / 9, verde[i + 2] / 9])), 2)); terra.computeVertexNormals()
  const giardino = new THREE.Mesh(terra, erba); giardino.receiveShadow = true; isola.add(giardino)
  // il giardino: gli abeti alti che si vedono da lontano e gli alberi più bassi in mezzo
  const y = lago + prato, alberi = [...ABETI.map((p, i) => ({ x: X + p[0], y, z: Z + p[1], k: 1.5 + ((i * 7) % 5) * 0.12, tipo: 'abete' as const, bosco: false })), ...FRONDE.map((p, i) => ({ x: X + p[0], y, z: Z + p[1], k: 0.85 + ((i * 3) % 4) * 0.12, tipo: 'chioma' as const, bosco: false }))]
  for (const o of alberiVicini(scena.pista, alberi, scena.veste, scena.q)) { o.name = 'alberi-isola'; scena.scena.add(o) }
}
