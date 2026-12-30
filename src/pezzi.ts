// I pezzi vinti (premi.ts) messi sull'auto in 3D: la tinta dei cerchi va nello shader delle ruote (auto.ts), la luce sotto è una
// macchia di colore sommata alla strada, gli oggetti sul tetto sono costruiti qui.

import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { AUTO, numera, type ModelloAuto } from './auto'
import { matitone } from './matitone'
import { ARCOBALENO, coloreOra, numeroMio, type Montati } from './premi'

const tinto = (g: THREE.BufferGeometry, colore: string) => {
  const x = g.index ? g.toNonIndexed() : g, c = new THREE.Color(colore), n = x.attributes.position.count, a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3)
  x.setAttribute('color', new THREE.BufferAttribute(a, 3)); x.deleteAttribute('uv')
  return x
}
const cassa = (x: number, y: number, z: number, w: number, h: number, l: number, c: string) => tinto(new THREE.BoxGeometry(w, h, l).translate(x, y, z), c)
const tornito = (p: [number, number][], c: string, n = 20) => tinto(new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n), c)

/** Lo scafo della Lucia: sezioni a U che si stringono a prua e a poppa. `s` = quanto è grande (l'interno è un po' più piccolo). */
function scafo(s: number, c: string) {
  const g = new THREE.PlaneGeometry(1, 1, 10, 16), p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, t = p.getY(i) * 2, w = 0.27 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 2.6)), 0.75) * s, a = u * Math.PI / 2, punta = 0.13 * t * t
    p.setXYZ(i, Math.sin(a) * w, 0.24 + punta - Math.cos(a) * (0.2 + punta * 0.55) * s, t * 0.72 * s)
  }
  g.computeVertexNormals()
  return tinto(g, c)
}
const OGGETTI: Record<string, () => THREE.BufferGeometry[]> = {
  lucia: () => [scafo(1, '#6b3d1e'), scafo(0.94, '#a8703c'), ...[-0.3, 0, 0.3].map((z) => tinto(new THREE.TorusGeometry(0.27, 0.014, 6, 18, Math.PI).scale(z ? 0.92 : 1, 1.35, 1).translate(0, 0.24, z), '#d8b070')),
    ...[-0.34, 0.34].map((z) => cassa(0, 0.21, z, 0.42, 0.02, 0.09, '#8a5528')), cassa(0, 0.03, 0.36, 0.62, 0.04, 0.05, '#17191d'), cassa(0, 0.03, -0.36, 0.62, 0.04, 0.05, '#17191d')],
  incudine: () => [cassa(0, 0.05, 0, 0.3, 0.1, 0.4, '#30343a'), cassa(0, 0.17, 0, 0.15, 0.16, 0.22, '#3a3f46'), cassa(0, 0.31, -0.04, 0.2, 0.13, 0.5, '#4a5058'), cassa(0, 0.38, -0.04, 0.19, 0.015, 0.48, '#9aa2ab'),
    tinto(new THREE.ConeGeometry(0.085, 0.34, 14).rotateX(Math.PI / 2).translate(0, 0.315, 0.38), '#4a5058')],
  sci: () => [...[-0.3, 0.3].map((z) => cassa(0, 0.05, z, 0.95, 0.045, 0.05, '#17191d')), ...[[-0.3, '#e4101f'], [-0.17, '#e4101f'], [0.17, '#00a8e8'], [0.3, '#00a8e8']].flatMap(([x, c]) => [cassa(x as number, 0.095, -0.03, 0.09, 0.02, 1.5, c as string),
    tinto(new THREE.BoxGeometry(0.085, 0.02, 0.2).rotateX(-0.55).translate(x as number, 0.147, 0.795), c as string), cassa(x as number, 0.125, -0.08, 0.07, 0.05, 0.26, '#20242a')]), ...[-0.03, 0.03].map((x) => tinto(new THREE.CylinderGeometry(0.011, 0.011, 1.25, 6).rotateX(Math.PI / 2).translate(x, 0.1, 0), '#c9ced4'))],
  polenta: () => [tornito([[0, 0.02], [0.2, 0.03], [0.29, 0.12], [0.31, 0.26], [0.34, 0.3], [0.33, 0.31], [0.29, 0.27]], '#b4622a', 26), tornito([[0.3, 0.26], [0.24, 0.32], [0.12, 0.36], [0, 0.37]], '#ffc21a', 26),
    tinto(new THREE.CylinderGeometry(0.018, 0.024, 0.62, 8).translate(0, 0.31, 0).rotateZ(-0.5).translate(0.02, 0.26, 0), '#c89a5c'), tinto(new THREE.TorusGeometry(0.33, 0.012, 6, 20, Math.PI).rotateX(-1.15).translate(0, 0.28, 0), '#2a2d33')],
  agone: () => {
    const corpo = new THREE.SphereGeometry(1, 20, 14), p = corpo.attributes.position
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i), k = 1 - 0.35 * Math.max(0, -z); p.setXYZ(i, p.getX(i) * 0.1 * k, p.getY(i) * 0.19 * k, z * 0.58) }
    corpo.computeVertexNormals()
    const g = tinto(corpo.translate(0, 0.25, 0), '#c8d4dc'), c = g.attributes.color, q = g.attributes.position, su = new THREE.Color('#2f6f8c')
    for (let i = 0; i < c.count; i++) if (q.getY(i) > 0.31) c.setXYZ(i, su.r, su.g, su.b)
    const pinna = (pts: [number, number][], col: string) => tinto(new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y))), { depth: 0.02, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.01, 0, 0), col)
    return [g, pinna([[-0.5, 0.25], [-0.8, 0.46], [-0.72, 0.25], [-0.8, 0.05]], '#2f6f8c'), pinna([[0.12, 0.42], [-0.02, 0.55], [-0.16, 0.41]], '#2f6f8c'), pinna([[0.02, 0.09], [-0.1, -0.01], [-0.16, 0.11]], '#8fa6b2'),
      ...[-1, 1].flatMap((s) => [tinto(new THREE.SphereGeometry(0.032, 10, 8).translate(s * 0.066, 0.29, 0.4), '#f4f4f0'), tinto(new THREE.SphereGeometry(0.02, 8, 6).translate(s * 0.09, 0.29, 0.405), '#111318')]), cassa(0, 0.03, 0, 0.16, 0.06, 0.34, '#17191d')]
  },
  forbici: () => [...[-1, 1].flatMap((s) => {
    const lama = new THREE.ExtrudeGeometry(new THREE.Shape([[-0.045, 0], [0.045, 0], [0.012, 0.78], [-0.03, 0.7]].map(([x, y]) => new THREE.Vector2(x * s, y))), { depth: 0.018, bevelEnabled: false })
    const metti = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2).translate(0, 0.1 + s * 0.012, 0).rotateY(s * 0.3)
    return [tinto(metti(lama), '#d5dbe0'), tinto(metti(new THREE.CapsuleGeometry(0.026, 0.24, 4, 8).translate(0, -0.13, 0.01)), '#e4101f'), tinto(metti(new THREE.TorusGeometry(0.115, 0.03, 8, 22).translate(s * -0.03, -0.38, 0.01)), '#e4101f')]
  }), tinto(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 12).translate(0, 0.1, 0), '#6a7178'), cassa(0, 0.03, 0.3, 0.6, 0.05, 0.05, '#17191d'), cassa(0, 0.03, -0.25, 0.6, 0.05, 0.05, '#17191d')],
  libro: () => [cassa(0, 0.035, 0, 0.62, 0.03, 0.84, '#7d1128'), cassa(0.01, 0.13, 0, 0.58, 0.16, 0.79, '#efe6cf'), cassa(0, 0.225, 0, 0.62, 0.03, 0.84, '#7d1128'), cassa(-0.305, 0.13, 0, 0.03, 0.2, 0.84, '#7d1128'),
    cassa(0, 0.243, 0.2, 0.4, 0.008, 0.05, '#d9a21b'), cassa(0, 0.243, 0.1, 0.3, 0.008, 0.035, '#d9a21b'), tinto(new THREE.TorusGeometry(0.1, 0.012, 6, 20).rotateX(Math.PI / 2).translate(0, 0.243, -0.16), '#d9a21b'), cassa(0.16, 0.15, -0.45, 0.05, 0.012, 0.14, '#e4101f')],
  salvagente: () => { const g = tinto(new THREE.TorusGeometry(0.33, 0.105, 14, 40).rotateX(Math.PI / 2).translate(0, 0.11, 0), '#f4f4f0'), q = g.attributes.position, c = g.attributes.color, r = new THREE.Color('#e4101f')
    for (let i = 0; i < q.count; i += 3) { const a = Math.atan2(q.getZ(i) + q.getZ(i + 1) + q.getZ(i + 2), q.getX(i) + q.getX(i + 1) + q.getX(i + 2)); if (Math.floor((a / Math.PI + 1) * 4 + 0.25) % 2) for (let k = 0; k < 3; k++) c.setXYZ(i + k, r.r, r.g, r.b) }
    return [g] },
  coppa: () => [cassa(0, 0.06, 0, 0.3, 0.12, 0.3, '#17191d'), tornito([[0, 0.12], [0.12, 0.12], [0.11, 0.16], [0.035, 0.2], [0.03, 0.3], [0.09, 0.35], [0.19, 0.46], [0.22, 0.64], [0.235, 0.66], [0.21, 0.66], [0.17, 0.48], [0, 0.42]], '#e0a91e', 26),
    ...[-1, 1].map((s) => tinto(new THREE.TorusGeometry(0.1, 0.02, 8, 18, Math.PI * 1.15).rotateZ(-Math.PI / 2 - 0.2).scale(s, 1, 1).translate(s * 0.2, 0.54, 0), '#e0a91e'))],
}
const MATERIA = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide })
const fatti = new Map<string, THREE.Object3D>()
/** Un oggetto si costruisce una volta sola; le copie dividono forma e materiale. */
function oggetto(id: string): THREE.Object3D | null {
  if (!fatti.has(id)) {
    if (id === 'matitone') {
      const v = matitone().getObjectByName('vicino') as THREE.Mesh; v.scale.setScalar(0.0105); v.name = ''
      fatti.set(id, v)
    } else if (OGGETTI[id]) { const g = mergeGeometries(OGGETTI[id]()); if (g) fatti.set(id, new THREE.Mesh(g, MATERIA)) }
    const o = fatti.get(id); if (o) o.castShadow = o.receiveShadow = true
  }
  return fatti.get(id)?.clone() ?? null
}

