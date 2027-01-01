// Le scie luminose vinte in officina (premi.ts): quando si va forte, i due fanali di dietro lasciano una riga di luce,
// come nelle foto a lunga esposizione delle strade di sera. Si vedono soprattutto col buio; di giorno sono appena un
// velo. Solo per l'auto del giocatore: due nastri di pochi punti, rifatti a ogni fotogramma e girati verso la camera.

import * as THREE from 'three'
import { AUTO } from './auto-dati'
import type { ModelloAuto } from './auto'
import { ARCOBALENO } from './premi'

const N = 22, LUNGA = 0.3 // punti per nastro e secondi di scia
const v = new THREE.Vector3(), t = new THREE.Vector3(), a = new THREE.Vector3(), c = new THREE.Color()

export class Scie {
  private mesh: THREE.Mesh
  private pos = new Float32Array(2 * N * 2 * 3)
  private col = new Float32Array(2 * N * 2 * 3)
  /** per ogni lato: i punti (x, y, z, età in secondi), il più nuovo per primo */
  private punti: number[][][] = [[], []]
  private velocità = 0
  private prima: THREE.Vector3 | null = null

  constructor(scena: THREE.Scene) {
    const g = new THREE.BufferGeometry(), ind: number[] = []
    for (let s = 0; s < 2; s++) for (let i = 0; i < N - 1; i++) { const o = (s * N + i) * 2; ind.push(o, o + 1, o + 2, o + 1, o + 3, o + 2) }
    g.setIndex(ind)
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage))
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: true }))
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 7
    scena.add(this.mesh)
  }

  /** `colore` il pezzo montato (o niente), `buio` da 0 a 1. Va chiamato a ogni fotogramma, anche fermi. */
  aggiorna(dt: number, m: ModelloAuto, colore: string | undefined, buio: number, camera: THREE.Camera) {
    if (!colore || !m.gruppo.visible) { this.svuota(); return }
    // la velocità dal movimento vero dell'auto: vale anche nel replay
    m.gruppo.getWorldPosition(v)
    if (this.prima && dt > 0) this.velocità += (v.distanceTo(this.prima) / dt - this.velocità) * Math.min(1, dt * 6)
    this.prima = (this.prima ?? new THREE.Vector3()).copy(v)
    if (this.velocità > 90) this.velocità = 0 // un salto (ripartenza, settore nuovo): niente riga attraverso mezza valle
    const forte = THREE.MathUtils.smoothstep(this.velocità, 8, 20), luce = forte * (0.22 + 0.78 * buio)
    const d = AUTO[m.forma].luci.dietro, z = -m.misure.L / 2 + 0.04
    for (let s = 0; s < 2; s++) {
      const p = this.punti[s]
      for (const q of p) q[3] += dt
      while (p.length && p[p.length - 1][3] > LUNGA) p.pop()
      if (luce > 0.01) {
        m.scocca.localToWorld(t.set((s ? 1 : -1) * d[0], d[1], z))
        const ultimo = p[0]
        if (!ultimo || Math.hypot(t.x - ultimo[0], t.z - ultimo[2]) > 0.35 || ultimo[3] > 0.03) p.unshift([t.x, t.y, t.z, 0])
        else { ultimo[0] = t.x; ultimo[1] = t.y; ultimo[2] = t.z }
        if (p.length > N) p.length = N
      } else if (!p.length) continue
    }
    if (!this.punti[0].length && !this.punti[1].length) { this.mesh.visible = false; return }
    c.set(colore === ARCOBALENO ? `hsl(${Math.round((performance.now() / 9) % 360)}, 100%, 58%)` : colore)
    const occhio = camera.getWorldPosition(a.clone())
    for (let s = 0; s < 2; s++) {
      const p = this.punti[s]
      for (let i = 0; i < N; i++) {
        const q = p[Math.min(i, p.length - 1)], o = ((s * N + i) * 2) * 3
        if (!q) { this.pos.fill(0, o, o + 6); this.col.fill(0, o, o + 6); continue }
        // la direzione del nastro e quella verso la camera: la larghezza sta di traverso a tutte e due
        const r = p[Math.min(i + 1, p.length - 1)], l = p[Math.min(Math.max(i - 1, 0), p.length - 1)]
        t.set(r[0] - l[0], r[1] - l[1], r[2] - l[2]); a.set(occhio.x - q[0], occhio.y - q[1], occhio.z - q[2])
        t.cross(a); const n = t.length() || 1, w = 0.034 * (1 - q[3] / LUNGA * 0.6)
        t.multiplyScalar(w / n)
        this.pos.set([q[0] - t.x, q[1] - t.y, q[2] - t.z, q[0] + t.x, q[1] + t.y, q[2] + t.z], o)
        // si spegne verso la coda, e con i punti che mancano
        const k = i < p.length ? luce * Math.max(0, 1 - q[3] / LUNGA) ** 2 * 1.3 : 0
        this.col.set([c.r * k, c.g * k, c.b * k, c.r * k, c.g * k, c.b * k], o)
      }
    }
    const g = this.mesh.geometry
    g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true
    this.mesh.visible = true
  }

  private svuota() { this.punti = [[], []]; this.mesh.visible = false; this.prima = null; this.velocità = 0 }
}
