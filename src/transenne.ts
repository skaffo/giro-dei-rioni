// Le transenne che si piegano: dove un'auto le spinge vanno indietro con lei, poi tremano e restano storte.
// La fisica (fisica.ts) dice quali spigoli toccano e di quanto; qui si tengono le ultime pieghe e uno shader sposta teli,
// LED e tutto quello che ci sta attaccato. Nessuna geometria da rifare: solo sedici vettori al fotogramma.

import * as THREE from 'three'
import type { Contatto } from './fisica'

const QUANTE = 16, RAGGIO = 2.6
interface Piega { x: number; z: number; nx: number; nz: number; ora: number; v: number; resta: number; spinta: number }

/** (x, z) della piega e di quanto sposta in fuori, nel mondo */
export const uniformiPieghe = () => ({ uPieghe: { value: Array.from({ length: QUANTE }, () => new THREE.Vector4(0, 0, 0, 0)) } })

/** GLSL: lo spostamento di un punto della transenna; `su` = 0 ai piedi, 1 in cima (in alto si piega di più). */
export const glslPieghe = `uniform vec4 uPieghe[${QUANTE}];
vec3 piega(vec3 p, float su) {
  vec2 d = vec2(0.0); float m = 0.0;
  for (int i = 0; i < ${QUANTE}; i++) {
    vec4 q = uPieghe[i]; float a = length(q.zw);
    if (a < 0.002) continue;
    float t = 1.0 - min(1.0, distance(p.xz, q.xy) / ${RAGGIO.toFixed(1)}), k = a * t * t * (3.0 - 2.0 * t);
    if (k > m) { m = k; d = q.zw / a * k; }
  }
  return p + vec3(d.x, -0.35 * m * su, d.y) * vec3(mix(0.62, 1.12, su), 1.0, mix(0.62, 1.12, su));
}`

export class Pieghe {
  readonly u = uniformiPieghe()
  private tutte: Piega[] = Array.from({ length: QUANTE }, () => ({ x: 0, z: 0, nx: 0, nz: 0, ora: 0, v: 0, resta: 0, spinta: 0 }))
  private prossima = 0

  /** Uno spigolo che spinge (a ogni passo di fisica in cui tocca). */
  premi(c: Contatto) {
    if (c.dentro < 0.03) return
    let p = this.tutte.find((q) => q.resta > 0 && Math.hypot(q.x - c.x, q.z - c.z) < 1.3)
    if (!p) {
      p = this.tutte[this.prossima++ % QUANTE]
      Object.assign(p, { x: c.x, z: c.z, nx: c.nx, nz: c.nz, ora: 0, v: 0, resta: 0.001, spinta: 0 })
    }
    p.spinta = Math.max(p.spinta, Math.min(0.62, c.dentro + 0.02))
    p.resta = Math.max(p.resta, p.spinta * 0.6)
  }

  aggiorna(dt: number) {
    const passo = Math.min(dt, 0.05)
    this.tutte.forEach((p, i) => {
      if (p.spinta > p.ora) { p.v = 0; p.ora = p.spinta } // l'auto la porta con sé
      else if (p.resta > 0) {
        // libera: torna verso la posizione storta tremando
        for (let k = 0; k < 2; k++) { p.v += (-420 * (p.ora - p.resta) - 7 * p.v) * passo * 0.5; p.ora += p.v * passo * 0.5 }
        p.ora = Math.max(-0.05, p.ora)
      }
      p.spinta = 0
      this.u.uPieghe.value[i].set(p.x, p.z, p.nx * p.ora, p.nz * p.ora)
    })
  }

  /** Corsa nuova: transenne dritte. */
  raddrizza() { for (const p of this.tutte) p.ora = p.v = p.resta = p.spinta = 0; for (const q of this.u.uPieghe.value) q.set(0, 0, 0, 0) }
}

/** Il materiale dei teli: `uv.y` dice se il vertice è ai piedi o in cima. */
export function pieghevole(m: THREE.MeshStandardMaterial, u: ReturnType<typeof uniformiPieghe>) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u)
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${glslPieghe}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = piega(transformed, uv.y);')
  }
  m.customProgramCacheKey = () => 'transenne'
  return m
}
