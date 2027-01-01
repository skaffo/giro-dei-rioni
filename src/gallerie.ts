// Le gallerie vere della strada (OpenStreetMap, tratti «tunnel» e «covered»: scripts/piste-rioni.py le segna metro per
// metro). Fatte come quelle delle statali e superstrade italiane: la volta a ferro di cavallo in calcestruzzo, le pareti
// chiare fino a tre metri (si vedono meglio col poco di luce), i marciapiedi di servizio, le file di lampade in alto, più
// fitte vicino agli imbocchi (l'occhio si abitua al buio), le nicchie con il telefono SOS, i ventilatori sotto la volta
// nelle gallerie lunghe, e all'imbocco il muro di testa col cartello blu: nome e lunghezza.
// Il tubo ha le facce solo verso dentro: da fuori (vista dall'alto, elicottero) si vede l'auto attraverso la montagna.

import * as THREE from 'three'
import type { Pista } from './pista'

const ALTA = 6.8, SPALLA = 2.6, MARCIAPIEDE = 1.1, GRADINO = 0.18
const MURO = new THREE.Color('#d9d6cc'), VOLTA = new THREE.Color('#5d5c58'), PIEDE = new THREE.Color('#77766f')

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

export class Gallerie {
  readonly gruppo = new THREE.Group()
  private tratti: Tratto[]
  /** 0 fuori, 1 ben dentro: quanto la camera è in galleria, per la luce (main.ts e meteo.ts) */
  dentro = 0

  constructor(scena: THREE.Scene, private pista: Pista, leggera: boolean) {
    this.tratti = pista.gallerie.map(([a, b]) => ({ a, b, nome: nomeA(pista, (a + b) / 2) }))
    this.gruppo.name = 'gallerie'
    if (!this.tratti.length) return
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.5 })
    const luce = new THREE.MeshBasicMaterial({ color: '#efe6d6' })
    const lampade: THREE.Matrix4[] = [], sos: THREE.Matrix4[] = [], ventole: THREE.Matrix4[] = []
    for (const t of this.tratti) {
      const m = this.tubo(t, mat)
      this.gruppo.add(m)
      this.arredi(t, lampade, sos, ventole, leggera)
      if (t.a > 3) this.gruppo.add(this.testa(t, t.a, -1))
      if (t.b < pista.lunghezza - 3) this.gruppo.add(this.testa(t, t.b, 1))
    }
    const istanze = (geo: THREE.BufferGeometry, m: THREE.Material, elenco: THREE.Matrix4[], nome: string) => {
      if (!elenco.length) return
      const im = new THREE.InstancedMesh(geo, m, elenco.length)
      elenco.forEach((x, i) => im.setMatrixAt(i, x)); im.name = nome; im.frustumCulled = false
      this.gruppo.add(im)
    }
    istanze(new THREE.BoxGeometry(0.34, 0.12, 1.5), luce, lampade, 'lampade-galleria')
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
      const giunta = Math.floor(P.S[i] / 12.5) !== Math.floor((P.S[Math.max(0, i - 1)]) / 12.5) ? 0.78 : 1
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

  private arredi(t: Tratto, lampade: THREE.Matrix4[], sos: THREE.Matrix4[], ventole: THREE.Matrix4[], leggera: boolean) {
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
      const bordo = Math.min(s - t.a, t.b - s)
      s += bordo < 120 && L > 200 ? (leggera ? 6 : 4) : (leggera ? 18 : 12)
    }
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
    if (!this.lampadine && this.tratti.length) { this.lampadine = new THREE.HemisphereLight('#fff2dc', '#4a4640', 0); scena.add(this.lampadine) }
    if (this.lampadine) { this.lampadine.intensity = 1.35 * this.dentro; this.lampadine.visible = this.dentro > 0.01 }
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
