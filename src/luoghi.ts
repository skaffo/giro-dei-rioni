// I luoghi simbolo di Lecco, quelli che un lecchese riconosce subito: il campanile di San Nicolò, la Torre Viscontea, il
// monumento a Manzoni, il ponte Azzone Visconti, la chiesa di Pescarenico, il castello dell'Innominato, le chiese dei rioni.
// Ogni luogo sta nel punto vero (coordinate delle categorie di Wikimedia Commons, verificate sulla pianta del rilievo
// regionale), alto quanto è alto davvero, e prende il posto della casa generica che case.ts metterebbe lì.
// I modelli nascono con Meshy da foto libere di Commons (autori e licenze qui sotto e nei crediti) e si preparano con
// scripts/luoghi-meshy.mjs; si scaricano solo quelli della tappa in corso. I ponti si disegnano qui, sopra l'acqua vera.

import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { DatiTappa, Pista } from './pista'
import type { Scena } from './scena'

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
    // il «Matitone»: la base tonda è una torre delle antiche mura, sopra sale il campanile
    id: 'san-nicolo', nome: 'Campanile di San Nicolò', lat: 45.856970, lon: 9.389084, verso: 247, alto: 96, pianta: [19.5, 19.5], affonda: 1,
    file: 'san-nicolo.glb', tappe: ['centro', 'pescarenico', 'castello', 'sangiovanni', 'lario-2', 'lario-3'],
    togli: [[45.856970, 9.389084]], illuminato: true, chiaro: 1.45,
    fonte: 'Commons, «San Nicolò (Lecco) - Church tower»; pianta del DBGT (torre di 9 m su base tonda di 18 m)',
    foto: '«Basilica San Nicolo Matitone» di Maurizio Moro5153, CC BY-SA 4.0',
  },
  {
    // Francesco Confalonieri, 1891: Manzoni seduto, in bronzo, sul piedistallo di granito coi bassorilievi
    id: 'manzoni', nome: 'Monumento ad Alessandro Manzoni', lat: 45.85191, lon: 9.39224, verso: 200, alto: 7.5, affonda: 0.3,
    file: 'manzoni.glb', tappe: ['centro', 'lario-2', 'lario-3'], illuminato: true, chiaro: 1.1, radura: 5,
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
    id: 'lucie', file: 'lucia.glb', lungo: 7, tappe: ['pescarenico', 'centro', 'lario-2', 'lario-3'],
    posti: [{ lat: 45.84550, lon: 9.39660, n: 6 }, { lat: 45.85497, lon: 9.38909, n: 4 }],
    foto: 'disegnata con Meshy dalla descrizione della barca tradizionale',
  },
]

/** Le righe dei crediti (info.ts): da quali foto libere nascono i modelli dei luoghi. */
export const creditiLuoghi = () => LUOGHI.map((l) => `${l.nome}: ${l.foto}`).join('; ') + '; le «lucie»: ' + BARCHE[0].foto

const visibili = (id: string) => LUOGHI.filter((l) => l.tappe.includes(id))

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

export interface Caricati { luoghi: { luogo: Luogo; scena: THREE.Group }[]; barche: { barca: Ormeggio; scena: THREE.Group }[] }

let caricatore: GLTFLoader | null = null
/** Scarica i modelli della tappa (insieme al resto) e toglie dal rilievo le case che sostituiscono. */
export function caricaLuoghi(dati: DatiTappa): Promise<Caricati> {
  togliEdifici(dati)
  caricatore ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const c = caricatore
  return Promise.all(visibili(dati.id).map((luogo) => c.loadAsync(`./luoghi/${luogo.file}`)
    .then((g) => ({ luogo, scena: g.scene }))
    .catch((e) => { console.warn('[luoghi] manca', luogo.file, e); return null })))
    .then(async (l) => ({
      luoghi: l.filter((x): x is { luogo: Luogo; scena: THREE.Group } => !!x),
      barche: (await Promise.all(BARCHE.filter((b) => b.tappe.includes(dati.id)).map((barca) => c.loadAsync(`./luoghi/${barca.file}`)
        .then((g) => ({ barca, scena: g.scene })).catch(() => null)))).filter((x): x is { barca: Ormeggio; scena: THREE.Group } => !!x),
    }))
}

