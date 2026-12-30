// La nebbia di valle: uno strato con la cima morbida e un po' mossa, sopra la foschia di sempre. Vale per tutti i
// materiali di three.js che hanno la nebbia, senza toccarli uno per uno: si aggiunge ai pezzi di shader in comune.
// La densità è piena sotto la cima e sfuma sopra; lungo lo sguardo si somma esattamente (niente passi, niente rumore).

import * as THREE from 'three'

/** [cima in metri, spessore del bordo, densità per metro, tempo, rosso, verde, blu, quanto è mossa la cima] */
const B = new Float32Array(8)
/** un Float32Array three.js non lo clona: tutti i materiali leggono gli stessi numeri */
export const uBanco = { value: B }

/** Va incollato dove serve lo strato in uno shader scritto a mano (lago.ts): `col = banco(col, posizione nel mondo)`. */
export const GLSL_BANCO = /* glsl */`
uniform vec4 uBanco[2];
float bancoF(float y) { float t = (uBanco[0].x - y) / uBanco[0].y; return uBanco[0].y * (t > 30.0 ? t : log(1.0 + exp(t))); }
vec3 banco(vec3 c, vec3 p) {
  if (uBanco[0].z <= 0.0) return c;
  vec2 m = p.xz * 0.0042; float t = uBanco[0].w * 0.02;
  float onda = (sin(m.x * 1.7 + m.y + t) + sin(m.y * 2.3 - m.x * 0.8 - t * 1.4) * 0.7 + sin((m.x + m.y) * 5.1 + t * 2.0) * 0.35) * uBanco[1].w;
  float ya = cameraPosition.y - onda * 0.25, yb = p.y - onda, dy = yb - ya, L = distance(p, cameraPosition);
  float media = abs(dy) < 0.5 ? 1.0 / (1.0 + exp(clamp((ya - uBanco[0].x) / uBanco[0].y, -30.0, 30.0))) : (bancoF(ya) - bancoF(yb)) / dy;
  return mix(c, uBanco[1].rgb, 1.0 - exp(-uBanco[0].z * L * clamp(media, 0.0, 1.0)));
}`

const C = THREE.ShaderChunk
if (!C.fog_pars_fragment.includes('uBanco')) {
  C.fog_pars_vertex = C.fog_pars_vertex.replace('#ifdef USE_FOG', '#ifdef USE_FOG\n\tvarying vec3 vBancoP;')
  // la posizione nel mondo dalla vista (trasposta = inversa, è una rotazione): c'è per ogni materiale, istanze comprese
  C.fog_vertex = C.fog_vertex.replace('#ifdef USE_FOG', '#ifdef USE_FOG\n\tvBancoP = transpose(mat3(viewMatrix)) * mvPosition.xyz + cameraPosition;')
  C.fog_pars_fragment = C.fog_pars_fragment.replace('#ifdef USE_FOG', `#ifdef USE_FOG\n\tvarying vec3 vBancoP;\n${GLSL_BANCO}`)
  C.fog_fragment = C.fog_fragment.replace(/#endif\s*$/, '\tgl_FragColor.rgb = banco(gl_FragColor.rgb, vBancoP);\n#endif')
  for (const s of Object.values(THREE.ShaderLib) as { uniforms: Record<string, THREE.IUniform> }[]) if (s.uniforms.fogColor) s.uniforms.uBanco = uBanco
}

export function impostaBanco(cima: number, bordo: number, densità: number, colore: THREE.Color, mossa: number) {
  B[0] = cima; B[1] = Math.max(1, bordo); B[2] = densità; B[4] = colore.r; B[5] = colore.g; B[6] = colore.b; B[7] = mossa
}
export function muoviBanco(dt: number) { B[3] += dt }
