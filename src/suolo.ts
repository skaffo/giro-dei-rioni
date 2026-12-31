// Cosa c'è per terra intorno alla strada: giardini, cortili, piazzali e sottobosco ricavati dalle case e dalle vie
// vere (la foto del satellite, a 10 m per punto, dice solo «verde» o «costruito»). E poi i boschi, le siepi e i muretti.

import * as THREE from 'three'
import type { DatiTappa, Pista } from './pista'
import type { Gente } from './gente'
import type { Veste } from './stagioni'

function casuale(seme: number) { return () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 } }
export const areaDi = (p: number[][]) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i][0] * q[1] - q[0] * p[i][1] } return a / 2 }

/** Rumore morbido 0…1, sempre uguale: dove il bosco è fitto e dove si apre. */
export function rumore(x: number, z: number) {
  const h = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
  const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b)
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v
}

export class Suolo {
  /** rosso = lastricato o asfalto, verde = giardino, blu = bosco */
  readonly trama: THREE.CanvasTexture
  private g: CanvasRenderingContext2D
  private punti: Uint8ClampedArray | null = null
  private foto: { d: Uint8ClampedArray; w: number; h: number } | null = null
  readonly x0: number; readonly z0: number; readonly W: number; readonly H: number
  private k: number

  constructor(dati: DatiTappa, foto: THREE.Texture | null, leggera: boolean) {
    const T = dati.terreno
    this.x0 = T.x0; this.z0 = T.z0; this.W = (T.nx - 1) * T.cella; this.H = (T.nz - 1) * T.cella
    this.k = Math.min(1.25, (leggera ? 1024 : 2048) / Math.max(this.W, this.H)) // punti per metro
    const c = document.createElement('canvas'); c.width = Math.ceil(this.W * this.k); c.height = Math.ceil(this.H * this.k)
    const g = (this.g = c.getContext('2d', { willReadFrequently: true })!)
    g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height)
    g.setTransform(this.k, 0, 0, this.k, -this.x0 * this.k, -this.z0 * this.k)
    g.lineJoin = g.lineCap = 'round'
    const giro = (p: number[][], chiudi: boolean) => { g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); if (chiudi) g.closePath() }
    const case_ = dati.edifici.map((e) => ({ p: e.p, a: Math.abs(areaDi(e.p)) }))
    // il giardino delle case piccole, il cortile di quelle grandi, il marciapiede intorno a tutte
    g.strokeStyle = '#0f0'; for (const e of case_) if (e.a < 420) { giro(e.p, true); g.lineWidth = 26; g.stroke() }
    g.strokeStyle = g.fillStyle = '#f00'
    for (const e of case_) { giro(e.p, true); g.lineWidth = e.a > 700 ? 17 : e.a > 420 ? 9 : 2.4; g.stroke(); g.fill() }
    for (const s of dati.strade) { giro(s.p, false); g.lineWidth = s.w + (s.w >= 4.5 ? 2.6 : 0.4); g.stroke() }
    giro(dati.percorso.map((q) => [q[0], q[2]]), false); g.lineWidth = dati.percorso[0][3] + 5; g.stroke()
    this.trama = new THREE.CanvasTexture(c); this.trama.flipY = false; this.trama.anisotropy = 4
    const im = foto?.image as (CanvasImageSource & { width: number; height: number }) | undefined
    if (im?.width) {
      const f = document.createElement('canvas'); f.width = im.width; f.height = im.height
      const q = f.getContext('2d', { willReadFrequently: true })!; q.drawImage(im, 0, 0); this.foto = { d: q.getImageData(0, 0, im.width, im.height).data, w: im.width, h: im.height }
    }
  }

  /** 'r' lastricato, 'g' giardino, '' né l'uno né l'altro. */
  uso(x: number, z: number) {
    const c = this.g.canvas
    this.punti ??= this.g.getImageData(0, 0, c.width, c.height).data
    const i = Math.floor((x - this.x0) * this.k), j = Math.floor((z - this.z0) * this.k)
    if (i < 0 || j < 0 || i >= c.width || j >= c.height) return 'r'
    const o = (j * c.width + i) * 4
    return this.punti[o] > 110 ? 'r' : this.punti[o + 1] > 110 ? 'g' : ''
  }

  /** Verde secondo la foto del satellite, come nello shader del terreno. */
  verde(x: number, z: number) {
    const f = this.foto; if (!f) return true
    const i = Math.min(f.w - 1, Math.max(0, Math.floor(((x - this.x0) / this.W) * f.w))), j = Math.min(f.h - 1, Math.max(0, Math.floor(((z - this.z0) / this.H) * f.h))), o = (j * f.w + i) * 4
    const r = (f.d[o] / 255) ** 2.2, v = (f.d[o + 1] / 255) ** 2.2
    return (v - r) / (v + r + 0.001) > 0.03
  }

  /** Il sottobosco: scurisce il prato sotto gli alberi fitti. */
  ombraBosco(alberi: Albero[]) {
    const g = this.g; g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgba(0,0,255,0.55)'
    for (const a of alberi) if (a.bosco) { g.beginPath(); g.arc(a.x, a.z, 5.5 * a.k, 0, 7); g.fill() }
    g.globalCompositeOperation = 'source-over'; this.trama.needsUpdate = true
  }
}

