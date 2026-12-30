// Il centro commerciale Le Meridiane (Largo Caleotto), sull'area della vecchia acciaieria: un anello attorno a una piazza
// tonda, alto 31 m dalla parte del lago e basso (due piani) verso la montagna. Le piante sono quelle di OpenStreetMap
// (via Overture, «La Meridiana», 10 e 2 piani), semplificate a mezzo metro; il rivestimento è come nelle foto di Mapillary:
// lastre grigio chiaro quasi senza finestre, poche feritoie di vetro, le vetrine al piano terra sotto una pensilina, e in
// cima i dischi bianchi delle meridiane girati verso sud ❓ (quanti e dove: a occhio sulle foto).
// In metri dal centro della pianta (x verso est, z verso sud, come nel gioco); la facciata del modello guarda +z.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

type P = [number, number]
const ALTA: P[] = [[-12.9, -36.3], [-16.1, -34.8], [-12.0, -26.2], [-13.1, -25.6], [-5.6, -12.1], [2.1, -15.6], [11.1, -15.7], [18.9, -12.3], [22.7, -8.9], [25.2, -5.3], [27.5, 1.4], [27.3, 9.2], [24.4, 16.1], [18.7, 21.9], [11.8, 25.0], [20.4, 48.5], [28.5, 44.9], [30.5, 47.6], [36.3, 42.1], [35.1, 39.8], [40.5, 34.8], [44.8, 29.3], [47.8, 23.8], [50.9, 14.5], [55.7, 15.8], [56.1, 6.2], [55.1, -0.8], [53.0, -8.0], [50.0, -14.5], [44.1, -22.9], [38.0, -28.8], [31.8, -33.1], [22.4, -37.5], [12.8, -39.7], [5.1, -40.1], [-2.8, -39.3]]
const BASSA: P[] = [[-13.1, -25.6], [-12.0, -26.2], [-16.1, -34.8], [-20.3, -40.9], [-31.7, -32.7], [-39.3, -23.7], [-44.2, -14.4], [-47.4, -3.3], [-48.1, 8.1], [-46.7, 17.3], [-42.8, 28.3], [-37.2, 37.1], [-31.6, 43.3], [-21.1, 51.0], [-15.5, 42.3], [-10.3, 45.1], [-8.4, 45.7], [-1.9, 26.9], [-7.5, 24.3], [-12.0, 20.7], [-15.8, 15.1], [-17.7, 9.6], [-17.9, 2.5], [-16.0, -4.2], [-12.7, -9.3], [-6.8, -14.2]]
/** due punti dentro le case del rilievo che questo modello sostituisce (lat, lon) */
export const MERIDIANE_TOGLI: [number, number][] = [[45.8541915, 9.3986033], [45.8541463, 9.397675]]
const H_ALTA = 31, H_BASSA = 6.2, VETRINE = 4.4
/** metri di muro per una ripetizione della trama, in largo e in alto */
const TL = 6, TA = 6.2

