// I parapendii del Monte Cornizzolo, uno dei decolli più frequentati della Lombardia (ci si sono corsi anche campionati
// italiani). Si decolla dalla cima, 1241 m, verso sud, sopra Suello e Civate, e si atterra nel prato grande di Suello.
// Volano nelle giornate buone: di giorno, senza pioggia, senza nuvole basse, con poco vento. Più gente nel fine
// settimana e d'estate. Ognuno gira stretto dove sale l'aria calda (la «termica»), guadagna quota, poi plana verso
// un'altra e scende; quando è troppo basso va ad atterrare e un altro decolla dalla cima.
// Le coordinate: la cima dal rilievo (Terrarium), l'atterraggio di Suello dall'elenco dei campi di Flyappi.

import * as THREE from 'three'
import type { Pista } from './pista'

const CIMA = { lat: 45.8435, lon: 9.3210, quota: 1241 }, ATTERRAGGIO = { lat: 45.8175, lon: 9.31853, quota: 260 }
/** le vele hanno i colori forti, per farsi vedere */
const VELE = ['#e63946', '#f4a261', '#2a9d8f', '#ffd166', '#3a86ff', '#ef476f', '#8338ec', '#06d6a0', '#ff7b00', '#fefefe']

interface Vela { x: number; y: number; z: number; rotta: number; stato: 'sale' | 'plana' | 'atterra'; tx: number; tz: number; giro: number; raggio: number; banca: number }

function casuale(seme: number) { return () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 } }