const tetti = new Map<string, number>()
/** L'altezza del tetto dove si appoggia l'oggetto: si misura sulla scocca vera, una volta per auto. */
function altezzaTetto(m: ModelloAuto, z: number): number | null {
  if (tetti.has(m.forma)) return tetti.get(m.forma)!
  const s = m.scocca.children.find((o) => (o as THREE.Mesh).material === m.carrozzeria) as THREE.Mesh | undefined
  if (!s) return null
  const raggio = new THREE.Raycaster(), su = new THREE.Vector3(), giù = new THREE.Vector3(0, -1, 0), prova = new THREE.Mesh(s.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }))
  const alti = [[0, 0], [0.16, 0.2], [-0.16, 0.2], [0.16, -0.2], [-0.16, -0.2]].map(([x, dz]) => { raggio.set(su.set(x, 6, z + dz), giù); return raggio.intersectObject(prova)[0]?.point.y ?? 0 }).sort((a, b) => b - a)
  const y = alti[1] || m.misure.H * 0.95
  tetti.set(m.forma, y)
  return y
}

let alone: THREE.CanvasTexture | null = null
function tramaAlone() {
  if (alone) return alone
  const c = document.createElement('canvas'); c.width = 64; c.height = 128
  const x = c.getContext('2d')!; x.filter = 'blur(9px)'; x.fillStyle = '#fff'; x.fillRect(16, 20, 32, 88)
  // dove il filtro non c'è (Safari) resta un rettangolo: allora la sfumatura si fa a mano
  if (x.filter !== 'blur(9px)') {
    const d = x.createImageData(64, 128)
    for (let j = 0; j < 128; j++) for (let i = 0; i < 64; i++) { const u = Math.max(0, Math.abs(i - 31.5) - 12) / 19, v = Math.max(0, Math.abs(j - 63.5) - 38) / 25, k = Math.max(0, 1 - Math.hypot(u, v)); d.data.set([255, 255, 255, 255 * k * k * (3 - 2 * k)], (j * 64 + i) * 4) }
    x.putImageData(d, 0, 0)
  }
  return (alone = new THREE.CanvasTexture(c))
}