export interface Albero { x: number; y: number; z: number; k: number; tipo: 'chioma' | 'abete' | 'larice' | 'pioppo'; bosco: boolean }

/** Dove stanno gli alberi: boschi a macchie sul verde vero, qualche albero nei prati, uno o due per giardino. */
export function piantaAlberi(p: Pista, suolo: Suolo, quanti: number, veri: [number, number, number][] = []): Albero[] {
  const r = casuale(5), out: Albero[] = [], acqua = (p.dati.acqua ?? -1e9) + 0.6
  // gli alberi veri di OpenStreetMap: lì dove sono, e intorno (14 m) niente alberi inventati
  const griglia = new Map<string, [number, number][]>(), cella = (x: number, z: number) => `${Math.floor(x / 14)},${Math.floor(z / 14)}`
  for (const [x, z] of veri) { const c = cella(x, z); (griglia.get(c) ?? griglia.set(c, []).get(c)!).push([x, z]) }
  const vicinoVero = (x: number, z: number) => {
    const i = Math.floor(x / 14), j = Math.floor(z / 14)
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [u, v] of griglia.get(`${i + a},${j + b}`) ?? []) if (Math.hypot(u - x, v - z) < 14) return true
    return false
  }
  const metti = (x: number, z: number, tipo: Albero['tipo'], k: number, bosco: boolean, aria: number) => {
    if (veri.length && vicinoVero(x, z)) return
    const a = p.a(p.trova(x, z).s); if (Math.hypot(x - a.x, z - a.z) < a.w / 2 + aria) return
    const y = p.quotaTerreno(x, z); if (y > acqua) out.push({ x, y, z, k, tipo, bosco })
  }
  for (const [x, z, conifera] of veri) {
    // sul marciapiede sì, in carreggiata no (un aggancio sbagliato della mappa)
    const a = p.a(p.trova(x, z).s); if (Math.hypot(x - a.x, z - a.z) < a.w / 2 + 1.2) continue
    const y = p.quotaTerreno(x, z); if (y <= acqua) continue
    out.push({ x, y, z, k: conifera ? 0.85 + r() * 0.35 : 1.0 + r() * 0.35, tipo: conifera ? 'abete' : 'chioma', bosco: false })
  }
  // giardini
  for (const e of p.dati.edifici) {
    if (Math.abs(areaDi(e.p)) > 420) continue
    let cx = 0, cz = 0; for (const q of e.p) { cx += q[0] / e.p.length; cz += q[1] / e.p.length }
    for (let n = 0; n < 2; n++) {
      const v = e.p[Math.floor(r() * e.p.length)], l = Math.hypot(v[0] - cx, v[1] - cz) || 1, d = l + 4 + r() * 5, a = Math.atan2(v[1] - cz, v[0] - cx) + (r() - 0.5) * 0.9
      const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, c = r()
      if (r() < 0.7 && suolo.uso(x, z) === 'g') metti(x, z, c < 0.62 ? 'chioma' : c < 0.85 ? 'pioppo' : 'abete', 0.5 + r() * 0.4, false, 5.5)
    }
  }
  // filari: lungo la strada della gara, dove c'è una striscia libera fra le barriere e le case
  for (const lato of [-1, 1]) for (let s = 30; s < p.traguardo - 40; s += 9 + r() * 5) {
    const gruppo = rumore(s / 70 + lato * 31, 3), q = p.a(s), d = (q.w / 2 + 6.2 + r() * 3) * lato, x = q.x - q.tz * d, z = q.z + q.tx * d
    if (gruppo > 0.42 && suolo.uso(x, z) !== 'r') metti(x, z, gruppo > 0.8 ? 'pioppo' : 'chioma', 0.6 + r() * 0.35, false, 5.5)
  }
  // boschi, più fitti vicino alla gara
  for (let t = 0; t < quanti * 14 && out.length < quanti; t++) {
    const x = suolo.x0 + r() * suolo.W, z = suolo.z0 + r() * suolo.H, n = rumore(x / 95, z / 95) * 0.65 + rumore(x / 34 + 9, z / 34) * 0.35
    const fitto = n > 0.45
    if (!fitto && r() > 0.05) continue
    if (suolo.uso(x, z) || !suolo.verde(x, z)) continue
    const v = p.a(p.trova(x, z).s); const lontano = Math.hypot(v.x - x, v.z - z) > 260; if (lontano && r() < 0.5) continue
    // più su, più conifere: abeti e, sopra i mille metri, larici
    const quota = p.quotaTerreno(x, z), conifera = rumore(x / 140 + 40, z / 140) + (r() - 0.5) * 0.25 > 0.66 - 0.24 * THREE.MathUtils.smoothstep(quota, 600, 1200)
    metti(x, z, !conifera ? 'chioma' : quota > 850 && rumore(x / 60, z / 60 + 70) > 0.55 ? 'larice' : 'abete', (fitto ? 0.95 + r() * 0.75 : 0.7 + r() * 0.5) * (lontano ? 1.35 : 1), fitto, 8)
  }
  return out
}

