// L'auto: una «Tonda» d'epoca disegnata con forme semplici, senza marchi.
// Guarda verso +z. Il gruppo esterno segue la strada, la scocca dentro rolla e beccheggia.

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

export const COLORI_AUTO: Record<string, string> = {
  rosso: '#b8282b', azzurro: '#6fa6c9', crema: '#e9dcb8', verde: '#3f6b4f', giallo: '#e3b23c',
}

function tondoNumero(n: number, colore: string) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#f6f1e3'; g.beginPath(); g.arc(64, 64, 60, 0, Math.PI * 2); g.fill()
  g.lineWidth = 6; g.strokeStyle = colore; g.stroke()
  g.fillStyle = '#1b1b1b'; g.font = 'bold 76px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.fillText(String(n), 64, 70)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

export interface ModelloAuto {
  gruppo: THREE.Group
  scocca: THREE.Group
  ruote: THREE.Object3D[]
  anteriori: THREE.Object3D[]
  fari: THREE.Mesh[]
  stop: THREE.MeshStandardMaterial
  carrozzeria: THREE.MeshPhysicalMaterial
}

/** Forme d'auto, tutte inventate e ispirate alle piccole italiane d'epoca. */
export type Forma = 'tonda' | 'scatoletta' | 'furgoncino' | 'fuoristrada'

