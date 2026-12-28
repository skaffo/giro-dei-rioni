// Pubblico, fotografi, commissari, mezzi di servizio e cipressi vicini alla strada (public/ambiente/scena.glb,
// preparato da scripts/ambiente-meshy.mjs). Tutto sta in un solo BatchedMesh: una chiamata di disegno.
// I vestiti nella trama sono magenta: lo shader ci mette il colore di ognuno.

import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { distesa } from './auto'
import type { UniformiEvento } from './evento'
import type { Pista } from './pista'

export const COSE = ['ambulanza', 'carroattrezzi', 'tifoso', 'tifosa', 'signore', 'ragazza', 'fotografo', 'commissario', 'cipresso',
  'utilitaria', 'furgone', 'scooter', 'tavolino', 'fontana', 'cassonetti', 'balcone', 'portone', 'tenda', 'fioriera', 'comignolo'] as const
const PERSONE = new Set<string>(['tifoso', 'tifosa', 'signore', 'ragazza', 'fotografo', 'commissario'])
/** da vestire o verniciare: la parte magenta prende il colore del pezzo */
const DIPINTI = new Set<string>(['utilitaria', 'scooter', 'tenda'])
export type Cosa = (typeof COSE)[number]
export interface Ambiente { forme: Record<Cosa, THREE.BufferGeometry>; trama: THREE.Texture }

let inArrivo: Promise<Ambiente> | null = null
/** Scarica una volta sola il file del pubblico. */
export function caricaAmbiente(): Promise<Ambiente> {
  return (inArrivo ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./ambiente/scena.glb').then(({ scene }) => {
    scene.updateMatrixWorld(true)
    const forme = {} as Ambiente['forme']
    let trama: THREE.Texture | null = null
    for (const k of COSE) scene.getObjectByName(k)!.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) { forme[k] = distesa(m); trama ??= (m.material as THREE.MeshStandardMaterial).map }
    })
    trama!.anisotropy = 4
    return { forme, trama: trama! }
  }).catch((e) => { inArrivo = null; throw e }))
}

const VESTITI = ['#c8232c', '#1f4fa8', '#e9e6df', '#22262e', '#e0a21b', '#2f7d4f', '#6b7480', '#7d2f4a', '#3f8fb5', '#d9662b']
const TIFOSI: Cosa[] = ['tifoso', 'tifosa', 'signore', 'ragazza', 'tifosa', 'signore']
const SU = new THREE.Vector3(0, 1, 0)

interface Pezzo { cosa: Cosa; m: THREE.Matrix4; colore: THREE.Vector4; x: number; z: number; vista: number }
/** fin dove si disegna (m): i pezzi piccoli spariscono prima */
const VISTA: Partial<Record<Cosa, number>> = { cipresso: 1e9, comignolo: 240, balcone: 150, portone: 170, tenda: 190, fioriera: 90, scooter: 110, tavolino: 120, utilitaria: 200, furgone: 200, ambulanza: 250, carroattrezzi: 250 }

export class Gente {
  private pezzi: Pezzo[] = []
  private mesh: THREE.BatchedMesh | null = null
  private attesa = 0
  private seme = 91
  /** cose appoggiate per terra: qui la folla non ci sta */
  private ingombri: { x: number; z: number; r: number }[] = []
  constructor(private pista: Pista, private ambiente: Ambiente, private evento: THREE.Color) {}

  private caso() { this.seme = (this.seme * 1664525 + 1013904223) >>> 0; return this.seme / 4294967296 }