/** Nasconde gli alberi generici (le istanze 'alberi' di scena e suolo) dentro il cerchio del luogo. */
function radura(scena: Scena, x: number, z: number, r: number) {
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), zero = new THREE.Matrix4().makeScale(0, 0, 0)
  scena.scena.traverse((o) => {
    const im = o as THREE.InstancedMesh
    if (!im.isInstancedMesh || im.name !== 'alberi') return
    let tolti = 0
    for (let i = 0; i < im.count; i++) {
      v.setFromMatrixPosition(im.getMatrixAt(i, m))
      if (Math.hypot(v.x - x, v.z - z) < r) { im.setMatrixAt(i, zero); tolti++ }
    }
    if (tolti) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere() }
  })
}

/** Mette i luoghi nella scena: modelli, ponti e il cartellino col nome. `dove()` = metri percorsi, o null fuori gara. */
export async function mettiLuoghi(scena: Scena, attesa: Promise<Caricati>, dove: () => number | null) {
  const pista = scena.pista, leggera = scena.q.nome === 'bassa'
  ponti(scena)
  let caricati: Caricati
  try { caricati = await attesa } catch { return }
  const [lat0, lon0] = pista.dati.origine, kx = 111320 * Math.cos((lat0 * Math.PI) / 180)
  const nomi: { nome: string; x: number; z: number; r: number; visto: boolean }[] = []
  for (const { luogo: l, scena: g } of caricati.luoghi) {
    const x = (l.lon - lon0) * kx, z = -(l.lat - lat0) * 110574
    const lod = new THREE.LOD(), vicino = g.getObjectByName('vicino'), lontano = g.getObjectByName('lontano')
    // misure del modello (com'è nel file: centrato, base a zero, facciata verso +z)
    const box = new THREE.Box3().setFromObject(g), dim = box.getSize(new THREE.Vector3())
    const k = l.alto / dim.y, sx = l.pianta ? l.pianta[0] / dim.x : k, sz = l.pianta ? l.pianta[1] / dim.z : k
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
  for (const b of caricati.barche) ognuno.push(ormeggia(scena, b.barca, b.scena))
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
  const posti: { x: number; z: number; θ: number; f: number; gr: number }[] = []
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
      posti.push({ x: c.x, z: c.z, θ: Math.atan2(-c.gz, c.gx) + (Math.random() - 0.5) * 0.12, f: Math.random() * 6, gr }); messi++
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
  return leggera ? () => {} : posa
}

// ---------------------------------------------------------------- il cartellino col nome
/** Quando si passa vicino a un luogo, per due secondi il suo nome sotto la targa della via. */
function cartellino(scena: Scena, nomi: { nome: string; x: number; z: number; r: number; visto: boolean }[], dove: () => number | null): (t: number) => void {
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
      if (n.visto || Math.abs(q.d) > n.r || s < q.s - n.r || s > q.s + 10) continue
      n.visto = true
      const hud = document.querySelector('#interfaccia .hud')
      if (!hud) return
      if (!el || !el.isConnected) { el = document.createElement('div'); el.className = 'targa-luogo'; hud.appendChild(el) }
      el.textContent = n.nome
      el.classList.remove('vista'); void el.offsetWidth; el.classList.add('vista')
    }
  }
}

// ---------------------------------------------------------------- i ponti
/** Le arcate di pietra del ponte Azzone Visconti (1336–1338) e le travi degli altri ponti, dove la strada passa sull'acqua. */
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
    const g = vecchio ? ponteDiPietra(p, t.s0, t.s1, acqua) : ponteDiCemento(p, t.s0, t.s1, acqua)
    const mat = vecchio ? materialePietra() : new THREE.MeshStandardMaterial({ color: '#b9b6ae', roughness: 0.9 })
    const m = new THREE.Mesh(g, mat)
    m.castShadow = m.receiveShadow = true
    m.name = vecchio ? 'ponteVecchio' : 'ponte'
    scena.scena.add(m)
  }
}

/** Da coordinate «lungo il ponte» (u metri dall'inizio, v quota, d metri a destra dell'asse) al mondo. */
function curvo(p: Pista, s0: number) {
  return (u: number, v: number, d: number, out: number[]) => {
    const q = p.a(s0 + u)
    out.push(q.x - q.tz * d, v, q.z + q.tx * d)
  }
}

