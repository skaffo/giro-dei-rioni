// La funivia dei Piani d'Erna, dove sta davvero (OpenStreetMap, public/piste/ferrovie.json): da Versasio ai Piani,
// circa 1,5 km in una campata sola, senza piloni in mezzo. È a va e vieni: due cabine sulle stesse funi, una sale
// mentre l'altra scende, si incrociano a metà e si fermano un po' in stazione. Funi portanti e traente con la
// loro freccia (la catenaria, qui una parabola), mai sotto i 15 m dal pendio; le stazioni sono due blocchi di cemento.
// Le cabine sono un modello Meshy senza scritte né marchi (public/luoghi/cabina.glb). Si vede dalle tappe che hanno
// la montagna nel riquadro lontano; dalle altre non c'è.

import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { DatiFerrovie } from './ferrovia'
import type { Pista } from './pista'

export interface Funivia { aggiorna(dt: number, occhio: THREE.Vector3, notte: number): void }

const SCARTAMENTO = 3.4 // fra le due vie, una per cabina
const VELOCITA = 9 // m/s, quella delle funivie a va e vieni
const SOSTA = 40 // secondi in stazione
const ALTA = 11 // la fune esce dalla stazione a questa altezza

export function creaFunivia(sc: THREE.Scene, f: DatiFerrovie['funivia'], pista: Pista, leggera: boolean, quota?: (x: number, z: number) => number): Funivia | null {
  const [lat0, lon0] = pista.dati.origine, k = Math.cos((lat0 * Math.PI) / 180)
  const xy = ([lat, lon]: [number, number]) => new THREE.Vector2((lon - lon0) * 111320 * k, -(lat - lat0) * 110574)
  const da = xy(f.da), a = xy(f.a), L = pista.dati.lontano
  // fuori dal riquadro lontano della tappa non la si vedrebbe (e la quota non si sa)
  const dentro = (p: THREE.Vector2) => p.x > L.x0 && p.y > L.z0 && p.x < L.x0 + (L.n - 1) * L.cella && p.y < L.z0 + (L.n - 1) * L.cella
  if (!dentro(da) || !dentro(a)) return null
  // oltre i 5 km sarebbe meno di un pixel
  if (!pista.dati.percorso.some((p) => Math.hypot(p[0] - da.x, p[2] - da.y) < 5000)) return null
  const h = quota ?? ((x: number, z: number) => pista.quotaTerreno(x, z))
  const dir = a.clone().sub(da), lungo = dir.length(); dir.normalize()
  const lato = new THREE.Vector2(-dir.y, dir.x)
  const y0 = h(da.x, da.y) + ALTA, y1 = h(a.x, a.y) + ALTA
  // la freccia: il 4% della campata, ma la fune deve stare almeno 15 m sopra il pendio
  let freccia = lungo * 0.04
  for (let u = 0.05; u < 0.96; u += 0.01) {
    const x = da.x + dir.x * lungo * u, z = da.y + dir.y * lungo * u, sotto = 4 * u * (1 - u)
    const libero = y0 + (y1 - y0) * u - h(x, z) - 15
    if (sotto > 0 && freccia * sotto > libero) freccia = Math.max(0, libero / sotto)
  }
  const fune = (u: number, d: number, giu: number, o: THREE.Vector3) => o.set(
    da.x + dir.x * lungo * u + lato.x * d, y0 + (y1 - y0) * u - freccia * 4 * u * (1 - u) - giu, da.y + dir.y * lungo * u + lato.y * d)

  const gruppo = new THREE.Group(); gruppo.name = 'funivia'; sc.add(gruppo)
  // le funi: per ogni via due portanti e la traente poco sotto
  const punti: number[] = [], v = new THREE.Vector3(), w = new THREE.Vector3(), N = 120
  for (const via of [-1, 1]) for (const [d, giu] of [[-0.35, 0], [0.35, 0], [0, 0.7]]) for (let i = 0; i < N; i++) {
    fune(i / N, via * SCARTAMENTO / 2 + d, giu, v); fune((i + 1) / N, via * SCARTAMENTO / 2 + d, giu, w); punti.push(v.x, v.y, v.z, w.x, w.y, w.z)
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(punti, 3))
  gruppo.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#2b2b2b', transparent: true, opacity: 0.8 })))

  // le stazioni: un blocco di cemento col tetto, aperto dalla parte delle funi
  const cemento = new THREE.MeshStandardMaterial({ color: '#b3aea4', roughness: 0.95 }), tetto = new THREE.MeshStandardMaterial({ color: '#5b5f63', roughness: 0.7 })
  const luce = new THREE.MeshBasicMaterial({ color: '#ffd9a0' }), rossa = new THREE.MeshBasicMaterial({ color: '#ff2a1a' })
  const lampade: THREE.Mesh[] = []
  for (const [p, verso, y] of [[da, 1, y0 - ALTA], [a, -1, y1 - ALTA]] as const) {
    const s = new THREE.Group()
    const corpo = new THREE.Mesh(new THREE.BoxGeometry(12, 9, 16).translate(0, 4.5, -8 * verso + 2 * verso), cemento)
    const sopra = new THREE.Mesh(new THREE.BoxGeometry(13, 0.6, 18).translate(0, 9.3, -6 * verso), tetto)
    corpo.castShadow = sopra.castShadow = !leggera; corpo.receiveShadow = true
    // il fondamento scende nel pendio, così la stazione non resta sospesa dalla parte a valle
    const piede = new THREE.Mesh(new THREE.BoxGeometry(12, 8, 16).translate(0, -4, -6 * verso), cemento)
    s.add(corpo, sopra, piede)
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(8, 1.2, 0.1).translate(0, 6.5, 2 * verso + 0.06 * verso), luce); s.add(lamp); lampade.push(lamp)
    // la luce rossa per gli elicotteri, in cima
    const r = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 6).translate(0, 10, -6 * verso), rossa); s.add(r); lampade.push(r)
    s.position.set(p.x, y, p.y); s.rotation.y = Math.atan2(dir.x, dir.y)
    gruppo.add(s)
  }

  // le due cabine
  const cabine: THREE.Object3D[] = []
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('./luoghi/cabina.glb').then(({ scene }) => {
    const box = new THREE.Box3().setFromObject(scene), d = box.getSize(new THREE.Vector3())
    const lod = new THREE.LOD(), vic = scene.getObjectByName('vicino'), lon = scene.getObjectByName('lontano')
    for (const [o, dist] of [[vic, 0], [lon, leggera ? 90 : 160]] as const) {
      if (!o) continue
      o.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) { m.castShadow = false; if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals() } })
      // 5,2 m dalla fune al fondo, sospensione compresa; la cabina lunga lungo la fune (+z)
      const su = new THREE.Group(); su.add(o)
      const s = 5.2 / d.y; su.scale.setScalar(s)
      o.rotation.y = d.x > d.z ? Math.PI / 2 : 0
      o.position.y = -box.max.y
      lod.addLevel(su, dist)
    }
    for (let i = 0; i < 2; i++) { const c = lod.clone(); gruppo.add(c); cabine.push(c) }
  }).catch(() => {})

  // il giro: sosta, corsa (con partenza e arrivo dolci), sosta; una cabina è al rovescio dell'altra
  const corsa = lungo / VELOCITA + 12, ciclo = 2 * (corsa + SOSTA)
  let t = Math.random() * ciclo
  const dove = (t: number) => {
    const m = t % ciclo, mezzo = corsa + SOSTA
    const andata = m < mezzo, q = andata ? m : m - mezzo
    const p = q < SOSTA ? 0 : Math.min(1, (q - SOSTA) / corsa)
    const u = p * p * (3 - 2 * p) // parte e arriva piano
    return andata ? u : 1 - u
  }
  return {
    aggiorna(dt, _occhio, notte) {
      t += dt
      for (const l of lampade) l.visible = notte > 0.3 || l.material === rossa
      cabine.forEach((c, i) => {
        // la cabina 0 sale sulla via di sinistra, la 1 scende su quella di destra
        const u = THREE.MathUtils.clamp(i === 0 ? dove(t) : 1 - dove(t), 0.004, 0.996), d = (i === 0 ? -1 : 1) * SCARTAMENTO / 2
        fune(u, d, 0, c.position)
        c.rotation.y = Math.atan2(dir.x, dir.y)
        // appesa: resta dritta, con un'oscillazione lieve quando si muove
        c.rotation.z = Math.sin(t * 1.3 + i) * 0.012
      })
    },
  }
}
