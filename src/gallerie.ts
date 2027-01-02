// Le gallerie vere della strada (OpenStreetMap, tratti «tunnel» e «covered»: scripts/piste-rioni.py le segna metro per
// metro). Fatte come quelle della SS36 fra Lecco e Mandello, guardate sulle foto vere di Mapillary (San Martino, Borbino,
// Conca): le gallerie scavate hanno la volta a ferro di cavallo in calcestruzzo spruzzato, grigio scuro, grezzo, con le
// colature d'acqua e il nero dei gas; quelle artificiali corte (la Conca) il calcestruzzo liscio dei casseri, a pannelli.
// Le lampade LED bianche in due file sulla volta, più fitte vicino agli imbocchi (l'occhio si abitua al buio), con la loro
// chiazza di luce sull'asfalto; i catarifrangenti arancioni sulle pareti ogni 25 m, i segnali verdi di corsia e le
// indicazioni luminose delle uscite d'emergenza, le nicchie con il telefono SOS, i ventilatori sotto la volta nelle
// gallerie lunghe, i marciapiedi di servizio col gradino, e all'imbocco il muro di testa col cartello blu: nome e lunghezza.
// Il tubo ha le facce solo verso dentro: da fuori (vista dall'alto, elicottero) si vede l'auto attraverso la montagna.

import * as THREE from 'three'
import type { Pista } from './pista'

const ALTA = 6.8, SPALLA = 2.6, MARCIAPIEDE = 1.1, GRADINO = 0.18
const MURO = new THREE.Color('#8e8b83'), VOLTA = new THREE.Color('#595853'), PIEDE = new THREE.Color('#6c6b66')
/** sotto questa lunghezza una galleria è artificiale (scatolare di calcestruzzo liscio, come la Conca ad Abbadia) */
const ARTIFICIALE = 300

interface Tratto { a: number; b: number; nome: string }

/** Il nome di una galleria dalle vie della tappa (le lunghezze sono quelle dell'asse OSM: bastano per trovare il nome). */
function nomeA(p: Pista, s: number) {
  const vie = (p.dati as { vie?: [string, number, string][] }).vie ?? []
  let m = 0
  for (const [n, l] of vie) { m += l; if (s <= m) return n }
  return vie[vie.length - 1]?.[0] ?? ''
}

function cartello(nome: string, metri: number) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256
  const x = c.getContext('2d')!
  // blu delle strade extraurbane principali, bordo bianco
  x.fillStyle = '#1f4fa3'; x.fillRect(0, 0, 1024, 256)
  x.strokeStyle = '#fff'; x.lineWidth = 12; x.strokeRect(14, 14, 996, 228)
  // il simbolo della galleria: l'arco nero su fondo bianco
  x.fillStyle = '#fff'; x.fillRect(48, 48, 160, 160)
  x.fillStyle = '#111'; x.beginPath(); x.moveTo(70, 196); x.lineTo(70, 126); x.arc(128, 126, 58, Math.PI, 0); x.lineTo(186, 196); x.closePath(); x.fill()
  x.fillStyle = '#fff'; x.beginPath(); x.moveTo(100, 196); x.lineTo(100, 130); x.arc(128, 130, 28, Math.PI, 0); x.lineTo(156, 196); x.closePath(); x.fill()
  x.fillStyle = '#fff'; x.textBaseline = 'middle'
  const testo = nome.replace(/^Galleria\s+/i, '').toUpperCase() || 'GALLERIA'
  let f = 92; x.font = `700 ${f}px sans-serif`
  while (x.measureText(testo).width > 760 && f > 40) { f -= 4; x.font = `700 ${f}px sans-serif` }
  x.fillText(testo, 240, 100)
  x.font = '600 60px sans-serif'; x.fillText(`m ${Math.round(metri / 10) * 10}`, 240, 184)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4
  return t
}

