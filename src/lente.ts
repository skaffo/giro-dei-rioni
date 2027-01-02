// Quello che succede davanti all'obiettivo. Sotto la pioggia, nelle riprese vicine (da dietro, a bordo, sulla ruota)
// le gocce si posano sulla lente, deformano quello che c'è dietro e scivolano via, tirate in lungo quando si va forte.
// D'estate, col caldo vero e il sole alto, l'aria sopra l'asfalto e i prati lontani tremola. Solo col composer
// (qualità media e alta): sui telefoni in qualità leggera non c'è. Il passaggio si spegne quando non serve.

import * as THREE from 'three'
import { BlendFunction, Effect, EffectAttribute } from 'postprocessing'

const FRAMMENTO = /* glsl */`
uniform float gocce; uniform float scia; uniform float caldo; uniform float tLente;
float lH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// uno strato di gocce: una per cella, a caso; (spostamento, quanto c'è)
vec3 lStrato(vec2 uv, float s, float t0) {
  vec2 p = vec2(uv.x * aspect, uv.y) * s;
  p.y += tLente * (0.03 + 1.6 * scia * scia) * (1.0 + 0.4 * t0);
  vec2 id = floor(p), f = fract(p) - 0.5;
  float h = lH(id + t0);
  if (h > gocce * 0.32) return vec3(0.0);
  vec2 c = (vec2(lH(id + 1.7 + t0), lH(id + 3.1 + t0)) - 0.5) * 0.5;
  float r = 0.1 + 0.16 * lH(id + 5.3 + t0);
  vec2 d = (f - c) * vec2(1.0, mix(1.0, 0.4, scia));
  float l = length(d), m = smoothstep(r, r * 0.7, l);
  float vita = fract(tLente * (0.1 + 0.25 * scia) + h * 13.0);
  m *= smoothstep(0.0, 0.06, vita) * (1.0 - smoothstep(0.7, 1.0, vita));
  return vec3(d / r * m, m);
}
vec3 lGocce(vec2 uv) { return lStrato(uv, 6.0, 0.0) + lStrato(uv, 11.0, 4.2) * 0.8 + lStrato(uv, 21.0, 9.1) * 0.6; }

void mainUv(inout vec2 uv) {
  if (gocce > 0.0) uv -= lGocce(uv).xy * 0.03;
  if (caldo > 0.0) {
    // il tremolio: lontano (da 60 m a un paio di km), sotto l'orizzonte, dove l'aria scaldata sale dal suolo
    float z = -getViewZ(readDepth(uv));
    float k = caldo * smoothstep(60.0, 240.0, z) * (1.0 - smoothstep(1500.0, 3500.0, z)) * (1.0 - smoothstep(0.42, 0.6, uv.y));
    uv.x += sin(uv.y * 420.0 + tLente * 11.0 + sin(uv.x * 46.0 + tLente * 2.3) * 2.5) * 0.0012 * k;
    uv.y += sin(uv.x * 310.0 + tLente * 7.0) * 0.0007 * k;
  }
}

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  vec3 c = inputColor.rgb;
  if (gocce > 0.0) {
    vec3 g = lGocce(uv);
    // dentro la goccia la luce si raccoglie: un po' più chiara e meno contrastata, col bordo scuro
    c = mix(c, c * 0.85 + 0.04, g.z * 0.15) * (1.0 - 0.1 * smoothstep(0.7, 1.0, length(g.xy)) * g.z) + g.z * max(0.0, g.y) * 0.04;
  }
  outputColor = vec4(c, inputColor.a);
}`

export class Lente extends Effect {
  constructor() {
    super('Lente', FRAMMENTO, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([['gocce', new THREE.Uniform(0)], ['scia', new THREE.Uniform(0)], ['caldo', new THREE.Uniform(0)], ['tLente', new THREE.Uniform(0)]]),
    })
  }
  /** Quante gocce (0 … 1), quanto sono tirate dalla velocità (0 … 1), quanto tremola l'aria (0 … 1). */
  regola(dt: number, gocce: number, scia: number, caldo: number) {
    const u = this.uniforms
    u.get('gocce')!.value = gocce; u.get('scia')!.value = scia; u.get('caldo')!.value = caldo
    u.get('tLente')!.value = (u.get('tLente')!.value + dt) % 1000
  }
}
