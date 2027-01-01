// L'arcobaleno: dopo un acquazzone, col sole che torna fuori basso, dal lato opposto al sole. L'arco primario a 42° dal
// punto antisolare (rosso fuori, viola dentro), il secondario più debole a 51° coi colori rovesciati e, dentro il primo,
// il cielo un filo più chiaro. Una sfera attorno alla telecamera: i monti più vicini lo coprono, quelli lontani no, come
// nella realtà (la pioggia che lo fa sta a qualche chilometro). Lo accende meteo.ts.

import * as THREE from 'three'

const RAGGIO = 2600

export class Arcobaleno {
  private mesh: THREE.Mesh
  private u = { uAnti: { value: new THREE.Vector3(0, 0, 1) }, uForza: { value: 0 } }
  private forza = 0

  constructor(sc: THREE.Scene) {
    const mat = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, fog: false,
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main() { vec4 p = modelMatrix * vec4(position, 1.0); vDir = p.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * p; }`,
      fragmentShader: /* glsl */`
        uniform vec3 uAnti; uniform float uForza; varying vec3 vDir;
        // t = 0 viola … 1 rosso
        vec3 spettro(float t) {
          float r = smoothstep(0.42, 0.8, t) + 0.3 * (1.0 - smoothstep(0.0, 0.14, t));
          float g = exp(-pow((t - 0.52) / 0.2, 2.0));
          float b = exp(-pow((t - 0.16) / 0.17, 2.0));
          return vec3(r, g, b) * smoothstep(-0.12, 0.08, t) * (1.0 - smoothstep(0.92, 1.12, t));
        }
        void main() {
          vec3 d = normalize(vDir);
          float a = degrees(acos(clamp(dot(d, uAnti), -1.0, 1.0)));
          vec3 c = spettro((a - 40.5) / 2.0) + 0.22 * spettro((53.6 - a) / 3.2);
          c += vec3(0.05) * smoothstep(25.0, 40.0, a) * (1.0 - smoothstep(40.0, 41.0, a)); // dentro il primo il cielo è più chiaro
          // dall'orizzonte in su, più pieno in basso dove la pioggia è più fitta
          c *= smoothstep(-0.01, 0.05, d.y) * (1.0 - 0.35 * smoothstep(0.2, 0.7, d.y));
          gl_FragColor = vec4(c * uForza * 0.24, 1.0);
        }`,
    })
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(RAGGIO, 64, 32), mat)
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 5; this.mesh.name = 'arcobaleno'
    sc.add(this.mesh)
  }

  /** Compila lo shader adesso (three lo farebbe alla prima comparsa, a metà corsa). */
  prepara(renderer: THREE.WebGLRenderer, sc: THREE.Scene) {
    this.mesh.visible = true
    try { renderer.compile(this.mesh, new THREE.PerspectiveCamera(), sc) } finally { this.mesh.visible = false }
  }

  /** `quanto` 0 … 1 (meteo.ts): si accende e si spegne in una decina di secondi, come quando passa una nuvola. */
  aggiorna(dt: number, camera: THREE.Camera, dirSole: THREE.Vector3, quanto: number) {
    this.forza += (quanto - this.forza) * Math.min(1, dt * 0.15 || 1)
    this.mesh.visible = this.forza > 0.01
    if (!this.mesh.visible) return
    this.mesh.position.copy(camera.position)
    this.u.uAnti.value.copy(dirSole).negate()
    this.u.uForza.value = this.forza
  }
}
