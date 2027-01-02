// Le lucciole delle sere di giugno. In Lombardia è la lucciola italiana (Luciola italica): da fine maggio a metà luglio,
// nelle notti asciutte e tiepide, i maschi volano bassi (mezzo metro, due metri) sui prati, lungo le siepi e ai margini
// dei boschi e si accendono a lampi brevi, verde giallo, quasi uno al secondo. In città solo dove c'è verde (la foto del
// satellite), fuori dai paesi di più. Un punto di luce per lucciola, nello shader; la pioggia e la neve le tengono a terra.

import * as THREE from 'three'
import type { UniformiEvento } from './evento'
import { istanteCielo } from './luna'
import type { Pista } from './pista'

/** Sono fuori quest'anno in questi giorni? Da fine maggio a metà luglio (col tempo vero della tappa). */
export function luccioleFuori(quando = istanteCielo()) {
  const d = new Date(quando), mese = d.getMonth() + 1, g = d.getDate()
  return (mese === 5 && g >= 20) || mese === 6 || (mese === 7 && g <= 15)
}

function casuale(seme: number) { return () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 } }

export class Lucciole {
  readonly punti: THREE.Points
  private u = { uTempo: { value: 0 }, uForza: { value: 0 }, uPixel: { value: 1 } }
  private t = 0

  /** `verde(x, z)`: se lì c'è verde; `paese[i]` per il punto i della pista. */
  constructor(scena: THREE.Scene, pista: Pista, verde: (x: number, z: number) => boolean, paese: Uint8Array, private ev: UniformiEvento, quante: number, pixel: number) {
    const caso = casuale(7919), P: number[] = [], F: number[] = []
    for (let tentativi = 0; P.length / 3 < quante && tentativi < quante * 30; tentativi++) {
      const a = pista.a(caso() * pista.lunghezza), i = a.i
      // in paese una su cinque ce la fa (giardini e parchi); fuori di più
      if (paese[i] && caso() > 0.2) continue
      const lato = caso() < 0.5 ? -1 : 1, d = a.w / 2 + 3 + caso() * 26
      const x = a.x - a.tz * d * lato + (caso() - 0.5) * 6, z = a.z + a.tx * d * lato + (caso() - 0.5) * 6
      if (!verde(x, z)) continue
      // a gruppetti: accanto a una ce ne sono altre
      for (let k = 0; k < 3 && P.length / 3 < quante; k++) {
        const gx = x + (caso() - 0.5) * 7, gz = z + (caso() - 0.5) * 7
        P.push(gx, pista.quotaTerreno(gx, gz) + 0.4 + caso() * 1.8, gz)
        F.push(caso() * 100, 0.75 + caso() * 0.5)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
    g.setAttribute('aFase', new THREE.Float32BufferAttribute(F, 2))
    this.u.uPixel.value = pixel
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      vertexShader: /* glsl */`
        attribute vec2 aFase; uniform float uTempo, uForza, uPixel; varying float vL;
        void main() {
          float t = uTempo + aFase.x;
          // volano piano, a zig zag, e salgono e scendono di poco
          vec3 p = position + vec3(sin(t * 0.31) * 1.6 + sin(t * 1.3) * 0.25, sin(t * 0.47) * 0.35, cos(t * 0.27) * 1.6 + cos(t * 1.1) * 0.25);
          // il lampo: breve (un decimo di secondo), poco meno di uno al secondo, e ogni tanto una pausa
          float ciclo = fract(t * aFase.y), pausa = step(0.35, fract(t * 0.13 + aFase.x * 0.07));
          vL = uForza * pausa * (smoothstep(0.0, 0.03, ciclo) * (1.0 - smoothstep(0.08, 0.2, ciclo)));
          vec4 v = viewMatrix * modelMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * v;
          gl_PointSize = vL > 0.002 ? clamp(1100.0 / -v.z, 3.0, 12.0) * uPixel : 0.0;
        }`,
      fragmentShader: /* glsl */`
        varying float vL;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0, alone = exp(-r * r * 4.0);
          gl_FragColor = vec4(vec3(0.75, 1.0, 0.32) * alone * vL * 3.2, 1.0);
        }`,
    })
    this.punti = new THREE.Points(g, mat)
    this.punti.frustumCulled = false; this.punti.name = 'lucciole'; this.punti.visible = false
    scena.add(this.punti)
  }

  aggiorna(dt: number) {
    const ev = this.ev, fuori = ev.uNotte.value > 0.7 && ev.uBagnato.value < 0.3 && ev.uNeve.value < 0.1
    const f = this.u.uForza
    f.value += ((fuori ? 1 : 0) - f.value) * Math.min(1, dt * 0.8)
    this.punti.visible = f.value > 0.01
    if (this.punti.visible) this.u.uTempo.value = (this.t += dt) % 10000
  }
}