/** La vela: un arco di 11 m di apertura e 2,5 di corda, curvo verso il basso come una vela gonfia. */
function geometriaVela() {
  const g = new THREE.BufferGeometry(), P: number[] = [], I: number[] = [], N = 8
  for (let i = 0; i <= N; i++) {
    const a = (i / N - 0.5) * 2.1, x = Math.sin(a) * 5.6, y = Math.cos(a) * 2.2 - 2.2
    P.push(x, y, -1.25, x, y, 1.25)
    if (i) { const b = (i - 1) * 2; I.push(b, b + 2, b + 1, b + 1, b + 2, b + 3) }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals()
  return g
}

export class Parapendii {
  private vele: Vela[] = []
  private ali: THREE.InstancedMesh
  private piloti: THREE.InstancedMesh
  private cima: THREE.Vector3
  private prato: THREE.Vector3
  private r = casuale(Math.floor(Date.now() / 8.64e7) * 7 + 3)
  private o = new THREE.Object3D()
  private vento = new THREE.Vector2()

  /** Solo nelle tappe da cui il Cornizzolo si vede (entro 16 km); null altrimenti. */
  static vicino(p: Pista) {
    const [lat0, lon0] = p.dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
    const x = (CIMA.lon - lon0) * kx, z = -(CIMA.lat - lat0) * 110574
    let min = Infinity
    for (let i = 0; i < p.n; i += 20) min = Math.min(min, Math.hypot(p.X[i] - x, p.Z[i] - z))
    return min < 16000
  }

  /** Quanti volano oggi: nel fine settimana di più, d'inverno meno (la luce è poca e le termiche deboli). */
  static quanti() {
    const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', weekday: 'short', month: 'numeric' }).formatToParts(new Date())
    const giorno = f.find((x) => x.type === 'weekday')?.value ?? 'Mon', mese = Number(f.find((x) => x.type === 'month')?.value ?? 6)
    const festa = giorno === 'Sat' || giorno === 'Sun', inverno = mese <= 2 || mese >= 11
    return Math.round((festa ? 9 : 3) * (inverno ? 0.5 : mese >= 4 && mese <= 8 ? 1.2 : 0.85))
  }

  constructor(scena: THREE.Scene, p: Pista, n: number) {
    const [lat0, lon0] = p.dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
    const qui = (l: { lat: number; lon: number; quota: number }) => new THREE.Vector3((l.lon - lon0) * kx, l.quota, -(l.lat - lat0) * 110574)
    this.cima = qui(CIMA); this.prato = qui(ATTERRAGGIO)
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })
    this.ali = new THREE.InstancedMesh(geometriaVela(), mat, n)
    this.piloti = new THREE.InstancedMesh(new THREE.BoxGeometry(0.6, 1.1, 0.9), new THREE.MeshLambertMaterial({ color: '#2b2d33' }), n)
    const c = new THREE.Color()
    for (let i = 0; i < n; i++) {
      this.ali.setColorAt(i, c.set(VELE[Math.floor(this.r() * VELE.length)]))
      // già in volo, sparsi sopra il versante sud, a quote diverse
      const v = this.nuovaVela(); v.x += (this.r() - 0.3) * 1800; v.z += 600 + this.r() * 1800; v.y = 950 + this.r() * 700
      v.stato = this.r() < 0.6 ? 'sale' : 'plana'; this.termica(v)
      this.vele.push(v)
    }
    for (const m of [this.ali, this.piloti]) { m.frustumCulled = false; m.name = 'parapendii'; scena.add(m) }
  }

  private nuovaVela(): Vela {
    return { x: this.cima.x + (this.r() - 0.5) * 60, y: this.cima.y + 25, z: this.cima.z + 40, rotta: Math.PI, stato: 'plana', tx: 0, tz: 0, giro: this.r() < 0.5 ? 1 : -1, raggio: 55 + this.r() * 50, banca: 0 }
  }

  /** La prossima termica: sopra il versante sud e la piana fra Suello e Civate, spinta dal vento. */
  private termica(v: Vela) {
    v.tx = this.cima.x + (this.r() - 0.45) * 2600 + this.vento.x * 30
    v.tz = this.cima.z + 300 + this.r() * 2200 + this.vento.y * 30
  }

  /** `volano` 0/1 se oggi si vola (meteo), `vento` la deriva del vento in m/s (x, z). */
  aggiorna(dt: number, volano: boolean, vento: THREE.Vector2) {
    this.ali.visible = this.piloti.visible = volano
    if (!volano || dt <= 0) return
    this.vento.copy(vento)
    const o = this.o
    this.vele.forEach((v, i) => {
      let voluta = v.rotta, sale = -1.2, va = 10
      const dx = v.tx - v.x, dz = v.tz - v.z, d = Math.hypot(dx, dz)
      if (v.stato === 'sale') {
        // in termica: gira attorno al centro, sale di 1–2,5 m/s; arrivato in alto (o finita la termica) riparte
        const a = Math.atan2(v.x - v.tx, v.z - v.tz) + v.giro * Math.PI / 2
        voluta = a + v.giro * (d - v.raggio) / v.raggio * 0.6
        sale = 1.6 + 0.9 * Math.sin(i * 7.3 + v.y * 0.004); va = 8.5
        if (v.y > 1750 + (i % 3) * 120 || this.r() < dt * 0.004) { v.stato = 'plana'; this.termica(v) }
      } else if (v.stato === 'plana') {
        voluta = Math.atan2(dx, dz)
        if (d < 80) v.stato = 'sale'
        if (v.y < 650) { v.stato = 'atterra'; v.tx = this.prato.x + (this.r() - 0.5) * 80; v.tz = this.prato.z + (this.r() - 0.5) * 60 }
      } else {
        voluta = Math.atan2(dx, dz); sale = -1.4
        if (v.y < this.prato.y + 3 || d < 20 && v.y < this.prato.y + 40) Object.assign(v, this.nuovaVela()) // a terra: un altro decolla
      }
      let giro = voluta - v.rotta
      giro = Math.atan2(Math.sin(giro), Math.cos(giro))
      const vr = THREE.MathUtils.clamp(giro * 0.9, -0.35, 0.35)
      v.rotta += vr * dt
      v.banca += (vr * 1.4 - v.banca) * Math.min(1, dt * 2)
      v.x += (Math.sin(v.rotta) * va + this.vento.x) * dt; v.z += (Math.cos(v.rotta) * va + this.vento.y) * dt; v.y += sale * dt
      // la vela 7 m sopra il pilota, inclinata in virata
      o.position.set(v.x, v.y + 7, v.z); o.rotation.set(0, v.rotta, -v.banca, 'YXZ'); o.updateMatrix(); this.ali.setMatrixAt(i, o.matrix)
      o.position.set(v.x, v.y, v.z); o.rotation.set(0, v.rotta, -v.banca * 0.5, 'YXZ'); o.updateMatrix(); this.piloti.setMatrixAt(i, o.matrix)
    })
    this.ali.instanceMatrix.needsUpdate = this.piloti.instanceMatrix.needsUpdate = true
  }
}
