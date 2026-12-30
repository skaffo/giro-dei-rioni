// Gli elicotteri di una gara vera: quello del soccorso, fermo su un prato vicino alla partenza col rotore fermo, pronto
// se serve; e quello della diretta, che gira alto sopra chi è in testa con la telecamera sotto il muso (il replay lo usa
// per le sue riprese, replay.ts). Due bimotori leggeri senza marche, fatti qui coi pezzi semplici: scafo, cupolino,
// trave di coda, deriva, pattini e quattro pale. Di notte lampeggia la luce rossa anticollisione.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Pista } from './pista'

type Livrea = 'soccorso' | 'diretta'
type V3 = [number, number, number]

/** Una geometria tutta di un colore (attributo color), pronta da unire alle altre. */
function pezzo(g: THREE.BufferGeometry, colore: string, pos: V3, rot: V3 = [0, 0, 0]) {
  g = g.index ? g.toNonIndexed() : g
  g.rotateX(rot[0]); g.rotateY(rot[1]); g.rotateZ(rot[2]); g.translate(...pos)
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k)
  const c = new THREE.Color(colore), C = new Float32Array(g.attributes.position.count * 3)
  for (let i = 0; i < C.length; i += 3) c.toArray(C, i)
  g.setAttribute('color', new THREE.BufferAttribute(C, 3))
  return g
}
const palla = (r: V3, seg = 14) => new THREE.SphereGeometry(1, seg, Math.round(seg * 0.7)).scale(...r)
/** Un tubo da un punto all'altro. */
function tubo(a: V3, b: V3, r: number, colore: string) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), l = A.distanceTo(B)
  const g = new THREE.CylinderGeometry(r, r, l, 6).toNonIndexed()
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()))
  return pezzo(g, colore, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2])
}

/** Lo scafo: guarda verso +z, i pattini a y = 0, il mozzo del rotore a y = 2,85. Lungo 10,5 m con la coda. */
function scafo(l: Livrea) {
  const [corpo, fascia, coda] = l === 'soccorso' ? ['#c3161f', '#f2f2ee', '#c3161f'] : ['#eef0f2', '#20325e', '#20325e']
  const vetro = '#1a2730', grigio = '#4b5058', scuro = '#25282d'
  const P: THREE.BufferGeometry[] = [
    pezzo(palla([0.8, 0.82, 2.3]), corpo, [0, 1.45, 0.2]),
    // una fascia lungo i fianchi, sotto i finestrini
    pezzo(palla([0.81, 0.2, 2.1]), fascia, [0, 1.12, 0.1]),
    pezzo(palla([0.7, 0.6, 1.15]), vetro, [0, 1.66, 1.5]),
    pezzo(new THREE.BoxGeometry(0.95, 0.5, 1.8), corpo, [0, 2.2, -0.35]),
    pezzo(new THREE.CylinderGeometry(0.17, 0.36, 5, 10), coda, [0, 1.78, -3.35], [Math.PI / 2, 0, 0]),
    pezzo(new THREE.BoxGeometry(0.1, 1.35, 0.95), coda, [0, 2.3, -5.75], [-0.25, 0, 0]),
    pezzo(new THREE.CylinderGeometry(0.46, 0.46, 0.26, 16), fascia, [0, 1.95, -5.8], [0, 0, Math.PI / 2]),
    pezzo(new THREE.BoxGeometry(1.9, 0.06, 0.45), coda, [0, 1.8, -4.9]),
    pezzo(new THREE.CylinderGeometry(0.11, 0.13, 0.55, 8), grigio, [0, 2.6, 0]),
    // la luce rossa anticollisione sta a parte (lampeggia); qui il suo zoccolo
    pezzo(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 6), scuro, [0, 2.48, -1.05]),
  ]
  for (const x of [-1.05, 1.05]) {
    P.push(tubo([x, 0.07, -1.3], [x, 0.07, 1.7], 0.05, grigio), tubo([x, 0.07, 1.7], [x, 0.22, 1.95], 0.05, grigio))
    for (const z of [0.95, -0.55]) P.push(tubo([x * 0.55, 0.95, z], [x, 0.07, z], 0.045, grigio))
  }
  if (l === 'diretta') P.push(pezzo(palla([0.24, 0.24, 0.24], 10), scuro, [0, 0.72, 1.75]), pezzo(palla([0.1, 0.1, 0.06], 8), '#0d1418', [0, 0.72, 1.98]))
  return mergeGeometries(P)
}

/** Quattro pale e il disco che lasciano girando (si vede solo quando girano). */
function rotore() {
  return mergeGeometries([0, 1, 2, 3].map((k) => { const a = (k * Math.PI) / 2; return pezzo(new THREE.BoxGeometry(0.3, 0.035, 4.95), '#2a2d33', [Math.sin(a) * 2.6, 0, Math.cos(a) * 2.6], [0, a, 0]) }))
}

