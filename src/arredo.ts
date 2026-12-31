// L'arredo vero delle strade: lampioni, cartelli, semafori, strisce pedonali, insegne,
// panchine… nella posizione in cui Mapillary li ha riconosciuti nelle foto di strada
// (scripts/strade-mapillary.py → public/piste/arredo.json, dati © Mapillary CC BY-SA 4.0).
// Le forme sono semplici e uguali per tutti gli oggetti dello stesso tipo: poche chiamate di disegno.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { caricaSegni, type Pista } from './pista'
import { caricaAlberi, caricaBattelli, caricaElettrodotti, caricaLocali, caricaOsm } from './recinti'

/** [tipo, x, z, angolo verso cui guarda (o null)] */
export type Oggetto = [string, number, number, number | null]

let arredo: Promise<Record<string, Oggetto[]>> | null = null, fontane: Promise<Record<string, Oggetto[]>> | null = null
export async function caricaArredo(tappa: string): Promise<Oggetto[]> {
  arredo ??= fetch('./piste/arredo.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  // le fontanelle e le fontane vere, da OpenStreetMap via Overture (scripts/fontanelle.py)
  fontane ??= fetch('./piste/fontane.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
  const tutti = [...((await arredo)[tappa] ?? []), ...((await fontane)[tappa] ?? [])]
  // idranti, panchine, cestini e fermate segnati in OpenStreetMap: restano dove sono davvero (scripts/arredo-osm.py)
  const base = (t: string) => t.replace('-pietra', '')
  const [osm] = await Promise.all([caricaOsm(tappa), caricaAlberi(), caricaElettrodotti(), caricaBattelli(), caricaLocali()])
  for (const [t, x, z] of osm.punti)
    // i lampioni di OpenStreetMap sono al loro posto: li monta la scena insieme a quelli visti da Mapillary
    if (t === 'lampione') { if (!tutti.some((o) => o[0] === 'lampione' && Math.hypot(o[1] - x, o[2] - z) < 6)) tutti.push(['lampione-osm', x, z, null]) }
    else if (!tutti.some((o) => base(o[0]) === base(t) && Math.hypot(o[1] - x, o[2] - z) < 6)) tutti.push([`osm:${t}`, x, z, null])
  // gli attraversamenti pedonali segnati in OpenStreetMap, dove le foto di Mapillary non li avevano visti
  const viste = tutti.filter((o) => o[0] === 'strisce')
  for (const [x, z] of (await caricaSegni(tappa)).strisce) if (!viste.some((o) => Math.hypot(o[1] - x, o[2] - z) < 9)) tutti.push(['strisce', x, z, null])
  return tutti
}

/** Il cartello della palina: bianco col bordo blu e la scritta BUS. */
function fermataTrama(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#0b4ea2'; g.fillRect(0, 0, 128, 128)
  g.fillStyle = '#f8f7f3'; g.fillRect(8, 8, 112, 112)
  g.fillStyle = '#0b4ea2'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.fillText('BUS', 64, 78)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return t
}

// ---------------------------------------------------------------- facce dei cartelli (codice della strada italiano)
const ROSSO = '#c1121f', BLU = '#0b4ea2', BIANCO = '#f8f7f3', NERO = '#15171a'
type G = CanvasRenderingContext2D

/** Un pedone che cammina, come nel cartello vero: testa, busto, braccia e gambe in passo. `k` = scala, (x, y) = bacino. */
function pedone(g: G, x: number, y: number, k: number) {
  g.strokeStyle = g.fillStyle = NERO; g.lineCap = g.lineJoin = 'round'
  g.beginPath(); g.arc(x + 3 * k, y - 38 * k, 6.5 * k, 0, Math.PI * 2); g.fill()
  const linea = (w: number, ...pts: number[][]) => { g.lineWidth = w * k; g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(x + a * k, y + b * k) : g.moveTo(x + a * k, y + b * k))); g.stroke() }
  linea(11, [1, -24], [0, -4]); linea(5.5, [2, -26], [13, -15], [19, -17]); linea(5.5, [0, -26], [-10, -14], [-12, -6])
  linea(7, [1, -2], [9, 13], [8, 30], [13, 31]); linea(7, [-1, -2], [-6, 14], [-17, 27], [-14, 30])
}

