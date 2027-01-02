// Le scie degli aerei di linea in quota. Sopra la Lombardia passano di continuo aerei in crociera fra i 10 e i 12 km,
// molti in rotta fra il nord Europa e il sud (qui si tengono rotte da nord a sud e da nord-ovest a sud-est, e ritorno).
// La scia di condensa si forma a un paio di centinaia di metri dietro i motori, poi si allarga e sbiadisce: se l'aria in
// quota è secca dura pochi secondi (poche centinaia di metri di riga), se è umida, i giorni dei cirri, resta minuti e
// diventa una striscia larga e sfrangiata. Si vedono di giorno e al tramonto (allora prendono il colore del sole), col
// cielo sereno o poco nuvoloso; sotto le nuvole basse, con la pioggia o nella nebbia no.
// Si disegnano subito dopo il cielo e prima di tutto il resto: i monti e le case ci passano davanti da soli.

import * as THREE from 'three'

const QUOTA = [10200, 11900], VELOCITÀ = 235, PUNTI = 40, RAGGIO = 900
// le rotte, in gradi da nord: verso sud, verso sud-est, e i ritorni
const ROTTE = [172, 158, 140, 352, 338, 320]

interface Aereo { x: number; y: number; z: number; dx: number; dz: number; dura: number; età: number }

function casuale(seme: number) { return () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 } }

export class ScieAerei {
  private aerei: Aereo[] = []
  private geo = new THREE.BufferGeometry()
  private pos: Float32Array
  private col: Float32Array
  private mesh: THREE.Mesh
  private prossimo = 0
  private r = casuale(Math.floor(Date.now() / 3.6e6))
  private v = new THREE.Vector3(); private t = new THREE.Vector3(); private l = new THREE.Vector3(); private p = new THREE.Vector3()

