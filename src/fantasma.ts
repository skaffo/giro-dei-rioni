// Il fantasma: la corsa migliore registrata (posizione e direzione ogni due passi di fisica),
// salvata nel telefono o nel computer di chi gioca. Lo stesso formato serve al fantasma di un amico
// arrivato con un link di sfida (sfida.ts), campionato più rado: lì `ogni` è 6.

import * as THREE from 'three'
import { memoria, sacrificabile } from './memoria'
import { fantasmaArchivio, salvaNellArchivio } from './archivio'

export interface Registrazione {
  tempo: number
  passi: number
  /** x, y, z, θ per ogni campione */
  dati: number[]
  /** passi di fisica fra un campione e l'altro (2 se manca) */
  ogni?: number
}

const chiave = (id: string) => `giro.fantasma2.${id}` // «2»: dal nuovo traguardo i tempi vecchi non si confrontano più

export class Registratore {
  private dati: number[] = []
  passi = 0
  registra(x: number, y: number, z: number, θ: number) {
    if (this.passi++ % 2 === 0) this.dati.push(Math.round(x * 100) / 100, Math.round(y * 100) / 100, Math.round(z * 100) / 100, Math.round(θ * 1000) / 1000)
  }
  chiudi(tempo: number): Registrazione { return { tempo, passi: this.passi, dati: this.dati.slice() } }
}

/** Il fantasma di una tappa: dall'archivio (archivio.ts) o, se non ci è ancora passato, da localStorage come prima. */
export function leggiFantasma(id: string): Registrazione | null {
  const c = fantasmaArchivio(id)
  if (c) return { tempo: c.tempo, passi: c.passi, ...(c.ogni ? { ogni: c.ogni } : {}), dati: Array.from(c.dati) }
  try { return JSON.parse(memoria.leggi(chiave(id)) || 'null') } catch { return null }
}
/** Solo il tempo del record (senza copiare i campioni). */
export const tempoRecord = (id: string): number | undefined => fantasmaArchivio(id)?.tempo ?? leggiFantasma(id)?.tempo

/** Tutti i fantasmi in localStorage (dove non c'è l'archivio) non passano 1,5 milioni di caratteri: oltre, si tolgono i
 *  più pesanti degli altri. Il resto dello spazio resta al profilo. */
const TETTO = 1_500_000
export function salvaFantasma(id: string, r: Registrazione) {
  const k = chiave(id)
  if (salvaNellArchivio(id, r)) { memoria.togli(k); return }
  const testo = JSON.stringify(r)
  if (testo.length > TETTO) return
  memoria.togli(k)
  while (memoria.peso(sacrificabile) + testo.length > TETTO && memoria.liberaUno(k)) { /* fatto posto */ }
  memoria.scrivi(k, testo)
}

/** Catmull-Rom: con i campioni radi la curva passa per i punti senza tagliare gli angoli. */
const curva = (p0: number, p1: number, p2: number, p3: number, t: number) =>
  p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))

/** Posizione del fantasma al passo `passo` (interpolata). */
export function posaFantasma(r: Registrazione, passo: number) {
  const n = r.dati.length / 4, ogni = r.ogni ?? 2
  const f = Math.min(n - 1.001, passo / ogni)
  if (f < 0 || n < 2) return null
  const i = Math.floor(f), t = f - i
  const d = r.dati, a = i * 4, b = Math.min(n - 1, i + 1) * 4
  const z0 = Math.max(0, i - 1) * 4, z3 = Math.min(n - 1, i + 2) * 4
  let dθ = d[b + 3] - d[a + 3]
  while (dθ > Math.PI) dθ -= 2 * Math.PI
  while (dθ < -Math.PI) dθ += 2 * Math.PI
  const k = (j: number) => curva(d[z0 + j], d[a + j], d[b + j], d[z3 + j], t)
  return { x: k(0), y: k(1), z: k(2), θ: d[a + 3] + dθ * t }
}

// ---------------------------------------------------------------- di notte
// Il fantasma è una sagoma al 35%: col buio sparisce. Gli si dà un orlo di luce, come un velo che prende i fari:
// forte sui bordi (dove la superficie si gira di taglio rispetto a chi guarda), quasi niente in mezzo, così resta
// trasparente. Di giorno appena un filo; di notte e nella nebbia si vede da lontano. Un materiale solo, perché in
// pista c'è un fantasma alla volta.
const orlo = new THREE.ShaderMaterial({
  uniforms: { colore: { value: new THREE.Color('#dfe8f0') }, forza: { value: 0 } },
  vertexShader: `varying vec3 vN; varying vec3 vV;
    void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -p.xyz; gl_Position = projectionMatrix * p; }`,
  fragmentShader: `uniform vec3 colore; uniform float forza; varying vec3 vN; varying vec3 vV;
    void main() { float r = 1.0 - abs(dot(normalize(vN), normalize(vV))); float a = forza * (pow(r, 2.6) * 0.9 + 0.06); gl_FragColor = vec4(colore * a, 1.0); }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
})

/** Quanto si accende l'orlo con quel meteo (0 … 1): `notte` è la quantità di buio della condizione. */
export function forzaOrlo(notte: number, nebbia = false) { return Math.min(1, 0.18 + 0.82 * notte + (nebbia ? 0.25 : 0)) }

/** Mette l'orlo di luce ai pezzi del fantasma (anche a quelli arrivati dopo, quando il modello finisce di scaricarsi)
 *  e ne regola colore e forza. Da chiamare a ogni fotogramma in cui il fantasma si vede: costa una visita al gruppo. */
export function illuminaFantasma(gruppo: THREE.Object3D, colore: string, forza: number) {
  orlo.uniforms.colore.value.set(colore).lerp(new THREE.Color('#ffffff'), 0.45)
  orlo.uniforms.forza.value = forza
  gruppo.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh || m.userData.orlo || m.material === orlo || !m.geometry?.attributes.normal) return
    m.userData.orlo = true
    const copia = new THREE.Mesh(m.geometry, orlo)
    copia.userData.orlo = true
    copia.renderOrder = 2
    m.add(copia)
  })
}
