// I luoghi simbolo di Lecco, quelli che un lecchese riconosce subito: il campanile di San Nicolò, la Torre Viscontea, il
// monumento a Manzoni, il ponte Azzone Visconti, la chiesa di Pescarenico, il castello dell'Innominato, le chiese dei rioni.
// Ogni luogo sta nel punto vero (coordinate delle categorie di Wikimedia Commons, verificate sulla pianta del rilievo
// regionale), alto quanto è alto davvero, e prende il posto della casa generica che case.ts metterebbe lì.
// I modelli nascono con Meshy da foto libere di Commons (autori e licenze qui sotto e nei crediti) e si preparano con
// scripts/luoghi-meshy.mjs; si scaricano solo quelli della tappa in corso. I ponti si disegnano qui, sopra l'acqua vera.

import { matitone } from './matitone'
import { meridiane, MERIDIANE_TOGLI } from './meridiane'
import { porticciolo } from './porticciolo'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { DatiTappa, Pista } from './pista'
import type { Scena } from './scena'
import { mettiIsola, preparaIsola } from './isola'
import { mettiCartelloni } from './cartelloni'

export interface Luogo {
  id: string
  nome: string
  /** il centro del modello (della sua pianta) */
  lat: number
  lon: number
  /** dove guarda la facciata: gradi da nord, in senso orario (90 = est) */
  verso: number
  /** altezza vera da terra alla cima, in metri */
  alto: number
  /** misure vere della pianta, se il modello va adattato a quella del rilievo: [larghezza della facciata, profondità] */
  pianta?: [number, number]
  /** quanti metri affonda nel terreno (pendii, gradini) */
  affonda?: number
  file: string
  /** costruito nel codice, al posto del file */
  fatto?: () => THREE.Group
  /** il modello è già in metri veri (piante del rilievo): niente adattamenti di scala */
  inMetri?: boolean
  /** raggio in metri in cui non vanno le case lontane generiche (paesi.ts), per i luoghi grandi */
  ingombro?: number
  tappe: string[]
  /** punti dentro le case del rilievo che il modello sostituisce: quelle case non si disegnano */
  togli?: [number, number][]
  /** di notte la facciata è illuminata dal basso con luce calda (chiese, torri, monumenti) */
  illuminato?: boolean
  /** schiarisce la trama (le foto di Meshy escono più scure della pietra vera al sole) */
  chiaro?: number
  /** il cartellino col nome compare quando si passa entro tanti metri (0: mai) */
  cartellino?: number
  /** toglie gli alberi generici entro tanti metri dal centro (rovine e monumenti in mezzo al bosco o al giardino) */
  radura?: number
  fonte: string
  foto: string
}

// ---------------------------------------------------------------- il catalogo
export const LUOGHI: Luogo[] = [
  {
    // il centro commerciale sull'area dell'acciaieria del Caleotto: l'anello attorno alla piazza tonda
    id: 'meridiane', nome: 'Centro commerciale Le Meridiane', lat: 45.8541915, lon: 9.3980876, verso: 180, alto: 37, affonda: 0.2, inMetri: true, ingombro: 62,
    file: '', fatto: meridiane, tappe: ['caleotto', 'manzoniana-1', 'manzoniana-4'], togli: MERIDIANE_TOGLI, cartellino: 70,
    fonte: 'costruito nel codice (meridiane.ts) sulle piante di OpenStreetMap via Overture («La Meridiana», 10 e 2 piani) e sulle foto di Mapillary',
    foto: 'Mapillary, CC BY-SA 4.0',
  },
  {
    // il «Matitone»: la base tonda è una torre delle antiche mura, sopra sale il campanile
    id: 'san-nicolo', nome: 'Campanile di San Nicolò', lat: 45.856970, lon: 9.389084, verso: 247, alto: 96, pianta: [19.5, 19.5], affonda: 1,
    file: '', fatto: matitone, tappe: ['centro', 'pescarenico', 'castello', 'sangiovanni', 'lario-2', 'lario-3', 'manzoniana-1', 'manzoniana-4'],
    togli: [[45.856970, 9.389084]], illuminato: true,
    fonte: 'costruito nel codice (matitone.ts) sulle foto di Commons, categoria «San Nicolò (Lecco)»; pianta del DBGT (torre di 9 m su base tonda di 18 m)',
    foto: '«Basilica San Nicolo Matitone» di Maurizio Moro5153, CC BY-SA 4.0',
  },
  {
    // Francesco Confalonieri, 1891: Manzoni seduto, in bronzo, sul piedistallo di granito coi bassorilievi
    id: 'manzoni', nome: 'Monumento ad Alessandro Manzoni', lat: 45.85191, lon: 9.39224, verso: 200, alto: 7.5, affonda: 0.3,
    file: 'manzoni.glb', tappe: ['centro', 'lario-2', 'lario-3', 'manzoniana-1'], illuminato: true, chiaro: 1.1, radura: 5,
    fonte: 'Commons, «Monument to Alessandro Manzoni (Lecco)»; altezza stimata dalla foto ❓',
    foto: 'foto Mapillary di maxxer (2016), CC BY-SA 4.0',
  },
  {
    // la rocca sopra Somasca: si vede da lontano, dalla provinciale e da Chiuso; forma delle rovine approssimata ❓
    id: 'innominato', nome: "Castello dell'Innominato", lat: 45.81519, lon: 9.42680, verso: 250, alto: 20, affonda: 2.5,
    file: 'innominato.glb', tappe: ['chiuso', 'lario-1'], cartellino: 320, radura: 26,
    fonte: "Commons, «Castello dell'Innominato» e «- Tower»",
    foto: 'disegnato con Meshy dalla descrizione delle rovine (nessuna foto libera raggiungibile)',
  },
]

/** Barche ormeggiate: in ogni posto se ne mettono `n` lungo la riva vera (dove il terreno scende sotto il lago). */
export interface Ormeggio {
  id: string
  file: string
  /** lunghezza vera dello scafo, in metri */
  lungo: number
  tappe: string[]
  posti: { lat: number; lon: number; n: number }[]
  foto: string
}

export const BARCHE: Ormeggio[] = [
  {
    // la «lucia», la barca a remi del lago coi tre archi per il telone: al porticciolo di Pescarenico e sul lungolago
    id: 'lucie', file: 'lucia.glb', lungo: 7, tappe: ['pescarenico', 'centro', 'lario-2', 'lario-3', 'manzoniana-1', 'garlate-3'],
    posti: [{ lat: 45.84550, lon: 9.39660, n: 6 }, { lat: 45.85497, lon: 9.38909, n: 4 }],
    foto: 'disegnata con Meshy dalla descrizione della barca tradizionale',
  },
]

/** Le righe dei crediti (info.ts): da quali foto libere nascono i modelli dei luoghi. */
export const creditiLuoghi = () => LUOGHI.map((l) => `${l.nome}: ${l.foto}`).join('; ') + '; le «lucie»: ' + BARCHE[0].foto + `; ${STADIO.nome}: ${STADIO.foto}`

export const visibili = (id: string) => LUOGHI.filter((l) => l.tappe.includes(id))

/** Gli edifici del rilievo al posto dei quali c'è un luogo vero: da togliere prima di costruire le case. */
export function togliEdifici(dati: DatiTappa) {
  const [lat0, lon0] = dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const punti = visibili(dati.id).flatMap((l) => l.togli ?? []).map(([la, lo]) => [(lo - lon0) * kx, -(la - lat0) * 110574])
  if (!punti.length) return
  const dentro = (p: [number, number][], x: number, z: number) => {
    let d = false
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      if ((p[i][1] > z) !== (p[j][1] > z) && x < ((p[j][0] - p[i][0]) * (z - p[i][1])) / (p[j][1] - p[i][1]) + p[i][0]) d = !d
    }
    return d
  }
  dati.edifici = dati.edifici.filter((e) => !punti.some(([x, z]) => dentro(e.p, x, z)))
}

/** I campanili della tappa, per le ore che battono (main.ts): quelli del rilievo e quelli dei luoghi veri. */
export function campaniliDi(dati: DatiTappa) {
  const [lat0, lon0] = dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const veri = visibili(dati.id).filter((l) => /campanil|chiesa|nicol/i.test(l.nome)).map((l) => ({ x: (l.lon - lon0) * kx, z: -(l.lat - lat0) * 110574 }))
  return [...veri, ...dati.edifici.filter((e) => e.u === 't').map((e) => ({ x: e.p.reduce((s, q) => s + q[0], 0) / e.p.length, z: e.p.reduce((s, q) => s + q[1], 0) / e.p.length }))]
}