/** Sei sagome ritagliate in fila: due latifoglie, un abete, una chioma vista dall'alto, una latifoglia spoglia di lato e dall'alto. */
function tramaSagome() {
  const c = document.createElement('canvas'); c.width = 1536; c.height = 256
  const g = c.getContext('2d')!, r = casuale(63)
  const foglie = (cx: number, cy: number, rx: number, ry: number, n: number, alto: number, basso: number) => {
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, d = Math.sqrt(r()), x = cx + Math.cos(a) * d * rx, y = cy + Math.sin(a) * d * ry
      // luce dall'alto, ombra dentro e sotto
      const l = THREE.MathUtils.clamp(1 - (y - alto) / (basso - alto), 0, 1), v = 70 + 125 * l + (r() - 0.5) * 70
      g.fillStyle = `rgb(${v * 0.94 | 0},${v | 0},${v * 0.8 | 0})`
      g.beginPath(); g.ellipse(x, y, 5 + r() * 6, 3 + r() * 4, r() * 3.14, 0, 7); g.fill()
    }
  }
  const tronco = (x: number, w: number, y: number) => { g.fillStyle = '#6b5f55'; g.fillRect(x - w / 2, y, w, 256 - y) }
  tronco(128, 13, 170); foglie(128, 104, 98, 78, 620, 24, 205); foglie(74, 140, 58, 44, 230, 60, 205); foglie(184, 134, 60, 46, 230, 60, 205)
  tronco(384, 12, 190); foglie(384, 84, 62, 68, 420, 12, 215); foglie(350, 146, 62, 50, 280, 40, 215); foglie(420, 138, 60, 54, 280, 40, 215)
  tronco(640, 11, 225)
  for (let p = 0; p < 13; p++) for (let i = 0; i < 26 + p * 7; i++) {
    const k = p / 12, largo = 9 + k * 76, u = (r() * 2 - 1), x = 640 + u * largo, y = 12 + k * 200 + Math.abs(u) * 13 + r() * 13, v = 62 + (1 - Math.abs(u)) * 45 + r() * 65
    g.fillStyle = `rgb(${v * 0.86 | 0},${v | 0},${v * 0.86 | 0})`; g.beginPath(); g.ellipse(x, y, 7 + r() * 5, 2.6 + r() * 2.4, u * 0.6, 0, 7); g.fill()
  }
  foglie(896, 128, 104, 104, 1100, -150, 330)
  // rami nudi, dritti in su e poi a ventaglio
  g.lineCap = 'round'
  const ramo = (x: number, y: number, a: number, l: number, w: number) => {
    const x1 = x + Math.cos(a) * l, y1 = y - Math.sin(a) * l, v = 128 + r() * 90
    g.strokeStyle = `rgb(${v | 0},${v * 0.97 | 0},${v * 0.92 | 0})`; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x1, y1); g.stroke()
    if (w < 2.2) return
    for (let i = 0; i < 3; i++) ramo(x1, y1, a + (i - 1) * 0.5 + (r() - 0.5) * 0.4, l * (0.66 + r() * 0.2), Math.max(1.9, w * 0.62))
  }
  g.save(); g.beginPath(); g.rect(1028, 4, 248, 252); g.clip()
  ramo(1152, 256, 1.57, 74, 13); ramo(1152, 190, 2.35, 48, 7); ramo(1152, 196, 0.8, 48, 7); g.restore()
  g.save(); g.beginPath(); g.rect(1284, 4, 248, 248); g.clip()
  for (let i = 0; i < 9; i++) ramo(1408, 128, i * 0.698 + r() * 0.3, 34, 6); g.restore()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