function trame() {
  const fai = (disegna: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d')!; disegna(g)
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
  }
  let seme = 7; const r = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  const lastre = fai((g) => {
    // lastre da 1,5 × 1,03 m (quattro per sei metri, sei per due piani), ognuna appena diversa, coi giunti scuri
    const pw = 512 / 4, ph = 512 / 6
    for (let j = 0; j < 6; j++) for (let i = 0; i < 4; i++) {
      const l = 208 + Math.floor(r() * 14); g.fillStyle = `rgb(${l},${l},${l - 4})`; g.fillRect(i * pw, j * ph, pw, ph)
      const sf = g.createLinearGradient(0, j * ph, 0, (j + 1) * ph); sf.addColorStop(0, 'rgba(255,255,255,0.06)'); sf.addColorStop(1, 'rgba(0,0,0,0.05)'); g.fillStyle = sf; g.fillRect(i * pw, j * ph, pw, ph)
    }
    g.fillStyle = 'rgba(70,70,72,0.75)'
    for (let i = 0; i <= 4; i++) g.fillRect(i * pw - 1.5, 0, 3, 512)
    for (let j = 0; j <= 6; j++) g.fillRect(0, j * ph - 1.5, 512, 3)
    // una feritoia di vetro per piano, alta e stretta, nella seconda colonna
    for (const y0 of [0, 256]) {
      g.fillStyle = '#29434a'; g.fillRect(pw * 1 + 10, y0 + 40, pw - 20, 170)
      const v = g.createLinearGradient(0, y0 + 40, 0, y0 + 210); v.addColorStop(0, 'rgba(190,225,235,0.45)'); v.addColorStop(0.5, 'rgba(120,160,175,0.1)'); v.addColorStop(1, 'rgba(190,225,235,0.3)')
      g.fillStyle = v; g.fillRect(pw * 1 + 10, y0 + 40, pw - 20, 170)
      g.fillStyle = '#9aa0a3'; g.fillRect(pw * 1 + 10, y0 + 122, pw - 20, 4)
    }
  })
  const vetrine = fai((g) => {
    // vetrine da 1,5 m coi montanti d'alluminio, il riflesso del cielo in alto e l'interno chiaro in basso
    const v = g.createLinearGradient(0, 0, 0, 512); v.addColorStop(0, '#5f8a96'); v.addColorStop(0.45, '#2c4950'); v.addColorStop(0.7, '#b9b3a2'); v.addColorStop(1, '#6d6a62')
    g.fillStyle = v; g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(255,255,255,0.08)'; g.beginPath(); g.moveTo(i * 128 + 20, 0); g.lineTo(i * 128 + 70, 0); g.lineTo(i * 128 + 10, 300); g.lineTo(i * 128 - 40, 300); g.fill() }
    g.fillStyle = '#c9cdd0'
    for (let i = 0; i <= 4; i++) g.fillRect(i * 128 - 4, 0, 8, 512)
    g.fillRect(0, 0, 512, 14); g.fillRect(0, 330, 512, 8); g.fillRect(0, 496, 512, 16)
  })
  return { lastre, vetrine }
}

/** Le pareti di una pianta, da y0 a y1, con le coordinate della trama in metri (u lungo il muro, v in altezza). */
function pareti(pts: P[], y0: number, y1: number, v0: number) {
  const P: number[] = [], U: number[] = []
  let s = 0
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, bz - az)
    const u0 = s / TL, u1 = (s + l) / TL, va = (y0 - v0) / TA, vb = (y1 - v0) / TA
    P.push(ax, y0, az, bx, y0, bz, bx, y1, bz, ax, y0, az, bx, y1, bz, ax, y1, az)
    U.push(u0, va, u1, va, u1, vb, u0, va, u1, vb, u0, vb)
    s += l
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals()
  return g
}
/** Il tetto piano (o una lastra orizzontale) sulla pianta, a quota y. */
function piano(pts: P[], y: number) {
  const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))))
  g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g.toNonIndexed()
}
/** La pianta allargata di `d` metri (la pensilina sporge, il parapetto rientra): spostando ogni vertice lungo la bisettrice. */
function allarga(pts: P[], d: number): P[] {
  let area = 0; for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; area += a[0] * b[1] - b[0] * a[1] }
  const s = area > 0 ? -1 : 1
  return pts.map((p, i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length]
    const n1 = [-(p[1] - a[1]), p[0] - a[0]], n2 = [-(b[1] - p[1]), b[0] - p[0]], l1 = Math.hypot(n1[0], n1[1]) || 1, l2 = Math.hypot(n2[0], n2[1]) || 1
    const nx = n1[0] / l1 + n2[0] / l2, nz = n1[1] / l1 + n2[1] / l2, l = Math.hypot(nx, nz) || 1
    return [p[0] + (s * d * nx) / l, p[1] + (s * d * nz) / l]
  })
}

