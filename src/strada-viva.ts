// Lecco abitata: balconi, portoni, gerani, tende e insegne sulle case disegnate, comignoli e antenne sui tetti,
// auto parcheggiate nelle vie laterali, scooter, tavolini, cassonetti e fontane. Le case restano quelle vere:
// qui si attaccano solo i pezzi, in fila con le finestre della trama (case.ts dice ogni quanti metri).
// Sulle facciate fotografate non si mette niente: hanno già le loro.

import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { STILI, divisionePiani } from './case'
import type { Gente } from './gente'
import type { Pista } from './pista'
import { localiVeri } from './recinti'
import { stendiPanni } from './panni'
import { minima } from './minima'

/** un muro disegnato: da a verso b, una finestra ogni `larga` metri, i piani alti `piano`; stile = STILI di case.ts */
export interface Parete { ax: number; az: number; bx: number; bz: number; l: number; larga: number; piano: number; b: number; h: number; stile: number; seme?: number }
/** `cime`: per ogni angolo, il punto del colmo dove sale lo spigolo della falda */
export interface Tetto { pts: number[][]; cime: number[][]; top: number; colmo: number }

const TENDE = ['#a3262b', '#2c5b45', '#d8c9a4', '#2b4a78', '#c9702c']
const VERNICI = ['#dfe1e2', '#8d949b', '#23272d', '#a8242a', '#2d4f80', '#c7cbcc', '#5b6b5e', '#d9d3c2']
const INSEGNE = ['BAR', 'PANIFICIO', 'ALIMENTARI', 'FERRAMENTA', 'FIORI', 'TABACCHI', 'EDICOLA', 'GELATERIA', 'CAFFÈ', 'PIZZERIA', 'RISTORANTE', 'PUB']
/** le insegne dei locali veri (locali-overture.py: 0 bar, 1 caffè, 2 gelateria, 3 pizzeria, 4 ristorante, 5 pub) */
const DI_LOCALE = [0, 8, 7, 9, 10, 11]
/** le botteghe inventate: niente bar né gelaterie, quelli si mettono solo dove ci sono davvero */
const BOTTEGHE = [1, 2, 3, 4, 5, 6]
const OMBRELLONI = ['#efe6d2', '#8e2a2a', '#2c5b45', '#e9e2cf', '#24406b']

/** La quota di quello che si vede per terra. Le vie laterali sono strisce tese da un punto all'altro sopra il terreno:
 *  chi ci sta sopra va appoggiato a quelle, o affonda (o resta per aria dove la via fa un dosso). */
function superficie(scena: THREE.Scene, p: Pista) {
  const m = scena.getObjectByName('altreStrade') as THREE.Mesh | undefined, LATO = 10, celle = new Map<string, number[]>()
  const P = m?.geometry.attributes.position, I = m?.geometry.index
  if (P && I) for (let t = 0; t < I.count; t += 3) {
    const v = [0, 1, 2].map((k) => I.getX(t + k)), X = v.map((i) => P.getX(i)), Z = v.map((i) => P.getZ(i))
    for (let i = Math.floor(Math.min(...X) / LATO); i <= Math.floor(Math.max(...X) / LATO); i++) for (let j = Math.floor(Math.min(...Z) / LATO); j <= Math.floor(Math.max(...Z) / LATO); j++) { const k = `${i},${j}`, c = celle.get(k); if (c) c.push(t); else celle.set(k, [t]) }
  }
  return (x: number, z: number) => {
    let y = p.quotaTerreno(x, z)
    for (const t of celle.get(`${Math.floor(x / LATO)},${Math.floor(z / LATO)}`) ?? []) {
      const a = I!.getX(t), b = I!.getX(t + 1), c = I!.getX(t + 2), ax = P!.getX(a), az = P!.getZ(a), bx = P!.getX(b) - ax, bz = P!.getZ(b) - az, cx = P!.getX(c) - ax, cz = P!.getZ(c) - az, det = bx * cz - cx * bz
      if (Math.abs(det) < 1e-6) continue
      const u = ((x - ax) * cz - cx * (z - az)) / det, v = (bx * (z - az) - (x - ax) * bz) / det
      if (u >= 0 && v >= 0 && u + v <= 1) y = Math.max(y, P!.getY(a) * (1 - u - v) + P!.getY(b) * u + P!.getY(c) * v)
    }
    return y
  }
}