export function creaAuto(colore = COLORI_AUTO.rosso, numero = 7, trasparente = false, forma: Forma = 'tonda'): ModelloAuto {
  if (forma === 'fuoristrada') {
    const nome = Object.keys(COLORI_AUTO).find((k) => COLORI_AUTO[k] === colore) ?? 'rosso'
    const f = creaFuoristrada(nome, trasparente)
    if (f) return f
    forma = 'tonda'
  }
  const gruppo = new THREE.Group()
  const scocca = new THREE.Group()
  gruppo.add(scocca)

  const carrozzeria = new THREE.MeshPhysicalMaterial({
    color: colore, roughness: 0.35, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.15,
  })
  const vetro = new THREE.MeshPhysicalMaterial({ color: '#1c2a33', roughness: 0.05, metalness: 0.2, transmission: 0, opacity: 0.85, transparent: true })
  const cromo = new THREE.MeshStandardMaterial({ color: '#d9d9d9', roughness: 0.18, metalness: 1 })
  const gomma = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.9 })
  const scuro = new THREE.MeshStandardMaterial({ color: '#262626', roughness: 0.7 })
  const luce = new THREE.MeshStandardMaterial({ color: '#fff6dc', emissive: '#ffe2a0', emissiveIntensity: 2.2 })
  const stop = new THREE.MeshStandardMaterial({ color: '#7a1010', emissive: '#ff2a1a', emissiveIntensity: 0.4 })

  const m = (geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = !trasparente
    scocca.add(o); return o
  }

  const fari: THREE.Mesh[] = []
  // posizione del numero di gara: [x portiera, y portiera, z portiera, y cofano, z cofano]
  let numeroA = [0.715, 0.55, -0.15, 0.795, 0.95]
  if (forma === 'tonda') {
    // corpo basso e tondo
    m(new RoundedBoxGeometry(1.42, 0.58, 3.05, 5, 0.26), carrozzeria, 0, 0.5, 0)
    // parafanghi bombati
    for (const sx of [-1, 1]) for (const sz of [-1, 1])
      m(new THREE.SphereGeometry(0.42, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(0.55, 0.55, 1.05), carrozzeria, sx * 0.6, 0.55, sz * 1.0)
    // abitacolo
    m(new RoundedBoxGeometry(1.2, 0.52, 1.55, 5, 0.22), vetro, 0, 0.98, -0.25)
    m(new RoundedBoxGeometry(1.16, 0.09, 1.3, 3, 0.04), carrozzeria, 0, 1.23, -0.3)
    // montanti
    for (const sx of [-1, 1]) for (const z of [0.42, -0.95])
      m(new THREE.BoxGeometry(0.06, 0.5, 0.08), carrozzeria, sx * 0.57, 0.98, z)
    // paraurti
    m(new RoundedBoxGeometry(1.5, 0.1, 0.12, 2, 0.04), cromo, 0, 0.32, 1.55)
    m(new RoundedBoxGeometry(1.5, 0.1, 0.12, 2, 0.04), cromo, 0, 0.32, -1.55)
    // fari tondi e fanali
    for (const sx of [-1, 1]) {
      const f = m(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 20).rotateX(Math.PI / 2), luce, sx * 0.48, 0.6, 1.53)
      fari.push(f)
      m(new THREE.TorusGeometry(0.135, 0.025, 8, 20), cromo, sx * 0.48, 0.6, 1.55)
      m(new THREE.BoxGeometry(0.14, 0.12, 0.04), stop, sx * 0.55, 0.55, -1.53)
    }
    // griglia anteriore (baffi cromati, nessun marchio)
    m(new THREE.BoxGeometry(0.5, 0.03, 0.03), cromo, 0, 0.5, 1.54)
    m(new THREE.BoxGeometry(0.4, 0.03, 0.03), cromo, 0, 0.45, 1.54)
  } else if (forma === 'scatoletta') {
    // squadrata anni '80: spigoli vivi, fari rettangolari, paraurti di plastica nera
    m(new RoundedBoxGeometry(1.5, 0.62, 3.2, 2, 0.07), carrozzeria, 0, 0.52, 0)
    m(new RoundedBoxGeometry(1.38, 0.56, 1.75, 2, 0.05), vetro, 0, 1.1, -0.3)
    m(new RoundedBoxGeometry(1.4, 0.07, 1.6, 2, 0.03), carrozzeria, 0, 1.4, -0.32)
    for (const sx of [-1, 1]) for (const z of [0.52, -1.13])
      m(new THREE.BoxGeometry(0.07, 0.56, 0.1), carrozzeria, sx * 0.67, 1.1, z)
    m(new THREE.BoxGeometry(1.56, 0.16, 0.16), scuro, 0, 0.3, 1.6)
    m(new THREE.BoxGeometry(1.56, 0.16, 0.16), scuro, 0, 0.3, -1.6)
    m(new THREE.BoxGeometry(1.52, 0.1, 2.2), scuro, 0, 0.36, 0) // fascia laterale
    for (const sx of [-1, 1]) {
      fari.push(m(new THREE.BoxGeometry(0.34, 0.16, 0.04), luce, sx * 0.5, 0.64, 1.6))
      m(new THREE.BoxGeometry(0.3, 0.14, 0.04), stop, sx * 0.52, 0.62, -1.6)
    }
    m(new THREE.BoxGeometry(0.5, 0.14, 0.03), scuro, 0, 0.64, 1.61) // mascherina
    numeroA = [0.755, 0.6, -0.2, 0.835, 1.0]
  } else {
    // furgoncino a tre ruote: cabina piccola davanti, cassone di legno dietro
    m(new RoundedBoxGeometry(1.3, 1.05, 1.1, 4, 0.2), carrozzeria, 0, 0.95, 0.95)
    m(new RoundedBoxGeometry(1.12, 0.45, 0.06, 2, 0.02), vetro, 0, 1.22, 1.5)
    for (const sx of [-1, 1]) m(new THREE.BoxGeometry(0.04, 0.4, 0.55), vetro, sx * 0.66, 1.2, 1.0)
    const legno = new THREE.MeshStandardMaterial({ color: '#8a6440', roughness: 0.85 })
    m(new THREE.BoxGeometry(1.42, 0.08, 1.95), legno, 0, 0.62, -0.62)
    for (const sx of [-1, 1]) m(new THREE.BoxGeometry(0.06, 0.42, 1.95), legno, sx * 0.71, 0.85, -0.62)
    m(new THREE.BoxGeometry(1.42, 0.42, 0.06), legno, 0, 0.85, -1.58)
    m(new THREE.BoxGeometry(1.2, 0.3, 0.9), new THREE.MeshStandardMaterial({ color: '#c9b48a', roughness: 0.95 }), 0, 0.8, -0.7) // casse
    m(new THREE.BoxGeometry(1.0, 0.12, 2.6), scuro, 0, 0.42, -0.1)
    fari.push(m(new THREE.CylinderGeometry(0.12, 0.12, 0.06, 18).rotateX(Math.PI / 2), luce, 0, 0.9, 1.52))
    for (const sx of [-1, 1]) m(new THREE.BoxGeometry(0.12, 0.1, 0.04), stop, sx * 0.6, 0.75, -1.62)
    numeroA = [0.665, 1.0, 0.95, 1.485, 0.6]
  }
  // tondo con il numero di gara sulle portiere e sul cofano
  const tex = tondoNumero(numero, '#1b1b1b')
  const tondo = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })
  for (const sx of [-1, 1]) {
    const p = m(new THREE.CircleGeometry(0.22, 24), tondo, sx * numeroA[0], numeroA[1], numeroA[2])
    p.rotation.y = (sx * Math.PI) / 2; p.castShadow = false
  }
  const pc = m(new THREE.CircleGeometry(0.2, 24), tondo, 0, numeroA[3], numeroA[4])
  pc.rotation.x = forma === 'furgoncino' ? -Math.PI / 2 : -Math.PI / 2 + 0.12; pc.castShadow = false
  // sottoscocca scura
  if (forma !== 'furgoncino') m(new THREE.BoxGeometry(1.25, 0.12, 2.6), scuro, 0, 0.25, 0)

  // ruote
  const ruote: THREE.Object3D[] = [], anteriori: THREE.Object3D[] = []
  const geoGomma = new THREE.CylinderGeometry(0.29, 0.29, 0.19, 22).rotateZ(Math.PI / 2)
  const geoCerchio = new THREE.CylinderGeometry(0.17, 0.17, 0.2, 16).rotateZ(Math.PI / 2)
  const posti = forma === 'furgoncino' ? [[0, 1.05], [-0.62, -1.0], [0.62, -1.0]] : [[-0.62, 1.0], [0.62, 1.0], [-0.62, -1.0], [0.62, -1.0]]
  for (const [sx, sz] of posti) {
    const perno = new THREE.Group(); perno.position.set(sx, 0.29, sz)
    const r = new THREE.Group()
    const g1 = new THREE.Mesh(geoGomma, gomma); g1.castShadow = !trasparente
    const g2 = new THREE.Mesh(geoCerchio, cromo)
    const raggio = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.3), scuro)
    r.add(g1, g2, raggio)
    perno.add(r); gruppo.add(perno)
    ruote.push(r)
    if (sz > 0) anteriori.push(perno)
  }

  if (trasparente) {
    gruppo.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const mesh = o as THREE.Mesh
        const mat = (mesh.material as THREE.Material).clone()
        mat.transparent = true; mat.opacity = 0.35; mat.depthWrite = false
        mesh.material = mat
      }
    })
  }
  return { gruppo, scocca, ruote, anteriori, fari, stop, carrozzeria }
}

