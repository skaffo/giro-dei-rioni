// L'auto: una «Tonda» d'epoca disegnata con forme semplici, senza marchi.
// Guarda verso +z. Il gruppo esterno segue la strada, la scocca dentro rolla e beccheggia.

import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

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

export function creaAuto(colore = COLORI_AUTO.rosso, numero = 7, trasparente = false): ModelloAuto {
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
  const fari: THREE.Mesh[] = []
  for (const sx of [-1, 1]) {
    const f = m(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 20).rotateX(Math.PI / 2), luce, sx * 0.48, 0.6, 1.53)
    fari.push(f)
    m(new THREE.TorusGeometry(0.135, 0.025, 8, 20), cromo, sx * 0.48, 0.6, 1.55)
    m(new THREE.BoxGeometry(0.14, 0.12, 0.04), stop, sx * 0.55, 0.55, -1.53)
  }
  // griglia anteriore (baffi cromati, nessun marchio)
  m(new THREE.BoxGeometry(0.5, 0.03, 0.03), cromo, 0, 0.5, 1.54)
  m(new THREE.BoxGeometry(0.4, 0.03, 0.03), cromo, 0, 0.45, 1.54)
  // tondo con il numero di gara sulle portiere e sul cofano
  const tex = tondoNumero(numero, '#1b1b1b')
  const tondo = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 })
  for (const sx of [-1, 1]) {
    const p = m(new THREE.CircleGeometry(0.22, 24), tondo, sx * 0.715, 0.55, -0.15)
    p.rotation.y = (sx * Math.PI) / 2; p.castShadow = false
  }
  const pc = m(new THREE.CircleGeometry(0.2, 24), tondo, 0, 0.795, 0.95)
  pc.rotation.x = -Math.PI / 2 + 0.12; pc.castShadow = false
  // sottoscocca scura
  m(new THREE.BoxGeometry(1.25, 0.12, 2.6), scuro, 0, 0.25, 0)

  // ruote
  const ruote: THREE.Object3D[] = [], anteriori: THREE.Object3D[] = []
  const geoGomma = new THREE.CylinderGeometry(0.29, 0.29, 0.19, 22).rotateZ(Math.PI / 2)
  const geoCerchio = new THREE.CylinderGeometry(0.17, 0.17, 0.2, 16).rotateZ(Math.PI / 2)
  for (const sz of [1, -1]) for (const sx of [-1, 1]) {
    const perno = new THREE.Group(); perno.position.set(sx * 0.62, 0.29, sz * 1.0)
    const r = new THREE.Group()
    const g1 = new THREE.Mesh(geoGomma, gomma); g1.castShadow = !trasparente
    const g2 = new THREE.Mesh(geoCerchio, cromo)
    const raggio = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.04, 0.3), scuro)
    r.add(g1, g2, raggio)
    perno.add(r); gruppo.add(perno)
    ruote.push(r)
    if (sz === 1) anteriori.push(perno)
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
