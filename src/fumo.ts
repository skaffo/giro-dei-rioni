// Il fumo dei camini d'inverno: sbuffi che salgono dai comignoli più vicini alla strada, si allargano e se ne vanno col
// vento. Un disegno solo per tutti: ogni sbuffo sa a che punto è dal tempo, il resto lo fa lo shader.

import * as THREE from 'three'
import type { UniformiEvento } from './evento'

const SBUFFI = 9

export function fumoCamini(camini: [number, number, number][], u: UniformiEvento, quanti: number) {
  const scelti = camini.slice(0, quanti)
  if (!scelti.length) return null
  const quadro = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry()
  g.index = quadro.index; g.setAttribute('position', quadro.attributes.position); g.setAttribute('uv', quadro.attributes.uv)
  const D = new Float32Array(scelti.length * SBUFFI * 4)
  scelti.forEach((c, i) => { for (let k = 0; k < SBUFFI; k++) D.set([c[0], c[1], c[2], ((i * 0.618) % 1) * 7 + k / SBUFFI], (i * SBUFFI + k) * 4) })
  g.setAttribute('da', new THREE.InstancedBufferAttribute(D, 4)); g.instanceCount = scelti.length * SBUFFI
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { ...u },
    vertexShader: `attribute vec4 da; uniform float uTempo; uniform vec2 uAria; varying vec2 vU; varying float vA; varying float vD; varying float vS;
      void main(){
        float seme = floor(da.w), f = fract(da.w + uTempo * (0.085 + 0.006 * seme)), giro = seme * 1.7 + floor(da.w + uTempo * (0.085 + 0.006 * seme)) * 2.4;
        vec3 p = da.xyz;
        p.y += 0.3 + 8.5 * f * (1.0 - 0.28 * f) / (0.75 + 0.25 * length(uAria)); // col vento forte resta basso
        // il vento lo piega sempre di più, con un'onda lenta
        p.xz += uAria * f * f * 6.5 + vec2(sin(uTempo * 0.5 + da.w * 3.0 + f * 5.0), cos(uTempo * 0.4 + da.w * 2.0 + f * 4.0)) * 0.45 * f;
        float largo = 0.55 + 3.6 * f, c = cos(giro), s = sin(giro);
        vec4 mv = modelViewMatrix * vec4(p, 1.0); mv.xy += mat2(c, s, -s, c) * position.xy * largo;
        vU = uv; vD = -mv.z; vS = seme; vA = smoothstep(0.0, 0.1, f) * pow(1.0 - f, 1.25) * smoothstep(3.0, 12.0, vD);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uNotte, uNebbia; varying vec2 vU; varying float vA; varying float vD; varying float vS;
      float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float r(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + 1.0), f.x), f.y); }
      void main(){
        vec2 q = vU * 2.0 - 1.0; float b = 1.0 - smoothstep(0.15, 1.0, length(q) + (r(vU * 4.0 + vS * 3.0) - 0.5) * 0.7);
        float a = b * vA * 0.8 * exp(-pow(vD * uNebbia, 2.0));
        if (a < 0.004) discard;
        gl_FragColor = vec4(mix(vec3(0.86, 0.87, 0.9), vec3(0.05, 0.06, 0.085), uNotte), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }))
  m.frustumCulled = false; m.renderOrder = 5; m.name = 'fumo-camini'
  return m
}