// ---------------------------------------------------------------- fuoristrada di Kenney (CC0)
// Modelli glTF di Kenney (Starter Kit Racing, licenza CC0): carrozzeria, sottoscocca e quattro ruote separate.


const VARIANTI: Record<string, string> = { rosso: 'red', verde: 'green', giallo: 'yellow', azzurro: 'purple', crema: 'yellow' }
const modelliKenney = new Map<string, THREE.Group>()

/** Carica una volta i fuoristrada; se mancano, si usano le auto disegnate nel codice. */
export async function caricaFuoristrada() {
  const L = new GLTFLoader()
  await Promise.all(['red', 'green', 'yellow', 'purple'].map(async (k) => {
    try { modelliKenney.set(k, (await L.loadAsync(`./modelli/kenney/vehicle-truck-${k}.json`)).scene) } catch { /* pazienza */ }
  }))
}

export function fuoristradaDisponibile() { return modelliKenney.size > 0 }

export function creaFuoristrada(variante: string, trasparente = false): ModelloAuto | null {
  const base = modelliKenney.get(VARIANTI[variante] ?? variante)
  if (!base) return null
  const scena = base.clone(true)
  const gruppo = new THREE.Group(), scocca = new THREE.Group()
  gruppo.add(scocca)
  const ruote: THREE.Object3D[] = [], anteriori: THREE.Object3D[] = []
  for (const figlio of [...scena.children]) {
    if (figlio.name.startsWith('wheel')) {
      const perno = new THREE.Group()
      perno.position.copy(figlio.position)
      figlio.position.set(0, 0, 0)
      perno.add(figlio); gruppo.add(perno)
      ruote.push(figlio)
      if (figlio.name.includes('front')) anteriori.push(perno)
    } else scocca.add(figlio)
  }
  const stop = new THREE.MeshStandardMaterial({ color: '#7a1010', emissive: '#ff2a1a', emissiveIntensity: 0.4 })
  for (const sx of [-1, 1]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.04), stop)
    s.position.set(sx * 0.55, 0.62, -1.42); scocca.add(s)
  }
  gruppo.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    m.castShadow = !trasparente
    if (trasparente) { const mat = (m.material as THREE.Material).clone(); mat.transparent = true; mat.opacity = 0.35; mat.depthWrite = false; m.material = mat }
  })
  const carrozzeria = new THREE.MeshPhysicalMaterial() // il colore viene dalla trama: scegliere il colore cambia variante
  return { gruppo, scocca, ruote, anteriori, fari: [], stop, carrozzeria }
}
