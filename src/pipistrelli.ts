// I pipistrelli attorno ai lampioni, come nelle sere vere d'estate in città: sono pipistrelli albolimbati (i più comuni a
// Lecco), piccoli (20-25 cm d'apertura, il corpo bruno scuro), che cacciano gli insetti attirati dalla luce con un volo
// rapido a zig zag, qualche metro sopra la strada. Escono quando il sole è già sotto l’orizzonte e restano fuori la notte; da novembre a marzo sono in
// letargo, con la pioggia o la neve non volano. Una figura sola, le ali che battono nello shader.

import * as THREE from 'three'
import type { UniformiEvento } from './evento'
import { istanteCielo } from './luna'
import { stagioneDi, type Stagione } from './stagioni'

interface Pipistrello { cx: number; cy: number; cz: number; r: number; f: number[]; fase: number }

/** Il pipistrello visto dall'alto, muso verso +z: corpo, orecchie e le ali di membrana tese fra le dita (bordo dietro
 *  a festoni). L'attributo `ala` = distanza dal corpo col segno, 0 per il corpo. */
function figura() {
  const P: number[] = [], A: number[] = []
  const tri = (a: number[], b: number[], c: number[]) => { for (const v of [a, b, c]) { P.push(v[0], v[1], v[2]); A.push(v[0]) } }
  // il corpo (lungo 6 cm, peloso e tozzo) e la testa con le orecchie: piccoli ovali che non si piegano (ala = 0)
  const ovale = (z: number, r: [number, number, number]) => {
    const g = new THREE.SphereGeometry(1, 7, 5).toNonIndexed(); g.rotateX(Math.PI / 2); g.scale(...r); g.translate(0, 0, z)
    const q = g.attributes.position; for (let i = 0; i < q.count; i++) { P.push(q.getX(i), q.getY(i), q.getZ(i)); A.push(0) }
  }
  ovale(-0.002, [0.013, 0.011, 0.032]); ovale(0.036, [0.01, 0.009, 0.012])
  for (const l of [-1, 1]) { P.push(l * 0.003, 0.004, 0.04, l * 0.011, 0.004, 0.036, l * 0.009, 0.006, 0.058); A.push(0, 0, 0) }
  // le ali: dal corpo alle dita, punti (distanza, z) del bordo davanti e dei festoni dietro
  const davanti = [[0.012, 0.02], [0.04, 0.03], [0.07, 0.028], [0.1, 0.012], [0.118, -0.01]]
  const dietro = [[0.012, -0.03], [0.035, -0.02], [0.055, -0.032], [0.08, -0.018], [0.098, -0.03], [0.118, -0.01]]
  for (const l of [-1, 1]) for (let i = 1; i < davanti.length; i++) {
    const a = davanti[i - 1], b = davanti[i], c = dietro[i - 1], d = dietro[i]
    const q = (p: number[]) => [p[0] * l, 0, p[1]]
    tri(q(a), q(b), q(c)); tri(q(b), q(d), q(c))
  }
  // la coda con la membrana fra le zampe, piccola
  P.push(-0.012, 0, -0.03, 0.012, 0, -0.03, 0, 0, -0.06); A.push(0, 0, 0)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('ala', new THREE.Float32BufferAttribute(A, 1))
  g.computeVertexNormals()
  return g
}

/** Chi esce stasera: col calendario vero da aprile a ottobre; se la stagione l'ha scelta chi gioca, quella. */
export function pipistrelliFuori(stagione: Stagione, caso = Math.random) {
  const d = new Date(istanteCielo()), mese = d.getMonth() + 1
  if (stagioneDi(d) === stagione) return mese >= 4 && mese <= 10 && (mese !== 10 || caso() < 0.6)
  return stagione === 'estate' || stagione === 'primavera' || (stagione === 'autunno' && caso() < 0.5)
}

export class Pipistrelli {
  private tutti: Pipistrello[] = []
  private mesh: THREE.InstancedMesh | null = null
  private t = Math.random() * 100
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ'); private p = new THREE.Vector3(); private s = new THREE.Vector3(); private prima = new THREE.Vector3()