class Elicottero {
  readonly gruppo = new THREE.Group()
  private pale: THREE.Mesh
  private disco: THREE.Mesh
  private coda: THREE.Mesh
  private luce: THREE.Mesh
  private giro = 0
  /** giri del rotore al secondo, verso cui si va (0 = fermo) */
  gira = 0
  private ora = 0
  constructor(livrea: Livrea, ombre: boolean) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 })
    const corpo = new THREE.Mesh(scafo(livrea), m); corpo.castShadow = ombre
    this.pale = new THREE.Mesh(rotore(), m); this.pale.position.y = 2.88; this.pale.castShadow = ombre
    this.disco = new THREE.Mesh(new THREE.CircleGeometry(5.2, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#30343a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }))
    this.disco.position.y = 2.88
    this.coda = new THREE.Mesh(mergeGeometries([pezzo(new THREE.BoxGeometry(0.03, 0.75, 0.1), '#2a2d33', [0, 0, 0]), pezzo(new THREE.BoxGeometry(0.03, 0.1, 0.75), '#2a2d33', [0, 0, 0])]), m)
    this.coda.position.set(0.16, 1.95, -5.8)
    this.luce = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff2a20' }))
    this.luce.position.set(0, 2.55, -1.05)
    this.gruppo.add(corpo, this.pale, this.disco, this.coda, this.luce); this.gruppo.name = `elicottero-${livrea}`
  }
  anima(dt: number, notte: number) {
    this.ora += dt
    // il rotore prende e perde giri piano, come quello vero
    const v = THREE.MathUtils.damp((this.pale.userData.v as number | undefined) ?? 0, this.gira, 0.6, dt); this.pale.userData.v = v
    this.giro += v * dt * Math.PI * 2
    // oltre i tre giri al secondo l'occhio vede un disco, non le pale: si rallenta l'apparenza e si alza il disco
    this.pale.rotation.y = v > 3 ? this.giro * 0.13 : this.giro
    ;(this.disco.material as THREE.MeshBasicMaterial).opacity = THREE.MathUtils.clamp((v - 2) / 5, 0, 1) * 0.16
    this.coda.rotation.x = this.giro * 5.3
    // la luce lampeggia una volta al secondo; di giorno è spenta (si vede appena)
    this.luce.visible = this.gira > 0 && this.ora % 1 < 0.12 && notte > 0.15
  }
}

export class Elicotteri {
  private soccorso: Elicottero | null = null
  private diretta: Elicottero
  private pos = new THREE.Vector3()
  private vel = new THREE.Vector3()
  private φ = Math.random() * 6.28
  private primo = true
  /** dove sta la telecamera della diretta (per le riprese del replay) */
  readonly occhio = new THREE.Vector3()

  constructor(scena: THREE.Scene, private pista: Pista, posto: (x: number, z: number, r: number) => boolean, ombre: boolean) {
    this.diretta = new Elicottero('diretta', ombre); this.diretta.gira = 6.5
    scena.add(this.diretta.gruppo)
    // il soccorso: su un prato in piano vicino alla partenza, lontano da case, strade e acqua
    const p = pista, acqua = p.dati.acqua ?? -1e9
    const lontanoDaVie = (x: number, z: number) => p.dati.strade.every((st) => st.p.every(([ax, az]) => Math.hypot(ax - x, az - z) > st.w / 2 + 9))
    const lontanoDaCase = (x: number, z: number) => p.dati.edifici.every((e) => e.p.every(([ax, az]) => Math.hypot(ax - x, az - z) > 11))
    fuori: for (let s = 20; s < Math.min(400, p.traguardo); s += 20) for (const d of [35, 50, 70, 95, 120]) for (const lato of [-1, 1]) {
      const a = p.a(s), o = d * lato, x = a.x - a.tz * o, z = a.z + a.tx * o, q = p.trova(x, z)
      if (Math.abs(q.d) < q.larghezza / 2 + 12) continue
      const y = p.quotaTerreno(x, z)
      if (y < acqua + 1.5) continue
      let piano = true
      for (const [dx, dz] of [[6, 0], [-6, 0], [0, 6], [0, -6], [4, 4], [-4, -4], [4, -4], [-4, 4]]) if (Math.abs(p.quotaTerreno(x + dx, z + dz) - y) > 0.3) { piano = false; break }
      if (!piano || !lontanoDaVie(x, z) || !lontanoDaCase(x, z) || !posto(x, z, 9)) continue
      const e = (this.soccorso = new Elicottero('soccorso', ombre))
      // appoggiato sul terreno disegnato (i triangoli non seguono proprio la griglia delle quote): il più basso dei pattini a terra
      const terreno = scena.getObjectByName('terreno'), giù = new THREE.Raycaster(), su = new THREE.Vector3(0, -1, 0)
      const θ = Math.atan2(a.tx, a.tz) + (lato > 0 ? 1.9 : -1.9), sθ = Math.sin(θ), cθ = Math.cos(θ)
      // quota sotto i quattro capi dei pattini (x di lato, z in avanti, girati come l'elicottero)
      const qq = [[1.05, 1.7], [-1.05, 1.7], [1.05, -1.3], [-1.05, -1.3]].map(([lx, lz]) => {
        const wx = x + cθ * lx + sθ * lz, wz = z - sθ * lx + cθ * lz
        giù.set(new THREE.Vector3(wx, y + 30, wz), su); const h = terreno ? giù.intersectObject(terreno, false)[0] : undefined
        return h ? h.point.y : p.quotaTerreno(wx, wz)
      })
      const yy = qq.reduce((t, v) => t + v, 0) / 4
      e.gruppo.rotation.order = 'YXZ'
      e.gruppo.rotation.x = Math.atan2((qq[2] + qq[3]) / 2 - (qq[0] + qq[1]) / 2, 3) // muso giù se davanti il prato scende
      e.gruppo.rotation.z = Math.atan2((qq[1] + qq[3]) / 2 - (qq[0] + qq[2]) / 2, 2.1)
      e.gruppo.position.set(x, yy, z); e.gruppo.rotation.y = θ
      scena.add(e.gruppo)
      break fuori
    }
  }
  /** Dove vola quello della diretta (per sentirlo). */
  get dove() { return this.diretta.gruppo.position }
  /** Dove sta il soccorso (per tenere lontano il pubblico). */
  get fermo() { return this.soccorso?.gruppo.position ?? null }

