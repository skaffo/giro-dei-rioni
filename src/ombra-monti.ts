// L'ombra dei monti veri. Quando il sole è basso, i monti intorno coprono il sole prima del tramonto vero (a Lecco,
// d'inverno, il sole sparisce dietro il Barro e il Cornizzolo a metà pomeriggio): il lago e la città vanno in ombra,
// mentre le Grigne e il Resegone restano accesi. Per ogni punto di una griglia di 64 × 64 su 18 km intorno alla tappa
// si cerca, guardando verso il sole lungo il rilievo vero, la quota sotto la quale il sole non arriva: sopra c'è sole,
// sotto ombra. Gli shader (meteo.ts) la leggono da una trama; le cose senza questo shader (le auto, la gente) prendono
// il sole del punto dove sta la telecamera.
//
// Il conto si fa a pezzi, qualche riga per fotogramma, e si rifà quando il sole si è spostato di mezzo grado.

import * as THREE from 'three'

const N = 64, LATO = 18000, MAX = 16000

export class OmbraMonti {
  readonly trama: THREE.DataTexture
  /** x0, z0 dell'angolo, 1 / lato, 1 se c'è un'ombra calcolata */
  readonly dove = new THREE.Vector4(0, 0, 1 / LATO, 0)
  private dati = new Uint16Array(N * N)
  private quote = new Float32Array(N * N)
  private nuove = new Float32Array(N * N)
  private riga = N
  private dir = new THREE.Vector3()
  private fatto = new THREE.Vector3(0, -1, 0)

  constructor(cx: number, cz: number, private alt: (x: number, z: number) => number, private vicino: (x: number, z: number) => number) {
    this.dove.set(cx - LATO / 2, cz - LATO / 2, 1 / LATO, 0)
    this.trama = new THREE.DataTexture(this.dati, N, N, THREE.RedFormat, THREE.HalfFloatType)
    this.trama.magFilter = this.trama.minFilter = THREE.LinearFilter
    this.trama.wrapS = this.trama.wrapT = THREE.ClampToEdgeWrapping
    this.trama.needsUpdate = true
  }

  /** La quota sotto la quale in (x, z) il sole non arriva. */
  private quotaOmbra(x: number, z: number, ux: number, uz: number, tan: number) {
    let h = -1e4
    for (let r = 60; r < MAX; r *= 1.1) {
      const px = x + ux * r, pz = z + uz * r
      const y = r < 2500 ? Math.max(this.alt(px, pz), this.vicino(px, pz)) : this.alt(px, pz)
      const q = y - r * tan
      if (q > h) h = q
    }
    return h
  }

  /** Ogni fotogramma: qualche riga del conto, se il sole si è spostato. `dir` verso il sole. */
  aggiorna(dir: THREE.Vector3) {
    if (dir.y <= -0.02) { this.dove.w = 0; return }
    if (this.riga >= N) {
      if (this.fatto.y > -1 && this.fatto.angleTo(dir) < 0.009) return
      this.dir.copy(dir); this.riga = 0
    }
    const h = Math.hypot(this.dir.x, this.dir.z)
    if (h < 0.05) { this.riga = N; this.fatto.copy(this.dir); this.dove.w = 0; return } // il sole a picco non fa ombre di monti
    const ux = this.dir.x / h, uz = this.dir.z / h, tan = Math.max(this.dir.y, 0) / h, passo = LATO / (N - 1)
    for (let k = 0; k < 2 && this.riga < N; k++, this.riga++) {
      const j = this.riga
      for (let i = 0; i < N; i++) this.nuove[j * N + i] = this.quotaOmbra(this.dove.x + i * passo, this.dove.y + j * passo, ux, uz, tan)
    }
    if (this.riga >= N) {
      this.quote.set(this.nuove); this.fatto.copy(this.dir)
      for (let i = 0; i < N * N; i++) this.dati[i] = THREE.DataUtils.toHalfFloat(Math.max(-9000, Math.min(9000, this.quote[i])))
      this.trama.needsUpdate = true; this.dove.w = 1
    }
  }

  /** 0 … 1: quanto sole arriva in (x, y, z), come negli shader. */
  luce(x: number, y: number, z: number) {
    if (this.dove.w < 0.5) return 1
    const u = THREE.MathUtils.clamp((x - this.dove.x) / LATO * (N - 1), 0, N - 1.001), v = THREE.MathUtils.clamp((z - this.dove.y) / LATO * (N - 1), 0, N - 1.001)
    const i = u | 0, j = v | 0, a = u - i, b = v - j, q = this.quote, k = j * N + i
    const h = (q[k] * (1 - a) + q[k + 1] * a) * (1 - b) + (q[k + N] * (1 - a) + q[k + N + 1] * a) * b
    return THREE.MathUtils.smoothstep(y, h - 15, h + 40)
  }
}

/** Nello shader: quanto sole arriva in p (0 … 1). */
export const GLSL_VALLE = /* glsl */`uniform sampler2D tOmbraM; uniform vec4 uOmbraM; uniform float uValleK;
float mValle(vec3 p) {
  if (uOmbraM.w < 0.5) return 1.0;
  vec2 t = (p.xz - uOmbraM.xy) * uOmbraM.z * ${((N - 1) / N).toFixed(5)} + ${(0.5 / N).toFixed(5)};
  float h = texture2D(tOmbraM, t).r;
  return smoothstep(h - 15.0, h + 40.0, p.y);
}`