export function meridiane() {
  const { lastre, vetrine } = trame()
  const mLastre = new THREE.MeshStandardMaterial({ map: lastre, roughness: 0.7, side: THREE.DoubleSide })
  const mVetrine = new THREE.MeshStandardMaterial({ map: vetrine, roughness: 0.25, metalness: 0.1, side: THREE.DoubleSide })
  const mTetto = new THREE.MeshStandardMaterial({ color: '#8d8f8c', roughness: 0.95, side: THREE.DoubleSide })
  const mBianco = new THREE.MeshStandardMaterial({ color: '#f3f2ec', roughness: 0.5, side: THREE.DoubleSide })
  const mAcciaio = new THREE.MeshStandardMaterial({ color: '#6f7479', roughness: 0.4, metalness: 0.6 })

  const muri = mergeGeometries([pareti(ALTA, VETRINE, H_ALTA, VETRINE), pareti(BASSA, VETRINE, H_BASSA, VETRINE)])
  const vetri = mergeGeometries([pareti(ALTA, 0, VETRINE, 0), pareti(BASSA, 0, VETRINE, 0)])
  for (const g of [vetri]) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setY(i, u.getY(i) * (TA / VETRINE)) } // una sola fila di vetrine alta quanto il piano terra
  // tetti, il parapetto un filo più alto e la pensilina sopra le vetrine
  const tetti = mergeGeometries([piano(allarga(ALTA, -0.25), H_ALTA - 0.3), piano(allarga(BASSA, -0.25), H_BASSA - 0.3)])
  const parapetto = mergeGeometries([pareti(allarga(ALTA, -0.25), H_ALTA - 0.3, H_ALTA + 0.9, 0), pareti(allarga(BASSA, -0.25), H_BASSA - 0.3, H_BASSA + 0.6, 0)])
  const pensilina = mergeGeometries([
    piano(allarga(ALTA, 1.6), VETRINE), piano(allarga(ALTA, 1.6), VETRINE + 0.35), pareti(allarga(ALTA, 1.6), VETRINE, VETRINE + 0.35, 0),
    piano(allarga(BASSA, 1.6), VETRINE), piano(allarga(BASSA, 1.6), VETRINE + 0.35), pareti(allarga(BASSA, 1.6), VETRINE, VETRINE + 0.35, 0),
  ])
  // le meridiane: dischi bianchi su un'asta, girati a sud e inclinati come il quadrante di un orologio solare
  const dischi: THREE.BufferGeometry[] = [], aste: THREE.BufferGeometry[] = []
  for (const [x, z, r] of [[38, -18, 2.6], [50, 4, 2.2], [34, 32, 2.4]] as [number, number, number][]) {
    const d = new THREE.CylinderGeometry(r, r, 0.18, 28); d.rotateX(Math.PI / 2 - 0.42); d.translate(x, H_ALTA + 1 + r, z + 0.6); dischi.push(d)
    // lo gnomone: l'asta che fa l'ombra sul disco
    const gn = new THREE.CylinderGeometry(0.06, 0.06, r * 1.3, 6); gn.rotateX(0.75); gn.translate(x, H_ALTA + 1 + r, z + 1.1); aste.push(gn)
    const p = new THREE.CylinderGeometry(0.12, 0.12, r + 1, 8); p.translate(x, H_ALTA + (r + 1) / 2, z); aste.push(p)
  }

  const costruisci = (vicino: boolean) => {
    const g = new THREE.Group()
    g.add(new THREE.Mesh(muri, mLastre), new THREE.Mesh(vetri, mVetrine), new THREE.Mesh(tetti, mTetto), new THREE.Mesh(parapetto, mLastre))
    if (vicino) g.add(new THREE.Mesh(pensilina, mBianco), new THREE.Mesh(mergeGeometries(aste), mAcciaio))
    g.add(new THREE.Mesh(mergeGeometries(dischi), mBianco))
    return g
  }
  const g = new THREE.Group()
  for (const nome of ['vicino', 'lontano'] as const) { const m = costruisci(nome === 'vicino'); m.name = nome; g.add(m) }
  return g
}