/** Un albero da lontano: tre sagome incrociate e una chioma piatta per chi guarda dall'alto (32 triangoli, metà nascosti). */
function sagoma(colonna: number, largo: number, alto: number) {
  const P: number[] = [], N: number[] = [], U: number[] = [], C: number[] = []
  const quad = (v: number[][], uv: number[][], col: number) => {
    for (const j of [0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]) { // le due facce con la stessa normale: niente retro nero
      const [x, y, z] = v[j]; P.push(x, y, z); U.push((col + 0.01 + uv[j][0] * 0.98) / 6, uv[j][1])
      const n = new THREE.Vector3(x * 0.55, 0.12 * largo + Math.max(0, y - alto * 0.35) * 0.55, z * 0.55).normalize(); N.push(n.x, n.y, n.z)
      C.push(1, 1, 1)
    }
  }
  for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3 + 0.2, x = (Math.cos(a) * largo) / 2, z = (Math.sin(a) * largo) / 2; quad([[-x, 0, -z], [x, 0, z], [x, alto, z], [-x, alto, -z]], [[0, 0], [1, 0], [1, 1], [0, 1]], colonna) }
  const l = largo * (colonna === 2 ? 0.3 : 0.44), y = alto * (colonna === 2 ? 0.45 : 0.62)
  quad([[-l, y, l], [l, y, l], [l, y, -l], [-l, y, -l]], [[0, 0], [1, 0], [1, 1], [0, 1]], colonna === 4 ? 5 : 3)
  const g = new THREE.BufferGeometry()
  for (const [k, v, n] of [['position', P, 3], ['normal', N, 3], ['uv', U, 2], ['color', C, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(v, n))
  return g
}

/** I boschi in lontananza: una InstancedMesh per sagoma. */
export function creaBoschi(alberi: Albero[], veste: Veste) {
  const r = casuale(17), mat = new THREE.MeshStandardMaterial({ map: tramaSagome(), vertexColors: true, alphaTest: 0.4, roughness: 0.95, envMapIntensity: 0.5 })
  const forme = [sagoma(0, 7.6, 7.4), sagoma(1, 6.4, 8.6), sagoma(2, 5.2, 10), sagoma(4, 7.2, 7.8), sagoma(2, 4.6, 10)], gruppi: Albero[][] = [[], [], [], [], []]
  for (const a of alberi) gruppi[a.tipo === 'abete' ? 2 : a.tipo === 'larice' ? 4 : a.tipo === 'pioppo' ? 1 : r() < veste.spoglie ? 3 : r() < 0.55 ? 0 : 1].push(a)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), su = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color()
  // le tinte della stagione, un po' schiarite: la sagoma ha già le sue ombre
  const chiare = veste.chiome.map((x) => `#${c.set(x).offsetHSL(0, -0.02, 0.07).getHexString()}`), TINTE = [chiare, chiare, ['#4d7a58', '#5a8560'], ['#a08672', '#8f7a68', '#ab927c'], veste.larici]
  return gruppi.flatMap((g, i) => {
    if (!g.length) return []
    const im = new THREE.InstancedMesh(forme[i], mat, g.length)
    g.forEach((a, k) => {
      const magro = a.tipo === 'pioppo' ? 0.45 : 1
      im.setMatrixAt(k, m.compose(v.set(a.x, a.y - 0.35, a.z), q.setFromAxisAngle(su, r() * 6.28), s.set(a.k * magro, a.k * (0.9 + r() * 0.35), a.k * magro)))
      im.setColorAt(k, c.set(TINTE[i][Math.floor(r() * TINTE[i].length)]).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.07))
    })
    im.name = 'alberi' // il nome serve a meteo.ts (vento e neve)
    return [im]
  })
}