function tramaSos() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 128
  const x = c.getContext('2d')!
  x.fillStyle = '#1f4fa3'; x.fillRect(0, 0, 128, 128)
  x.fillStyle = '#fff'; x.font = '800 44px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('SOS', 64, 40)
  // la cornetta del telefono
  x.lineWidth = 11; x.strokeStyle = '#fff'; x.lineCap = 'round'
  x.beginPath(); x.arc(64, 112, 34, Math.PI * 1.2, Math.PI * 1.8); x.stroke()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Il calcestruzzo della galleria, nello shader: macchie larghe, grana fine, colature d'acqua dalla volta e il nero dei
 *  gas in alto. `liscio`: quello delle gallerie artificiali, fatto nei casseri (pannelli con le giunte, poche macchie). */
function superficie(liscio: boolean) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: liscio ? 0.82 : 0.95, metalness: 0, envMapIntensity: 0.35 })
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGall;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGall = (modelMatrix * vec4(position, 1.0)).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vGall;
      float gH(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
      float gN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(gH(i), gH(i + vec3(1, 0, 0)), f.x), mix(gH(i + vec3(0, 1, 0)), gH(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(gH(i + vec3(0, 0, 1)), gH(i + vec3(1, 0, 1)), f.x), mix(gH(i + vec3(0, 1, 1)), gH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 p = vGall; float lungo = p.x * 0.7 + p.z * 0.7;
        float larghe = gN(p * 0.35) * 0.6 + gN(p * 1.3) * 0.4, grana = gN(p * 9.0) * 0.6 + gN(p * 31.0) * 0.4;
        ${liscio
          ? `float k = 0.93 + 0.1 * larghe + 0.05 * grana;
        // i pannelli dei casseri: una riga scura ogni 1,5 m in alto e una ogni 2,5 m in lungo
        k *= 1.0 - 0.12 * smoothstep(0.96, 1.0, abs(fract(p.y / 1.5) - 0.5) * 2.0);
        k *= 1.0 - 0.1 * step(0.985, fract(lungo / 2.5));`
          : `float k = 0.78 + 0.34 * larghe + 0.14 * grana;
        // le colature: righe verticali più scure, lunghe, che partono dall'alto
        float col = smoothstep(0.62, 0.8, gN(vec3(lungo * 1.7, p.y * 0.18, 0.0))) * smoothstep(0.55, 0.75, gN(vec3(lungo * 0.21, 3.0, p.y * 0.05)));
        k *= 1.0 - 0.32 * col;
        // la ruggine dell'acqua ferrosa, qua e là
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 0.94, 0.8), smoothstep(0.7, 0.9, gN(p * 0.5 + 7.0)) * 0.6);`}
        diffuseColor.rgb *= k;
      }`)
  }
  m.customProgramCacheKey = () => liscio ? 'galleria-liscia' : 'galleria-grezza'
  return m
}

/** La chiazza di luce di una coppia di lampade: più chiara al centro, sfumata verso i bordi e in lungo. */
function tramaChiazza() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128
  const x = c.getContext('2d')!, d = x.createImageData(64, 128)
  for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) {
    const u = (i / 63) * 2 - 1, v = (j / 127) * 2 - 1, a = Math.exp(-u * u * 1.6) * Math.exp(-v * v * 2.6) * (1 - Math.abs(v) ** 6)
    const o = (j * 64 + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = 255; d.data[o + 3] = Math.round(255 * a)
  }
  x.putImageData(d, 0, 0)
  const t = new THREE.CanvasTexture(c); return t
}

/** Il segnale di corsia: freccia verde verso il basso su fondo nero (la corsia è aperta). */
function tramaCorsia() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64
  const x = c.getContext('2d')!
  x.fillStyle = '#0b0d0c'; x.fillRect(0, 0, 64, 64)
  x.fillStyle = '#3dff7a'; x.beginPath(); x.moveTo(24, 10); x.lineTo(40, 10); x.lineTo(40, 34); x.lineTo(52, 34); x.lineTo(32, 56); x.lineTo(12, 34); x.lineTo(24, 34); x.closePath(); x.fill()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

/** L'indicazione d'emergenza: l'omino che corre verso la porta, bianco su verde, e la freccia. */
function tramaUscita() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64
  const x = c.getContext('2d')!
  x.fillStyle = '#0a8a3e'; x.fillRect(0, 0, 128, 64)
  x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineCap = 'round'; x.lineWidth = 6
  x.beginPath(); x.arc(30, 14, 6, 0, Math.PI * 2); x.fill()
  x.beginPath(); x.moveTo(28, 22); x.lineTo(22, 40); x.moveTo(27, 26); x.lineTo(40, 32); x.moveTo(27, 26); x.lineTo(16, 30); x.moveTo(22, 40); x.lineTo(34, 54); x.moveTo(22, 40); x.lineTo(12, 54); x.stroke()
  x.fillRect(48, 10, 16, 44)
  x.beginPath(); x.moveTo(74, 22); x.lineTo(98, 22); x.lineTo(98, 12); x.lineTo(118, 32); x.lineTo(98, 52); x.lineTo(98, 42); x.lineTo(74, 42); x.closePath(); x.fill()
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

export class Gallerie {
  readonly gruppo = new THREE.Group()
  private tratti: Tratto[]
  /** 0 fuori, 1 ben dentro: quanto la camera è in galleria, per la luce (main.ts e meteo.ts) */
  dentro = 0

  constructor(scena: THREE.Scene, private pista: Pista, leggera: boolean) {
    this.tratti = pista.gallerie.map(([a, b]) => ({ a, b, nome: nomeA(pista, (a + b) / 2) }))
    this.gruppo.name = 'gallerie'
    if (!this.tratti.length) return
    const mat = superficie(false), liscio = superficie(true)
    // i LED delle gallerie: bianchi freddi, tanto chiari da abbagliare un poco (il bloom li allarga come nelle foto)
    const luce = new THREE.MeshBasicMaterial({ color: new THREE.Color('#eef4ff').multiplyScalar(3.2), toneMapped: false })
    const lampade: THREE.Matrix4[] = [], sos: THREE.Matrix4[] = [], ventole: THREE.Matrix4[] = []
    const chiazze: THREE.Matrix4[] = [], occhi: THREE.Matrix4[] = [], corsie: THREE.Matrix4[] = [], uscite: THREE.Matrix4[] = []
    for (const t of this.tratti) {
      const m = this.tubo(t, t.b - t.a < ARTIFICIALE ? liscio : mat)
      this.gruppo.add(m)
      this.arredi(t, lampade, sos, ventole, leggera, chiazze, occhi, corsie, uscite)
      if (t.a > 3) this.gruppo.add(this.testa(t, t.a, -1))
      if (t.b < pista.lunghezza - 3) this.gruppo.add(this.testa(t, t.b, 1))
    }
    const istanze = (geo: THREE.BufferGeometry, m: THREE.Material, elenco: THREE.Matrix4[], nome: string) => {
      if (!elenco.length) return
      const im = new THREE.InstancedMesh(geo, m, elenco.length)
      elenco.forEach((x, i) => im.setMatrixAt(i, x)); im.name = nome; im.frustumCulled = false
      this.gruppo.add(im)
    }
    istanze(new THREE.BoxGeometry(0.42, 0.1, 0.62), luce, lampade, 'lampade-galleria')
    // la luce delle lampade sull'asfalto: una chiazza morbida sotto ogni coppia, che si somma a quello che c'è
    const chiazza = new THREE.MeshBasicMaterial({ map: tramaChiazza(), color: new THREE.Color('#dfe8f5').multiplyScalar(0.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: false })
    istanze(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), chiazza, chiazze, 'chiazze-galleria')
    // i catarifrangenti arancioni: brillano quando li prendono i fari, cioè quasi sempre (una luce propria, smorzata)
    istanze(new THREE.PlaneGeometry(0.1, 0.16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff8a1c').multiplyScalar(1.6), toneMapped: false }), occhi, 'catarifrangenti-galleria')
    istanze(new THREE.PlaneGeometry(0.7, 0.7), new THREE.MeshBasicMaterial({ map: tramaCorsia(), toneMapped: false }), corsie, 'corsie-galleria')
    istanze(new THREE.PlaneGeometry(0.8, 0.4), new THREE.MeshBasicMaterial({ map: tramaUscita(), toneMapped: false }), uscite, 'uscite-galleria')
    istanze(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: tramaSos(), toneMapped: false }), sos, 'sos-galleria')
    const ventola = new THREE.CylinderGeometry(0.55, 0.55, 3.2, 14, 1, false).rotateX(Math.PI / 2)
    istanze(ventola, new THREE.MeshStandardMaterial({ color: '#8d9298', roughness: 0.5, metalness: 0.6 }), ventole, 'ventole-galleria')
    scena.add(this.gruppo)
  }

  /** Il profilo, da sinistra a destra passando sopra: [u dal centro, v dalla strada]. */
  private profilo(w: number) {
    const h = w / 2 + MARCIAPIEDE, p: [number, number][] = [[-w / 2, -0.05], [-w / 2, GRADINO], [-h, GRADINO]]
    for (let k = 0; k <= 16; k++) { const θ = Math.PI - (k / 16) * Math.PI; p.push([h * Math.cos(θ), SPALLA + (ALTA - SPALLA) * Math.sin(θ)]) }
    p.push([h, GRADINO], [w / 2, GRADINO], [w / 2, -0.05])
    return p
  }

  private tubo(t: Tratto, mat: THREE.Material) {
    const P = this.pista, pos: number[] = [], col: number[] = [], ind: number[] = []
    const idx: number[] = []
    for (let i = 0; i < P.n; i++) if (P.S[i] >= t.a - 1 && P.S[i] <= t.b + 1) idx.push(i)
    const np = this.profilo(8).length
    const c = new THREE.Color()
    idx.forEach((i, r) => {
      const prof = this.profilo(P.W[i]), rx = -P.TZ[i], rz = P.TX[i]
      // una giunta scura ogni 12,5 m (i conci della volta): si sente la velocità
      const giunta = Math.floor(P.S[i] / 12.5) !== Math.floor((P.S[Math.max(0, i - 1)]) / 12.5) ? 0.82 : 1
      const macchia = 0.9 + 0.1 * Math.sin(P.S[i] * 0.071) * Math.sin(P.S[i] * 0.013 + 1.7)
      for (const [u, v] of prof) {
        pos.push(P.X[i] + rx * u, P.Y[i] + v, P.Z[i] + rz * u)
        c.copy(v <= GRADINO + 0.01 ? PIEDE : v < 3.1 ? MURO : VOLTA).multiplyScalar(giunta * (v < 3.1 ? 1 : macchia))
        // il nero dei gas di scarico in alto, al centro della volta
        if (v > 5.5) c.multiplyScalar(0.8)
        col.push(c.r, c.g, c.b)
      }
      if (r) for (let k = 0; k < np - 1; k++) {
        const a = (r - 1) * np + k, b = a + 1, d = r * np + k, e = d + 1
        ind.push(a, d, b, b, d, e)
      }
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(ind); g.computeVertexNormals()
    const m = new THREE.Mesh(g, mat)
    m.castShadow = true; m.receiveShadow = true; m.name = 'galleria'
    return m
  }

  private arredi(t: Tratto, lampade: THREE.Matrix4[], sos: THREE.Matrix4[], ventole: THREE.Matrix4[], leggera: boolean,
    chiazze: THREE.Matrix4[], occhi: THREE.Matrix4[], corsie: THREE.Matrix4[], uscite: THREE.Matrix4[]) {
    const P = this.pista, q = new THREE.Quaternion(), su = new THREE.Vector3(0, 1, 0), o = new THREE.Object3D()
    const posa = (s: number, u: number, v: number, giro = 0, inclina = 0) => {
      const a = P.a(s), w = a.w / 2 + MARCIAPIEDE
      void w
      o.position.set(a.x - a.tz * u, a.y + v, a.z + a.tx * u)
      o.quaternion.setFromAxisAngle(su, Math.atan2(a.tx, a.tz) + giro)
      if (inclina) o.quaternion.multiply(q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), inclina))
      o.updateMatrix(); return o.matrix.clone()
    }
    const L = t.b - t.a
    // lampade: due file sulla volta; nei primi e negli ultimi 120 m più fitte (il rinforzo degli imbocchi)
    for (let s = t.a + 3; s < t.b - 2;) {
      const a = P.a(s), h = a.w / 2 + MARCIAPIEDE, θ = 1.02 // dove stanno sulla volta
      for (const lato of [-1, 1]) lampade.push(posa(s, lato * h * Math.cos(θ) * 0.98, SPALLA + (ALTA - SPALLA) * Math.sin(θ) - 0.08, 0, lato * (Math.PI / 2 - θ)))
      const bordo = Math.min(s - t.a, t.b - s), passo = bordo < 120 && L > 200 ? (leggera ? 6 : 4) : (leggera ? 18 : 12)
      // la chiazza sull'asfalto: larga quanto la carreggiata, lunga quanto il passo (vicino agli imbocchi si fondono)
      const m = posa(s, 0, 0.03); m.multiply(new THREE.Matrix4().makeScale(a.w + 1.4, 1, Math.min(8, passo * 0.6 + 1.5)))
      chiazze.push(m)
      s += passo
    }
    // i catarifrangenti arancioni sulle due pareti, a un metro da terra, ogni 25 m (nelle foto della Conca si vedono in fila)
    for (let s = t.a + 8; s < t.b - 4; s += 25) {
      const h = P.a(s).w / 2 + MARCIAPIEDE - 0.02
      for (const lato of [-1, 1]) occhi.push(posa(s, lato * h, 1.0, lato * -Math.PI / 2))
    }
    // i segnali di corsia: una freccia verde sopra ogni corsia, appena dentro e poi ogni 400 m, nelle gallerie lunghe
    if (L > 800) for (let s = t.a + 40; s < t.b - 60; s += 400) for (const u of [-1.9, 1.9]) corsie.push(posa(s, u, ALTA - 0.5, Math.PI))
    // le indicazioni luminose delle uscite d'emergenza, basse sulla parete di destra, ogni 100 m (gallerie oltre 500 m)
    if (L > 500) for (let s = t.a + 50; s < t.b - 30; s += 100) uscite.push(posa(s, P.a(s).w / 2 + MARCIAPIEDE - 0.02, 1.15, -Math.PI / 2))
    // telefono SOS ogni 150 m, a destra, all'altezza degli occhi
    if (L > 250) for (let s = t.a + 75; s < t.b - 40; s += 150) sos.push(posa(s, P.a(s).w / 2 + MARCIAPIEDE - 0.02, 1.9, -Math.PI / 2))
    // ventilatori a coppie sotto la volta, nelle gallerie lunghe, a 150 m dagli imbocchi e poi ogni 400 m
    if (L > 800) for (let s = t.a + 150; s < t.b - 120; s += 400) for (const lato of [-1, 1]) ventole.push(posa(s, lato * 2.1, ALTA - 0.9))
  }

  /** Il muro di testa all'imbocco, col cartello. `verso` -1 all'entrata (guarda indietro), 1 all'uscita. */
  private testa(t: Tratto, s: number, verso: number) {
    const a = this.pista.a(s), h = a.w / 2 + MARCIAPIEDE, larga = h + 5, alta = ALTA + 4
    const forma = new THREE.Shape([new THREE.Vector2(-larga, -1.5), new THREE.Vector2(larga, -1.5), new THREE.Vector2(larga, alta), new THREE.Vector2(-larga, alta)])
    const buco = new THREE.Path(); buco.moveTo(-h, -1.5); buco.lineTo(-h, SPALLA)
    buco.absellipse(0, SPALLA, h, ALTA - SPALLA, Math.PI, 0, true); buco.lineTo(h, -1.5); buco.lineTo(-h, -1.5)
    forma.holes.push(buco)
    const g = new THREE.ShapeGeometry(forma, 16)
    const muro = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#a7a398', roughness: 0.95, side: THREE.DoubleSide }))
    const gr = new THREE.Group()
    gr.position.set(a.x, a.y, a.z)
    gr.rotation.y = Math.atan2(a.tx, a.tz) + (verso > 0 ? 0 : Math.PI)
    muro.castShadow = true; muro.receiveShadow = true
    gr.add(muro)
    // il cartello si legge arrivando: solo all'entrata, sopra l'arco
    if (verso < 0) {
      const c = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshStandardMaterial({ map: cartello(t.nome, t.b - t.a), roughness: 0.6 }))
      c.position.set(0, ALTA + 1.5, 0.08); gr.add(c)
    }
    gr.name = 'imbocco'
    return gr
  }

  private scritto = [-1, -1, -1]
  private base = [0, 0, 0]
  private lampadine: THREE.HemisphereLight | null = null
  /** La luce dentro: il sole non entra, il cielo quasi, e si accendono le lampade (una luce dall'alto, bianca calda).
   *  Meteo.ts scrive le sue intensità solo quando cambiano: qui si ricorda l'ultima scritta, per non abbassarle due volte. */
  luce(scena: THREE.Scene, sole: THREE.DirectionalLight) {
    const emi = scena.children.find((o): o is THREE.HemisphereLight => o instanceof THREE.HemisphereLight && o !== this.lampadine) ?? null
    const voci: [() => number, (v: number) => void, number][] = [
      [() => sole.intensity, (v) => { sole.intensity = v }, 0.97],
      [() => emi?.intensity ?? 0, (v) => { if (emi) emi.intensity = v }, 0.6],
      [() => scena.environmentIntensity, (v) => { scena.environmentIntensity = v }, 0.55],
    ]
    voci.forEach(([leggi, scrivi, quanto], i) => {
      const ora = leggi()
      if (ora !== this.scritto[i]) this.base[i] = ora
      const v = this.base[i] * (1 - quanto * this.dentro)
      scrivi(v); this.scritto[i] = v
    })
    if (!this.lampadine && this.tratti.length) { this.lampadine = new THREE.HemisphereLight('#eef3fb', '#3c3a36', 0); scena.add(this.lampadine) }
    if (this.lampadine) { this.lampadine.intensity = 1.05 * this.dentro; this.lampadine.visible = this.dentro > 0.01 }
  }

  /** Quanto è dentro la camera (0–1), ammorbidito: la luce non scatta all'imbocco. */
  aggiorna(dt: number, camera: THREE.Vector3) {
    if (!this.tratti.length) { this.dentro = 0; return 0 }
    const q = this.pista.trova(camera.x, camera.z)
    let voluto = 0
    if (Math.abs(q.d) < q.larghezza / 2 + MARCIAPIEDE + 0.5 && camera.y < q.y + ALTA)
      for (const t of this.tratti) if (q.s > t.a && q.s < t.b) voluto = Math.min(1, Math.min(q.s - t.a, t.b - q.s) / 45)
    this.dentro += (voluto - this.dentro) * Math.min(1, dt * 4)
    if (dt === 0) this.dentro = voluto
    return this.dentro
  }
}