export interface Caricati { luoghi: { luogo: Luogo; scena: THREE.Group }[]; barche: { barca: Ormeggio; scena: THREE.Group }[] }

let caricatore: GLTFLoader | null = null
/** Scarica i modelli della tappa (insieme al resto) e toglie dal rilievo le case che sostituiscono. */
export function caricaLuoghi(dati: DatiTappa): Promise<Caricati> {
  togliEdifici(dati); preparaIsola(dati)
  caricatore ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const c = caricatore
  return Promise.all(visibili(dati.id).map((luogo) => (luogo.fatto ? Promise.resolve().then(() => luogo.fatto!()) : c.loadAsync(`./luoghi/${luogo.file}`).then((g) => g.scene))
    .then((scena) => ({ luogo, scena }))
    .catch((e) => { console.warn('[luoghi] manca', luogo.file, e); return null })))
    .then(async (l) => ({
      luoghi: l.filter((x): x is { luogo: Luogo; scena: THREE.Group } => !!x),
      barche: (await Promise.all(BARCHE.filter((b) => b.tappe.includes(dati.id)).map((barca) => c.loadAsync(`./luoghi/${barca.file}`)
        .then((g) => ({ barca, scena: g.scene })).catch(() => null)))).filter((x): x is { barca: Ormeggio; scena: THREE.Group } => !!x),
    }))
}

/** Nasconde gli alberi generici (le istanze 'alberi' di scena e suolo) dentro il cerchio del luogo (o dove dice `dentro`). */
function radura(scena: Scena, x: number, z: number, r: number, dentro?: (x: number, z: number) => boolean) {
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0)
  scena.scena.traverse((o) => {
    const im = o as THREE.InstancedMesh
    if (!im.isInstancedMesh || im.name !== 'alberi') return
    let tolti = 0
    for (let i = 0; i < im.count; i++) {
      v.setFromMatrixPosition(im.getMatrixAt(i, m))
      if (dentro ? dentro(v.x, v.z) : Math.hypot(v.x - x, v.z - z) < r) { im.setMatrixAt(i, zero); tolti++ }
    }
    if (tolti) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere() }
  })
}