  constructor(scena: THREE.Scene, private quanti = 3) {
    const n = quanti * PUNTI * 2
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3)
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3))
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3))
    const ind: number[] = []
    for (let a = 0; a < quanti; a++) for (let i = 0; i < PUNTI - 1; i++) { const b = (a * PUNTI + i) * 2; ind.push(b, b + 1, b + 2, b + 1, b + 3, b + 2) }
    this.geo.setIndex(ind)
    // additive: la scia schiarisce il cielo che c'è dietro, come la condensa vera; opaca per three, così si disegna
    // nell'ordine del cielo (renderOrder) e le montagne, disegnate dopo, la coprono
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, fog: false, side: THREE.DoubleSide })
    this.mesh = new THREE.Mesh(this.geo, mat)
    this.mesh.renderOrder = -999; this.mesh.frustumCulled = false; this.mesh.name = 'scie-aerei'
    scena.add(this.mesh)
    // qualche aereo già in volo, a punti diversi della rotta
    for (let i = 0; i < quanti; i++) this.nuovo(new THREE.Vector3(), this.r() * 0.9)
  }

  /** Un aereo nuovo: entra da lontano su una delle rotte, e passa a qualche decina di km dalla camera (o più vicino). */
  private nuovo(cam: THREE.Vector3, già = 0) {
    const r = this.r, rotta = ROTTE[Math.floor(r() * ROTTE.length)] + (r() - 0.5) * 14, a = (rotta * Math.PI) / 180
    const dx = Math.sin(a), dz = -Math.cos(a), scarto = (r() - 0.5) * 50000, lungo = 70000
    const aereo: Aereo = {
      x: cam.x - dx * lungo * (1 - 2 * già) - dz * scarto, z: cam.z - dz * lungo * (1 - 2 * già) + dx * scarto,
      y: QUOTA[0] + r() * (QUOTA[1] - QUOTA[0]), dx, dz, dura: -1, età: 0,
    }
    if (this.aerei.length >= this.quanti) this.aerei.shift()
    this.aerei.push(aereo)
  }

  /** `vede` 0–1 quanto si può vedere il cielo (il meteo); `umido` 0–1 l'umidità in quota (i cirri); `tinta` la luce. */
  aggiorna(dt: number, camera: THREE.Camera, vede: number, umido: number, tinta: THREE.Color) {
    this.mesh.visible = vede > 0.02
    if (!this.mesh.visible) return
    const cam = camera.position
    this.prossimo -= dt
    if (this.prossimo <= 0) { this.prossimo = 35 + this.r() * 90; if (this.aerei.length < this.quanti || this.r() < 0.7) this.nuovo(cam) }
    // quanto dura la scia, in secondi di volo: pochi se l'aria è secca, minuti se è umida
    const dura = 4 + 260 * umido * umido
    this.aerei.forEach((a, k) => {
      a.x += a.dx * VELOCITÀ * dt; a.z += a.dz * VELOCITÀ * dt; a.età += dt
      // l'umidità cambia piano: la scia che c'è non si accorcia di colpo
      a.dura = a.dura < 0 ? dura : a.dura + (dura - a.dura) * Math.min(1, dt * 0.05)
      const lunga = Math.min(a.età, a.dura)
      for (let i = 0; i < PUNTI; i++) {
        // i punti sono più fitti vicino all'aereo, dove la riga è sottile e cambia in fretta
        const u = (i / (PUNTI - 1)) ** 1.6, s = 0.8 + u * lunga, d = s * VELOCITÀ
        const wx = a.x - a.dx * d, wz = a.z - a.dz * d
        this.p.set(wx - cam.x, a.y - cam.y, wz - cam.z)
        const dist = this.p.length()
        this.v.copy(this.p).multiplyScalar(RAGGIO / dist)
        // la larghezza vera (20 m appena nata, fino a qualche centinaio quando si allarga) vista dalla camera
        const metri = 18 + s * 1.6 * (0.4 + umido), largo = metri * (RAGGIO / dist)
        this.t.set(a.dx, 0, a.dz); this.l.crossVectors(this.t, this.v).normalize().multiplyScalar(largo)
        const o = (k * PUNTI + i) * 6
        this.pos[o] = this.v.x + this.l.x; this.pos[o + 1] = this.v.y + this.l.y; this.pos[o + 2] = this.v.z + this.l.z
        this.pos[o + 3] = this.v.x - this.l.x; this.pos[o + 4] = this.v.y - this.l.y; this.pos[o + 5] = this.v.z - this.l.z
        // nasce a qualche centinaio di metri dai motori, poi sbiadisce allargandosi; lontanissima si perde nella foschia
        const nasce = THREE.MathUtils.smoothstep(s, 0.8, 2.2), muore = 1 - THREE.MathUtils.smoothstep(s, lunga * 0.55, lunga + 0.01)
        const basso = THREE.MathUtils.smoothstep((a.y - cam.y) / dist, 0.04, 0.2)
        // allargandosi si fa più rada: la stessa acqua su più cielo
        const f = 0.2 * vede * nasce * muore * basso * Math.sqrt(18 / metri)
        for (const j of [0, 3]) { this.col[o + j] = tinta.r * f; this.col[o + j + 1] = tinta.g * f; this.col[o + j + 2] = tinta.b * f }
      }
      // troppo lontano e già sparita: al suo posto ne arriverà un altro
      if (Math.hypot(a.x - cam.x, a.z - cam.z) > 90000) a.età = -1e9
    })
    this.aerei = this.aerei.filter((a) => a.età > -1)
    // i posti vuoti restano neri (additivi: non si vedono)
    for (let k = this.aerei.length; k < this.quanti; k++) this.col.fill(0, k * PUNTI * 6, (k + 1) * PUNTI * 6)
    this.mesh.position.copy(cam)
    const P = this.geo.attributes.position as THREE.BufferAttribute, C = this.geo.attributes.color as THREE.BufferAttribute
    P.needsUpdate = C.needsUpdate = true
  }
}