  constructor(scena: THREE.Scene, lampioni: THREE.Vector3[], private u: UniformiEvento, quanti: number) {
    if (!lampioni.length || quanti <= 0) return
    const caso = Math.random, scelti: THREE.Vector3[] = []
    // lampioni sparsi lungo la strada, non due vicini
    for (const l of [...lampioni].sort(() => caso() - 0.5)) {
      if (scelti.length >= quanti) break
      if (scelti.some((s) => s.distanceToSquared(l) < 70 * 70)) continue
      scelti.push(l)
    }
    for (const l of scelti) for (let n = 0, k = 1 + Math.floor(caso() * 3); n < k; n++) {
      this.tutti.push({ cx: l.x, cy: l.y + 4.3 + caso() * 1.4, cz: l.z, r: 2.5 + caso() * 4, fase: caso() * 100,
        // frequenze diverse per ognuno: il giro non si ripete mai uguale
        f: [0.55 + caso() * 0.3, 0.8 + caso() * 0.4, 1.7 + caso() * 0.8, 2.3 + caso() * 1.1, 0.9 + caso() * 0.6] })
    }
    const g = figura(), n = this.tutti.length
    g.setAttribute('aBatte', new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage))
    // bruni scuri; sotto il lampione la pancia prende un po' della sua luce calda
    const mat = new THREE.MeshLambertMaterial({ color: '#2b211c', side: THREE.DoubleSide })
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uNotteP = u.uNotte
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float ala; attribute float aBatte;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        if (ala != 0.0) { float l = abs(ala), su = 0.25 + 0.95 * sin(aBatte - l * 9.0); transformed.x = sign(ala) * l * cos(su); transformed.y += l * sin(su); }`)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNotteP;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(0.42, 0.3, 0.18) * 0.22 * uNotteP;')
    }
    this.mesh = new THREE.InstancedMesh(g, mat, n)
    this.mesh.name = 'pipistrelli'; this.mesh.frustumCulled = false
    scena.add(this.mesh)
    this.aggiorna(0, new THREE.Vector3(1e6, 0, 0))
  }

  /** Ogni fotogramma: fuori da quando il sole è tramontato e col tempo asciutto, solo i vicini (così piccoli, da lontano non si vedono). */
  aggiorna(dt: number, occhio: THREE.Vector3) {
    const me = this.mesh; if (!me) return
    const t = (this.t += dt), u = this.u, fuori = u.uNotte.value > 0.65 && u.uBagnato.value < 0.5 && u.uNeve.value < 0.2
    const batte = me.geometry.attributes.aBatte as THREE.InstancedBufferAttribute
    let visti = 0
    for (let i = 0; i < this.tutti.length; i++) {
      const b = this.tutti[i], f = b.f, k = t + b.fase
      if (!fuori || (b.cx - occhio.x) ** 2 + (b.cz - occhio.z) ** 2 > 140 * 140) { me.setMatrixAt(i, this.m.makeScale(0, 0, 0)); continue }
      visti++
      // il giro attorno alla luce più due sinusoidi veloci: le virate secche di quando inseguono una falena
      const pos = (k: number, v: THREE.Vector3) => v.set(
        b.cx + b.r * (Math.sin(k * f[0]) + 0.45 * Math.sin(k * f[2] + 1.3) + 0.18 * Math.sin(k * f[3] * 2.1)),
        b.cy + 1.1 * Math.sin(k * f[1] + 0.7) + 0.4 * Math.sin(k * f[3]),
        b.cz + b.r * (Math.cos(k * f[4]) + 0.45 * Math.cos(k * f[2] * 1.2 + 0.4) + 0.18 * Math.cos(k * f[3] * 1.9)))
      pos(k, this.p); pos(k - 0.03, this.prima)
      const dx = this.p.x - this.prima.x, dy = this.p.y - this.prima.y, dz = this.p.z - this.prima.z, v = Math.hypot(dx, dz) || 1e-4
      this.e.set(-Math.atan2(dy, v), Math.atan2(dx, dz), Math.sin(k * f[2]) * 0.5)
      this.q.setFromEuler(this.e)
      me.setMatrixAt(i, this.m.compose(this.p, this.q, this.s.setScalar(1)))
      // battono le ali una decina di volte al secondo
      batte.setX(i, k * 68)
    }
    if (visti || dt === 0) { me.instanceMatrix.needsUpdate = true; batte.needsUpdate = true }
    me.visible = visti > 0
  }
}
