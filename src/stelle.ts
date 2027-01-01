// Le stelle vere sopra Lecco (public/cielo/stelle.bin, da scripts/stelle.mjs: lo Yale Bright Star Catalogue fino alla
// magnitudine 6). Ognuna dove sta davvero in questo momento (luna.ts: l'ora siderale e la latitudine), luminosa quanto
// è, del suo colore (le calde arancio, le calde bianco-azzurre). Quante se ne vedono dipende dal cielo: in città la luce
// dei lampioni lascia solo le più luminose, in montagna molte di più; la luna piena ne spegne parecchie; vicino
// all'orizzonte l'aria le attenua e le fa tremolare di più. Le coprono i monti e le nuvole.

import * as THREE from 'three'
import { cieloDi } from './luna'

const RAGGIO = 30000

export class Stelle {
  readonly punti: THREE.Points
  private u = { uForza: { value: 0 }, uLimite: { value: 4.5 }, uTempo: { value: 0 }, uPixel: { value: 1 } }
  private m = new THREE.Matrix4()
  private t = 0

  constructor(sc: THREE.Scene, pixel: number) {
    this.u.uPixel.value = pixel
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3))
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: /* glsl */`
        attribute vec2 aStella; // magnitudine, temperatura
        uniform float uForza, uLimite, uTempo, uPixel; varying vec3 vC;
        vec3 colore(float k) { // dal corpo nero, un po' smorzato come lo vede l'occhio di notte
          float t = k / 100.0;
          float r = t <= 66.0 ? 1.0 : clamp(1.293 * pow(t - 60.0, -0.1332), 0.0, 1.0);
          float g = t <= 66.0 ? clamp(0.39 * log(t) - 0.632, 0.0, 1.0) : clamp(1.13 * pow(t - 60.0, -0.0755), 0.0, 1.0);
          float b = t >= 66.0 ? 1.0 : t <= 19.0 ? 0.0 : clamp(0.543 * log(t - 10.0) - 1.196, 0.0, 1.0);
          vec3 c = vec3(r, g, b); return mix(vec3(dot(c, vec3(0.33))), c, 0.55) / max(max(c.r, c.g), c.b);
        }
        void main() {
          vec3 d = normalize(mat3(modelMatrix) * position);
          // l'aria vicino all'orizzonte: la massa d'aria attraversata, un quarto di magnitudine per ogni spessore
          float massa = 1.0 / max(d.y + 0.025, 0.02), m = aStella.x + 0.25 * (massa - 1.0);
          // quanta luce arriva, rispetto a una stella al limite di quel cielo; più luce = punto un po' più largo
          float flusso = pow(10.0, -0.4 * (m - uLimite));
          float tremola = 1.0 + (0.12 + 0.35 * smoothstep(0.5, 0.05, d.y)) * sin(uTempo * (9.0 + fract(aStella.y * 0.37) * 14.0) + aStella.y);
          float vista = smoothstep(0.7, 1.3, flusso) * step(-0.02, d.y);
          vC = colore(aStella.y) * min(flusso, 40.0) * 0.07 * vista * tremola * uForza;
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * p;
          gl_PointSize = uPixel * clamp(1.6 + 0.55 * log(max(flusso, 1.0)), 1.6, 4.5);
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vC;
        void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * pow(max(0.0, 1.0 - r * r), 1.5), 1.0); }`,
    })
    this.punti = new THREE.Points(g, mat)
    this.punti.frustumCulled = false; this.punti.visible = false; this.punti.renderOrder = -900; this.punti.matrixAutoUpdate = false
    this.punti.name = 'stelle'
    sc.add(this.punti)
    fetch('./cielo/stelle.bin').then((r) => r.ok ? r.arrayBuffer() : null).then((b) => {
      if (!b) return
      const q = new Uint16Array(b), n = q.length / 4, P = new Float32Array(n * 3), S = new Float32Array(n * 2)
      for (let i = 0; i < n; i++) {
        const a = q[i * 4] / 65535 * Math.PI * 2, δ = (q[i * 4 + 1] / 65535 - 0.5) * Math.PI
        P.set([Math.cos(δ) * Math.cos(a) * RAGGIO, Math.cos(δ) * Math.sin(a) * RAGGIO, Math.sin(δ) * RAGGIO], i * 3)
        S.set([q[i * 4 + 2] / 1000 - 2, q[i * 4 + 3]], i * 2)
      }
      const g2 = new THREE.BufferGeometry()
      g2.setAttribute('position', new THREE.BufferAttribute(P, 3)); g2.setAttribute('aStella', new THREE.BufferAttribute(S, 2))
      this.punti.geometry.dispose(); this.punti.geometry = g2
    }).catch(() => {})
  }

  /** `forza` 0 … 1 (notte serena); `limite`: la magnitudine più debole che quel cielo lascia vedere. */
  aggiorna(dt: number, camera: THREE.Camera, forza: number, limite: number) {
    this.punti.visible = forza > 0.01
    if (!this.punti.visible) return
    this.u.uTempo.value += dt; this.u.uForza.value = forza; this.u.uLimite.value = limite
    if ((this.t -= dt) <= 0) { cieloDi(undefined, this.m); this.t = 20 }
    this.punti.matrix.copy(this.m).setPosition(camera.position); this.punti.matrixWorld.copy(this.punti.matrix)
  }
}
