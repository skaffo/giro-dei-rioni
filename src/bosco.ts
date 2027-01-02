// Il bordo della strada e il bosco da vicino: erba alta, fiori, foglie cadute, cespugli, sassi, reti paramassi e i raggi
// di sole fra gli alberi. Le piante cambiano con la quota e con la stagione (stagioni.ts). Tutto generato qui, niente da
// scaricare; l'erba è a pezzi di 40 metri e si disegnano solo quelli vicini alla camera.

import * as THREE from 'three'
import type { Pista } from './pista'
import type { Qualità } from './scena'
import { rumore, type Albero, type Suolo } from './suolo'
import type { Veste } from './stagioni'
import * as T from './trame'

function casuale(seme: number) { return () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 } }
const SU = new THREE.Vector3(0, 1, 0), V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

// ---------------------------------------------------------------- le piante da vicino

/** Raccoglie triangoli; le trame stanno in tre colonne (T.fronda): 0 foglie, 1 rami spogli, 2 aghi. */
class Pianta {
  P: number[] = []; N: number[] = []; U: number[] = []; C: number[] = []
  legno(a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, c: number[] = [1.35, 0.85, 1.0]) {
    const d = b.clone().sub(a), g = new THREE.CylinderGeometry(rb, ra, d.length(), 6, 1, true).toNonIndexed()
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(SU, d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
    const p = g.attributes.position, q = g.attributes.normal
    for (let i = 0; i < p.count; i++) { this.P.push(p.getX(i), p.getY(i), p.getZ(i)); this.N.push(q.getX(i), q.getY(i), q.getZ(i)); this.U.push(0.004, 0.012); this.C.push(c[0], c[1], c[2]) }
  }
  /** Un quadrato di trama: centro (o base), i due lati, normale tonda rispetto a `cuore`. */
  carta(c: THREE.Vector3, e1: THREE.Vector3, e2: THREE.Vector3, colonna: number, cuore: THREE.Vector3, luce: (y: number) => number, tinta = [1, 1, 0.9]) {
    const n = V(0, 0, 0)
    for (const j of [0, 1, 2, 0, 2, 3]) {
      const x = [-1, 1, 1, -1][j], y = [-1, -1, 1, 1][j], px = c.x + e1.x * x + e2.x * y, py = c.y + e1.y * x + e2.y * y, pz = c.z + e1.z * x + e2.z * y
      this.P.push(px, py, pz); n.set(px, py, pz).sub(cuore).normalize(); this.N.push(n.x, n.y, n.z)
      this.U.push((colonna + 0.5 + x * 0.485) / 3, y * 0.485 + 0.5); const l = luce(py); this.C.push(l * tinta[0], l * tinta[1], l * tinta[2])
    }
  }
  geometria() {
    const g = new THREE.BufferGeometry()
    for (const [k, v, d] of [['position', this.P, 3], ['normal', this.N, 3], ['uv', this.U, 2], ['color', this.C, 3]] as const) g.setAttribute(k, new THREE.Float32BufferAttribute(v, d))
    return g
  }
}

/** Una latifoglia da vicino: tronco con i rami e ciuffi ritagliati, girati in tutti i versi. */
function latifoglia(n: number, scorza: number[]) {
  const r = casuale(23), a = new Pianta(), b = V(0.08, 2.5, 0.05)
  a.legno(V(0, 0, 0), b, 0.24, 0.16, scorza)
  for (const p of [V(1.1, 4.1, 0.5), V(-1.0, 4.3, -0.5), V(0.2, 4.9, -0.9), V(-0.3, 4.4, 1.0)]) a.legno(V(0.08, 2.3, 0.05), p, 0.12, 0.04, scorza)
  // masse della chioma: centro e raggio
  const masse = [[0, 5.0, 0, 1.75], [1.35, 4.2, 0.55, 1.25], [-1.3, 4.35, -0.6, 1.3], [0.2, 4.1, -1.35, 1.15], [-0.35, 4.0, 1.35, 1.15], [0.3, 6.0, 0.2, 1.1]]
  const e1 = V(0, 0, 0), e2 = V(0, 0, 0), o = V(0, 0, 0), c = V(0, 0, 0), centro = V(0, 4.3, 0)
  for (let i = 0; i < n; i++) {
    const m = masse[i % masse.length], z = r() * 2 - 1, w = r() * 6.283, k = Math.sqrt(1 - z * z), fuori = 0.55 + r() * 0.45
    o.set(Math.cos(w) * k, z * 0.85, Math.sin(w) * k); c.set(m[0], m[1], m[2]).addScaledVector(o, m[3] * fuori)
    // il ciuffo guarda più o meno in fuori, storto a caso
    o.add(V(r() - 0.5, r() - 0.3, r() - 0.5).multiplyScalar(1.3)).normalize()
    e1.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(o).normalize(); e2.crossVectors(o, e1)
    const l = (0.85 + r() * 0.4) * (n < 50 ? 1.3 : 1)
    a.carta(c, e1.multiplyScalar(l), e2.multiplyScalar(l), 0, centro, (y) => (0.5 + 0.6 * THREE.MathUtils.clamp((y - 2.6) / 4.2, 0, 1)) * (0.7 + 0.3 * fuori))
  }
  return a.geometria()
}

/** La stessa pianta d'inverno: il tronco, i rami grossi e ventagli di rametti che salgono. */
function spoglia(n: number, corteccia: number[], rametti = corteccia) {
  const r = casuale(31), a = new Pianta(), nodo = V(0.06, 2.4, 0.04), centro = V(0, 3.2, 0)
  a.legno(V(0, 0, 0), nodo, 0.22, 0.15, corteccia); a.legno(nodo, V(-0.05, 4.6, 0.05), 0.13, 0.05, corteccia)
  for (let i = 0; i < n; i++) {
    const w = (i / n) * 6.283 * 2.4 + r(), su = 0.55 + r() * 0.75, base = V(0.06, 2.1 + (i / n) * 2.0, 0.04), d = V(Math.cos(w), su, Math.sin(w)).normalize()
    const lungo = 1.5 + r() * 0.8 - (i / n) * 0.5, lato = V(-Math.sin(w), (r() - 0.5) * 0.5, Math.cos(w)).normalize()
    if (i % 2 === 0) a.legno(base, base.clone().addScaledVector(d, lungo * 0.9), 0.075, 0.03, corteccia)
    a.carta(base.clone().addScaledVector(d, lungo), lato.multiplyScalar(lungo * 0.95), d.multiplyScalar(lungo), 1, centro, (y) => 0.75 + 0.3 * THREE.MathUtils.clamp((y - 2) / 4, 0, 1), rametti)
  }
  return a.geometria()
}

/** Una conifera, fatta sull'abete rosso dei nostri boschi (Picea abies): il cono stretto e pieno fino in basso, i palchi
 *  fitti di rami che scendono dal tronco e alzano la punta. Ogni ramo è fatto di due ritagli d'aghi incrociati a X (un
 *  ritaglio solo, piatto, visto di taglio spariva: da lì i «ripiani» radi), più un secondo tratto verso la punta; dentro,
 *  attorno al tronco, un cuore scuro di ritagli in piedi che chiude i buchi, come l'ombra fitta di un abete vero.
 *  `rada` è il larice: meno palchi e rami più leggeri, senza cuore (d'inverno è spoglio e trasparente). */
function conifera(palchi: number, rada: boolean, leggera = false) {
  const r = casuale(47), a = new Pianta(), alto = 9.4, centro = V(0, 3.2, 0), giro = new THREE.Quaternion()
  a.legno(V(0, 0, 0), V(0, alto, 0), 0.22, 0.03, [1.5, 0.95, 0.95])
  const raggio = (y: number) => Math.max(0.12, 2.35 * Math.pow(Math.max(0, 1 - (y - 0.7) / (alto - 0.7)), 0.92))
  if (!rada) {
    // il cuore: quattro fette in piedi, a cono, scure
    for (let i = 0; i < 4; i++) {
      const w = (i / 4) * Math.PI + 0.3, lato = V(Math.cos(w), 0, Math.sin(w))
      for (const [y0, y1] of [[0.8, 4.4], [3.6, 7.2], [6.6, alto - 0.2]]) {
        const rm = raggio((y0 + y1) / 2) * 0.62
        a.carta(V(0, (y0 + y1) / 2, 0), lato.clone().multiplyScalar(rm), V(0, (y1 - y0) / 2, 0), 2, centro, (y) => 0.32 + 0.22 * (y / alto), [0.9, 1, 0.92])
      }
    }
  }
  const rami = rada ? 4 : leggera ? 5 : 6
  for (let p = 0; p < palchi; p++) {
    const k = p / (palchi - 1), y = 0.9 + Math.pow(k, 0.95) * (alto - 1.4), lungo = raggio(y) * (rada ? 0.95 : 1.05) + 0.15
    const n = k > 0.85 ? 3 : rami
    for (let i = 0; i < n; i++) {
      const w = (i / n) * 6.283 + p * 2.39996 + (r() - 0.5) * 0.5, l = lungo * (0.85 + r() * 0.3)
      // il ramo scende dal tronco (di più in basso, dove è vecchio e pesante) e poi alza la punta
      const giù = (rada ? -0.12 : -0.55 + 0.35 * k) + (r() - 0.5) * 0.14
      const d1 = V(Math.cos(w), giù, Math.sin(w)).normalize(), d2 = V(Math.cos(w), giù * 0.2 + 0.18, Math.sin(w)).normalize()
      const piano = V(-Math.sin(w), 0, Math.cos(w))
      const luce = (y: number) => (0.5 + 0.5 * k + (r() - 0.5) * 0.12) * (0.82 + 0.18 * Math.min(1, y / alto + 0.3))
      const base = V(0, y, 0), gomito = base.clone().addScaledVector(d1, l * 0.58)
      for (const [da, dir, quanto, largo] of [[base, d1, 0.62, 0.42], [gomito, d2, 0.5, 0.34]] as const) {
        const lunghezza = l * quanto, mezzo = da.clone().addScaledVector(dir, lunghezza * 0.5)
        // due ritagli incrociati a X attorno al ramo (uno solo nel larice e sui telefoni in alto)
        // sui telefoni un ritaglio solo, ma storto di 35°: di lato si vede ancora
        for (const φ of rada || leggera ? [0.62 * (i % 2 ? 1 : -1)] : [0.62, -0.62]) {
          const e1 = piano.clone().applyQuaternion(giro.setFromAxisAngle(dir, φ)).multiplyScalar(l * largo)
          a.carta(mezzo, e1, dir.clone().multiplyScalar(lunghezza * 0.52), 2, centro, luce, [0.95, 1, 0.95])
        }
      }
    }
  }
  // la cima: il getto dritto dell'ultimo anno
  a.carta(V(0, alto - 0.35, 0), V(0.22, 0, 0.05), V(0, 0.55, 0), 2, centro, () => 1.05, [0.95, 1, 0.95])
  return a.geometria()
}

/** Foglie cadute viste dall'alto, su fondo trasparente: fitte al centro, rade verso il bordo. Marroni e ruggine;
 *  d'inverno, già bagnate e passate, più scure. */
function foglieTrama(inverno: boolean) {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')!, r = casuale(17)
  const tinte = inverno ? ['#6b4a2c', '#7a5534', '#5d4128', '#86643c', '#4f3a26'] : ['#a8612a', '#c2852f', '#8e4f26', '#d1a03c', '#7a5530', '#b0702c']
  for (let i = 0; i < 1700; i++) {
    const a = r() * 6.28, d = Math.sqrt(r()) * 124
    if (r() < (d / 124) ** 2.2) continue // verso il bordo si diradano
    const x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = 3 + r() * 4
    g.save(); g.translate(x, y); g.rotate(r() * 6.28); g.fillStyle = tinte[Math.floor(r() * tinte.length)]; g.globalAlpha = 0.85 + r() * 0.15
    g.beginPath(); g.ellipse(0, 0, l, l * 0.55, 0, 0, Math.PI * 2); g.fill()
    g.strokeStyle = 'rgba(40,25,12,0.35)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore()
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

/** Un cespuglio: ciuffi bassi attorno a un cuore di rametti. */
function cespuglio(n: number, colonna: number) {
  const r = casuale(61), a = new Pianta(), centro = V(0, 0.1, 0)
  for (let i = 0; i < n; i++) {
    const w = i * 2.4, z = 0.25 + r() * 0.75, d = V(Math.cos(w) * Math.sqrt(1 - z * z * 0.8), z, Math.sin(w) * Math.sqrt(1 - z * z * 0.8)), e1 = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(d).normalize()
    const e2 = colonna ? d.clone() : V(0, 0, 0).crossVectors(d, e1).normalize(), l = 0.42 + r() * 0.16
    a.carta(d.clone().multiplyScalar(0.55), e1.multiplyScalar(l), e2.multiplyScalar(l), colonna, centro, (y) => 0.55 + 0.5 * THREE.MathUtils.clamp(y / 1.1, 0, 1))
  }
  return a.geometria()
}

/** Gli alberi curati accanto alla strada, ognuno della sua specie: un solo materiale, una chiamata per specie. */
export function alberiVicini(p: Pista, alberi: Albero[], veste: Veste, q: Qualità): THREE.Object3D[] {
  const leggera = q.nome === 'bassa', r = casuale(8), out: THREE.Object3D[] = []
  const mat = new THREE.MeshStandardMaterial({ map: T.fronda(), vertexColors: true, alphaTest: 0.4, roughness: 0.9, envMapIntensity: 0.5, side: THREE.DoubleSide })
  const gruppi: Record<string, Albero[]> = { verde: [], fiorita: [], nuda: [], betulla: [], abete: [], larice: [] }
  for (const a of alberi) {
    if (a.tipo === 'abete' || a.tipo === 'larice') { gruppi[a.tipo].push(a); continue }
    // betulle a gruppetti, da mezza montagna in su; d'inverno si riconoscono dal tronco bianco
    const nuda = r() < veste.spoglie, betulla = rumore(a.x / 40 + 17, a.z / 40) > (a.y > 550 ? 0.6 : 0.78)
    gruppi[nuda ? (betulla ? 'betulla' : 'nuda') : r() < veste.fiorite ? 'fiorita' : 'verde'].push(a)
  }
  const n = leggera ? 34 : 64, m4 = new THREE.Matrix4(), g4 = new THREE.Quaternion(), s = V(0, 0, 0), v = V(0, 0, 0), c = new THREE.Color()
  const pianta = (nome: string, geo: () => THREE.BufferGeometry, tinte: string[], magro = 1, alto = 1) => {
    const g = gruppi[nome]; if (!g.length) return
    const im = new THREE.InstancedMesh(geo(), mat, g.length)
    g.forEach((a, i) => {
      const giù = a.bosco && (nome === 'verde' || nome === 'fiorita') ? 1.3 * a.k : 0.2
      im.setMatrixAt(i, m4.compose(v.set(a.x, a.y - giù, a.z), g4.setFromAxisAngle(SU, r() * 6.28), s.set(a.k * magro, a.k * alto * (0.9 + r() * 0.4), a.k * magro)))
      im.setColorAt(i, c.set(tinte[Math.floor(r() * tinte.length)]).offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.05))
    })
    im.castShadow = im.receiveShadow = true; im.name = 'alberi'; out.push(im)
  }
  const rametti = leggera ? 9 : 16
  // la tinta della chioma colora tutta la pianta: la scorza la compensa, così il tronco resta marrone anche in autunno
  const scorza = (tinte: string[]) => { const m = [0, 0, 0]; for (const x of tinte) c.set(x).toArray().forEach((v, i) => { m[i] += v / tinte.length }); return [0.2 / m[0], 0.15 / m[1], 0.115 / m[2]] }
  pianta('verde', () => latifoglia(n, scorza(veste.chiome)), veste.chiome)
  // ciliegi e meli in fiore a parte: con la scorza calcolata sul verde il tronco veniva viola
  const fiori = ['#f3d3dc', '#f4f0e6']; pianta('fiorita', () => latifoglia(n, scorza(fiori)), fiori)
  pianta('nuda', () => spoglia(rametti, [0.62, 0.55, 0.5]), ['#9c8876', '#8b7866', '#a8978a'], 1, 1.1)
  pianta('betulla', () => spoglia(rametti, [1, 0.97, 0.94], [0.3, 0.2, 0.17]), ['#efece6', '#e2ddd4'], 0.8, 1.25)
  // il verde scuro, un po' blu, dell'abete rosso (non il verde prato)
  pianta('abete', () => conifera(leggera ? 9 : 17, false, leggera), ['#44704a', '#4c7a50', '#3f6a45', '#527e56'])
  pianta('larice', () => conifera(leggera ? 7 : 11, true), veste.larici, 0.85, 1.05)
  void p
  return out
}

// ---------------------------------------------------------------- il bordo della strada

interface Zolla { m: THREE.InstancedMesh; x: number; z: number }

export class Bordo {
  readonly gruppo = new THREE.Group()
  private zolle: Zolla[] = []
  private tempo = { value: 0 }
  readonly vento = { value: 0.35 }
  private lontano = { value: 95 }
  private raggi: { uForza: { value: number }; uDir: { value: THREE.Vector3 }; uTinta: { value: THREE.Color } } | null = null

  constructor(private p: Pista, private suolo: Suolo, private veste: Veste, private q: Qualità, private copre: (x: number, z: number, r?: number) => boolean) {
    const telefono = q.nome === 'bassa' || q.alberi <= 2600
    if (q.nome !== 'bassa') this.erba(q.nome === 'alta' ? 3 : telefono ? 0.7 : 1.5)
    this.cespugli(q.nome === 'alta' ? 1 : q.nome === 'media' ? 0.6 : 0.3)
    this.sassi(q.nome === 'alta' ? 1 : q.nome === 'media' ? 0.6 : 0.3)
    this.cespugliDeiPrati(q.nome === 'alta' ? 1 : q.nome === 'media' ? 0.65 : 0.3)
    this.reti()
  }

  /** Il punto a `oltre` metri dal bordo della carreggiata, se lì c'è prato. */
  private prato(s: number, lato: number, oltre: number) {
    const a = this.p.a(s), d = (a.w / 2 + oltre) * lato, x = a.x - a.tz * d, z = a.z + a.tx * d, u = this.suolo.uso(x, z)
    if (u === 'r' || (u !== 'g' && !this.suolo.verde(x, z))) return null
    const y = this.p.quotaTerreno(x, z)
    if (y < (this.p.dati.acqua ?? -1e9) + 0.4) return null
    // nei tornanti il punto può finire sull'altro ramo della strada
    if (oltre > 5 && this.p.sullaStrada(x, z, 1.8)) return null
    return { x, y, z }
  }

  private erba(fitta: number) {
    const v = this.veste, r = casuale(77), PASSO = 40, P: number[] = [], N: number[] = [], U: number[] = []
    // tre ventagli aperti in fuori: dall'alto si vede un ciuffo e non tre righe
    for (let i = 0; i < 3; i++) {
      const w = (i * 2 * Math.PI) / 3, cx = Math.cos(w), cz = Math.sin(w)
      for (const j of [0, 1, 2, 0, 2, 3]) { const u = [0, 1, 1, 0][j], h = [0, 0, 1, 1][j], fuori = 0.05 + h * 0.42; P.push(-cz * (u - 0.5) + cx * fuori, h * 0.9, cx * (u - 0.5) + cz * fuori); N.push(cx * 0.25, 0.95, cz * 0.25); U.push(u, h) }
    }
    const mat = new THREE.MeshStandardMaterial({ map: T.erba(), alphaTest: 0.38, roughness: 1, envMapIntensity: 0.4, side: THREE.DoubleSide })
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uSoffio = this.tempo; sh.uniforms.uForte = this.vento; sh.uniforms.uLontano = this.lontano
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCol; uniform float uSoffio, uLontano, uForte;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv.x = (0.02 + vMapUv.x * 0.96 + aCol) / 4.0;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          { vec3 qui = instanceMatrix[3].xyz; float o = uSoffio * 1.7 + qui.x * 0.35 + qui.z * 0.28;
            transformed.xz += vec2(sin(o), cos(o * 0.83)) * (0.05 + 0.09 * uForte) * position.y * step(aCol, 2.5);
            transformed.xz += vec2(sin(uSoffio * 6.1 + qui.x), cos(uSoffio * 5.3 + qui.z)) * 0.07 * uForte * uForte * position.y * step(aCol, 2.5);
            transformed *= 1.0 - smoothstep(uLontano * 0.72, uLontano, distance(qui, cameraPosition)); }`)
        // il piede del ciuffo è in ombra
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 0.62 + 0.5 * vMapUv.y;')
    }
    mat.customProgramCacheKey = () => 'erba-bordo'
    const m4 = new THREE.Matrix4(), g4 = new THREE.Quaternion(), pos = V(0, 0, 0), sc = V(0, 0, 0), c = new THREE.Color()
    for (let s0 = 8; s0 < this.p.lunghezza - 8; s0 += PASSO) {
      const M: THREE.Matrix4[] = [], col: number[] = [], tinte: THREE.Color[] = [], centro = this.p.a(s0 + PASSO / 2)
      for (let i = 0; i < PASSO * 2 * fitta; i++) {
        const s = s0 + r() * PASSO, lato = r() < 0.5 ? -1 : 1, oltre = 2.4 + r() ** 1.7 * 11, macchia = rumore(s / 9 + lato * 40, oltre / 5)
        if (macchia < 0.3 && r() < 0.8) continue
        const d = this.prato(s, lato, oltre); if (!d || this.suolo.uso(d.x, d.z) === 'g' && r() < 0.45) continue // i giardini sono tenuti corti
        const caso = r(), tipo = caso < v.secche * 0.6 ? 3 : caso < v.secche * 0.6 + v.fiori * (macchia > 0.55 ? 1 : 0.25) ? 2 : macchia > 0.62 ? 1 : 0
        const l = (tipo === 3 ? 1.05 : 0.75) * (0.75 + r() * 0.6), alto = tipo === 3 ? 0.04 : (tipo === 1 ? 1.0 : 0.55) * (0.7 + r() * 0.6)
        M.push(m4.compose(pos.set(d.x, d.y - (tipo === 3 ? -0.05 : 0.04), d.z), g4.setFromAxisAngle(SU, r() * 6.28), sc.set(l, alto, l)).clone()); col.push(tipo)
        tinte.push(tipo === 3 ? c.setHSL(0, 0, 0.72 + r() * 0.2).clone() : tipo === 2 ? c.setHSL(0.2, 0.1, 0.82).clone() : c.set(v.erba[Math.floor(r() * v.erba.length)]).offsetHSL(0, 0, (r() - 0.5) * 0.08).clone())
      }
      if (!M.length) continue
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2))
      g.setAttribute('aCol', new THREE.InstancedBufferAttribute(new Float32Array(col), 1))
      const im = new THREE.InstancedMesh(g, mat, M.length)
      M.forEach((x, i) => { im.setMatrixAt(i, x); im.setColorAt(i, tinte[i]) })
      im.name = 'alberi'; im.receiveShadow = true; im.visible = false // il nome serve a meteo.ts: la neve
      this.gruppo.add(im); this.zolle.push({ m: im, x: centro.x, z: centro.z })
    }
    this.lontano.value = this.q.nome === 'alta' ? 95 : 65
  }

  private cespugli(quanti: number) {
    const r = casuale(91), v = this.veste, vivi: THREE.Matrix4[] = [], nudi: THREE.Matrix4[] = []
    for (const lato of [-1, 1]) for (let s = 20; s < this.p.traguardo - 20; s += (3.2 + r() * 4) / quanti) {
      const oltre = 3.6 + r() * 11; if (rumore(s / 26 + lato * 9, oltre / 14 + 3) < 0.46) continue
      const d = this.prato(s, lato, oltre); if (!d || this.copre(d.x, d.z)) continue
      const k = 0.7 + r() * 0.9, m = new THREE.Matrix4().compose(V(d.x, d.y - 0.12, d.z), new THREE.Quaternion().setFromAxisAngle(SU, r() * 6.28), V(k * 1.15, k * (0.75 + r() * 0.5), k * 1.15))
      ;(r() < v.spoglie * 0.6 ? nudi : vivi).push(m)
    }
    // e più in là, sui prati in pendio: macchie di rovi e noccioli, che altrimenti sono teli lisci
    for (const lato of [-1, 1]) for (let s = 20; s < this.p.traguardo - 20; s += (2.6 + r() * 3) / quanti) {
      const oltre = 14 + r() * 40; if (rumore(s / 21 + lato * 5, oltre / 12 + 8) < 0.45) continue
      const d = this.prato(s, lato, oltre); if (!d || this.suolo.uso(d.x, d.z) === 'g' || this.copre(d.x, d.z)) continue
      const k = 0.8 + r() ** 2 * 1.7, m = new THREE.Matrix4().compose(V(d.x, d.y - 0.15, d.z), new THREE.Quaternion().setFromAxisAngle(SU, r() * 6.28), V(k * 1.2, k * (0.7 + r() * 0.5), k * 1.2))
      ;(r() < v.spoglie * 0.6 ? nudi : vivi).push(m)
    }
    const mat = new THREE.MeshStandardMaterial({ map: T.fronda(), vertexColors: true, alphaTest: 0.4, roughness: 0.95, envMapIntensity: 0.4, side: THREE.DoubleSide }), c = new THREE.Color()
    // lauro, agrifoglio e rovi restano verdi tutto l'anno; gli altri seguono la stagione
    const verdi = ['#41663a', '#4d7340', '#5c7a3c', ...(v.spoglie > 0.5 ? [] : v.chiome)]
    for (const [M, g, tinte] of [[vivi, () => cespuglio(this.q.nome === 'bassa' ? 9 : 15, 0), verdi], [nudi, () => cespuglio(9, 1), ['#a88f78', '#97806c', '#b89a76']]] as [THREE.Matrix4[], () => THREE.BufferGeometry, string[]][]) {
      if (!M.length) continue
      const im = new THREE.InstancedMesh(g(), mat, M.length)
      M.forEach((x, i) => { im.setMatrixAt(i, x); im.setColorAt(i, c.set(tinte[Math.floor(r() * tinte.length)]).offsetHSL(0, 0, (r() - 0.5) * 0.06)) })
      im.name = 'alberi'; im.castShadow = im.receiveShadow = true; this.gruppo.add(im)
    }
  }

  /** I prati grandi, anche lontano dalla strada: macchie di rovi, noccioli e biancospini lungo i bordi dei campi
   *  e a gruppetti nei pendii, mai nei giardini curati. Fino a 140 m dalla gara, che più in là non si notano. */
  private cespugliDeiPrati(quanti: number) {
    const r = casuale(113), su = this.suolo, v = this.veste, vivi: THREE.Matrix4[] = [], nudi: THREE.Matrix4[] = [], PASSO = 6.5
    const max = Math.round(4000 * quanti)
    for (let z = su.z0 + 4; z < su.z0 + su.H - 4; z += PASSO) for (let x = su.x0 + 4; x < su.x0 + su.W - 4; x += PASSO) {
      // macchie di una trentina di metri, e dentro ogni macchia cespugli fitti al centro e radi ai bordi
      const macchia = rumore(x / 34 + 3.1, z / 34 + 7.7) * 0.75 + rumore(x / 9, z / 9) * 0.25
      if (macchia < 0.5 || r() > 0.35 + (macchia - 0.5) * 4) continue
      const px = x + (r() - 0.5) * PASSO, pz = z + (r() - 0.5) * PASSO
      const t = this.p.trova(px, pz), a = this.p.a(t.s), fuori = Math.abs(t.d) - a.w / 2
      if (fuori < 8 || fuori > 140 || su.uso(px, pz) !== '' || !su.verde(px, pz) || this.copre(px, pz) || this.p.sullaStrada(px, pz, 3)) continue
      const y = this.p.quotaTerreno(px, pz)
      if (y < (this.p.dati.acqua ?? -1e9) + 0.6) continue
      const pende = Math.hypot(this.p.quotaTerreno(px + 2, pz) - this.p.quotaTerreno(px - 2, pz), this.p.quotaTerreno(px, pz + 2) - this.p.quotaTerreno(px, pz - 2)) / 4
      if (pende > 0.9) continue // sulla roccia no
      // un gruppetto: il cespuglio grande e uno o due più piccoli attaccati, come i rovi che si allargano
      const nudo = r() < v.spoglie * 0.55, quanti = 1 + Math.floor(r() * 3)
      for (let j = 0; j < quanti; j++) {
        const k = (1.1 + r() ** 2 * 2.2) * (j ? 0.65 : 1), qx = px + (j ? (r() - 0.5) * 3.4 : 0), qz = pz + (j ? (r() - 0.5) * 3.4 : 0)
        const m = new THREE.Matrix4().compose(V(qx, (j ? this.p.quotaTerreno(qx, qz) : y) - 0.2, qz), new THREE.Quaternion().setFromAxisAngle(SU, r() * 6.28), V(k * (1.1 + r() * 0.4), k * (0.6 + r() * 0.4), k * (1.1 + r() * 0.4)))
        ;(nudo ? nudi : vivi).push(m)
      }
    }
    // troppi per il telefono: se ne tolgono a caso, così restano dappertutto e non solo nelle prime righe
    for (const M of [vivi, nudi]) { const tieni = Math.round(M.length * Math.min(1, max / Math.max(1, vivi.length + nudi.length))); while (M.length > tieni) M.splice(Math.floor(r() * M.length), 1) }
    const mat = new THREE.MeshStandardMaterial({ map: T.fronda(), vertexColors: true, alphaTest: 0.4, roughness: 0.95, envMapIntensity: 0.4, side: THREE.DoubleSide }), c = new THREE.Color()
    const verdi = ['#3f6236', '#4a6e3c', '#566f37', '#5b7a42', ...(v.spoglie > 0.5 ? [] : v.chiome)]
    for (const [M, g, tinte] of [[vivi, () => cespuglio(this.q.nome === 'bassa' ? 8 : 13, 0), verdi], [nudi, () => cespuglio(9, 1), ['#9c8470', '#8d7665', '#a88e72', '#7f6c5e']]] as [THREE.Matrix4[], () => THREE.BufferGeometry, string[]][]) {
      if (!M.length) continue
      const im = new THREE.InstancedMesh(g(), mat, M.length)
      M.forEach((x, i) => { im.setMatrixAt(i, x); im.setColorAt(i, c.set(tinte[Math.floor(r() * tinte.length)]).offsetHSL(0, 0, (r() - 0.5) * 0.07)) })
      im.name = 'alberi'; im.castShadow = this.q.nome === 'alta'; im.receiveShadow = true; this.gruppo.add(im)
    }
  }

  /** Le foglie cadute sotto gli alberi isolati (autunno e inverno): un tappeto che si dirada verso il bordo della chioma,
   *  e nei giardini qualche mucchio già rastrellato. */
  foglieCadute(alberi: Albero[]) {
    const v = this.veste
    if (v.secche < 0.2) return
    const r = casuale(131), tappeti: THREE.Matrix4[] = [], mucchi: THREE.Matrix4[] = [], q = new THREE.Quaternion()
    for (const a of alberi) {
      const t = this.p.trova(a.x, a.z), b = this.p.a(t.s), fuori = Math.abs(t.d) - b.w / 2
      if (fuori < 1.5 || fuori > 120 || r() > 0.8) continue
      const raggio = (2.2 + r() * 1.6) * a.k
      // il vento le porta da una parte: il centro del tappeto non è sotto il tronco
      const w = r() * 6.28, x = a.x + Math.cos(w) * raggio * 0.2, z = a.z + Math.sin(w) * raggio * 0.2
      if (this.p.sullaStrada(x, z, raggio * 0.8)) continue
      tappeti.push(new THREE.Matrix4().compose(V(x, this.p.quotaTerreno(x, z) + 0.03, z), q.setFromAxisAngle(SU, r() * 6.28), V(raggio, 1, raggio * (0.8 + r() * 0.4))))
      if (this.suolo.uso(a.x, a.z) === 'g' && r() < 0.35) {
        const d = raggio * (0.6 + r() * 0.4), mx = a.x + Math.cos(w + 2) * d, mz = a.z + Math.sin(w + 2) * d, k = 0.45 + r() * 0.4
        if (!this.p.sullaStrada(mx, mz, 1.5) && !this.copre(mx, mz)) mucchi.push(new THREE.Matrix4().compose(V(mx, this.p.quotaTerreno(mx, mz) - 0.04, mz), q.setFromAxisAngle(SU, r() * 6.28), V(k * 1.3, k * 0.55, k)))
      }
    }
    const trama = foglieTrama(v.spoglie > 0.5)
    if (tappeti.length) {
      // un disco di trama trasparente, che segue il terreno solo nel suo piano: basta, è largo pochi metri
      const g = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2)
      const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ map: trama, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), tappeti.length)
      tappeti.forEach((m, i) => im.setMatrixAt(i, m)); im.receiveShadow = true; im.renderOrder = 1; this.gruppo.add(im)
    }
    if (mucchi.length) {
      const g = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), P = g.attributes.position
      for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = 0.85 + 0.3 * rumore(x * 2.3 + 5, z * 2.1 + y * 3); P.setXYZ(i, x * f, y * f, z * f) }
      g.computeVertexNormals()
      const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ map: trama, color: '#d9c3a6', roughness: 1 }), mucchi.length)
      mucchi.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; this.gruppo.add(im)
    }
  }

  /** Calcare grigio: sassi sparsi dove il pendio è ripido e massi più grossi in montagna. */
  private sassi(quanti: number) {
    const r = casuale(53), M: THREE.Matrix4[] = [], q = new THREE.Quaternion(), e = new THREE.Euler()
    for (const lato of [-1, 1]) for (let s = 15; s < this.p.traguardo - 15; s += 2.4 / quanti) {
      const oltre = 2.9 + r() * 12, d = this.prato(s, lato, oltre); if (!d) continue
      const pende = Math.hypot(this.p.quotaTerreno(d.x + 2, d.z) - this.p.quotaTerreno(d.x - 2, d.z), this.p.quotaTerreno(d.x, d.z + 2) - this.p.quotaTerreno(d.x, d.z - 2)) / 4
      const monte = THREE.MathUtils.smoothstep(d.y, 420, 900)
      if (r() > THREE.MathUtils.smoothstep(pende, 0.18, 0.7) * 0.5 + monte * 0.16 || this.copre(d.x, d.z)) continue
      const gruppo = 1 + Math.floor(r() * 3)
      for (let i = 0; i < gruppo; i++) {
        const k = (0.16 + r() ** 3 * (0.8 + monte * 0.9)) * (i ? 0.6 : 1), x = d.x + (i ? (r() - 0.5) * 2.2 : 0), z = d.z + (i ? (r() - 0.5) * 2.2 : 0)
        M.push(new THREE.Matrix4().compose(V(x, this.p.quotaTerreno(x, z) + k * 0.18, z), q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)), V(k * (0.9 + r() * 0.6), k * (0.6 + r() * 0.4), k)))
      }
    }
    if (!M.length) return
    const g = new THREE.IcosahedronGeometry(1, 1), P = g.attributes.position
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), f = 0.78 + 0.4 * rumore(x * 1.9 + 7, y * 1.7 + z * 2.3); P.setXYZ(i, x * f, y * f, z * f) }
    g.computeVertexNormals()
    const im = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, flatShading: true }), M.length), c = new THREE.Color()
    M.forEach((x, i) => { im.setMatrixAt(i, x); im.setColorAt(i, c.set(['#a8a196', '#979088', '#b5ada0'][i % 3]).offsetHSL(0, 0, (r() - 0.5) * 0.08)) })
    im.name = 'alberi'; im.castShadow = im.receiveShadow = true; this.gruppo.add(im)
  }

  /** Dove il versante sale ripido subito oltre la strada: la rete tesa sulla scarpata, coi paletti in cima. */
  private reti() {
    const p = this.p, FILE = 6, FONDO = 9, P: number[] = [], U: number[] = [], I: number[] = [], pali: THREE.Matrix4[] = []
    const ripido = (s: number, lato: number) => {
      const a = p.a(s), qui = (o: number) => { const d = (a.w / 2 + o) * lato; return [a.x - a.tz * d, a.z + a.tx * d] as const }
      for (const o of [3, 5.5, 8, 11.5]) { const [x, z] = qui(o); if (this.suolo.uso(x, z) || p.sullaStrada(x, z, 1.5)) return false }
      const [x0, z0] = qui(2.8), [x1, z1] = qui(2.8 + FONDO)
      return p.quotaTerreno(x1, z1) - p.quotaTerreno(x0, z0) > 5.2
    }
    for (const lato of [-1, 1]) for (let s = 30; s < p.traguardo - 30; s += 4) {
      if (!ripido(s, lato)) continue
      let fine = s; while (fine < p.traguardo - 30 && fine - s < 90 && ripido(fine + 4, lato)) fine += 4
      if (fine - s >= 16 && p.a(s).y > 230) {
        let prima = -1
        for (let q = s; q <= fine; q += 4) {
          const a = p.a(q), base = P.length / 3
          for (let k = 0; k <= FILE; k++) {
            const o = 2.7 + (k / FILE) * FONDO, d = (a.w / 2 + o) * lato, x = a.x - a.tz * d, z = a.z + a.tx * d
            P.push(x, p.quotaTerreno(x, z) + 0.28 + Math.sin(k * 2.1 + q) * 0.05, z); U.push(q / 3.2, (k / FILE) * 3.6)
            if (k === FILE && (q - s) % 8 === 0) pali.push(new THREE.Matrix4().makeTranslation(x, p.quotaTerreno(x, z) - 0.3, z))
            if (prima >= 0 && k < FILE) I.push(prima + k, prima + k + 1, base + k, base + k, prima + k + 1, base + k + 1)
          }
          prima = base
        }
      }
      s = fine
    }
    if (!I.length) return
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals()
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: T.rete(), transparent: true, opacity: 0.85, depthWrite: false, roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }))
    m.name = 'reti'; m.renderOrder = 2
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 5).translate(0, 0.75, 0), new THREE.MeshStandardMaterial({ color: '#8d9498', roughness: 0.5, metalness: 0.5 }), pali.length)
    pali.forEach((x, i) => im.setMatrixAt(i, x)); this.gruppo.add(m, im)
  }

  /** Lame di luce fra gli alberi fitti vicino alla strada: solo dove il bosco c'è davvero. */
  raggiFra(alberi: Albero[]) {
    if (this.q.nome === 'bassa' || this.q.alberi <= 2600) return
    const r = casuale(37), A: number[] = []
    for (let s = 25; s < this.p.traguardo - 25; s += 7) {
      const a = this.p.a(s), vicini = alberi.filter((t) => Math.abs(t.x - a.x) < 26 && Math.abs(t.z - a.z) < 26)
      if (vicini.length < 7) continue
      for (let k = 0; k < 2; k++) { const d = (r() - 0.5) * (a.w + 22), x = a.x - a.tz * d + (r() - 0.5) * 6, z = a.z + a.tx * d + (r() - 0.5) * 6; A.push(x, Math.max(a.y, this.p.quotaTerreno(x, z)) - 0.5, z, r()) }
    }
    if (!A.length) return
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3])
    g.setAttribute('aDove', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.instanceCount = A.length / 4
    const u = (this.raggi = { uForza: { value: 0 }, uDir: { value: V(0, 1, 0) }, uTinta: { value: new THREE.Color('#fff') } })
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...u, uTempo: this.tempo }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aDove; uniform vec3 uDir; uniform float uTempo; varying vec2 vU; varying float vF;
        void main() {
          vec3 d = normalize(uDir), verso = normalize(cross(d, cameraPosition - aDove.xyz));
          float lungo = 15.0 / max(d.y, 0.35), largo = 0.7 + aDove.w * 1.5;
          vec3 p = aDove.xyz + d * position.y * lungo + verso * position.x * largo; vU = vec2(position.x, position.y);
          float l = distance(p, cameraPosition);
          vF = smoothstep(5.0, 16.0, l) * smoothstep(110.0, 45.0, l) * (0.55 + 0.45 * sin(uTempo * (0.25 + aDove.w * 0.3) + aDove.w * 40.0)) * mix(1.0, 0.35, smoothstep(12.0, 24.0, cameraPosition.y - aDove.y));
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform vec3 uTinta; uniform float uForza; varying vec2 vU; varying float vF;
        void main() { float a = pow(1.0 - vU.x * vU.x, 2.0) * smoothstep(0.0, 0.25, vU.y) * smoothstep(1.0, 0.45, vU.y); gl_FragColor = vec4(uTinta * a * vF * uForza, 1.0); }`,
    }))
    m.name = 'raggi'; m.frustumCulled = false; m.renderOrder = 6; this.gruppo.add(m)
  }

  /** La luce di adesso (meteo.ts). */
  luce(forza: number, dir: THREE.Vector3, tinta: THREE.Color) {
    if (!this.raggi) return
    this.raggi.uForza.value = forza; this.raggi.uDir.value.copy(dir); this.raggi.uTinta.value.copy(tinta)
    const m = this.gruppo.getObjectByName('raggi'); if (m) m.visible = forza > 0.005
  }

  aggiorna(dt: number, occhio: THREE.Vector3) {
    this.tempo.value += dt
    const l = this.lontano.value + 26
    for (const z of this.zolle) z.m.visible = Math.hypot(z.x - occhio.x, z.z - occhio.z) < l
  }
}