/** Il ponte vecchio: undici arcate a tutto sesto o ribassate dove la strada è più bassa, pile coi rostri, parapetto. */
function ponteDiPietra(p: Pista, s0: number, s1: number, acqua: number) {
  // si appoggia un po' oltre l'acqua, sulle spalle
  s0 -= 4; s1 += 4
  const L = s1 - s0, n = 11, pila = 2.6, w = Math.max(...[0, 0.25, 0.5, 0.75, 1].map((t) => p.a(s0 + L * t).w)) / 2 + 0.7
  const strada = (u: number) => p.a(s0 + u).y - 0.06, fondo = acqua - 2.6, imposta = acqua + 1.1
  // le campate: più larghe dove c'è più altezza (al centro, sulla schiena d'asino)
  const pesi: number[] = []
  for (let i = 0; i < n; i++) pesi.push(Math.max(1, strada(((i + 0.5) / n) * L) - imposta - 1.2))
  const tot = pesi.reduce((a, b) => a + b, 0), luce = L - pila * (n + 1)
  const archi: { a: number; b: number; freccia: number }[] = []
  let u = pila
  for (let i = 0; i < n; i++) {
    const c = (luce * pesi[i]) / tot, m = u + c / 2
    archi.push({ a: u, b: u + c, freccia: Math.max(1.2, Math.min(c / 2, strada(m) - imposta - 1.1)) })
    u += c + pila
  }
  // la sagoma vista di fianco: dal fondo alla strada (con il parapetto sopra), con i vuoti delle arcate
  const forma = new THREE.Shape(), passi = Math.ceil(L / 2)
  forma.moveTo(0, fondo)
  forma.lineTo(L, fondo)
  for (let i = passi; i >= 0; i--) { const uu = (i / passi) * L; forma.lineTo(uu, strada(uu)) }
  forma.lineTo(0, fondo)
  for (const a of archi) {
    const c = a.b - a.a, R = (c * c / 4 + a.freccia * a.freccia) / (2 * a.freccia), cy = imposta + a.freccia - R, cx = (a.a + a.b) / 2
    const φ = Math.asin(Math.min(1, c / 2 / R)), buco = new THREE.Path()
    buco.moveTo(a.a, acqua - 1.5)
    for (let k = 0; k <= 16; k++) { const t = Math.PI / 2 + φ - (k / 16) * 2 * φ; buco.lineTo(cx + Math.cos(t) * R, cy + Math.sin(t) * R) }
    buco.lineTo(a.b, acqua - 1.5)
    forma.holes.push(buco)
  }
  const pezzi: THREE.BufferGeometry[] = []
  pezzi.push(estrudi(new THREE.ExtrudeGeometry(forma, { depth: 2 * w, bevelEnabled: false, curveSegments: 2 }), p, s0, -w))
  // il parapetto: un muretto di pietra di 1 m, oltre le transenne
  for (const lato of [-1, 1]) {
    const par = new THREE.Shape(); par.moveTo(0, strada(0) - 0.3)
    for (let i = 0; i <= passi; i++) { const uu = (i / passi) * L; par.lineTo(uu, strada(uu) + 0.95) }
    for (let i = passi; i >= 0; i--) { const uu = (i / passi) * L; par.lineTo(uu, strada(uu) - 0.3) }
    pezzi.push(estrudi(new THREE.ExtrudeGeometry(par, { depth: 0.45, bevelEnabled: false }), p, s0, lato > 0 ? w : -w - 0.45))
  }
  // le pile coi rostri appuntiti, a monte e a valle, fino a metà arcata
  for (let i = 1; i < n; i++) {
    const m = (archi[i - 1].b + archi[i].a) / 2, alto = imposta + Math.min(archi[i - 1].freccia, archi[i].freccia) * 0.55
    for (const lato of [-1, 1]) {
      const t = new THREE.Shape(); t.moveTo(-pila / 2, 0); t.lineTo(pila / 2, 0); t.lineTo(0, pila * 0.95); t.lineTo(-pila / 2, 0)
      const g = new THREE.ExtrudeGeometry(t, { depth: alto - fondo, bevelEnabled: false }).rotateX(-Math.PI / 2) // ora y = quota, la punta verso -z
      const P = g.attributes.position, out: number[] = []
      for (let k = 0; k < P.count; k++) curvo(p, s0)(m + P.getX(k), fondo + P.getY(k), lato * (w - P.getZ(k)), out)
      // in punta, un cappello di pietra
      g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); pezzi.push(g)
      const cap = new THREE.ConeGeometry(pila * 0.62, 1.5, 3, 1).toNonIndexed(), C = cap.attributes.position, o2: number[] = []
      for (let k = 0; k < C.count; k++) curvo(p, s0)(m + C.getX(k), alto + 0.75 + C.getY(k), lato * (w + 0.35 + C.getZ(k)), o2)
      cap.setAttribute('position', new THREE.Float32BufferAttribute(o2, 3)); pezzi.push(cap)
    }
  }
  return unisci(pezzi)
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