/** Mette sull'auto quello che c'è in `p` e toglie il resto. Si può chiamare quante volte si vuole. */
export function monta(m: ModelloAuto, p: Montati, numero = numeroMio()) {
  const c = p.cerchi && new THREE.Color(coloreOra(p.cerchi.valore)), n = p.neon && new THREE.Color(p.neon.valore === ARCOBALENO ? '#fff' : p.neon.valore)
  m.aspetto.neon.value.set(n?.r ?? 0, n?.g ?? 0, n?.b ?? 0, !n ? 0 : p.neon!.valore === ARCOBALENO ? 2 : 1)
  m.aspetto.arcobaleno = { cerchi: p.cerchi?.valore === ARCOBALENO, luci: p.luci?.valore === ARCOBALENO }
  m.aspetto.cerchi.value.set(c?.r ?? 0, c?.g ?? 0, c?.b ?? 0, c ? 1 : 0)
  const v = p.vernice ? ['opaca', 'metallizzata', 'cangiante', 'cromata', 'sfumata'].indexOf(p.vernice.valore) + 1 : 0, base = m.carrozzeria.color, hsl = base.getHSL({ h: 0, s: 0, l: 0 })
  // la cangiante va verso un colore lontano sulla ruota; la sfumata verso il nero, o il bianco se l'auto è già scura
  const due = v === 3 ? new THREE.Color().setHSL((hsl.h + 0.3) % 1, Math.max(0.75, hsl.s), 0.42) : new THREE.Color(hsl.l < 0.06 ? '#e8e8e4' : '#101216')
  m.aspetto.finitura.value.set(v, due.r, due.g, due.b)
  numera(m, numero)
  const vecchia = m.gruppo.getObjectByName('luce-sotto') as THREE.Mesh | undefined
  if (vecchia) { m.gruppo.remove(vecchia); vecchia.geometry.dispose(); (vecchia.material as THREE.Material).dispose() }
  if (p.luci) {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(m.misure.W * 1.95, m.misure.L * 1.42).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: tramaAlone(), color: coloreOra(p.luci.valore), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85, polygonOffset: true, polygonOffsetFactor: -5 }))
    l.name = 'luce-sotto'; l.position.y = 0.045; l.renderOrder = 2
    m.gruppo.add(l)
  }
  const id = p.tetto?.valore ?? '', sopra = m.scocca.getObjectByName('sul-tetto')
  m.aspetto.tetto = id
  if (sopra?.userData.id === id) return
  if (sopra) m.scocca.remove(sopra)
  if (!id) return
  const z = AUTO[m.forma].tetto[0], metti = () => {
    if (m.aspetto.tetto !== id || m.gruppo.userData.via || m.scocca.getObjectByName('sul-tetto')) return true
    const y = altezzaTetto(m, z)
    if (y === null) return false
    const o = oggetto(id); if (!o) return true
    o.name = 'sul-tetto'; o.userData.id = id; o.position.set(0, y - 0.015, z); m.scocca.add(o)
    return true
  }
  // la scocca può essere ancora in arrivo
  if (!metti()) { const t = setInterval(() => { if (metti() || m.gruppo.userData.via) clearInterval(t) }, 300); setTimeout(() => clearInterval(t), 60000) }
}

const ORA = new THREE.Color()
/** A ogni fotogramma: fa girare i colori di chi ha montato l'arcobaleno. Con «meno movimento» restano fermi. */
export function anima(m: ModelloAuto) {
  const a = m.aspetto
  if (document.documentElement.classList.contains('meno-movimento')) return
  a.ora.value = (performance.now() / 2600) % 1
  if (!a.arcobaleno.cerchi && !a.arcobaleno.luci) return
  ORA.set(coloreOra(ARCOBALENO))
  if (a.arcobaleno.cerchi) a.cerchi.value.set(ORA.r, ORA.g, ORA.b, 1)
  if (a.arcobaleno.luci) ((m.gruppo.getObjectByName('luce-sotto') as THREE.Mesh | undefined)?.material as THREE.MeshBasicMaterial | undefined)?.color.copy(ORA)
}
