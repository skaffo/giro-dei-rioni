// L'arredo vero delle strade: lampioni, cartelli, semafori, strisce pedonali, insegne,
// panchine… nella posizione in cui Mapillary li ha riconosciuti nelle foto di strada
// (scripts/strade-mapillary.py → public/piste/arredo.json, dati © Mapillary CC BY-SA 4.0).
// Le forme sono semplici e uguali per tutti gli oggetti dello stesso tipo: poche chiamate di disegno.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Pista } from './pista'

/** [tipo, x, z, angolo verso cui guarda (o null)] */
export type Oggetto = [string, number, number, number | null]

let arredo: Promise<Record<string, Oggetto[]>> | null = null
export async function caricaArredo(tappa: string): Promise<Oggetto[]> {
  arredo ??= fetch('./piste/arredo.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  return (await arredo)[tappa] ?? []
}

// ---------------------------------------------------------------- facce dei cartelli (codice della strada italiano)
const ROSSO = '#c8102e', BLU = '#1f4e9c', BIANCO = '#f7f5ef'

function faccia(tipo: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const cerchio = (r: number, col: string) => { g.beginPath(); g.arc(64, 64, r, 0, Math.PI * 2); g.fillStyle = col; g.fill() }
  const poligono = (pts: number[][], col: string) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = col; g.fill() }
  const quadro = (col: string) => { g.fillStyle = BIANCO; g.fillRect(6, 6, 116, 116); g.fillStyle = col; g.fillRect(12, 12, 104, 104) }
  const scritta = (t: string, size: number, col: string, y = 66) => { g.fillStyle = col; g.font = `700 ${size}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 64, y) }
  switch (tipo) {
    case 'precedenza':
      poligono([[4, 14], [124, 14], [64, 122]], ROSSO); poligono([[26, 26], [102, 26], [64, 96]], BIANCO); break
    case 'pericolo':
      poligono([[64, 6], [124, 114], [4, 114]], ROSSO); poligono([[64, 32], [102, 102], [26, 102]], BIANCO); scritta('!', 50, '#111', 78); break
    case 'stop': {
      const pts = Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + (i * Math.PI) / 4; return [64 + Math.cos(a) * 62, 64 + Math.sin(a) * 62] })
      poligono(pts, BIANCO)
      poligono(pts.map(([x, y]) => [64 + (x - 64) * 0.9, 64 + (y - 64) * 0.9]), ROSSO)
      scritta('STOP', 34, BIANCO); break
    }
    case 'senso-vietato':
      cerchio(62, BIANCO); cerchio(58, ROSSO); g.fillStyle = BIANCO; g.fillRect(24, 54, 80, 20); break
    case 'sosta':
      cerchio(62, BIANCO); cerchio(58, ROSSO); cerchio(44, BLU)
      g.strokeStyle = ROSSO; g.lineWidth = 12; g.beginPath(); g.moveTo(34, 34); g.lineTo(94, 94); g.stroke(); break
    case 'divieto':
      cerchio(62, BIANCO); cerchio(58, ROSSO); cerchio(44, BIANCO); break
    case 'obbligo':
      cerchio(62, BIANCO); cerchio(58, BLU)
      g.strokeStyle = BIANCO; g.lineWidth = 12; g.beginPath(); g.moveTo(48, 92); g.lineTo(80, 48); g.stroke()
      poligono([[90, 34], [92, 64], [66, 44]], BIANCO); break
    case 'pedoni':
      quadro(BLU); poligono([[64, 24], [104, 100], [24, 100]], BIANCO)
      g.fillStyle = '#111'; g.fillRect(58, 54, 12, 30); cerchio(0, '#111'); g.beginPath(); g.arc(64, 46, 7, 0, Math.PI * 2); g.fill(); break
    case 'parcheggio':
      quadro(BLU); scritta('P', 84, BIANCO, 70); break
    case 'indicazione':
      g.fillStyle = BIANCO; g.fillRect(4, 34, 120, 60); g.fillStyle = BLU; g.fillRect(10, 40, 108, 48)
      poligono([[96, 64], [70, 46], [70, 82]], BIANCO); g.fillStyle = BIANCO; g.fillRect(24, 57, 50, 14); break
    default: // cartello qualunque: un quadro blu
      quadro(BLU); g.fillStyle = BIANCO; g.fillRect(34, 56, 60, 16)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function strisceTrama(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 128; c.height = 16
  const g = c.getContext('2d')!
  for (let i = 0; i < 8; i++) { g.fillStyle = 'rgba(245,243,235,0.92)'; g.fillRect(i * 16 + 2, 0, 9, 16) }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Segni dipinti sull'asfalto: frecce, linea di stop, triangoli del «dare precedenza». */
function segnoTrama(tipo: string): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = 64; c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = 'rgba(245,243,235,0.9)'
  const poli = (pts: number[][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill() }
  if (tipo === 'triangoli') {
    for (let i = 0; i < 4; i++) poli([[8, i * 64 + 6], [56, i * 64 + 32], [8, i * 64 + 58]])
  } else if (tipo === 'linea-stop') {
    g.fillRect(14, 0, 36, 256)
  } else {
    // freccia che punta in alto nella trama (= avanti lungo la strada)
    g.fillRect(26, 90, 12, 166)
    poli([[32, 4], [56, 70], [40, 70], [40, 96], [24, 96], [24, 70], [8, 70]])
    if (tipo === 'freccia-sx' || tipo === 'freccia-dx') {
      g.clearRect(0, 0, 64, 100)
      const s = tipo === 'freccia-sx' ? -1 : 1
      g.fillRect(26, 100, 12, 156)
      g.save(); g.translate(32, 110); g.scale(s, 1)
      g.beginPath(); g.moveTo(-6, 0); g.quadraticCurveTo(0, -40, 18, -44); g.lineTo(18, -32); g.quadraticCurveTo(6, -28, 6, 0); g.closePath(); g.fill()
      g.beginPath(); g.moveTo(14, -62); g.lineTo(32, -38); g.lineTo(14, -14); g.closePath(); g.fill()
      g.restore()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
const SEGNI = new Set(['freccia', 'freccia-sx', 'freccia-dx', 'linea-stop', 'triangoli'])

const CARTELLI = new Set(['precedenza', 'pericolo', 'stop', 'senso-vietato', 'sosta', 'divieto', 'obbligo', 'pedoni', 'parcheggio', 'indicazione', 'cartello'])
const INSEGNE = ['#2f6d8a', '#b5502f', '#3f6b4f', '#e3b23c', '#7a3b5c', '#1d1d1d', '#c8102e', '#f3ead6']

/** Gli oggetti: per gruppi dello stesso tipo, ognuno con una sola InstancedMesh. */
export function creaArredo(scena: THREE.Scene, pista: Pista, oggetti: Oggetto[]) {
  const gruppi = new Map<string, { m: THREE.Matrix4; c?: string }[]>()
  const metti = (k: string, m: THREE.Matrix4, c?: string) => { if (!gruppi.has(k)) gruppi.set(k, []); gruppi.get(k)!.push({ m, c }) }
  const su = new THREE.Vector3(0, 1, 0)
  let n = 0
  for (const [tipo, x0, z0, ang] of oggetti) {
    if (tipo === 'lampione') continue // i lampioni li disegna la scena, con le bandierine
    const p = pista.trova(x0, z0)
    const a = pista.a(p.s)
    const mezza = a.w / 2
    const lato = Math.sign(p.d) || 1
    // perpendicolare verso destra della strada
    const rx = -a.tz, rz = a.tx
    if (SEGNI.has(tipo)) {
      if (Math.abs(p.d) > mezza + 1) continue
      // nella corsia in cui sono, girati come la corsia (verso di marcia vero, se Mapillary lo sa)
      const lato2 = Math.sign(p.d) || 1
      const avanti = ang === null ? 0 : Math.cos(ang - Math.atan2(a.tx, a.tz)) >= 0 ? 0 : Math.PI
      const θ = Math.atan2(a.tx, a.tz) + avanti
      const trasv = tipo === 'linea-stop' || tipo === 'triangoli'
      const d = trasv ? lato2 * mezza / 2 : lato2 * Math.min(Math.abs(p.d), mezza - 1.2)
      const m = new THREE.Matrix4().compose(new THREE.Vector3(a.x + rx * d, a.y + 0.04, a.z + rz * d),
        new THREE.Quaternion().setFromAxisAngle(su, θ + (trasv ? Math.PI / 2 : Math.PI)), // la punta della trama va verso il davanti
        trasv ? new THREE.Vector3(0.6, 1, mezza - 0.3) : new THREE.Vector3(1, 1, 1))
      metti(`segno:${tipo}`, m)
      continue
    }
    if (tipo === 'strisce' || tipo === 'tombino') {
      // per terra: solo se sono davvero sulla strada che si corre
      if (Math.abs(p.d) > mezza + 2.5) continue
      const y = a.y + 0.035
      if (tipo === 'strisce') {
        const m = new THREE.Matrix4().compose(new THREE.Vector3(a.x, y, a.z),
          new THREE.Quaternion().setFromAxisAngle(su, Math.atan2(a.tx, a.tz)), new THREE.Vector3(a.w * 0.98, 1, 3.2))
        metti('strisce', m)
      } else {
        metti('tombino', new THREE.Matrix4().makeTranslation(x0, y + 0.002 * (n++ % 5), z0))
      }
      continue
    }
    // le cose in piedi stanno sul marciapiede, oltre le transenne: Mapillary sbaglia la posizione
    // di qualche metro e lontano dalla strada finirebbero dentro le case
    const d = lato * (tipo === 'insegna' ? mezza + 2.0 : mezza + 0.75 + (n++ % 3) * 0.25)
    const x = a.x + rx * d, z = a.z + rz * d
    const y = Math.abs(d) < mezza + 4 ? a.y + 0.16 : pista.quotaTerreno(x, z)
    // verso la strada (per insegne, panchine…), oppure la direzione vera del cartello
    const versoStrada = Math.atan2(-rx * lato, -rz * lato)
    const θ = CARTELLI.has(tipo) || tipo === 'retro' || tipo === 'semaforo' ? (ang ?? Math.atan2(-a.tx, -a.tz)) : versoStrada
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(su, θ), new THREE.Vector3(1, 1, 1))
    if (CARTELLI.has(tipo) || tipo === 'retro') {
      metti('palo-cartello', m)
      metti(tipo === 'retro' ? 'retro' : `cartello:${tipo}`, m)
      if (tipo !== 'retro') metti('retro', m)
    } else if (tipo === 'insegna') {
      metti('insegna', m, INSEGNE[(Math.abs(Math.round(x0 * 7 + z0 * 13))) % INSEGNE.length])
    } else {
      metti(tipo, m)
    }
  }

  const grigio = new THREE.MeshStandardMaterial({ color: '#8d9399', roughness: 0.5, metalness: 0.6 })
  const forme: Record<string, () => [THREE.BufferGeometry, THREE.Material]> = {
    'palo-cartello': () => [new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6).translate(0, 1.25, 0), grigio],
    retro: () => [new THREE.PlaneGeometry(0.72, 0.72).rotateY(Math.PI).translate(0, 2.15, -0.03), new THREE.MeshStandardMaterial({ color: '#9aa0a5', roughness: 0.6 })],
    semaforo: () => [mergeGeometries([
      new THREE.CylinderGeometry(0.06, 0.07, 3.0, 6).translate(0, 1.5, 0),
      new THREE.BoxGeometry(0.32, 0.95, 0.24).translate(0, 3.2, 0),
    ].map((g) => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: '#2a2d2b', roughness: 0.5 })],
    'semaforo-luce': () => [new THREE.SphereGeometry(0.09, 8, 6).translate(0, 2.9, 0.13), new THREE.MeshStandardMaterial({ color: '#7dffa0', emissive: '#3dff7a', emissiveIntensity: 2 })],
    insegna: () => [new THREE.BoxGeometry(2.2, 0.55, 0.12).translate(0, 3.2, 0), new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: '#221a10', emissiveIntensity: 0.4 })],
    panchina: () => [mergeGeometries([
      new THREE.BoxGeometry(1.6, 0.07, 0.42).translate(0, 0.45, 0),
      new THREE.BoxGeometry(1.6, 0.36, 0.06).translate(0, 0.72, -0.2),
      new THREE.BoxGeometry(0.06, 0.45, 0.4).translate(-0.7, 0.22, 0),
      new THREE.BoxGeometry(0.06, 0.45, 0.4).translate(0.7, 0.22, 0),
    ].map((g) => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: '#7a5636', roughness: 0.8 })],
    cestino: () => [new THREE.CylinderGeometry(0.24, 0.2, 0.85, 10).translate(0, 0.43, 0), new THREE.MeshStandardMaterial({ color: '#2f4a3a', roughness: 0.6, metalness: 0.3 })],
    rastrelliera: () => [new THREE.TorusGeometry(0.4, 0.03, 5, 12, Math.PI).translate(0, 0.05, 0), grigio],
    idrante: () => [new THREE.CylinderGeometry(0.12, 0.14, 0.75, 8).translate(0, 0.38, 0), new THREE.MeshStandardMaterial({ color: '#b3261e', roughness: 0.5 })],
    buca: () => [new THREE.BoxGeometry(0.42, 0.55, 0.28).translate(0, 1.1, 0), new THREE.MeshStandardMaterial({ color: '#c8102e', roughness: 0.4 })],
    palo: () => [new THREE.CylinderGeometry(0.1, 0.13, 7.5, 6).translate(0, 3.75, 0), new THREE.MeshStandardMaterial({ color: '#6d6a63', roughness: 0.8 })],
    centralina: () => [new THREE.BoxGeometry(0.8, 1.15, 0.35).translate(0, 0.58, 0), new THREE.MeshStandardMaterial({ color: '#a9aca4', roughness: 0.7 })],
    cono: () => [new THREE.ConeGeometry(0.2, 0.7, 10).translate(0, 0.35, 0), new THREE.MeshStandardMaterial({ color: '#ff6a1a', roughness: 0.6 })],
    tombino: () => [new THREE.CircleGeometry(0.36, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3b3a38', roughness: 0.5, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 })],
    strisce: () => [new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: strisceTrama(), transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false })],
  }
  if (gruppi.has('semaforo')) gruppi.set('semaforo-luce', gruppi.get('semaforo')!)

  const col = new THREE.Color()
  for (const [k, lista] of gruppi) {
    let geo: THREE.BufferGeometry, mat: THREE.Material
    if (k.startsWith('segno:')) {
      const tipo = k.slice(6)
      // freccia lunga 4 m e larga 1, i segni trasversali 1 × 1 scalati sulla mezza strada
      geo = (tipo.startsWith('freccia') ? new THREE.PlaneGeometry(1.0, 4.0) : new THREE.PlaneGeometry(1, 1)).rotateX(-Math.PI / 2)
      mat = new THREE.MeshStandardMaterial({ map: segnoTrama(tipo), transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3 })
    } else if (k.startsWith('cartello:')) {
      const tipo = k.slice(9)
      geo = new THREE.PlaneGeometry(tipo === 'indicazione' ? 1.1 : 0.72, 0.72).translate(0, 2.15, 0)
      mat = new THREE.MeshStandardMaterial({ map: faccia(tipo), alphaTest: 0.5, roughness: 0.45 })
    } else {
      const f = forme[k]
      if (!f) continue
      ;[geo, mat] = f()
    }
    const im = new THREE.InstancedMesh(geo, mat, lista.length)
    lista.forEach((o, i) => { im.setMatrixAt(i, o.m); if (o.c) im.setColorAt(i, col.set(o.c)) })
    im.castShadow = !['strisce', 'tombino', 'semaforo-luce'].includes(k) && !k.startsWith('segno:')
    if (k === 'strisce' || k.startsWith('segno:')) im.renderOrder = 1
    scena.add(im)
  }
}

/** I lampioni veri, portati oltre le transenne; null se Mapillary non ne conosce abbastanza. */
export function lampioniVeri(pista: Pista, oggetti: Oggetto[]): { x: number; y: number; z: number; θ: number; s: number; lato: number }[] | null {
  const l = oggetti.filter((o) => o[0] === 'lampione')
  if (l.length < 12) return null
  const fuori: { x: number; y: number; z: number; θ: number; s: number; lato: number }[] = []
  for (const [, x0, z0] of l) {
    const p = pista.trova(x0, z0)
    const a = pista.a(p.s)
    const lato = Math.sign(p.d) || 1
    const d = lato * (a.w / 2 + 0.75)
    const rx = -a.tz, rz = a.tx
    const x = a.x + rx * d, z = a.z + rz * d
    const y = Math.abs(d) < a.w / 2 + 4 ? a.y + 0.16 : pista.quotaTerreno(x, z)
    // il braccio del lampione va verso la strada
    fuori.push({ x, y, z, θ: Math.atan2(-rx * lato, -rz * lato), s: p.s, lato })
  }
  // due lampioni a meno di 4 m sono lo stesso visto da due foto
  fuori.sort((a, b) => a.s - b.s)
  return fuori.filter((f, i) => !fuori.slice(Math.max(0, i - 4), i).some((g) => Math.hypot(g.x - f.x, g.z - f.z) < 4))
}