  dentroCasa(x: number, z: number) {
    return this.pista.dati.edifici.some((e) => {
      let c = false
      for (let i = 0, j = e.p.length - 1; i < e.p.length; j = i++) {
        const a = e.p[i], b = e.p[j]
        if (a[1] > z !== b[1] > z && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c
      }
      return c
    })
  }

  /** Fuori dalle case e dalla strada della gara. */
  libero(x: number, z: number, margine: number) {
    const q = this.pista.trova(x, z)
    if (Math.abs(q.d) < q.larghezza / 2 + margine && q.s > 0 && q.s < this.pista.lunghezza) return false
    if (this.ingombri.some((o) => Math.hypot(o.x - x, o.z - z) < o.r)) return false
    return !this.dentroCasa(x, z)
  }

  /** Occupa un cerchio per terra. */
  occupa(x: number, z: number, r: number) { this.ingombri.push({ x, z, r }) }

  /** `inclina`: pendenza in avanti (radianti), per le auto parcheggiate in salita. */
  metti(cosa: Cosa, x: number, y: number, z: number, θ: number, colore?: THREE.Color, scala = 1, alto = scala, inclina = 0) {
    const c = colore ?? new THREE.Color(1, 1, 1)
    // alfa = come trattare il pezzo nello shader: 1 persona, 0,7 da verniciare, 0 com'è
    const q = new THREE.Quaternion().setFromAxisAngle(SU, θ)
    if (inclina) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -inclina))
    this.pezzi.push({ cosa, x, z, vista: VISTA[cosa] ?? 170, colore: new THREE.Vector4(c.r, c.g, c.b, PERSONE.has(cosa) ? 1 : DIPINTI.has(cosa) ? 0.7 : 0),
      m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(scala, alto, scala)) })
  }

  /** Una persona dietro la transenna, rivolta verso la strada. */
  persona(cosa: Cosa, s: number, lato: number, oltre: number, storto = 0, colore?: THREE.Color) {
    const a = this.pista.a(s), d = (a.w / 2 + oltre) * lato
    const x = a.x - a.tz * d, z = a.z + a.tx * d
    // un po' di spazio attorno: niente gomiti nei muri
    if (!this.libero(x, z, 0.45) || this.dentroCasa(x - a.tz * 0.4 * lato, z + a.tx * 0.4 * lato) || this.dentroCasa(x + a.tx * 0.3, z + a.tz * 0.3) || this.dentroCasa(x - a.tx * 0.3, z - a.tz * 0.3)) return false
    const terra = this.pista.quotaTerreno(x, z), y = oltre < 1.4 ? a.y + 0.15 : terra
    if (Math.abs(y - a.y) > 1.6) return false
    this.metti(cosa, x, y, z, Math.atan2(a.tz * lato, -a.tx * lato) + storto, colore, 0.95 + this.caso() * 0.1)
    return true
  }

  /** Folla lungo un tratto: più file, mai allineate, con dei vuoti. */
  folla(s0: number, s1: number, lati: number[], file: number, quanta: number) {
    const col = new THREE.Color()
    for (const l of lati) for (let f = 0; f < file; f++) for (let s = s0; s < s1; s += 0.62 + this.caso() * 0.5) {
      if (this.caso() > quanta * (1 - f * 0.18)) continue
      const cosa = TIFOSI[Math.floor(this.caso() * TIFOSI.length)]
      if (this.caso() < 0.2) col.copy(this.evento); else col.set(VESTITI[Math.floor(this.caso() * VESTITI.length)])
      this.persona(cosa, s, l, 0.7 + f * 0.75 + this.caso() * 0.25, (this.caso() - 0.5) * 0.7, col.clone())
    }
  }

  /** Un posto in piano fuori strada per un mezzo o un gazebo lungo `L` e largo `W`; il primo buono fra s0 e s1. */
  posto(s0: number, s1: number, L: number, W: number, presi: { x: number; z: number }[]) {
    for (let s = s0; s <= s1; s += 1.5) for (const lato of [1, -1]) for (const oltre of [1.5 + W / 2, 3 + W / 2, 5 + W / 2]) {
      const a = this.pista.a(s), d = (a.w / 2 + oltre) * lato, x = a.x - a.tz * d, z = a.z + a.tx * d
      if (presi.some((p) => Math.hypot(p.x - x, p.z - z) < L * 0.5 + 4)) continue
      let bene = true, min = Infinity, max = -Infinity
      for (const i of [-1, -0.5, 0, 0.5, 1]) for (const j of [-1, 0, 1]) {
        const px = x + a.tx * i * (L / 2 + 0.3) - a.tz * j * (W / 2 + 0.3), pz = z + a.tz * i * (L / 2 + 0.3) + a.tx * j * (W / 2 + 0.3)
        if (!this.libero(px, pz, 0.6)) { bene = false; break }
        const q = this.pista.quotaTerreno(px, pz); min = Math.min(min, q); max = Math.max(max, q)
      }
      if (!bene || max - min > 0.55 || Math.abs(max - a.y) > 1.2) continue
      const p = { x, z, y: (min + max) / 2, θ: Math.atan2(a.tx, a.tz), lato, s }
      presi.push(p)
      return p
    }
    return null
  }

  /** Da chiamare quando tutti sono al loro posto. */
  monta(scena: THREE.Scene, u: UniformiEvento, ombre: boolean) {
    if (!this.pezzi.length) return
    const usate = [...new Set(this.pezzi.map((p) => p.cosa))], F = this.ambiente.forme
    let nv = 0, ni = 0
    for (const k of usate) { nv += F[k].attributes.position.count; ni += F[k].index!.count }
    const mat = new THREE.MeshStandardMaterial({ map: this.ambiente.trama, roughness: 0.82, envMapIntensity: 0.7 })
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTempoG = u.uTempo; sh.uniforms.uNeveG = u.uNeve
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTempoG; varying float vSu;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          #ifdef USE_BATCHING
          {
            float fase = batchingMatrix[3].x * 1.7 + batchingMatrix[3].z * 2.3;
            if (vColor.a > 0.9) { // persone: si dondolano, qualcuno saltella
              float salta = step(0.62, fract(fase * 0.37));
              transformed.y += abs(sin(uTempoG * 5.2 + fase)) * 0.09 * salta;
              transformed.x += sin(uTempoG * 1.9 + fase) * 0.02 * position.y;
            }
            vSu = normalize(mat3(batchingMatrix) * objectNormal).y;
          }
          #endif`)
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uNeveG; varying float vSu;')
        .replace('#include <color_fragment>', `
          #ifdef USE_COLOR_ALPHA // nel frammento three chiama così i colori del BatchedMesh
          {
            vec3 c = diffuseColor.rgb;
            float mag = smoothstep(0.04, 0.16, (min(c.r, c.b) - c.g) / (max(c.r, c.b) + 0.02)) * smoothstep(0.03, 0.12, c.r);
            if (vColor.a > 0.5) diffuseColor.rgb = mix(c, vColor.rgb * clamp(c.r / 0.74, 0.25, 1.15), mag);
            else diffuseColor.rgb *= vColor.rgb;
            if (vColor.a < 0.9) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.93), uNeveG * smoothstep(0.1, 0.7, vSu) * 0.85); }
          }
          #endif`)
    }
    mat.customProgramCacheKey = () => 'gente'
    const b = new THREE.BatchedMesh(this.pezzi.length, nv, ni, mat)
    const id = new Map(usate.map((k) => [k, b.addGeometry(F[k])]))
    for (const p of this.pezzi) { const i = b.addInstance(id.get(p.cosa)!); b.setMatrixAt(i, p.m); b.setColorAt(i, p.colore as unknown as THREE.Color) }
    b.sortObjects = false
    b.castShadow = ombre; b.receiveShadow = true
    b.name = 'gente'
    scena.add(b)
    this.mesh = b
  }

  /** Le cose lontane non si disegnano: a 170 m una persona sono due pixel. */
  aggiorna(dt: number, x: number, z: number) {
    if (!this.mesh || (this.attesa -= dt) > 0) return
    this.attesa = 0.3
    this.pezzi.forEach((p, i) => { if (p.vista < 1e8) this.mesh!.setVisibleAt(i, Math.hypot(p.x - x, p.z - z) < p.vista) })
  }
}