/** Siepi e muretti lungo le vie e, dove c'è un prato, dietro il pubblico. */
export function creaRecinti(p: Pista, suolo: Suolo, g: Gente, foglie: THREE.Material, quanta: number) {
  const r = casuale(29), PASSO = 1.9, siepi: THREE.Matrix4[] = [], muri: THREE.Matrix4[] = []
  const su = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), qi = new THREE.Quaternion(), asse = new THREE.Vector3(0, 0, 1)
  let fila: THREE.Matrix4[] = [], filaTipo = 0, ultimo = [0, 0]
  // si tengono solo le file di almeno quattro pezzi: un muretto da solo in mezzo al prato non esiste
  const chiudi = () => { if (fila.length > 3) (filaTipo ? siepi : muri).push(...fila); fila = [] }
  const pezzo = (x: number, z: number, tx: number, tz: number, tipo: number) => {
    const y0 = p.quotaTerreno(x - tx, z - tz), y1 = p.quotaTerreno(x + tx, z + tz), y = p.quotaTerreno(x, z)
    if (Math.abs(y1 - y0) > 1.1 || y < (p.dati.acqua ?? -1e9) + 0.5) return
    q.setFromAxisAngle(su, Math.atan2(-tz, tx)).multiply(qi.setFromAxisAngle(asse, Math.atan2(y1 - y0, 2)))
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.12, z), q, new THREE.Vector3(1, tipo ? 0.97 + r() * 0.06 : 1, 1))
    if (tipo !== filaTipo || Math.hypot(x - ultimo[0], z - ultimo[1]) > PASSO * 1.6) chiudi()
    fila.push(m); filaTipo = tipo; ultimo = [x, z]; g.occupa(x, z, 0.8)
  }
  const corsa = (x: number, z: number, tx: number, tz: number, margine: number, stato: { resto: number; tipo: number }) => {
    if (stato.resto <= 0) { stato.resto = 5 + Math.floor(r() * 12); stato.tipo = r() < 0.34 / quanta ? -1 : r() < 0.55 ? 1 : 0 } // -1 = varco
    stato.resto--
    if (stato.tipo < 0) return
    const u = suolo.uso(x, z); if (u === 'r' || !g.libero(x, z, margine)) return
    if (u !== 'g' && !suolo.verde(x, z)) return
    pezzo(x, z, tx, tz, stato.tipo)
  }
  // la strada della gara: oltre il pubblico, mai alla partenza e all'arrivo
  for (const lato of [-1, 1]) { const st = { resto: 0, tipo: 0 }; for (let s = 45; s < p.traguardo - 60; s += PASSO) { const a = p.a(s), d = (a.w / 2 + 3.3) * lato, x = a.x - a.tz * d, z = a.z + a.tx * d; if (Math.abs(p.quotaTerreno(x, z) - a.y) < 1.6) corsa(x, z, a.tx, a.tz, 2.9, st) } }
  for (const via of p.dati.strade) {
    if (via.w < 3.4) continue
    for (const lato of [-1, 1]) {
      const st = { resto: 0, tipo: 0 }; let resto = 1
      for (let i = 0; i + 1 < via.p.length; i++) {
        const [ax, az] = via.p[i], [bx, bz] = via.p[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / l, tz = (bz - az) / l, d = (via.w / 2 + 1.7) * lato
        for (; resto < l; resto += PASSO) {
          const x = ax + tx * resto - tz * d, z = az + tz * resto + tx * d, a = p.a(p.trova(x, z).s)
          if (Math.hypot(a.x - x, a.z - z) < 90) corsa(x, z, tx, tz, 3.4, st)
        }
        resto -= l
      }
    }
  }
  chiudi()
  const out: THREE.InstancedMesh[] = []
  if (siepi.length) {
    const s = new THREE.BoxGeometry(2.1, 1.25, 0.8, 4, 2, 2).translate(0, 0.62, 0), P = s.attributes.position, C = new Float32Array(P.count * 3)
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = Math.sin(x * 5 + y * 3) * 0.05 + Math.sin(z * 7 + x * 2.3) * 0.05
      if (Math.abs(x) < 1) P.setXYZ(i, x, y + (y > 1 ? f : 0), z * (1 + f * 1.6)); C.fill(0.5 + 0.5 * (y / 1.25), i * 3, i * 3 + 3)
    }
    s.setAttribute('color', new THREE.BufferAttribute(C, 3)); s.computeVertexNormals()
    const im = new THREE.InstancedMesh(s, foglie, siepi.length), c = new THREE.Color()
    siepi.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, c.set('#4d7434').offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.05)) })
    im.name = 'alberi'; out.push(im)
  }
  if (muri.length) {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(2.05, 1.05, 0.38).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ map: tramaSasso(), roughness: 0.95 }), muri.length)
    muri.forEach((m, i) => im.setMatrixAt(i, m)); im.name = 'muretti'; out.push(im)
  }
  for (const im of out) im.castShadow = im.receiveShadow = true
  return out
}

/** Muro a secco: pietre grigie di misure diverse, con la copertina in cima. */
function tramaSasso() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128
  const g = c.getContext('2d')!, r = casuale(7)
  g.fillStyle = '#6d675e'; g.fillRect(0, 0, 256, 128)
  for (let y = 16; y < 128; y += 22) for (let x = -20 + r() * 16; x < 256;) { const l = 22 + r() * 30, v = 138 + r() * 52; g.fillStyle = `rgb(${v | 0},${v * 0.97 | 0},${v * 0.9 | 0})`; g.beginPath(); g.roundRect(x + 1.5, y + 1.5, l - 3, 19, 5); g.fill(); x += l }
  g.fillStyle = '#b9b3a6'; g.fillRect(0, 0, 256, 14); g.fillStyle = '#5c564e'; g.fillRect(0, 14, 256, 3)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}