export function vitaDiStrada(scena: THREE.Scene, p: Pista, g: Gente, pareti: Parete[], tetti: Tetto[], quanta: number): [number, number, number][] {
  const camini: { p: [number, number, number]; lontano: number }[] = [] // la bocca dei comignoli, per il fumo d'inverno
  let seme = 77
  const r = () => { seme = (seme * 1664525 + 1013904223) >>> 0; return seme / 4294967296 }
  const uno = (v: string[]) => new THREE.Color(v[Math.floor(r() * v.length)])
  /** quanto è lontana la strada della gara, e a che punto */
  const strada = (x: number, z: number) => { const q = p.trova(x, z), a = p.a(q.s); return { lontano: Math.hypot(a.x - x, a.z - z), s: q.s, bordo: Math.hypot(a.x - x, a.z - z) - q.larghezza / 2 } }
  // intorno al traguardo il posto per terra serve a gazebo, mezzi e pubblico
  const arrivo = (s: number) => s > p.traguardo - 50
  const insegne: THREE.BufferGeometry[] = []
  // i locali veri: ognuno va sulla finestra a pianterreno più vicina (entro 10 m), una volta sola
  const locali = localiVeri(p.dati.id).map(([x, z, tipo]) => ({ x, z, tipo, preso: false }))
  const ombrelloni: { m: THREE.Matrix4; c: THREE.Color }[] = []
  const balconi: { x: number; y: number; z: number; θ: number }[] = []
  g.superficie = superficie(scena, p)

  // il rilievo delle facciate disegnate: davanzali di pietra, marcapiano e zoccolo veri, in fila con la trama
  const rilievo: THREE.BufferGeometry[] = [], tc = new THREE.Color()
  const lastra = (x: number, y: number, z: number, θ: number, w: number, h: number, d: number, colore: string) => {
    const b = new THREE.BoxGeometry(w, h, d).toNonIndexed(); b.deleteAttribute('uv')
    b.rotateY(θ).translate(x, y, z); tc.set(colore)
    const n = b.attributes.position.count, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set([tc.r, tc.g, tc.b], i * 3)
    b.setAttribute('color', new THREE.BufferAttribute(c, 3)); rilievo.push(b)
  }
  const ZOCCOLI = ['#a59d92', '#b3a48f', '#9b9a96', '#8e8a84']
  for (const w of pareti) {
    if (w.l < 3.4 || w.h < 4) continue
    const tx = (w.bx - w.ax) / w.l, tz = (w.bz - w.az) / w.l, mx = (w.ax + w.bx) / 2, mz = (w.az + w.bz) / 2
    const m = strada(mx, mz)
    if (m.lontano > 45) continue
    // la parte di fuori è quella che non sta dentro la casa
    let nx = tz, nz = -tx
    if (g.dentroCasa(mx + nx * 0.4, mz + nz * 0.4)) { nx = -nx; nz = -nz }
    if (g.dentroCasa(mx + nx * 0.4, mz + nz * 0.4)) continue
    const θ = Math.atan2(nx, nz), piani = Math.round(w.h / w.piano), ALTA = w.piano
    const dp = divisionePiani(w.stile, w.seme ?? 0.5, piani), quota = (n: number) => w.b + dp.quota(n) * ALTA // dove comincia il piano n
    const stile = r(), abitata = w.stile !== STILI.capannone && w.stile !== STILI.rimessa, conBalconi = abitata && piani >= 2 && stile < (w.stile === STILI.pietra ? 0.2 : w.stile === STILI.condominio ? 0.12 : 0.5), conGerani = w.stile < 3 && stile > 0.35 || w.stile === STILI.pietra
    let portone = false, negozio = 0
    // zoccolo e marcapiano lungo tutto il muro (le case con le persiane e le palazzine con le tapparelle; le case di pietra e i capannoni no)
    const conRilievo = w.stile <= STILI.tapparelle && m.lontano < 40
    if (conRilievo) {
      const L = w.l - 0.02, cx = mx + nx * 0.035, cz = mz + nz * 0.035
      const piede = p.quotaTerreno(mx + nx * 0.6, mz + nz * 0.6), giu = Math.min(w.b, piede) - 0.4, su = w.b + (w.stile === STILI.tapparelle ? 0.62 : 0.5)
      if (su > giu) lastra(cx, (giu + su) / 2, cz, θ, L, su - giu, 0.07, ZOCCOLI[Math.min(3, w.stile)])
      // il cornicione sotto la gronda, a due gradini, e le lesene chiare sugli spigoli delle case vecchie
      const cima = w.b + w.h
      lastra(mx + nx * 0.07, cima - 0.2, mz + nz * 0.07, θ, L + 0.14, 0.22, 0.14, '#efe9dc'); lastra(mx + nx * 0.13, cima - 0.06, mz + nz * 0.13, θ, L + 0.26, 0.12, 0.16, '#e6dfd0')
      if (w.stile <= STILI.grigie) for (const t of [0.24, w.l - 0.24]) lastra(w.ax + tx * t + nx * 0.025, (su + cima - 0.3) / 2, w.az + tz * t + nz * 0.025, θ, 0.48, cima - 0.3 - su, 0.05, '#f1ebdf')
      if (w.stile <= STILI.brune && piani >= 2) lastra(mx + nx * 0.05, quota(1) - 0.05, mz + nz * 0.05, θ, L + 0.1, 0.16, 0.1, '#f3efe6')
    }
    for (let k = 0; ; k++) {
      const t = (k + 0.5) * w.larga // centro della finestra lungo il muro
      if (t > w.l - 1.25) break
      if (t < 1.25) continue
      const x = w.ax + tx * t, z = w.az + tz * t, caso = r(), caso2 = r()
      const q = strada(x, z)
      if (q.lontano > 45 || g.dentroCasa(x + nx * 1.2, z + nz * 1.2)) continue
      for (let n = 1; n < piani; n++) {
        const c = r(), sopra = dp.sottotetto && n === piani - 1
        if (conBalconi && !sopra && (k + n) % 2 === 0 && c < 0.8 * quanta && q.lontano < 38) {
          g.metti('balcone', x + nx * 0.02, quota(n) - 0.22, z + nz * 0.02, θ)
          // i panni stesi, sui balconi delle case vecchie (con le persiane o di pietra), uno su quattro
          if (w.stile <= STILI.grigie || w.stile === STILI.pietra) { if (r() < 0.27) balconi.push({ x: x + nx * 0.02, y: quota(n) - 0.22, z: z + nz * 0.02, θ }) }
          continue
        }
        else if (conGerani && c < 0.42 * quanta && q.lontano < 26) g.metti('fioriera', x + nx * 0.06, quota(n) + (sopra ? 0.5 + (0.115 - 0.5) / 1.2 : 0.115) * dp.alto * ALTA, z + nz * 0.06, θ)
        // il davanzale dove la trama lo disegna: sotto la finestra, largo quanto la sua cornice
        if (conRilievo) {
          const tap = w.stile === STILI.tapparelle, v = tap ? 0.25 : 0.27, largo = w.larga * (tap ? 84 : 50) / 128 / (sopra ? 1.3 : 1), y = quota(n) + (sopra ? 0.5 + (v - 0.5) / 1.2 : v) * dp.alto * ALTA
          lastra(x + nx * 0.07, y, z + nz * 0.07, θ, largo + 0.08, 0.06, 0.16, '#ebe5d8')
        }
      }
      // al piano terra, solo se il terreno è alla quota giusta e c'è marciapiede davanti
      const px = x + nx * 1.4, pz = z + nz * 1.4, y = p.quotaTerreno(x + nx * 0.6, z + nz * 0.6)
      if (Math.abs(y - w.b) > 0.7 || q.bordo < 0.9) continue
      if (abitata && !portone && caso < 0.4) {
        g.metti('portone', x - nx * 0.05, y - 0.05, z - nz * 0.05, θ, undefined, 1); g.occupa(x + nx * 0.8, z + nz * 0.8, 0.9); portone = true
        // ogni tanto il gatto di casa, seduto sulla soglia a guardare la strada
        if (r() < 0.1 * quanta && q.lontano < 30) { const lx = x + tx * 0.7 + nx * 0.45, lz = z + tz * 0.7 + nz * 0.45; g.metti('gatto', lx, p.quotaTerreno(lx, lz) + 0.02, lz, θ + (r() - 0.5) * 1.2, undefined, 0.9 + r() * 0.2) }
        continue
      }
      const locale = abitata ? locali.find((l) => !l.preso && Math.hypot(l.x - x, l.z - z) < 10 && strada(px, pz).bordo > 0.5) : undefined
      if (locale || (abitata && w.stile !== STILI.pietra && negozio < 2 && caso2 < 0.22 && q.lontano < 30 && strada(px, pz).bordo > 0.5)) {
        negozio++
        if (locale) locale.preso = true
        g.metti('tenda', x, y + 2.28, z, θ, uno(TENDE))
        const i = locale ? DI_LOCALE[locale.tipo] : BOTTEGHE[Math.floor(r() * BOTTEGHE.length)], s = new THREE.PlaneGeometry(2.3, 0.46), uv = s.attributes.uv
        for (let j = 0; j < 4; j++) uv.setY(j, 1 - (i + 1 - uv.getY(j)) / INSEGNE.length)
        insegne.push(s.rotateY(θ).translate(x + nx * 0.05, y + 3.32, z + nz * 0.05))
        // il dehors: da due a quattro tavolini lungo la facciata, sul marciapiede, con l'ombrellone (non ai ristoranti
        // e ai pub, che lo tengono più spesso dentro); solo dove c'è posto, mai sulla strada della gara
        if (locale && !arrivo(q.s)) {
          const quanti = 2 + Math.floor(r() * 3), c = new THREE.Color(OMBRELLONI[Math.floor(r() * OMBRELLONI.length)]), ombra = locale.tipo <= 2
          for (let n = 0; n < quanti; n++) {
            const l = (n - (quanti - 1) / 2) * 2.3, ox = x + nx * 2.1 + tx * l, oz = z + nz * 2.1 + tz * l
            if (!g.libero(ox, oz, 1.5) || !g.libero(ox + nx, oz + nz, 0.6) || g.dentroCasa(ox, oz)) continue
            if (!g.appoggia('tavolino', ox, oz, θ + r() * 0.5, undefined, 0.95)) continue
            g.occupa(ox, oz, 1.3)
            if (ombra) ombrelloni.push({ m: new THREE.Matrix4().compose(new THREE.Vector3(ox, g.superficie(ox, oz), oz), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), θ + Math.PI / 4), new THREE.Vector3(1, 1, 1)), c })
          }
        }
      } else if (w.stile === STILI.pietra && caso > 0.5 && caso <= 0.8 && !arrivo(q.s)) {
        // la legna per l'inverno, in catasta contro le case di pietra
        const ox = x + nx * 0.42, oz = z + nz * 0.42
        if (caso2 < quanta && g.libero(x + nx * 0.9, z + nz * 0.9, 0.7)) { g.metti('legna', ox, p.quotaTerreno(ox, oz) - 0.04, oz, θ); g.occupa(ox, oz, 1.5) }
      } else if (caso > 0.8 && !arrivo(q.s)) {
        // scooter o cassonetti contro il muro
        const scooter = caso > 0.88, ox = x + nx * (scooter ? 1.25 : 0.55), oz = z + nz * (scooter ? 1.25 : 0.55)
        if (r() < quanta && g.libero(ox, oz, scooter ? 1.3 : 0.9)) { if (g.appoggia(scooter ? 'scooter' : 'cassonetti', ox, oz, scooter ? θ + 0.35 : θ, scooter ? uno(VERNICI) : undefined)) g.occupa(ox, oz, 1.2) }
      }
    }
  }

  // ---- tetti: un comignolo per casa, un'antenna ogni tanto
  const antenne: THREE.BufferGeometry[] = []
  for (const t of tetti) {
    const i = Math.floor(r() * t.pts.length), v = t.pts[i], [cx, cz] = t.cime[i], m = strada(cx, cz)
    if (m.lontano > 75) continue
    const k = 0.3 + r() * 0.25 // sullo spigolo, fra il colmo e l'angolo
    const x = cx + (v[0] - cx) * k, z = cz + (v[1] - cz) * k, y = t.top + t.colmo * (1 - k / 1.06)
    if (r() < 0.8 * quanta) { g.metti('comignolo', x, y - 0.45, z, r() * 6.28, undefined, 0.85 + r() * 0.25); if (t.pts.length % 2 === 0 || m.lontano < 14) camini.push({ p: [x, y + 0.7, z], lontano: m.lontano }) }
    if (r() < 0.45 * quanta) {
      const a = r() * 3.14, X = cx + (v[0] - cx) * 0.1, Z = cz + (v[1] - cz) * 0.1, Y = t.top + t.colmo * 0.85
      const pezzi = [new THREE.BoxGeometry(0.05, 2.6, 0.05).translate(0, 1.3, 0), new THREE.BoxGeometry(1.5, 0.035, 0.035).translate(0, 2.4, 0),
        ...[-0.65, -0.4, -0.15, 0.1, 0.35, 0.6].map((q, i) => new THREE.BoxGeometry(0.025, 0.025, 0.85 - i * 0.08).translate(q, 2.42, 0))]
      antenne.push(mergeGeometries(pezzi)!.rotateY(a).translate(X, Y, Z))
    }
  }

  // ---- auto parcheggiate lungo le vie laterali, col muso nel verso della via
  for (const st of p.dati.strade) {
    if (st.w < 4.5) continue
    let resto = 5
    for (let i = 0; i + 1 < st.p.length; i++) {
      const [ax, az] = st.p[i], [bx, bz] = st.p[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, tx = (bx - ax) / l, tz = (bz - az) / l
      for (; resto < l; resto += 6.2) {
        if (r() > 0.42 * quanta) continue
        const lato = i % 2 ? 1 : -1, d = st.w / 2 - 0.75, x = ax + tx * resto - tz * d * lato, z = az + tz * resto + tx * d * lato, q = strada(x, z)
        if (q.lontano > 85 || (arrivo(q.s) && q.lontano < 16)) continue
        let bene = true
        for (const a of [-2.4, 0, 2.4]) for (const b of [-1, 1]) if (!g.libero(x + tx * a - tz * b, z + tz * a + tx * b, 1.6)) bene = false
        if (!bene) continue
        const y0 = p.quotaTerreno(x - tx * 1.3, z - tz * 1.3), y1 = p.quotaTerreno(x + tx * 1.3, z + tz * 1.3), su = lato > 0
        if (Math.abs(y1 - y0) > 0.75) continue
        if (g.appoggia(r() < 0.2 ? 'furgone' : 'utilitaria', x, z, Math.atan2(tx, tz) + (su ? 0 : Math.PI), uno(VERNICI))) g.occupa(x, z, 2.6)
      }
      resto -= l
    }
  }

  // ---- una fontana vicino a ogni luogo, dove c'è uno spiazzo
  const presi: { x: number; z: number }[] = []
  for (const o of p.dati.porte) {
    const s = p.sPorta(o), f = g.posto(s - 25, s + 30, 3, 2, presi)
    if (f) { g.metti('fontana', f.x, f.y, f.z, f.θ - (f.lato * Math.PI) / 2); g.occupa(f.x, f.z, 1.9) }
  }

  // ---- le cappellette votive al bordo della strada, una ogni tanto, girate verso chi passa
  for (let s = 330; s < p.traguardo - 120; s += 900) {
    const f = g.posto(s, s + 160, 1.4, 1, presi)
    if (f) { g.metti('cappelletta', f.x, f.y - 0.06, f.z, f.θ + (f.lato * Math.PI) / 2); g.occupa(f.x, f.z, 1.3); presi.push({ x: f.x, z: f.z }) }
  }

  if (rilievo.length) { const m = new THREE.Mesh(mergeGeometries(rilievo)!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); m.castShadow = m.receiveShadow = true; m.name = 'rilievo-facciate'; scena.add(m) }
  if (antenne.length) { const m = new THREE.Mesh(mergeGeometries(antenne)!, new THREE.MeshStandardMaterial({ color: '#8d9297', roughness: 0.5, metalness: 0.4 })); m.name = 'antenne'; scena.add(m) }
  if (insegne.length) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 102 * INSEGNE.length
    const x = c.getContext('2d')!, fondi = ['#1d3a2c', '#7a2a1e', '#e9dfc6', '#22344f', '#f0e6d2', '#1a1c20', '#b8912f', '#efe8da', '#3b2418', '#8a1f1f', '#f2ead8', '#1f3b2a']
    INSEGNE.forEach((t, i) => {
      x.fillStyle = fondi[i]; x.fillRect(0, i * 102, 512, 102)
      const chiaro = [2, 4, 6, 7, 10].includes(i)
      x.strokeStyle = x.fillStyle = chiaro ? '#2a2420' : '#f3ead6'; x.lineWidth = 3; x.strokeRect(8, i * 102 + 8, 496, 86)
      x.font = '700 58px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 256, i * 102 + 54, 460)
    })
    const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4
    const m = new THREE.Mesh(mergeGeometries(insegne)!, new THREE.MeshStandardMaterial({ map, roughness: 0.7, side: THREE.DoubleSide })); m.name = 'insegne-negozi'; m.receiveShadow = true
    scena.add(m)
  }
  // gli ombrelloni quadrati del dehors: palo, telo a quattro falde con la balza
  if (ombrelloni.length) {
    const g = mergeGeometries([
      new THREE.CylinderGeometry(0.03, 0.03, 2.5, 6).translate(0, 1.25, 0),
      new THREE.CylinderGeometry(0.22, 0.25, 0.08, 4).rotateY(Math.PI / 4).translate(0, 0.04, 0),
    ].map((x) => x.toNonIndexed()))!
    const telo = mergeGeometries([
      new THREE.ConeGeometry(1.45, 0.45, 4, 1, true).translate(0, 2.45, 0),
      new THREE.CylinderGeometry(1.45, 1.45, 0.18, 4, 1, true).translate(0, 2.14, 0),
    ].map((x) => x.toNonIndexed()))!
    const pali = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#d8d6d0', roughness: 0.5, metalness: 0.3 }), ombrelloni.length)
    const teli = new THREE.InstancedMesh(telo, new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide }), ombrelloni.length)
    ombrelloni.forEach((o, i) => { pali.setMatrixAt(i, o.m); teli.setMatrixAt(i, o.m); teli.setColorAt(i, o.c) })
    teli.castShadow = true; pali.name = 'ombrelloni-pali'; teli.name = 'ombrelloni'
    scena.add(pali, teli)
  }
  stendiPanni(scena, minima ? [] : balconi, r)
  return camini.sort((a, b) => a.lontano - b.lontano).map((c) => c.p)
}