/** Facce a 256 punti, con i bordi e le proporzioni dei segnali veri. */
function faccia(tipo: string): THREE.CanvasTexture {
  const c = document.createElement('canvas'), larga = tipo === 'indicazione'
  c.width = larga ? 512 : 256; c.height = larga ? 128 : 256
  const g = c.getContext('2d')!
  const cerchio = (r: number, col: string) => { g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.fillStyle = col; g.fill() }
  const tondo = (pts: number[][], r: number, col: string) => { // poligono con gli angoli smussati
    g.beginPath(); const n = pts.length, m = (a: number[], b: number[]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
    g.moveTo(...(m(pts[n - 1], pts[0]) as [number, number])); pts.forEach((p, i) => { const q = m(p, pts[(i + 1) % n]); g.arcTo(p[0], p[1], q[0], q[1], r) }); g.closePath(); g.fillStyle = col; g.fill()
  }
  const poligono = (pts: number[][], col: string) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fillStyle = col; g.fill() }
  const quadro = (col: string) => { g.fillStyle = BIANCO; g.beginPath(); g.roundRect(8, 8, 240, 240, 20); g.fill(); g.fillStyle = col; g.beginPath(); g.roundRect(15, 15, 226, 226, 14); g.fill() }
  const scritta = (s: string, corpo: number, col: string, x = 128, y = 132) => { g.fillStyle = col; g.font = `700 ${corpo}px 'Barlow Condensed', 'Arial Narrow', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y) }
  const freccia = (x: number, y: number, lunga: number, gira: number, col: string, k = 1) => { // punta in avanti lungo «gira»
    g.save(); g.translate(x, y); g.rotate(gira); g.scale(k, k); poligono([[-lunga / 2, -11], [lunga / 2 - 38, -11], [lunga / 2 - 38, -36], [lunga / 2, 0], [lunga / 2 - 38, 36], [lunga / 2 - 38, 11], [-lunga / 2, 11]], col); g.restore()
  }
  switch (tipo) {
    case 'precedenza':
      tondo([[2, 22], [254, 22], [128, 244]], 20, BIANCO); tondo([[12, 28], [244, 28], [128, 233]], 16, ROSSO); tondo([[52, 51], [204, 51], [128, 186]], 6, BIANCO); break
    case 'pericolo':
      tondo([[128, 10], [254, 234], [2, 234]], 20, BIANCO); tondo([[128, 21], [244, 228], [12, 228]], 16, ROSSO); tondo([[128, 70], [204, 205], [52, 205]], 6, BIANCO)
      poligono([[118, 108], [138, 108], [134, 166], [122, 166]], NERO); g.beginPath(); g.arc(128, 184, 10, 0, Math.PI * 2); g.fill(); break
    case 'stop': {
      const ott = (r: number) => Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + (i * Math.PI) / 4; return [128 + Math.cos(a) * r, 128 + Math.sin(a) * r] })
      poligono(ott(126), BIANCO); poligono(ott(116), ROSSO); scritta('STOP', 96, BIANCO); break
    }
    case 'senso-vietato':
      cerchio(122, BIANCO); cerchio(116, ROSSO); g.fillStyle = BIANCO; g.fillRect(38, 108, 180, 40); break
    case 'sosta':
      cerchio(122, BIANCO); cerchio(116, ROSSO); cerchio(92, BLU); g.strokeStyle = ROSSO; g.lineWidth = 22; g.beginPath(); g.moveTo(62, 62); g.lineTo(194, 194); g.stroke(); break
    case 'divieto': // il più comune in città
      cerchio(122, BIANCO); cerchio(116, ROSSO); cerchio(88, BIANCO); scritta('30', 128, NERO, 128, 136); break
    case 'obbligo':
      cerchio(122, BIANCO); cerchio(115, BLU); freccia(128, 128, 150, Math.PI / 4, BIANCO, 1.15); break
    case 'pedoni':
      quadro(BLU); tondo([[128, 32], [232, 216], [24, 216]], 6, BIANCO); pedone(g, 126, 156, 1.35)
      g.fillStyle = NERO; for (let i = 0; i < 5; i++) poligono([[60 + i * 30, 202], [74 + i * 30, 202], [70 + i * 31, 212], [53 + i * 31, 212]], NERO); break
    case 'parcheggio':
      quadro(BLU); scritta('P', 214, BIANCO, 128, 142); break
    case 'indicazione':
      poligono([[4, 8], [440, 8], [508, 64], [440, 120], [4, 120]], NERO); poligono([[11, 15], [437, 15], [497, 64], [437, 113], [11, 113]], BIANCO); scritta('CENTRO', 92, NERO, 226, 70); break
    default: // strada a senso unico
      quadro(BLU); freccia(128, 128, 188, -Math.PI / 2, BIANCO, 1.1)
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** Il cartello: da davanti la faccia, da dietro la lamiera zincata con la stessa sagoma. */
function lamiera(tipo: string) {
  const m = new THREE.MeshStandardMaterial({ map: faccia(tipo), alphaTest: 0.5, roughness: 0.45, side: THREE.DoubleSide })
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = vec3(0.36, 0.38, 0.39);') }
  m.customProgramCacheKey = () => 'lamiera'
  return m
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
  const cartelli: { x: number; z: number }[] = []
  for (const [tipo, x0, z0, ang] of oggetti) {
    if (tipo === 'lampione' || tipo === 'lampione-osm') continue // i lampioni li disegna la scena, con le bandierine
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
    if (tipo === 'vasca') {
      // la fontana della piazza resta dov'è davvero (OpenStreetMap è preciso al metro), purché non sia sulla strada
      if (Math.abs(p.d) < mezza + 3 || pista.sullaStrada(x0, z0)) continue
      metti('vasca', new THREE.Matrix4().makeTranslation(x0, pista.quotaTerreno(x0, z0) - 0.05, z0))
      metti('vasca-acqua', new THREE.Matrix4().makeTranslation(x0, pista.quotaTerreno(x0, z0) - 0.05, z0))
      continue
    }
    if (tipo.startsWith('osm:')) {
      // OpenStreetMap è preciso al metro: al suo posto, girato verso la strada; spinto sul marciapiede se cadrebbe in carreggiata
      const fuori = Math.abs(p.d) - mezza, d = lato * Math.max(Math.abs(p.d), mezza + 0.9)
      const x = fuori < 0.9 ? a.x + rx * d : x0, z = fuori < 0.9 ? a.z + rz * d : z0
      if (pista.sullaStrada(x, z)) continue
      const y = Math.max(Math.abs(d) < mezza + 3 ? a.y + 0.16 : -1e9, pista.quotaTerreno(x, z))
      metti(tipo.slice(4), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(su, Math.atan2(-rx * lato, -rz * lato)), new THREE.Vector3(1, 1, 1)))
      continue
    }
    // le cose in piedi stanno sul marciapiede, oltre le transenne: Mapillary sbaglia la posizione
    // di qualche metro e lontano dalla strada finirebbero dentro le case
    const d = lato * (tipo === 'insegna' ? mezza + 2.0 : mezza + 0.75 + (n++ % 3) * 0.25)
    const x = a.x + rx * d, z = a.z + rz * d
    if (pista.sullaStrada(x, z)) continue
    if (CARTELLI.has(tipo) || tipo === 'retro') { // lo stesso cartello visto da più foto: ne basta uno
      if (cartelli.some((c) => Math.hypot(c.x - x, c.z - z) < 2.2)) continue
      cartelli.push({ x, z })
    }
    const y = Math.abs(d) < mezza + 4 ? a.y + 0.16 : pista.quotaTerreno(x, z)
    // verso la strada (per insegne, panchine…), oppure la direzione vera del cartello
    const versoStrada = Math.atan2(-rx * lato, -rz * lato)
    const θ = CARTELLI.has(tipo) || tipo === 'retro' || tipo === 'semaforo' ? (ang ?? Math.atan2(-a.tx, -a.tz)) : versoStrada
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(su, θ), new THREE.Vector3(1, 1, 1))
    if (CARTELLI.has(tipo) || tipo === 'retro') {
      metti('palo-cartello', m)
      metti(tipo === 'retro' ? 'retro' : `cartello:${tipo}`, m)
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
    // l'idrante a colonna: base a flangia, fusto, due bocche laterali col tappo e la cupola in cima
    idrante: () => [mergeGeometries([
      new THREE.CylinderGeometry(0.17, 0.19, 0.08, 10).translate(0, 0.04, 0),
      new THREE.CylinderGeometry(0.11, 0.12, 0.72, 10).translate(0, 0.44, 0),
      new THREE.CylinderGeometry(0.135, 0.135, 0.06, 10).translate(0, 0.8, 0),
      new THREE.SphereGeometry(0.11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.83, 0),
      new THREE.CylinderGeometry(0.05, 0.05, 0.32, 8).rotateZ(Math.PI / 2).translate(0, 0.6, 0),
      new THREE.CylinderGeometry(0.065, 0.065, 0.04, 8).rotateZ(Math.PI / 2).translate(0.17, 0.6, 0),
      new THREE.CylinderGeometry(0.065, 0.065, 0.04, 8).rotateZ(Math.PI / 2).translate(-0.17, 0.6, 0),
    ].map((g) => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: '#b3261e', roughness: 0.5 })],
    // la panchina di pietra (o di cemento) senza schienale dei giardini e dei lungolago
    'panchina-pietra': () => [mergeGeometries([
      new THREE.BoxGeometry(1.8, 0.12, 0.5).translate(0, 0.42, 0),
      new THREE.BoxGeometry(0.3, 0.36, 0.42).translate(-0.62, 0.18, 0),
      new THREE.BoxGeometry(0.3, 0.36, 0.42).translate(0.62, 0.18, 0),
    ].map((g) => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: '#b9b4a8', roughness: 0.9 })],
    // la palina della fermata: palo e cartello bianco col bordo blu e la scritta BUS (canvas, niente marchi)
    fermata: () => [new THREE.BoxGeometry(0.45, 0.6, 0.03).translate(0, 2.35, 0.05), new THREE.MeshStandardMaterial({ map: fermataTrama(), roughness: 0.5 })],
    'palo-fermata': () => [new THREE.CylinderGeometry(0.035, 0.035, 2.7, 6).translate(0, 1.35, 0), grigio],
    // la pensilina dove OpenStreetMap la segna: telaio grigio, tetto, vetro sul retro e la panca
    pensilina: () => [mergeGeometries([
      ...[-1.45, 1.45].flatMap((x) => [new THREE.BoxGeometry(0.08, 2.4, 0.08).translate(x, 1.2, -0.65), new THREE.BoxGeometry(0.08, 2.4, 0.08).translate(x, 1.2, 0.55)]),
      new THREE.BoxGeometry(3.2, 0.1, 1.5).translate(0, 2.45, -0.05),
      new THREE.BoxGeometry(2.4, 0.05, 0.35).translate(0, 0.48, -0.45),
    ].map((g) => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: '#7d858a', roughness: 0.45, metalness: 0.6 })],
    'pensilina-vetro': () => [new THREE.BoxGeometry(2.9, 2.0, 0.02).translate(0, 1.25, -0.66), new THREE.MeshStandardMaterial({ color: '#c8dde3', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.32 })],
    // la fontanella di ghisa verde, colonna con la bocca e la griglia per terra
    fontanella: () => [mergeGeometries([
      new THREE.CylinderGeometry(0.2, 0.24, 0.12, 12).translate(0, 0.06, 0),
      new THREE.CylinderGeometry(0.13, 0.16, 0.95, 12).translate(0, 0.55, 0),
      new THREE.CylinderGeometry(0.17, 0.13, 0.12, 12).translate(0, 1.07, 0),
      new THREE.SphereGeometry(0.11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.13, 0),
      new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6).rotateX(Math.PI / 2).translate(0, 0.86, 0.2),
      new THREE.BoxGeometry(0.4, 0.03, 0.36).translate(0, 0.015, 0.3),
    ].map((g) => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: '#2c4434', roughness: 0.45, metalness: 0.5 })],
    // la fontana in piazza: vasca tonda di pietra e la colonnina in mezzo
    vasca: () => [mergeGeometries([
      new THREE.CylinderGeometry(1.7, 1.8, 0.6, 28, 1, true).translate(0, 0.3, 0),
      new THREE.CylinderGeometry(1.45, 1.45, 0.6, 28, 1, true).translate(0, 0.3, 0),
      new THREE.RingGeometry(1.45, 1.7, 28).rotateX(-Math.PI / 2).translate(0, 0.6, 0),
      new THREE.CylinderGeometry(0.22, 0.3, 1.3, 12).translate(0, 0.65, 0),
      new THREE.CylinderGeometry(0.5, 0.2, 0.18, 14).translate(0, 1.32, 0),
    ].map((g) => g.toNonIndexed())), new THREE.MeshStandardMaterial({ color: '#c9c2b2', roughness: 0.85, side: THREE.DoubleSide })],
    'vasca-acqua': () => [new THREE.CircleGeometry(1.45, 28).rotateX(-Math.PI / 2).translate(0, 0.45, 0), new THREE.MeshStandardMaterial({ color: '#4f7d86', roughness: 0.08, metalness: 0.2 })],
    buca: () => [new THREE.BoxGeometry(0.42, 0.55, 0.28).translate(0, 1.1, 0), new THREE.MeshStandardMaterial({ color: '#c8102e', roughness: 0.4 })],
    palo: () => [new THREE.CylinderGeometry(0.1, 0.13, 7.5, 6).translate(0, 3.75, 0), new THREE.MeshStandardMaterial({ color: '#6d6a63', roughness: 0.8 })],
    centralina: () => [new THREE.BoxGeometry(0.8, 1.15, 0.35).translate(0, 0.58, 0), new THREE.MeshStandardMaterial({ color: '#a9aca4', roughness: 0.7 })],
    cono: () => [new THREE.ConeGeometry(0.2, 0.7, 10).translate(0, 0.35, 0), new THREE.MeshStandardMaterial({ color: '#ff6a1a', roughness: 0.6 })],
    tombino: () => [new THREE.CircleGeometry(0.36, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3b3a38', roughness: 0.5, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 })],
    strisce: () => [new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: strisceTrama(), transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false })],
  }
  if (gruppi.has('semaforo')) gruppi.set('semaforo-luce', gruppi.get('semaforo')!)
  if (gruppi.has('pensilina')) gruppi.set('pensilina-vetro', gruppi.get('pensilina')!)
  if (gruppi.has('fermata')) gruppi.set('palo-fermata', gruppi.get('fermata')!)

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
      geo = (tipo === 'indicazione' ? new THREE.PlaneGeometry(1.5, 0.375) : new THREE.PlaneGeometry(0.76, 0.76)).translate(0, 2.2, 0.05)
      mat = lamiera(tipo)
    } else {
      const f = forme[k]
      if (!f) continue
      ;[geo, mat] = f()
    }
    const im = new THREE.InstancedMesh(geo, mat, lista.length)
    lista.forEach((o, i) => { im.setMatrixAt(i, o.m); if (o.c) im.setColorAt(i, col.set(o.c)) })
    im.name = k.startsWith('cartello:') || k === 'fontanella' || k === 'vasca' ? k : ''
    im.castShadow = !['strisce', 'tombino', 'semaforo-luce', 'vasca-acqua'].includes(k) && !k.startsWith('segno:')
    if (k === 'strisce' || k.startsWith('segno:')) im.renderOrder = 1
    scena.add(im)
  }
}

/** I lampioni veri, portati oltre le transenne; null se Mapillary non ne conosce abbastanza. */
export function lampioniVeri(pista: Pista, oggetti: Oggetto[]): { x: number; y: number; z: number; θ: number; s: number; lato: number }[] | null {
  const l = oggetti.filter((o) => o[0] === 'lampione' || o[0] === 'lampione-osm')
  if (l.length < 12) return null
  const fuori: { x: number; y: number; z: number; θ: number; s: number; lato: number }[] = []
  for (const [tipo, x0, z0] of l) {
    const p = pista.trova(x0, z0)
    const a = pista.a(p.s)
    const lato = Math.sign(p.d) || 1
    const rx = -a.tz, rz = a.tx
    // Mapillary sbaglia di qualche metro: al bordo della strada. OpenStreetMap è preciso: resta dov'è,
    // purché non sia in carreggiata (allora sul bordo anche lui)
    const vicino = tipo === 'lampione' || Math.abs(p.d) < a.w / 2 + 0.75
    const d = vicino ? lato * (a.w / 2 + 0.75) : p.d
    const x = vicino ? a.x + rx * d : x0, z = vicino ? a.z + rz * d : z0
    if (pista.sullaStrada(x, z)) continue
    const y = Math.abs(d) < a.w / 2 + 4 ? a.y + 0.16 : pista.quotaTerreno(x, z)
    // il braccio del lampione va verso la strada
    fuori.push({ x, y, z, θ: Math.atan2(-rx * lato, -rz * lato), s: p.s, lato })
  }
  // due lampioni a meno di 4 m sono lo stesso visto da due foto
  fuori.sort((a, b) => a.s - b.s)
  return fuori.filter((f, i) => !fuori.slice(Math.max(0, i - 4), i).some((g) => Math.hypot(g.x - f.x, g.z - f.z) < 4))
}
