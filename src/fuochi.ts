// I fuochi d'artificio di chi vince una coppa: salgono dietro l'arrivo, sopra la strada appena fatta. Tutto nello shader:
// ogni scintilla sa da dove parte, quando e verso dove; il processore non fa niente. Dopo mezzo minuto se ne vanno da soli.

import * as THREE from 'three'
import type { UniformiEvento } from './evento'

export interface Scoppio { t: number; x: number; y: number; z: number }

/** `punti`: dove salire (terra), `da`: l'ora della scena in cui cominciano. Restituisce anche gli scoppi, per il suono. */
export function creaFuochi(punti: { x: number; y: number; z: number }[], u: UniformiEvento, colore: string, leggera: boolean, alti = 1) {
  const quanti = leggera ? 16 : 26, scintille = leggera ? 90 : 190, n = quanti * scintille
  const dove = new Float32Array(n * 4), verso = new Float32Array(n * 4), tinta = new Float32Array(n * 3), scoppi: Scoppio[] = []
  const tinte = ['#ffc23d', '#fff1d0', colore].map((c) => new THREE.Color(c)), v = new THREE.Vector3()
  for (let k = 0, t = 0.2; k < quanti; k++) {
    const p = punti[Math.floor(Math.random() * punti.length)], alto = (26 + Math.random() * 16) * alti, x = p.x + (Math.random() - 0.5) * 34, z = p.z + (Math.random() - 0.5) * 34, forza = 17 + Math.random() * 11
    scoppi.push({ t: t + 1.1, x, y: p.y + alto, z })
    const c = tinte[k % tinte.length], c2 = Math.random() < 0.3 ? tinte[(k + 1) % tinte.length] : c
    for (let i = 0; i < scintille; i++) {
      const j = k * scintille + i
      v.randomDirection().multiplyScalar(forza * (0.82 + Math.random() * 0.18))
      dove.set([x, p.y, z, alto], j * 4); verso.set([v.x, v.y, v.z, t], j * 4)
      const q = i % 2 ? c : c2; tinta.set([q.r, q.g, q.b], j * 3)
    }
    // a due a due, e un finale fitto
    t += k > quanti - 8 ? 0.28 : k % 2 ? 1.3 + Math.random() * 0.7 : 0.35
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
  g.setAttribute('aDove', new THREE.BufferAttribute(dove, 4)); g.setAttribute('aVerso', new THREE.BufferAttribute(verso, 4)); g.setAttribute('aTinta', new THREE.BufferAttribute(tinta, 3))
  const uDa = { value: 1e9 }
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTempo: u.uTempo, uNotte: u.uNotte, uDa, uAlto: { value: 720 } },
    vertexShader: `attribute vec4 aDove, aVerso; attribute vec3 aTinta; uniform float uTempo, uDa, uAlto; varying vec3 vC; varying float vA;
      void main(){
        float t = uTempo - uDa - aVerso.w, s = t - 1.1, r = fract(sin(dot(aVerso.xyz, vec3(12.9, 78.2, 37.7))) * 43758.5);
        vec3 p = aDove.xyz; float luce = 0.0, grande = ${leggera ? '1.9' : '1.25'};
        if (t > 0.0 && s < 0.0) { // la salita: una scia corta
          float k = clamp(t / 1.1 - r * 0.12, 0.0, 1.0); p.y += aDove.w * (1.0 - (1.0 - k) * (1.0 - k)); luce = r > 0.75 ? 0.6 * (1.0 - r * 0.6) : 0.0; grande = 0.7;
        } else if (s >= 0.0) { // lo scoppio: l'aria frena, il peso tira giù
          float f = (1.0 - exp(-1.9 * s)) / 1.9; p.y += aDove.w - 1.5 * s * s; p += aVerso.xyz * f * 1.9;
          float vita = 1.7 + r * 0.8; luce = pow(clamp(1.0 - s / vita, 0.0, 1.0), 1.3) * (s > 0.9 ? 0.55 + 0.45 * sin(uTempo * 38.0 + r * 60.0) : 1.0);
        }
        vA = luce; vC = mix(vec3(1.0), aTinta, clamp(s * 4.0, 0.0, 1.0));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = luce > 0.0 ? projectionMatrix * mv : vec4(2.0, 2.0, 2.0, 1.0);
        gl_PointSize = max(2.0, grande * uAlto * projectionMatrix[1][1] / max(1.0, -mv.z));
      }`,
    fragmentShader: `uniform float uNotte; varying vec3 vC; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
        gl_FragColor = vec4(mix(vC, vec3(1.0), smoothstep(0.35, 0.0, d) * 0.6) * (1.3 + uNotte * 1.2), vA * pow(1.0 - d, 1.6));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const pezzo = new THREE.Points(g, m)
  pezzo.frustumCulled = false; pezzo.renderOrder = 9; pezzo.name = 'fuochi'
  pezzo.onBeforeRender = (r) => { m.uniforms.uAlto.value = (r.getRenderTarget()?.height ?? r.domElement.height) * 0.5 }
  return { pezzo, scoppi, via: () => { uDa.value = u.uTempo.value }, togli: () => { pezzo.removeFromParent(); g.dispose(); m.dispose() } }
}