/** Mette i luoghi nella scena: modelli, ponti e il cartellino col nome. `dove()` = metri percorsi, o null fuori gara. */
export async function mettiLuoghi(scena: Scena, attesa: Promise<Caricati>, dove: () => number | null) {
  const pista = scena.pista, leggera = scena.q.nome === 'bassa'
  ponti(scena); mettiIsola(scena)
  const stadio = STADIO.tappe.includes(pista.dati.id) ? mettiStadio(scena) : null
  mettiCartelloni(scena, STADIO)
  let caricati: Caricati
  try { caricati = await attesa } catch { return }
  const [lat0, lon0] = pista.dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const nomi: { nome: string; x: number; z: number; r: number; prima?: number; visto: boolean }[] = stadio ? [stadio] : []
  for (const { luogo: l, scena: g } of caricati.luoghi) {
    const x = (l.lon - lon0) * kx, z = -(l.lat - lat0) * 110574
    const lod = new THREE.LOD(), vicino = g.getObjectByName('vicino'), lontano = g.getObjectByName('lontano')
    // misure del modello (com'è nel file: centrato, base a zero, facciata verso +z)
    const box = new THREE.Box3().setFromObject(g), dim = box.getSize(new THREE.Vector3())
    const k = l.inMetri ? 1 : l.alto / dim.y, sx = l.inMetri ? 1 : l.pianta ? l.pianta[0] / dim.x : k, sz = l.inMetri ? 1 : l.pianta ? l.pianta[1] / dim.z : k
    // la quota: la più bassa del terreno sotto la pianta, così non resta sospeso sul pendio
    const θ = THREE.MathUtils.degToRad(180 - l.verso), c = Math.cos(θ), s = Math.sin(θ)
    let base = Infinity
    for (const [u, w] of [[0, 0], [-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) {
      const ox = u * dim.x * sx, oz = w * dim.z * sz
      base = Math.min(base, pista.quotaTerreno(x + ox * c + oz * s, z - ox * s + oz * c))
    }
    for (const m of [vicino, lontano]) m?.traverse((o) => {
      const mesh = o as THREE.Mesh
      if (!mesh.isMesh) return
      mesh.castShadow = mesh.receiveShadow = !leggera || m === vicino
      if (!mesh.geometry.attributes.normal) mesh.geometry.computeVertexNormals() // la copia lontana non le porta
      const mat = mesh.material as THREE.MeshStandardMaterial
      mat.metalness = 0; mat.envMapIntensity = 0.7
      if (l.chiaro) mat.color.multiplyScalar(l.chiaro)
      if (l.illuminato) {
        // di notte la luce dei fari sulla facciata: calda, più forte in basso (meteo.ts la accende con gli altri luminosi)
        mat.emissive = new THREE.Color('#ffb46a'); mat.emissiveMap = mat.map; mat.emissiveIntensity = 0
        mat.onBeforeCompile = (sh) => {
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vAltoL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAltoL = position.y;')
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vAltoL;\nuniform float uCimaL;`)
            .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#if defined(USE_COLOR) && !defined(USE_EMISSIVEMAP)\ntotalEmissiveRadiance *= vColor.rgb * 2.0;\n#endif\ntotalEmissiveRadiance *= mix(1.0, 0.35, smoothstep(0.0, uCimaL, vAltoL));')
          sh.uniforms.uCimaL = { value: dim.y }
        }
        mat.customProgramCacheKey = () => 'luogo-illuminato'
        scena.luminosi.push({ mat, giorno: 0, notte: leggera ? 0.42 : 0.5 })
        mat.emissiveIntensity = THREE.MathUtils.lerp(0, 0.5, scena.festa.uNotte.value)
      }
    })
    if (vicino) lod.addLevel(vicino, 0)
    if (lontano) lod.addLevel(lontano, vicino ? (leggera ? 90 : 180) + l.alto : 0)
    if (!vicino && !lontano) lod.addLevel(g, 0)
    lod.position.set(x, base - (l.affonda ?? 0.4), z)
    lod.rotation.y = θ
    lod.scale.set(sx, k, sz)
    lod.name = `luogo-${l.id}`
    if (l.radura) radura(scena, x, z, l.radura)
    lod.updateMatrixWorld(true)
    scena.scena.add(lod)
    if (l.cartellino !== 0) nomi.push({ nome: l.nome, x, z, r: l.cartellino ?? Math.max(45, l.alto * 1.2), visto: false })
  }
  const ognuno: ((t: number) => void)[] = []
  for (const b of caricati.barche) ognuno.push(ormeggia(scena, b.barca, b.scena), attraversa(scena, b.barca, b.scena))
  if (nomi.length) ognuno.push(cartellino(scena, nomi, dove))
  // una volta per fotogramma (la scena chiama onBeforeRender a ogni disegno, anche col composer: basta il primo)
  const prima = scena.scena.onBeforeRender
  let ultimo = -1
  scena.scena.onBeforeRender = (r, sc, cam, g, m, gr) => {
    prima.call(scena.scena, r, sc, cam, g, m, gr)
    const t = performance.now()
    if (t - ultimo < 8) return
    ultimo = t
    for (const f of ognuno) f(t / 1000)
  }
}

// ---------------------------------------------------------------- le barche
/** Le barche lungo la riva vera vicino a ogni posto, con la prua verso terra, che dondolano piano. */
function ormeggia(scena: Scena, b: Ormeggio, g: THREE.Group) {
  const p = scena.pista, acqua = p.dati.acqua ?? 198.5, [lat0, lon0] = p.dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const vicino = g.getObjectByName('vicino') as THREE.Mesh | undefined, lontano = g.getObjectByName('lontano') as THREE.Mesh | undefined
  g.updateMatrixWorld(true)
  const sorgente = (vicino ?? lontano)
  if (!sorgente) return () => {}
  const box = new THREE.Box3().setFromObject(sorgente), dim = box.getSize(new THREE.Vector3()), k = b.lungo / Math.max(dim.x, dim.z)
  const terra = (x: number, z: number) => p.quotaTerreno(x, z) > acqua + 0.15
  const posti: { x: number; z: number; gx: number; gz: number; θ: number; f: number; gr: number }[] = []
  b.posti.forEach((q, gr) => {
    const cx = (q.lon - lon0) * kx, cz = -(q.lat - lat0) * 110574, cand: { x: number; z: number; gx: number; gz: number; d: number }[] = []
    for (let dx = -70; dx <= 70; dx += 1.5) for (let dz = -70; dz <= 70; dz += 1.5) {
      const x = cx + dx, z = cz + dz
      if (p.quotaTerreno(x, z) > acqua - 0.8 || terra(x + 1.2, z) || terra(x - 1.2, z) || terra(x, z + 1.2) || terra(x, z - 1.2)) continue
      // la terra più vicina, entro 5 m, dice dov'è la riva
      let gx = 0, gz = 0
      for (let a = 0; a < 16; a++) { const c = Math.cos((a / 16) * 2 * Math.PI), s = Math.sin((a / 16) * 2 * Math.PI); if (terra(x + c * 4.6, z + s * 4.6)) { gx += c; gz += s } }
      const l = Math.hypot(gx, gz); if (l < 0.5) continue
      gx /= l; gz /= l
      // tutto lo scafo in acqua, la poppa lontana da riva; lontano dalla strada (non sotto i ponti)
      if (terra(x + gx * 2.6, z + gz * 2.6) || terra(x - gx * 3.6, z - gz * 3.6)) continue
      const qs = p.trova(x, z); if (Math.abs(qs.d) < qs.larghezza / 2 + 6) continue
      cand.push({ x, z, gx, gz, d: dx * dx + dz * dz })
    }
    cand.sort((a, c) => a.d - c.d)
    let messi = 0
    for (const c of cand) {
      if (messi >= q.n) break
      // affiancate come all'ormeggio: mai una dietro l'altra, almeno 2,6 m fra due fianchi
      if (posti.some((o) => { const rx = o.x - c.x, rz = o.z - c.z; return Math.abs(rx * c.gz - rz * c.gx) < 2.6 && Math.abs(rx * c.gx + rz * c.gz) < b.lungo + 0.5 })) continue
      posti.push({ x: c.x, z: c.z, gx: c.gx, gz: c.gz, θ: Math.atan2(-c.gz, c.gx) + (Math.random() - 0.5) * 0.12, f: Math.random() * 6, gr }); messi++
    }
  })
  if (!posti.length) return () => {}
  const leggera = scena.q.nome === 'bassa', centro = box.getCenter(new THREE.Vector3())
  const geometria = (sorg: THREE.Mesh) => {
    // le posizioni nel file sono quantizzate (meshopt): la scala vera sta nel nodo
    const geo = sorg.geometry.clone().applyMatrix4(sorg.matrixWorld)
    if (!geo.attributes.normal) geo.computeVertexNormals()
    geo.translate(-centro.x, -box.min.y, -centro.z)
    const mat = sorg.material as THREE.MeshStandardMaterial; mat.metalness = 0
    return [geo, mat] as const
  }
  const sorgenti = [vicino, lontano].filter((m): m is THREE.Mesh => !!m).map(geometria)
  // un LOD per ogni posto d'ormeggio, centrato fra le sue barche: ognuno cambia livello per conto suo
  const gruppi = b.posti.map((_, gr) => posti.filter((o) => o.gr === gr)).filter((l) => l.length).map((barche) => {
    const cx = barche.reduce((a, o) => a + o.x, 0) / barche.length, cz = barche.reduce((a, o) => a + o.z, 0) / barche.length
    const lod = new THREE.LOD(), livelli = sorgenti.map(([geo, mat]) => {
      const im = new THREE.InstancedMesh(geo, mat, barche.length)
      im.castShadow = !leggera; im.receiveShadow = true; im.frustumCulled = false
      return im
    })
    livelli.forEach((m, i) => lod.addLevel(m, i ? (leggera ? 45 : 110) : 0))
    lod.position.set(cx, 0, cz); lod.name = `barche-${b.id}`
    scena.scena.add(lod)
    return { barche, livelli, cx, cz }
  })
  const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3(k, k, k)
  const posa = (t: number) => {
    for (const { barche, livelli, cx, cz } of gruppi) {
      barche.forEach((o, i) => {
        // dondolio: rollio e beccheggio di qualche grado, su e giù di pochi centimetri
        e.set(Math.sin(t * 0.9 + o.f) * 0.035, o.θ, Math.sin(t * 0.7 + o.f * 1.7) * 0.02, 'YXZ'); qt.setFromEuler(e)
        v.set(o.x - cx, acqua - 0.25 + Math.sin(t * 1.1 + o.f) * 0.03, o.z - cz)
        m4.compose(v, qt, sc)
        for (const m of livelli) m.setMatrixAt(i, m4)
      })
      for (const m of livelli) m.instanceMatrix.needsUpdate = true
    }
  }
  posa(0)
  // pali, cime e il pontile coi barchini (porticciolo.ts)
  const extra = b.id === 'lucie' ? porticciolo(scena, posti, b.lungo, acqua, terra) : () => {}
  return leggera ? () => {} : (t: number) => { posa(t); extra(t) }
}

/** Una lucia che attraversa il lago a remi, avanti e indietro, davanti al posto d'ormeggio. Di notte ha la lanterna accesa. */
function attraversa(scena: Scena, b: Ormeggio, g: THREE.Group): (t: number) => void {
  const p = scena.pista, acqua = p.dati.acqua ?? 198.5, [lat0, lon0] = p.dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const sorg = (g.getObjectByName('vicino') ?? g.getObjectByName('lontano')) as THREE.Mesh | undefined
  if (!sorg) return () => {}
  // il giro è un ovale stretto e lungo: si cerca il più lungo che stia tutto in acqua, partendo dalla riva degli ormeggi
  // fra tutti vince quello che passa più vicino alla strada, a parità di lunghezza: dev'essere una cosa che si vede correndo
  let giro: { x: number; z: number; ux: number; uz: number; a: number; b: number } | null = null, voto = -1e9
  const partenze = b.posti.map((q) => [(q.lon - lon0) * kx, -(q.lat - lat0) * 110574]).filter(([x, z]) => Math.abs(p.trova(x, z).d) < 220)
  for (let s = 120; s < p.traguardo - 60; s += 60) for (const l of [-34, 34, -58, 58]) { const a = p.a(s), x = a.x - a.tz * l, z = a.z + a.tx * l; if (p.quotaTerreno(x, z) <= acqua - 0.8) partenze.push([x, z]) }
  for (const [cx, cz] of partenze) for (const lungo of [95, 65, 42]) for (let k = 0; k < 16; k++) {
    const θ = (k / 16) * 2 * Math.PI, ux = Math.cos(θ), uz = Math.sin(θ), x = cx + ux * (lungo + 8), z = cz + uz * (lungo + 8)
    let bene = true, vicina = 1e9, media = 0
    for (let i = 0; i < 28 && bene; i++) {
      const f = ((i * 11) % 28 / 28) * 2 * Math.PI, l = Math.cos(f) * (lungo + 5), m = Math.sin(f) * 17, X = x + ux * l - uz * m, Z = z + uz * l + ux * m
      bene = p.quotaTerreno(X, Z) <= acqua - 0.8
      if (bene) { const q = p.trova(X, Z), d = Math.abs(q.d) - q.larghezza / 2; if (d < 9) bene = false; vicina = Math.min(vicina, d); media += d / 28 }
    }
    const v = lungo * 0.5 - vicina - media * 0.6
    if (bene && v > voto) { voto = v; giro = { x, z, ux, uz, a: lungo, b: 12 } }
  }
  if (!giro) return () => {}
  const box = new THREE.Box3().setFromObject(sorg), dim = box.getSize(new THREE.Vector3()), centro = box.getCenter(new THREE.Vector3()), k = b.lungo / Math.max(dim.x, dim.z)
  const geo = sorg.geometry.clone().applyMatrix4(sorg.matrixWorld); if (!geo.attributes.normal) geo.computeVertexNormals()
  geo.translate(-centro.x, -box.min.y, -centro.z)
  const barca = new THREE.Group(), scafo = new THREE.Mesh(geo, sorg.material), ombre = scena.q.nome !== 'bassa'
  // la scala sta sull'oggetto: nel file i vertici sono compressi fra -1 e 1 e ingranditi lì si schiaccerebbero
  scafo.scale.setScalar(k); if (dim.z > dim.x) scafo.rotation.y = Math.PI / 2
  const tinta = (o: THREE.BufferGeometry, c: string) => { const n = o.toNonIndexed(), q = new THREE.Color(c), a = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([q.r, q.g, q.b], i); n.deleteAttribute('uv'); return n.setAttribute('color', new THREE.BufferAttribute(a, 3)) }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })
  // chi rema: camicia chiara, gilè e cappello di paglia; si piega avanti e indietro coi remi
  const uomo = new THREE.Mesh(mergeGeometries([
    tinta(new THREE.CapsuleGeometry(0.19, 0.42, 3, 8).translate(0, 0.42, 0), '#e9e4d6'), tinta(new THREE.CylinderGeometry(0.21, 0.2, 0.34, 8).translate(0, 0.42, 0), '#5b2f2a'),
    tinta(new THREE.SphereGeometry(0.125, 10, 8).translate(0, 0.94, 0), '#c98f68'), tinta(new THREE.CylinderGeometry(0.25, 0.25, 0.03, 12).translate(0, 1.02, 0), '#d8bd7a'), tinta(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 10).translate(0, 1.09, 0), '#d8bd7a'),
    ...[-1, 1].map((l) => tinta(new THREE.CapsuleGeometry(0.06, 0.42, 2, 6).rotateZ(Math.PI / 2 - 0.35).rotateY(l * 0.5).translate(0.26, 0.56, l * 0.2), '#e9e4d6')),
    ...[-1, 1].map((l) => tinta(new THREE.CapsuleGeometry(0.08, 0.5, 2, 6).rotateZ(Math.PI / 2).translate(0.3, 0.1, l * 0.12), '#30343c')),
  ])!, mat)
  const remo = mergeGeometries([tinta(new THREE.CylinderGeometry(0.028, 0.035, 3.3, 6).rotateX(Math.PI / 2).translate(0, 0, 1.15), '#9a7448'), tinta(new THREE.BoxGeometry(0.17, 0.03, 0.7).translate(0, 0, 2.9), '#b98d58')])!
  const remi = [-1, 1].map((l) => { const r = new THREE.Mesh(remo, mat), perno = new THREE.Group(); perno.position.set(0.5, 0.72, l * 0.62); r.rotation.y = l > 0 ? 0 : Math.PI; perno.add(r); return { perno, l } })
  uomo.position.set(-0.1, 0.42, 0)
  const luce = new THREE.MeshStandardMaterial({ color: '#ffe2ad', emissive: '#ffb24d', emissiveIntensity: 0 }), lanterna = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), luce)
  lanterna.position.set(b.lungo * 0.4, 1.15, 0)
  scena.luminosi.push({ mat: luce, giorno: 0, notte: 4 })
  barca.add(scafo, uomo, lanterna, ...remi.map((r) => r.perno))
  for (const o of [scafo, uomo]) o.castShadow = ombre
  barca.name = 'lucia-in-viaggio'; scena.scena.add(barca)
  const o = giro, perimetro = Math.PI * (3 * (o.a + o.b) - Math.sqrt((3 * o.a + o.b) * (o.a + 3 * o.b)))
  return (t) => {
    // 1,9 metri al secondo; alle punte dell'ovale rallenta e gira largo
    const f = ((t * 1.9) / perimetro) * 2 * Math.PI + 2.2, l = Math.cos(f) * o.a, m = Math.sin(f) * o.b, dl = -Math.sin(f) * o.a, dm = Math.cos(f) * o.b, colpo = t * 2.1
    const vx = o.ux * dl - o.uz * dm, vz = o.uz * dl + o.ux * dm
    barca.position.set(o.x + o.ux * l - o.uz * m, acqua - 0.25 + Math.sin(t * 1.1) * 0.03, o.z + o.uz * l + o.ux * m)
    barca.rotation.set(Math.sin(t * 0.9) * 0.02, Math.atan2(-vz, vx), Math.sin(colpo) * 0.012, 'YXZ')
    uomo.rotation.z = Math.sin(colpo) * 0.28
    for (const { perno, l: lato } of remi) perno.rotation.set(lato * (0.2 + Math.max(0, Math.cos(colpo)) * -0.16), lato * Math.sin(colpo) * -0.55, 0, 'YXZ')
  }
}

// ---------------------------------------------------------------- il cartellino col nome
/** Quando si passa vicino a un luogo, per due secondi il suo nome sotto la targa della via. */
function cartellino(scena: Scena, nomi: { nome: string; x: number; z: number; r: number; prima?: number; visto: boolean }[], dove: () => number | null): (t: number) => void {
  const pista = scena.pista
  if (!document.getElementById('stile-luoghi')) {
    const st = document.createElement('style'); st.id = 'stile-luoghi'
    st.textContent = `.targa-luogo { position: absolute; left: 50%; top: 128px; transform: translateX(-50%); padding: 1px 12px 2px; background: rgba(20,22,28,.72);
      color: #fff; font: 600 15px var(--testo, sans-serif); letter-spacing: .02em; opacity: 0; pointer-events: none; white-space: nowrap; }
      .targa-luogo.vista { animation: targa-luogo 2.4s ease-out forwards; }
      @keyframes targa-luogo { 0% { opacity: 0; } 12%, 80% { opacity: 1; } 100% { opacity: 0; } }
      @media (max-height: 540px) and (orientation: landscape) { .targa-luogo { top: calc(max(8px, env(safe-area-inset-top)) + 80px); font-size: 13px; } }`
    document.head.appendChild(st)
  }
  const sLuogo = nomi.map((n) => pista.trova(n.x, n.z))
  let el: HTMLElement | null = null
  return () => {
    const s = dove()
    if (s === null) return
    for (let i = 0; i < nomi.length; i++) {
      const n = nomi[i], q = sLuogo[i]
      if (n.visto || Math.abs(q.d) > n.r || s < q.s - (n.prima ?? n.r) || s > q.s + 10) continue
      n.visto = true
      const hud = document.querySelector('#interfaccia .hud')
      if (!hud) return
      if (!el || !el.isConnected) { el = document.createElement('div'); el.className = 'targa-luogo'; hud.appendChild(el) }
      el.textContent = n.nome
      el.classList.remove('vista'); void el.offsetWidth; el.classList.add('vista')
    }
  }
}

// ---------------------------------------------------------------- lo stadio
/** Lo stadio Mario Rigamonti – Mario Ceppi (1922), in via Don Giuseppe Pozzi, fra il centro e Castello. Si disegna qui,
 *  come i ponti: campo, tribune, copertura e torri faro sono forme semplici, e in codice restano fedeli alla pianta vera. */
export const STADIO = {
  nome: 'Stadio Rigamonti-Ceppi',
  // il centro del campo e la direzione del suo asse lungo (gradi da nord): dal perimetro del campo in OpenStreetMap
  lat: 45.857766, lon: 9.398851, asse: 153.1,
  tappe: ['castello'],
  fonte: 'OpenStreetMap via Overture (leisure=stadium «Stadio Rigamonti Ceppi», campo 105 × 64 m, quattro grandstand e la copertura della tribuna); altezze delle gradinate e delle torri faro stimate ❓',
  foto: 'disegnato nel codice dalla pianta di OpenStreetMap (ODbL)',
}

/** Le gradinate vere, in metri dal centro del campo: u lungo l'asse (verso la curva sud), v di traverso (verso i distinti).
 *  `fronte` è il lato che guarda il campo; i colori dei seggiolini sono quelli della città, blu e celeste ❓. */
const GRADINATE: { nome: string; u: [number, number]; v: [number, number]; fronte: 'u-' | 'u+' | 'v-' | 'v+'; posti: string; coperta?: boolean }[] = [
  { nome: 'tribuna', u: [-34.4, 35.6], v: [-48.1, -36.7], fronte: 'v+', posti: '#1d4f9c', coperta: true },
  { nome: 'distinti', u: [-55.0, 57.5], v: [37.3, 49.6], fronte: 'v-', posti: '#5fb2e3' },
  { nome: 'curva nord', u: [-71.4, -60.8], v: [-35.0, 36.8], fronte: 'u+', posti: '#3f86cc' },
  { nome: 'curva sud', u: [58.0, 69.1], v: [-35.3, 32.3], fronte: 'u-', posti: '#8a97a6' },
]
/** Le quattro torri faro, agli angoli fra curve e gradinate laterali; alte ❓ 32 m. */
const TORRI: [number, number][] = [[-66, -43], [-66, 43.5], [64.5, -42], [64, 43]]
const ALTA_TORRE = 32

/** Un mucchio di triangoli con colore e «quanta luce dei fari prende di notte» per vertice. */
class Forme {
  P: number[] = []; C: number[] = []; L: number[] = []
  private c = new THREE.Color()
  /** quadrilatero a-b-c-d (in senso antiorario visto da fuori); punti [u, y, v] */
  quad(a: number[], b: number[], c: number[], d: number[], col: string, luce = 0) {
    this.c.set(col)
    for (const p of [a, b, c, a, c, d]) { this.P.push(p[0], p[1], -p[2]); this.C.push(this.c.r, this.c.g, this.c.b); this.L.push(luce) }
  }
  /** scatola allineata agli assi del campo */
  scatola(u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, col: string, luce = 0, sotto = false) {
    const q = (a: number[], b: number[], c: number[], d: number[]) => this.quad(a, b, c, d, col, luce)
    q([u0, y1, v0], [u0, y1, v1], [u1, y1, v1], [u1, y1, v0])
    if (sotto) q([u0, y0, v0], [u1, y0, v0], [u1, y0, v1], [u0, y0, v1])
    q([u0, y0, v0], [u0, y1, v0], [u1, y1, v0], [u1, y0, v0]); q([u1, y0, v1], [u1, y1, v1], [u0, y1, v1], [u0, y0, v1])
    q([u0, y0, v1], [u0, y1, v1], [u0, y1, v0], [u0, y0, v0]); q([u1, y0, v0], [u1, y1, v0], [u1, y1, v1], [u1, y0, v1])
  }
  /** una striscia piatta sul campo (le righe di gesso) da (u0, v0) a (u1, v1), larga `l` */
  riga(u0: number, v0: number, u1: number, v1: number, y: number, col: string, l = 0.12, luce = 1) {
    const du = u1 - u0, dv = v1 - v0, n = Math.hypot(du, dv) || 1, ou = (-dv / n) * l / 2, ov = (du / n) * l / 2
    this.quad([u0 - ou, y, v0 - ov], [u0 + ou, y, v0 + ov], [u1 + ou, y, v1 + ov], [u1 - ou, y, v1 - ov], col, luce)
  }
  /** una forma qualsiasi già fatta (palo, cerchio…) da [x, y, z] locali */
  geometria(g: THREE.BufferGeometry, col: string, luce = 0) {
    const n = g.index ? g.toNonIndexed() : g, P = n.attributes.position
    this.c.set(col)
    for (let i = 0; i < P.count; i++) { this.P.push(P.getX(i), P.getY(i), P.getZ(i)); this.C.push(this.c.r, this.c.g, this.c.b); this.L.push(luce) }
  }
  mesh(mat: THREE.Material) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3))
    g.setAttribute('aLuce', new THREE.Float32BufferAttribute(this.L, 1))
    g.computeVertexNormals()
    return new THREE.Mesh(g, mat)
  }
}

const CEMENTO = '#bdb8ae', CEMENTO_SCURO = '#a39e94', PRATO = ['#3f8b3a', '#4b9a44'], BORDO = '#4f8d47', GESSO = '#f2f2ee'

/** Una gradinata a gradoni: `fronte` dice da che parte sta il campo. Nel dettaglio i gradini coi seggiolini e le scale. */
function gradinata(f: Forme, g: typeof GRADINATE[number], dettaglio: boolean) {
  const lungoU = g.fronte[0] === 'v', [a0, a1] = lungoU ? g.u : g.v, [b0, b1] = lungoU ? g.v : g.u
  const avanti = g.fronte[1] === '+' // il campo sta verso i valori più grandi della traversa
  const D = b1 - b0, file = Math.max(6, Math.floor((D - 1.6) / 0.85)), alzata = 0.4, muretto = 1.3
  // da (lungo l, profondità t dal fronte, quota y) al campo
  const P = (l: number, y: number, t: number) => { const b = avanti ? b1 - t : b0 + t; return lungoU ? [l, y, b] : [b, y, l] }
  // le facce devono guardare fuori: il verso dipende da come cadono gli assi
  const giro = (lungoU ? 1 : -1) * (avanti ? 1 : -1) > 0
  const q = (a: number[], b: number[], c: number[], d: number[], col: string, luce = 0) => giro ? f.quad(a, b, c, d, col, luce) : f.quad(d, c, b, a, col, luce)
  const passo = (D - 1.6) / file, cima = muretto + file * alzata
  // le scale: ogni 11 m un corridoio di cemento in salita
  const scale: [number, number][] = []
  if (dettaglio) { const n = Math.max(1, Math.round((a1 - a0) / 11)); for (let k = 1; k < n; k++) { const m = a0 + ((a1 - a0) * k) / n; scale.push([m - 0.6, m + 0.6]) } }
  const pezzi: [number, number][] = []
  let da = a0
  for (const [s0, s1] of scale) { pezzi.push([da, s0]); da = s1 }
  pezzi.push([da, a1])
  // il muretto verso il campo e il camminamento in basso
  q(P(a0, 0, 0), P(a0, muretto, 0), P(a1, muretto, 0), P(a1, 0, 0), CEMENTO, 0.45)
  q(P(a0, muretto, 0), P(a0, muretto, 1.6), P(a1, muretto, 1.6), P(a1, muretto, 0), CEMENTO_SCURO, 0.45)
  for (let k = 0; k < file; k++) {
    const t0 = 1.6 + k * passo, t1 = t0 + passo, y0 = muretto + k * alzata, y1 = y0 + alzata
    q(P(a0, y0, t0), P(a0, y1, t0), P(a1, y1, t0), P(a1, y0, t0), CEMENTO_SCURO, 0.4) // l'alzata
    if (!dettaglio) { q(P(a0, y1, t0), P(a0, y1, t1), P(a1, y1, t1), P(a1, y1, t0), g.posti, 0.4); continue }
    for (const [l0, l1] of pezzi) {
      // davanti il passaggio, dietro la fila di seggiolini con lo schienale
      const ts = t0 + passo * 0.42
      q(P(l0, y1, t0), P(l0, y1, ts), P(l1, y1, ts), P(l1, y1, t0), CEMENTO, 0.35)
      q(P(l0, y1, ts), P(l0, y1 + 0.18, ts), P(l1, y1 + 0.18, ts), P(l1, y1, ts), g.posti, 0.4)
      q(P(l0, y1 + 0.18, ts), P(l0, y1 + 0.18, t1 - 0.1), P(l1, y1 + 0.18, t1 - 0.1), P(l1, y1 + 0.18, ts), g.posti, 0.4)
      q(P(l0, y1 + 0.18, t1 - 0.1), P(l0, y1 + 0.55, t1 - 0.06), P(l1, y1 + 0.55, t1 - 0.06), P(l1, y1 + 0.18, t1 - 0.1), g.posti, 0.4)
    }
    for (const [l0, l1] of scale) q(P(l0, y1, t0), P(l0, y1, t1), P(l1, y1, t1), P(l1, y1, t0), CEMENTO, 0.35)
  }
  // il muro dietro (con il parapetto) e i fianchi a gradoni
  const dietro = g.coperta ? cima + 5.2 : cima + 1.1
  q(P(a1, -3, D), P(a1, dietro, D), P(a0, dietro, D), P(a0, -3, D), CEMENTO_SCURO, 0)
  q(P(a0, cima, D - 0.25), P(a0, cima + 1.1, D - 0.25), P(a1, cima + 1.1, D - 0.25), P(a1, cima, D - 0.25), CEMENTO, 0.3)
  for (const [l, verso] of [[a0, -1], [a1, 1]] as const) {
    const fianco = (t0: number, t1: number, y: number) => {
      const A = P(l, -3, t0), B = P(l, y, t0), C = P(l, y, t1), E = P(l, -3, t1)
      if (verso < 0) q(E, C, B, A, CEMENTO_SCURO); else q(A, B, C, E, CEMENTO_SCURO)
    }
    fianco(0, 1.6, muretto)
    for (let k = 0; k < file; k++) fianco(1.6 + k * passo, 1.6 + (k + 1) * passo, muretto + (k + 1) * alzata)
    if (g.coperta) fianco(D - 0.3, D, dietro)
  }
  if (!g.coperta) return
  // la copertura: una tettoia di lamiera a sbalzo, appena inclinata verso il campo, coi pilastri dietro e la fascia blu davanti ❓
  const yD = cima + 5.4, yF = cima + 4.3, sbalzo = -1.8
  q(P(a0, yD + 0.35, D + 0.3), P(a0, yF + 0.35, sbalzo), P(a1, yF + 0.35, sbalzo), P(a1, yD + 0.35, D + 0.3), '#d5d8dc', 0)
  q(P(a1, yD, D + 0.3), P(a1, yF, sbalzo), P(a0, yF, sbalzo), P(a0, yD, D + 0.3), '#9aa0a6', 0.25)
  q(P(a0, yF - 0.5, sbalzo), P(a0, yF + 0.45, sbalzo), P(a1, yF + 0.45, sbalzo), P(a1, yF - 0.5, sbalzo), '#1d4f9c', 0.15)
  for (const l of [a0, a1]) q(P(l, yD + 0.35, D + 0.3), P(l, yF + 0.35, sbalzo), P(l, yF, sbalzo), P(l, yD, D + 0.3), '#c8ccd0')
  if (dettaglio) {
    // le travi a sbalzo sotto la lamiera, ogni 7 m
    for (let l = a0 + 0.3; l <= a1; l += (a1 - a0 - 0.6) / Math.round((a1 - a0) / 7)) {
      q(P(l - 0.12, yD, D), P(l - 0.12, yF - 0.05, sbalzo + 0.2), P(l + 0.12, yF - 0.05, sbalzo + 0.2), P(l + 0.12, yD, D), '#7f868d', 0.2)
      q(P(l - 0.12, yD - 1.2, D), P(l - 0.12, yF - 0.05, sbalzo + 0.2), P(l - 0.12, yF, sbalzo + 0.2), P(l - 0.12, yD, D), '#7f868d', 0.2)
    }
  }
}

/** Le righe del campo regolamentare, il prato rasato a strisce, le porte e i cartelloni a bordo campo. */
function campo(f: Forme, dettaglio: boolean) {
  const L = 52.5, W = 31.8, y = 0.02
  // il prato oltre le linee, poi i camminamenti di cemento fino alle gradinate
  f.quad([-60.8, 0, -36.7], [-60.8, 0, 37.3], [58, 0, 37.3], [58, 0, -36.7], CEMENTO_SCURO, 0.5)
  f.quad([-57, y / 2, -34.5], [-57, y / 2, 35], [55.5, y / 2, 35], [55.5, y / 2, -34.5], BORDO, 0.9)
  const strisce = dettaglio ? 14 : 1
  for (let k = 0; k < strisce; k++) {
    const u0 = -L + (2 * L * k) / strisce, u1 = -L + (2 * L * (k + 1)) / strisce
    f.quad([u0, y, -W], [u0, y, W], [u1, y, W], [u1, y, -W], PRATO[k % 2], 1)
  }
  if (!dettaglio) return
  const h = y + 0.06, r = (a: number, b: number, c: number, d: number) => f.riga(a, b, c, d, h, GESSO)
  r(-L, -W, L, -W); r(-L, W, L, W); r(-L, -W, -L, W); r(L, -W, L, W); r(0, -W, 0, W)
  for (const s of [-1, 1]) {
    const g = s * L
    r(g, -20.15, g - s * 16.5, -20.15); r(g - s * 16.5, -20.15, g - s * 16.5, 20.15); r(g - s * 16.5, 20.15, g, 20.15)
    r(g, -9.16, g - s * 5.5, -9.16); r(g - s * 5.5, -9.16, g - s * 5.5, 9.16); r(g - s * 5.5, 9.16, g, 9.16)
    f.riga(g - s * 11, -0.15, g - s * 11, 0.15, h, GESSO, 0.3)
    // la porta: pali e traversa bianchi, la rete grigia dietro
    for (const v of [-3.66, 3.66]) f.scatola(g - 0.06, g + 0.06, 0, 2.44, v - 0.06, v + 0.06, '#ffffff', 0.9)
    f.scatola(g - 0.06, g + 0.06, 2.38, 2.5, -3.72, 3.72, '#ffffff', 0.9)
    f.quad([g + s * 2, 0, -3.66], [g + s * 2, 1.2, -3.66], [g + s * 2, 1.2, 3.66], [g + s * 2, 0, 3.66], '#c9cdd0', 0.5)
  }
  for (let k = 0; k <= 32; k++) { const a = (k / 32) * Math.PI * 2, b = ((k + 1) / 32) * Math.PI * 2; r(Math.cos(a) * 9.15, Math.sin(a) * 9.15, Math.cos(b) * 9.15, Math.sin(b) * 9.15) }
  // i cartelloni a bordo campo: pannelli bassi blu, bianchi e celesti, senza marchi
  const colori = ['#1d4f9c', '#f2f2ee', '#5fb2e3']
  let i = 0
  const fila = (u0: number, v0: number, u1: number, v1: number) => {
    const n = Math.round(Math.hypot(u1 - u0, v1 - v0) / 6)
    for (let k = 0; k < n; k++) {
      const a = k / n, b = (k + 0.96) / n, ua = u0 + (u1 - u0) * a, va = v0 + (v1 - v0) * a, ub = u0 + (u1 - u0) * b, vb = v0 + (v1 - v0) * b
      const c = colori[i++ % 3]
      f.quad([ua, 0, va], [ua, 0.95, va], [ub, 0.95, vb], [ub, 0, vb], c, 0.7); f.quad([ub, 0, vb], [ub, 0.95, vb], [ua, 0.95, va], [ua, 0, va], '#5b6168', 0.3)
    }
  }
  fila(-48, -35.4, 48, -35.4); fila(48, 35.6, -48, 35.6); fila(-56.5, 28, -56.5, -28); fila(55, -28, 55, 28)
  // le panchine coperte davanti alla tribuna
  for (const u of [-9, 6]) { f.scatola(u - 3, u + 3, 0, 0.5, -36.2, -35.6, '#5b6168', 0.4); f.scatola(u - 3, u + 3, 2.1, 2.2, -36.6, -34.9, '#1d4f9c', 0.4); f.scatola(u - 3, u + 3, 0, 2.1, -36.6, -36.45, '#cfd6dc', 0.3) }
}

/** Le torri faro: palo d'acciaio rastremato e la batteria di proiettori girata verso il centro del campo. */
function torri(f: Forme, fari: Forme, dettaglio: boolean) {
  for (const [u, v] of TORRI) {
    f.geometria(new THREE.CylinderGeometry(0.42, 0.85, ALTA_TORRE, dettaglio ? 10 : 6, 1, true).translate(u, ALTA_TORRE / 2 - 1, -v), '#a9afb5')
    // la batteria: un telaio di 7 × 4 m con 4 × 3 proiettori, la faccia (+z) puntata sul centro del campo
    const o = new THREE.Object3D()
    o.position.set(u, ALTA_TORRE + 0.6, -v); o.lookAt(0, 0, 0); o.updateMatrix()
    f.geometria(new THREE.BoxGeometry(7.2, 4.2, 0.45).applyMatrix4(o.matrix), '#868c93')
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) fari.geometria(new THREE.PlaneGeometry(1.45, 1.05).translate(-2.6 + i * 1.73, -1.3 + j * 1.3, 0.24).applyMatrix4(o.matrix), '#ffffff')
  }
}

/** Il corpo basso dietro la tribuna (spogliatoi e uffici, come nella pianta) ❓ altezza. */
function corpi(f: Forme) {
  f.scatola(-12.2, 57.8, -3, 5.5, -63.4, -48.6, '#d8cbb3', 0)
}

/** Costruisce lo stadio, lo mette nel punto vero e ritorna il suo cartellino. */
function mettiStadio(scena: Scena) {
  const pista = scena.pista, leggera = scena.q.nome === 'bassa'
  const [lat0, lon0] = pista.dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const x = (STADIO.lon - lon0) * kx, z = -(STADIO.lat - lat0) * 110574, θ = THREE.MathUtils.degToRad(90 - STADIO.asse)
  const c = Math.cos(θ), s = Math.sin(θ)
  // dal campo (u, v) al mondo: l'asse u va verso la curva sud
  const mondo = (u: number, v: number) => [x + u * c - v * s, z - u * s - v * c] as const
  // il campo è piano: alla quota più alta del terreno sotto il rettangolo, così il prato non ci affonda
  let base = -Infinity
  for (let u = -60; u <= 60; u += 15) for (let v = -36; v <= 36; v += 12) { const [wx, wz] = mondo(u, v); base = Math.max(base, pista.quotaTerreno(wx, wz)) }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, emissive: '#ffffff', emissiveIntensity: 0, side: THREE.DoubleSide })
  // di notte i fari accesi: il prato e le gradinate prendono la luce bianca (meteo.ts alza emissiveIntensity con gli altri luminosi)
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLuce;\nvarying float vLuce;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLuce = aLuce;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLuce;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= vColor.rgb * vLuce;')
  }
  mat.customProgramCacheKey = () => 'stadio'
  const matFari = new THREE.MeshStandardMaterial({ color: '#4a4f56', roughness: 0.35, emissive: '#f3f7ff', emissiveIntensity: 0, side: THREE.DoubleSide })
  scena.luminosi.push({ mat, giorno: 0, notte: leggera ? 0.55 : 0.7 }, { mat: matFari, giorno: 0, notte: leggera ? 2.2 : 5 })
  mat.emissiveIntensity = THREE.MathUtils.lerp(0, leggera ? 0.55 : 0.7, scena.festa.uNotte.value)
  matFari.emissiveIntensity = THREE.MathUtils.lerp(0, leggera ? 2.2 : 5, scena.festa.uNotte.value)
  const lod = new THREE.LOD()
  for (const dettaglio of [true, false]) {
    const f = new Forme(), fari = new Forme()
    campo(f, dettaglio)
    for (const g of GRADINATE) gradinata(f, g, dettaglio)
    torri(f, fari, dettaglio)
    corpi(f)
    const livello = new THREE.Group(), m = f.mesh(mat), l = fari.mesh(matFari)
    m.castShadow = m.receiveShadow = !leggera && dettaglio
    m.name = 'stadio'; l.name = 'stadio-fari'
    livello.add(m, l)
    lod.addLevel(livello, dettaglio ? 0 : leggera ? 160 : 320)
  }
  lod.position.set(x, base, z)
  lod.rotation.y = θ
  lod.name = 'luogo-stadio'
  lod.updateMatrixWorld(true)
  scena.scena.add(lod)
  // via gli alberi generici dentro il recinto
  radura(scena, x, z, 0, (wx, wz) => {
    const dx = wx - x, dz = wz - z, u = dx * c - dz * s, v = -dx * s - dz * c
    return Math.abs(u + 1) < 74 && v > -64 && v < 51
  })
  // lo stadio sta oltre le case, a 240 m dalla strada: il nome compare negli ultimi 60 m prima del punto più vicino
  return { nome: STADIO.nome, x, z, r: 300, prima: 60, visto: false }
}

// ---------------------------------------------------------------- i ponti
/** Il ponte Azzone Visconti (1336–1338, undici arcate, 131 metri) e le travi degli altri ponti, dove la strada passa sull'acqua. */
function ponti(scena: Scena) {
  const p = scena.pista, acqua = p.dati.acqua ?? 198.5
  const vie = (p.dati as DatiTappa & { vie?: [string, number, string][] }).vie ?? []
  // i tratti sopra l'acqua (almeno 15 m), col nome della via in cui cadono
  const tratti: { s0: number; s1: number; nome: string }[] = []
  let da = -1
  for (let s = 0; s <= p.lunghezza; s += 2) {
    const q = p.a(s), sotto = p.quotaTerreno(q.x, q.z) < acqua - 0.3
    if (sotto && da < 0) da = s
    if ((!sotto || s + 2 > p.lunghezza) && da >= 0) {
      if (s - da >= 15) {
        let m = 0, nome = ''
        for (const [n, l] of vie) { if (m + l >= (da + s) / 2) { nome = n; break } m += l }
        tratti.push({ s0: da, s1: s, nome })
      }
      da = -1
    }
  }
  for (const t of tratti) {
    const vecchio = /Azzone Visconti/i.test(t.nome)
    const aggiungi = (g: THREE.BufferGeometry, mat: THREE.Material, nome: string, ombra = true) => {
      const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = ombra; m.name = nome; scena.scena.add(m)
    }
    if (!vecchio) { aggiungi(ponteDiCemento(p, t.s0, t.s1, acqua), new THREE.MeshStandardMaterial({ color: '#b9b6ae', roughness: 0.9 }), 'ponte'); continue }
    const g = ponteDiPietra(p, t.s0, t.s1, acqua), pietra = materialePietra(), conci = pietra.clone()
    // pietra di Lecco: calda e macchiata sui muri, più chiara sui conci e sui basamenti
    pietra.color.set('#ece6d8'); conci.color.set('#ffffff')
    aggiungi(g.pietra, pietra, 'ponteVecchio'); aggiungi(g.conci, conci, 'ponteVecchio')
    aggiungi(g.ferro, new THREE.MeshStandardMaterial({ color: '#5a3a30', roughness: 0.65, metalness: 0.2 }), 'ponteVecchio')
    aggiungi(g.ringhiera, materialeRinghiera(), 'ponteVecchio', false)
  }
}

/** Da coordinate «lungo il ponte» (u metri dall'inizio, v quota, d metri a destra dell'asse) al mondo. */
function curvo(p: Pista, s0: number) {
  return (u: number, v: number, d: number, out: number[]) => {
    const q = p.a(s0 + u)
    out.push(q.x - q.tz * d, v, q.z + q.tx * d)
  }
}

/** Le undici campate vere, da Lecco verso Malgrate (misurate a occhio sulle foto: conta la proporzione). La sesta è la grande. */
const CAMPATE = [6.4, 6.4, 6.8, 8.4, 9.6, 14, 10.4, 7.6, 7, 8.6, 9.4]

/** Il ponte vecchio com'è oggi: piano, di pietra chiara, archi a tutto sesto col loro giro di conci, pile quadrate coi
 *  contrafforti tozzi e il basamento a filo d'acqua; ai lati le passerelle di ferro bruno su mensole, coi tubi sotto. */
function ponteDiPietra(p: Pista, s0: number, s1: number, acqua: number) {
  s0 -= 4; s1 += 4 // si appoggia un po' oltre l'acqua, sulle spalle
  const L = s1 - s0, n = CAMPATE.length, w = Math.max(...[0, 0.25, 0.5, 0.75, 1].map((t) => p.a(s0 + L * t).w)) / 2 + 0.55
  const strada = (u: number) => p.a(s0 + u).y - 0.06, fondo = acqua - 2.6, daLecco = p.a(s0).x > p.a(s1).x // Lecco è a est
  const luci = daLecco ? CAMPATE : [...CAMPATE].reverse(), tot = luci.reduce((a, b) => a + b, 0), pila = (L * 0.25) / (n + 1), k = (L - pila * (n + 1)) / tot
  const archi: { a: number; b: number; freccia: number; piede: number }[] = []
  let u = pila
  for (const luce of luci) {
    const c = luce * k, alto = strada(u + c / 2) - 1.15 - acqua, freccia = Math.max(1, Math.min(c / 2, alto - 0.7))
    archi.push({ a: u, b: u + c, freccia, piede: acqua + Math.max(0.7, Math.min(alto - freccia, 2.6)) }); u += c + pila
  }
  /** i punti del giro dell'arco, da destra a sinistra, allargato di `più` */
  const giro = (a: (typeof archi)[number], più = 0) => {
    const c = a.b - a.a, R = (c * c / 4 + a.freccia * a.freccia) / (2 * a.freccia), cy = a.piede + a.freccia - R, φ = Math.asin(Math.min(1, c / 2 / R)), punti: [number, number][] = []
    const Φ = a.freccia > c / 2 - 0.01 ? Math.PI / 2 : φ
    for (let i = 0; i <= 20; i++) { const t = Math.PI / 2 - Φ + (i / 20) * 2 * Φ; punti.push([(a.a + a.b) / 2 + Math.cos(t) * (R + più), cy + Math.sin(t) * (R + più)]) }
    return punti
  }
  const forma = new THREE.Shape(), passi = Math.ceil(L / 2)
  forma.moveTo(0, fondo); forma.lineTo(L, fondo)
  for (let i = passi; i >= 0; i--) { const uu = (i / passi) * L; forma.lineTo(uu, strada(uu)) }
  forma.lineTo(0, fondo)
  for (const a of archi) {
    const buco = new THREE.Path(); buco.moveTo(a.b, acqua - 2)
    for (const [x, y] of giro(a)) buco.lineTo(x, y)
    buco.lineTo(a.a, acqua - 2); forma.holes.push(buco)
  }
  const pietra = [estrudi(new THREE.ExtrudeGeometry(forma, { depth: 2 * w, bevelEnabled: false }), p, s0, -w)], conci: THREE.BufferGeometry[] = [], ferro: THREE.BufferGeometry[] = []
  /** una scatola: da u0 a u1 lungo il ponte, da y0 a y1, da d0 a d1 di lato */
  const scatola = (dove: THREE.BufferGeometry[], u0: number, u1: number, y0: number, y1: number, d0: number, d1: number) => {
    const g = new THREE.BoxGeometry(u1 - u0, y1 - y0, Math.abs(d1 - d0)).toNonIndexed().translate((u0 + u1) / 2, (y0 + y1) / 2, (d0 + d1) / 2)
    dove.push(estrudi(g, p, s0, 0))
  }
  for (const lato of [-1, 1]) {
    // il giro di conci intorno a ogni arco, appena in fuori: uno per uno, così si leggono le giunture
    for (const a of archi) {
      const dentro = giro(a), fuori = giro(a, 0.62)
      for (let i = 0; i < 20; i++) {
        const x = (t: number, q: [number, number][]) => [q[i][0] + (q[i + 1][0] - q[i][0]) * t, q[i][1] + (q[i + 1][1] - q[i][1]) * t] as const
        const f = new THREE.Shape(); [x(0.04, dentro), x(0.96, dentro), x(0.96, fuori), x(0.04, fuori)].forEach(([X, Y], j) => (j ? f.lineTo(X, Y) : f.moveTo(X, Y)))
        conci.push(estrudi(new THREE.ExtrudeGeometry(f, { depth: 0.1, bevelEnabled: false }), p, s0, lato > 0 ? w : -w - 0.1))
      }
    }
    // i contrafforti quadrati davanti alle pile, col cappello piatto, e il basamento largo a filo d'acqua
    for (let i = 1; i < n; i++) {
      const m = (archi[i - 1].b + archi[i].a) / 2, h = pila / 2 + 0.05, cima = acqua + Math.max(2, (strada(m) - acqua) * 0.62)
      scatola(pietra, m - h, m + h, fondo, cima, lato * (w - 0.1), lato * (w + 1.7))
      scatola(conci, m - h - 0.14, m + h + 0.14, cima, cima + 0.24, lato * (w - 0.1), lato * (w + 1.86))
      scatola(conci, m - h - 0.8, m + h + 0.8, fondo, acqua + 0.28, lato * (w - 0.5), lato * (w + 2.7))
    }
  }
  // le passerelle: trave, piano, mensole ogni tre metri e mezzo, due tubi e la ringhiera coi montanti
  const FUORI = w + 1.35, rete: number[] = [], reteU: number[] = [], metti = curvo(p, s0)
  for (const lato of [-1, 1]) for (let i = 0; i < passi; i++) {
    const u0 = (i / passi) * L, u1 = ((i + 1) / passi) * L, y = (strada(u0) + strada(u1)) / 2 + 0.1
    scatola(ferro, u0, u1, y - 0.12, y, lato * (w - 0.05), lato * FUORI)
    scatola(ferro, u0, u1, y - 0.34, y - 0.12, lato * (FUORI - 0.12), lato * FUORI)
    scatola(ferro, u0, u1, y - 0.62, y - 0.44, lato * (w + 0.3), lato * (w + 0.48)); scatola(ferro, u0, u1, y - 0.6, y - 0.48, lato * (w + 0.62), lato * (w + 0.74))
    scatola(ferro, u0, u1, y + 1.06, y + 1.14, lato * (FUORI - 0.1), lato * (FUORI - 0.02)); scatola(ferro, u0, u1, y + 0.1, y + 0.15, lato * (FUORI - 0.08), lato * (FUORI - 0.04))
    scatola(ferro, u0 - 0.04, u0 + 0.04, y - 0.1, y + 1.1, lato * (FUORI - 0.1), lato * (FUORI - 0.02))
    if (i % 2 === 0) scatola(ferro, u0 - 0.06, u0 + 0.06, y - 0.72, y - 0.12, lato * (w - 0.05), lato * (w + 0.95))
    const d = lato * (FUORI - 0.06), q: number[][] = [[u0, y + 0.12], [u1, y + 0.12], [u1, y + 1.08], [u0, y + 0.12], [u1, y + 1.08], [u0, y + 1.08]]
    for (const [a, b] of q) { metti(a, b, d, rete); reteU.push(a / 1.12, b > y + 0.5 ? 1 : 0) }
  }
  const ringhiera = new THREE.BufferGeometry()
  ringhiera.setAttribute('position', new THREE.Float32BufferAttribute(rete, 3)); ringhiera.setAttribute('uv', new THREE.Float32BufferAttribute(reteU, 2)); ringhiera.computeVertexNormals()
  return { pietra: unisci(pietra), conci: unisci(conci), ferro: unisci(ferro), ringhiera }
}

/** Le bacchette della ringhiera: una trama che da lontano sfuma in un velo, così non sfarfalla. */
function materialeRinghiera() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 8
  const g = c.getContext('2d')!; g.fillStyle = '#5a3a30'; for (let k = 0; k < 8; k++) g.fillRect(k * 16 + 6, 0, 4, 8)
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.7 })
}

/** Ponti moderni: trave di cemento sotto la carreggiata, marciapiedi e pile a lama. */
function ponteDiCemento(p: Pista, s0: number, s1: number, acqua: number) {
  s0 -= 3; s1 += 3
  const L = s1 - s0, w = p.a(s0 + L / 2).w / 2 + 1.6, passi = Math.ceil(L / 2), strada = (u: number) => p.a(s0 + u).y - 0.06
  const trave = new THREE.Shape()
  trave.moveTo(0, strada(0) - 1.6)
  for (let i = 0; i <= passi; i++) { const u = (i / passi) * L; trave.lineTo(u, strada(u)) }
  for (let i = passi; i >= 0; i--) { const u = (i / passi) * L; trave.lineTo(u, strada(u) - 1.6) }
  const pezzi = [estrudi(new THREE.ExtrudeGeometry(trave, { depth: 2 * w, bevelEnabled: false }), p, s0, -w)]
  const campate = Math.max(1, Math.round(L / 32))
  for (let i = 1; i < campate; i++) {
    const u = (i / campate) * L, top = strada(u) - 1.5
    const g = new THREE.BoxGeometry(1.4, top - acqua + 3, 2 * w - 2).toNonIndexed(), P = g.attributes.position, out: number[] = []
    for (let k = 0; k < P.count; k++) curvo(p, s0)(u + P.getX(k), (top + acqua - 3) / 2 + P.getY(k), P.getZ(k), out)
    g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); pezzi.push(g)
  }
  return unisci(pezzi)
}

/** Una forma estrusa (x lungo il ponte, y quota, z spessore) piegata lungo la strada. */
function estrudi(g: THREE.BufferGeometry, p: Pista, s0: number, d0: number) {
  const P = g.attributes.position, out: number[] = [], f = curvo(p, s0)
  for (let k = 0; k < P.count; k++) f(P.getX(k), P.getY(k), d0 + P.getZ(k), out)
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3))
  return g.index ? g.toNonIndexed() : g
}

/** Tutti i pezzi in una geometria, con le coordinate della trama proiettate sulla faccia (blocchi di 1 m circa). */
function unisci(pezzi: THREE.BufferGeometry[]) {
  const P: number[] = []
  for (const g of pezzi) { const a = g.attributes.position; for (let k = 0; k < a.count; k++) P.push(a.getX(k), a.getY(k), a.getZ(k)) }
  const UV: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3()
  for (let i = 0; i < P.length; i += 9) {
    a.fromArray(P, i); b.fromArray(P, i + 3); c.fromArray(P, i + 6)
    n.subVectors(c, b).cross(b.clone().sub(a)).normalize()
    for (const v of [a, b, c]) {
      if (Math.abs(n.y) > 0.7) UV.push(v.x / 4, v.z / 4)
      else if (Math.abs(n.x) > Math.abs(n.z)) UV.push(v.z / 4, v.y / 4)
      else UV.push(v.x / 4, v.y / 4)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2))
  g.computeVertexNormals()
  return g
}

/** Conci di pietra grigia a corsi irregolari, con i giunti di malta: 4 × 4 m di muro. */
function materialePietra() {
  const c = document.createElement('canvas'); c.width = c.height = 512
  const g = c.getContext('2d')!, r = (() => { let s = 7; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 } })()
  g.fillStyle = '#9d978b'; g.fillRect(0, 0, 512, 512)
  let y = 0
  while (y < 512) {
    const h = Math.min(512 - y, 30 + Math.floor(r() * 26))
    let x = -Math.floor(r() * 60)
    while (x < 512) {
      const l = 50 + r() * 70, t = 0.84 + r() * 0.22, v = r() * 10
      g.fillStyle = `rgb(${Math.round((182 + v) * t)},${Math.round((176 + v) * t)},${Math.round((163 + v * 0.6) * t)})`
      g.fillRect(x + 2, y + 2, l - 4, h - 4)
      // un po' di grana e di sporco in basso
      for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(${r() < 0.5 ? '255,255,250' : '60,55,48'},${0.05 + r() * 0.07})`; g.fillRect(x + 2 + r() * (l - 8), y + 2 + r() * (h - 8), 3 + r() * 8, 2 + r() * 5) }
      x += l
    }
    y += h
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.93 })
}