  /** `chi`: l'auto da seguire (la propria in corsa, quella inquadrata nel replay), `verso` la sua direzione di strada;
   *  nel menu gira largo sopra la partenza. In corsa sta dietro e in alto, sopra la strada già fatta: da lì le case non coprono. */
  aggiorna(dt: number, chi: THREE.Vector3 | null, verso: [number, number] | null, notte: number, menu: boolean) {
    if (dt <= 0) return
    this.soccorso?.anima(dt, notte)
    const e = this.diretta, centro = chi ?? (() => { const a = this.pista.a(30); return new THREE.Vector3(a.x, a.y, a.z) })()
    this.φ += dt * (menu ? 0.05 : 0.11)
    const vuole = new THREE.Vector3()
    if (menu || !verso) vuole.set(centro.x + Math.cos(this.φ) * 150, centro.y + 95, centro.z + Math.sin(this.φ) * 150)
    else { const [tx, tz] = verso, l = Math.sin(this.φ) * 22; vuole.set(centro.x - tx * 62 - tz * l, centro.y + 88, centro.z - tz * 62 + tx * l) }
    if (this.primo) { this.pos.copy(vuole); this.primo = false }
    // insegue il punto voluto con un po' di ritardo, e non va oltre i 70 m/s
    const d = vuole.sub(this.pos), v = d.multiplyScalar(Math.min(1, dt * 0.7) / Math.max(dt, 1e-3))
    if (v.length() > 70) v.setLength(70)
    const acc = v.clone().sub(this.vel); this.vel.copy(v)
    this.pos.addScaledVector(v, dt)
    const g = e.gruppo; g.position.copy(this.pos)
    // muso verso l'auto (la telecamera la tiene inquadrata), inclinato in avanti quando corre e sul fianco in curva
    const dir = Math.atan2(centro.x - this.pos.x, centro.z - this.pos.z)
    g.rotation.set(0, 0, 0); g.rotation.order = 'YXZ'
    g.rotation.y = THREE.MathUtils.damp(g.userData.y ?? dir, dir, 2, dt); g.userData.y = g.rotation.y
    const avanti = this.vel.x * Math.sin(g.rotation.y) + this.vel.z * Math.cos(g.rotation.y), fianco = acc.x * Math.cos(g.rotation.y) - acc.z * Math.sin(g.rotation.y)
    g.rotation.x = THREE.MathUtils.clamp(avanti * 0.006, -0.18, 0.18); g.rotation.z = THREE.MathUtils.clamp(-fianco * 0.4, -0.25, 0.25)
    e.anima(dt, notte)
    this.occhio.set(0, 0.72, 1.9).applyEuler(g.rotation).add(this.pos)
  }
  /** Corsa nuova o settore nuovo: si riparte dal punto giusto, senza volare attraverso la valle. */
  ricomincia() { this.primo = true; this.vel.set(0, 0, 0) }
}
